import { memory } from "../memory/memory.js";
import { llm } from "../llm/llm.js";
import { delay } from "../utils/delay.js";
import { dbOps } from "../src/database/db.js";

/**
 * Termos que indicam intenção imobiliária ou contexto aceitável.
 */
const DOMAIN_KEYWORDS = [
  "imovel",
  "imóvel",
  "casa",
  "apartamento",
  "apto",
  "minha casa minha vida",
  "mcmv",
  "financiamento",
  "financiar",
  "caixa",
  "entrada",
  "bairro",
  "regiao",
  "região",
  "quarto",
  "parcela",
  "parcelas",
  "renda",
  "fgts",
  "comprar",
  "investir",
  "morar",
  "condominio",
  "condomínio",
];

const GREETING_PATTERN = /\b(oi|ola|olá|bom dia|boa tarde|boa noite|tenho interesse|quero saber|quero informações)\b/i;

function normalizeText(text) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function isAllowedDomainMessage(text, historyLength) {
  const normalized = normalizeText(text);

  if (GREETING_PATTERN.test(normalized)) {
    return true;
  }

  if (historyLength > 0) {
    return true;
  }

  return DOMAIN_KEYWORDS.some((keyword) => normalized.includes(normalizeText(keyword)));
}

function buildDomainFallback() {
  return "Posso te ajudar com imóveis, financiamento pela Caixa e opções do Minha Casa Minha Vida. Se quiser, me diga a região que você procura ou a faixa de valor que pretende investir.";
}

function applyResponseFilters(text, filters) {
  const normalizedText = normalizeText(text);
  const matchedFilter = filters.find((filter) => normalizedText.includes(normalizeText(filter)));

  if (!matchedFilter) {
    return { allowed: true, text };
  }

  return {
    allowed: false,
    text: "Prefiro não responder isso automaticamente. Posso continuar com informações gerais sobre imóveis e, se necessário, encaminhar você para um corretor.",
  };
}

function detectHandoff(userText, handoffFilters) {
  const normalizedText = normalizeText(userText);
  const matched = handoffFilters.find((filter) => normalizedText.includes(normalizeText(filter)));
  return matched || '';
}

/**
 * Orquestrador do processamento de mensagens.
 */
export async function processMessage({ userId, userText, userName = '' }) {
  const trimmedText = (userText || '').trim();

  try {
    const history = memory.getHistory(userId);
    const settings = dbOps.getSettings();

    if (!trimmedText) {
      return {
        type: 'auto_reply',
        reason: '',
        replyText: "Não consegui entender sua mensagem. Se quiser, me diga qual tipo de imóvel você procura ou a região de interesse.",
      };
    }

    await delay(1, 3);

    const handoffReason = detectHandoff(trimmedText, settings.handoffFilters || []);

    if (handoffReason) {
      memory.addMessage(userId, 'user', trimmedText);
      memory.addMessage(userId, 'assistant', settings.handoffMessage);
      return {
        type: 'handoff',
        reason: `Filtro de encaminhamento humano: ${handoffReason}`,
        replyText: settings.handoffMessage,
      };
    }

    if (!isAllowedDomainMessage(trimmedText, history.length)) {
      const fallback = buildDomainFallback();
      memory.addMessage(userId, 'assistant', fallback);
      return {
        type: 'auto_reply',
        reason: 'fora_de_dominio',
        replyText: fallback,
      };
    }

    memory.addMessage(userId, 'user', trimmedText);

    const historyWithoutCurrentMessage = memory.getHistory(userId).slice(0, -1);
    const aiResponse = await llm.generateResponse(
      historyWithoutCurrentMessage,
      trimmedText,
      settings.knowledgeBase
    );

    const filteredResponse = applyResponseFilters(aiResponse || '', settings.responseFilters || []);
    const safeResponse = filteredResponse.text || "Posso te ajudar com imóveis e financiamento pela Caixa. Me conta qual região você procura?";

    memory.addMessage(userId, 'assistant', safeResponse);

    return {
      type: filteredResponse.allowed ? 'auto_reply' : 'response_blocked',
      reason: filteredResponse.allowed ? '' : 'Filtro de resposta acionado',
      replyText: safeResponse,
      userName,
    };
  } catch (error) {
    console.error(`Erro ao processar mensagem do usuário ${userId}:`, error);
    return {
      type: 'handoff',
      reason: 'erro_llm',
      replyText: "Poxa, tive um probleminha técnico aqui. Vou encaminhar seu atendimento para um corretor humano continuar com você.",
    };
  }
}
