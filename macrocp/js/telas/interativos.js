// Figuras interativas das páginas explicativas: zonas entre BT e ERU e elipses de perda do banco central.

import { FOLGA_TOPO } from '../diagramas.js';
import { md, num, escapar } from '../texto.js';
import { BASE, aplicarChoque, calibrar3eq, PARAMETROS_3EQ, thetaNaBT, thetaNaERU, inflacaoMR } from '../modelo.js';
import { figuraZonas, dominioZonas, figuraPerda } from '../figuras-estudo.js';

function deslizante(id, rotulo, min, max, passo, valor, casas) {
  return `<div class="deslizante"><label for="${id}">${escapar(rotulo)}</label><input type="range" id="${id}" min="${min}" max="${max}" step="${passo}" value="${valor}" /><output for="${id}">${num(valor, casas)}</output></div>`;
}

export function montarInterativo(tipo, el, resumo) {
  if (tipo === 'zonas') return zonas(el, resumo);
  if (tipo === 'perda') return perda(el, resumo);
  el.innerHTML = '';
}

// ---------------------------------------------------------------------------------------
// Zonas entre BT e ERU (C&S 2006, cap. 10, seção 5.2)
// ---------------------------------------------------------------------------------------

/** Economia depois de uma expansão duradoura da demanda: médio prazo B com déficit, à direita de Z. */
export function economiaZonas() {
  return aplicarChoque(BASE, { variacoes: { g: 3 } }, 1, 1);
}

