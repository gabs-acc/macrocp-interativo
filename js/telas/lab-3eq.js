// Laboratório do modelo de 3 equações: intensidade do choque, parâmetros, hipóteses e um cursor de tempo.

import { num, escapar } from '../texto.js';
import { resolver3eq, coeficienteRegra } from '../modelo.js';
import { figuraISPCMR, figuraSerie3eq } from '../figuras-fechada.js';
import { gravarRota } from '../rota.js';

const PARAMS = [
  { k: 'alpha', rotulo: 'Inclinação da curva de Phillips (α)', min: 0.25, max: 2, passo: 0.25, padrao: 1, casas: 2 },
  { k: 'beta', rotulo: 'Peso da inflação na perda do banco central (β)', min: 0.25, max: 4, passo: 0.25, padrao: 1, casas: 2 },
  { k: 'a', rotulo: 'Sensibilidade da demanda ao juro real (a)', min: 0.25, max: 2, passo: 0.25, padrao: 1, casas: 2 },
  { k: 'chi', rotulo: 'Ancoragem das expectativas na meta (χ)', min: 0, max: 1, passo: 0.1, padrao: 0, casas: 1 },
];

function deslizante(id, rotulo, min, max, passo, valor, casas) {
  return `<div class="deslizante"><label for="${id}">${escapar(rotulo)}</label><input type="range" id="${id}" min="${min}" max="${max}" step="${passo}" value="${valor}" /><output for="${id}">${num(valor, casas)}</output></div>`;
}

function opcoesSelect(dados) {
  return dados.indice3eq.grupos
    .map((g) => `<optgroup label="${escapar(g.nome)}">${g.choques
      .flatMap((id) => {
        const d = dados.choques3eq.get(id);
        return d ? ['+', '-'].map((s) => `<option value="${id}|${s}">${escapar(d.sinais[s].nome)}</option>`) : [];
      })
      .join('')}</optgroup>`)
    .join('');
}

