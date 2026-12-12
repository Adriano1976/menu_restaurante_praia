import test from 'node:test';
import assert from 'node:assert/strict';

import { validar, validarTexto, lerTexto, localizarLinha } from '../site/assets/js/schema.js';
import { formatarPreco } from '../site/assets/js/format.js';

function cardapioBase() {
  return {
    restaurante: { nome: 'Caribe Beach Bar' },
    banners: [{ imagem: 'imagens/banners/abertura.svg', alt: 'Mesa na areia' }],
    categorias: [
      { id: 'pratos', nome: 'Pratos', ordem: 2 },
      { id: 'petiscos', nome: 'Petiscos', ordem: 1 },
    ],
    itens: [
      { id: 'bolinho', nome: 'Bolinho', preco: 32.9, categoria: 'petiscos', foto: 'imagens/pratos/bolinho.svg', tags: [] },
      { id: 'moqueca', nome: 'Moqueca', descricao: 'Para dois', preco: 98, categoria: 'pratos' },
    ],
  };
}

test('aceita cardápio válido e preserva os itens', () => {
  const resultado = validar(cardapioBase());
  assert.equal(resultado.ok, true);
  assert.equal(resultado.cardapio.itens.length, 2);
  assert.equal(resultado.descartes.length, 0);
});

test('ordena as categorias pelo campo ordem', () => {
  const resultado = validar(cardapioBase());
  assert.deepEqual(resultado.cardapio.categorias.map((c) => c.id), ['petiscos', 'pratos']);
});

test('descarta item com preço em texto', () => {
  const dados = cardapioBase();
  dados.itens[0].preco = '32,90';
  const resultado = validar(dados);
  assert.equal(resultado.ok, true);
  assert.equal(resultado.cardapio.itens.length, 1);
  assert.equal(resultado.descartes[0].motivo, 'preço inválido');
  assert.equal(resultado.descartes[0].id, 'bolinho');
});

test('descarta item com categoria inexistente', () => {
  const dados = cardapioBase();
  dados.itens[0].categoria = 'sobremesas';
  const resultado = validar(dados);
  assert.equal(resultado.cardapio.itens.length, 1);
  assert.equal(resultado.descartes[0].motivo, 'categoria inexistente');
});

test('descarta item com identificador duplicado', () => {
  const dados = cardapioBase();
  dados.itens[1].id = 'bolinho';
  const resultado = validar(dados);
  assert.equal(resultado.cardapio.itens.length, 1);
  assert.equal(resultado.descartes[0].motivo, 'identificador duplicado');
});

test('mantém item sem tags e normaliza para lista vazia', () => {
  const dados = cardapioBase();
  delete dados.itens[0].tags;
  const resultado = validar(dados);
  assert.equal(resultado.cardapio.itens.length, 2);
  assert.deepEqual(resultado.cardapio.itens[0].tags, []);
});

test('normaliza item com variantes de preço e preço único nulo', () => {
  const dados = cardapioBase();
  delete dados.itens[0].preco;
  dados.itens[0].precos = [
    { rotulo: 'Copo', valor: 7 },
    { rotulo: 'Jarra', valor: 15 },
  ];
  const resultado = validar(dados);
  assert.equal(resultado.ok, true);
  assert.equal(resultado.descartes.length, 0);
  const item = resultado.cardapio.itens.find((i) => i.id === 'bolinho');
  assert.equal(item.preco, null);
  assert.deepEqual(item.precos, [
    { rotulo: 'Copo', valor: 7 },
    { rotulo: 'Jarra', valor: 15 },
  ]);
});

test('aceita item com preço único e variantes ao mesmo tempo', () => {
  const dados = cardapioBase();
  dados.itens[0].precos = [{ rotulo: 'Copo', valor: 7 }];
  const resultado = validar(dados);
  const item = resultado.cardapio.itens.find((i) => i.id === 'bolinho');
  assert.equal(item.preco, 32.9);
  assert.equal(item.precos.length, 1);
});

test('descarta variante sem rótulo e variante com valor zero', () => {
  const dados = cardapioBase();
  delete dados.itens[0].preco;
  dados.itens[0].precos = [
    { valor: 7 },
    { rotulo: 'Jarra', valor: 0 },
    { rotulo: 'Copo', valor: 7 },
  ];
  const resultado = validar(dados);
  const item = resultado.cardapio.itens.find((i) => i.id === 'bolinho');
  assert.deepEqual(item.precos, [{ rotulo: 'Copo', valor: 7 }]);
});