function zonas(el, resumo) {
  const p = economiaZonas();
  const { Z, B, xr, yr } = dominioZonas(p);
  const textos = resumo.zonas ?? {};
  // pontos de exemplo: um em cada zona, além de B e Z
  const meioEntre = (y) => ({ y, theta: ((thetaNaBT(y, p) ?? yr[1]) + (thetaNaERU(y, p) ?? yr[0])) / 2 });
  const yDir = Z.y + 0.6 * (xr[1] - Z.y);
  const yEsq = Z.y - 0.6 * (Z.y - xr[0]);
  const exemplos = [
    ['B', 'B: médio prazo com déficit', { y: B.y, theta: B.theta }],
    ['III', 'Zona III', meioEntre(yDir)],
    ['IV', 'Zona IV', meioEntre(yEsq)],
    ['II', 'Zona II', { y: Z.y, theta: yr[1] - 0.2 * (yr[1] - yr[0]) }],
    ['I', 'Zona I', { y: Z.y, theta: yr[0] + 0.2 * (yr[1] - yr[0]) }],
    ['Z', 'Z: longo prazo', { y: Z.y, theta: Z.theta }],
  ];
  const estado = { pt: { ...exemplos[0][2] } };
  el.innerHTML = `
    <div class="controles">
      <div class="controle"><span class="rotulo" id="rot-zona-ex">Ponto de exemplo</span><div class="segmentado modelos" role="group" aria-labelledby="rot-zona-ex">
        ${exemplos.map(([k, rot], i) => `<button type="button" data-ex="${i}" aria-pressed="${i === 0}">${escapar(rot)}</button>`).join('')}
      </div></div>
    </div>
    <div class="passo-grade">
      <figure class="figura"><div id="zonas-fig"></div><figcaption>Clique no diagrama para mover o ponto P, ou use os controles. Setas verdes: pressão do mercado de câmbio sobre θ. Setas vermelhas: pressão de salários e preços sobre θ.</figcaption></figure>
      <section class="cartao" aria-live="polite" id="zonas-leitura"></section>
    </div>
    <div class="grade-2">
      ${deslizante('zonas-y', 'Produto do ponto P (y)', +xr[0].toFixed(2), +xr[1].toFixed(2), 0.1, +estado.pt.y.toFixed(2), 1)}
      ${deslizante('zonas-th', 'Câmbio real do ponto P (θ)', +yr[0].toFixed(3), +yr[1].toFixed(3), 0.005, +estado.pt.theta.toFixed(3), 3)}
    </div>`;
  const $ = (s) => el.querySelector(s);
  const atualizarDeslizantes = () => {
    $('#zonas-y').value = estado.pt.y;
    $('#zonas-y').parentElement.querySelector('output').textContent = num(estado.pt.y, 1);
    $('#zonas-th').value = estado.pt.theta;
    $('#zonas-th').parentElement.querySelector('output').textContent = num(estado.pt.theta, 3);
  };
  const desenhar = () => {
    const { svg, plano, zona } = figuraZonas(p, estado.pt);
    $('#zonas-fig').innerHTML = svg;
    const nomeZona = { I: 'na zona I', II: 'na zona II', III: 'na zona III', IV: 'na zona IV', BT: 'sobre a BT', ERU: 'sobre a ERU', Z: 'no ponto Z' }[zona.zona];
    const seta = (s) => (s === '↑' ? 'θ ↑' : s === '↓' ? 'θ ↓' : 'nenhuma');
    $('#zonas-leitura').innerHTML = `<h3 style="margin-top:0">O ponto P está ${nomeZona}</h3>
      <ul class="lista-compacta">
        <li>Balança comercial: ${zona.bt === 'sobre' ? 'equilibrada' : zona.bt === 'acima' ? 'superávit (P acima da BT)' : 'déficit (P abaixo da BT)'}.</li>
        <li>Pressão do câmbio: ${zona.bt === 'sobre' ? 'nenhuma' : zona.bt === 'acima' ? 'apreciação esperada, ' + seta(zona.cambio) : 'depreciação esperada, ' + seta(zona.cambio)}.</li>
        <li>Pressão de salários e preços: ${zona.eru === 'sobre' ? 'nenhuma (inflação igual à de referência)' : zona.eru === 'acima' ? 'inflação acima da de referência, ' + seta(zona.salarios) : 'inflação abaixo da de referência, ' + seta(zona.salarios)}.</li>
      </ul>
      ${md(textos[zona.zona] ?? '')}`;
    const svgEl = $('#zonas-fig svg');
    svgEl.style.cursor = 'crosshair';
    svgEl.addEventListener('click', (ev) => {
      const caixa = svgEl.getBoundingClientRect();
      const X = ((ev.clientX - caixa.left) / caixa.width) * plano.largura;
      // o viewBox começa em y = -FOLGA_TOPO, para caber o rótulo do eixo vertical
      const Y = ((ev.clientY - caixa.top) / caixa.height) * (plano.altura + FOLGA_TOPO) - FOLGA_TOPO;
      const [y, th] = plano.valor(X, Y);
      if (!plano.dentro(y, th)) return;
      estado.pt = { y, theta: th };
      el.querySelectorAll('[data-ex]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
      atualizarDeslizantes();
      desenhar();
    });
  };
  el.querySelectorAll('[data-ex]').forEach((b) =>
    b.addEventListener('click', () => {
      estado.pt = { ...exemplos[+b.dataset.ex][2] };
      el.querySelectorAll('[data-ex]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      atualizarDeslizantes();
      desenhar();
    }),
  );
  $('#zonas-y').addEventListener('input', (ev) => {
    estado.pt.y = parseFloat(ev.target.value);
    ev.target.parentElement.querySelector('output').textContent = num(estado.pt.y, 1);
    el.querySelectorAll('[data-ex]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    desenhar();
  });
  $('#zonas-th').addEventListener('input', (ev) => {
    estado.pt.theta = parseFloat(ev.target.value);
    ev.target.parentElement.querySelector('output').textContent = num(estado.pt.theta, 3);
    el.querySelectorAll('[data-ex]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    desenhar();
  });
  desenhar();
}

// ---------------------------------------------------------------------------------------
// Elipses de perda (C&S 2006, cap. 5, seção 3; C&S 2024, seção 3.2.1)
// ---------------------------------------------------------------------------------------

function perda(el, resumo) {
  const estado = { beta: 1, choque: 2 };
  el.innerHTML = `
    <div class="grade-2">
      ${deslizante('perda-beta', 'Peso da inflação na perda (β)', 0.25, 4, 0.25, 1, 2)}
      ${deslizante('perda-choque', 'Inflação esperada menos a meta, em pontos', 0.5, 4, 0.5, 2, 1)}
    </div>
    <div class="passo-grade">
      <figure class="figura"><div id="perda-fig"></div><figcaption>Elipses de perda em torno do ponto de felicidade A. O banco central escolhe o ponto C da curva de Phillips que toca a menor elipse; com qualquer inflação esperada, esses pontos formam a MR.</figcaption></figure>
      <section class="cartao" aria-live="polite" id="perda-leitura"></section>
    </div>`;
  const $ = (s) => el.querySelector(s);
  const desenhar = () => {
    const p = calibrar3eq({ ...PARAMETROS_3EQ, beta: estado.beta });
    const piE = p.piT + estado.choque;
    const { svg, C, B } = figuraPerda(p, piE);
    $('#perda-fig').innerHTML = svg;
    const forma = estado.beta === 1 ? 'círculos' : estado.beta > 1 ? 'elipses deitadas (mais largas no produto)' : 'elipses em pé (mais altas na inflação)';
    $('#perda-leitura').innerHTML = `<h3 style="margin-top:0">β = ${num(estado.beta, 2)}: ${forma}</h3>
      <ul class="lista-compacta">
        <li>Sem resposta do banco central, a economia ficaria em B: y = ${num(B.y, 1)}, π = ${num(B.pi, 1)}%.</li>
        <li>Escolha do banco central, C: y = ${num(C.y, 2)} (hiato ${num(C.y - p.ye, 2)}), π = ${num(C.pi, 2)}%.</li>
        <li>Inclinação da MR: -1/(αβ) = ${num(-1 / (p.alpha * p.beta), 2)}. Confere: na MR, π = ${num(inflacaoMR(C.y, p), 2)}% em y_C.</li>
        <li>Perda em C: ${num(C.perda, 2)}; em B seria ${num((B.y - p.yT) ** 2 + p.beta * (B.pi - p.piT) ** 2, 2)}.</li>
      </ul>
      ${md(resumo.perda?.[estado.beta === 1 ? 'igual' : estado.beta > 1 ? 'maior' : 'menor'] ?? '')}`;
  };
  $('#perda-beta').addEventListener('input', (ev) => {
    estado.beta = parseFloat(ev.target.value);
    ev.target.parentElement.querySelector('output').textContent = num(estado.beta, 2);
    desenhar();
  });
  $('#perda-choque').addEventListener('input', (ev) => {
    estado.choque = parseFloat(ev.target.value);
    ev.target.parentElement.querySelector('output').textContent = num(estado.choque, 1);
    desenhar();
  });
  desenhar();
}
