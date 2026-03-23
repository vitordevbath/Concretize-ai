import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { app } from 'electron';
import { config } from '../../config/env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function resolveDataFile() {
  if (config.portableExecutableDir) {
    return path.join(config.portableExecutableDir, 'data.json');
  }

  if (app?.isPackaged) {
    return path.join(app.getPath('userData'), 'data.json');
  }

  return path.join(__dirname, '../../data.json');
}

const dataFile = resolveDataFile();

// Estrutura inicial do banco
const initialData = {
  leads: [],
  messages: [],
  settings: {
    knowledgeBase: '',
    responseFilters: [],
    handoffFilters: [],
    handoffMessage: 'Vou encaminhar seu atendimento para um corretor humano, tudo bem?',
    cloudApi: {
      accessToken: '',
      phoneNumberId: '',
      verifyToken: '',
      appSecret: '',
      graphVersion: 'v23.0',
      webhookPort: 3030,
      publicWebhookBaseUrl: '',
    },
  }
};

function normalizeFilter(word) {
  return word.toLowerCase().trim();
}

function ensureDataShape(data) {
  return {
    leads: Array.isArray(data?.leads) ? data.leads : [],
    messages: Array.isArray(data?.messages) ? data.messages : [],
    settings: {
      knowledgeBase: typeof data?.settings?.knowledgeBase === 'string' ? data.settings.knowledgeBase : '',
      responseFilters: Array.isArray(data?.settings?.responseFilters)
        ? data.settings.responseFilters.map(normalizeFilter).filter(Boolean)
        : Array.isArray(data?.filters)
          ? data.filters.map(normalizeFilter).filter(Boolean)
          : [],
      handoffFilters: Array.isArray(data?.settings?.handoffFilters)
        ? data.settings.handoffFilters.map(normalizeFilter).filter(Boolean)
        : [],
      handoffMessage: typeof data?.settings?.handoffMessage === 'string'
        ? data.settings.handoffMessage
        : initialData.settings.handoffMessage,
      cloudApi: {
        accessToken: typeof data?.settings?.cloudApi?.accessToken === 'string' ? data.settings.cloudApi.accessToken : '',
        phoneNumberId: typeof data?.settings?.cloudApi?.phoneNumberId === 'string' ? data.settings.cloudApi.phoneNumberId : '',
        verifyToken: typeof data?.settings?.cloudApi?.verifyToken === 'string' ? data.settings.cloudApi.verifyToken : '',
        appSecret: typeof data?.settings?.cloudApi?.appSecret === 'string' ? data.settings.cloudApi.appSecret : '',
        graphVersion: typeof data?.settings?.cloudApi?.graphVersion === 'string' && data.settings.cloudApi.graphVersion
          ? data.settings.cloudApi.graphVersion
          : initialData.settings.cloudApi.graphVersion,
        webhookPort: Number.isFinite(Number(data?.settings?.cloudApi?.webhookPort))
          ? Number(data.settings.cloudApi.webhookPort)
          : initialData.settings.cloudApi.webhookPort,
        publicWebhookBaseUrl: typeof data?.settings?.cloudApi?.publicWebhookBaseUrl === 'string'
          ? data.settings.cloudApi.publicWebhookBaseUrl
          : '',
      },
    },
  };
}

const loadData = () => {
  if (!fs.existsSync(dataFile)) {
    fs.writeFileSync(dataFile, JSON.stringify(initialData, null, 2));
  }

  const raw = JSON.parse(fs.readFileSync(dataFile, 'utf-8'));
  const normalized = ensureDataShape(raw);

  if (JSON.stringify(raw) !== JSON.stringify(normalized)) {
    fs.writeFileSync(dataFile, JSON.stringify(normalized, null, 2));
  }

  return normalized;
};

const saveData = (data) => {
  fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));
};

export const dbOps = {
  saveLead: (id, name, phone) => {
    const data = loadData();
    const index = data.leads.findIndex(l => l.id === id);
    if (index > -1) {
      data.leads[index] = {
        ...data.leads[index],
        name,
        phone,
        last_interaction: new Date().toISOString(),
      };
    } else {
      data.leads.push({
        id,
        name,
        phone,
        stage: 'bot',
        handoff_reason: '',
        last_interaction: new Date().toISOString(),
      });
    }
    saveData(data);
  },

  updateLeadStage: (leadId, stage, handoffReason = '') => {
    const data = loadData();
    const index = data.leads.findIndex((lead) => lead.id === leadId);

    if (index === -1) {
      return;
    }

    data.leads[index] = {
      ...data.leads[index],
      stage,
      handoff_reason: handoffReason,
      last_interaction: new Date().toISOString(),
    };

    saveData(data);
  },

  saveMessage: (leadId, role, content, metadata = {}) => {
    const data = loadData();
    data.messages.push({
      leadId,
      role,
      content,
      timestamp: new Date().toISOString(),
      ...metadata,
    });
    saveData(data);
  },
  getLeads: () => loadData().leads.sort((a, b) => new Date(b.last_interaction) - new Date(a.last_interaction)),

  getMessagesByLead: (leadId) => {
    const data = loadData();
    return data.messages
      .filter((message) => message.leadId === leadId)
      .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
  },

  getSettings: () => loadData().settings,

  saveKnowledgeBase: (knowledgeBase) => {
    const data = loadData();
    data.settings.knowledgeBase = String(knowledgeBase || '').trim();
    saveData(data);
  },

  getResponseFilters: () => loadData().settings.responseFilters,

  addResponseFilter: (word) => {
    const data = loadData();
    const cleanWord = normalizeFilter(word);

    if (cleanWord && !data.settings.responseFilters.includes(cleanWord)) {
      data.settings.responseFilters.push(cleanWord);
      saveData(data);
    }
  },

  removeResponseFilter: (word) => {
    const data = loadData();
    data.settings.responseFilters = data.settings.responseFilters.filter((item) => item !== normalizeFilter(word));
    saveData(data);
  },

  getHandoffFilters: () => loadData().settings.handoffFilters,

  addHandoffFilter: (word) => {
    const data = loadData();
    const cleanWord = normalizeFilter(word);

    if (cleanWord && !data.settings.handoffFilters.includes(cleanWord)) {
      data.settings.handoffFilters.push(cleanWord);
      saveData(data);
    }
  },

  removeHandoffFilter: (word) => {
    const data = loadData();
    data.settings.handoffFilters = data.settings.handoffFilters.filter((item) => item !== normalizeFilter(word));
    saveData(data);
  },

  saveHandoffMessage: (message) => {
    const data = loadData();
    data.settings.handoffMessage = String(message || '').trim() || initialData.settings.handoffMessage;
    saveData(data);
  },

  saveCloudApiSettings: (settings) => {
    const data = loadData();
    data.settings.cloudApi = {
      ...data.settings.cloudApi,
      accessToken: String(settings?.accessToken || '').trim(),
      phoneNumberId: String(settings?.phoneNumberId || '').trim(),
      verifyToken: String(settings?.verifyToken || '').trim(),
      appSecret: String(settings?.appSecret || '').trim(),
      graphVersion: String(settings?.graphVersion || '').trim() || initialData.settings.cloudApi.graphVersion,
      webhookPort: Number(settings?.webhookPort) || initialData.settings.cloudApi.webhookPort,
      publicWebhookBaseUrl: String(settings?.publicWebhookBaseUrl || '').trim(),
    };
    saveData(data);
  }
};

export default dbOps;
