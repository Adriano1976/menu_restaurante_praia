import test from 'node:test';
import assert from 'node:assert/strict';

import { salvar, ler, limpar, CHAVE, VALIDADE_MS } from '../site/assets/js/cache.js';

class ArmazenamentoFalso {
  constructor() {
    this.mapa = new Map();
  }

  getItem(chave) {
    return this.mapa.has(chave) ? this.mapa.get(chave) : null;
  }

  setItem(chave, valor) {
    this.mapa.set(chave, String(valor));
  }

  removeItem(chave) {
    this.mapa.delete(chave);
  }
}

const cardapio = { restaurante: { nome: 'Caribe Beach Bar' }, banners: [], categorias: [], itens: [] };

test('grava e lê a cópia do cardápio', () => {
  const armazenamento = new ArmazenamentoFalso();
  const agora = 1_700_000_000_000;
  assert.equal(salvar(armazenamento, cardapio, 1, agora), true);
  const lido = ler(armazenamento, 1, agora + 1000);
  assert.equal(lido.cardapio.restaurante.nome, 'Caribe Beach Bar');
  assert.equal(lido.gravadoEm, agora);
});

test('descarta a cópia quando a versão do esquema muda', () => {
  const armazenamento = new ArmazenamentoFalso();
  const agora = 1_700_000_000_000;
  salvar(armazenamento, cardapio, 1, agora);
  assert.equal(ler(armazenamento, 2, agora + 1000), null);
});

test('descarta a cópia expirada', () => {
  const armazenamento = new ArmazenamentoFalso();
  const agora = 1_700_000_000_000;
  salvar(armazenamento, cardapio, 1, agora);
  assert.equal(ler(armazenamento, 1, agora + VALIDADE_MS + 1), null);
});

test('aceita a cópia dentro da validade', () => {
  const armazenamento = new ArmazenamentoFalso();
  const agora = 1_700_000_000_000;
  salvar(armazenamento, cardapio, 1, agora);
  assert.ok(ler(armazenamento, 1, agora + VALIDADE_MS - 1));
});

test('sobrevive a armazenamento ausente', () => {
  assert.equal(salvar(null, cardapio), false);
  assert.equal(ler(null), null);
  assert.equal(limpar(null), false);
});

test('devolve nulo quando o conteúdo guardado está corrompido', () => {
  const armazenamento = new ArmazenamentoFalso();
  armazenamento.setItem(CHAVE, '{quebrado');
  assert.equal(ler(armazenamento, 1, Date.now()), null);
});

test('limpa a cópia guardada', () => {
  const armazenamento = new ArmazenamentoFalso();
  const agora = 1_700_000_000_000;
  salvar(armazenamento, cardapio, 1, agora);
  assert.equal(limpar(armazenamento), true);
  assert.equal(ler(armazenamento, 1, agora + 1000), null);
});
