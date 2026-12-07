// Figuras da economia fechada: IS sobre PC-MR (como no livro), WS-PS, trajetórias, IS-LM, mercado monetário e cruz keynesiana. As contas vêm de modelo.js.

import { Plano, faixa } from './diagramas.js';
import { inflacaoMR, wsFechada, isY, demandaPlanejada } from './modelo.js';
import { num } from './texto.js';
import { seriesEmpilhadas } from './figuras-series.js';

const LINHA = "'";
const ORDEM_3EQ = ['partida', 'choque', 'resposta', 'periodo1', 'ajuste', 'equilibrio', 'politica'];
const ROTULOS = ['B', 'C', 'D'];
/** Amostra uniforme de um intervalo, para que os rótulos das curvas caiam dentro do quadro. */
const amostrar = (a, b, n = 41) => Array.from({ length: n }, (_, k) => a + ((b - a) * k) / (n - 1));
const perto = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
const fmt = (x) => num(x, Math.abs(x - Math.round(x)) < 1e-9 ? 0 : 1);

/** Estado de exibição de cada etapa do modelo IS-PC-MR. */
export function visibilidade3eq(etapa) {
  const k = ORDEM_3EQ.indexOf(etapa);
  return { novas: k >= 1, deslocamento: k === 1, B: k >= 1, alvoC: k >= 2, C: k >= 3, alvoD: k >= 3, ajuste: k >= 4, final: k >= 5, tMax: k <= 0 ? -1 : k === 1 ? 0 : k === 2 ? 0 : k === 3 ? 1 : Infinity };
}

/** Último período relevante da trajetória. */
export function horizonte3eq(c) {
  const pts = c.caminho;
  // sem convergência (armadilha ou juro fixo), poucos períodos bastam para mostrar a direção
  if (!c.converge) return Math.min(pts.length - 1, 4);
  let ultimo = 2;
  pts.forEach((q, k) => {
    if (Math.abs(q.y - c.Z.y) > 0.02 || Math.abs(q.pi - c.Z.pi) > 0.02 || Math.abs(q.r - c.Z.r) > 0.02) ultimo = k;
  });
  return Math.min(pts.length - 1, Math.max(4, ultimo + 2));
}

/** Pontos do diagrama: A, depois B, C, D, ... (um por período) e Z. ate: último período a incluir (laboratório). */
function pontos3eq(c, ate) {
  return c.caminho.slice(0, Math.max(horizonte3eq(c), ate ?? 0) + 1);
}

/**
 * Diagrama IS (r, y) em cima e PC-MR (π, y) embaixo, com o mesmo eixo de produto (C&S 2024, Figs. 3.8 a 3.14; C&S 2006, Figs. 3.8 a 3.10).
 */
