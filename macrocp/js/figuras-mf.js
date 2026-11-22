// Figuras do Mundell-Fleming: ISXM-LM com a reta y_BT, PDJ no plano (e, i) e trajetórias no tempo. As contas vêm de modelo.js.

import { Plano, faixa } from './diagramas.js';
import { isxmY, lmY, yBTmf, pdjI, btMF } from './modelo.js';
import { num, pct } from './texto.js';

const LINHA = "'";
const ORDEM = ['partida', 'diagnostico', 'impacto', 'cambio', 'ajuste', 'equilibrio', 'politica'];

/** Estado de exibição de cada etapa do passo a passo do Mundell-Fleming. */
export function visibilidadeMF(etapa) {
  const k = ORDEM.indexOf(etapa);
  return { novas: k >= 1, deslocamento: k === 1, impacto: k >= 2, cambio: k >= 3, ajuste: k >= 4, final: k >= 5, tMax: k <= 1 ? 0 : k === 2 ? 1 : k === 3 ? 2 : Infinity };
}

const perto = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
const mesmoPonto = (a, b) => a && b && perto(a.y, b.y, 1e-5) && perto(a.i, b.i, 1e-5) && perto(a.e, b.e, 1e-5);
const mesmaLM = (p, q) => perto(p.M - p.md, q.M - q.md, 1e-9);
const mesmaISXM = (p, q, e) => [0, 0.05, 0.1].every((i) => perto(isxmY(i, e, p), isxmY(i, e, q), 1e-9));

/** Pontos rotulados da trajetória: B e C (quando existem) e o ponto final Z. */
export function pontosMF(c) {
  const pts = c.caminho;
  const fim = pts[pts.length - 1];
  const B = pts.length > 2 ? pts[1] : null;
  const C = pts.length > 3 && !pts[2].final ? pts[2] : null;
  return { A: pts[0], B, C, Z: fim };
}

/** Último índice relevante da trajetória (quando já chegou perto de Z). */
export function horizonteMF(c) {
  const pts = c.caminho;
  if (c.esterilizacao) return pts.length - 1;
  const Z = pts[pts.length - 1];
  const A = pts[0];
  const escala = { y: Math.max(Math.abs(Z.y - A.y), 0.5), e: Math.max(Math.abs(Z.e - A.e), 0.01), i: Math.max(Math.abs(Z.i - A.i), 0.002) };
  let ultimo = 1;
  pts.forEach((q, k) => {
    if (q.final) return;
    if (Math.abs(q.y - Z.y) > 0.03 * escala.y || Math.abs(q.e - Z.e) > 0.03 * escala.e || Math.abs(q.i - Z.i) > 0.03 * escala.i) ultimo = k;
  });
  return Math.min(ultimo + 1, 40);
}

/** Trajetória reduzida para desenho: os primeiros pontos e o ponto final. */
function trilha(c, ate = Infinity) {
  const pts = c.caminho;
  const h = horizonteMF(c);
  const corte = pts.slice(0, Math.min(h, ate) + 1).filter((q) => !q.final);
  if (ate >= h) corte.push(pts[pts.length - 1]);
  return corte;
}

