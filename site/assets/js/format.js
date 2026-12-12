// Formatação de preço no padrão brasileiro. Função pura, sem DOM.

const formatador = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Recebe 32.9 e devolve "R$ 32,90". Valor inválido devolve um travessão. */
export function formatarPreco(valor) {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) return '—';
  // Intl usa espaço inseparável depois do símbolo; normalizamos para espaço comum.
  return formatador.format(valor).replace(/\u00A0/g, ' ');
}