export async function render(main, params, dados, cabecalho) {
  const primeiro = dados.indice3eq.grupos[0].choques[0];
  const estado = {
    id: dados.choques3eq.has(params.get('c')) ? params.get('c') : primeiro,
    sinal: params.get('s') === 'neg' ? '-' : '+',
    escala: 1,
    p: Object.fromEntries(PARAMS.map((x) => [x.k, x.padrao])),
    defasagem: true,
    zlb: true,
    resgate: false,
    juroFixo: false,
    t: 0,
  };
  let relogio = null;
  main.innerHTML = `
    ${cabecalho}
    <div class="controles"><div class="controle"><label for="lab-choque">Choque ou política</label><select id="lab-choque">${opcoesSelect(dados)}</select></div></div>
    <div class="grade-2">
      <section class="cartao">
        <h2 style="margin-top:0">Choque e hipóteses</h2>
        ${deslizante('lab-escala', 'Intensidade do choque (1 = padrão do passo a passo)', 0, 3, 0.25, 1, 2)}
        <div class="controle"><label for="lab-defasagem">Defasagens</label><select id="lab-defasagem"><option value="1">Uma: o juro afeta o produto no período seguinte</option><option value="2">Dupla: o produto também afeta a inflação no período seguinte</option><option value="0">Nenhuma</option></select></div>
        <label class="caixa-marcar"><input type="checkbox" id="lab-zlb" checked /> Juro nominal não pode ser negativo</label>
        <label class="caixa-marcar"><input type="checkbox" id="lab-resgate" /> Política fiscal ajuda quando o juro está no piso</label>
        <label class="caixa-marcar"><input type="checkbox" id="lab-juro-fixo" /> Sem banco central estabilizador (juro real fixo)</label>
      </section>
      <section class="cartao">
        <h2 style="margin-top:0">Parâmetros</h2>
        ${PARAMS.map((x) => deslizante(`lab-${x.k}`, x.rotulo, x.min, x.max, x.passo, x.padrao, x.casas)).join('')}
        <p class="texto-suave pequeno" id="lab-regra"></p>
      </section>
    </div>
    <div class="controles" style="margin-top:14px; align-items:flex-end">
      <div class="controle" style="flex:1; min-width:240px">${deslizante('lab-t', 'Período mostrado (0 = período do choque)', 0, 20, 1, 0, 0)}</div>
      <button type="button" class="botao primario" id="lab-play">Animar</button>
    </div>
    <div class="passo-grade">
      <figure class="figura" id="lab-fig"></figure>
      <section class="cartao" id="lab-leitura" aria-live="polite"></section>
    </div>
    <div class="figuras-menores" id="lab-series"></div>`;
  const $ = (s) => main.querySelector(s);
  $('#lab-choque').value = `${estado.id}|${estado.sinal}`;
  $('#lab-choque').addEventListener('change', (ev) => {
    [estado.id, estado.sinal] = ev.target.value.split('|');
    estado.t = 0;
    $('#lab-t').value = 0;
    desenhar();
  });
  const ligarDeslizante = (sel, fn, casas) => {
    const inp = $(sel);
    inp.addEventListener('input', () => {
      const v = parseFloat(inp.value);
      fn(v);
      inp.parentElement.querySelector('output').textContent = num(v, casas);
      desenhar();
    });
  };
  ligarDeslizante('#lab-escala', (v) => (estado.escala = v), 2);
  ligarDeslizante('#lab-t', (v) => (estado.t = v), 0);
  PARAMS.forEach((x) => ligarDeslizante(`#lab-${x.k}`, (v) => (estado.p[x.k] = v), x.casas));
  $('#lab-defasagem').addEventListener('change', (ev) => { estado.defasagem = ev.target.value === '0' ? false : ev.target.value === '2' ? 'dupla' : true; desenhar(); });
  $('#lab-zlb').addEventListener('change', (ev) => { estado.zlb = ev.target.checked; desenhar(); });
  $('#lab-resgate').addEventListener('change', (ev) => { estado.resgate = ev.target.checked; desenhar(); });
  $('#lab-juro-fixo').addEventListener('change', (ev) => { estado.juroFixo = ev.target.checked; desenhar(); });
  $('#lab-play').addEventListener('click', () => {
    if (relogio) {
      clearInterval(relogio);
      relogio = null;
      $('#lab-play').textContent = 'Animar';
      return;
    }
    const inp = $('#lab-t');
    if (estado.t >= parseFloat(inp.max)) estado.t = 0;
    $('#lab-play').textContent = 'Pausar';
    relogio = setInterval(() => {
      if (!document.body.contains(inp)) return clearInterval(relogio);
      if (estado.t >= parseFloat(inp.max)) {
        clearInterval(relogio);
        relogio = null;
        $('#lab-play').textContent = 'Animar';
        return;
      }
      estado.t++;
      inp.value = estado.t;
      inp.parentElement.querySelector('output').textContent = String(estado.t);
      desenhar();
    }, 650);
  });

  function desenhar() {
    const def = dados.choques3eq.get(estado.id);
    gravarRota('laboratorio', { m: '3eq', c: estado.id, s: estado.sinal === '-' ? 'neg' : 'pos' });
    const c = resolver3eq(def, estado.sinal, {
      escala: estado.escala,
      parametros: { alpha: estado.p.alpha, a: estado.p.a },
      beta: estado.p.beta,
      chi: estado.p.chi,
      defasagem: estado.defasagem,
      zlb: estado.zlb,
      resgateFiscal: estado.resgate,
      politica: estado.juroFixo ? 'juro-fixo' : 'mr',
      T: 40,
    });
    const t = Math.min(estado.t, c.caminho.length - 1);
    const vis = { novas: true, B: true, alvoC: t >= 0, C: t >= 1, alvoD: t >= 1, ajuste: true, final: c.converge && t >= 20, ate: t, tMax: t };
    $('#lab-fig').innerHTML = `${figuraISPCMR(c, vis)}<figcaption>IS em cima e curvas de Phillips e MR embaixo, até o período ${t}.</figcaption>`;
    const q = c.caminho[t];
    const k = coeficienteRegra(c.p1);
    $('#lab-regra').textContent = `Regra de juros: r_t - r_S = ${num(k, 3)} (π_t - π^T). Inclinação da MR no plano (y, π): -1/(αβ) = ${num(-1 / (c.p1.alpha * c.p1.beta), 2)}.`;
    $('#lab-leitura').innerHTML = `<h2 style="margin-top:0">Período ${t}</h2>
      <ul class="lista-compacta">
        <li>Produto: ${num(q.y, 2)} (equilíbrio ${num(c.p1.ye, 1)})</li>
        <li>Inflação: ${num(q.pi, 2)}% (meta ${num(c.p1.piT, 1)}%)</li>
        <li>Juro real fixado neste período: ${num(q.r, 2)}% (juro nominal ${num(q.i, 2)}%)${q.noPiso ? ', no piso' : ''}</li>
        <li>Inflação esperada para este período: ${num(q.piE, 2)}%</li>
      </ul>
      <p class="texto-suave pequeno">${c.converge ? `O novo equilíbrio tem y = ${num(c.Z.y, 1)}, π = ${num(c.Z.pi, 1)}% e r = ${num(c.Z.r, 2)}%.` : c.armadilha ? 'A economia está numa armadilha da deflação: o juro real mínimo sobe a cada período.' : 'A economia não converge para um equilíbrio com essas hipóteses.'}</p>`;
    const visS = { tMax: t };
    $('#lab-series').innerHTML = ['pi', 'y', 'r', 'i'].map((s) => `<figure class="figura">${figuraSerie3eq(c, s, visS, 20)}</figure>`).join('');
  }
  desenhar();
}
