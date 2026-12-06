// Modelo matemático único do site (Carlin e Soskice, 2006 e 2024).
//
// Este módulo concentra todas as equações. Nenhuma tela faz conta por conta própria: todas chamam as funções daqui. As funções são puras (sem DOM), para que os testes em Node possam conferir os resultados.
//
// Economia aberta de médio e longo prazo: curvas AD, BT e ERU no plano (y, θ).
//   AD  (C&S 2006, cap. 10, seção 3):
//        y = c(1 - t)y + c0 + I(r* + ρ) + g + σ(θ)y* - θ*m(θ)*y - ν*τ*θ*y
//   BT  (cap. 10, seção 3; cap. 11, seção 4.2):
//        BT = σ(θ)y* - θ*m(θ)*y - ν*τ*θ*y
//   ERU (cap. 10, seção 2 e apêndice; cap. 4, seção 2.1; cap. 11, nota 7):
//        WS: w = wbar*(λ/λ0)^κλ + z_w + b*(E - E0),  com E = y/λ
//        PS: w = λ(1 - μ)(1 - t)(1 - t_f) / [1 + φ(θ - 1) + ν*τ*θ]
//   com σ(θ)y* = sy*θ^εx e θ*m(θ) = my*θ^(1 - εm). Marshall-Lerner: εx + εm > 1.
//   O termo ν*τ*θ junta a forma com bens finais importados (φ) e a forma com matéria-prima importada (ν, τ), que o livro apresenta separadamente. Com ν = 0 volta à primeira; com φ = 0, à segunda.
//
// Dinâmica fora da ERU (cap. 10, seção 2.2.3; cap. 11, seção 1.1):
//   π_t = π^E_t + κ*(hiato de barganha em t - 1),  hiato = (w_WS - w_PS)/w0
//   Δθ/θ = π* + Δe/e - π (aproximadamente); a economia anda ao longo da AD vigente.
//
// Longo prazo (cap. 10, seção 5): com expectativas cambiais orientadas pela balança comercial, a BT vira condição de equilíbrio do mercado de câmbio e o plano se divide em quatro zonas (zonaBTERU).
//
// Curto prazo com preços dados (Mundell-Fleming) e a calculadora ficam no meio do arquivo; a economia fechada (IS-LM, WS-PS e o modelo IS-PC-MR) fica no fim.

// ---------------------------------------------------------------------------------------
// Parâmetros e calibração
// ---------------------------------------------------------------------------------------

export const PARAMETROS_ABERTA = Object.freeze({
  // Demanda
  c0: 10, // consumo autônomo
  c: 0.8, // propensão marginal a consumir a renda disponível
  t: 0.25, // alíquota do imposto de renda (demanda e cunha fiscal)
  I0: 15, // investimento autônomo
  a1: 100, // sensibilidade do investimento ao juro real
  rstar: 0.05, // juro real mundial r*
  rho: 0, // prêmio de risco ρ (extensão: eleva o juro doméstico)
  g: 20, // gasto do governo
  sy: 30, // σ*y*: exportações com θ = 1
  ex: 1, // elasticidade das exportações ao câmbio real
  my: 0.25, // propensão a importar bens finais (valor com θ = 1)
  em: 1, // elasticidade das importações ao câmbio real
  nu: 0.05, // matéria-prima por unidade de produto (ν)
  tau: 1, // preço real da matéria-prima (τ = P*mp / P*manuf)
  Aextra: 0, // demanda autônoma adicional (efeito riqueza no longo prazo)
  // Oferta
  lambda: 1, // produtividade (λ)
  mu: 0.2, // mark-up (μ)
  tf: 0, // contribuições sobre a folha e impostos indiretos (só cunha)
  phi: 0.3, // peso dos importados no índice de preços ao consumidor (φ)
  b: 0.00286, // inclinação da WS (sensibilidade do salário ao emprego)
  zw: 0, // fatores que empurram a WS (seguro-desemprego, sindicatos, acordos)
  E0: 100, // emprego de referência
  lambdaWS: 0, // 1 = a WS acompanha a produtividade (C&S 2006, p. 110)
  psiR: 0, // > 0 liga o canal do juro real na PS (C&S 2006, p. 109)
  // Mercado monetário (curto prazo no câmbio flexível): M/P = ly*y - li*i - md
  ly: 0.5,
  li: 200,
  md: 0, // choque de demanda por moeda
  dM: 0, // variação da oferta real de moeda (política monetária)
  // Inflação e dinâmica
  piStar: 0.02, // inflação mundial π*
  piT: 0.02, // meta (ou crescimento monetário) no câmbio flexível
  kappa: 0.5, // velocidade de resposta da inflação ao hiato de barganha
});

/** Completa os parâmetros derivados para que o ponto A = (100, 1) esteja nas três curvas. */
export function calibrar(base = PARAMETROS_ABERTA) {
  const p = { ...base };
  p.lambda0 = p.lambda;
  p.r0 = p.rstar + p.rho;
  // σy* que zera a balança em (y, θ) = (100, 1)
  p.sy = (p.my + p.nu * p.tau) * 100;
  // gasto que põe (100, 1) sobre a AD
  const den = 1 - p.c * (1 - p.t) + p.my + p.nu * p.tau;
  p.g = 100 * den - p.sy - (p.c0 + p.I0 - p.a1 * (p.rstar + p.rho));
  // WS passa por E0 com o salário da PS em θ = 1
  p.wbar = wPS(1, p) - p.zw;
  p.w0 = p.wbar;
  // oferta real de moeda que põe o mercado monetário em y = 100
  p.MP = p.ly * 100 - p.li * (p.rstar + p.piT + p.rho) + p.md;
  return Object.freeze(p);
}

export const BASE = calibrar();

// ---------------------------------------------------------------------------------------
// Blocos das curvas
// ---------------------------------------------------------------------------------------

const exportacoes = (th, p) => p.sy * th ** p.ex;
const importacoesPorY = (th, p) => p.my * th ** (1 - p.em) + p.nu * p.tau * th;

export function demandaAutonoma(p) {
  return p.c0 + p.I0 - p.a1 * (p.rstar + p.rho) + p.g + p.Aextra;
}

/** Produto sobre a AD para um dado câmbio real. */
export function adY(th, p) {
  return (demandaAutonoma(p) + exportacoes(th, p)) / (1 - p.c * (1 - p.t) + importacoesPorY(th, p));
}

/** Produto que zera a balança comercial para um dado câmbio real. */
export function btY(th, p) {
  return exportacoes(th, p) / importacoesPorY(th, p);
}

/** Saldo comercial em unidades do bem doméstico. */
export function saldo(y, th, p) {
  return exportacoes(th, p) - importacoesPorY(th, p) * y;
}

/** Produtividade efetiva na PS; com psiR > 0, juro real maior reduz a PS (C&S 2006, p. 109). */
function lambdaEfetiva(p) {
  const r0 = p.r0 ?? p.rstar + p.rho;
  return p.lambda * (1 - (p.psiR ?? 0) * (p.rstar + p.rho - r0));
}

/** Salário real de consumo compatível com a fixação de preços, PS(θ). */
export function wPS(th, p) {
  return (lambdaEfetiva(p) * (1 - p.mu) * (1 - p.t) * (1 - p.tf)) / (1 + p.phi * (th - 1) + p.nu * p.tau * th);
}

function wsIntercepto(p) {
  return p.wbar * (p.lambda / p.lambda0) ** p.lambdaWS + p.zw;
}

/** Salário real exigido pela fixação de salários, WS(E). */
export function wWS(E, p) {
  return wsIntercepto(p) + p.b * (E - p.E0);
}

/** Emprego e produto sobre a ERU para um dado câmbio real. */
export function eruE(th, p) {
  return p.E0 + (wPS(th, p) - wsIntercepto(p)) / p.b;
}
export function eruY(th, p) {
  return p.lambda * eruE(th, p);
}

/**
 * Juro nominal doméstico pela PDJ: i = i* + Δe^E/e + ρ, com i* = r* + π*. No fixo crível, Δe^E = 0. No flexível, no médio prazo Δe/e = π^T - π*, então i = r* + π^T + ρ (C&S 2006, cap. 10, seção 4.1).
 */
export function juroNominal(p, regime = 'flexivel') {
  return p.rstar + (regime === 'fixo' || regime === 'uniao' ? p.piStar : p.piT) + p.rho;
}

/** Produto compatível com o mercado monetário no câmbio flexível (moeda exógena). */
export function yLM(p) {
  return (p.MP + p.dM + p.li * juroNominal(p, 'flexivel') - p.md) / p.ly;
}

/** Demanda real por moeda: M/P = ly*y - li*i + md. */
export function demandaMoeda(y, p, regime = 'fixo') {
  return p.ly * y - p.li * juroNominal(p, regime) + p.md;
}

// ---------------------------------------------------------------------------------------
// Resolução numérica
// ---------------------------------------------------------------------------------------

function bissecao(f, lo, hi, tol = 1e-12) {
  let flo = f(lo);
  let fhi = f(hi);
  if (!Number.isFinite(flo) || !Number.isFinite(fhi) || flo * fhi > 0) return null;
  for (let k = 0; k < 200; k++) {
    const mid = 0.5 * (lo + hi);
    const fm = f(mid);
    if (Math.abs(fm) < tol || hi - lo < tol) return mid;
    if (fm * flo < 0) {
      hi = mid;
      fhi = fm;
    } else {
      lo = mid;
      flo = fm;
    }
  }
  return 0.5 * (lo + hi);
}

