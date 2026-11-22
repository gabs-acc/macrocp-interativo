// Laboratório: o mesmo modelo do passo a passo, com intensidade do choque, parâmetros e um cursor de tempo.

import { md, num, pct, escapar } from '../texto.js';
import { resolverChoque, PARAMETROS_ABERTA, posicaoERU, posicaoBT } from '../modelo.js';
import { figuraLabADBTERU, figuraLabWSPS, figuraSerie, horizonte } from '../figuras.js';
import { gravarRota } from '../rota.js';
import * as lab3eq from './lab-3eq.js';

/** Seletor de modelo comum às duas versões do laboratório. */
function seletor(modelo) {
  return `<div class="controles"><div class="controle"><span class="rotulo" id="lab-rot-modelo">Modelo</span><div class="segmentado" role="group" aria-labelledby="lab-rot-modelo"><button type="button" data-lab-modelo="3eq" aria-pressed="${modelo === '3eq'}">3 equações (economia fechada)</button><button type="button" data-lab-modelo="adbteru" aria-pressed="${modelo !== '3eq'}">AD-BT-ERU (economia aberta)</button></div></div></div>`;
}

function ligarSeletor(main, dados) {
  main.querySelectorAll('[data-lab-modelo]').forEach((b) => b.addEventListener('click', () => {
    const params = new URLSearchParams(b.dataset.labModelo === '3eq' ? { m: '3eq' } : {});
    gravarRota('laboratorio', params);
    render(main, params, dados);
  }));
}

const PARAMS = [
  { k: 'phi', rotulo: 'Peso dos importados no consumo (φ): define a inclinação da ERU', min: 0, max: 0.6, passo: 0.05, casas: 2 },
  { k: 'b', rotulo: 'Inclinação da WS (b): quanto o salário exigido sobe com o emprego', min: 0.001, max: 0.008, passo: 0.0005, casas: 4 },
  { k: 'ex', rotulo: 'Elasticidade das exportações ao câmbio real (ε_x)', min: 0.3, max: 2, passo: 0.1, casas: 1 },
  { k: 'em', rotulo: 'Elasticidade das importações ao câmbio real (ε_m)', min: 0.3, max: 2, passo: 0.1, casas: 1 },
  { k: 'kappa', rotulo: 'Velocidade de reação da inflação ao hiato de barganha (κ)', min: 0.1, max: 1.2, passo: 0.05, casas: 2 },
];

function opcoesSelect(dados) {
  return dados.indice.grupos
    .map((g) => `<optgroup label="${escapar(g.nome)}">${g.choques
      .flatMap((id) => {
        const d = dados.choques.get(id);
        return d ? ['+', '-'].map((s) => `<option value="${id}|${s}">${escapar(d.sinais[s].nome)}</option>`) : [];
      })
      .join('')}</optgroup>`)
    .join('');
}

function deslizante(id, rotulo, min, max, passo, valor, casas) {
  return `<div class="deslizante"><label for="${id}">${escapar(rotulo)}</label><input type="range" id="${id}" min="${min}" max="${max}" step="${passo}" value="${valor}" /><output for="${id}">${num(valor, casas)}</output></div>`;
}