/** Diagrama ISXM-LM com a reta vertical y_BT (C&S 2006, Figs. 9.9 a 9.14). */
export function figuraISXMLM(c, vis, opcoes = {}) {
  const { A, B, C, Z } = pontosMF(c);
  const p0 = c.p0;
  const p1 = c.p1;
  const pZ = c.pZ;
  const mostrados = [A];
  if (vis.impacto && B) mostrados.push(B);
  if (vis.ajuste && C) mostrados.push(C);
  if (vis.final) mostrados.push(Z);
  const todos = [A, Z, ...(B ? [B] : [])];
  const ybts = [yBTmf(A.e, p0), yBTmf(Z.e, p1)];
  const xr = faixa([...todos.map((q) => q.y), ...ybts], { minimo: 14, folga: 0.2 });
  const iRef = [p0.istar + p0.rho, p1.istar + p1.rho];
  const yr = faixa([...todos.map((q) => q.i), ...iRef], { minimo: 0.04, folga: 0.3 });
  const P = new Plano({ x: xr, y: yr, rotuloX: 'y', rotuloY: 'i', titulo: 'Diagrama ISXM-LM', descricao: '' });
  const iFaixa = [yr[0] - 0.05, yr[1] + 0.05];
  // várias amostras, para que o rótulo caia num ponto dentro do quadro
  const amostras = Array.from({ length: 61 }, (_, k) => iFaixa[0] + ((iFaixa[1] - iFaixa[0]) * k) / 60);
  const isxm = (p, e, n) => amostras.map((i) => [isxmY(i, e, p, n), i]);
  const lm = (p) => amostras.map((i) => [lmY(i, p), i]);
  const descr = [];

  // reta i = i* + ρ (PDJ com expectativas validadas)
  const iMudou = !perto(iRef[0], iRef[1], 1e-9);
  P.curva([[xr[0], iRef[0]], [xr[1], iRef[0]]], { classe: 'c-pdj', velha: iMudou && vis.novas, rotulo: 'i* + ρ', classeRotulo: 't-pdj', lado: 'inicio', dx: 4, dy: -6 });
  if (iMudou && vis.novas) P.curva([[xr[0], iRef[1]], [xr[1], iRef[1]]], { classe: 'c-pdj', rotulo: `(i* + ρ)${LINHA}`, classeRotulo: 't-pdj', lado: 'inicio', dx: 4, dy: -6 });
  // no câmbio fixo com expectativa de mudança da paridade, o juro de equilíbrio sai da reta i* + ρ
  if (vis.final && c.regimeEfetivo === 'fixo' && !perto(Z.i, iRef[1], 1e-6)) P.curva([[xr[0], Z.i], [xr[1], Z.i]], { classe: 'c-pdj', rotulo: 'i_Z', classeRotulo: 't-pdj', lado: 'inicio', dx: 4, dy: -6 });

  // y_BT
  const btMudou = !perto(ybts[0], ybts[1], 1e-6);
  const btFinal = vis.final && btMudou;
  const btNova = vis.novas && !perto(yBTmf(A.e, p1), ybts[0], 1e-6);
  P.curva([[ybts[0], yr[0]], [ybts[0], yr[1]]], { classe: 'c-bt', velha: btFinal || btNova, rotulo: 'y_{BT}', classeRotulo: 't-bt', lado: 'fim', dx: -14, dy: -4 });
  if (btNova && !btFinal) P.curva([[yBTmf(A.e, p1), yr[0]], [yBTmf(A.e, p1), yr[1]]], { classe: 'c-bt', rotulo: `y_{BT}${LINHA}`, classeRotulo: 't-bt', lado: 'fim', dx: 4, dy: -4 });
  if (btFinal) P.curva([[ybts[1], yr[0]], [ybts[1], yr[1]]], { classe: 'c-bt', rotulo: 'y_{BT}(e_Z)', classeRotulo: 't-bt', lado: 'fim', dx: 4, dy: -4 });

  // LM: original, depois do choque e final (no fixo, a moeda muda com as reservas)
  const lm1Mudou = !mesmaLM(p0, p1);
  const lmZMudou = !mesmaLM(p1, pZ);
  const lmZIgualOriginal = mesmaLM(p0, pZ);
  P.curva(lm(p0), { classe: 'c-lm', velha: (vis.novas && lm1Mudou) || (vis.cambio && lmZMudou && !lmZIgualOriginal), rotulo: 'LM', classeRotulo: 't-lm' });
  if (vis.novas && lm1Mudou) P.curva(lm(p1), { classe: 'c-lm', velha: vis.cambio && lmZMudou, rotulo: `LM${LINHA}`, classeRotulo: 't-lm', dy: 14 });
  if (vis.cambio && lmZMudou && !lmZIgualOriginal) P.curva(lm(pZ), { classe: 'c-lm', rotulo: lm1Mudou ? `LM${LINHA}${LINHA}` : `LM${LINHA}`, classeRotulo: 't-lm', dy: 14 });

  // ISXM: original, deslocada pelo choque (no câmbio inicial) e final (no câmbio de Z)
  const is1Mudou = !mesmaISXM(p0, p1, A.e);
  const isZMudou = !perto(Z.e, A.e, 1e-6);
  const fixo = c.regimeEfetivo === 'fixo';
  const isFinalVisivel = fixo ? vis.novas : vis.final;
  P.curva(isxm(p0, A.e), { classe: 'c-is', velha: (vis.novas && is1Mudou) || (isFinalVisivel && isZMudou) || (vis.ajuste && isZMudou), rotulo: is1Mudou ? 'ISXM' : 'ISXM(e_0)', classeRotulo: 't-is', lado: 'fim', dx: 6, dy: 14 });
  if (vis.novas && is1Mudou && !(fixo && isZMudou)) P.curva(isxm(p1, A.e), { classe: 'c-is', velha: vis.ajuste && isZMudou, rotulo: `ISXM${LINHA}`, classeRotulo: 't-is', lado: 'fim', dx: 6, dy: 14 });
  if (vis.impacto && B && B.n !== undefined && fixo) P.curva(isxm(p1, B.e, B.n), { classe: 'c-is', velha: vis.final, rotulo: 'ISXM (curva J)', classeRotulo: 't-is', lado: 'fim', dx: 6, dy: 46 });
  if (vis.ajuste && C && !fixo && c.opcoes.expectativas === 'graduais' && opcoes.curvasIntermediarias !== false) P.curva(isxm(p1, B.e, C.n), { classe: 'c-is', velha: vis.final, rotulo: 'ISXM(e_1)', classeRotulo: 't-is', lado: 'fim', dx: 6, dy: 14 });
  if (isFinalVisivel && isZMudou) P.curva(isxm(p1, Z.e), { classe: 'c-is', rotulo: is1Mudou ? `ISXM${LINHA}(e_Z)` : 'ISXM(e_Z)', classeRotulo: 't-is', lado: 'fim', dx: 6, dy: 30 });

  // setas de deslocamento
  if (vis.deslocamento) {
    const iSeta = yr[0] + 0.2 * (yr[1] - yr[0]);
    if (is1Mudou) P.seta([[isxmY(iSeta, A.e, p0), iSeta], [isxmY(iSeta, A.e, p1), iSeta]], { deslocamento: true, recuo: 2 });
    const iSetaLM = yr[0] + 0.82 * (yr[1] - yr[0]);
    if (lm1Mudou) P.seta([[lmY(iSetaLM, p0), iSetaLM], [lmY(iSetaLM, p1), iSetaLM]], { deslocamento: true, recuo: 2 });
    if (iMudou) P.seta([[xr[0] + 0.85 * (xr[1] - xr[0]), iRef[0]], [xr[0] + 0.85 * (xr[1] - xr[0]), iRef[1]]], { deslocamento: true, recuo: 2 });
    if (btNova) P.seta([[ybts[0], yr[0] + 0.5 * (yr[1] - yr[0])], [yBTmf(A.e, p1), yr[0] + 0.5 * (yr[1] - yr[0])]], { deslocamento: true, recuo: 2 });
  }

  // pontos e trajetória
  P.projecao(A.y, A.i, { rotX: 'y_0', rotY: 'i_0' });
  const zIgualA = mesmoPonto({ ...Z, e: A.e }, A);
  P.ponto(A.y, A.i, vis.final && zIgualA ? 'A = Z' : 'A', { pos: 'nw' });
  descr.push(`A: y = ${num(A.y, 1)}, i = ${pct(A.i)}.`);
  const bVisivel = vis.impacto && B && !mesmoPonto({ ...B, e: A.e }, A);
  if (vis.impacto && B) {
    if (bVisivel) {
      P.seta([[A.y, A.i], [B.y, B.i]]);
      P.ponto(B.y, B.i, 'B', { destaque: !vis.ajuste, pos: B.i < A.i ? 'se' : 'ne' });
    }
    descr.push(`B: y = ${num(B.y, 1)}, i = ${pct(B.i)}.`);
  }
  if (vis.ajuste) {
    const t = trilha(c).map((q) => [q.y, q.i]);
    const ini = bVisivel ? t.slice(1) : t;
    if (ini.length > 1) P.seta(ini);
    if (C && !mesmoPonto({ ...C, e: 0 }, { ...B, e: 0 })) P.ponto(C.y, C.i, 'C', { pos: C.i < Z.i ? 'se' : 'ne' });
  }
  if (vis.final) {
    if (!zIgualA) {
      const longeX = Math.abs(P.px(Z.y) - P.px(A.y)) > 18;
      P.projecao(Z.y, Z.i, { rotX: longeX ? 'y_Z' : '', rotY: Math.abs(P.py(Z.i) - P.py(A.i)) > 13 ? 'i_Z' : '' });
      P.ponto(Z.y, Z.i, 'Z', { destaque: true, pos: Z.y >= A.y ? 'ne' : 'nw' });
    }
    descr.push(`Z: y = ${num(Z.y, 1)}, i = ${pct(Z.i)}; y_BT(e_Z) = ${num(ybts[1], 1)}.`);
  }
  P.descricao = `Plano (y, i): ISXM decrescente, LM crescente, reta horizontal i = i* + ρ e reta vertical y_BT. ${descr.join(' ')}`;
  return P.svg();
}