const FAIXA_THETA = [0.2, 5];

/** Equilíbrio de médio prazo: interseção de AD e ERU. */
export function equilibrioMedio(p) {
  const th = bissecao((x) => adY(x, p) - eruY(x, p), ...FAIXA_THETA);
  return th === null ? null : { theta: th, y: adY(th, p) };
}

/** Equilíbrio de longo prazo: interseção de ERU e BT (ponto Z). */
export function equilibrioLongo(p) {
  const th = bissecao((x) => btY(x, p) - eruY(x, p), ...FAIXA_THETA);
  return th === null ? null : { theta: th, y: btY(th, p) };
}

/** Câmbio real que põe um dado produto sobre a AD. */
export function thetaNaAD(y, p) {
  return bissecao((x) => adY(x, p) - y, ...FAIXA_THETA);
}

/** Câmbio real sobre a BT e sobre a ERU para um dado produto (as duas curvas lidas como θ(y)). */
export function thetaNaBT(y, p) {
  return bissecao((x) => btY(x, p) - y, ...FAIXA_THETA);
}
export function thetaNaERU(y, p) {
  return bissecao((x) => eruY(x, p) - y, ...FAIXA_THETA);
}

/**
 * Zona de um ponto (y, θ) entre BT e ERU quando as expectativas cambiais se orientam pela balança comercial (C&S 2006, cap. 10, seção 5.2, Fig. 10.13).
 * Pressão do câmbio: com déficit (abaixo da BT) espera-se depreciação e θ sobe; com superávit, θ cai.
 * Pressão de salários e preços: acima da ERU a inflação passa da mundial e θ cai; abaixo, θ sobe.
 * Zonas: I (as duas pressões sobem θ), II (as duas descem θ), III (déficit e acima da ERU: inflação crescente), IV (superávit e abaixo da ERU: inflação decrescente).
 */
export function zonaBTERU(pt, p) {
  const bt = posicaoBT(pt, p);
  const eru = posicaoERU(pt, p);
  const cambio = bt === 'acima' ? '↓' : bt === 'abaixo' ? '↑' : '=';
  const salarios = eru === 'acima' ? '↓' : eru === 'abaixo' ? '↑' : '=';
  let zona;
  if (bt === 'sobre' && eru === 'sobre') zona = 'Z';
  else if (bt === 'sobre') zona = 'BT';
  else if (eru === 'sobre') zona = 'ERU';
  else if (bt === 'abaixo' && eru === 'abaixo') zona = 'I';
  else if (bt === 'acima' && eru === 'acima') zona = 'II';
  else if (bt === 'abaixo' && eru === 'acima') zona = 'III';
  else zona = 'IV';
  return { zona, bt, eru, saldo: saldo(pt.y, pt.theta, p), cambio, salarios };
}

/** Demanda autônoma extra que faz a AD passar por um ponto (usada para a AD de longo prazo). */
export function aextraPara(ponto, p) {
  const den = 1 - p.c * (1 - p.t) + importacoesPorY(ponto.theta, p);
  return ponto.y * den - exportacoes(ponto.theta, p) - (demandaAutonoma(p) - p.Aextra);
}

// ---------------------------------------------------------------------------------------
// Choques
// ---------------------------------------------------------------------------------------

/**
 * Aplica um choque aos parâmetros. `variacoes` traz o deslocamento no sentido positivo; o sinal negativo inverte tudo. Variações "relativas" multiplicam (ex.: tau: 1.3 multiplica por 1,3 no sinal + e divide por 1,3 no sinal -).
 */
export function aplicarChoque(p, { variacoes = {}, relativas = {} } = {}, sinal = 1, escala = 1) {
  const q = { ...p };
  for (const [k, v] of Object.entries(variacoes)) q[k] = p[k] + sinal * escala * v;
  for (const [k, v] of Object.entries(relativas)) q[k] = p[k] * Math.pow(v, sinal * escala);
  return Object.freeze(q);
}

/**
 * Ponto de curto prazo sobre a AD nova, conforme o regime (C&S 2006, cap. 11, seção 1.1). Fixo: θ só muda com mudança da paridade; o BC acomoda a demanda por moeda. Flexível: o produto é dado pelo mercado monetário com i = i* + ρ e o câmbio nominal salta até pôr esse produto sobre a AD nova.
 */
export function pontoCurtoPrazo(A, p1, regime, extra = {}) {
  // numa união monetária o câmbio com os parceiros é fixo por construção
  if (regime === 'fixo' || regime === 'uniao') {
    const th = A.theta * (1 + (extra.desvalorizacao ?? 0));
    return { theta: th, y: adY(th, p1) };
  }
  const y = extra.yCurto ?? yLM(p1);
  const th = thetaNaAD(y, p1);
  return th === null ? null : { theta: th, y };
}

/**
 * Peso da referência (π* no fixo, π^T no flexível) nas expectativas de inflação: 1 = ancoradas (hipótese do apêndice do cap. 11 de 2006); 0 = adaptativas puras.
 */
function pesoAncora(expectativas) {
  if (typeof expectativas === 'number') return expectativas;
  if (expectativas === 'adaptativas') return 0;
  if (expectativas === 'parciais') return 0.5;
  return 1;
}

/**
 * Simulação período a período a partir de A. t = 0: equilíbrio inicial; t = 1: impacto (curto prazo); t >= 2: salários e preços reagem ao hiato do período anterior. P relativo a P* sai da identidade θ = e P* / P (com P relativo normalizado em A).
 */
export function simular(p0, p1, regime, extra = {}, T = 40) {
  if (regime === 'mr') return simularMR(p0, p1, extra, T);
  const A = extra.inicio ?? equilibrioMedio(p0);
  const curto = pontoCurtoPrazo(A, p1, regime, extra);
  const fixoOuUniao = regime === 'fixo' || regime === 'uniao';
  const piRef0 = fixoOuUniao ? p0.piStar : p0.piT;
  const chi = pesoAncora(extra.expectativas);
  const caminho = [];
  const reg = (t, th, y, pi, e, pp) => {
    caminho.push({
      t,
      theta: th,
      y,
      E: y / pp.lambda,
      pi,
      w: wPS(th, pp),
      bt: saldo(y, th, pp),
      e,
      Prel: (e * A.theta) / th,
    });
  };
  reg(0, A.theta, A.y, piRef0, 1, p0);
  if (!curto) return { A, curto: null, caminho };
  // impacto: P e P* não mudam; θ só muda pelo câmbio nominal
  let e = curto.theta / A.theta;
  let th = curto.theta;
  let y = curto.y;
  let pi = piRef0;
  reg(1, th, y, pi, e, p1);
  const piStar = p1.piStar;
  for (let t = 2; t <= T; t++) {
    const hiato = (wWS(y / p1.lambda, p1) - wPS(th, p1)) / p0.w0;
    const piRef = fixoOuUniao ? piStar : p1.piT;
    const piE = chi * piRef + (1 - chi) * pi;
    const choqueInfl = t === 2 ? extra.eps ?? 0 : 0;
    pi = piE + p1.kappa * hiato + choqueInfl;
    const de = fixoOuUniao ? 0 : p1.piT - piStar;
    th = th * (1 + piStar + de - pi);
    e = e * (1 + de);
    // União monetária: o juro nominal é o da união (i* = r* + π*), então inflação doméstica acima da da união reduz o juro real doméstico e estimula a demanda (canal do juro real, C&S 2024, seção 14.3.3).
    const pp = regime === 'uniao' ? { ...p1, rstar: p1.rstar + (extra.canalJuroReal ?? 1) * (piStar - pi) } : p1;
    y = adY(th, pp);
    reg(t, th, y, pi, e, p1);
  }
  return { A, curto, caminho };
}

/**
 * Câmbio flexível com banco central que segue meta de inflação, a regra monetária MR na economia aberta (C&S 2006, cap. 11, seção 7, Fig. 11.18).
 * Meta igual à inflação mundial. Impacto: o banco central ainda não reagiu, o juro é o mundial e o câmbio fica parado (ponto B, como no fixo).
 * Depois: a cada período, o banco central escolhe o prêmio de juro x_t = r_t - (r* + ρ) que leva o produto do período seguinte e a inflação que ele provoca para a MR em torno do novo equilíbrio de médio prazo.
 * Com expectativas cambiais inerciais (e^E_{t+1} = e_t), pela PDJ o câmbio aprecia x_t por período; com expectativas racionais, ele salta para o câmbio do novo equilíbrio e a economia vai direto para lá.
 */