export function figuraISPCMR(c, vis) {
  const p0 = c.p0;
  const p1 = c.p1;
  const pts = pontos3eq(c, vis.ate);
  const nVis = vis.ate !== undefined ? Math.min(pts.length, vis.ate + 1) : vis.ajuste ? pts.length : vis.C ? 2 : vis.B ? 1 : 0;
  const mostrar = pts.slice(0, nVis);
  const ys = [c.A.y, p0.ye, p1.ye, c.Z.y, ...pts.slice(0, Math.max(3, nVis)).map((q) => q.y)];
  const xr = faixa(ys, { minimo: 8, folga: 0.25 });
  const rs = [c.A.r, c.Z.r, p0.rS, ...pts.slice(0, Math.max(3, nVis)).map((q) => q.r)];
  const yrR = faixa(rs, { minimo: 4, folga: 0.3 });
  const pis = [c.A.pi, c.Z.pi, p0.piT, p1.piT, ...pts.slice(0, Math.max(3, nVis)).map((q) => q.pi)];
  const yrP = faixa(pis, { minimo: 4, folga: 0.3 });
  const margem = { t: 18, r: 96, b: 40, l: 56 };

  // painel IS
  const I = new Plano({ largura: 560, altura: 300, margem, x: xr, y: yrR, rotuloX: 'y', rotuloY: 'r', titulo: 'Curva IS', descricao: '' });
  const isLinha = (A) => amostrar(yrR[0] - 2, yrR[1] + 2).map((r) => [A - p1.a * r, r]);
  const temporario = c.opcoes.temporario;
  const Amudou = !perto(p0.A, p1.A);
  I.curva(isLinha(p0.A), { classe: 'c-is', velha: vis.novas && Amudou && !(temporario && vis.ajuste), rotulo: 'IS', classeRotulo: 't-is', lado: 'inicio', dx: 4, dy: 14 });
  if (vis.novas && Amudou) I.curva(isLinha(p1.A), { classe: 'c-is', velha: temporario && vis.C, rotulo: `IS${LINHA}`, classeRotulo: 't-is', lado: 'inicio', dx: 4, dy: 14 });
  I.projecao(c.A.y, c.A.r, { rotX: '', rotY: 'r_S' });
  I.ponto(c.A.y, c.A.r, vis.final && perto(c.Z.y, c.A.y) && perto(c.Z.r, c.A.r) ? 'A = Z' : 'A', { pos: 'nw' });
  // no IS, o ponto do período t é (y_t, r_{t-1})
  const noIS = (q) => [q.y, q.rAnterior];
  mostrar.forEach((q, k) => {
    const [x, r] = noIS(q);
    I.ponto(x, r, ROTULOS[k] ?? '', { destaque: k === nVis - 1 && !vis.final, pos: 'ne' });
  });
  if (vis.alvoC && pts[0]) {
    // juro escolhido no período 0 para levar a economia ao ponto C no período 1
    I.guia(xr[0], pts[0].r, xr[1], pts[0].r);
    I.marcaY(pts[0].r, 'r_0');
  }
  if (vis.alvoD && pts[1]) {
    I.guia(xr[0], pts[1].r, xr[1], pts[1].r);
    I.marcaY(pts[1].r, 'r_1');
  }
  if (nVis > 0) I.seta([noIS({ y: c.A.y, rAnterior: c.A.r }), ...mostrar.map(noIS)]);
  if (vis.final && c.converge && !(perto(c.Z.y, c.A.y) && perto(c.Z.r, c.A.r))) {
    I.projecao(c.Z.y, c.Z.r, { rotY: perto(c.Z.r, c.A.r) ? '' : "r_S'" });
    I.ponto(c.Z.y, c.Z.r, 'Z', { destaque: true, pos: 'sw' });
  }
  if (c.opcoes.zlb && vis.novas) {
    // juro real mínimo no período 0: -π^E_1
    const piso = -(pts[0]?.i - pts[0]?.r);
    if (c.piso && Number.isFinite(piso)) {
      I.guia(xr[0], piso, xr[1], piso);
      I.texto(I.px(xr[1]) + 4, I.py(piso) + 4, 'r mínimo', { classe: 'nota', bruto: true });
    }
  }
  I.descricao = `Plano (y, r): IS decrescente. A: y = ${fmt(c.A.y)}, r = ${fmt(c.A.r)}.`;

  // painel PC-MR
  const P = new Plano({ largura: 560, altura: 340, margem, x: xr, y: yrP, rotuloX: 'y', rotuloY: 'π', titulo: 'Curvas de Phillips e MR', descricao: '' });
  const mr = (p) => amostrar(xr[0] - 4, xr[1] + 4, 81).map((y) => [y, inflacaoMR(y, p)]);
  const mrMudou = !perto(p0.ye, p1.ye) || !perto(p0.piT, p1.piT) || !perto(p0.yT, p1.yT) || !perto(p0.beta, p1.beta);
  P.curva(mr(p0), { classe: 'c-mr', velha: vis.novas && mrMudou, rotulo: 'MR', classeRotulo: 't-mr', lado: 'fim', dx: 6, dy: 4 });
  if (vis.novas && mrMudou) P.curva(mr(p1), { classe: 'c-mr', rotulo: `MR${LINHA}`, classeRotulo: 't-mr', lado: 'fim', dx: 6, dy: 4 });
  const pc = (piE, ye, eps = 0) => amostrar(xr[0] - 4, xr[1] + 4, 81).map((y) => [y, piE + p1.alpha * (y - ye) + eps]);
  const rotPC = (piE) => `PC(π^E = ${fmt(piE)})`;
  let nPC = 0;
  const dyPC = () => -4 + 13 * nPC++;
  // PC inicial
  const pcIniMuda = vis.novas && (!perto(p0.ye, p1.ye) || (pts[0] && (Math.abs(pts[0].eps) > 1e-9 || !perto(pts[0].piE, c.A.pi))));
  P.curva(pc(c.A.pi, p0.ye), { classe: 'c-pc', velha: pcIniMuda || vis.C, rotulo: rotPC(c.A.pi), classeRotulo: 't-pc', lado: 'fim', dx: 6, dy: dyPC() });
  if (vis.B && pts[0]) {
    const q = pts[0];
    if (pcIniMuda) P.curva(pc(q.piE, p1.ye, q.eps), { classe: 'c-pc', velha: vis.C, rotulo: Math.abs(q.eps) > 1e-9 ? 'PC (choque)' : `${rotPC(q.piE)}${perto(p1.ye, p0.ye) ? '' : ', y_e' + LINHA}`, classeRotulo: 't-pc', lado: 'fim', dx: 6, dy: dyPC() });
  }
  if (vis.alvoC && pts[1]) P.curva(pc(pts[1].piE, p1.ye), { classe: 'c-pc', velha: vis.alvoD && !vis.C, rotulo: rotPC(pts[1].piE), classeRotulo: 't-pc', lado: 'fim', dx: 6, dy: dyPC() });
  if (vis.alvoD && pts[2]) P.curva(pc(pts[2].piE, p1.ye), { classe: 'c-pc', velha: vis.ajuste, rotulo: rotPC(pts[2].piE), classeRotulo: 't-pc', lado: 'fim', dx: 6, dy: dyPC() });
  P.guia(p0.ye, yrP[0], p0.ye, yrP[1]);
  P.marcaX(p0.ye, 'y_e');
  if (!perto(p1.ye, p0.ye) && vis.novas) {
    P.guia(p1.ye, yrP[0], p1.ye, yrP[1]);
    P.marcaX(p1.ye, "y_e'");
  }
  P.guia(xr[0], p0.piT, xr[1], p0.piT);
  P.marcaY(p0.piT, 'π^T');
  if (!perto(p1.piT, p0.piT) && vis.novas) {
    P.guia(xr[0], p1.piT, xr[1], p1.piT);
    P.marcaY(p1.piT, "π^T'");
  }
  // valores dos períodos 0 e 1, com os mesmos nomes das séries no tempo
  [vis.B, vis.alvoC].forEach((ver, k) => {
    if (ver && pts[k]) P.projecao(pts[k].y, pts[k].pi, { rotX: `y_${k}`, rotY: `π_${k}` });
  });
  P.ponto(c.A.y, c.A.pi, vis.final && perto(c.Z.y, c.A.y) && perto(c.Z.pi, c.A.pi) ? 'A = Z' : 'A', { pos: 'nw' });
  // alvos escolhidos pelo banco central (antes de a economia chegar lá)
  if (vis.alvoC && !vis.C && pts[1]) P.ponto(pts[1].y, pts[1].pi, 'C', { pos: 'ne' });
  if (vis.alvoD && !vis.ajuste && pts[2]) P.ponto(pts[2].y, pts[2].pi, 'D', { pos: 'ne' });
  mostrar.forEach((q, k) => P.ponto(q.y, q.pi, ROTULOS[k] ?? '', { destaque: k === nVis - 1 && !vis.final, pos: k === 0 ? 'ne' : 'se' }));
  if (nVis > 0) P.seta([[c.A.y, c.A.pi], ...mostrar.map((q) => [q.y, q.pi])]);
  if (vis.final && c.converge && !(perto(c.Z.y, c.A.y) && perto(c.Z.pi, c.A.pi))) P.ponto(c.Z.y, c.Z.pi, 'Z', { destaque: true, pos: 'sw' });
  P.descricao = `Plano (y, π): MR decrescente, curvas de Phillips crescentes. A: y = ${fmt(c.A.y)}, π = ${fmt(c.A.pi)}.${c.converge ? ` Z: y = ${fmt(c.Z.y)}, π = ${fmt(c.Z.pi)}.` : ' A economia não converge para o equilíbrio.'}`;
  return `<div class="pilha-diagramas">${I.svg()}${P.svg()}</div>`;
}

