# Diario de Continuidade

Data: 2026-03-23
Projeto: `C:\Users\vitor\Desktop\whatsapp-imobiliaria`

## Estado atual

O projeto foi reorganizado como um app desktop Electron com painel visual.

Objetivo atual:
- usar a API oficial do WhatsApp Business Platform (Cloud API), não `whatsapp-web.js`
- deixar a base de conhecimento controlada pelo usuário no painel
- separar filtros do que a IA pode responder e do que deve ir para humano

## O que ja foi feito

### Arquitetura

- A base antiga foi limpa para uma arquitetura unica.
- O app principal está em:
  - `src/main/index.js`
  - `src/main/whatsapp.js`
  - `index.html`
  - `renderer.js`
  - `styles.css`

### Painel visual

O painel agora tem abas para:
- `Dashboard`
- `Cloud API`
- `Base de Conhecimento`
- `Filtros`
- `Leads`

### Base de conhecimento

A IA recebe a base de conhecimento digitada pelo usuário no painel.

Arquivos envolvidos:
- `prompts/systemPrompt.js`
- `llm/llm.js`
- `src/database/db.js`

### Filtros separados

Existem dois tipos de filtro:

1. `responseFilters`
- bloqueiam certos termos na resposta da IA
- se a resposta da IA contiver esses termos, o sistema substitui por uma resposta segura

2. `handoffFilters`
- se a mensagem do cliente contiver esses gatilhos, o atendimento sai da IA e vai para humano

Além disso existe:
- `handoffMessage`

Arquivos envolvidos:
- `services/messageService.js`
- `src/database/db.js`
- `renderer.js`
- `index.html`

### Persistencia

Os dados ficam em `data.json` com esta ideia:
- leads
- messages
- settings.knowledgeBase
- settings.responseFilters
- settings.handoffFilters
- settings.handoffMessage
- settings.cloudApi

Arquivo:
- `src/database/db.js`

### Cloud API oficial

Foi criada a camada oficial em:
- `services/whatsappCloudService.js`

Essa camada:
- sobe um webhook HTTP local
- verifica `hub.verify_token`
- recebe mensagens via webhook
- envia mensagens pela Graph API

Configurações usadas:
- `accessToken`
- `phoneNumberId`
- `verifyToken`
- `appSecret`
- `graphVersion`
- `webhookPort`
- `publicWebhookBaseUrl`

### Build

Compilação já preparada e validada:
- `npm run build:dir`
- `npm run build:win`

O executável foi gerado em:
- `release\lais-imobiliaria-1.0.0.exe`

## Pendencias e pontos de atencao

### 1. Dependencia antiga ainda pode existir no lockfile

No `package.json` a dependencia operacional de `whatsapp-web.js` foi removida, mas vale conferir `package-lock.json` e rodar um `npm install` limpo para sincronizar.

### 2. Importante: revisar `src/main/whatsapp.js`

Hoje esse arquivo virou um wrapper para:
- `services/whatsappCloudService.js`

Confirmar se a exportação está consistente depois de qualquer alteração futura.

### 3. Webhook oficial depende de URL publica HTTPS

O app sobe webhook local, mas para a Meta funcionar de verdade ainda falta:
- expor `http://localhost:<porta>/webhook`
- cadastrar a URL pública na Meta

Exemplo:
- `https://SEU-TUNEL.ngrok-free.app/webhook`

### 4. Testes reais da Meta ainda nao foram feitos

Não houve teste ponta a ponta contra a Cloud API real porque isso depende de:
- Access Token real
- Phone Number ID
- Verify Token
- webhook público válido

### 5. Ambiente de homologacao

Foi recomendado:
- primeiro usar o número de teste da Meta
- depois usar um chip dedicado de homologação
- só depois migrar para o número oficial da empresa

Foi gerado um guia externo em:
- `C:\Users\vitor\Desktop\guia-cloud-api-whatsapp.txt`

## Norte para o Gemini CLI

Se você, Gemini CLI, for continuar este projeto:

### Prioridade 1

Revisar e consolidar a migração para Cloud API oficial:
- confirmar que nenhum fluxo operacional depende mais de `whatsapp-web.js`
- revisar `package.json`, `package-lock.json` e dependências instaladas
- garantir que o app sobe sem referências legadas

### Prioridade 2

Testar o fluxo completo da Cloud API:
- salvar config pelo painel
- validar webhook local
- validar `GET /webhook` para verificação
- validar `POST /webhook` com payload semelhante ao da Meta
- validar envio pela Graph API

### Prioridade 3

Melhorar o painel com foco operacional:
- mostrar claramente status:
  - `configurar_cloud_api`
  - `webhook_pronto`
  - `verificado`
  - `erro_webhook`
- mostrar URL local e URL pública
- talvez botão de teste de configuração

### Prioridade 4

Fortalecer regras de handoff:
- marcar lead com `stage = human`
- evitar que a IA continue respondendo automaticamente para leads em handoff, se isso ainda não estiver sendo respeitado em todos os cenários
- exibir no painel o motivo do handoff

### Prioridade 5

Testes e robustez:
- criar payload de teste da Meta
- testar mensagem fora de domínio
- testar response filter
- testar handoff filter
- testar persistência

## Sugestao de checklist para retomada

1. Abrir `package.json`
2. Confirmar dependências reais instaladas
3. Revisar:
   - `services/whatsappCloudService.js`
   - `services/messageService.js`
   - `src/database/db.js`
   - `renderer.js`
4. Rodar checagem de sintaxe
5. Testar webhook local
6. Ajustar painel conforme necessidade
7. Só depois reconstruir com `npm run build:win`

## Comandos uteis

Desenvolvimento:
```bash
npm start
```

Build de pasta:
```bash
npm run build:dir
```

Build portátil:
```bash
npm run build:win
```

## Observacao final

O usuário quer:
- controle total da base de conhecimento pelo painel
- API oficial da Meta
- filtros separados para resposta automática e encaminhamento humano
- um fluxo seguro de homologação antes de usar o número real da empresa

Não voltar para `whatsapp-web.js` como solução final.
