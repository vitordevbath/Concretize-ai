const { ipcRenderer } = window.require('electron');

const state = {
  leads: [],
  messages: [],
  selectedLeadId: '',
  responseFilters: [],
  handoffFilters: [],
};

const elements = {
  statusValue: document.querySelector('[data-status-value]'),
  localWebhookUrl: document.querySelector('[data-local-webhook-url]'),
  publicWebhookUrl: document.querySelector('[data-public-webhook-url]'),
  leadsList: document.querySelector('[data-leads-list]'),
  messagesList: document.querySelector('[data-messages-list]'),
  emptyMessages: document.querySelector('[data-empty-messages]'),
  knowledgeBase: document.querySelector('[data-knowledge-base]'),
  knowledgeSave: document.querySelector('[data-knowledge-save]'),
  knowledgeNotice: document.querySelector('[data-knowledge-notice]'),
  responseFilterInput: document.querySelector('[data-filter-input]'),
  responseFilterList: document.querySelector('[data-filter-list]'),
  addResponseFilterButton: document.querySelector('[data-filter-add]'),
  handoffFilterInput: document.querySelector('[data-handoff-filter-input]'),
  handoffFilterList: document.querySelector('[data-handoff-filter-list]'),
  addHandoffFilterButton: document.querySelector('[data-handoff-filter-add]'),
  handoffMessage: document.querySelector('[data-handoff-message]'),
  handoffMessageSave: document.querySelector('[data-handoff-message-save]'),
  handoffNotice: document.querySelector('[data-handoff-notice]'),
  cloudAccessToken: document.querySelector('[data-cloud-access-token]'),
  cloudPhoneNumberId: document.querySelector('[data-cloud-phone-number-id]'),
  cloudVerifyToken: document.querySelector('[data-cloud-verify-token]'),
  cloudAppSecret: document.querySelector('[data-cloud-app-secret]'),
  cloudGraphVersion: document.querySelector('[data-cloud-graph-version]'),
  cloudWebhookPort: document.querySelector('[data-cloud-webhook-port]'),
  cloudPublicWebhookBaseUrl: document.querySelector('[data-cloud-public-webhook-base-url]'),
  cloudSave: document.querySelector('[data-cloud-save]'),
  cloudNotice: document.querySelector('[data-cloud-notice]'),
  tabs: Array.from(document.querySelectorAll('[data-tab-button]')),
  panels: Array.from(document.querySelectorAll('[data-tab-panel]')),
};

function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function setNotice(element, text) {
  element.textContent = text;
  setTimeout(() => {
    if (element.textContent === text) {
      element.textContent = '';
    }
  }, 2500);
}

function setStatus(status) {
  elements.statusValue.textContent = status;
  elements.statusValue.dataset.status = status;
}

function renderCloudInfo(info = {}) {
  elements.localWebhookUrl.textContent = info.localWebhookUrl || 'http://localhost:3030/webhook';
  elements.publicWebhookUrl.textContent = info.webhookUrl || 'não configurado';
}

function renderLeads() {
  elements.leadsList.innerHTML = '';

  if (!state.leads.length) {
    elements.leadsList.innerHTML = '<div class="empty-card">Nenhum lead registrado ainda.</div>';
    return;
  }

  state.leads.forEach((lead) => {
    const button = document.createElement('button');
    button.className = `lead-card${state.selectedLeadId === lead.id ? ' is-active' : ''}`;
    button.type = 'button';
    button.innerHTML = `
      <strong>${escapeHtml(lead.name)}</strong>
      <span>${escapeHtml(lead.phone || 'Sem telefone')}</span>
      <small>${escapeHtml(lead.stage || 'bot')}</small>
      <small>${new Date(lead.last_interaction).toLocaleString('pt-BR')}</small>
    `;
    button.addEventListener('click', () => {
      state.selectedLeadId = lead.id;
      renderLeads();
      loadMessages(lead.id);
    });
    elements.leadsList.appendChild(button);
  });
}