const SERIES_3EQ = {
  pi: { rotulo: 'π', titulo: 'Inflação', ref: (c) => c.p1.piT, minimo: 3 },
  y: { rotulo: 'y', titulo: 'Produto', ref: (c) => c.p1.ye, minimo: 3 },
  r: { rotulo: 'r', titulo: 'Juro real', ref: (c) => c.p0.rS, minimo: 3 },
  i: { rotulo: 'i', titulo: 'Juro nominal', ref: (c) => c.p0.rS + c.p0.piT, minimo: 3 },
};

/** Trajetória no tempo (função de resposta ao impulso, C&S 2024, Fig. 3.9b). O período -1 é o ponto A. */
export function figuraSerie3eq(c, chave, vis, horizonteFixo) {
  const meta = SERIES_3EQ[chave];
  const pts = horizonteFixo ? c.caminho.slice(0, Math.min(c.caminho.length, horizonteFixo + 1)) : pontos3eq(c);
  const T = pts.length - 1;
  const valorA = chave === 'i' ? c.A.r + c.p0.piT : c.A[chave];
  const dados = [[-1, valorA], ...pts.map((q) => [q.t, q[chave]])];
  const ref = meta.ref(c);
  const valores = dados.map((d) => d[1]).concat([ref, valorA]);
  const span = Math.max(...valores) - Math.min(...valores);
  const yr = faixa(valores, { minimo: Math.max(meta.minimo, span), folga: 0.2 });
  const P = new Plano({ largura: 420, altura: 220, margem: { t: 16, r: 36, b: 34, l: 58 }, x: [-1, T + 1], y: yr, rotuloX: 't', rotuloY: meta.rotulo, titulo: meta.titulo, descricao: '' });
  P.guia(-1, ref, T + 1, ref);
  P.texto(P.margem.l - 6, P.py(ref) + 4, fmt(ref), { classe: 'valor-eixo', ancora: 'end', bruto: true });
  P.guia(0, yr[0], 0, yr[1]);
  P.texto(P.px(0), P.altura - P.margem.b + 15, '0', { classe: 'valor-eixo', ancora: 'middle', bruto: true });
  const visiveis = dados.filter(([t]) => t <= vis.tMax);
  const degrau = [];
  visiveis.forEach(([t, v], k) => {
    if (k > 0) degrau.push([t, visiveis[k - 1][1]]);
    degrau.push([t, v]);
  });
  if (visiveis.length && visiveis[visiveis.length - 1][0] === T) degrau.push([T + 1, visiveis[visiveis.length - 1][1]]);
  P.curva(degrau, { classe: 'c-serie' });
  const fim = dados[dados.length - 1][1];
  P.descricao = `${meta.titulo}. Antes do choque ${fmt(valorA)}; no último período mostrado ${fmt(fim)}.`;
  return P.svg();
}

