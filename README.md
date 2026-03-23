# Painel Laís Imobiliária

Aplicação desktop com interface visual para operar atendimento com a API oficial do WhatsApp Business Platform.

## O que o sistema faz

- usa a API oficial do WhatsApp Cloud API
- recebe mensagens por webhook HTTP
- envia respostas pela Graph API da Meta
- responde com IA usando Google Gemini via LangChain
- mantém histórico curto por usuário em memória
- salva leads e mensagens em `data.json`
- permite editar a base de conhecimento pelo painel
- separa filtros de resposta da IA e filtros de encaminhamento humano

## Como a base de conhecimento funciona

A IA recebe a base de conhecimento escrita por você no painel.

Ela deve:
- usar essa base como referência principal
- não inventar informações que não estejam nela
- assumir quando não souber algo
- encaminhar para um corretor quando faltar segurança para responder

## Como funciona a integração oficial

A Cloud API oficial precisa de:
- `Access Token`
- `Phone Number ID`
- `Verify Token`
- um webhook público HTTPS

O app sobe um webhook local, por padrão em:

```text
http://localhost:3030/webhook
```

Depois você precisa publicar esse endpoint com uma URL pública HTTPS e cadastrar essa URL no app da Meta.

## Estrutura principal

```text
config/
llm/
memory/
prompts/
services/
src/database/
src/main/
index.html
renderer.js
styles.css
package.json
README.md
```

## Como instalar

```bash
cd "C:\Users\vitor\Desktop\whatsapp-imobiliaria"
npm install
```

## Como configurar

Crie ou edite o arquivo `.env` na raiz do projeto ou ao lado do `.exe`:

```env
GEMINI_API_KEY=sua_chave_aqui
GEMINI_MODEL=gemini-1.5-flash
```

## Como rodar em desenvolvimento

```bash
npm start
```

## Como configurar no painel

### Aba Cloud API

Preencha:
- Access Token
- Phone Number ID
- Verify Token
- App Secret se quiser validar assinatura
- Graph Version
- Webhook Port
- Public Webhook Base URL

### Aba Base de Conhecimento

Coloque as regras, processos e informações da sua imobiliária.

### Aba Filtros

Use dois grupos:
- Filtros de Resposta: bloqueiam termos na resposta da IA
- Filtros de Encaminhamento Humano: quando o cliente usar esses gatilhos, o sistema para a IA e passa para humano

## Como compilar

```bash
npm run build:win
```

## Onde os dados ficam

- Desenvolvimento: `data.json` na raiz do projeto
- Portátil compilado: `data.json` ao lado do `.exe`

## Observações

- o app oficial depende do webhook da Meta estar configurado corretamente
- o histórico curto usado pela IA fica em memória durante a execução
- os leads, mensagens, base de conhecimento e filtros ficam persistidos no arquivo de dados