/** PDJ no plano (e, i): i = i* + ρ + (e^E - e)/e (C&S 2006, Figs. 9.5 e 9.11). */
export function figuraPDJ(c, vis) {
  const { A, B, C, Z } = pontosMF(c);
  const p0 = c.p0;
  const p1 = c.p1;
  const fixo = c.regimeEfetivo === 'fixo' && !c.colapso;
  const pts = trilha(c);
  const es = [A.e, Z.e, ...pts.map((q) => q.e)];
  const is = [A.i, Z.i, ...pts.map((q) => q.i), p0.istar + p0.rho, p1.istar + p1.rho];
  const xr = faixa(es, { minimo: 0.16, folga: 0.25 });
  const yr = faixa(is, { minimo: 0.04, folga: 0.3 });
  const P = new Plano({ largura: 520, altura: 380, x: xr, y: yr, rotuloX: 'e', rotuloY: 'i', titulo: 'Paridade descoberta de juros', descricao: '' });
  const curva = (p, eE) => {
    const out = [];
    for (let k = 0; k <= 60; k++) {
      const e = xr[0] - 0.05 + ((xr[1] - xr[0] + 0.1) * k) / 60;
      out.push([e, pdjI(e, p, eE)]);
    }
    return out;
  };
  const eE0 = p0.eE;
  const flex = c.regimeEfetivo === 'flexivel';
  const eE1 = flex && !c.expectativaExogena ? (c.opcoes.expectativas === 'racionais' ? Z.e : A.e) : p1.eE;
  const eEZ = c.pZ.eE;
  const mudouImpacto = !perto(pdjI(A.e, p1, eE1), pdjI(A.e, p0, eE0), 1e-9);
  const mudouFinal = !perto(pdjI(A.e, c.pZ, eEZ), pdjI(A.e, p1, eE1), 1e-9);
  P.curva(curva(p0, eE0), { classe: 'c-pdj', velha: (vis.novas && mudouImpacto) || (vis.final && mudouFinal), rotulo: 'PDJ(e^E = e_0)', classeRotulo: 't-pdj', lado: 'inicio', dx: 4, dy: -8 });
  const rotImpacto = flex && c.opcoes.expectativas === 'racionais' && !c.expectativaExogena ? 'PDJ(e^E = e_Z)' : `PDJ${LINHA}`;
  if (vis.novas && mudouImpacto) P.curva(curva(p1, eE1), { classe: 'c-pdj', velha: vis.final && mudouFinal, rotulo: rotImpacto, classeRotulo: 't-pdj', lado: 'fim', ancora: 'end', dx: -6, dy: -4 });
  if (vis.final && mudouFinal) P.curva(curva(c.pZ, eEZ), { classe: 'c-pdj', rotulo: 'PDJ(e^E = e_Z)', classeRotulo: 't-pdj', lado: 'fim', dx: 6, dy: -4 });
  if (fixo) {
    P.curva([[A.e, yr[0]], [A.e, yr[1]]], { classe: 'c-fixo', velha: !perto(Z.e, A.e) && vis.novas, rotulo: 'paridade', classeRotulo: 't-fixo', lado: 'inicio', dx: 4, dy: -24 });
    if (!perto(Z.e, A.e) && vis.novas) P.curva([[Z.e, yr[0]], [Z.e, yr[1]]], { classe: 'c-fixo', rotulo: 'nova paridade', classeRotulo: 't-fixo', lado: 'inicio', dx: 4, dy: -40 });
  }
  P.projecao(A.e, A.i, { rotX: 'e_0', rotY: 'i_0' });
  P.ponto(A.e, A.i, vis.final && mesmoPonto(Z, A) ? 'A = Z' : 'A', { pos: 'ne' });
  const bVisivel = vis.impacto && B && !mesmoPonto(B, A);
  if (bVisivel) {
    P.seta([[A.e, A.i], [B.e, B.i]]);
    P.ponto(B.e, B.i, 'B', { destaque: !vis.ajuste, pos: B.e < A.e ? 'sw' : 'se' });
  }
  if (vis.ajuste) {
    const t = pts.map((q) => [q.e, q.i]);
    const ini = bVisivel ? t.slice(1) : t;
    if (ini.length > 1) P.seta(ini);
    if (C && !mesmoPonto(C, B)) P.ponto(C.e, C.i, 'C', { pos: 'se' });
  }
  if (vis.final && !mesmoPonto(Z, A)) {
    P.projecao(Z.e, Z.i, { rotX: Math.abs(P.px(Z.e) - P.px(A.e)) > 18 ? 'e_Z' : '', rotY: Math.abs(P.py(Z.i) - P.py(A.i)) > 13 ? 'i_Z' : '' });
    P.ponto(Z.e, Z.i, 'Z', { destaque: true, pos: 'ne' });
  }
  P.descricao = `Plano (e, i): a PDJ é decrescente; acima dela entra capital e a moeda tende a se apreciar, abaixo dela sai capital e a moeda tende a se depreciar. A: e = ${num(A.e, 3)}, i = ${pct(A.i)}. Z: e = ${num(Z.e, 3)}, i = ${pct(Z.i)}.`;
  return P.svg();
}

