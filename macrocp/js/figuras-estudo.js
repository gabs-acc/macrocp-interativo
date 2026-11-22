// Figuras das páginas explicativas: zonas entre BT e ERU (C&S 2006, Fig. 10.13) e elipses de perda do banco central (C&S 2006, Figs. 5.1 e 5.2). As contas vêm de modelo.js.

import { Plano, faixa } from './diagramas.js';
import { adY, btY, eruY, thetaNaBT, thetaNaERU, thetaNaAD, zonaBTERU, equilibrioLongo, equilibrioMedio, inflacaoMR, inflacaoPC, escolhaBC } from './modelo.js';
import { num } from './texto.js';

const amostrar = (a, b, n = 61) => Array.from({ length: n }, (_, k) => a + ((b - a) * k) / (n - 1));

/** Domínio do diagrama das zonas: Z, B e o ponto da AD sobre a BT, com folga. */
export function dominioZonas(p) {
  const Z = equilibrioLongo(p);
  const B = equilibrioMedio(p);
  const thX = bisseccaoADBT(p);
  const X = thX === null ? B : { y: adY(thX, p), theta: thX };
  const xr = faixa([Z.y, B.y, X.y], { minimo: 14, folga: 0.45 });
  const yr = faixa([Z.theta, B.theta, X.theta], { minimo: 0.3, folga: 0.5 });
  return { Z, B, X, xr, yr };
}

function bisseccaoADBT(p) {
  let lo = 0.3;
  let hi = 3;
  const f = (th) => adY(th, p) - btY(th, p);
  if (f(lo) * f(hi) > 0) return null;
  for (let k = 0; k < 80; k++) {
    const m = (lo + hi) / 2;
    if (f(lo) * f(m) <= 0) hi = m;
    else lo = m;
  }
  return (lo + hi) / 2;
}

/**
 * Plano (y, θ) com BT, ERU, a AD vigente, as quatro zonas e, para o ponto escolhido, as duas pressões sobre θ: a do mercado de câmbio (cor da BT) e a de salários e preços (cor da ERU).
 * Devolve { svg, plano, zona } para que a tela converta cliques em coordenadas.
 */
export function figuraZonas(p, pt, { mostrarAD = true } = {}) {
  const { Z, B, X, xr, yr } = dominioZonas(p);
  const P = new Plano({
    x: xr,
    y: yr,
    rotuloX: 'y',
    rotuloY: 'θ',
    titulo: 'Zonas entre BT e ERU',
    descricao: '',
    margem: { t: 18, r: 64, b: 40, l: 48 },
  });
  const ys = amostrar(xr[0], xr[1], 81);
  const tBT = ys.map((y) => thetaNaBT(y, p));
  const tERU = ys.map((y) => thetaNaERU(y, p));
  const corta = (t) => Math.min(Math.max(t ?? yr[1], yr[0] - 1), yr[1] + 1);
  const alto = yr[1] + 1;
  const baixo = yr[0] - 1;
  const zonaII = ys.map((y, k) => [y, corta(Math.max(tBT[k], tERU[k]))]);
  const zonaI = ys.map((y, k) => [y, corta(Math.min(tBT[k], tERU[k]))]);
  P.area([[xr[0], alto], [xr[1], alto], ...zonaII.slice().reverse()], 'z-ii');
  P.area([[xr[0], baixo], [xr[1], baixo], ...zonaI.slice().reverse()], 'z-i');
  const dir = ys.map((y, k) => [y, k]).filter(([y]) => y >= Z.y);
  const esq = ys.map((y, k) => [y, k]).filter(([y]) => y <= Z.y);
  P.area([[Z.y, Z.theta], ...dir.map(([y, k]) => [y, corta(tBT[k])]), ...dir.slice().reverse().map(([y, k]) => [y, corta(tERU[k])])], 'z-iii');
  P.area([[Z.y, Z.theta], ...esq.slice().reverse().map(([y, k]) => [y, corta(tBT[k])]), ...esq.map(([y, k]) => [y, corta(tERU[k])])], 'z-iv');

  // rótulos das zonas
  const meio = (a, b) => (a + b) / 2;
  const yDir = Z.y + 0.78 * (xr[1] - Z.y);
  const yEsq = Z.y - 0.78 * (Z.y - xr[0]);
  const rotZona = (y, th, s) => P.texto(P.px(y), P.py(th), s, { classe: 'rotulo-zona', ancora: 'middle', bruto: true });
  rotZona(Z.y, yr[1] - 0.1 * (yr[1] - yr[0]), 'II');
  rotZona(Z.y, yr[0] + 0.07 * (yr[1] - yr[0]), 'I');
  rotZona(yDir, meio(thetaNaBT(yDir, p) ?? yr[1], thetaNaERU(yDir, p) ?? yr[0]), 'III');
  rotZona(yEsq, meio(thetaNaBT(yEsq, p) ?? yr[0], thetaNaERU(yEsq, p) ?? yr[1]), 'IV');

  const thetas = amostrar(yr[0] - 0.5, yr[1] + 0.5, 121);
  P.curva(thetas.map((th) => [eruY(th, p), th]), { classe: 'c-eru', rotulo: 'ERU', classeRotulo: 't-eru' });
  P.curva(thetas.map((th) => [btY(th, p), th]), { classe: 'c-bt', rotulo: 'BT', classeRotulo: 't-bt' });
  if (mostrarAD) {
    P.curva(thetas.map((th) => [adY(th, p), th]), { classe: 'c-ad', rotulo: 'AD', classeRotulo: 't-ad' });
    P.ponto(B.y, B.theta, 'B', { pos: 'se' });
    if (thetaNaAD(B.y, p) !== null && Math.abs(X.y - B.y) > 0.3) {
      // a depreciação esperada leva a economia de B para nordeste, em direção à BT
      const alvo = { y: B.y + 0.55 * (X.y - B.y), theta: B.theta + 0.55 * (X.theta - B.theta) };
      P.seta([[B.y, B.theta], [alvo.y, alvo.theta]]);
    }
  }
  P.ponto(Z.y, Z.theta, 'Z', { pos: 'w' });

  const z = pt ? zonaBTERU(pt, p) : null;
  if (pt) {
    const dTh = 0.085 * (yr[1] - yr[0]);
    const dY = 0.018 * (xr[1] - xr[0]);
    const sentido = { '↑': 1, '↓': -1, '=': 0 };
    if (z.cambio !== '=') P.seta([[pt.y - dY, pt.theta], [pt.y - dY, pt.theta + sentido[z.cambio] * dTh]], { cor: 'bt', recuo: 2 });
    if (z.salarios !== '=') P.seta([[pt.y + dY, pt.theta], [pt.y + dY, pt.theta + sentido[z.salarios] * dTh]], { cor: 'eru', recuo: 2 });
    // o rótulo P some quando o ponto coincide com B ou Z, que já estão rotulados
    const coincide = (q) => Math.abs(q.y - pt.y) < 0.02 * (xr[1] - xr[0]) && Math.abs(q.theta - pt.theta) < 0.02 * (yr[1] - yr[0]);
    P.ponto(pt.y, pt.theta, coincide(Z) || (mostrarAD && coincide(B)) ? '' : 'P', { destaque: true, pos: 'ne' });
  }
  P.descricao = `BT, ERU${mostrarAD ? ' e AD' : ''} no plano do produto y e do câmbio real θ. Z (y = ${num(Z.y, 1)}, θ = ${num(Z.theta, 3)}) é o cruzamento de BT e ERU. ${pt ? `O ponto P está na zona ${z.zona}.` : ''}`;
  return { svg: P.svg(), plano: P, zona: z };
}

