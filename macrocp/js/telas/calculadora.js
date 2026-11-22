// Calculadora: solução passo a passo com os valores substituídos e a conferência das identidades.

import { md, num, escapar, formula } from '../texto.js';
import { bensFechada, moedaParaJuro, juroParaProduto, isxm, thetaParaProduto, viesInflacionario, marshallLerner, balancoPagamentos, regraMonetaria } from '../modelo.js';
import { gravarRota } from '../rota.js';

/** Número para KaTeX, com vírgula decimal e sem zeros à direita. */
function n(x, casas = 4) {
  if (!Number.isFinite(x)) return '?';
  const r = Math.abs(x) < 1e-9 ? 0 : x;
  let s = r.toFixed(casas);
  // tira zeros à direita só da parte decimal
  if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
  if (s === '-0') s = '0';
  return s.replace('.', '{,}');
}
/** Número entre parênteses quando negativo, para substituições. */
const p = (x, casas) => (x < 0 ? `(${n(x, casas)})` : n(x, casas));
const T = (tex) => formula(tex, true);
const t = (tex) => formula(tex, false);

const FERRAMENTAS = [
  { id: 'fechada', nome: 'Bens fechado e IS-LM' },
  { id: 'aberta', nome: 'Bens aberto (ISXM)' },
  { id: 'ml', nome: 'Marshall-Lerner' },
  { id: 'bp', nome: 'Balanço de pagamentos' },
  { id: 'regra', nome: 'Regra monetária e juros' },
  { id: 'vies', nome: 'Viés inflacionário' },
];

// ---------------------------------------------------------------------------------------
// Campos e exemplos
// ---------------------------------------------------------------------------------------

const CAMPOS = {
  fechada: [
    ['c0', 'c_0', 'consumo autônomo'],
    ['c1', 'c_1', 'propensão marginal a consumir'],
    ['T', '\\bar T', 'imposto fixo'],
    ['ty', 't_y', 'alíquota sobre a renda'],
    ['h0', 'h_0', 'investimento autônomo'],
    ['h1', 'h_1', 'sensibilidade do investimento à renda'],
    ['h2', 'h_2', 'sensibilidade do investimento ao juro'],
    ['i', 'i', 'juro fixado pelo banco central'],
    ['g0', 'g_0', 'gasto autônomo do governo'],
    ['g1', 'g_1', 'sensibilidade do gasto à renda'],
    ['ly', 'l_y', 'demanda por moeda: renda'],
    ['li', 'l_i', 'demanda por moeda: juro'],
  ],
  fechadaExp: [
    ['dg0', '\\Delta g_0', 'variação do gasto autônomo'],
    ['dT', '\\Delta \\bar T', 'variação do imposto fixo'],
    ['c1novo', "c_1'", 'nova propensão a consumir (vazio: igual)'],
  ],
  aberta: [
    ['c0', 'c_0', 'consumo autônomo'],
    ['cy', 'c_y', 'propensão marginal a consumir'],
    ['ty', 't_y', 'alíquota sobre a renda'],
    ['a0', 'a_0', 'investimento autônomo'],
    ['a1', 'a_1', 'sensibilidade do investimento ao juro'],
    ['rstar', 'r^*', 'juro real mundial'],
    ['g', 'g', 'gasto do governo'],
    ['x0', 'x_0', 'exportações autônomas (inclui σ e y*)'],
    ['x2', 'x_2', 'sensibilidade das exportações a θ'],
    ['m1', 'm_1', 'propensão marginal a importar'],
    ['m2', 'm_2', 'sensibilidade das importações a θ'],
    ['theta', '\\theta', 'câmbio real'],
  ],
  abertaExp: [['dg', '\\Delta g', 'variação do gasto do governo']],
  ml: [
    ['X0', 'X_0 = M_0', 'exportações e importações iniciais'],
    ['ex', '\\varepsilon_x', 'elasticidade das exportações'],
    ['em', '\\varepsilon_m', 'elasticidade das importações'],
    ['d', '\\Delta\\theta/\\theta', 'depreciação real (em %)'],
  ],
  bp: [
    ['X', 'X', 'exportações'],
    ['M', 'M', 'importações'],
    ['INT', 'INT', 'renda líquida recebida do exterior'],
    ['F', 'F', 'entrada líquida de capital (conta financeira)'],
  ],
  regra: [
    ['alpha', '\\alpha', 'inclinação da curva de Phillips'],
    ['beta', '\\beta', 'peso da inflação na perda'],
    ['a', 'a', 'sensibilidade da demanda ao juro real (IS)'],
    ['chi', '\\chi', 'ancoragem na meta; 0 = adaptativas'],
    ['pi0', '\\pi_0', 'inflação observada no período 0'],
    ['piT', '\\pi^T', 'meta de inflação'],
    ['rS', 'r_S', 'juro real de estabilização'],
  ],
  vies: [
    ['piT', '\\pi^T', 'meta de inflação'],
    ['alpha', '\\alpha', 'inclinação da curva de Phillips'],
    ['beta', '\\beta', 'peso da inflação na função perda'],
    ['hiatoMeta', 'y^T - y_e', 'meta de produto acima do natural'],
  ],
};

