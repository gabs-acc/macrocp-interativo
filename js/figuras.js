// Figuras da economia aberta: AD-BT-ERU, WS-PS e trajetórias no tempo. Os valores vêm de modelo.js; aqui só se escolhe o que mostrar em cada etapa.

import { Plano, faixa } from './diagramas.js';
import { amostrarCurva, adY, btY, eruY, wPS, wWS, saldo } from './modelo.js';
import { num, pct } from './texto.js';
import { seriesEmpilhadas } from './figuras-series.js';

const LINHA = "'";

function mudou(f, p0, p1) {
  return [0.85, 1, 1.15].some((th) => Math.abs(f(th, p0) - f(th, p1)) > 1e-9);
}

/** Quais curvas o choque desloca (comparando as curvas antes e depois). */
export function curvasDeslocadas(c) {
  return {
    AD: mudou(adY, c.p0, c.p1),
    BT: mudou(btY, c.p0, c.p1),
    ERU: mudou(eruY, c.p0, c.p1),
    WS: [90, 100, 110].some((E) => Math.abs(wWS(E, c.p0) - wWS(E, c.p1)) > 1e-12),
    PS: [0.9, 1, 1.1].some((th) => Math.abs(wPS(th, c.p0) - wPS(th, c.p1)) > 1e-12),
  };
}

/** Estado de exibição de cada etapa do passo a passo. */
export function visibilidade(etapa) {
  const ordem = ['partida', 'diagnostico', 'curto', 'pressao', 'ajuste', 'medio', 'longo', 'politica'];
  const k = ordem.indexOf(etapa);
  return {
    novas: k >= 1,
    deslocamento: k === 1,
    curto: k >= 2,
    nota: k === 3,
    ajuste: k >= 4,
    medio: k >= 5,
    longo: k >= 6,
    tMax: k <= 0 ? 0 : k <= 3 ? 1 : Infinity,
  };
}

function iguais(a, b, tol = 1e-6) {
  return a && b && Math.abs(a.y - b.y) < tol * 100 && Math.abs(a.theta - b.theta) < tol;
}

/** Último período relevante da simulação (convergência + folga). */
export function horizonte(c) {
  const alvo = c.caminho[c.caminho.length - 1];
  let ultimo = 2;
  c.caminho.forEach((pt, k) => {
    if (Math.abs(pt.theta - alvo.theta) > 2e-4 || Math.abs(pt.pi - alvo.pi) > 2e-4) ultimo = k;
  });
  return Math.min(c.caminho.length - 1, Math.max(8, ultimo + 3));
}

/** Índices que dão nome aos valores nos eixos: 0 em A, a letra do ponto no curto prazo (A' quando a letra é A e algum valor muda) e 1 no médio prazo. Na volta de um choque temporário, rot.sufixos mantém os nomes da ida. */
function sufixos(rot) {
  const curto = rot.curto ?? 'C';
  return rot.sufixos ?? { ini: '0', curto: curto === 'A' ? "A'" : curto, medio: '1' };
}

/** Valores com nome nos pontos de partida, de curto e de médio prazo, comuns aos diagramas e às séries. Vêm em ordem de prioridade: quando dois coincidem, vale o primeiro nome. */
export function niveisADBTERU(c, rot = {}) {
  const s = sufixos(rot);
  const ponto = (quem, t, q, p) => ({ quem, s: s[quem], t, y: q.y, theta: q.theta, E: q.y / p.lambda, w: wPS(q.theta, p), bt: saldo(q.y, q.theta, p) });
  const ini = ponto('ini', 0, c.A, c.p0);
  const curto = c.curto ? ponto('curto', 1, c.curto, c.p1) : null;
  const medio = ponto('medio', tempoMedio(c), c.B, c.p1);
  // na volta, o médio prazo é o A original, que já é conhecido desde o começo
  const lista = rot.sufixos ? [{ ...medio, t: 0 }, ini, curto] : [ini, curto, medio];
  return lista.filter(Boolean);
}

/** Pontos de niveisADBTERU já mostrados no diagrama. */
function niveisVisiveis(c, vis, rot) {
  const ver = { ini: true, curto: vis.curto, medio: vis.medio || !!rot.sufixos };
  return niveisADBTERU(c, rot).filter((n) => ver[n.quem]);
}

/**
 * Diagrama AD-BT-ERU. rot: rótulos dos pontos { curto, medio, longo }.
 */