/** Mercado de trabalho da economia fechada: WS crescente e PS horizontal (C&S 2024, Fig. 2.14). */
export function figuraWSPSfechada(c, vis) {
  const t0 = c.trabalho.antes;
  const t1 = c.trabalho.depois;
  const xr = faixa([t0.N, t1.N], { minimo: 10, folga: 0.4 });
  const yr = faixa([t0.wPS, t1.wPS], { minimo: 0.08, folga: 0.5 });
  const P = new Plano({ largura: 520, altura: 320, x: xr, y: yr, rotuloX: 'N', rotuloY: 'w', titulo: 'Mercado de trabalho: WS e PS', descricao: '' });
  const ws = (p) => amostrar(xr[0] - 5, xr[1] + 5).map((N) => [N, wsFechada(N, p)]);
  const ps = (w) => [[xr[0] - 5, w], [xr[1] + 5, w]];
  const wsMudou = !perto(c.p0.zw, c.p1.zw) || !perto(c.p0.bWS, c.p1.bWS);
  const psMudou = !perto(t0.wPS, t1.wPS);
  P.curva(ws(c.p0), { classe: 'c-ws', velha: wsMudou && vis.novas, rotulo: 'WS', classeRotulo: 't-ws' });
  if (wsMudou && vis.novas) P.curva(ws(c.p1), { classe: 'c-ws', rotulo: `WS${LINHA}`, classeRotulo: 't-ws' });
  P.curva(ps(t0.wPS), { classe: 'c-ps', velha: psMudou && vis.novas, rotulo: 'PS', classeRotulo: 't-ps' });
  if (psMudou && vis.novas) P.curva(ps(t1.wPS), { classe: 'c-ps', rotulo: `PS${LINHA}`, classeRotulo: 't-ps', dy: -4 });
  P.projecao(t0.N, t0.wPS, { rotX: 'N_e', rotY: 'w_e' });
  P.ponto(t0.N, t0.wPS, 'A', { pos: 'nw' });
  if (vis.final && (wsMudou || psMudou)) {
    P.projecao(t1.N, t1.wPS, { rotX: "N_e'", rotY: psMudou ? "w_e'" : '' });
    P.ponto(t1.N, t1.wPS, 'Z', { destaque: true, pos: 'se' });
  }
  P.descricao = `Emprego no eixo horizontal e salário real no vertical. Equilíbrio inicial N = ${num(t0.N, 1)}, w = ${num(t0.wPS, 3)}; final N = ${num(t1.N, 1)}, w = ${num(t1.wPS, 3)}.`;
  return P.svg();
}