const EXEMPLOS = {
  fechada: [
    { nome: 'Gasto e investimento que dependem da renda, com corte do gasto', valores: { c0: 150, c1: 0.6, T: 100, ty: 0, h0: 100, h1: 0.1, h2: 1000, i: 0.1, g0: 50, g1: 0.1, ly: 0.5, li: 1000, dg0: -20, dT: 0, c1novo: '' }, manterProduto: true },
    { nome: 'Gasto financiado por imposto', valores: { c0: 100, c1: 0.7, T: 200, ty: 0, h0: 150, h1: 0, h2: 0, i: 0, g0: 250, g1: 0, ly: 0, li: 0, dg0: 100, dT: 100, c1novo: '' } },
    { nome: 'Famílias poupam mais (c1 de 0,8 para 0,6)', valores: { c0: 200, c1: 0.8, T: 0, ty: 0, h0: 200, h1: 0, h2: 0, i: 0, g0: 0, g1: 0, ly: 0, li: 0, dg0: 0, dT: 0, c1novo: 0.6 } },
    { nome: 'Famílias poupam mais, com governo (c1 de 0,8 para 0,7)', valores: { c0: 200, c1: 0.8, T: 100, ty: 0, h0: 200, h1: 0, h2: 0, i: 0, g0: 150, g1: 0, ly: 0, li: 0, dg0: 0, dT: 0, c1novo: 0.7 } },
  ],
  aberta: [{ nome: 'Expansão fiscal com câmbio flexível', valores: { c0: 1.16, cy: 0.6, ty: 0.2, a0: 2, a1: 0.5, rstar: 2, g: 2, x0: 1, x2: 0.5, m1: 0.2, m2: 0.1, theta: 1, dg: 0.2 }, regime: 'flexivel' }],
  ml: [
    { nome: 'Elasticidades 0,75 e 0,5 (vale)', valores: { X0: 100, ex: 0.75, em: 0.5, d: 1 } },
    { nome: 'Elasticidades 0,25 e 0,5 (não vale)', valores: { X0: 100, ex: 0.25, em: 0.5, d: 1 } },
  ],
  bp: [{ nome: 'Déficit financiado por capital', valores: { X: 90, M: 100, INT: -2, F: 12 } }],
  regra: [
    { nome: 'C&S 2006, Fig. 5.10 (α = β = a = 1)', valores: { alpha: 1, beta: 1, a: 1, chi: 0, pi0: 4, piT: 2, rS: 2 } },
    { nome: 'Ancoragem parcial (χ = 0,5)', valores: { alpha: 1, beta: 1, a: 1, chi: 0.5, pi0: 4, piT: 2, rS: 2 } },
    { nome: 'Banco central mais avesso à inflação (β = 2)', valores: { alpha: 1, beta: 2, a: 1, chi: 0, pi0: 4, piT: 2, rS: 2 } },
  ],
  vies: [
    { nome: 'Meta de produto 2 pontos acima, β = 1', valores: { piT: 0.03, alpha: 1, beta: 1, hiatoMeta: 0.02 } },
    { nome: 'Meta de produto 2 pontos acima, β = 2', valores: { piT: 0.03, alpha: 1, beta: 2, hiatoMeta: 0.02 } },
  ],
};

function campoHTML(id, tex, rotulo, valor) {
  return `<label class="campo"><span>${t(tex)} <span class="texto-suave pequeno">${escapar(rotulo)}</span></span><input type="number" step="any" data-campo="${id}" value="${valor ?? ''}" inputmode="decimal" /></label>`;
}

// ---------------------------------------------------------------------------------------
// Soluções
// ---------------------------------------------------------------------------------------

function passo(titulo, corpo) {
  return `<li><strong>${escapar(titulo)}</strong>${corpo}</li>`;
}

