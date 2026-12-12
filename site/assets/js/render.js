// Montagem do DOM. Nenhum texto de dados entra por innerHTML: tudo passa por
// textContent. O módulo recebe as referências de elementos por parâmetro.

import { formatarPreco } from './format.js';

function elemento(tag, classe, texto) {
  const no = document.createElement(tag);
  if (classe) no.className = classe;
  if (texto !== undefined && texto !== null) no.textContent = texto;
  return no;
}

function montarFigura(item) {
  const figura = elemento('div', 'item-figura');
  if (item.foto) {
    const imagem = document.createElement('img');
    imagem.src = item.foto;
    imagem.alt = item.nome;
    imagem.loading = 'lazy';
    imagem.width = 800;
    imagem.height = 600;
    imagem.addEventListener('error', () => {
      figura.removeChild(imagem);
      figura.classList.add('item-figura-vazia');
      figura.appendChild(elemento('span', 'item-figura-texto', item.nome));
    });
    figura.appendChild(imagem);
  } else {
    figura.classList.add('item-figura-vazia');
    figura.appendChild(elemento('span', 'item-figura-texto', item.nome));
  }
  return figura;
}

function montarPrecos(precos) {
  const lista = elemento('div', 'item-precos');
  precos.forEach((variante) => {
    const par = elemento('span', 'item-preco-variante');
    par.appendChild(elemento('span', 'item-preco-rotulo', variante.rotulo));
    par.appendChild(elemento('span', 'item-preco', formatarPreco(variante.valor)));
    lista.appendChild(par);
  });
  return lista;
}

export function montarBanners(container, banners) {
  container.textContent = '';
  const lista = Array.isArray(banners) ? banners : [];
  container.hidden = lista.length === 0;
  lista.forEach((banner) => {
    const figura = elemento('div', 'banner');
    const imagem = document.createElement('img');
    imagem.src = banner.imagem;
    imagem.alt = banner.alt || '';
    imagem.loading = 'eager';
    imagem.width = 800;
    imagem.height = 600;
    figura.appendChild(imagem);
    container.appendChild(figura);
  });
}

export function montarCategorias(container, categorias, { aoEscolher } = {}) {
  container.textContent = '';
  categorias.forEach((categoria, indice) => {
    const botao = elemento('button', 'categoria', categoria.nome);
    botao.type = 'button';
    botao.dataset.categoria = categoria.id;
    botao.setAttribute('aria-pressed', indice === 0 ? 'true' : 'false');
    botao.addEventListener('click', () => {
      const destino = document.getElementById(`categoria-${categoria.id}`);
      if (destino) destino.scrollIntoView({ behavior: 'smooth', block: 'start' });
      Array.from(container.querySelectorAll('.categoria')).forEach((no) => no.setAttribute('aria-pressed', 'false'));
      botao.setAttribute('aria-pressed', 'true');
      if (typeof aoEscolher === 'function') aoEscolher(categoria);
    });
    container.appendChild(botao);
  });
}

export function montarItens(container, cardapio, { aoAbrirItem } = {}) {
  container.textContent = '';
  cardapio.categorias.forEach((categoria) => {
    const itens = cardapio.itens.filter((item) => item.categoria === categoria.id);
    if (itens.length === 0) return;

    const secao = document.createElement('section');
    secao.className = 'grupo';
    secao.id = `categoria-${categoria.id}`;
    secao.appendChild(elemento('h2', 'grupo-titulo', categoria.nome));
    if (categoria.nota) secao.appendChild(elemento('p', 'grupo-nota', categoria.nota));

    itens.forEach((item) => {
      const cartao = elemento('button', 'item');
      cartao.type = 'button';
      cartao.appendChild(montarFigura(item));

      const textos = elemento('div', 'item-textos');
      const linha = elemento('div', 'item-linha');
      linha.appendChild(elemento('span', 'item-nome', item.nome));
      if (item.precos.length === 0) {
        linha.appendChild(elemento('span', 'item-preco', formatarPreco(item.preco)));
      }
      textos.appendChild(linha);
      if (item.precos.length > 0) textos.appendChild(montarPrecos(item.precos));
      if (item.descricao) textos.appendChild(elemento('p', 'item-descricao', item.descricao));
      cartao.appendChild(textos);

      cartao.addEventListener('click', () => {
        if (typeof aoAbrirItem === 'function') aoAbrirItem(item);
      });
      secao.appendChild(cartao);
    });

    container.appendChild(secao);
  });
}

