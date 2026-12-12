// Contrato de rotas públicas: sobe um servidor com raiz em site/ e confere a
// superfície HTTP descrita em interfaces/rotas-publicas.md.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'site');

const tipos = {
  '.html': 'text/html',
  '.json': 'application/json',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
};

function servir(requisicao, resposta) {
  const caminho = decodeURIComponent((requisicao.url || '/').split('?')[0]);
  const alvo = path.normalize(path.join(raiz, caminho === '/' ? '/index.html' : caminho));
  if (!alvo.startsWith(raiz)) {
    resposta.writeHead(403);
    resposta.end();
    return;
  }
  fs.readFile(alvo, (erro, dados) => {
    if (erro) {
      resposta.writeHead(404, { 'Content-Type': 'text/plain' });
      resposta.end('nao encontrado');
      return;
    }
    resposta.writeHead(200, { 'Content-Type': tipos[path.extname(alvo)] || 'application/octet-stream' });
    resposta.end(dados);
  });
}

let servidor;
let base;

before(
  () =>
    new Promise((resolver) => {
      servidor = http.createServer(servir);
      servidor.listen(0, '127.0.0.1', () => {
        base = `http://127.0.0.1:${servidor.address().port}`;
        resolver();
      });
    })
);

after(() => new Promise((resolver) => servidor.close(resolver)));

async function pegar(caminho) {
  return fetch(base + caminho);
}

test('raiz serve a página do cardápio', async () => {
  const resposta = await pegar('/');
  assert.equal(resposta.status, 200);
  assert.match(resposta.headers.get('content-type') || '', /text\/html/);
});

test('arquivo de dados responde como JSON', async () => {
  const resposta = await pegar('/cardapio.json');
  assert.equal(resposta.status, 200);
  assert.match(resposta.headers.get('content-type') || '', /application\/json/);
  const dados = await resposta.json();
  assert.ok(Array.isArray(dados.itens) && dados.itens.length > 0, 'o arquivo servido deveria ter itens');
  assert.equal(dados.restaurante.nome, 'Caribe Beach Bar');
});

test('módulo de entrada responde como JavaScript', async () => {
  const resposta = await pegar('/assets/js/app.js');
  assert.equal(resposta.status, 200);
  assert.match(resposta.headers.get('content-type') || '', /javascript/);
});

test('estilo responde como CSS', async () => {
  const resposta = await pegar('/assets/css/styles.css');
  assert.equal(resposta.status, 200);
  assert.match(resposta.headers.get('content-type') || '', /text\/css/);
});

test('imagem de prato responde como SVG', async () => {
  const resposta = await pegar('/imagens/pratos/moqueca-de-peixe.svg');
  assert.equal(resposta.status, 200);
  assert.match(resposta.headers.get('content-type') || '', /image\/svg\+xml/);
});

test('banner responde como SVG', async () => {
  const resposta = await pegar('/imagens/banners/abertura.svg');
  assert.equal(resposta.status, 200);
  assert.match(resposta.headers.get('content-type') || '', /image\/svg\+xml/);
});

const internos = [
  '/.reversa/reversa-config.json',
  '/.agents/skills/reversa/SKILL.md',
  '/_reversa_sdd/prd.md',
  '/_reversa_forward/001-cardapio-visual-publicado/requirements.md',
  '/testes/schema.test.mjs',
];

for (const caminho of internos) {
  test('rota interna responde 404: ' + caminho, async () => {
    const resposta = await pegar(caminho);
    assert.equal(resposta.status, 404);
  });
}
