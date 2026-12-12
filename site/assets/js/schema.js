// Validação pura do cardápio. Não toca no DOM: é usada pelo navegador e pelos testes em Node.

export const VERSAO_ESQUEMA = 1;

function textoValido(valor) {
  return typeof valor === 'string' && valor.trim().length > 0;
}

/** Converte uma posição em caracteres para linha e coluna (1-based). */
export function localizarLinha(texto, posicao) {
  if (typeof posicao !== 'number' || posicao < 0 || posicao > texto.length) return null;
  const trecho = texto.slice(0, posicao);
  const ultimaQuebra = trecho.lastIndexOf('\n');
  return { linha: trecho.split('\n').length, coluna: posicao - ultimaQuebra };
}

/** Extrai linha, coluna ou posição a partir da mensagem de erro do JSON.parse. */
export function extrairPosicao(mensagem) {
  if (typeof mensagem !== 'string') return null;
  const comLinha = /line\s+(\d+)\s+column\s+(\d+)/i.exec(mensagem);
  if (comLinha) return { linha: Number(comLinha[1]), coluna: Number(comLinha[2]) };
  const comPosicao = /position\s+(\d+)/i.exec(mensagem);
  if (comPosicao) return { posicao: Number(comPosicao[1]) };
  return null;
}

/** Lê o texto JSON e devolve dados ou um erro com a linha localizada. */
export function lerTexto(texto) {
  try {
    return { ok: true, dados: JSON.parse(texto) };
  } catch (erro) {
    const posicao = extrairPosicao(erro.message);
    let linha = null;
    let coluna = null;
    if (posicao && posicao.linha) {
      linha = posicao.linha;
      coluna = posicao.coluna;
    } else if (posicao && posicao.posicao != null) {
      const achado = localizarLinha(texto, posicao.posicao);
      if (achado) {
        linha = achado.linha;
        coluna = achado.coluna;
      }
    }
    return { ok: false, erro: { mensagem: 'O arquivo do cardápio tem um erro de sintaxe.', linha, coluna } };
  }
}

function compararOrdem(a, b) {
  const ordemA = Number.isFinite(a.ordem) ? a.ordem : Number.MAX_SAFE_INTEGER;
  const ordemB = Number.isFinite(b.ordem) ? b.ordem : Number.MAX_SAFE_INTEGER;
  return ordemA - ordemB;
}

/** Aplica as regras V-01 a V-07 e devolve cardápio normalizado e descartes. */
export function validar(dados) {
  const descartes = [];

  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) {
    return { ok: false, erro: { mensagem: 'O arquivo do cardápio precisa ser um objeto JSON.' }, descartes };
  }

  const restaurante = dados.restaurante;
  if (!restaurante || typeof restaurante !== 'object' || !textoValido(restaurante.nome)) {
    return { ok: false, erro: { mensagem: 'O cardápio precisa informar o nome do restaurante.' }, descartes };
  }

  const categorias = [];
  const idsCategoria = new Set();
  const listaCategorias = Array.isArray(dados.categorias) ? dados.categorias : [];
  listaCategorias.forEach((categoria, indice) => {
    if (!categoria || typeof categoria !== 'object' || !textoValido(categoria.id) || !textoValido(categoria.nome)) {
      descartes.push({ tipo: 'categoria', indice, motivo: 'identificador ou nome ausente' });
      return;
    }
    if (idsCategoria.has(categoria.id)) {
      descartes.push({ tipo: 'categoria', indice, id: categoria.id, motivo: 'identificador duplicado' });
      return;
    }
    idsCategoria.add(categoria.id);
    categorias.push({
      id: categoria.id.trim(),
      nome: categoria.nome.trim(),
      ordem: Number.isFinite(categoria.ordem) ? categoria.ordem : null,
      nota: textoValido(categoria.nota) ? categoria.nota.trim() : null,
    });
  });
  categorias.sort(compararOrdem);

  const banners = [];
  const listaBanners = Array.isArray(dados.banners) ? dados.banners : [];
  listaBanners.forEach((banner, indice) => {
    if (!banner || typeof banner !== 'object' || !textoValido(banner.imagem)) {
      descartes.push({ tipo: 'banner', indice, motivo: 'imagem ausente' });
      return;
    }
    if (!textoValido(banner.alt)) {
      descartes.push({ tipo: 'banner', indice, motivo: 'texto alternativo ausente' });
    }
    banners.push({ imagem: banner.imagem.trim(), alt: textoValido(banner.alt) ? banner.alt.trim() : '' });
  });

  const itens = [];
  const idsItem = new Set();
  const listaItens = Array.isArray(dados.itens) ? dados.itens : [];
  listaItens.forEach((item, indice) => {
    const base = { tipo: 'item', indice, id: (item && item.id) || null };
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      descartes.push({ ...base, motivo: 'item inválido' });
      return;
    }
    if (!textoValido(item.id)) {
      descartes.push({ ...base, motivo: 'identificador ausente' });
      return;
    }
    if (idsItem.has(item.id)) {
      descartes.push({ ...base, motivo: 'identificador duplicado' });
      return;
    }
    if (!textoValido(item.nome)) {
      descartes.push({ ...base, motivo: 'nome ausente' });
      return;
    }
    const precoUnico =
      typeof item.preco === 'number' && Number.isFinite(item.preco) && item.preco > 0 ? item.preco : null;
    const precos = Array.isArray(item.precos)
      ? item.precos
          .filter(
            (variante) =>
              variante &&
              typeof variante === 'object' &&
              textoValido(variante.rotulo) &&
              typeof variante.valor === 'number' &&
              Number.isFinite(variante.valor) &&
              variante.valor > 0,
          )
          .map((variante) => ({ rotulo: variante.rotulo.trim(), valor: variante.valor }))
      : [];
    if (precoUnico === null && precos.length === 0) {
      descartes.push({ ...base, motivo: item.preco === undefined ? 'preço ausente' : 'preço inválido' });
      return;
    }
    if (!textoValido(item.categoria)) {
      descartes.push({ ...base, motivo: 'categoria ausente' });
      return;
    }
    if (!idsCategoria.has(item.categoria)) {
      descartes.push({ ...base, motivo: 'categoria inexistente', categoria: item.categoria });
      return;
    }
    idsItem.add(item.id);
    itens.push({
      id: item.id.trim(),
      nome: item.nome.trim(),
      descricao: textoValido(item.descricao) ? item.descricao.trim() : '',
      preco: precoUnico,
      precos,
      categoria: item.categoria,
      foto: textoValido(item.foto) ? item.foto.trim() : null,
      tags: Array.isArray(item.tags) ? item.tags.filter((tag) => typeof tag === 'string') : [],
    });
  });

  return {
    ok: true,
    cardapio: {
      restaurante: {
        nome: restaurante.nome.trim(),
        horario: textoValido(restaurante.horario) ? restaurante.horario.trim() : null,
        endereco: textoValido(restaurante.endereco) ? restaurante.endereco.trim() : null,
      },
      banners,
      categorias,
      itens,
    },
    descartes,
  };
}

/** Caminho completo: texto do arquivo para cardápio validado. */
export function validarTexto(texto) {
  const lido = lerTexto(texto);
  if (!lido.ok) return { ok: false, erro: lido.erro, descartes: [] };
  return validar(lido.dados);
}