export function simularMR(p0, p1, extra = {}, T = 40) {
  const A = extra.inicio ?? equilibrioMedio(p0);
  const Bm = equilibrioMedio(p1);
  const chi = pesoAncora(extra.expectativas);
  const piRef = p1.piStar;
  const caminho = [];
  const reg = (t, th, y, pi, e, x) => caminho.push({ t, theta: th, y, E: y / p1.lambda, pi, w: wPS(th, p1), bt: saldo(y, th, p1), e, Prel: (e * A.theta) / th, juro: p1.rstar + p1.rho + x, premio: x });
  reg(0, A.theta, A.y, p0.piStar, 1, 0);
  if (extra.cambioRacional) {
    // o mercado de câmbio calcula o câmbio real do novo equilíbrio e a economia vai direto para lá (C&S 2006, p. 406)
    const eB = Bm.theta / A.theta;
    for (let t = 1; t <= T; t++) reg(t, Bm.theta, Bm.y, piRef, eB, 0);
    return { A, curto: { theta: Bm.theta, y: Bm.y }, caminho, inclinacaoMR: null };
  }
  const hiato = (y, th) => (wWS(y / p1.lambda, p1) - wPS(th, p1)) / p0.w0;
  // inclinação da curva de Phillips em termos de produto, com θ dado: dπ/dy = κ b/(λ w0)
  const alfa = (p1.kappa * p1.b) / (p1.lambda * p0.w0);
  const peso = 1 / (alfa * alfa); // β = 1/α^2: MR com a mesma escala da PC
  let th = A.theta;
  let y = adY(th, p1);
  let pi = piRef;
  let e = 1;
  reg(1, th, y, pi, e, 0);
  for (let t = 2; t <= T; t++) {
    const piE = chi * piRef + (1 - chi) * pi;
    const piT = piE + p1.kappa * hiato(y, th); // inflação deste período, já determinada pelo hiato do anterior
    // escolha do prêmio x que vale neste período: afeta câmbio e demanda agora e a inflação do período seguinte
    const resultado = (x) => {
      const thN = th * (1 + piRef - x - piT);
      const yN = adY(thN, { ...p1, rstar: p1.rstar + x });
      const piSeg = chi * piRef + (1 - chi) * piT + p1.kappa * hiato(yN, thN);
      return { thN, yN, piSeg };
    };
    const perda = (x) => {
      const r = resultado(x);
      return (r.yN - Bm.y) ** 2 + peso * (r.piSeg - piRef) ** 2;
    };
    let lo = -0.15;
    let hi = 0.15;
    for (let k = 0; k < 80; k++) {
      const m1 = lo + (hi - lo) / 3;
      const m2 = hi - (hi - lo) / 3;
      if (perda(m1) < perda(m2)) hi = m2;
      else lo = m1;
    }
    const x = (lo + hi) / 2;
    const r = resultado(x);
    pi = piT;
    th = r.thN;
    y = r.yN;
    e = e * (1 - x);
    reg(t, th, y, pi, e, x);
  }
  return { A, curto: { theta: A.theta, y: adY(A.theta, p1) }, caminho, inclinacaoMR: -1 / (alfa * peso * alfa) };
}

// ---------------------------------------------------------------------------------------
// Cenário completo de um choque (usado pelo passo a passo, pelo laboratório e pelos testes)
// ---------------------------------------------------------------------------------------

const TOL = 1e-7;

/** Sentido de variação: '↑', '↓' ou '='. */
export function sentido(novo, velho, tol = TOL) {
  const d = novo - velho;
  const escala = Math.max(1, Math.abs(velho));
  if (Math.abs(d) <= tol * escala) return '=';
  return d > 0 ? '↑' : '↓';
}

function rotuloSaldo(bt, tol = 1e-6) {
  if (Math.abs(bt) <= tol) return 'zero';
  return bt > 0 ? 'superávit' : 'déficit';
}

/** Posição de um ponto em relação à ERU: 'acima' (π > π*), 'abaixo' (π < π*) ou 'sobre'. */
export function posicaoERU(pt, p, tol = 1e-6) {
  const d = pt.y - eruY(pt.theta, p);
  if (Math.abs(d) <= tol * 100) return 'sobre';
  return d > 0 ? 'acima' : 'abaixo';
}

/** Posição em relação à BT: 'acima' (superávit), 'abaixo' (déficit) ou 'sobre'. */
export function posicaoBT(pt, p, tol = 1e-6) {
  const bt = saldo(pt.y, pt.theta, p);
  if (Math.abs(bt) <= tol) return 'sobre';
  return bt > 0 ? 'acima' : 'abaixo';
}

/**
 * Resolve um choque definido nos dados.
 * def.modelo: { tipo, variacoes, relativas, desvalorizacao, eps, dYcurto }
 *   tipo 'parametro' (padrão): muda parâmetros (curvas se deslocam);
 *   tipo 'peg': mudança da paridade no câmbio fixo;
 *   tipo 'inflacao': choque inflacionário temporário (ε no primeiro reajuste).
 * opcoes: { escala, parametros (sobrescreve a base), expectativas, dYcurto }
 */
export function resolverChoque(def, sinal, regime, opcoes = {}) {
  const s = sinal === '-' || sinal === -1 ? -1 : 1;
  const escala = opcoes.escala ?? 1;
  const base = opcoes.parametros ? calibrar({ ...PARAMETROS_ABERTA, ...opcoes.parametros }) : BASE;
  const m = def.modelo ?? {};
  // ponto de partida opcional fora do longo prazo (por exemplo, médio prazo com déficit); a variação acompanha o sinal
  const p0 = m.inicio ? aplicarChoque(base, m.inicio, s, 1) : base;
  const A = equilibrioMedio(p0);
  let p1 = aplicarChoque(p0, m, s, escala);
  const extra = { expectativas: opcoes.expectativas ?? m.expectativas, canalJuroReal: opcoes.canalJuroReal ?? m.canalJuroReal, cambioRacional: !!opcoes.cambioRacional };
  if (m.tipo === 'peg') {
    if (regime !== 'fixo') return { indisponivel: 'peg-flexivel' };
    extra.desvalorizacao = s * escala * (m.desvalorizacao ?? 0.08);
  }
  if (m.tipo === 'inflacao') extra.eps = s * escala * (m.eps ?? 0.03);
  if (m.tipo === 'combinacao-z') {
    // fiscal leva a AD a passar por Z; o câmbio (paridade ou moeda) leva a economia direto a Z (C&S 2006, cap. 10, seção 4; cap. 11, checklist 4)
    const Zp = equilibrioLongo(p0);
    p1 = Object.freeze({ ...p0, g: p0.g + aextraPara(Zp, p0) });
    if (regime === 'flexivel') extra.yCurto = Zp.y;
    else extra.desvalorizacao = Zp.theta / A.theta - 1;
  }
  if (m.tipo === 'acordo-desvalorizacao') {
    // W: ponto da AD com comércio equilibrado; o acordo desloca a ERU até passar por W; o câmbio leva a economia a W (C&S 2006, p. 403; cap. 11, checklist 2)
    const thW = bissecao((x) => adY(x, p0) - btY(x, p0), ...FAIXA_THETA);
    const W = { theta: thW, y: adY(thW, p0) };
    const zw = wPS(W.theta, p0) - p0.wbar * (p0.lambda / p0.lambda0) ** p0.lambdaWS - p0.b * (W.y / p0.lambda - p0.E0);
    p1 = Object.freeze({ ...p0, zw });
    if (regime === 'flexivel') extra.yCurto = W.y;
    else extra.desvalorizacao = W.theta / A.theta - 1;
  }
  const dY = opcoes.dYcurto ?? m.dYcurto;
  if (regime === 'flexivel' && dY !== undefined) extra.yCurto = A.y + s * escala * dY;
  const periodos = opcoes.periodos ?? 60;
  const c = cenarioAberta(p0, p1, regime, extra, s, periodos);
  // choque temporário (C&S 2006, p. 391 e guia de choques, regra 6): o choque oposto, a partir de onde a economia está
  const quando = opcoes.duracao === 'curto' || opcoes.duracao === 'medio' ? opcoes.duracao : null;
  if (quando && choqueTemporavel(def) && !c.indisponivel && c.curto) {
    c.duracao = quando;
    c.volta = cenarioVolta(c, m, extra, quando, periodos);
  }
  return c;
}

/** Quais choques admitem a versão temporária: os que deslocam curvas ou parâmetros (a paridade também), não os que já são episódicos, mudam a inflação de referência ou são montados a partir do equilíbrio. */
export function choqueTemporavel(def) {
  const tipo = def.modelo?.tipo ?? 'parametro';
  // uma mudança na inflação de referência (π* ou π^T) não é um episódio que passa: muda o nível em que a inflação se estabiliza
  const referencia = Object.keys({ ...(def.modelo?.variacoes ?? {}), ...(def.modelo?.relativas ?? {}) }).some((k) => k === 'piStar' || k === 'piT');
  return (tipo === 'parametro' || tipo === 'peg') && !referencia;
}

const CHAVES_MOEDA = ['dM', 'md'];

/**
 * Volta de um choque temporário, resolvida como um segundo choque (regra 6 do guia de choques): as curvas voltam aos lugares originais e o ponto de partida é onde a economia está.
 *   quando 'curto': a volta ocorre antes de salários e preços responderem, então a economia parte do ponto de impacto;
 *   quando 'medio': a volta ocorre depois de a economia chegar ao médio prazo B. No câmbio flexível, o produto não muda no impacto da volta e θ salta até a AD original; choques de moeda (dM, md) são desfeitos como um choque oposto a partir de B, com o nível de preços já mais alto; a mudança de paridade é desfeita como revalorização.
 */