// ---------------------------------------------------------------------------------------
// IS-LM
// ---------------------------------------------------------------------------------------

const ORDEM_ISLM = ['partida', 'diagnostico', 'impacto', 'ajuste', 'equilibrio', 'politica'];

/** Estado de exibição de cada etapa do IS-LM. */
export function visibilidadeISLM(etapa) {
  const k = ORDEM_ISLM.indexOf(etapa);
  return { novas: k >= 1, deslocamento: k === 1, B: k >= 2, ajuste: k >= 3, final: k >= 4 };
}

/** Diagrama IS-LM no plano (Y, i) (C&S 2006, Figs. 2.5 e 2.6). */
export function figuraISLM(c, vis) {
  const { p0, p1, A, B, Z } = c;
  const xr = faixa([A.Y, Z.Y, B.Y], { minimo: 20, folga: 0.3 });
  const yr = faixa([A.i, Z.i, B.i, 0], { minimo: 4, folga: 0.25 });
  yr[0] = Math.min(yr[0], -0.6);
  const P = new Plano({ x: xr, y: yr, rotuloX: 'Y', rotuloY: 'i', titulo: 'Diagrama IS-LM', descricao: '' });
  const amostra = Array.from({ length: 41 }, (_, k) => yr[0] - 1 + ((yr[1] - yr[0] + 2) * k) / 40);
  const is = (p) => amostra.map((i) => [isY(i, p), i]);
  const lm = (p) => amostra.filter((i) => i >= 0).map((i) => [(p.M - p.md + p.li * i) / p.ly, i]);
  const lmComPiso = (p) => {
    // abaixo do juro zero a LM vira horizontal (armadilha da liquidez)
    const Y0 = (p.M - p.md) / p.ly;
    return [[xr[0] - 20, 0], [Y0, 0], ...lm(p).filter(([Y]) => Y >= Y0)];
  };
  const isMudou = !perto(isY(A.i, p0), isY(A.i, p1));
  P.curva(is(p0), { classe: 'c-is', velha: vis.novas && isMudou, rotulo: 'IS', classeRotulo: 't-is', lado: 'inicio', dx: 6, dy: 14 });
  if (vis.novas && isMudou) P.curva(is(p1), { classe: 'c-is', rotulo: `IS${LINHA}`, classeRotulo: 't-is', lado: 'inicio', dx: 6, dy: 14 });
  if (c.regime === 'moeda') {
    const lmMudou = !perto(p0.M - p0.md, p1.M - p1.md);
    P.curva(lmComPiso(p0), { classe: 'c-lm', velha: vis.novas && lmMudou, rotulo: 'LM', classeRotulo: 't-lm' });
    if (vis.novas && lmMudou) P.curva(lmComPiso(p1), { classe: 'c-lm', rotulo: `LM${LINHA}`, classeRotulo: 't-lm', dy: 14 });
  } else {
    const iMudou = !perto(p0.ibar, p1.ibar);
    P.curva([[xr[0], p0.ibar], [xr[1], p0.ibar]], { classe: 'c-lm', velha: vis.novas && iMudou, rotulo: 'LM (i fixado)', classeRotulo: 't-lm', lado: 'fim', dx: -90, dy: -6 });
    if (vis.novas && iMudou) P.curva([[xr[0], p1.ibar], [xr[1], p1.ibar]], { classe: 'c-lm', rotulo: `LM${LINHA}`, classeRotulo: 't-lm', lado: 'fim', dx: -40, dy: -6 });
  }
  P.guia(xr[0], 0, xr[1], 0);
  P.projecao(A.Y, A.i, { rotX: 'Y_0', rotY: 'i_0' });
  P.ponto(A.Y, A.i, vis.final && perto(Z.Y, A.Y) && perto(Z.i, A.i) ? 'A = Z' : 'A', { pos: 'nw' });
  const bDif = !(perto(B.Y, A.Y) && perto(B.i, A.i));
  if (vis.B && bDif) {
    P.seta([[A.Y, A.i], [B.Y, B.i]]);
    P.ponto(B.Y, B.i, 'B', { destaque: !vis.ajuste, pos: 'se' });
  }
  if (vis.ajuste && !(perto(Z.Y, A.Y) && perto(Z.i, A.i))) {
    P.seta([[bDif ? B.Y : A.Y, bDif ? B.i : A.i], [Z.Y, Z.i]]);
    if (vis.final) {
      P.projecao(Z.Y, Z.i, { rotX: 'Y_1', rotY: perto(Z.i, A.i) ? '' : 'i_1' });
      P.ponto(Z.Y, Z.i, 'Z', { destaque: true, pos: 'ne' });
    }
  }
  P.descricao = `Plano (Y, i): IS decrescente, ${c.regime === 'moeda' ? 'LM crescente' : 'LM horizontal no juro fixado pelo banco central'}. A: Y = ${num(A.Y, 1)}, i = ${num(A.i, 2)}. Z: Y = ${num(Z.Y, 1)}, i = ${num(Z.i, 2)}.`;
  return P.svg();
}