export function figuraADBTERU(c, vis, rot = {}) {
  const desl = curvasDeslocadas(c);
  const pts = [c.A, c.Z0];
  if (vis.curto && c.curto) pts.push(c.curto);
  if (vis.medio || vis.novas) pts.push(c.B);
  if (vis.longo && c.Z) pts.push(c.Z);
  pts.push(c.B, c.curto ?? c.A);
  const xr = faixa(pts.map((p) => p.y), { minimo: 16, folga: 0.22 });
  const yr = faixa(pts.map((p) => p.theta), { minimo: 0.24, folga: 0.22 });
  const descr = [];
  const P = new Plano({
    x: xr,
    y: yr,
    rotuloX: 'y',
    rotuloY: 'θ',
    titulo: 'Diagrama AD-BT-ERU',
    descricao: '',
  });
  const amostra = (curva, p) => amostrarCurva(curva, p, [yr[0] - 0.4, yr[1] + 0.4], 120).map((q) => [q.y, q.theta]);
  // a BT é rotulada na ponta esquerda, para não colidir com os rótulos da AD no alto
  const desenhar = (curva, classe, classeTxt) => {
    const moveu = desl[curva] && vis.novas;
    const lado = curva === 'BT' ? 'inicio' : 'fim';
    const dy = curva === 'BT' ? -8 : 0;
    P.curva(amostra(curva, c.p0), { classe, velha: moveu, rotulo: curva, classeRotulo: classeTxt, lado, dy });
    if (moveu) P.curva(amostra(curva, c.p1), { classe, rotulo: curva + LINHA, classeRotulo: classeTxt, lado, dy });
  };
  desenhar('ERU', 'c-eru', 't-eru');
  desenhar('BT', 'c-bt', 't-bt');
  desenhar('AD', 'c-ad', 't-ad');

  // setas de deslocamento das curvas, na altura de θ_A
  if (vis.deslocamento) {
    for (const [curva, f] of [
      ['AD', adY],
      ['BT', btY],
      ['ERU', eruY],
    ]) {
      if (!desl[curva]) continue;
      // cada seta numa altura diferente, onde a curva aparece no gráfico
      const altura = { AD: 0.78, BT: 0.3, ERU: 0.62 }[curva];
      const th = yr[0] + altura * (yr[1] - yr[0]);
      const y0 = f(th, c.p0);
      const y1 = f(th, c.p1);
      if (Math.abs(y1 - y0) > 0.15) P.seta([[y0, th], [y1, th]], { deslocamento: true, recuo: 2 });
    }
  }

  // linhas até os eixos, com os mesmos nomes das séries no tempo
  for (const n of niveisVisiveis(c, vis, rot)) P.projecao(n.y, n.theta, { rotX: `y_{${n.s}}`, rotY: `θ_{${n.s}}` });

  // ponto A
  const zIgualA = c.Z && iguais(c.Z, c.A);
  const nomeA = rot.inicio ?? 'A';
  P.ponto(c.A.y, c.A.theta, vis.longo && zIgualA ? `${nomeA} = Z` : nomeA, { pos: 'se' });
  descr.push(`Ponto ${nomeA}: y = ${num(c.A.y, 1)}, θ = ${num(c.A.theta, 3)}.`);

  const temCurto = c.curto && !iguais(c.curto, c.A);
  if (vis.curto && temCurto) {
    P.seta([[c.A.y, c.A.theta], [c.curto.y, c.curto.theta]]);
    P.ponto(c.curto.y, c.curto.theta, rot.curto ?? 'C', { destaque: !vis.ajuste, pos: 'ne' });
    descr.push(`Curto prazo ${rot.curto ?? ''}: y = ${num(c.curto.y, 1)}, θ = ${num(c.curto.theta, 3)}.`);
    if (vis.nota) {
      const txt = c.posicaoCurto === 'acima' ? 'π > π*' : c.posicaoCurto === 'abaixo' ? 'π < π*' : 'π = π*';
      P.texto(P.px(c.curto.y) + 8, P.py(c.curto.theta) + 22, txt, { classe: 'nota forte', bruto: true });
    }
  } else if (vis.nota) {
    const txt = c.posicaoCurto === 'acima' ? 'π > π*' : c.posicaoCurto === 'abaixo' ? 'π < π*' : 'π = π*';
    P.texto(P.px(c.A.y) + 8, P.py(c.A.theta) - 14, txt, { classe: 'nota forte', bruto: true });
  }

  if (vis.ajuste) {
    const caminho = c.caminho.slice(1, horizonte(c) + 1).map((q) => [q.y, q.theta]);
    if (!temCurto) caminho.unshift([c.A.y, c.A.theta]);
    P.seta(caminho);
  }
  if (vis.medio && !iguais(c.B, c.A)) {
    P.ponto(c.B.y, c.B.theta, rot.medio ?? 'B', { destaque: !vis.longo, pos: 'sw' });
    descr.push(`Médio prazo ${rot.medio ?? 'B'}: y = ${num(c.B.y, 1)}, θ = ${num(c.B.theta, 3)}.`);
  } else if (vis.medio) {
    descr.push('O médio prazo coincide com A.');
  }
  if (vis.longo && c.Z && !iguais(c.Z, c.B)) {
    // a AD de longo prazo passa por Z; se Z = A, ela coincide com a AD original (tracejada)
    if (c.adLongo && !zIgualA) P.curva(amostra('AD', c.adLongo), { classe: 'c-ad', longo: true, rotulo: "AD''", classeRotulo: 't-ad', dy: 14 });
    P.seta([[c.B.y, c.B.theta], [c.Z.y, c.Z.theta]], { deslocamento: true });
    if (!zIgualA) P.ponto(c.Z.y, c.Z.theta, rot.longo ?? 'Z', { destaque: true, pos: 'nw' });
    descr.push(zIgualA ? 'No longo prazo a AD volta e a economia retorna a A = Z.' : `Longo prazo ${rot.longo ?? 'Z'}: y = ${num(c.Z.y, 1)}, θ = ${num(c.Z.theta, 3)}.`);
  }
  P.descricao = `No plano (y, θ): AD crescente, BT crescente e mais plana que a AD, ERU decrescente. ${descr.join(' ')}`;
  return P.svg();
}