function cenarioVolta(c, m, extra, quando, periodos) {
  const { p0, p1, regime } = c;
  const inicio = quando === 'curto' ? { theta: c.curto.theta, y: c.curto.y } : { theta: c.B.theta, y: c.B.y };
  let q0 = p1;
  let q1 = p0;
  const ex = { expectativas: extra.expectativas, canalJuroReal: extra.canalJuroReal, cambioRacional: extra.cambioRacional, inicio };
  const chavesMoeda = Object.keys(m.variacoes ?? {}).filter((k) => CHAVES_MOEDA.includes(k));
  if (quando === 'medio' && chavesMoeda.length) {
    q0 = { ...p1 };
    q1 = { ...p0 };
    for (const k of chavesMoeda) {
      q0[k] = p0[k];
      q1[k] = p0[k] - (p1[k] - p0[k]);
    }
    q0 = Object.freeze(q0);
    q1 = Object.freeze(q1);
  } else if (quando === 'medio' && regime === 'flexivel') ex.yCurto = c.B.y;
  if (m.tipo === 'peg') ex.desvalorizacao = 1 / (1 + extra.desvalorizacao) - 1;
  const v = cenarioAberta(q0, q1, regime, ex, -c.sinal, periodos, inicio);
  v.quando = quando;
  return v;
}

/** Resolve um cenário entre dois conjuntos de parâmetros, a partir de A (ou de um ponto qualquer, em inicio). */
function cenarioAberta(p0, p1, regime, extra, s, periodos, inicio) {
  const A = inicio ?? equilibrioMedio(p0);
  const sim = simular(p0, p1, regime, { ...extra, inicio: A }, periodos);
  const curto = sim.curto;
  const B = equilibrioMedio(p1);
  const Z0 = equilibrioLongo(p0);
  const Z = equilibrioLongo(p1);
  const adLongo = Z ? { ...p1, Aextra: p1.Aextra + aextraPara(Z, p1) } : null;
  const final = sim.caminho[sim.caminho.length - 1];

  // Câmbio fixo: a oferta de moeda é endógena e iguala a demanda com i = i* + ρ. Moeda = crédito doméstico + reservas; uma expansão do crédito (dM) é anulada pela perda de reservas (C&S 2006, cap. 9, seção 5.1.1).
  const moeda = { curto: '=', medio: '=' };
  const reservas = { curto: '=', medio: '=' };
  const credito = p1.dM - p0.dM;
  if (regime === 'fixo') {
    const L0 = demandaMoeda(A.y, p0);
    const Lc = demandaMoeda(curto.y, p1);
    moeda.curto = sentido(Lc, L0);
    reservas.curto = sentido(Lc - credito, L0);
    // médio prazo: moeda nominal P*L(y), comparada com a tendência mundial (P*)
    const Lb = demandaMoeda(B.y, p1) * final.Prel;
    moeda.medio = sentido(Lb, L0, 1e-4);
    reservas.medio = sentido(Lb - credito, L0, 1e-4);
  } else if (regime === 'mr') {
    // com regra de juros, a moeda é endógena e fica fora do modelo
    moeda.curto = moeda.medio = undefined;
  } else {
    moeda.curto = moeda.medio = sentido(p1.dM, p0.dM);
  }

  const tabela = {
    curto: {
      y: sentido(curto.y, A.y),
      E: sentido(curto.y / p1.lambda, A.y / p0.lambda),
      theta: sentido(curto.theta, A.theta),
      w: sentido(wPS(curto.theta, p1), wPS(A.theta, p0)),
      e: sentido(curto.theta / A.theta, 1),
      saldo: rotuloSaldo(saldo(curto.y, curto.theta, p1)),
      PrelPstar: '=',
      reservas: reservas.curto,
      moeda: moeda.curto,
    },
    medio: {
      y: sentido(B.y, A.y),
      E: sentido(B.y / p1.lambda, A.y / p0.lambda),
      theta: sentido(B.theta, A.theta),
      w: sentido(wPS(B.theta, p1), wPS(A.theta, p0)),
      saldo: rotuloSaldo(saldo(B.y, B.theta, p1)),
      e: sentido(final.e, 1, 1e-4),
      PrelPstar: sentido(final.Prel, 1, 1e-4),
      reservas: reservas.medio,
      moeda: moeda.medio,
    },
    longo: Z
      ? {
          y: sentido(Z.y, Z0.y),
          E: sentido(Z.y / p1.lambda, Z0.y / p0.lambda),
          theta: sentido(Z.theta, Z0.theta),
          w: sentido(wPS(Z.theta, p1), wPS(Z0.theta, p0)),
        }
      : null,
    inflacao: inflacaoTransitoria(sim.caminho, regime === 'flexivel' ? p1.piT : p1.piStar),
  };

  return {
    p0,
    p1,
    regime,
    sinal: s,
    A,
    curto,
    B,
    Z0,
    Z,
    adLongo,
    caminho: sim.caminho,
    posicaoCurto: posicaoERU(curto, p1),
    posicaoCurtoBT: posicaoBT(curto, p1),
    posicaoB: posicaoBT(B, p1),
    tabela,
  };
}

function inflacaoTransitoria(caminho, ref) {
  // sentido do primeiro desvio relevante da inflação em relação à referência
  for (const pt of caminho.slice(2)) {
    const d = pt.pi - ref;
    if (Math.abs(d) > 1e-6) return d > 0 ? 'acima' : 'abaixo';
  }
  return 'igual';
}

/** Pontos de uma curva no plano (y, θ) para desenho. */
export function amostrarCurva(curva, p, [thMin, thMax], n = 80) {
  const f = { AD: adY, BT: btY, ERU: eruY }[curva];
  const pts = [];
  for (let k = 0; k <= n; k++) {
    const th = thMin + ((thMax - thMin) * k) / n;
    const y = f(th, p);
    if (Number.isFinite(y)) pts.push({ y, theta: th });
  }
  return pts;
}

// ---------------------------------------------------------------------------------------
// Calculadora (economia fechada e aberta, com preços dados)
// ---------------------------------------------------------------------------------------

/**
 * Mercado de bens fechado: C = c0 + c1(Y - T - ty*Y), I = h0 + h1*Y - h2*i, G = g0 + g1*Y (C&S 2006, cap. 2, seção 2). Devolve produto, multiplicador, componentes e poupanças, com a conferência Sp + Sg = I.
 */
export function bensFechada({ c0 = 0, c1, T = 0, ty = 0, h0 = 0, h1 = 0, h2 = 0, i = 0, g0 = 0, g1 = 0 }) {
  const autonomo = c0 - c1 * T + h0 - h2 * i + g0;
  const denominador = 1 - c1 * (1 - ty) - h1 - g1;
  const k = 1 / denominador;
  const Y = k * autonomo;
  const Ttot = T + ty * Y;
  const C = c0 + c1 * (Y - Ttot);
  const I = h0 + h1 * Y - h2 * i;
  const G = g0 + g1 * Y;
  const Sp = Y - Ttot - C;
  const Sg = Ttot - G;
  return { autonomo, denominador, k, Y, C, I, G, T: Ttot, Sp, Sg, conferencia: Sp + Sg - I };
}

/** Oferta real de moeda que equilibra o mercado monetário quando o banco central fixa o juro: M/P = ly*Y - li*i. */
export function moedaParaJuro({ ly, li, Y, i }) {
  return ly * Y - li * i;
}

/** Juro que leva o mercado de bens fechado a um produto escolhido (a política monetária compensa uma mudança na demanda). */
export function juroParaProduto(p, Yalvo) {
  const semJuro = bensFechada({ ...p, h2: 0 });
  // Y = k (A0 - h2 i)  =>  i = (A0 - Y/k) / h2
  return (semJuro.autonomo - Yalvo / semJuro.k) / p.h2;
}

/**
 * Mercado de bens aberto (ISXM) com preços dados (C&S 2006, cap. 9, seção 1): c = c0 + cy(y - ty*y), I = a0 - a1*r*, x = x0 + x2*θ, m = m1*y - m2*θ, com P = P* = 1. Devolve produto, multiplicador, y_BT, saldo e os três saldos setoriais, com a conferência privado + governo = ILE.
 */
export function isxm({ c0, cy, ty, a0, a1, rstar, g, x0, x2, m1, m2, theta }) {
  const I = a0 - a1 * rstar;
  const autonomo = c0 + I + g + x0 + (x2 + m2) * theta;
  const denominador = 1 - cy * (1 - ty) + m1;
  const k = 1 / denominador;
  const y = k * autonomo;
  const c = c0 + cy * (y - ty * y);
  const x = x0 + x2 * theta;
  const m = m1 * y - m2 * theta;
  const yBT = (x0 + (x2 + m2) * theta) / m1;
  const privado = y - c - ty * y - I;
  const governo = ty * y - g;
  const ile = x - m;
  return { I, autonomo, denominador, k, y, c, x, m, bt: x - m, yBT, privado, governo, ile, conferencia: privado + governo - ile };
}

/** Câmbio real que põe o mercado de bens aberto num produto dado (câmbio flexível com mobilidade perfeita: o produto fica parado). */
export function thetaParaProduto(p, y) {
  const semTheta = isxm({ ...p, theta: 0 });
  return (y * semTheta.denominador - semTheta.autonomo) / (p.x2 + p.m2);
}

/** Viés inflacionário com meta de produto acima do natural (C&S 2006, cap. 5, seção 6.2): π = π^T + (y^T - y_e)/(αβ). */
export function viesInflacionario({ piT, alpha, beta, hiatoMeta }) {
  const vies = hiatoMeta / (alpha * beta);
  return { vies, pi: piT + vies };
}

