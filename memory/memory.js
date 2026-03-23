/**
 * Gerenciador de memória simples para manter contexto das conversas.
 */
class MemoryManager {
  constructor() {
    this.sessions = new Map();
    this.MAX_HISTORY = 10;
  }

  /**
   * Obtém o histórico de um usuário.
   * @param {string} userId
   */
  getHistory(userId) {
    if (!this.sessions.has(userId)) {
      this.sessions.set(userId, []);
    }
    return this.sessions.get(userId);
  }

  /**
   * Adiciona uma mensagem ao histórico.
   * @param {string} userId
   * @param {"user" | "assistant"} role
   * @param {string} content
   */
  addMessage(userId, role, content) {
    const history = this.getHistory(userId);
    history.push({ role, content });

    if (history.length > this.MAX_HISTORY) {
      history.splice(0, history.length - this.MAX_HISTORY);
    }
  }

  /**
   * Limpa o histórico de um usuário específico.
   */
  clear(userId) {
    this.sessions.delete(userId);
  }
}

export const memory = new MemoryManager();