function solucaoFechada(v, opcoes) {
  const r = bensFechada(v);
  const temTy = v.ty !== 0;
  const parcelaC = temTy ? `${n(v.c0)} + ${n(v.c1)}(Y - ${n(v.T)} - ${n(v.ty)}Y)` : `${n(v.c0)} + ${n(v.c1)}(Y - ${n(v.T)})`;
  const parcelaI = `${n(v.h0)}${v.h1 ? ` + ${n(v.h1)}Y` : ''}${v.h2 ? ` - ${n(v.h2)} \\cdot ${n(v.i)}` : ''}`;
  const parcelaG = `${n(v.g0)}${v.g1 ? ` + ${n(v.g1)}Y` : ''}`;
  const coefY = 1 - r.denominador;
  const passos = [];
  passos.push(passo('Equilíbrio do mercado de bens (Y = Z)', T(`Y = \\underbrace{${parcelaC}}_{C} + \\underbrace{${parcelaI}}_{I} + \\underbrace{${parcelaG}}_{G}`) + T(`Y = ${n(coefY)}\\,Y + ${p(r.autonomo)} \\;\\Rightarrow\\; (1 - ${n(coefY)})\\,Y = ${p(r.autonomo)}`)));
  passos.push(passo('Multiplicador e produto', T(`k = \\frac{1}{1 - ${n(coefY)}} = ${n(r.k)} \\qquad Y = ${n(r.k)} \\times ${p(r.autonomo)} = ${n(r.Y, 2)}`)));
  passos.push(passo('Componentes da demanda', T(`C = ${n(r.C, 2)} \\quad I = ${n(r.I, 2)} \\quad G = ${n(r.G, 2)} \\quad T = ${n(r.T, 2)}`)));
  const sg = r.Sg < -1e-9 ? 'déficit do governo' : r.Sg > 1e-9 ? 'superávit do governo' : 'orçamento equilibrado';
  passos.push(passo('Poupanças e conferência', T(`S_p = Y - T - C = ${n(r.Y, 2)} - ${n(r.T, 2)} - ${n(r.C, 2)} = ${n(r.Sp, 2)}`) + T(`S_g = T - G = ${n(r.T, 2)} - ${n(r.G, 2)} = ${n(r.Sg, 2)}`) + `<p>${escapar(sg)}. Conferência: ${t(`S_p + S_g = ${n(r.Sp, 2)} + ${p(r.Sg, 2)} = ${n(r.Sp + r.Sg, 2)} = I`)}${Math.abs(r.conferencia) < 1e-6 ? ' (confere).' : ' (não confere: revise os dados).'}</p>`));
  if (v.ly || v.li) {
    const M = moedaParaJuro({ ly: v.ly, li: v.li, Y: r.Y, i: v.i });
    passos.push(passo('Mercado monetário (o banco central fixa i, a moeda é endógena)', T(`\\frac{M}{P} = l_y Y - l_i i = ${n(v.ly)} \\cdot ${n(r.Y, 2)} - ${n(v.li)} \\cdot ${n(v.i)} = ${n(M, 2)}`)));
  }

  // experimento
  const exp = [];
  const c1novo = opcoes.c1novo === '' || opcoes.c1novo === undefined || Number.isNaN(opcoes.c1novo) ? v.c1 : opcoes.c1novo;
  const mudou = opcoes.dg0 || opcoes.dT || c1novo !== v.c1;
  if (mudou) {
    const v2 = { ...v, g0: v.g0 + (opcoes.dg0 || 0), T: v.T + (opcoes.dT || 0), c1: c1novo };
    const r2 = bensFechada(v2);
    const dY = r2.Y - r.Y;
    const descr = [opcoes.dg0 ? `${t(`\\Delta g_0 = ${n(opcoes.dg0)}`)}` : '', opcoes.dT ? `${t(`\\Delta \\bar T = ${n(opcoes.dT)}`)}` : '', c1novo !== v.c1 ? `${t(`c_1: ${n(v.c1)} \\to ${n(c1novo)}`)}` : ''].filter(Boolean).join(', ');
    exp.push(passo('Novo equilíbrio', `<p>Mudança: ${descr}.</p>` + T(`k' = ${n(r2.k)} \\qquad Y' = ${n(r2.k)} \\times ${p(r2.autonomo)} = ${n(r2.Y, 2)} \\qquad \\Delta Y = ${n(dY, 2)}`)));
    if (opcoes.dg0 && opcoes.dT && Math.abs(opcoes.dg0 - opcoes.dT) < 1e-12 && c1novo === v.c1) {
      exp.push(passo('Orçamento equilibrado (ΔG = ΔT)', T(`\\Delta Y = k\\,(\\Delta G - c_1 \\Delta T) = ${n(r.k)}\\,(1 - ${n(v.c1)})\\,${n(opcoes.dg0)} = ${n(dY, 2)}`) + `<p>${Math.abs(r.k * (1 - v.c1) - 1) < 1e-9 ? 'O multiplicador do orçamento equilibrado é 1: o produto sobe exatamente o aumento do gasto.' : 'Com gasto ou investimento dependendo da renda, o multiplicador do orçamento equilibrado difere de 1.'}</p>`));
    }
    const sg2 = r2.Sg < -1e-9 ? 'déficit' : r2.Sg > 1e-9 ? 'superávit' : 'equilíbrio';
    exp.push(passo('Novos componentes e poupanças', T(`C' = ${n(r2.C, 2)} \\quad I' = ${n(r2.I, 2)} \\quad G' = ${n(r2.G, 2)} \\quad S_p' = ${n(r2.Sp, 2)} \\quad S_g' = ${n(r2.Sg, 2)}`) + `<p>Orçamento do governo: ${sg2}.${v.g1 ? ' Como o gasto depende da renda, ele também muda com o produto, e o resultado fiscal não muda só pelo ΔG autônomo.' : ''} Poupança privada: ${n(r.Sp, 2).replace('{,}', ',')} para ${n(r2.Sp, 2).replace('{,}', ',')}${c1novo < v.c1 && Math.abs(r2.Sp + r2.Sg - (r.Sp + r.Sg)) < 1e-6 ? '; a poupança total fica igual ao investimento, que não mudou: paradoxo da parcimônia.' : '.'}</p>`));
    if (v.ly || v.li) {
      const M2 = moedaParaJuro({ ly: v.ly, li: v.li, Y: r2.Y, i: v.i });
      exp.push(passo('Mercado monetário com o mesmo juro', T(`\\frac{M'}{P} = ${n(v.ly)} \\cdot ${n(r2.Y, 2)} - ${n(v.li)} \\cdot ${n(v.i)} = ${n(M2, 2)}`) + '<p>Com o juro fixo, a oferta de moeda acompanha a nova demanda.</p>'));
    }
    if (opcoes.manterProduto && v.h2) {
      const iNovo = juroParaProduto(v2, r.Y);
      const M3 = moedaParaJuro({ ly: v.ly, li: v.li, Y: r.Y, i: iNovo });
      exp.push(passo('Política monetária que mantém o produto inicial', T(`${n(r.Y, 2)} = ${n(r2.k)}\\,(${n(r2.autonomo + v.h2 * v.i, 2)} - ${n(v.h2)}\\,i') \\;\\Rightarrow\\; i' = ${n(iNovo)}`) + (v.ly || v.li ? T(`\\frac{M''}{P} = ${n(v.ly)} \\cdot ${n(r.Y, 2)} - ${n(v.li)} \\cdot ${n(iNovo)} = ${n(M3, 2)}`) : '')));
    }
  }
  return { passos, exp, r };
}