/** Exemplo numérico de Marshall-Lerner (C&S 2006, cap. 9, seção 1.6): comércio inicialmente equilibrado, depreciação real de d (fração). */
export function marshallLerner({ X0 = 100, ex, em, d }) {
  const X1 = X0 * (1 + ex * d);
  const Mvol = X0 * (1 - em * d);
  const Mval = Mvol * (1 + d);
  return { X1, Mvol, Mval, bt: X1 - Mval, condicao: ex + em > 1 };
}

/** Balanço de pagamentos: TC = X - M + INT; variação de reservas = TC + conta financeira (entrada líquida de capital). */
export function balancoPagamentos({ X, M, INT = 0, F = 0 }) {
  const TC = X - M + INT;
  return { TC, F, dR: TC + F };
}

// ---------------------------------------------------------------------------------------
// Mundell-Fleming: curto prazo com preços dados (C&S 2006, cap. 9)
// ---------------------------------------------------------------------------------------
//   ISXM: y = [c0 - cy*T0 + a0 - a1*i + g + x0 + (x2 + m2)*e] / [1 - cy(1 - ty) + m1]   (P = P* = 1, então θ = e)
//   LM:   M = ly*y - li*i + md   (M é a oferta real de moeda = crédito doméstico + reservas)
//   PDJ:  i = i* + ρ + (e^E - e)/e
//   BT:   x0 + x2*e - (m1*y - m2*e);  y_BT(e) = [x0 + (x2 + m2)*e]/m1
//   BP com mobilidade imperfeita (cap. 9, seção 6.2): BT + f*(i - i* - ρ) = 0; com f = 0, BT = 0.

export const PARAMETROS_MF = Object.freeze({
  c0: 10, cy: 0.8, ty: 0.25, T0: 0, a0: 15, a1: 100, g: 20, x0: 0, x2: 20, m1: 0.3, m2: 10,
  istar: 0.05, rho: 0, ly: 0.5, li: 200, md: 0, ebar: 1, R0: 20, f: 300,
  nFalha: -10, nCurtoJ: -10, lambdaBens: 0.45,
});

/** Calibra para que A = (y, i, e) = (100; 0,05; 1) tenha ISXM, LM e PDJ satisfeitas e comércio equilibrado. ml: 'valida' (padrão) ou 'falha' (soma das elasticidades menor que 1). */
export function calibrarMF(base = PARAMETROS_MF, ml = 'valida') {
  const p = { ...base };
  if (ml === 'falha') {
    // efeito preço domina: x2 + m2 negativo
    p.x2 = 5;
    p.m2 = p.nFalha - p.x2;
  }
  p.e0 = 1;
  p.y0 = 100;
  p.eE = p.e0;
  p.ebar = p.e0;
  p.x0 = p.m1 * p.y0 - (p.x2 + p.m2) * p.e0;
  const den = 1 - p.cy * (1 - p.ty) + p.m1;
  p.g = p.y0 * den - (p.c0 - p.cy * p.T0 + p.a0 - p.a1 * (p.istar + p.rho) + p.x0 + (p.x2 + p.m2) * p.e0);
  p.M = p.ly * p.y0 - p.li * (p.istar + p.rho) + p.md;
  p.credito = p.M - p.R0;
  return Object.freeze(p);
}

export const BASE_MF = calibrarMF();

const denMF = (p) => 1 - p.cy * (1 - p.ty) + p.m1;
const autonomoMF = (p) => p.c0 - p.cy * p.T0 + p.a0 + p.g + p.x0;

/** Exportações líquidas que dependem do câmbio; n troca a sensibilidade ao câmbio em torno de e0 (curva J: n negativo no início). */
const nxCambio = (e, p, n) => (p.x2 + p.m2) * p.e0 + (n ?? p.x2 + p.m2) * (e - p.e0);

/** Produto sobre a ISXM para um juro e um câmbio dados. */
export function isxmY(i, e, p, n) {
  return (autonomoMF(p) - p.a1 * i + nxCambio(e, p, n)) / denMF(p);
}
/** Juro sobre a LM para um produto dado. */
export function lmI(y, p) {
  return (p.ly * y + p.md - p.M) / p.li;
}
/** Produto sobre a LM para um juro dado. */
export function lmY(i, p) {
  return (p.M - p.md + p.li * i) / p.ly;
}
/** Saldo comercial no Mundell-Fleming: x0 + x2*e - (m1*y - m2*e). */
export function btMF(y, e, p, n) {
  return p.x0 + nxCambio(e, p, n) - p.m1 * y;
}
/** Produto com comércio equilibrado para um câmbio dado (reta vertical no diagrama ISXM-LM). */
export function yBTmf(e, p) {
  return (p.x0 + (p.x2 + p.m2) * e) / p.m1;
}
/** Juro exigido pela PDJ para um câmbio dado. */
export function pdjI(e, p, eE = p.eE) {
  return p.istar + p.rho + (eE - e) / e;
}
/** Câmbio que satisfaz a PDJ para um juro dado. */
export function pdjE(i, p, eE = p.eE) {
  return eE / (1 + i - p.istar - p.rho);
}
/** Interseção de ISXM e LM para um câmbio dado. */
export function isxmLM(e, p, n) {
  // y = (A - a1 i + nx(e))/den  e  i = (ly y + md - M)/li
  const den = denMF(p);
  const y = (autonomoMF(p) + nxCambio(e, p, n) - (p.a1 * (p.md - p.M)) / p.li) / (den + (p.a1 * p.ly) / p.li);
  return { y, i: lmI(y, p) };
}

/**
 * Equilíbrio de curto prazo do Mundell-Fleming.
 * Fixo: e = paridade; com mobilidade perfeita, i = i* + ρ + expectativa de desvalorização; a moeda se ajusta (reservas).
 * Flexível: moeda dada; com expectativas validadas (e^E = e), i = i* + ρ e o produto vem da LM; com e^E dado de fora, resolve ISXM, LM e PDJ juntas.
 * Mobilidade imperfeita (f finito) ou nula (f = 0): a PDJ dá lugar à BP.
 */
export function equilibrioMF(p, regime, { mobilidade = 'perfeita', expectativaExogena = false } = {}) {
  const f = mobilidade === 'nula' ? 0 : p.f;
  if (regime === 'fixo') {
    const e = p.ebar;
    let i;
    if (mobilidade === 'perfeita') i = p.istar + p.rho + (p.eE - e) / e;
    else i = bissecao((x) => btMF(isxmY(x, e, p), e, p) + f * (x - p.istar - p.rho), -0.5, 1);
    const y = isxmY(i, e, p);
    return { y, i, e, M: p.ly * y - p.li * i + p.md };
  }
  if (mobilidade === 'perfeita') {
    if (!expectativaExogena) {
      const i = p.istar + p.rho;
      const y = lmY(i, p);
      const e = (y * denMF(p) - autonomoMF(p) + p.a1 * i) / (p.x2 + p.m2);
      return { y, i, e, M: p.M };
    }
    const e = bissecao((x) => { const i = pdjI(x, p); return isxmY(i, x, p) - lmY(i, p); }, 0.3, 3);
    const i = pdjI(e, p);
    return { y: lmY(i, p), i, e, M: p.M };
  }
  // flexível com mobilidade imperfeita: para cada i, y vem da LM e e da ISXM; a BP fecha
  const eDe = (i) => (lmY(i, p) * denMF(p) - autonomoMF(p) + p.a1 * i) / (p.x2 + p.m2);
  const i = bissecao((x) => btMF(lmY(x, p), eDe(x), p) + f * (x - p.istar - p.rho), -0.5, 1);
  return { y: lmY(i, p), i, e: eDe(i), M: p.M };
}

/**
 * Trajetória de curto prazo depois de um choque.
 * Fixo: A, ponto de pressão B (bens e moeda se ajustam antes de a intervenção mudar as reservas) e Z.
 * Flexível: expectativas graduais (A, B, C, ..., Z: Fig. 9.11a), racionais sem rigidez (salto direto a Z: Fig. 9.11b) ou racionais com rigidez no mercado de bens (overshooting do câmbio: Fig. 9.12).
 */