export function renderizar(refs, cardapio, { aoAbrirItem } = {}) {
  refs.cabecalho.textContent = '';
  refs.cabecalho.appendChild(elemento('h1', 'restaurante-nome', cardapio.restaurante.nome));
  if (cardapio.restaurante.horario) {
    refs.cabecalho.appendChild(elemento('p', 'restaurante-horario', cardapio.restaurante.horario));
  }
  if (cardapio.restaurante.endereco) {
    refs.cabecalho.appendChild(elemento('p', 'restaurante-endereco', cardapio.restaurante.endereco));
  }
  montarBanners(refs.banners, cardapio.banners);
  montarCategorias(refs.categorias, cardapio.categorias);
  montarItens(refs.lista, cardapio, { aoAbrirItem });
}

export function abrirFicha(item, { aoFechar } = {}) {
  const focoAnterior = document.activeElement;
  const posicaoRolagem = window.scrollY;

  const sobreposicao = elemento('div', 'ficha');
  sobreposicao.setAttribute('role', 'dialog');
  sobreposicao.setAttribute('aria-modal', 'true');
  sobreposicao.setAttribute('aria-label', item.nome);

  const barra = elemento('div', 'ficha-barra');
  const fechar = elemento('button', 'ficha-fechar', 'Voltar');
  fechar.type = 'button';
  barra.appendChild(fechar);

  const conteudo = elemento('div', 'ficha-conteudo');
  conteudo.appendChild(montarFigura(item));
  const linha = elemento('div', 'ficha-linha');
  linha.appendChild(elemento('h2', 'ficha-nome', item.nome));
  if (item.precos.length === 0) {
    linha.appendChild(elemento('span', 'ficha-preco', formatarPreco(item.preco)));
  }
  conteudo.appendChild(linha);
  if (item.precos.length > 0) {
    const variantes = montarPrecos(item.precos);
    variantes.className = 'item-precos ficha-precos';
    conteudo.appendChild(variantes);
  }
  if (item.descricao) conteudo.appendChild(elemento('p', 'ficha-descricao', item.descricao));

  sobreposicao.appendChild(barra);
  sobreposicao.appendChild(conteudo);
  document.body.appendChild(sobreposicao);
  document.body.classList.add('ficha-aberta');
  fechar.focus();

  function aoTeclar(evento) {
    if (evento.key === 'Escape') {
      evento.preventDefault();
      encerrar();
      return;
    }
    if (evento.key !== 'Tab') return;
    const focaveis = sobreposicao.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    if (focaveis.length === 0) return;
    const primeiro = focaveis[0];
    const ultimo = focaveis[focaveis.length - 1];
    if (evento.shiftKey && document.activeElement === primeiro) {
      evento.preventDefault();
      ultimo.focus();
    } else if (!evento.shiftKey && document.activeElement === ultimo) {
      evento.preventDefault();
      primeiro.focus();
    }
  }

  let encerrada = false;
  function encerrar() {
    if (encerrada) return;
    encerrada = true;
    document.removeEventListener('keydown', aoTeclar);
    if (sobreposicao.parentNode) sobreposicao.parentNode.removeChild(sobreposicao);
    document.body.classList.remove('ficha-aberta');
    window.scrollTo(0, posicaoRolagem);
    if (focoAnterior && typeof focoAnterior.focus === 'function') focoAnterior.focus();
    if (typeof aoFechar === 'function') aoFechar();
  }

  fechar.addEventListener('click', encerrar);
  sobreposicao.addEventListener('click', (evento) => {
    if (evento.target === sobreposicao) encerrar();
  });
  document.addEventListener('keydown', aoTeclar);

  return encerrar;
}
