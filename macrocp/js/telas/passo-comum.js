// Peças comuns aos quatro passo a passo: faixa do choque, trilha das etapas agrupadas por fase, placar das variáveis, cabeçalho do cartão, conferência recolhível e navegação.

import { md, escapar } from '../texto.js';

const semP = (h) => h.replace(/^<p>|<\/p>$/g, '');

/** Variável e índice no formato y_0 viram HTML com subscrito. */
export function nomeVar(s) {
  return escapar(s).replace(/_\{?([A-Za-z0-9*]+)\}?/g, '<sub>$1</sub>');
}

/** Faixa logo abaixo dos seletores com o gatilho do choque, visível em todas as etapas (o nome e o regime já aparecem nos seletores). */
export function faixaChoque(nome, contexto, gatilho) {
  if (!gatilho) return '';
  return `<div class="faixa-choque" aria-label="${escapar(nome)}${contexto ? `, ${escapar(contexto)}` : ''}"><p class="faixa-gatilho">${semP(md(gatilho))}</p></div>`;
}

/** Trilha das etapas, agrupadas por fase (cada etapa traz `fase`). Os botões levam data-k com o índice da etapa. */
export function trilha(etapas, atual) {
  const grupos = [];
  etapas.forEach((e, k) => {
    const g = grupos[grupos.length - 1];
    if (g && g.fase === e.fase) g.itens.push([e, k]);
    else grupos.push({ fase: e.fase, itens: [[e, k]] });
  });
  return `<ol class="trilha-fases">${grupos
    .map((g) => {
      const temAtual = g.itens.some(([, k]) => k === atual);
      const feita = g.itens.every(([, k]) => k < atual);
      return `<li class="trilha-fase${temAtual ? ' atual' : ''}${feita ? ' feita' : ''}"><span class="trilha-fase-nome">${escapar(g.fase)}</span><ol class="trilha-passos">${g.itens
        .map(([e, k]) => `<li><button type="button" data-k="${k}" ${k === atual ? 'aria-current="step"' : ''} class="${k < atual ? 'feita' : ''}"><span class="trilha-num" aria-hidden="true">${k + 1}</span><span class="trilha-titulo">${escapar(e.titulo)}</span></button></li>`)
        .join('')}</ol></li>`;
    })
    .join('')}</ol>`;
}

/** Liga os botões da trilha. */
/** Em tela larga, depois de trocar de etapa, rola até o diagrama e o texto quando eles estão longe da vista (abaixo de um terço da tela ou já acima do topo). */
function levarAoPasso() {
  if (!window.matchMedia?.('(min-width: 901px)').matches) return;
  const grade = document.querySelector('.passo-grade');
  if (!grade) return;
  const topo = grade.getBoundingClientRect().top;
  if (topo > window.innerHeight * 0.3 || topo < -grade.offsetHeight + 200) grade.scrollIntoView({ block: 'start' });
}

export function ligarTrilha(el, aoEscolher) {
  el.querySelectorAll('button[data-k]').forEach((b) =>
    b.addEventListener('click', () => {
      aoEscolher(parseInt(b.dataset.k, 10));
      levarAoPasso();
    }),
  );
  // no celular a trilha rola na horizontal: centraliza a etapa atual
  const atual = el.querySelector('[aria-current="step"]');
  if (atual && el.scrollWidth > el.clientWidth) {
    const caixa = el.getBoundingClientRect();
    const alvo = atual.getBoundingClientRect();
    el.scrollLeft += alvo.left - caixa.left - (caixa.width - alvo.width) / 2;
  }
}

const SETAS = new Set(['↑', '↓', '=']);

/**
 * Placar das variáveis na etapa: onde a economia está (sequência de pontos) e o sentido de cada variável em relação ao ponto de partida. Destaca o que mudou desde a etapa anterior.
 * linhas: [[chave, nome]]; atual e anterior: objetos chave -> valor ('↑', '↓', '=' ou um rótulo curto).
 */