export function caminhoMF(p0, p1, regime, opcoes = {}) {
  const { expectativas = 'graduais', rigidez = true, mobilidade = 'perfeita', ml = 'valida', expectativaExogena = false } = opcoes;
  const A = equilibrioMF(p0, regime, { mobilidade });
  const Z = equilibrioMF(p1, regime, { mobilidade, expectativaExogena });
  const pts = [{ ...A, k: 0 }];
  // curva J: no primeiro período o efeito preço domina (n negativo); depois vale a sensibilidade normal
  const nJ = (k) => (ml === 'curvaJ' && k <= 1 ? p1.nCurtoJ : undefined);
  const fim = () => {
    pts.push({ ...Z, k: pts.length, final: true });
    return { A, Z, pts };
  };
  if (mobilidade !== 'perfeita') return fim();
  if (regime === 'fixo') {
    const B = isxmLM(p1.ebar, p1, nJ(1));
    pts.push({ ...B, e: p1.ebar, M: p1.M, k: 1, pressao: true, n: nJ(1) });
    if (ml === 'curvaJ') {
      // com i = i* e a moeda já ajustada, o produto ainda cai enquanto o efeito volume não aparece
      const i = Z.i;
      const y = isxmY(i, p1.ebar, p1, nJ(1));
      pts.push({ y, i, e: p1.ebar, M: p1.ly * y - p1.li * i + p1.md, k: 2, n: nJ(1) });
    }
    return fim();
  }
  if (expectativas === 'racionais' && !rigidez) return fim();
  if (expectativas === 'racionais') {
    // overshooting: o produto demora a reagir, o juro sai da LM com o produto antigo e o câmbio salta além de Z; depois volta (C&S 2006, p. 323)
    let y = A.y;
    for (let k = 1; k <= 200; k++) {
      const i = lmI(y, p1);
      const e = pdjE(i, p1, Z.e);
      pts.push({ y, i, e, M: p1.M, k, n: nJ(k) });
      const yNovo = y + p1.lambdaBens * (isxmY(i, e, p1, nJ(k)) - y);
      if (Math.abs(yNovo - y) < 1e-7) break;
      y = yNovo;
    }
    return fim();
  }
  // expectativas graduais: a ISXM anda com o câmbio do período anterior e a expectativa acompanha o câmbio observado
  let ePrev = A.e;
  let eE = expectativaExogena ? p1.eE : A.e;
  for (let k = 1; k <= 2000; k++) {
    const { y, i } = isxmLM(ePrev, p1, nJ(k));
    const e = pdjE(i, p1, eE);
    pts.push({ y, i, e, eE, M: p1.M, k, n: nJ(k) });
    if (Math.abs(e - ePrev) < 1e-7) break;
    ePrev = e;
    if (!expectativaExogena) eE = e;
  }
  return fim();
}

/** Resolve um choque do Mundell-Fleming definido nos dados (dados/choques/mf). */
export function resolverMF(def, sinal, regime, opcoes = {}) {
  const s = sinal === '-' || sinal === -1 ? -1 : 1;
  const m = def.modelo ?? {};
  const regimes = def.regimes ?? ['fixo', 'flexivel'];
  if (!regimes.includes(regime)) return { indisponivel: true };
  const ml = opcoes.ml ?? 'valida';
  const mob = opcoes.mobilidade ?? 'perfeita';
  const expectativas = opcoes.expectativas ?? 'graduais';
  const rigidez = opcoes.rigidez ?? true;
  const ajustes = { ...(m.parametros ?? {}), ...(opcoes.parametros ?? {}) };
  if (opcoes.reservas !== undefined) ajustes.R0 = opcoes.reservas;
  const p0 = calibrarMF({ ...PARAMETROS_MF, ...ajustes }, ml === 'falha' ? 'falha' : 'valida');
  const q = { ...aplicarChoque(p0, m, s, opcoes.escala ?? 1) };
  // política monetária: o crédito doméstico muda e, com ele, a oferta de moeda
  q.M = p0.M + (q.credito - p0.credito);
  // nova paridade crível: a expectativa acompanha a paridade
  if (q.ebar !== p0.ebar && m.tipo !== 'expectativa') q.eE = p0.eE * (q.ebar / p0.ebar);
  const expectativaExogena = m.tipo === 'expectativa';
  let reg = regime;
  let colapso = false;
  let esterilizacao = null;
  if (m.tipo === 'sudden-stop' && regime === 'fixo') {
    // defender a paridade exige perder reservas; se a perda passar do estoque, o regime cai e o câmbio passa a flutuar
    const Zfixo = equilibrioMF(q, 'fixo', { mobilidade: mob });
    if (p0.M - Zfixo.M > p0.R0) {
      colapso = true;
      q.M = p0.M - p0.R0;
      reg = 'flexivel';
    }
  }
  const p1 = Object.freeze(q);
  const caminho = caminhoMF(p0, p1, reg, { expectativas, rigidez, mobilidade: mob, ml, expectativaExogena });
  if (colapso) {
    // primeiro a defesa (juro sobe com a paridade mantida), depois o abandono
    const defesa = equilibrioMF({ ...p1, M: p0.M - p0.R0, ebar: p0.ebar }, 'fixo', { mobilidade: mob });
    caminho.pts.splice(1, 0, { ...defesa, M: p0.M - p0.R0, k: 0.5, pressao: true, defesa: true });
  }
  if (m.tipo === 'esterilizacao' && regime === 'fixo') {
    // o banco central compensa cada variação de reservas com compra ou venda de títulos (C&S 2006, seção 6.6): a moeda e o juro ficam onde a operação inicial os deixou, e o fluxo de capital continua a cada período. Para medir o fluxo, usa-se a resposta finita f ao diferencial de juros.
    const A0 = caminho.pts[0];
    const B = isxmLM(p1.ebar, p1);
    const fluxo = btMF(B.y, p1.ebar, p1) + p1.f * (B.i - p1.istar - p1.rho);
    const pts = [A0];
    let R = p0.R0;
    for (let k = 1; k <= 8; k++) {
      pts.push({ ...B, e: p1.ebar, M: p1.M, k, R });
      if (R <= 0) break;
      R = Math.max(0, R + fluxo);
    }
    pts[pts.length - 1].final = true;
    caminho.pts = pts;
    caminho.Z = pts[pts.length - 1];
    esterilizacao = { fluxo, periodos: pts.length - 1, esgotou: R <= 0 };
  }
  // reservas em cada ponto: no fixo, a variação da moeda além da mudança de crédito vem das reservas
  caminho.pts.forEach((pt, k) => {
    if (pt.R !== undefined) return;
    if (k === 0 || regime !== 'fixo') pt.R = p0.R0;
    else if (colapso) pt.R = 0;
    else pt.R = p0.R0 + (pt.M - p1.M);
  });
  const { A, Z } = caminho;
  let reservasZ = p0.R0;
  if (regime === 'fixo') {
    if (colapso) reservasZ = 0;
    else if (esterilizacao) reservasZ = Z.R;
    else reservasZ = p0.R0 + (Z.M - p0.M) - (p1.credito - p0.credito);
  }
  const zFinal = caminho.pts[caminho.pts.length - 1];
  const tabela = {
    y: sentido(Z.y, A.y),
    i: sentido(Z.i, A.i, 1e-6),
    e: sentido(Z.e, A.e, 1e-6),
    moeda: sentido(Z.M, A.M, 1e-6),
    reservas: sentido(reservasZ, p0.R0, 1e-6),
    saldo: rotuloSaldo(btMF(Z.y, Z.e, p1)),
    yBT: sentido(yBTmf(Z.e, p1), yBTmf(A.e, p0), 1e-6),
  };
  const dE = Z.e - A.e;
  return {
    quadro: 'mf', p0, p1, pZ: Object.freeze({ ...p1, M: Z.M, eE: reg === 'flexivel' && !expectativaExogena ? Z.e : p1.eE, ebar: Z.e }),
    regime, regimeEfetivo: reg, colapso, esterilizacao, expectativaExogena, sinal: s, A, Z, caminho: caminho.pts, final: zFinal,
    intermediario: caminho.pts.length > 2 ? caminho.pts[1] : null,
    reservas: { inicial: p0.R0, final: reservasZ },
    overshooting: reg === 'flexivel' && expectativas === 'racionais' && rigidez && Math.abs(dE) > 1e-6 && caminho.pts.some((pt) => Math.sign(pt.e - Z.e) === Math.sign(dE) && Math.abs(pt.e - Z.e) > 1e-4 * Math.abs(dE) + 1e-6),
    tabela,
    opcoes: { expectativas, rigidez, mobilidade: mob, ml },
  };
}

// ---------------------------------------------------------------------------------------
// Economia fechada: mercado de trabalho WS-PS (C&S 2024, seção 2.2.1; C&S 2006, cap. 2, seção 6, e cap. 4)
// ---------------------------------------------------------------------------------------
//   WS: w = z_w + b*N  (salário real exigido cresce com o emprego)
//   PS: w = λ(1 - μ)   (horizontal: margem constante sobre o custo do trabalho)
//   Equilíbrio: N_e = (λ(1 - μ) - z_w)/b;  y_e = λ*N_e

/** Equilíbrio do mercado de trabalho e produto de equilíbrio. */
export function trabalhoFechada(p) {
  const wPS = p.lambda * (1 - p.mu);
  const N = (wPS - p.zw) / p.bWS;
  return { wPS, N, ye: p.lambda * N };
}
/** Salário exigido pela WS para um nível de emprego. */
export function wsFechada(N, p) {
  return p.zw + p.bWS * N;
}

// ---------------------------------------------------------------------------------------
// Economia fechada: modelo IS-PC-MR (C&S 2024, cap. 3 e seções 4.3 e 4.4; C&S 2006, cap. 3, seção 2, e cap. 5)
// ---------------------------------------------------------------------------------------
//   IS:  y_t = A_t - a*r_{t-1}          (sem defasagem: r_t)
//   PC:  π_t = π^E_t + α(y_t - y_e) + ε_t,  com π^E_t = χ*π^T + (1 - χ)*π_{t-1}  (C&S 2024, p. 182)
//        (dupla defasagem: o produto também age com atraso, π_t = π^E_t + α(y_{t-1} - y_e) + ε_t; C&S 2006, cap. 5, seção 4)
//   MR:  y_t - y^T = -αβ(π_t - π^T)     (sem viés, y^T = y_e)
//   ZLB: i_t = r_t + π^E_{t+1} >= 0, logo r_t >= -π^E_{t+1}  (C&S 2024, seção 3.3.3)
// Unidades: π, r e i em pontos percentuais; y em nível (y_e = 100 na calibração).

