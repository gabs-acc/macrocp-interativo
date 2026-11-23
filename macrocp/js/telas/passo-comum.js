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

/**
 * Placar das variáveis na etapa: onde a economia está (sequência de pontos) e o sentido de cada variável em relação ao ponto de partida. Destaca o que mudou desde a etapa anterior.
 * linhas: [[chave, nome]]; atual e anterior: objetos chave -> valor ('↑', '↓', '=' ou um rótulo curto); clicaveis: chave -> dica, para as variáveis que abrem uma figura.
 */
export function placar({ pontos, ponto, legenda, linhas, atual, anterior, clicaveis = {} }) {
  const idx = pontos.indexOf(ponto);
  const trajeto = pontos
    .map((p, k) => `<li class="${k === idx ? 'atual' : k < idx ? 'feito' : ''}"${k === idx ? ' aria-current="location"' : ''}>${nomeVar(p)}</li>`)
    .join('');
  const itens = linhas
    .map(([k, nome]) => {
      const v = atual[k] ?? 'n/a';
      const mudou = anterior !== null && (anterior[k] ?? 'n/a') !== v;
      const classe = v === '↑' ? 'sobe' : v === '↓' ? 'desce' : v === '=' ? 'igual' : v === 'n/a' ? 'na' : 'texto';
      const conteudo = `<span class="placar-nome">${nomeVar(nome)}</span><span class="placar-valor ${classe}">${escapar(v)}</span>${mudou ? '<span class="placar-marca">mudou</span>' : ''}`;
      return `<li class="${mudou ? 'mudou' : ''}">${clicaveis[k] ? `<button type="button" class="placar-ficha" data-var="${escapar(k)}" title="${escapar(clicaveis[k])}">${conteudo}</button>` : conteudo}</li>`;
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

/** Botões de navegação entre etapas. Os rótulos têm tamanho fixo, para os botões ficarem sempre no mesmo lugar; o nome da próxima etapa vai na dica. */
export function navegacao(etapas, k) {
  const ultima = k === etapas.length - 1;
  return `
    <button type="button" class="botao" data-nav="-1" ${k === 0 ? 'disabled' : `title="Voltar para: ${escapar(etapas[k - 1].titulo)}"`}>Anterior</button>
    <span class="etapa-indicador" aria-live="polite">${k + 1} de ${etapas.length}</span>
    <button type="button" class="botao primario" data-nav="1" ${ultima ? 'disabled' : `title="Avançar para: ${escapar(etapas[k + 1].titulo)} (ou seta para a direita)"`}>Próxima</button>`;
}

/** Liga os botões de navegação, que ficam numa barra de posição fixa (presa no topo, junto do placar, no desktop; no rodapé, no celular). Depois de avançar, leva o início do cartão para a tela e mantém o foco no botão equivalente. */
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

/**
 * Abas sobre o diagrama preso: cada aba é uma figura (diagrama principal, mercado de trabalho, séries no tempo...). construir() devolve [[id, nome, html interno da figure]] e é chamada de novo quando a aba ou a série em destaque mudam. A aba sugerida para a etapa ganha uma marca, e a escolha fica com quem estuda.
 */
export function mostrarFiguras(main, estado, sugerida, construir) {
  const abas = construir();
  if (!abas.some(([id]) => id === estado.aba)) estado.aba = abas[0][0];
  const barra = main.querySelector('#abas-figura');
  barra.hidden = abas.length < 2;
  barra.innerHTML = abas
    .map(([id, nome]) => {
      const sel = id === estado.aba;
      const sug = id === sugerida;
      return `<button type="button" role="tab" id="aba-${id}" aria-controls="fig-principal" aria-selected="${sel}" tabindex="${sel ? 0 : -1}"${sug ? ' class="sugerida" title="Sugerida para esta etapa"' : ''}>${escapar(nome)}${sug ? '<span class="aba-marca" aria-hidden="true"></span><span class="visualmente-oculto"> (sugerida para esta etapa)</span>' : ''}</button>`;
    })
    .join('');
  const fig = main.querySelector('#fig-principal');
  fig.setAttribute('role', 'tabpanel');
  fig.setAttribute('aria-labelledby', `aba-${estado.aba}`);
  fig.innerHTML = abas.find(([id]) => id === estado.aba)[2];
  const trocar = (id) => {
    estado.aba = id;
    mostrarFiguras(main, estado, sugerida, construir);
    main.querySelector(`#aba-${id}`)?.focus({ preventScroll: true });
  };
  barra.querySelectorAll('[role="tab"]').forEach((b, k, todas) => {
    b.addEventListener('click', () => trocar(b.id.slice(4)));
    b.addEventListener('keydown', (ev) => {
      if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft') return;
      ev.stopPropagation(); // as setas, aqui, trocam de aba e não de etapa
      const n = todas[(k + (ev.key === 'ArrowRight' ? 1 : todas.length - 1)) % todas.length];
      trocar(n.id.slice(4));
    });
  });
}

/**
 * Liga as fichas do placar às figuras: clicar numa variável abre a aba que a mostra e põe a série em destaque. alvos: chave do placar -> { aba, serie }.
 */
export function ligarPlacar(main, estado, alvos, sugerida, construir) {
  main.querySelectorAll('#placar [data-var]').forEach((b) =>
    b.addEventListener('click', () => {
      const a = alvos[b.dataset.var];
      if (!a) return;
      estado.destaque = a.serie ? { etapa: estado.etapa, chave: a.serie } : null;
      estado.aba = a.aba;
      mostrarFiguras(main, estado, sugerida, construir);
      const fig = main.querySelector('.coluna-figura');
      if (fig.getBoundingClientRect().top < 0 || fig.getBoundingClientRect().top > window.innerHeight * 0.6) fig.scrollIntoView({ block: 'start' });
    }),
  );
}

/** Série em destaque: a escolhida no placar nesta etapa ou, se não houver, a padrão da etapa. */
export function serieEmDestaque(estado, padrao) {
  return estado.destaque && estado.destaque.etapa === estado.etapa ? estado.destaque.chave : padrao;
}

/** Sentido de a em relação a b. */
export const sentido = (a, b) => (Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)) ? '=' : a > b ? '↑' : '↓');
