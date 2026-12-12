// Cápsula de reprodução do BUG-20261211-DIPR.
// O módulo `app` toca o DOM direto e não tinha teste (dívida DT-03). Este arquivo monta um DOM
// mínimo, importa o app real e observa o que fica na tela em cada um dos três desfechos de carga.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const appUrl = pathToFileURL(path.join(raiz, 'site', 'assets', 'js', 'app.js')).href;

const IDS = ['cabecalho', 'banners', 'categorias', 'lista', 'estado'];
let instancia = 0;

function criarElemento(tag) {
  const no = {
    tagName: String(tag).toUpperCase(),
    children: [],
    _texto: '',
    className: '',
    hidden: false,
    dataset: {},
    attrs: {},
    classList: {
      add(classe) {
        no.className = no.className ? `${no.className} ${classe}` : classe;
      },
      remove(classe) {
        no.className = no.className.split(' ').filter((c) => c !== classe).join(' ');
      },
    },
    appendChild(filho) {
      no.children.push(filho);
      return filho;
    },
    removeChild(filho) {
      no.children = no.children.filter((f) => f !== filho);
      return filho;
    },
    addEventListener() {},
    removeEventListener() {},
    setAttribute(nome, valor) {
      no.attrs[nome] = String(valor);
    },
    getAttribute(nome) {
      return nome in no.attrs ? no.attrs[nome] : null;
    },
    querySelectorAll() {
      return [];
    },
    querySelector() {
      return null;
    },
    focus() {},
    remove() {},
    scrollIntoView() {},
    get textContent() {
      return no.children.length > 0
        ? no.children.map((filho) => filho.textContent).join('')
        : no._texto;
    },
    set textContent(valor) {
      no._texto = valor === null || valor === undefined ? '' : String(valor);
      if (no._texto === '') no.children = [];
    },
  };
  return no;
}

function criarArmazenamento() {
  const dados = new Map();
  return {
    getItem: (chave) => (dados.has(chave) ? dados.get(chave) : null),
    setItem: (chave, valor) => dados.set(chave, String(valor)),
    removeItem: (chave) => dados.delete(chave),
  };
}

const CARDAPIO = {
  restaurante: {
    nome: 'Caribe Beach Bar',
    horario: 'Seg a Qui 12h a 22h',
    endereco: 'Av. Beira-Mar, 1500',
  },
  banners: [],
  categorias: [{ id: 'pratos', nome: 'Pratos', ordem: 1 }],
  itens: [{ id: 'moqueca', nome: 'Moqueca', preco: 98, categoria: 'pratos' }],
};

/** Monta o DOM falso e devolve os elementos por id. */
function montarDom() {
  const porId = new Map();
  for (const id of IDS) {
    const elemento = criarElemento('div');
    elemento.id = id;
    porId.set(id, elemento);
  }
  globalThis.document = {
    readyState: 'complete',
    body: criarElemento('body'),
    activeElement: null,
    getElementById: (id) => porId.get(id) || null,
    createElement: criarElemento,
    addEventListener() {},
    removeEventListener() {},
  };
  globalThis.window = {
    localStorage: criarArmazenamento(),
    scrollY: 0,
    addEventListener() {},
  };
  return porId;
}

async function esperarAssentamento() {
  for (let i = 0; i < 10; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

/**
 * Importa o app com um sufixo de consulta para forçar um módulo novo a cada caso,
 * e espera a carga terminar.
 */
async function abrirCardapio({ buscar, cache }) {
  const porId = montarDom();
  if (cache) {
    globalThis.window.localStorage.setItem('cardapio:cache', JSON.stringify(cache));
  }
  globalThis.fetch = buscar;
  instancia += 1;
  await import(`${appUrl}?caso=${instancia}`);
  await esperarAssentamento();
  return porId;
}

function sucesso() {
  return async () => ({ ok: true, status: 200, text: async () => JSON.stringify(CARDAPIO) });
}

function falha() {
  return async () => {
    throw new Error('rede fora');
  };
}

test('depois de carregar com sucesso, a caixa de estado fica oculta e sem texto', async () => {
  const porId = await abrirCardapio({ buscar: sucesso() });
  const estado = porId.get('estado');

  assert.equal(estado.hidden, true, 'a caixa de estado deveria estar oculta depois do sucesso');
  assert.equal(estado.textContent, '', 'a caixa de estado não deveria anunciar nada depois do sucesso');
  assert.equal(/carregando/i.test(estado.className), false, 'a caixa de estado manteve a classe de carregamento');
});

test('o cardápio é desenhado quando a carga dá certo', async () => {
  const porId = await abrirCardapio({ buscar: sucesso() });
  const cabecalho = porId.get('cabecalho');
  const lista = porId.get('lista');

  assert.equal(cabecalho.children.length, 3, 'cabeçalho deveria ter nome, horário e endereço');
  assert.equal(lista.children.length, 1, 'uma categoria com itens deveria virar uma seção');
});

test('falha de leitura sem cópia local mostra erro com botão de tentar novamente', async () => {
  const porId = await abrirCardapio({ buscar: falha() });
  const estado = porId.get('estado');

  assert.equal(estado.hidden, false, 'o erro precisa ficar visível');
  assert.match(estado.textContent, /indisponível/i);
  assert.match(estado.className, /estado-erro/);
  assert.ok(estado.children.some((filho) => filho.tagName === 'BUTTON'), 'faltou o botão de tentar novamente');
});

test('falha de leitura com cópia local mostra o aviso de atualização', async () => {
  const cache = {
    versao: 1,
    gravadoEm: Date.now(),
    cardapio: { restaurante: { nome: 'Caribe Beach Bar' }, banners: [], categorias: [], itens: [] },
  };
  const porId = await abrirCardapio({ buscar: falha(), cache });
  const estado = porId.get('estado');

  assert.equal(estado.hidden, false, 'o aviso de cópia local precisa ficar visível');
  assert.match(estado.textContent, /atualização/i);
  assert.match(estado.className, /estado-aviso/);
});
