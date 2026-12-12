// Cópia local do último cardápio válido. Recebe o armazenamento por parâmetro
// para poder ser testado em Node com um armazenamento falso.

export const CHAVE = 'cardapio:cache';
export const VALIDADE_MS = 30 * 24 * 60 * 60 * 1000;

function armazenamentoValido(armazenamento) {
  return Boolean(armazenamento && typeof armazenamento.getItem === 'function' && typeof armazenamento.setItem === 'function');
}

export function salvar(armazenamento, cardapio, versao = 1, agora = Date.now()) {
  if (!armazenamentoValido(armazenamento) || !cardapio) return false;
  try {
    armazenamento.setItem(CHAVE, JSON.stringify({ versao, gravadoEm: agora, cardapio }));
    return true;
  } catch {
    return false;
  }
}

export function ler(armazenamento, versao = 1, agora = Date.now()) {
  if (!armazenamentoValido(armazenamento)) return null;
  let bruto = null;
  try {
    bruto = armazenamento.getItem(CHAVE);
  } catch {
    return null;
  }
  if (!bruto) return null;
  let registro = null;
  try {
    registro = JSON.parse(bruto);
  } catch {
    return null;
  }
  if (!registro || typeof registro !== 'object') return null;
  if (registro.versao !== versao) return null;
  if (!registro.cardapio) return null;
  if (!Number.isFinite(registro.gravadoEm)) return null;
  if (agora - registro.gravadoEm > VALIDADE_MS) return null;
  return { cardapio: registro.cardapio, gravadoEm: registro.gravadoEm };
}

export function limpar(armazenamento) {
  if (!armazenamentoValido(armazenamento) || typeof armazenamento.removeItem !== 'function') return false;
  try {
    armazenamento.removeItem(CHAVE);
    return true;
  } catch {
    return false;
  }
}