/**
 * Elipses de perda do banco central, curva de Phillips e MR (C&S 2006, Figs. 5.1 e 5.2; C&S 2024, Fig. 3.4). p: parâmetros do modelo de 3 equações (com β); piE: inflação esperada da curva de Phillips que o banco central enfrenta.
 */
export function figuraPerda(p, piE) {
  const C = escolhaBC(piE, p);
  const B = { y: p.ye, pi: inflacaoPC(p.ye, piE, p) };
  const raiosY = [0.5, 1, 1.6].map((k) => k * Math.sqrt(C.perda));
  const rpMax = raiosY[2] / Math.sqrt(p.beta);
  let xr = faixa([p.yT - raiosY[2], p.yT + raiosY[2], B.y, C.y], { minimo: 6, folga: 0.06 });
  let yr = faixa([p.piT - rpMax, p.piT + rpMax, B.pi, C.pi], { minimo: 4, folga: 0.06 });
  // mesma escala nos dois eixos, para que β = 1 apareça como círculos
  const margem = { t: 18, r: 96, b: 40, l: 48 };
  const W = 560 - margem.l - margem.r;
  const H = 420 - margem.t - margem.b;
  const porPx = Math.max((xr[1] - xr[0]) / W, (yr[1] - yr[0]) / H);
  const cx = (xr[0] + xr[1]) / 2;
  const cy = (yr[0] + yr[1]) / 2;
  xr = [cx - (porPx * W) / 2, cx + (porPx * W) / 2];
  yr = [cy - (porPx * H) / 2, cy + (porPx * H) / 2];
  const P = new Plano({ x: xr, y: yr, rotuloX: 'y', rotuloY: 'π', titulo: 'Elipses de perda, curva de Phillips e MR', descricao: '', margem });
  const ts = amostrar(0, 2 * Math.PI, 97);
  raiosY.forEach((ry, k) => {
    const rp = ry / Math.sqrt(p.beta);
    P.curva(ts.map((t) => [p.yT + ry * Math.cos(t), p.piT + rp * Math.sin(t)]), { classe: `c-perda${k === 1 ? ' tangente' : ''}` });
  });
  const ys = amostrar(xr[0] - 2, xr[1] + 2, 41);
  P.curva(ys.map((y) => [y, inflacaoPC(y, piE, p)]), { classe: 'c-pc', rotulo: `PC(π^E = ${num(piE, 1)})`, classeRotulo: 't-pc' });
  P.curva(ys.map((y) => [y, inflacaoMR(y, p)]), { classe: 'c-mr', rotulo: 'MR', classeRotulo: 't-mr', lado: 'fim' });
  P.projecao(C.y, C.pi, { rotX: 'y_C', rotY: 'π_C' });
  P.ponto(p.yT, p.piT, 'A', { pos: 'ne' });
  P.ponto(B.y, B.pi, 'B', { pos: 'nw' });
  P.ponto(C.y, C.pi, 'C', { destaque: true, pos: 'sw' });
  P.descricao = `Elipses de perda centradas em A (y = ${num(p.yT, 1)}, π = ${num(p.piT, 1)}), com β = ${num(p.beta, 2)}. Na curva de Phillips com inflação esperada ${num(piE, 1)}, o ponto de menor perda é C (y = ${num(C.y, 2)}, π = ${num(C.pi, 2)}), onde a elipse tangencia a curva; C está na MR.`;
  return { svg: P.svg(), C, B };
}