/** Mercado de trabalho na economia aberta: WS e PS(θ). */
export function figuraWSPS(c, vis, rot = {}) {
  const desl = curvasDeslocadas(c);
  const EA = c.A.y / c.p0.lambda;
  const wA = wPS(c.A.theta, c.p0);
  const marcas = [{ E: EA, w: wA }];
  const temCurto = c.curto && (Math.abs(c.curto.y - c.A.y) > 1e-6 || Math.abs(wPS(c.curto.theta, c.p1) - wA) > 1e-9);
  const Ec = c.curto ? c.curto.y / c.p1.lambda : EA;
  const wc = c.curto ? wPS(c.curto.theta, c.p1) : wA;
  const EB = c.B.y / c.p1.lambda;
  const wB = wPS(c.B.theta, c.p1);
  if (vis.curto) marcas.push({ E: Ec, w: wc });
  marcas.push({ E: EB, w: wB });
  const xr = faixa(marcas.map((m) => m.E), { minimo: 16, folga: 0.25 });
  const yr = faixa(marcas.map((m) => m.w), { minimo: 0.06, folga: 0.35 });
  const P = new Plano({
    largura: 520,
    altura: 340,
    x: xr,
    y: yr,
    rotuloX: 'E',
    rotuloY: 'W/P_c',
    titulo: 'Mercado de trabalho: WS e PS',
    descricao: '',
  });
  const ws = (p) => [xr[0] - 2, xr[1] + 2].map((E) => [E, wWS(E, p)]);
  const ps = (th, p) => [
    [xr[0] - 2, wPS(th, p)],
    [xr[1] + 2, wPS(th, p)],
  ];
  P.curva(ws(c.p0), { classe: 'c-ws', velha: desl.WS && vis.novas, rotulo: 'WS', classeRotulo: 't-ws' });
  if (desl.WS && vis.novas) P.curva(ws(c.p1), { classe: 'c-ws', rotulo: 'WS' + LINHA, classeRotulo: 't-ws' });
  const velhaPS = vis.novas && (desl.PS || (vis.curto && temCurto) || vis.medio);
  P.curva(ps(c.A.theta, c.p0), { classe: 'c-ps', velha: velhaPS, rotulo: `PS(θ_{${sufixos(rot).ini}})`, classeRotulo: 't-ps' });
  if (vis.novas && desl.PS) P.curva(ps(c.A.theta, c.p1), { classe: 'c-ps', velha: vis.curto && temCurto, rotulo: `PS${LINHA}(θ_{${sufixos(rot).ini}})`, classeRotulo: 't-ps', dy: -2 });
  for (const n of niveisVisiveis(c, vis, rot)) P.projecao(n.E, n.w, { rotX: `E_{${n.s}}`, rotY: `w_{${n.s}}` });
  P.ponto(EA, wA, rot.inicio ?? 'A', { pos: 'se' });
  if (vis.curto && temCurto) {
    if (Math.abs(c.curto.theta - c.A.theta) > 1e-9) P.curva(ps(c.curto.theta, c.p1), { classe: 'c-ps', velha: vis.medio, rotulo: `PS(θ_{${sufixos(rot).curto}})`, classeRotulo: 't-ps' });
    P.seta([[EA, wA], [Ec, wc]]);
    P.ponto(Ec, wc, sufixos(rot).curto === "A'" ? "A'" : rot.curto ?? 'C', { destaque: !vis.ajuste, pos: 'ne' });
  }
  if (vis.medio) {
    P.curva(ps(c.B.theta, c.p1), { classe: 'c-ps', rotulo: `PS(θ_{${sufixos(rot).medio}})`, classeRotulo: 't-ps' });
    if (vis.curto && temCurto) P.seta([[Ec, wc], [EB, wB]]);
    else P.seta([[EA, wA], [EB, wB]]);
    P.ponto(EB, wB, rot.medio ?? 'B', { destaque: true, pos: 'nw' });
  }
  P.descricao = `Emprego E no eixo horizontal e salário real de consumo no vertical. A: E = ${num(EA, 1)}, w = ${num(wA, 3)}. B: E = ${num(EB, 1)}, w = ${num(wB, 3)}.`;
  return P.svg();
}