function renderMessages() {
  elements.messagesList.innerHTML = '';
  elements.emptyMessages.hidden = state.messages.length > 0;

  state.messages.forEach((message) => {
    const item = document.createElement('article');
    item.className = `message-bubble ${message.role === 'assistant' ? 'assistant' : 'user'}`;
    item.innerHTML = `
      <header>${message.role === 'assistant' ? 'Laís' : 'Cliente'}</header>
      <p>${escapeHtml(message.content)}</p>
      <time>${new Date(message.timestamp).toLocaleString('pt-BR')}</time>
    `;
    elements.messagesList.appendChild(item);
  });
}

function renderFilterList(target, filters, datasetName) {
  target.innerHTML = '';

  if (!filters.length) {
    target.innerHTML = '<li class="empty-inline">Nenhum filtro cadastrado.</li>';
    return;
  }

  filters.forEach((filter) => {
    const item = document.createElement('li');
    item.className = 'filter-chip';
    item.innerHTML = `
      <span>${escapeHtml(filter)}</span>
      <button type="button" ${datasetName}="${escapeHtml(filter)}">Remover</button>
    `;
    target.appendChild(item);
  });
}

function activateTab(tabName) {
  elements.tabs.forEach((button) => {
    button.classList.toggle('is-active', button.dataset.tabButton === tabName);
  });

  elements.panels.forEach((panel) => {
    panel.hidden = panel.dataset.tabPanel !== tabName;
  });
}

async function loadLeads() {
  state.leads = await ipcRenderer.invoke('get-leads');

  if (!state.selectedLeadId && state.leads.length) {
    state.selectedLeadId = state.leads[0].id;
  }

  renderLeads();

  if (state.selectedLeadId) {
    await loadMessages(state.selectedLeadId);
  } else {
    state.messages = [];
    renderMessages();
  }
}

async function loadMessages(leadId) {
  state.messages = await ipcRenderer.invoke('get-messages', leadId);
  renderMessages();
}

async function loadSettings() {
  const settings = await ipcRenderer.invoke('get-settings');
  state.responseFilters = await ipcRenderer.invoke('get-response-filters');
  state.handoffFilters = await ipcRenderer.invoke('get-handoff-filters');

  elements.knowledgeBase.value = settings.knowledgeBase || '';
  elements.handoffMessage.value = settings.handoffMessage || '';
  elements.cloudAccessToken.value = settings.cloudApi?.accessToken || '';
  elements.cloudPhoneNumberId.value = settings.cloudApi?.phoneNumberId || '';
  elements.cloudVerifyToken.value = settings.cloudApi?.verifyToken || '';
  elements.cloudAppSecret.value = settings.cloudApi?.appSecret || '';
  elements.cloudGraphVersion.value = settings.cloudApi?.graphVersion || 'v23.0';
  elements.cloudWebhookPort.value = settings.cloudApi?.webhookPort || 3030;
  elements.cloudPublicWebhookBaseUrl.value = settings.cloudApi?.publicWebhookBaseUrl || '';

  renderFilterList(elements.responseFilterList, state.responseFilters, 'data-remove-response-filter');
  renderFilterList(elements.handoffFilterList, state.handoffFilters, 'data-remove-handoff-filter');
  renderCloudInfo({
    webhookUrl: settings.cloudApi?.publicWebhookBaseUrl
      ? `${settings.cloudApi.publicWebhookBaseUrl.replace(/\/$/, '')}/webhook`
      : '',
    localWebhookUrl: `http://localhost:${settings.cloudApi?.webhookPort || 3030}/webhook`,
  });
}

function saveKnowledgeBase() {
  ipcRenderer.send('save-knowledge-base', elements.knowledgeBase.value);
  setNotice(elements.knowledgeNotice, 'Base de conhecimento salva.');
}

