// Ponto de entrada da página: estados de carregamento, erro, aviso e ligação
// dos eventos de abertura da ficha.

import { carregar } from './data.js';
import { renderizar, abrirFicha } from './render.js';

const refs = {
  cabecalho: document.getElementById('cabecalho'),
  banners: document.getElementById('banners'),
  categorias: document.getElementById('categorias'),
  lista: document.getElementById('lista'),
  estado: document.getElementById('estado'),
};

let emAndamento = false;

function armazenamentoSeguro() {
  try {
    const armazenamento = window.localStorage;
    const sonda = '__cardapio_sonda__';
    armazenamento.setItem(sonda, '1');
    armazenamento.removeItem(sonda);
    return armazenamento;
  } catch {
    return null;
  }
}

function limparEstado() {
  refs.estado.textContent = '';
  refs.estado.hidden = true;
  refs.estado.className = 'estado';
}

function mostrarEstado(mensagem, { tipo = 'info', tentar = false } = {}) {
  refs.estado.textContent = '';
  refs.estado.hidden = false;
  refs.estado.className = `estado estado-${tipo}`;

  const texto = document.createElement('p');
  texto.className = 'estado-texto';
  texto.textContent = mensagem;
  refs.estado.appendChild(texto);

  if (tentar) {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'estado-acao';
    botao.textContent = 'Tentar novamente';
    botao.addEventListener('click', iniciar);
    refs.estado.appendChild(botao);
  }
}

async function iniciar() {
  if (emAndamento) return;
  emAndamento = true;
  limparEstado();
  mostrarEstado('Carregando o cardápio…', { tipo: 'carregando' });

  const resultado = await carregar({ url: 'cardapio.json', armazenamento: armazenamentoSeguro() });

  if (resultado.origem === 'erro') {
    const mensagem = resultado.erro && resultado.erro.mensagem ? resultado.erro.mensagem : 'Cardápio indisponível no momento.';
    const linha = resultado.erro && resultado.erro.linha ? ` (linha ${resultado.erro.linha})` : '';
    mostrarEstado(`${mensagem}${linha}`, { tipo: 'erro', tentar: true });
    emAndamento = false;
    return;
  }

  renderizar(refs, resultado.cardapio, {
    aoAbrirItem: (item) => abrirFicha(item),
  });

  limparEstado();

  if (resultado.origem === 'cache' && resultado.aviso) {
    mostrarEstado(resultado.aviso, { tipo: 'aviso' });
  }

  if (Array.isArray(resultado.descartes) && resultado.descartes.length > 0) {
    console.warn('Itens ignorados na leitura do cardápio:', resultado.descartes);
  }

  emAndamento = false;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', iniciar);
} else {
  iniciar();
}
