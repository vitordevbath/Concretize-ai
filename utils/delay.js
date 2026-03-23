/**
 * Simula um atraso aleatório entre min e max segundos.
 * @param {number} min
 * @param {number} max
 */
export const delay = (min = 1, max = 3) => {
  const ms = Math.floor(Math.random() * (max - min + 1) + min) * 1000;
  return new Promise((resolve) => setTimeout(resolve, ms));
};