/** Mercado monetário: demanda por moeda (M/P, i) para cada renda e oferta vertical ou horizontal (C&S 2006, Figs. 2.3 e 2.4). */
export function figuraMercadoMonetario(c, vis) {
  const { p0, p1, A, Z, B } = c;
  const xr = faixa([A.M, Z.M, B.M], { minimo: 20, folga: 0.35 });
  const yr = faixa([A.i, Z.i, B.i, 0], { minimo: 4, folga: 0.25 });
  const P = new Plano({ largura: 520, altura: 320, x: xr, y: yr, rotuloX: 'M/P', rotuloY: 'i', titulo: 'Mercado monetário', descricao: '' });
  const demanda = (Y, p) => amostrar(yr[0] - 2, yr[1] + 2).map((i) => [p.ly * Y - p.li * Math.max(i, 0) + p.md, i]);
  P.curva(demanda(A.Y, p0), { classe: 'c-is', velha: vis.ajuste && !perto(Z.Y, A.Y), rotulo: 'L(Y_0)', classeRotulo: 't-is', lado: 'inicio', dx: 4, dy: 12 });
  if (vis.novas && !perto(p1.md, p0.md)) P.curva(demanda(A.Y, p1), { classe: 'c-is', velha: vis.ajuste, rotulo: `L${LINHA}(Y_0)`, classeRotulo: 't-is', lado: 'inicio', dx: 4, dy: 12 });
  if (vis.ajuste && !perto(Z.Y, A.Y)) P.curva(demanda(Z.Y, p1), { classe: 'c-is', rotulo: 'L(Y_1)', classeRotulo: 't-is', lado: 'inicio', dx: 4, dy: 12 });
  if (c.regime === 'moeda') {
    P.curva([[p0.M, yr[0]], [p0.M, yr[1]]], { classe: 'c-lm', velha: vis.novas && !perto(p1.M, p0.M), rotulo: 'M/P', classeRotulo: 't-lm' });
    if (vis.novas && !perto(p1.M, p0.M)) P.curva([[p1.M, yr[0]], [p1.M, yr[1]]], { classe: 'c-lm', rotulo: `M${LINHA}/P`, classeRotulo: 't-lm' });
  } else {
    P.curva([[xr[0], p0.ibar], [xr[1], p0.ibar]], { classe: 'c-lm', velha: vis.novas && !perto(p1.ibar, p0.ibar), rotulo: 'i fixado', classeRotulo: 't-lm', lado: 'fim', dx: -64, dy: -6 });
    if (vis.novas && !perto(p1.ibar, p0.ibar)) P.curva([[xr[0], p1.ibar], [xr[1], p1.ibar]], { classe: 'c-lm', rotulo: "i fixado'", classeRotulo: 't-lm', lado: 'fim', dx: -64, dy: -6 });
  }
  P.ponto(A.M, A.i, 'A', { pos: 'nw' });
  if (vis.B && !(perto(B.M, A.M) && perto(B.i, A.i))) P.ponto(B.M, B.i, 'B', { pos: 'se' });
  if (vis.final && !(perto(Z.M, A.M) && perto(Z.i, A.i))) P.ponto(Z.M, Z.i, 'Z', { destaque: true, pos: 'ne' });
  P.descricao = `Oferta e demanda de moeda. A: M/P = ${num(A.M, 1)}, i = ${num(A.i, 2)}. Z: M/P = ${num(Z.M, 1)}, i = ${num(Z.i, 2)}.`;
  return P.svg();
}