/** AD-BT-ERU do laboratório: todas as curvas, a trajetória até o período t e o ponto atual. */
export function figuraLabADBTERU(c, t) {
  const pts = [c.A, c.B, c.Z0, c.curto ?? c.A];
  if (c.Z) pts.push(c.Z);
  const atual = c.caminho[Math.min(t, c.caminho.length - 1)];
  pts.push(atual);
  const xr = faixa(pts.map((p) => p.y), { minimo: 16, folga: 0.22 });
  const yr = faixa(pts.map((p) => p.theta), { minimo: 0.24, folga: 0.22 });
  const desl = curvasDeslocadas(c);
  const P = new Plano({ x: xr, y: yr, rotuloX: 'y', rotuloY: 'θ', titulo: 'Laboratório: diagrama AD-BT-ERU', descricao: '' });
  const amostra = (curva, p) => amostrarCurva(curva, p, [yr[0] - 0.4, yr[1] + 0.4], 120).map((q) => [q.y, q.theta]);
  for (const [curva, classe, txt] of [
    ['ERU', 'c-eru', 't-eru'],
    ['BT', 'c-bt', 't-bt'],
    ['AD', 'c-ad', 't-ad'],
  ]) {
    const lado = curva === 'BT' ? 'inicio' : 'fim';
    const dy = curva === 'BT' ? -8 : 0;
    P.curva(amostra(curva, c.p0), { classe, velha: desl[curva], rotulo: curva, classeRotulo: txt, lado, dy });
    if (desl[curva]) P.curva(amostra(curva, c.p1), { classe, rotulo: curva + LINHA, classeRotulo: txt, lado, dy });
  }
  if (c.adLongo && c.Z && !iguais(c.Z, c.B)) P.curva(amostra('AD', c.adLongo), { classe: 'c-ad', longo: true, rotulo: "AD''", classeRotulo: 't-ad', dy: 14 });
  P.ponto(c.A.y, c.A.theta, 'A', { pos: 'se' });
  if (!iguais(c.B, c.A)) P.ponto(c.B.y, c.B.theta, 'B', { pos: 'sw' });
  if (c.Z && !iguais(c.Z, c.A) && !iguais(c.Z, c.B)) P.ponto(c.Z.y, c.Z.theta, 'Z', { pos: 'nw' });
  const trilha = c.caminho.slice(0, Math.min(t, c.caminho.length - 1) + 1).map((q) => [q.y, q.theta]);
  if (trilha.length > 1) P.seta(trilha);
  P.ponto(atual.y, atual.theta, `t = ${atual.t}`, { destaque: true, pos: 'ne' });
  P.descricao = `Período ${atual.t}: y = ${num(atual.y, 1)}, θ = ${num(atual.theta, 3)}. Médio prazo B: y = ${num(c.B.y, 1)}, θ = ${num(c.B.theta, 3)}.`;
  return P.svg();
}