function solucaoAberta(v, opcoes) {
  const r = isxm(v);
  const coefY = 1 - r.denominador;
  const passos = [];
  passos.push(passo('Equilíbrio do mercado de bens (y = c + I + g + x - m)', T(`y = \\underbrace{${n(v.c0)} + ${n(v.cy)}(y - ${n(v.ty)}y)}_{c} + \\underbrace{${n(v.a0)} - ${n(v.a1)} \\cdot ${n(v.rstar)}}_{I} + \\underbrace{${n(v.g)}}_{g} + \\underbrace{${n(v.x0)} + ${n(v.x2)} \\cdot ${n(v.theta)}}_{x} - \\underbrace{(${n(v.m1)}y - ${n(v.m2)} \\cdot ${n(v.theta)})}_{m}`) + T(`y = ${n(r.autonomo)} + ${n(coefY)}\\,y \\;\\Rightarrow\\; y = \\frac{${n(r.autonomo)}}{${n(r.denominador)}} = ${n(r.y, 3)}`)));
  passos.push(passo('Multiplicador da economia aberta', T(`k = \\frac{1}{1 - c_y(1 - t_y) + m_1} = \\frac{1}{${n(r.denominador)}} = ${n(r.k, 3)}`) + '<p>Menor que o da economia fechada, porque parte da renda adicional vaza para importações.</p>'));
  passos.push(passo('Produto com comércio equilibrado', T(`x - m = 0 \\;\\Rightarrow\\; y_{BT} = \\frac{x_0 + (x_2 + m_2)\\theta}{m_1} = \\frac{${n(v.x0)} + ${n(v.x2 + v.m2)} \\cdot ${n(v.theta)}}{${n(v.m1)}} = ${n(r.yBT, 3)}`) + `<p>Saldo comercial em y = ${n(r.y, 3).replace('{,}', ',')}: ${t(`x - m = ${n(r.x, 3)} - ${n(r.m, 3)} = ${n(r.bt, 3)}`)} (${r.bt < -1e-9 ? 'déficit: y está à direita de y_BT' : r.bt > 1e-9 ? 'superávit: y está à esquerda de y_BT' : 'equilíbrio'}).</p>`));
  passos.push(passo('Saldos setoriais', T(`\\underbrace{(y - c - t_y y - I)}_{\\text{setor privado}} + \\underbrace{(t_y y - g)}_{\\text{governo}} = \\underbrace{x - m}_{\\text{ILE}}`) + T(`${n(r.privado, 3)} + ${p(r.governo, 3)} = ${n(r.ile, 3)}`) + `<p>${Math.abs(r.conferencia) < 1e-6 ? 'A identidade fecha.' : 'A identidade não fecha: revise os dados.'}</p>`));

  const exp = [];
  if (opcoes.dg) {
    const v2 = { ...v, g: v.g + opcoes.dg };
    let r2;
    let texto;
    let th2 = v.theta;
    if (opcoes.regime === 'flexivel') {
      const th = thetaParaProduto(v2, r.y);
      th2 = th;
      r2 = isxm({ ...v2, theta: th });
      texto = passo('Câmbio flexível: o produto fica parado e o câmbio ajusta', `<p>Com mobilidade perfeita e moeda dada, o mercado monetário só fica em equilíbrio com i = i* no produto inicial; a apreciação reduz as exportações líquidas até compensar o gasto (Mundell-Fleming).</p>` + T(`${n(r.y, 3)} = ${n(r2.autonomo - (v.x2 + v.m2) * th, 3)} + ${n(v.x2 + v.m2)}\\,\\theta' + ${n(coefY)} \\cdot ${n(r.y, 3)} \\;\\Rightarrow\\; \\theta' = ${n(th, 3)}`));
    } else {
      r2 = isxm(v2);
      texto = passo('Câmbio fixo: o câmbio fica parado e o produto sobe com o multiplicador', `<p>O banco central acomoda a demanda por moeda para manter a paridade, e o juro fica igual ao mundial.</p>` + T(`\\Delta y = k \\cdot \\Delta g = ${n(r.k, 3)} \\times ${n(opcoes.dg)} = ${n(r2.y - r.y, 3)} \\qquad y' = ${n(r2.y, 3)}`));
    }
    exp.push(texto);
    exp.push(passo('Nova y_BT e novo saldo', T(`y_{BT}' = \\frac{${n(v.x0)} + ${n(v.x2 + v.m2)} \\cdot ${n(th2, 3)}}{${n(v.m1)}} = ${n(r2.yBT, 3)} \\qquad x - m = ${n(r2.bt, 3)}`) + `<p>${r2.bt < -1e-9 ? 'Déficit: o produto ficou à direita da nova y_BT.' : r2.bt > 1e-9 ? 'Superávit: o produto ficou à esquerda da nova y_BT.' : 'Comércio equilibrado.'}</p>`));
    exp.push(passo('Composição do produto', T(`\\Delta c = ${n(r2.c - r.c, 3)} \\quad \\Delta I = ${n(r2.I - r.I, 3)} \\quad \\Delta g = ${n(opcoes.dg, 3)} \\quad \\Delta(x - m) = ${n(r2.bt - r.bt, 3)}`) + `<p>${opcoes.regime === 'flexivel' ? 'O gasto maior foi compensado pela queda das exportações líquidas: crowding out externo, com o produto igual.' : 'O gasto maior elevou o produto; parte da renda adicional vazou para importações e o saldo piorou.'}</p>`));
    exp.push(passo('Novos saldos setoriais', T(`${n(r2.privado, 3)} + ${p(r2.governo, 3)} = ${n(r2.ile, 3)}`) + `<p>Governo: ${n(r.governo, 3).replace('{,}', ',')} para ${n(r2.governo, 3).replace('{,}', ',')}. Setor privado: ${n(r.privado, 3).replace('{,}', ',')} para ${n(r2.privado, 3).replace('{,}', ',')}. ILE: ${n(r.ile, 3).replace('{,}', ',')} para ${n(r2.ile, 3).replace('{,}', ',')}.</p>`));
  }
  return { passos, exp, r };
}