export async function render(main, params, dados) {
  if (params.get('m') === '3eq') {
    await lab3eq.render(main, params, dados, `<h1>Laboratório do modelo de 3 equações</h1>${seletor('3eq')}<p class="texto-suave">Mude a intensidade do choque, os parâmetros e as hipóteses e acompanhe a economia período a período. Serve também de treino para identificar um choque pelas trajetórias de produto, inflação e juro.</p>`);
    ligarSeletor(main, dados);
    return;
  }
  const primeiro = dados.indice.grupos[0].choques[0];
  const estado = {
    id: dados.choques.has(params.get('c')) ? params.get('c') : primeiro,
    sinal: params.get('s') === 'neg' ? '-' : '+',
    regime: ['flexivel', 'uniao'].includes(params.get('r')) ? params.get('r') : 'fixo',
    escala: 1,
    parametros: Object.fromEntries(PARAMS.map((p) => [p.k, PARAMETROS_ABERTA[p.k]])),
    chi: 1,
    canalJuro: false,
    produtividadeWS: false,
    fixarCurto: false,
    dY: 0,
    t: 0,
  };
  let relogio = null;

  main.innerHTML = `
    <h1>Laboratório AD-BT-ERU</h1>
    ${seletor('adbteru')}
    <p class="texto-suave">Mude a intensidade do choque e os parâmetros e acompanhe a economia período a período. Os parâmetros mudam as inclinações das curvas; o ponto inicial A continua em y = 100 e θ = 1, porque o modelo é recalibrado a cada mudança.</p>
    <div class="controles">
      <div class="controle"><label for="lab-choque">Choque ou política</label><select id="lab-choque">${opcoesSelect(dados)}</select></div>
      <div class="controle"><span class="rotulo" id="lab-rot-regime">Regime cambial</span>
        <div class="segmentado" role="group" aria-labelledby="lab-rot-regime"><button type="button" data-regime="fixo">Fixo</button><button type="button" data-regime="flexivel">Flexível</button><button type="button" data-regime="uniao" hidden>União monetária</button></div></div>
    </div>
    <div class="grade-2">
      <section class="cartao" aria-labelledby="lab-t-choque">
        <h2 id="lab-t-choque" style="margin-top:0">Choque e expectativas</h2>
        ${deslizante('lab-escala', 'Intensidade do choque (1 = padrão do passo a passo)', 0, 3, 0.25, 1, 2)}
        ${deslizante('lab-chi', 'Peso da referência nas expectativas de inflação (1 = ancoradas; 0 = adaptativas)', 0, 1, 0.1, 1, 1)}
        <label class="caixa-marcar"><input type="checkbox" id="lab-juro" /> Ligar o canal do juro real na PS (C&S 2006, p. 109)</label>
        <label class="caixa-marcar"><input type="checkbox" id="lab-prodws" /> A WS acompanha a produtividade (C&S 2006, p. 110)</label>
        <label class="caixa-marcar"><input type="checkbox" id="lab-fixar" /> No câmbio flexível, fixar à mão o produto de curto prazo</label>
        ${deslizante('lab-dy', 'Variação do produto de curto prazo no flexível (Δy em relação a A)', -8, 8, 0.5, 0, 1)}
      </section>
      <section class="cartao" aria-labelledby="lab-t-param">
        <h2 id="lab-t-param" style="margin-top:0">Parâmetros estruturais</h2>
        ${PARAMS.map((p) => deslizante(`lab-${p.k}`, p.rotulo, p.min, p.max, p.passo, PARAMETROS_ABERTA[p.k], p.casas)).join('')}
        <button type="button" class="botao" id="lab-restaurar">Restaurar valores padrão</button>
      </section>
    </div>
    <div id="lab-aviso"></div>
    <div class="controles" style="margin-top:14px">
      <div class="controle" style="flex:1; min-width:240px">${deslizante('lab-t', 'Período (t = 0: antes do choque; t = 1: impacto)', 0, 30, 1, 0, 0)}</div>
      <button type="button" class="botao primario" id="lab-play">Animar</button>
    </div>
    <div class="passo-grade">
      <figure class="figura" id="lab-fig"></figure>
      <section class="cartao" id="lab-numeros" aria-live="polite"></section>
    </div>
    <div class="figuras-menores" id="lab-menores"></div>`;

  const $ = (s) => main.querySelector(s);
  const sel = $('#lab-choque');
  sel.value = `${estado.id}|${estado.sinal}`;

  const ligar = (id, fn, casas) => {
    const inp = $(id);
    inp.addEventListener('input', () => {
      const v = parseFloat(inp.value);
      inp.nextElementSibling.textContent = num(v, casas);
      fn(v);
      atualizar();
    });
  };
  ligar('#lab-escala', (v) => (estado.escala = v), 2);
  ligar('#lab-chi', (v) => (estado.chi = v), 1);
  ligar('#lab-dy', (v) => (estado.dY = v), 1);
  ligar('#lab-t', (v) => (estado.t = v), 0);
  for (const p of PARAMS) ligar(`#lab-${p.k}`, (v) => (estado.parametros[p.k] = v), p.casas);
  $('#lab-juro').addEventListener('change', (ev) => {
    estado.canalJuro = ev.target.checked;
    atualizar();
  });
  $('#lab-prodws').addEventListener('change', (ev) => {
    estado.produtividadeWS = ev.target.checked;
    atualizar();
  });
  $('#lab-fixar').addEventListener('change', (ev) => {
    estado.fixarCurto = ev.target.checked;
    atualizar();
  });
  $('#lab-restaurar').addEventListener('click', () => {
    for (const p of PARAMS) {
      estado.parametros[p.k] = PARAMETROS_ABERTA[p.k];
      const inp = $(`#lab-${p.k}`);
      inp.value = PARAMETROS_ABERTA[p.k];
      inp.nextElementSibling.textContent = num(PARAMETROS_ABERTA[p.k], p.casas);
    }
    atualizar();
  });
  sel.addEventListener('change', () => {
    [estado.id, estado.sinal] = sel.value.split('|');
    atualizar();
  });
  main.querySelectorAll('[data-regime]').forEach((b) =>
    b.addEventListener('click', () => {
      estado.regime = b.dataset.regime;
      atualizar();
    }),
  );
  $('#lab-play').addEventListener('click', () => {
    if (relogio) {
      clearInterval(relogio);
      relogio = null;
      $('#lab-play').textContent = 'Animar';
      return;
    }
    const inp = $('#lab-t');
    if (estado.t >= parseInt(inp.max, 10)) estado.t = 0;
    $('#lab-play').textContent = 'Pausar';
    relogio = setInterval(() => {
      if (!document.body.contains(inp)) return clearInterval(relogio);
      if (estado.t >= parseInt(inp.max, 10)) {
        clearInterval(relogio);
        relogio = null;
        $('#lab-play').textContent = 'Animar';
        return;
      }
      estado.t += 1;
      inp.value = estado.t;
      inp.nextElementSibling.textContent = String(estado.t);
      atualizar();
    }, 450);
  });

  function atualizar() {
    const def = dados.choques.get(estado.id);
    const regimes = def.regimes ?? ['fixo', 'flexivel'];
    if (!regimes.includes(estado.regime)) estado.regime = regimes[0];
    main.querySelectorAll('[data-regime]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.regime === estado.regime));
      b.disabled = !regimes.includes(b.dataset.regime);
      if (b.dataset.regime === 'uniao') b.hidden = !regimes.includes('uniao');
    });
    gravarRota('laboratorio', { c: estado.id, s: estado.sinal === '-' ? 'neg' : 'pos', r: estado.regime });
    $('#lab-dy').disabled = !(estado.fixarCurto && estado.regime === 'flexivel');
    const parametros = { ...estado.parametros, psiR: estado.canalJuro ? 2 : 0, lambdaWS: estado.produtividadeWS ? 1 : 0 };
    const avisos = [];
    if (parametros.ex + parametros.em <= 1) avisos.push('Com ε_x + ε_m menor ou igual a 1, a condição de Marshall-Lerner falha. O AD-BT-ERU do livro supõe que ela vale; aqui a AD pode deixar de ser crescente e o equilíbrio pode sumir. Use esse caso só para ver por que a hipótese importa; o curto prazo com Marshall-Lerner violada entra no módulo de Mundell-Fleming.');
    const opcoes = { escala: estado.escala, parametros, expectativas: estado.chi };
    const ctrl = (def.controles ?? []).find((k) => k.tipo === 'dYcurto');
    // o modelo multiplica dYcurto pelo sinal e pela escala; aqui o usuário escolhe o Δy final
    if (estado.regime === 'flexivel' && estado.fixarCurto) opcoes.dYcurto = estado.dY / ((estado.sinal === '-' ? -1 : 1) * Math.max(estado.escala, 1e-9));
    else if (estado.regime === 'flexivel' && ctrl) opcoes.dYcurto = ctrl.padrao;
    let c;
    try {
      c = resolverChoque(def, estado.sinal, estado.regime, opcoes);
    } catch (erro) {
      c = null;
    }
    if (!c || c.indisponivel || !c.B || !c.curto) {
      $('#lab-aviso').innerHTML = `<div class="aviso-caixa">${md(c?.indisponivel ? def.indisponivel?.[estado.regime] ?? 'Este caso fica fora do regime escolhido.' : 'Com esses parâmetros o modelo fica sem equilíbrio dentro da faixa calculada. Volte aos valores padrão.')}</div>`;
      $('#lab-fig').innerHTML = '';
      $('#lab-menores').innerHTML = '';
      $('#lab-numeros').innerHTML = '';
      return;
    }
    $('#lab-aviso').innerHTML = avisos.map((a) => `<div class="aviso-caixa">${md(a)}</div>`).join('');
    const T = horizonte(c);
    const inpT = $('#lab-t');
    inpT.max = String(T);
    if (estado.t > T) {
      estado.t = T;
      inpT.value = String(T);
      inpT.nextElementSibling.textContent = String(T);
    }
    const t = estado.t;
    const pt = c.caminho[t];
    const pp = t === 0 ? c.p0 : c.p1;
    const ref = estado.regime === 'flexivel' ? c.p1.piT : c.p1.piStar;
    $('#lab-fig').innerHTML = `${figuraLabADBTERU(c, t)}<figcaption>Trajetória até o período ${t}. Curvas tracejadas: posição antes do choque.</figcaption>`;
    const posE = posicaoERU(pt, pp);
    const posB = posicaoBT(pt, pp);
    $('#lab-numeros').innerHTML = `<h2 style="margin-top:0">Período ${t}</h2>
      <div class="tabela-rolagem"><table><tbody>
        <tr><th scope="row">Produto y</th><td>${num(pt.y, 2)}</td><td class="texto-suave">A: ${num(c.A.y, 1)}; B: ${num(c.B.y, 2)}</td></tr>
        <tr><th scope="row">Câmbio real θ</th><td>${num(pt.theta, 3)}</td><td class="texto-suave">B: ${num(c.B.theta, 3)}</td></tr>
        <tr><th scope="row">Salário real W/P_c</th><td>${num(pt.w, 4)}</td><td class="texto-suave">A: ${num(c.caminho[0].w, 4)}</td></tr>
        <tr><th scope="row">Inflação π</th><td>${pct(pt.pi, 2)}</td><td class="texto-suave">referência: ${pct(ref, 1)}</td></tr>
        <tr><th scope="row">Saldo comercial</th><td>${num(pt.bt, 2)}</td><td class="texto-suave">${posB === 'abaixo' ? 'abaixo da BT: déficit' : posB === 'acima' ? 'acima da BT: superávit' : 'sobre a BT'}</td></tr>
        <tr><th scope="row">Câmbio nominal e (índice)</th><td>${num(pt.e, 3)}</td><td class="texto-suave">A = 1</td></tr>
        <tr><th scope="row">Posição em relação à ERU</th><td colspan="2">${posE === 'acima' ? 'acima: inflação acima da referência no próximo reajuste' : posE === 'abaixo' ? 'abaixo: inflação abaixo da referência no próximo reajuste' : 'sobre a ERU: inflação na referência'}</td></tr>
      </tbody></table></div>`;
    const vis = { tMax: Infinity, cursor: t };
    $('#lab-menores').innerHTML = `
      <figure class="figura">${figuraLabWSPS(c, t)}<figcaption>Mercado de trabalho no período ${t}.</figcaption></figure>
      <figure class="figura">${figuraSerie(c, 'w', vis)}<figcaption>Salário real de consumo.</figcaption></figure>
      <figure class="figura">${figuraSerie(c, 'pi', vis)}<figcaption>Inflação doméstica.</figcaption></figure>
      <figure class="figura">${figuraSerie(c, 'y', vis)}<figcaption>Produto.</figcaption></figure>
      <figure class="figura">${figuraSerie(c, 'theta', vis)}<figcaption>Câmbio real.</figcaption></figure>
      <figure class="figura">${figuraSerie(c, 'bt', vis)}<figcaption>Saldo comercial.</figcaption></figure>`;
  }
  atualizar();
}
