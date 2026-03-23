import crypto from 'crypto';
import http from 'http';
import { dbOps } from '../src/database/db.js';
import { processMessage } from './messageService.js';

class WhatsAppCloudService {
  constructor() {
    this.server = null;
    this.mainWindow = null;
    this.status = 'desconectado';
  }

  getSettings() {
    return dbOps.getSettings().cloudApi;
  }

  getWebhookUrl() {
    const settings = this.getSettings();
    const baseUrl = settings.publicWebhookBaseUrl.trim();

    if (!baseUrl) {
      return '';
    }

    return `${baseUrl.replace(/\/$/, '')}/webhook`;
  }

  setStatus(status) {
    this.status = status;

    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send('whatsapp-status', status);
      this.mainWindow.webContents.send('whatsapp-cloud-info', {
        webhookUrl: this.getWebhookUrl(),
        localWebhookUrl: `http://localhost:${this.getSettings().webhookPort}/webhook`,
      });
    }
  }

  start(mainWindow) {
    this.mainWindow = mainWindow;
    this.restart();
  }

  restart() {
    this.stop();
    this.startWebhookServer();
  }

  stop() {
    if (this.server) {
      this.server.close();
      this.server = null;
    }
  }

  startWebhookServer() {
    const settings = this.getSettings();
    const port = settings.webhookPort;

    this.server = http.createServer(async (req, res) => {
      try {
        const url = new URL(req.url, `http://${req.headers.host}`);

        if (req.method === 'GET' && url.pathname === '/webhook') {
          this.handleVerification(url, res);
          return;
        }

        if (req.method === 'POST' && url.pathname === '/webhook') {
          await this.handleIncomingWebhook(req, res);
          return;
        }

        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false }));
      } catch (error) {
        console.error('Erro no webhook da Cloud API:', error);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'internal_error' }));
      }
    });

    this.server.listen(port, () => {
      this.setStatus(settings.accessToken && settings.phoneNumberId && settings.verifyToken ? 'webhook_pronto' : 'configurar_cloud_api');
      console.log(`Webhook local da Cloud API ouvindo em http://localhost:${port}/webhook`);
    });

    this.server.on('error', (error) => {
      console.error('Falha ao subir webhook local:', error);
      this.setStatus('erro_webhook');
    });
  }

  handleVerification(url, res) {
    const settings = this.getSettings();
    const mode = url.searchParams.get('hub.mode');
    const token = url.searchParams.get('hub.verify_token');
    const challenge = url.searchParams.get('hub.challenge');

    if (mode === 'subscribe' && token && token === settings.verifyToken) {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end(challenge || '');
      this.setStatus('verificado');
      return;
    }

    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('forbidden');
  }

  async handleIncomingWebhook(req, res) {
    const body = await this.readBody(req);
    const settings = this.getSettings();

    if (settings.appSecret) {
      const signatureHeader = req.headers['x-hub-signature-256'];
      const expected = `sha256=${crypto.createHmac('sha256', settings.appSecret).update(body).digest('hex')}`;

      if (signatureHeader !== expected) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'invalid_signature' }));
        return;
      }
    }

    const payload = JSON.parse(body || '{}');
    await this.consumePayload(payload);

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ received: true }));
  }

  readBody(req) {
    return new Promise((resolve, reject) => {
      let body = '';

      req.on('data', (chunk) => {
        body += chunk.toString();
      });

      req.on('end', () => resolve(body));
      req.on('error', reject);
    });
  }

  async consumePayload(payload) {
    const changes = payload?.entry?.flatMap((entry) => entry.changes || []) || [];

    for (const change of changes) {
      const value = change.value;
      const contacts = value?.contacts || [];
      const messages = value?.messages || [];

      for (const message of messages) {
        if (message.type !== 'text' || !message.text?.body) {
          continue;
        }

        const userId = message.from;
        const contact = contacts.find((item) => item.wa_id === userId);
        const userName = contact?.profile?.name || 'Cliente';
        const userText = message.text.body;

        dbOps.saveLead(userId, userName, userId);
        dbOps.saveMessage(userId, 'user', userText, {
          provider: 'cloud_api',
          provider_message_id: message.id || '',
        });

        const result = await processMessage({
          userId,
          userText,
          userName,
          providerMessageId: message.id || '',
        });

        if (result.replyText) {
          await this.sendTextMessage(userId, result.replyText, message.id);
          dbOps.saveMessage(userId, 'assistant', result.replyText, {
            provider: 'cloud_api',
            outcome: result.type,
          });
        }

        if (result.type === 'handoff') {
          dbOps.updateLeadStage(userId, 'human', result.reason);
        } else {
          dbOps.updateLeadStage(userId, 'bot', '');
        }

        if (this.mainWindow && !this.mainWindow.isDestroyed()) {
          this.mainWindow.webContents.send('new-interaction', { userId });
        }
      }
    }
  }

  async sendTextMessage(to, text, contextMessageId = '') {
    const settings = this.getSettings();

    if (!settings.accessToken || !settings.phoneNumberId) {
      throw new Error('Cloud API não configurada.');
    }

    const body = {
      messaging_product: 'whatsapp',
      to,
      type: 'text',
      text: {
        body: text,
      },
    };

    if (contextMessageId) {
      body.context = { message_id: contextMessageId };
    }

    const response = await fetch(`https://graph.facebook.com/${settings.graphVersion}/${settings.phoneNumberId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${settings.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Falha ao enviar mensagem pela Cloud API: ${response.status} ${errorText}`);
    }

    return response.json();
  }
}

export const whatsappCloudService = new WhatsAppCloudService();