export const PARAMETROS_3EQ = Object.freeze({
  A: 104, a: 1, alpha: 1, beta: 1, chi: 0, piT: 2, eps: 0, desvioMeta: 0,
  lambda: 1, mu: 0.4, zw: 0.2, bWS: 0.004,
});

/** Completa os parâmetros com o produto de equilíbrio, o juro de estabilização e a meta de produto. */
export function calibrar3eq(base = PARAMETROS_3EQ) {
  const p = { ...base };
  const t = trabalhoFechada(p);
  p.ye = t.ye;
  p.N = t.N;
  p.wPS = t.wPS;
  p.rS = (p.A - p.ye) / p.a;
  p.yT = p.ye + (p.desvioMeta ?? 0);
  return Object.freeze(p);
}

export const BASE_3EQ = calibrar3eq();

/** Inflação esperada com ancoragem: χ*π^T + (1 - χ)*π_{t-1}. */
export function inflacaoEsperada(piAnterior, p) {
  return p.chi * p.piT + (1 - p.chi) * piAnterior;
}
/** Produto que o banco central escolhe sobre a MR, dada a curva de Phillips que espera enfrentar (π^E e choque conhecidos). */
export function produtoMR(piE, p, eps = 0) {
  const ab = p.alpha * p.beta;
  return (p.yT + p.alpha * ab * p.ye - ab * (piE + eps - p.piT)) / (1 + p.alpha * ab);
}
/** Inflação sobre a MR para um produto: π = π^T - (y - y^T)/(αβ). */
export function inflacaoMR(y, p) {
  return p.piT - (y - p.yT) / (p.alpha * p.beta);
}
/** Inflação sobre a curva de Phillips de expectativa π^E. */
export function inflacaoPC(y, piE, p, eps = 0) {
  return piE + p.alpha * (y - p.ye) + eps;
}
/** Perda do banco central: L = (y - y^T)^2 + β(π - π^T)^2 (C&S 2006, cap. 5, seção 3.1; C&S 2024, seção 3.2.1). */
export function perdaBC(y, pi, p) {
  return (y - p.yT) ** 2 + p.beta * (pi - p.piT) ** 2;
}
/** Ponto escolhido pelo banco central sobre a curva de Phillips de expectativa π^E: a tangência com a elipse de perda, que está na MR. */
export function escolhaBC(piE, p, eps = 0) {
  const y = produtoMR(piE, p, eps);
  const pi = inflacaoPC(y, piE, p, eps);
  return { y, pi, perda: perdaBC(y, pi, p) };
}
/** Coeficiente da regra de juros com defasagem: r_t - r_S = k*(π_t - π^T), k = αβ(1 - χ)/[a(1 + α^2β)] (C&S 2006, seção 5.4.2; C&S 2024, apêndice 3.5.1). */
export function coeficienteRegra(p) {
  return (p.alpha * p.beta * (1 - p.chi)) / (p.a * (1 + p.alpha * p.alpha * p.beta));
}
/** Equilíbrio de médio prazo: y = y_e, π = π^T + (y^T - y_e)/(αβ) (viés inflacionário quando y^T > y_e), r = r_S. */
export function equilibrio3eq(p) {
  return { y: p.ye, pi: p.piT + (p.yT - p.ye) / (p.alpha * p.beta), r: p.rS, i: p.rS + p.piT + (p.yT - p.ye) / (p.alpha * p.beta) };
}

/**
 * Simulação período a período. p0: economia antes do choque; p1: depois. opcoes:
 *   temporario: o deslocamento de A dura só o período 0 (o banco central sabe disso);
 *   defasagem (padrão true): o juro afeta o produto no período seguinte; false: sem defasagem; 'dupla': além disso, o produto
 *     afeta a inflação no período seguinte (C&S 2006, cap. 5, seção 4), de modo que o banco central, ao fixar r_t, escolhe y_{t+1}
 *     sobre a MR com a inflação π_{t+1} já determinada;
 *   zlb (padrão true): juro nominal não negativo;
 *   politica: 'mr' (padrão) ou 'juro-fixo' (sem banco central estabilizador: juro real parado em r_S inicial);
 *   resgateFiscal: a partir do período 1, a política fiscal desloca a IS para a direita o bastante para o banco central alcançar a MR mesmo com o juro no piso (C&S 2024, seção 3.3.3, ponto G);
 *   inicio: ponto de partida { y, pi } (padrão: equilíbrio de p0);
 *   percepcao: 'percebe' (padrão) ou 'nao-percebe' (o banco central continua usando o y_e antigo na MR e na previsão da curva de Phillips; C&S 2006, seção 11.7.1).
 */
export function simular3eq(p0, p1, opcoes = {}, T = 30) {
  const { temporario = false, defasagem: modoLag = true, zlb = true, politica = 'mr', resgateFiscal = false, percepcao = 'percebe' } = opcoes;
  const dupla = modoLag === 'dupla';
  const defasagem = modoLag !== false;
  // o que o banco central acredita: y_e (e a meta de produto, que guarda a mesma distância de y_e)
  const yeBC = percepcao === 'nao-percebe' ? p0.ye : p1.ye;
  const pBC = { ...p1, ye: yeBC, yT: yeBC + (p1.yT - p1.ye) };
  const eq0 = equilibrio3eq(p0);
  const ini = { y: opcoes.inicio?.y ?? eq0.y, pi: opcoes.inicio?.pi ?? eq0.pi, r: opcoes.inicio?.r ?? eq0.r };
  const extraFiscal = [];
  const A = (t) => (temporario && t >= 1 ? p0.A : p1.A) + (extraFiscal[t] ?? 0);
  const pts = [];
  let piAnt = ini.pi;
  let rAnt = ini.r;
  let yAnt = ini.y;
  let piso = false;
  for (let t = 0; t <= T; t++) {
    const eps = t === 0 ? p1.eps : 0;
    const piE = inflacaoEsperada(piAnt, p1);
    let y;
    let r;
    let noPiso = false;
    if (defasagem) {
      y = A(t) - p1.a * rAnt;
    } else {
      // sem defasagem: o banco central reage no mesmo período, já vendo o choque
      r = politica === 'juro-fixo' ? p0.rS : (A(t) - produtoMR(piE, pBC, eps)) / p1.a;
      if (zlb && r < -piE) {
        r = -piE;
        noPiso = true;
      }
      y = A(t) - p1.a * r;
    }
    // dupla defasagem: a curva de Phillips usa o produto do período anterior
    const pi = inflacaoPC(dupla ? yAnt : y, piE, p1, eps);
    if (defasagem) {
      const piE1 = inflacaoEsperada(pi, p1);
      // com dupla defasagem, π_{t+1} já está determinado (depende de y_t) e o juro de hoje escolhe y_{t+1}, que só afeta π_{t+2}
      const piProx = dupla ? inflacaoPC(y, piE1, p1) : null;
      if (politica === 'juro-fixo') r = p0.rS;
      else {
        const yAlvo = produtoMR(dupla ? inflacaoEsperada(piProx, p1) : piE1, pBC);
        r = (A(t + 1) - yAlvo) / p1.a;
        if (zlb && r < -piE1) {
          if (resgateFiscal) {
            // a política fiscal desloca a IS do período seguinte até o produto desejado caber no juro mínimo
            extraFiscal[t + 1] = yAlvo + p1.a * -piE1 - A(t + 1);
            r = -piE1;
          } else {
            r = -piE1;
            noPiso = true;
          }
        }
      }
    }
    const piEseg = inflacaoEsperada(pi, p1);
    pts.push({ t, y, pi, r, i: r + piEseg, piE, A: A(t), fiscal: extraFiscal[t] ?? 0, eps, rAnterior: defasagem ? rAnt : r, noPiso });
    piso = piso || noPiso;
    piAnt = pi;
    rAnt = r;
    yAnt = y;
  }
  const Afinal = temporario ? p0.A : p1.A;
  // no equilíbrio, a inflação para (y = y_e verdadeiro) e o banco central escolhe y pela MR com a curva de Phillips que ele prevê;
  // se ele usa um y_e errado, a previsão erra sempre em α(y_e - y_e do banco) e a inflação fica longe da meta
  const Z = equilibrio3eq({ ...p1, A: Afinal, rS: (Afinal - p1.ye) / p1.a, yT: pBC.yT });
  const erroPrevisao = p1.alpha * (p1.ye - yeBC);
  Z.pi -= erroPrevisao;
  Z.i -= erroPrevisao;
  const ult = pts[pts.length - 1];
  const converge = Math.abs(ult.y - Z.y) < 1e-3 && Math.abs(ult.pi - Z.pi) < 1e-3;
  // armadilha da deflação: o piso do juro segura a política e a inflação cai sem parar
  const armadilha = !converge && piso && ult.pi < pts[Math.max(0, pts.length - 4)].pi;
  return { ini, pts, Z, converge, armadilha, piso };
}

/** Razão de sacrifício de uma desinflação: perda acumulada de produto dividida pela queda da inflação (C&S 2006, seção 3.2.6). */
export function razaoSacrificio(pts, ye, quedaInflacao) {
  const perda = pts.reduce((s, q) => s + Math.max(0, ye - q.y) - Math.max(0, q.y - ye), 0);
  return { perda, razao: quedaInflacao ? perda / quedaInflacao : 0 };
}