function solucaoML(v) {
  const r = marshallLerner({ X0: v.X0, ex: v.ex, em: v.em, d: v.d / 100 });
  return {
    passos: [
      passo('Volume exportado', T(`X_1 = ${n(v.X0)}\\,(1 + ${n(v.ex)} \\cdot ${n(v.d / 100)}) = ${n(r.X1, 3)}`)),
      passo('Volume importado', T(`M_1^{vol} = ${n(v.X0)}\\,(1 - ${n(v.em)} \\cdot ${n(v.d / 100)}) = ${n(r.Mvol, 3)}`)),
      passo('Valor das importações (preço real maior)', T(`M_1 = ${n(r.Mvol, 3)} \\times (1 + ${n(v.d / 100)}) = ${n(r.Mval, 3)}`)),
      passo('Saldo comercial', T(`BT = X_1 - M_1 = ${n(r.X1, 3)} - ${n(r.Mval, 3)} = ${n(r.bt, 3)}`) + `<p>${t(`\\varepsilon_x + \\varepsilon_m = ${n(v.ex + v.em)}`)} ${r.condicao ? 'maior que 1: a condição de Marshall-Lerner vale e a depreciação melhora o saldo.' : 'menor ou igual a 1: a condição falha e a depreciação piora o saldo, porque o efeito preço domina o efeito volume.'}</p>`),
    ],
    exp: [],
  };
}