/** Cruz keynesiana: demanda planejada Z = C + I + G contra a reta de 45 graus (C&S 2006, Fig. 2.1). */
export function figuraCruz(c, vis) {
  const { p0, p1, A, Z } = c;
  const xr = faixa([A.Y, Z.Y], { minimo: 30, folga: 0.5 });
  const P = new Plano({ largura: 520, altura: 320, x: xr, y: xr, rotuloX: 'Y', rotuloY: 'Z', titulo: 'Cruz keynesiana', descricao: '' });
  P.curva([[xr[0], xr[0]], [xr[1], xr[1]]], { classe: 'c-guia45', rotulo: '45 graus', classeRotulo: 'nota' });
  const z = (p, i) => amostrar(xr[0], xr[1]).map((Y) => [Y, demandaPlanejada(Y, i, p)]);
  const mudou = !perto(demandaPlanejada(A.Y, A.i, p0), demandaPlanejada(A.Y, Z.i, p1));
  P.curva(z(p0, A.i), { classe: 'c-ad', velha: vis.novas && mudou, rotulo: 'Z(i_0)', classeRotulo: 't-ad' });
  if (vis.novas && mudou) P.curva(z(p1, Z.i), { classe: 'c-ad', rotulo: `Z${LINHA}(i_1)`, classeRotulo: 't-ad', dy: -6 });
  P.projecao(A.Y, A.Y, { rotX: 'Y_0' });
  P.ponto(A.Y, A.Y, 'A', { pos: 'nw' });
  if (vis.final && !perto(Z.Y, A.Y)) {
    P.projecao(Z.Y, Z.Y, { rotX: 'Y_1' });
    P.ponto(Z.Y, Z.Y, 'Z', { destaque: true, pos: 'nw' });
  }
  P.descricao = `Demanda planejada contra produto. O equilíbrio do mercado de bens fica onde Z cruza a reta de 45 graus: Y = ${num(A.Y, 1)} antes e ${num(Z.Y, 1)} depois.`;
  return P.svg();
}