/** WS-PS do laboratório: ponto do período t sobre a PS vigente. */
export function figuraLabWSPS(c, t) {
  const atual = c.caminho[Math.min(t, c.caminho.length - 1)];
  const pp = atual.t === 0 ? c.p0 : c.p1;
  const EA = c.A.y / c.p0.lambda;
  const wA = wPS(c.A.theta, c.p0);
  const Et = atual.y / pp.lambda;
  const wt = atual.w;
  const EB = c.B.y / c.p1.lambda;
  const wB = wPS(c.B.theta, c.p1);
  const xr = faixa([EA, Et, EB], { minimo: 16, folga: 0.25 });
  const yr = faixa([wA, wt, wB], { minimo: 0.06, folga: 0.35 });
  const desl = curvasDeslocadas(c);
  const P = new Plano({ largura: 520, altura: 340, x: xr, y: yr, rotuloX: 'E', rotuloY: 'W/P_c', titulo: 'Laboratório: WS e PS', descricao: '' });
  const ws = (p) => [xr[0] - 2, xr[1] + 2].map((E) => [E, wWS(E, p)]);
  P.curva(ws(c.p0), { classe: 'c-ws', velha: desl.WS, rotulo: 'WS', classeRotulo: 't-ws' });
  if (desl.WS) P.curva(ws(c.p1), { classe: 'c-ws', rotulo: 'WS' + LINHA, classeRotulo: 't-ws' });
  P.curva([[xr[0] - 2, wt], [xr[1] + 2, wt]], { classe: 'c-ps', rotulo: `PS(θ_${atual.t})`, classeRotulo: 't-ps' });
  P.ponto(EA, wA, 'A', { pos: 'se' });
  if (Math.abs(EB - EA) > 1e-6 || Math.abs(wB - wA) > 1e-9) P.ponto(EB, wB, 'B', { pos: 'nw' });
  P.ponto(Et, wt, `t = ${atual.t}`, { destaque: true, pos: 'ne' });
  P.descricao = `Período ${atual.t}: emprego ${num(Et, 1)}, salário real ${num(wt, 3)}.`;
  return P.svg();
}

const SERIES = {
  w: { rotulo: 'W/P_c', titulo: 'Salário real de consumo', casas: 3 },
  pi: { rotulo: 'π', titulo: 'Inflação doméstica (tracejado: referência)', pct: true },
  y: { rotulo: 'y', titulo: 'Produto', casas: 1 },
  theta: { rotulo: 'θ', titulo: 'Câmbio real', casas: 3 },
  bt: { rotulo: 'BT', titulo: 'Saldo comercial', casas: 2 },
};

/** Trajetória de uma variável no tempo (como as Figs. 11.2, 11.3, 11.6 e 11.8 de 2006). */
export function figuraSerie(c, chave, vis) {
  const meta = SERIES[chave];
  const T = horizonte(c);
  const tMax = Math.min(T, vis.tMax);
  const dados = c.caminho.slice(0, T + 1).map((q) => [q.t, q[chave]]);
  const ref = chave === 'pi' ? (c.regime === 'flexivel' ? c.p1.piT : c.p1.piStar) : dados[0][1];
  const valores = dados.map((d) => d[1]).concat([ref]);
  const span = Math.max(...valores) - Math.min(...valores);
  const minimo = chave === 'pi' ? 0.01 : chave === 'w' ? 0.02 : chave === 'theta' ? 0.05 : chave === 'y' ? 4 : 1;
  const yr = faixa(valores, { minimo: Math.max(minimo, span), folga: 0.2 });
  const P = new Plano({
    largura: 420,
    altura: 220,
    margem: { t: 16, r: 36, b: 34, l: 58 },
    x: [0, T],
    y: yr,
    rotuloX: 't',
    rotuloY: meta.rotulo,
    titulo: meta.titulo,
    descricao: '',
  });
  P.guia(0, ref, T, ref);
  P.texto(P.margem.l - 6, P.py(ref) + 4, meta.pct ? pct(ref) : num(ref, meta.casas), { classe: 'valor-eixo', ancora: 'end', bruto: true });
  P.guia(1, yr[0], 1, yr[1]);
  P.texto(P.px(1), P.altura - P.margem.b + 15, 't_0', { classe: 'valor-eixo', ancora: 'middle', bruto: true });
  const visiveis = dados.filter(([t]) => t <= tMax);
  // degrau no impacto: a variável salta em t_0
  const degrau = [];
  visiveis.forEach(([t, v], k) => {
    if (k > 0) degrau.push([t, visiveis[k - 1][1]]);
    degrau.push([t, v]);
  });
  P.curva(degrau, { classe: chave === 'pi' ? 'c-serie-2' : 'c-serie' });
  if (vis.cursor !== undefined) {
    const t = Math.min(vis.cursor, T);
    const v = dados[t][1];
    P.guia(t, yr[0], t, yr[1]);
    P.ponto(t, v, '', { destaque: true });
  }
  const fim = dados[dados.length - 1][1];
  P.descricao = `${meta.titulo}. Valor inicial ${meta.pct ? pct(dados[0][1]) : num(dados[0][1], meta.casas)}; valor final ${meta.pct ? pct(fim) : num(fim, meta.casas)}.`;
  return P.svg();
}