async function addResponseFilter() {
  const value = elements.responseFilterInput.value.trim();
  if (!value) return;

  ipcRenderer.send('add-response-filter', value);
  elements.responseFilterInput.value = '';
  state.responseFilters = await ipcRenderer.invoke('get-response-filters');
  renderFilterList(elements.responseFilterList, state.responseFilters, 'data-remove-response-filter');
}

async function addHandoffFilter() {
  const value = elements.handoffFilterInput.value.trim();
  if (!value) return;

  ipcRenderer.send('add-handoff-filter', value);
  elements.handoffFilterInput.value = '';
  state.handoffFilters = await ipcRenderer.invoke('get-handoff-filters');
  renderFilterList(elements.handoffFilterList, state.handoffFilters, 'data-remove-handoff-filter');
}

async function removeResponseFilter(filter) {
  ipcRenderer.send('remove-response-filter', filter);
  state.responseFilters = await ipcRenderer.invoke('get-response-filters');
  renderFilterList(elements.responseFilterList, state.responseFilters, 'data-remove-response-filter');
}

async function removeHandoffFilter(filter) {
  ipcRenderer.send('remove-handoff-filter', filter);
  state.handoffFilters = await ipcRenderer.invoke('get-handoff-filters');
  renderFilterList(elements.handoffFilterList, state.handoffFilters, 'data-remove-handoff-filter');
}

function saveHandoffMessage() {
  ipcRenderer.send('save-handoff-message', elements.handoffMessage.value);
  setNotice(elements.handoffNotice, 'Mensagem de encaminhamento salva.');
}

function saveCloudApiSettings() {
  ipcRenderer.send('save-cloud-api-settings', {
    accessToken: elements.cloudAccessToken.value,
    phoneNumberId: elements.cloudPhoneNumberId.value,
    verifyToken: elements.cloudVerifyToken.value,
    appSecret: elements.cloudAppSecret.value,
    graphVersion: elements.cloudGraphVersion.value,
    webhookPort: elements.cloudWebhookPort.value,
    publicWebhookBaseUrl: elements.cloudPublicWebhookBaseUrl.value,
  });

  renderCloudInfo({
    webhookUrl: elements.cloudPublicWebhookBaseUrl.value
      ? `${elements.cloudPublicWebhookBaseUrl.value.replace(/\/$/, '')}/webhook`
      : '',
    localWebhookUrl: `http://localhost:${elements.cloudWebhookPort.value || 3030}/webhook`,
  });

  setNotice(elements.cloudNotice, 'Configuração da Cloud API salva.');
}

elements.tabs.forEach((button) => {
  button.addEventListener('click', () => activateTab(button.dataset.tabButton));
});

elements.knowledgeSave.addEventListener('click', saveKnowledgeBase);
elements.addResponseFilterButton.addEventListener('click', addResponseFilter);
elements.addHandoffFilterButton.addEventListener('click', addHandoffFilter);
elements.handoffMessageSave.addEventListener('click', saveHandoffMessage);
elements.cloudSave.addEventListener('click', saveCloudApiSettings);

elements.responseFilterList.addEventListener('click', (event) => {
  const target = event.target;
  if (target.matches('[data-remove-response-filter]')) {
    removeResponseFilter(target.dataset.removeResponseFilter);
  }
});

elements.handoffFilterList.addEventListener('click', (event) => {
  const target = event.target;
  if (target.matches('[data-remove-handoff-filter]')) {
    removeHandoffFilter(target.dataset.removeHandoffFilter);
  }
});

ipcRenderer.on('whatsapp-status', (event, status) => setStatus(status));
ipcRenderer.on('whatsapp-cloud-info', (event, info) => renderCloudInfo(info));
ipcRenderer.on('new-interaction', async () => {
  await loadLeads();
});

activateTab('dashboard');
setStatus('desconectado');
loadLeads();
loadSettings();