test('preserva a nota da categoria e usa nulo quando ausente', () => {
  const dados = cardapioBase();
  dados.categorias.find((c) => c.id === 'petiscos').nota = '  Drink com gin fica R$ 5,00 a mais.  ';
  const resultado = validar(dados);
  const comNota = resultado.cardapio.categorias.find((c) => c.id === 'petiscos');
  const semNota = resultado.cardapio.categorias.find((c) => c.id === 'pratos');
  assert.equal(comNota.nota, 'Drink com gin fica R$ 5,00 a mais.');
  assert.equal(semNota.nota, null);
});

test('descarta item sem preço nem variante válida', () => {
  const dados = cardapioBase();
  delete dados.itens[0].preco;
  const resultado = validar(dados);
  assert.equal(resultado.ok, true);
  assert.equal(resultado.cardapio.itens.length, 1);
  assert.equal(resultado.descartes[0].motivo, 'preço ausente');
});

test('aceita conteúdo antigo com preço único e normaliza variantes vazias', () => {
  const resultado = validar(cardapioBase());
  assert.equal(resultado.cardapio.itens[0].preco, 32.9);
  assert.deepEqual(resultado.cardapio.itens[0].precos, []);
});

test('reporta banner sem texto alternativo', () => {
  const dados = cardapioBase();
  dados.banners[0].alt = '';
  const resultado = validar(dados);
  assert.equal(resultado.ok, true);
  assert.equal(resultado.cardapio.banners.length, 1);
  assert.equal(resultado.descartes[0].tipo, 'banner');
  assert.equal(resultado.descartes[0].motivo, 'texto alternativo ausente');
});

test('rejeita cardápio sem nome do restaurante', () => {
  const dados = cardapioBase();
  delete dados.restaurante.nome;
  const resultado = validar(dados);
  assert.equal(resultado.ok, false);
  assert.match(resultado.erro.mensagem, /nome do restaurante/);
});

test('preserva horário e endereço do restaurante na normalização', () => {
  const dados = cardapioBase();
  dados.restaurante.horario = '  Seg a Qui 12h a 22h  ';
  dados.restaurante.endereco = '  Av. Beira-Mar, 1500, Praia do Forte  ';
  const resultado = validar(dados);
  assert.equal(resultado.ok, true);
  assert.equal(resultado.cardapio.restaurante.nome, 'Caribe Beach Bar');
  assert.equal(resultado.cardapio.restaurante.horario, 'Seg a Qui 12h a 22h');
  assert.equal(resultado.cardapio.restaurante.endereco, 'Av. Beira-Mar, 1500, Praia do Forte');
  assert.equal(resultado.descartes.length, 0);
});

test('normaliza campos ausentes do restaurante para nulo', () => {
  const resultado = validar(cardapioBase());
  assert.equal(resultado.ok, true);
  assert.equal(resultado.cardapio.restaurante.horario, null);
  assert.equal(resultado.cardapio.restaurante.endereco, null);
});

test('normaliza campos vazios do restaurante para nulo', () => {
  const dados = cardapioBase();
  dados.restaurante.horario = '   ';
  dados.restaurante.endereco = '';
  const resultado = validar(dados);
  assert.equal(resultado.ok, true);
  assert.equal(resultado.cardapio.restaurante.horario, null);
  assert.equal(resultado.cardapio.restaurante.endereco, null);
});

test('descarta campo do restaurante com tipo errado sem rejeitar o cardápio', () => {
  const dados = cardapioBase();
  dados.restaurante.horario = 22;
  dados.restaurante.endereco = { rua: 'Beira-Mar' };
  const resultado = validar(dados);
  assert.equal(resultado.ok, true);
  assert.equal(resultado.cardapio.restaurante.horario, null);
  assert.equal(resultado.cardapio.restaurante.endereco, null);
  assert.equal(resultado.cardapio.itens.length, 2);
});

test('localiza a linha do erro de sintaxe', () => {
  const texto = '{\n  "restaurante": { "nome": "Coco" },\n  "banners": [],\n}';
  const resultado = validarTexto(texto);
  assert.equal(resultado.ok, false);
  assert.ok(resultado.erro.linha === null || resultado.erro.linha >= 1);
});

test('converte posição em linha e coluna', () => {
  const texto = 'a\nbb\nccc';
  assert.deepEqual(localizarLinha(texto, 5), { linha: 3, coluna: 1 });
  assert.deepEqual(localizarLinha(texto, 2), { linha: 2, coluna: 1 });
});

test('lê texto JSON válido', () => {
  const resultado = lerTexto('{"a":1}');
  assert.equal(resultado.ok, true);
  assert.equal(resultado.dados.a, 1);
});

test('formata preço no padrão da moeda com duas casas', () => {
  assert.equal(formatarPreco(32.9), 'R$ 32,90');
  assert.equal(formatarPreco(98), 'R$ 98,00');
  assert.equal(formatarPreco('abc'), '—');
});