export function placar({ pontos, ponto, legenda, linhas, atual, anterior }) {
  const idx = pontos.indexOf(ponto);
  const trajeto = pontos
    .map((p, k) => `<li class="${k === idx ? 'atual' : k < idx ? 'feito' : ''}"${k === idx ? ' aria-current="location"' : ''}>${nomeVar(p)}</li>`)
    .join('');
  const itens = linhas
    .map(([k, nome]) => {
      const v = atual[k] ?? 'n/a';
      const mudou = anterior !== null && (anterior[k] ?? 'n/a') !== v;
      const classe = v === '↑' ? 'sobe' : v === '↓' ? 'desce' : v === '=' ? 'igual' : v === 'n/a' ? 'na' : 'texto';
      return `<li class="${mudou ? 'mudou' : ''}"><span class="placar-nome">${nomeVar(nome)}</span><span class="placar-valor ${classe}">${escapar(SETAS.has(v) ? v : v)}</span>${mudou ? '<span class="placar-marca">mudou</span>' : ''}</li>`;
    })
    .join('');
  return `<section class="placar" aria-label="Variáveis nesta etapa">
    <div class="placar-onde"><span class="placar-rotulo">Onde a economia está</span><ol class="placar-trajeto">${trajeto}</ol>${legenda ? `<span class="placar-legenda">${escapar(legenda)}</span>` : ''}</div>
    <ul class="placar-itens">${itens}</ul>
  </section>`;
}

/** Cabeçalho do cartão da etapa: fase e posição em cima, título embaixo. */
export function cabecalhoEtapa(etapas, k) {
  const e = etapas[k];
  return `<p class="etapa-sobre">${escapar(e.fase)}: etapa ${k + 1} de ${etapas.length}</p><h2>${escapar(e.titulo)}</h2>`;
}

let conferenciaAberta = false;

/** Conferência numérica recolhível; o estado aberto ou fechado vale para todas as etapas. */
export function conferencia(itens) {
  if (!itens.length) return '';
  return `<details class="calculado"${conferenciaAberta ? ' open' : ''}><summary>Conferência pelo modelo <span class="texto-suave">(${itens.length} ${itens.length === 1 ? 'item' : 'itens'})</span></summary><ul>${itens.map((f) => `<li>${semP(md(f))}</li>`).join('')}</ul></details>`;
}

export function ligarConferencia(el) {
  el.querySelector('details.calculado')?.addEventListener('toggle', (ev) => (conferenciaAberta = ev.target.open));
}

/** Botões de navegação entre etapas. */
export function navegacao(etapas, k) {
  return `
    <button type="button" class="botao" data-nav="-1" ${k === 0 ? 'disabled' : ''}>Anterior</button>
    <span class="etapa-indicador" aria-live="polite">${k + 1} de ${etapas.length}</span>
    <button type="button" class="botao primario" data-nav="1" ${k === etapas.length - 1 ? 'disabled' : ''}>${k === etapas.length - 1 ? 'Fim' : `Próxima: ${escapar(etapas[k + 1].titulo)}`}</button>
    <p class="texto-suave pequeno etapa-dica">Setas esquerda e direita do teclado também avançam e voltam.</p>`;
}

/** Liga os botões de navegação, que ficam no fim do cartão da etapa. Depois de avançar, leva o início do cartão para a tela e mantém o foco no botão equivalente. */
export function ligarNavegacao(main, etapas, estado, redesenhar) {
  const nav = main.querySelector('#nav-etapas');
  nav.innerHTML = navegacao(etapas, estado.etapa);
  nav.querySelectorAll('[data-nav]').forEach((b) =>
    b.addEventListener('click', () => {
      const d = parseInt(b.dataset.nav, 10);
      estado.etapa += d;
      redesenhar();
      const cartao = main.querySelector('#cartao');
      if (cartao.getBoundingClientRect().top < 0) cartao.scrollIntoView({ block: 'start' });
      else levarAoPasso();
      const novo = main.querySelector('#nav-etapas');
      const alvo = novo.querySelector(`[data-nav="${d}"]`);
      (alvo && !alvo.disabled ? alvo : novo.querySelector('[data-nav]:not([disabled])'))?.focus({ preventScroll: true });
    }),
  );
}

/** Põe ao lado do texto a figura que a etapa usa e deixa as demais na grade de baixo. figuras: [[chave, html da figure]]. */
export function distribuirFiguras(main, figuras, destaque) {
  const alvo = main.querySelector('#fig-etapa');
  const escolhida = figuras.find(([k]) => k === destaque);
  alvo.innerHTML = escolhida ? `<p class="fig-etapa-rotulo">Para acompanhar esta etapa</p>${escolhida[1]}` : '';
  alvo.hidden = !escolhida;
  const resto = figuras.filter(([k]) => k !== destaque);
  main.querySelector('#figs-menores').innerHTML = resto.length ? `<h2 class="figuras-titulo">Outros diagramas</h2>${resto.map(([, h]) => h).join('')}` : '';
}

/** Sentido de a em relação a b. */
export const sentido = (a, b) => (Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)) ? '=' : a > b ? '↑' : '↓');