const SERIES_MF = {
  y: { rotulo: 'y', titulo: 'Produto', casas: 1, minimo: 4 },
  i: { rotulo: 'i', titulo: 'Juro nominal', pct: true, minimo: 0.01 },
  e: { rotulo: 'e', titulo: 'Câmbio nominal', casas: 3, minimo: 0.05 },
  R: { rotulo: 'R', titulo: 'Reservas do banco central', casas: 1, minimo: 4 },
  bt: { rotulo: 'BT', titulo: 'Saldo comercial', casas: 2, minimo: 1 },
};

/** Valor de uma série num ponto da trajetória. */
export function valorSerie(c, q, chave) {
  if (chave === 'bt') return btMF(q.y, q.e, q.k === 0 ? c.p0 : c.p1, q.n);
  if (chave === 'R') return q.R;
  return q[chave];
}

/** Trajetória de uma variável no tempo. */
export function figuraSerieMF(c, chave, vis) {
  const meta = SERIES_MF[chave];
  const pts = trilha(c);
  const T = pts.length - 1;
  const dados = pts.map((q, t) => [t, valorSerie(c, q, chave)]);
  const ref = dados[0][1];
  const valores = dados.map((d) => d[1]);
  const span = Math.max(...valores) - Math.min(...valores);
  const yr = faixa(valores.concat([ref]), { minimo: Math.max(meta.minimo, span), folga: 0.2 });
  const P = new Plano({ largura: 420, altura: 220, margem: { t: 16, r: 36, b: 34, l: 58 }, x: [0, T + 1], y: yr, rotuloX: 't', rotuloY: meta.rotulo, titulo: meta.titulo, descricao: '' });
  P.guia(0, ref, T + 1, ref);
  P.texto(P.margem.l - 6, P.py(ref) + 4, meta.pct ? pct(ref) : num(ref, meta.casas), { classe: 'valor-eixo', ancora: 'end', bruto: true });
  const visiveis = dados.filter(([t]) => t <= vis.tMax);
  const degrau = [];
  visiveis.forEach(([t, v], k) => {
    if (k > 0) degrau.push([t, visiveis[k - 1][1]]);
    degrau.push([t, v]);
  });
  if (visiveis.length && visiveis[visiveis.length - 1][0] === T) degrau.push([T + 1, visiveis[visiveis.length - 1][1]]);
  P.curva(degrau, { classe: 'c-serie' });
  const fim = dados[dados.length - 1][1];
  P.descricao = `${meta.titulo}. Valor inicial ${meta.pct ? pct(ref) : num(ref, meta.casas)}; valor final ${meta.pct ? pct(fim) : num(fim, meta.casas)}.`;
  return P.svg();
}