/** Nomes dos valores de cada série, como nos diagramas: primeiro os de equilíbrio, depois os dos períodos 0 e 1 e, se diferentes, os de Z. O juro nominal inicial e o final são os de Fisher. */
function niveis3eq(c, chave) {
  const { p0, p1, A, Z } = c;
  const q = c.caminho;
  const periodos = [0, 1].filter((k) => q[k]).map((k) => ({ v: q[k][chave], rotulo: `${chave === 'pi' ? 'π' : chave}_${k}`, t: k }));
  const novo = (a, b) => (perto(a, b) ? '' : LINHA);
  const fim = c.converge ? horizonte3eq(c) : Infinity;
  const refs = {
    y: [{ v: p0.ye, rotulo: 'y_e' }, { v: p1.ye, rotulo: `y_e${LINHA}`, t: 0 }],
    pi: [{ v: p0.piT, rotulo: 'π^T' }, { v: p1.piT, rotulo: `π^T${LINHA}`, t: 0 }],
    r: [{ v: p0.rS, rotulo: 'r_S' }],
    i: [{ v: p0.rS + p0.piT, rotulo: 'r_S + π^T' }],
  }[chave];
  const valorA = chave === 'i' ? A.r + p0.piT : A[chave];
  const lista = [...refs, { v: valorA, rotulo: `${chave === 'pi' ? 'π' : chave}_A` }, ...periodos];
  if (c.converge) {
    const rZ = `r_S${novo(Z.r, p0.rS)}`;
    const final = { y: [Z.y, 'y_Z'], pi: [Z.pi, 'π_Z'], r: [Z.r, rZ], i: [Z.r + Z.pi, perto(Z.pi, p1.piT) ? `${rZ} + π^T${novo(p1.piT, p0.piT)}` : 'i_Z'] }[chave];
    lista.push({ v: final[0], rotulo: final[1], t: fim });
  }
  return lista;
}

/** Séries do modelo IS-PC-MR empilhadas no mesmo eixo de tempo; o período -1 é o ponto A. opcoes: { momento, marcos, destaque }. */
export function figuraSeries3eq(c, vis, opcoes = {}) {
  const pts = pontos3eq(c);
  const T = pts.length - 1;
  const paineis = ['y', 'pi', 'r', 'i'].map((chave) => {
    const meta = SERIES_3EQ[chave];
    const valorA = chave === 'i' ? c.A.r + c.p0.piT : c.A[chave];
    const dados = [[-1, valorA], ...pts.map((q) => [q.t, q[chave]])];
    return { chave, titulo: meta.titulo, rotulo: meta.rotulo, fmt, minimo: meta.minimo, dados, niveis: niveis3eq(c, chave), classe: chave === 'pi' ? 'c-serie-2' : 'c-serie' };
  });
  return seriesEmpilhadas({ titulo: 'Séries no tempo', paineis, t: [-1, T + 1], tVisivel: vis.tMax, ...opcoes });
}
