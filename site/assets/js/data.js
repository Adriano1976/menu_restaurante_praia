// Camada de dados: lê o arquivo, valida, grava no cache e cai para a cópia
// anterior quando a leitura falha. Todas as dependências externas entram por
// parâmetro, para permitir teste sem navegador.

import { validarTexto, VERSAO_ESQUEMA } from './schema.js';
import { ler as lerCache, salvar as salvarCache } from './cache.js';

export const AVISO_CACHE = 'Cardápio em atualização — mostrando a última versão válida.';
export const ERRO_INDISPONIVEL = 'Cardápio indisponível no momento. Tente novamente em instantes.';

function comAviso(resultado) {
  return { ...resultado, aviso: AVISO_CACHE };
}

export async function carregar({
  url = 'cardapio.json',
  armazenamento = null,
  buscar = null,
  versao = VERSAO_ESQUEMA,
  agora = Date.now(),
} = {}) {
  const buscarArquivo = buscar || (typeof fetch === 'function' ? fetch : null);
  const anterior = () => lerCache(armazenamento, versao, agora);

  if (!buscarArquivo) {
    const cache = anterior();
    if (cache) return comAviso({ origem: 'cache', cardapio: cache.cardapio, erro: { mensagem: ERRO_INDISPONIVEL }, descartes: [] });
    return { origem: 'erro', erro: { mensagem: ERRO_INDISPONIVEL }, descartes: [] };
  }

  try {
    const resposta = await buscarArquivo(url, { cache: 'no-cache' });
    if (!resposta || !resposta.ok) {
      throw new Error('O arquivo do cardápio não foi encontrado.');
    }
    const texto = await resposta.text();
    const resultado = validarTexto(texto);

    if (!resultado.ok) {
      const cache = anterior();
      if (cache) return comAviso({ origem: 'cache', cardapio: cache.cardapio, erro: resultado.erro, descartes: [] });
      return { origem: 'erro', erro: resultado.erro, descartes: [] };
    }

    salvarCache(armazenamento, resultado.cardapio, versao, agora);
    return { origem: 'arquivo', cardapio: resultado.cardapio, descartes: resultado.descartes };
  } catch (erro) {
    const cache = anterior();
    if (cache) return comAviso({ origem: 'cache', cardapio: cache.cardapio, erro: { mensagem: ERRO_INDISPONIVEL }, descartes: [] });
    return { origem: 'erro', erro: { mensagem: ERRO_INDISPONIVEL }, descartes: [] };
  }
}
