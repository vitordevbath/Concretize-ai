import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { HumanMessage, SystemMessage, AIMessage } from "@langchain/core/messages";
import { config } from "../config/env.js";
import { buildSystemPrompt } from "../prompts/systemPrompt.js";

/**
 * Responsável por interagir com o modelo Gemini via LangChain.
 */
class LLMHandler {
  constructor() {
    this.model = new ChatGoogleGenerativeAI({
      apiKey: config.geminiApiKey,
      model: config.geminiModel,
      maxOutputTokens: 2048,
      temperature: 0.7,
    });
  }

  /**
   * Envia histórico, mensagem atual e base de conhecimento para o Gemini.
   * @param {Array<{role: string, content: string}>} history
   * @param {string} currentMessage
   * @param {string} knowledgeBase
   * @returns {Promise<string>}
   */
  async generateResponse(history, currentMessage, knowledgeBase) {
    try {
      const messages = [
        new SystemMessage(buildSystemPrompt(knowledgeBase)),
        ...history.map((msg) => 
          msg.role === 'user' 
            ? new HumanMessage(msg.content) 
            : new AIMessage(msg.content)
        ),
        new HumanMessage(currentMessage),
      ];

      const response = await this.model.invoke(messages);
      if (Array.isArray(response.content)) {
        return response.content
          .map((part) => typeof part === 'string' ? part : part?.text || '')
          .join('')
          .trim();
      }

      return String(response.content || '').trim();
    } catch (error) {
      console.error("Erro ao gerar resposta (LLM):", error);
      throw new Error("Falha na comunicação com o cérebro da IA.");
    }
  }
}

export const llm = new LLMHandler();