/** Instante em que a trajetória chega perto do médio prazo B (5% da distância entre o ponto de curto prazo e B). */
export function tempoMedio(c) {
  const T = horizonte(c);
  const ini = c.caminho[1] ?? c.caminho[0];
  const dTh = Math.abs(ini.theta - c.B.theta);
  const dY = Math.abs(ini.y - c.B.y);
  for (let k = 1; k <= T; k++) {
    const q = c.caminho[k];
    if (Math.abs(q.theta - c.B.theta) <= 0.05 * dTh + 1e-9 && Math.abs(q.y - c.B.y) <= 0.05 * dY + 1e-9) return q.t;
  }
  return c.caminho[T].t;
}

/** Séries do AD-BT-ERU empilhadas no mesmo eixo de tempo. rot: rótulos dos pontos, os mesmos do diagrama; opcoes: { momento, marcos, destaque }. */
export function figuraSeriesADBTERU(c, vis, rot = {}, opcoes = {}) {
  const T = horizonte(c);
  const pts = c.caminho.slice(0, T + 1);
  const pontos = niveisADBTERU(c, rot);
  // inflação de referência: π* no câmbio fixo e a meta no flexível; a linha marca o valor que difere do original (na volta, o original é p1)
  const flex = c.regime === 'flexivel';
  const nomePi = flex ? 'π^T' : 'π^*';
  const refs = [c.p0, c.p1].map((p) => (flex ? p.piT : p.piStar));
  if (rot.sufixos) refs.reverse();
  const niveisPi = refs.map((v, k) => ({ v, rotulo: k ? `${nomePi}${LINHA}` : nomePi, t: rot.sufixos || !k ? 0 : 1 }));
  const nomear = (chave, simbolo) => pontos.map((n) => ({ v: n[chave], rotulo: `${simbolo}_{${n.s}}`, t: n.t }));
  const niveis = {
    y: nomear('y', 'y'),
    pi: niveisPi,
    w: nomear('w', 'w'),
    theta: nomear('theta', 'θ'),
    bt: [{ v: 0, rotulo: '0' }, ...nomear('bt', 'BT')],
  };
  const def = [
    ['y', 'Produto', 'y', (x) => num(x, 1), 4],
    ['pi', 'Inflação doméstica', 'π', (x) => pct(x), 0.01],
    ['w', 'Salário real de consumo', 'W/P_c', (x) => num(x, 3), 0.02],
    ['theta', 'Câmbio real', 'θ', (x) => num(x, 3), 0.05],
    ['bt', 'Saldo comercial', 'BT', (x) => num(x, 2), 1],
  ];
  const paineis = def.map(([chave, titulo, rotulo, fmt, minimo]) => ({ chave, titulo, rotulo, fmt, minimo, dados: pts.map((q) => [q.t, q[chave]]), niveis: niveis[chave], patamar: chave !== 'pi', classe: chave === 'pi' ? 'c-serie-2' : 'c-serie' }));
  return seriesEmpilhadas({ titulo: 'Séries no tempo', paineis, t: [0, T], tVisivel: Math.min(T, vis.tMax), ...opcoes });
}