/** Resolve um choque do modelo IS-PC-MR definido nos dados (dados/choques/fechada). */
export function resolver3eq(def, sinal, opcoes = {}) {
  const s = sinal === '-' || sinal === -1 ? -1 : 1;
  const m = def.modelo ?? {};
  const base = { ...PARAMETROS_3EQ, ...(m.parametros ?? {}), ...(opcoes.parametros ?? {}) };
  if (opcoes.beta !== undefined) base.beta = opcoes.beta;
  if (opcoes.chi !== undefined) base.chi = opcoes.chi;
  const escala = opcoes.escala ?? 1;
  let p0 = calibrar3eq(base);
  let p1 = calibrar3eq({ ...aplicarChoque(p0, m, s, escala) });
  let inicio;
  // começar fora do alvo: por exemplo, no equilíbrio com viés, para estudar a delegação
  const partida = m.inicio?.[s === 1 ? '+' : '-'];
  if (partida) {
    p0 = calibrar3eq({ ...base, ...partida });
    p1 = calibrar3eq({ ...p0, ...Object.fromEntries(Object.keys(partida).map((k) => [k, base[k]])) });
    p1 = calibrar3eq({ ...aplicarChoque(p1, m.depoisDaPartida ?? {}, 1, 1) });
    inicio = equilibrio3eq(p0);
  }
  const opSim = {
    percepcao: opcoes.percepcao ?? 'percebe',
    temporario: !!m.temporario,
    defasagem: opcoes.defasagem ?? true,
    zlb: opcoes.zlb ?? true,
    politica: opcoes.politica ?? 'mr',
    resgateFiscal: !!opcoes.resgateFiscal,
    inicio,
  };
  const sim = simular3eq(p0, p1, opSim, opcoes.T ?? 30);
  const A = sim.ini;
  const B = sim.pts[0];
  const C = sim.pts[1];
  const Z = sim.Z;
  const ult = sim.pts[sim.pts.length - 1];
  const fim = sim.converge ? Z : ult;
  const tabela = {
    impacto: { y: sentido(B.y, A.y), pi: sentido(B.pi, A.pi), r: sentido(B.r, A.r) },
    seguinte: { y: sentido(C.y, A.y), pi: sentido(C.pi, A.pi), r: sentido(C.r, A.r) },
    final: { y: sentido(fim.y, A.y), pi: sentido(fim.pi, A.pi), r: sentido(fim.r, A.r) },
  };
  // mercado de trabalho: salário real na PS e emprego de equilíbrio
  const trab0 = trabalhoFechada(p0);
  const trab1 = trabalhoFechada(p1);
  tabela.final.w = sentido(trab1.wPS, trab0.wPS);
  tabela.final.N = sentido(trab1.N, trab0.N);
  const quedaMeta = p0.piT - p1.piT;
  const sacrificio = Math.abs(quedaMeta) > 1e-9 ? razaoSacrificio(sim.pts, p1.ye, quedaMeta) : null;
  return {
    quadro: '3eq', p0, p1, sinal: s, A, B, C, Z, caminho: sim.pts, converge: sim.converge, armadilha: sim.armadilha, piso: sim.piso,
    tabela, trabalho: { antes: trab0, depois: trab1 }, sacrificio, opcoes: { ...opSim, beta: p1.beta, chi: p1.chi },
  };
}

// ---------------------------------------------------------------------------------------
// Economia fechada: IS-LM (C&S 2006, cap. 2, seções 2 a 4, e cap. 3, seção 3; C&S 2024, cap. 1)
// ---------------------------------------------------------------------------------------
//   IS: Y = k*(c0 - c1*T + I0 + G - aI*r), k = 1/(1 - c1), com r = i - π^E
//   LM: M/P = ly*Y - li*i + md   (com o banco central fixando a moeda)
//   Com o banco central fixando o juro, i é dado e a moeda se ajusta à demanda (LM horizontal).
//   Piso do juro nominal: i >= 0 (armadilha da liquidez, C&S 2006, Fig. 2.6).

export const PARAMETROS_ISLM = Object.freeze({ c0: 10, c1: 0.75, T: 20, I0: 0, aI: 1, G: 20, piE: 0, ly: 0.5, li: 5, md: 0, ibar: 4, Y0: 100, folgaM: 0 });

/** Calibra para que (Y, i) = (100, 4) esteja sobre a IS e a LM. folgaM soma moeda além da necessária (para começar dentro da armadilha da liquidez). */
export function calibrarISLM(base = PARAMETROS_ISLM) {
  const p = { ...base };
  const k = 1 / (1 - p.c1);
  p.I0 = p.Y0 / k - (p.c0 - p.c1 * p.T + p.G - p.aI * (p.ibar - p.piE));
  p.M = p.ly * p.Y0 - p.li * p.ibar + p.md + (p.folgaM ?? 0);
  return Object.freeze(p);
}

export const BASE_ISLM = calibrarISLM();

const multISLM = (p) => 1 / (1 - p.c1);
const autonomoISLM = (p) => p.c0 - p.c1 * p.T + p.I0 + p.G;
/** Produto sobre a IS para um juro nominal. */
export function isY(i, p) {
  return multISLM(p) * (autonomoISLM(p) - p.aI * (i - p.piE));
}
/** Juro sobre a LM para um produto (sem o piso). */
export function lmJuro(Y, p) {
  return (p.ly * Y + p.md - p.M) / p.li;
}
/** Demanda agregada planejada da cruz keynesiana: Z = C + I + G para um produto e um juro. */
export function demandaPlanejada(Y, i, p) {
  return p.c0 + p.c1 * (Y - p.T) + p.I0 - p.aI * (i - p.piE) + p.G;
}

/** Equilíbrio IS-LM. regime 'moeda' (M dada, com piso i >= 0) ou 'juro' (i dado, moeda endógena). */
export function equilibrioISLM(p, regime) {
  if (regime === 'juro') {
    const i = Math.max(0, p.ibar);
    const Y = isY(i, p);
    return { Y, i, M: p.ly * Y - p.li * i + p.md, piso: p.ibar < 0 };
  }
  // IS e LM: Y = k(Aut - aI(i - πE)) e i = (ly Y + md - M)/li
  const k = multISLM(p);
  const Y = (k * (autonomoISLM(p) + p.aI * p.piE) - (k * p.aI * (p.md - p.M)) / p.li) / (1 + (k * p.aI * p.ly) / p.li);
  const i = lmJuro(Y, p);
  if (i >= 0) return { Y, i, M: p.M, piso: false };
  // armadilha da liquidez: o juro para em zero e o produto sai da IS
  return { Y: isY(0, p), i: 0, M: p.M, piso: true };
}

/** Resolve um choque do IS-LM definido nos dados (dados/choques/islm). O modelo pode variar por regime. */
export function resolverISLM(def, sinal, regime, opcoes = {}) {
  const s = sinal === '-' || sinal === -1 ? -1 : 1;
  const regimes = def.regimes ?? ['moeda', 'juro'];
  if (!regimes.includes(regime)) return { indisponivel: true };
  const mBase = def.modelo ?? {};
  const m = mBase[regime] ?? mBase;
  const p0 = calibrarISLM({ ...PARAMETROS_ISLM, ...(mBase.parametros ?? {}), ...(opcoes.parametros ?? {}) });
  const q = { ...aplicarChoque(p0, m, s, opcoes.escala ?? 1) };
  // o choque monetário muda M (regime de moeda); os demais mantêm M e, no regime de juro, mantêm i
  const p1 = Object.freeze(q);
  const A = equilibrioISLM(p0, regime);
  const Z = equilibrioISLM(p1, regime);
  // trajetória do livro: o mercado monetário se ajusta na hora e o de bens devagar (C&S 2006, Fig. 2.5)
  let B;
  if (regime === 'moeda') {
    const iB = Math.max(0, lmJuro(A.Y, p1));
    B = { Y: A.Y, i: iB, M: p1.M };
  } else B = { Y: A.Y, i: Math.max(0, p1.ibar), M: p1.ly * A.Y - p1.li * Math.max(0, p1.ibar) + p1.md };
  const k = multISLM(p1);
  const tabela = {
    Y: sentido(Z.Y, A.Y), i: sentido(Z.i, A.i, 1e-6), M: sentido(Z.M, A.M, 1e-6),
    C: sentido(p1.c0 + p1.c1 * (Z.Y - p1.T), p0.c0 + p0.c1 * (A.Y - p0.T)),
    I: sentido(p1.I0 - p1.aI * (Z.i - p1.piE), p0.I0 - p0.aI * (A.i - p0.piE)),
  };
  return { quadro: 'islm', regime, p0, p1, sinal: s, A, B, Z, k, tabela, multiplicadorFixo: k, efetivo: (Z.Y - A.Y) };
}

/** Regra monetária e regra de juros com os números do exercício (C&S 2024, apêndice 3.5.1). */
export function regraMonetaria({ alpha, beta, a, chi = 0, pi0, piT, rS }) {
  const p = { alpha, beta, a, chi, piT, ye: 0, yT: 0 };
  const piE1 = chi * piT + (1 - chi) * pi0;
  const k = coeficienteRegra(p);
  const r0 = rS + k * (pi0 - piT);
  const hiato1 = -(alpha * beta * (piE1 - piT)) / (1 + alpha * alpha * beta);
  const pi1 = piE1 + alpha * hiato1;
  return { inclinacaoMR: -1 / (alpha * beta), k, r0, i0: r0 + piE1, piE1, hiato1, pi1 };
}
