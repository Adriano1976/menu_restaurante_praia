// Estrutura da pasta publicada: referências resolvem, dados válidos e nenhuma
// pasta de trabalho dentro de site/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { validar } from '../site/assets/js/schema.js';

const raizProjeto = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = path.join(raizProjeto, 'site');

test('index.html referencia apenas arquivos existentes dentro de site', () => {
  const html = fs.readFileSync(path.join(site, 'index.html'), 'utf8');
  const referencias = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
  const locais = referencias.filter((r) => !/^(https?:|data:|#|mailto:)/.test(r));
  assert.ok(locais.length >= 2, 'esperava ao menos duas referências locais');
  for (const referencia of locais) {
    assert.ok(!referencia.startsWith('/'), 'caminho absoluto encontrado: ' + referencia);
    assert.ok(fs.existsSync(path.join(site, referencia)), 'referência ausente: ' + referencia);
  }
});

test('cardapio.json é válido e todas as imagens existem em site', () => {
  const dados = JSON.parse(fs.readFileSync(path.join(site, 'cardapio.json'), 'utf8'));
  const resultado = validar(dados);
  assert.equal(resultado.ok, true);
  assert.equal(resultado.descartes.length, 0, 'itens descartados: ' + JSON.stringify(resultado.descartes));
  const imagens = [
    ...resultado.cardapio.banners.map((b) => b.imagem),
    ...resultado.cardapio.itens.map((i) => i.foto).filter(Boolean),
  ];
  for (const imagem of imagens) {
    assert.ok(fs.existsSync(path.join(site, imagem)), 'imagem ausente: ' + imagem);
  }
  assert.equal(
    resultado.cardapio.itens.length,
    dados.itens.length,
    'algum item do arquivo foi descartado na validação',
  );
  assert.ok(
    resultado.cardapio.itens.some((item) => item.precos.length > 0),
    'esperava ao menos um item com variantes de preço',
  );
});

test('as categorias publicadas são as três do cardápio real', () => {
  const dados = JSON.parse(fs.readFileSync(path.join(site, 'cardapio.json'), 'utf8'));
  const resultado = validar(dados);
  assert.deepEqual(
    resultado.cardapio.categorias.map((c) => c.id),
    ['petiscos', 'pratos', 'bebidas'],
  );
  for (const categoria of resultado.cardapio.categorias) {
    const total = resultado.cardapio.itens.filter((i) => i.categoria === categoria.id).length;
    assert.ok(total > 0, 'categoria vazia publicada: ' + categoria.id);
  }
});

test('site/ não contém pasta de trabalho do Reversa', () => {
  for (const proibida of ['.reversa', '.agents', '_reversa_sdd', '_reversa_forward', 'testes', '.git']) {
    assert.equal(fs.existsSync(path.join(site, proibida)), false, 'pasta publicada indevidamente: ' + proibida);
  }
});

test('netlify.toml publica site/ sem bloqueio por rota', () => {
  const toml = fs.readFileSync(path.join(raizProjeto, 'netlify.toml'), 'utf8');
  assert.match(toml, /publish\s*=\s*"site"/);
  assert.equal(toml.includes('[[redirects]]'), false, 'bloqueio por rota deveria ter saído');
  assert.match(toml, /max-age=31536000/, 'cache de imagem ausente');
  assert.match(toml, /max-age=60/, 'cache de HTML ausente');
});

test('conteúdo publicado informa horário e endereço do restaurante', () => {
  const dados = JSON.parse(fs.readFileSync(path.join(site, 'cardapio.json'), 'utf8'));
  const resultado = validar(dados);
  assert.equal(resultado.ok, true);
  const { horario, endereco } = resultado.cardapio.restaurante;
  assert.ok(typeof horario === 'string' && horario.trim().length > 0, 'horário ausente no conteúdo publicado');
  assert.ok(typeof endereco === 'string' && endereco.trim().length > 0, 'endereço ausente no conteúdo publicado');
});

test('site não cria link nem afirma estado de aberto ou fechado', () => {
  const fontes = ['render.js', 'app.js'].map((nome) =>
    fs.readFileSync(path.join(site, 'assets', 'js', nome), 'utf8'),
  );
  for (const fonte of fontes) {
    assert.equal(/createElement\(\s*['"]a['"]\s*\)/.test(fonte), false, 'criação de link encontrada no site');
    assert.equal(/toLocaleTimeString|toLocaleDateString|getHours\(|getDay\(/.test(fonte), false, 'cálculo de horário encontrado no site');
    assert.equal(/aberto agora|fechado agora|está aberto|está fechado/i.test(fonte), false, 'afirmação de estado encontrada no site');
  }
});