function solucaoBP(v) {
  const r = balancoPagamentos(v);
  return {
    passos: [
      passo('Transações correntes', T(`TC = X - M + INT = ${n(v.X)} - ${n(v.M)} + ${p(v.INT)} = ${n(r.TC, 3)}`) + `<p>${r.TC < 0 ? 'Déficit em transações correntes: o país gasta mais do que produz e precisa de financiamento externo.' : r.TC > 0 ? 'Superávit em transações correntes: o país acumula ativos externos.' : 'Transações correntes equilibradas.'}</p>`),
      passo('Variação das reservas', T(`\\Delta R = TC + F = ${n(r.TC, 3)} + ${p(v.F)} = ${n(r.dR, 3)}`) + `<p>${Math.abs(r.dR) < 1e-9 ? 'As reservas ficam constantes: a conta financeira financia exatamente as transações correntes.' : r.dR > 0 ? 'As reservas sobem: entram mais divisas do que saem.' : 'As reservas caem: o banco central cobre a diferença vendendo divisas.'} ${r.TC < 0 && v.F > 0 ? 'Com déficit em transações correntes financiado por entrada de capital, o país toma emprestado do exterior e acumula passivo externo.' : ''}</p>`),
    ],
    exp: [],
  };
}

function solucaoRegra(v) {
  const r = regraMonetaria(v);
  const den = 1 + v.alpha * v.alpha * v.beta;
  return {
    passos: [
      passo('Problema do banco central (período 0 olhando para o período 1)', T(`\\min_{y_1}\\; (y_1 - y_e)^2 + \\beta(\\pi_1 - \\pi^T)^2 \\;\\text{ sujeito a }\\; \\pi_1 = \\chi\\pi^T + (1 - \\chi)\\pi_0 + \\alpha(y_1 - y_e)`) + T(`\\frac{\\partial L}{\\partial y_1} = 2(y_1 - y_e) + 2\\alpha\\beta(\\pi_1 - \\pi^T) = 0 \\;\\Rightarrow\\; y_1 - y_e = -\\alpha\\beta(\\pi_1 - \\pi^T)`) + `<p>Essa é a MR. No plano (y, π), sua inclinação é ${t(`-1/(\\alpha\\beta) = ${n(r.inclinacaoMR)}`)}: quanto maior β, mais plana a MR e maior o corte de produto para cada ponto de inflação acima da meta. A ancoragem não muda a MR; ela muda a curva de Phillips.</p>`),
      passo('Curva de Phillips esperada para o período 1', T(`\\pi^E_1 = \\chi\\pi^T + (1 - \\chi)\\pi_0 = ${n(v.chi)} \\times ${p(v.piT)} + ${n(1 - v.chi)} \\times ${p(v.pi0)} = ${n(r.piE1)}`)),
      passo('Ponto escolhido sobre a MR', T(`\\pi_1 - \\pi^T = \\frac{\\pi^E_1 - \\pi^T}{1 + \\alpha^2\\beta} = \\frac{${p(r.piE1 - v.piT)}}{${n(den)}} = ${n(r.pi1 - v.piT)} \\qquad y_1 - y_e = -\\alpha\\beta(\\pi_1 - \\pi^T) = ${n(r.hiato1)}`)),
      passo('Regra para o juro real (IS com um período de defasagem)', T(`y_1 - y_e = -a\\,(r_0 - r_S) \\;\\Rightarrow\\; r_0 - r_S = \\frac{\\alpha\\beta(1 - \\chi)}{a(1 + \\alpha^2\\beta)}(\\pi_0 - \\pi^T)`) + T(`r_0 = ${p(v.rS)} + ${n(r.k, 4)} \\times ${p(v.pi0 - v.piT)} = ${n(r.r0)}`) + `<p>O coeficiente ${t(`${n(r.k, 4)}`)} cresce com β e cai com χ: com expectativas ancoradas na meta (${t('\\chi = 1')}), o banco central nem precisa reagir.</p>`),
      passo('Regra para o juro nominal', T(`i_0 = r_0 + \\pi^E_1 = ${n(r.r0)} + ${p(r.piE1)} = ${n(r.i0)}`) + T(`i_t = r_S + \\chi\\pi^T + (1 - \\chi)\\pi_t + \\frac{\\alpha\\beta(1 - \\chi)}{a(1 + \\alpha^2\\beta)}(\\pi_t - \\pi^T)`) + `<p>Com expectativas adaptativas (${t('\\chi = 0')}), o juro nominal sobe mais que um para um com a inflação, para que o juro real suba: é o princípio de Taylor (C&S 2006, cap. 5, seção 4.1). Com ancoragem, o juro real ainda sobe com a inflação, mas o nominal precisa subir menos, porque a inflação esperada acompanha menos a inflação corrente.</p>`),
      passo('Equilíbrio com inflação constante', T(`\\pi_t = \\pi_{t-1} \\;\\Rightarrow\\; \\chi(\\pi - \\pi^T) = \\alpha(y - y_e) \\text{ (PC)} \\quad\\text{e}\\quad y - y_e = -\\alpha\\beta(\\pi - \\pi^T) \\text{ (MR)} \\;\\Rightarrow\\; \\pi = \\pi^T,\\; y = y_e`) + `<p>Sem meta de produto acima de ${t('y_e')}, o equilíbrio fica na meta. Com ${t('y^T > y_e')}, aparece o viés inflacionário (ferramenta ao lado).</p>`),
    ],
    exp: [],
  };
}

