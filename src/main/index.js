import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
import { dbOps } from '../database/db.js';
import { initWhatsApp } from './whatsapp.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
let mainWindow;
let whatsappService;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 1100,
    minHeight: 720,
    title: "Painel Laís Imobiliária",
    backgroundColor: '#efe7d7',
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, '../../index.html'));
}

app.whenReady().then(() => {
  createWindow();
  whatsappService = initWhatsApp(mainWindow);

  ipcMain.handle('get-leads', async () => dbOps.getLeads());
  ipcMain.handle('get-messages', async (event, leadId) => dbOps.getMessagesByLead(leadId));
  ipcMain.handle('get-settings', async () => dbOps.getSettings());
  ipcMain.handle('get-response-filters', async () => dbOps.getResponseFilters());
  ipcMain.handle('get-handoff-filters', async () => dbOps.getHandoffFilters());
  ipcMain.on('save-knowledge-base', (event, knowledgeBase) => dbOps.saveKnowledgeBase(knowledgeBase));
  ipcMain.on('add-response-filter', (event, word) => dbOps.addResponseFilter(word));
  ipcMain.on('remove-response-filter', (event, word) => dbOps.removeResponseFilter(word));
  ipcMain.on('add-handoff-filter', (event, word) => dbOps.addHandoffFilter(word));
  ipcMain.on('remove-handoff-filter', (event, word) => dbOps.removeHandoffFilter(word));
  ipcMain.on('save-handoff-message', (event, message) => dbOps.saveHandoffMessage(message));
  ipcMain.on('save-cloud-api-settings', (event, settings) => {
    dbOps.saveCloudApiSettings(settings);
    whatsappService?.restart();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