function solucaoVies(v) {
  const r = viesInflacionario(v);
  return {
    passos: [
      passo('Regra monetária com meta de produto y^T', T(`\\min\\; (y_t - y^T)^2 + \\beta(\\pi_t - \\pi^T)^2 \\;\\text{ sujeito a }\\; \\pi_t = \\pi_{t-1} + \\alpha(y_t - y_e)`) + T(`\\Rightarrow\\; y_t - y^T = -\\alpha\\beta\\,(\\pi_t - \\pi^T)`)),
      passo('Equilíbrio com inflação constante (π_t = π_{t-1}, logo y = y_e)', T(`\\pi = \\pi^T + \\frac{y^T - y_e}{\\alpha\\beta} = ${n(v.piT)} + \\frac{${n(v.hiatoMeta)}}{${n(v.alpha)} \\cdot ${n(v.beta)}} = ${n(r.pi)}`) + `<p>Viés inflacionário: ${t(`\\frac{y^T - y_e}{\\alpha\\beta} = ${n(r.vies)}`)}. O produto fica em y_e; só a inflação fica mais alta. Um banco central mais avesso à inflação (β maior) reduz o viés.</p>`),
    ],
    exp: [],
  };
}

// ---------------------------------------------------------------------------------------
// Tela
// ---------------------------------------------------------------------------------------

export async function render(main, params) {
  const estado = { ferramenta: FERRAMENTAS.some((f) => f.id === params.get('f')) ? params.get('f') : 'fechada' };
  main.innerHTML = `
    <h1>Calculadora</h1>
    <p class="texto-suave">Escolha a ferramenta, carregue um exemplo ou digite os seus dados. A solução sai passo a passo, com os valores substituídos e a conferência das identidades.</p>
    <div class="segmentado ferramentas" role="tablist" aria-label="Ferramentas">${FERRAMENTAS.map((f) => `<button type="button" role="tab" data-f="${f.id}">${escapar(f.nome)}</button>`).join('')}</div>
    <div id="calc-corpo"></div>`;
  main.querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => {
    estado.ferramenta = b.dataset.f;
    desenhar();
  }));

  function desenhar() {
    const f = estado.ferramenta;
    gravarRota('calculadora', { f });
    main.querySelectorAll('[data-f]').forEach((b) => {
      b.setAttribute('aria-selected', String(b.dataset.f === f));
      b.setAttribute('aria-pressed', String(b.dataset.f === f));
    });
    const exemplo = EXEMPLOS[f][0];
    const valores = { ...exemplo.valores };
    const corpo = main.querySelector('#calc-corpo');
    const exp = CAMPOS[`${f}Exp`];
    corpo.innerHTML = `
      <div class="controles" style="margin-top:14px"><div class="controle"><span class="rotulo">Exemplos</span><div class="fichas">${EXEMPLOS[f].map((e, k) => `<button type="button" class="botao" data-ex="${k}">${escapar(e.nome)}</button>`).join('')}</div></div></div>
      <div class="grade-2">
        <section class="cartao"><h2 style="margin-top:0">Dados</h2><div class="campos">${CAMPOS[f].map(([id, tex, rot]) => campoHTML(id, tex, rot, valores[id])).join('')}</div></section>
        ${exp ? `<section class="cartao"><h2 style="margin-top:0">Experimento</h2><div class="campos">${exp.map(([id, tex, rot]) => campoHTML(id, tex, rot, valores[id])).join('')}</div>
          ${f === 'fechada' ? '<label class="caixa-marcar"><input type="checkbox" id="calc-manter" /> O banco central ajusta o juro para manter o produto inicial</label>' : ''}
          ${f === 'aberta' ? '<div class="segmentado" role="group" aria-label="Regime cambial" style="margin-top:8px"><button type="button" data-reg="flexivel">Câmbio flexível</button><button type="button" data-reg="fixo">Câmbio fixo</button></div>' : ''}
          <p class="texto-suave pequeno">Deixe em zero (ou vazio) para ver só o equilíbrio inicial.</p></section>` : ''}
      </div>
      <section class="cartao" style="margin-top:16px" aria-live="polite"><h2 style="margin-top:0">Solução</h2><div id="calc-solucao"></div></section>`;
    let regime = exemplo.regime ?? 'flexivel';
    const manter = corpo.querySelector('#calc-manter');
    if (manter) manter.checked = !!exemplo.manterProduto;
    const ler = () => {
      const v = {};
      corpo.querySelectorAll('[data-campo]').forEach((inp) => {
        const x = inp.value.trim();
        v[inp.dataset.campo] = x === '' ? (inp.dataset.campo === 'c1novo' ? '' : 0) : parseFloat(x.replace(',', '.'));
      });
      return v;
    };
    const calcular = () => {
      const v = ler();
      let s;
      try {
        if (f === 'fechada') s = solucaoFechada(v, { dg0: v.dg0, dT: v.dT, c1novo: v.c1novo, manterProduto: manter?.checked });
        else if (f === 'aberta') s = solucaoAberta(v, { dg: v.dg, regime });
        else if (f === 'ml') s = solucaoML(v);
        else if (f === 'bp') s = solucaoBP(v);
        else if (f === 'regra') s = solucaoRegra(v);
        else s = solucaoVies(v);
      } catch (erro) {
        corpo.querySelector('#calc-solucao').innerHTML = `<p class="aviso">Não foi possível calcular com esses dados (${escapar(erro.message)}).</p>`;
        return;
      }
      corpo.querySelector('#calc-solucao').innerHTML = `<ol class="passos-calc">${s.passos.join('')}</ol>${s.exp.length ? `<h3>Depois do experimento</h3><ol class="passos-calc">${s.exp.join('')}</ol>` : ''}`;
    };
    corpo.querySelectorAll('[data-campo]').forEach((inp) => inp.addEventListener('input', calcular));
    manter?.addEventListener('change', calcular);
    corpo.querySelectorAll('[data-reg]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.reg === regime));
      b.addEventListener('click', () => {
        regime = b.dataset.reg;
        corpo.querySelectorAll('[data-reg]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.reg === regime)));
        calcular();
      });
    });
    corpo.querySelectorAll('[data-ex]').forEach((b) => b.addEventListener('click', () => {
      const e = EXEMPLOS[f][parseInt(b.dataset.ex, 10)];
      corpo.querySelectorAll('[data-campo]').forEach((inp) => {
        inp.value = e.valores[inp.dataset.campo] ?? '';
      });
      if (manter) manter.checked = !!e.manterProduto;
      if (e.regime) {
        regime = e.regime;
        corpo.querySelectorAll('[data-reg]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.reg === regime)));
      }
      calcular();
    }));
    calcular();
  }
  desenhar();
}
