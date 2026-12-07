// Painel de séries empilhadas: várias variáveis no mesmo eixo de tempo, com os pontos do diagrama principal (A, C, B, Z) marcados nos instantes correspondentes e uma faixa no momento da etapa atual. O eixo vertical de cada painel traz os nomes que os valores têm nos diagramas (y_0, θ_1, π^T...), como nas séries do livro (C&S 2006, Figs. 11.2 e 11.3).

import { escapar } from './texto.js';
import { indices, semIndices, faixa, espalhar } from './diagramas.js';

let contador = 0;

/**
 * Traçado como no livro: patamar em A, salto vertical quando a variável reage e curva suave no ajuste. dados: [[t, v]]. Devolve trechos de pontos [x, v, t]: os pontos de um trecho são ligados por curva suave, e um trecho se liga ao seguinte por reta (patamar ou salto).
 * salto: índice do salto quando ele é o mesmo em todas as variáveis (no Mundell-Fleming, o impacto); sem ele, vale a primeira mudança.
 * patamar: o salto é no instante 1, o valor de impacto fica parado até o instante 2 e o ajuste vem depois (curto prazo do AD-BT-ERU, C&S 2006, Figs. 11.2 e 11.3).
 */
export function trajetoria(dados, { patamar = false, salto } = {}) {
  const [t0, v0] = dados[0];
  let k = patamar ? 1 : salto ?? dados.findIndex(([, v]) => Math.abs(v - v0) > 1e-9 * Math.max(1, Math.abs(v0)));
  if (k < 0 || k >= dados.length) k = dados.length - 1;
  const [tk, vk] = dados[k];
  const atraso = patamar ? 1 : 0;
  const ajuste = [[tk + atraso, vk, tk], ...dados.slice(k + 1).map(([t, v]) => [t + atraso, v, t])];
  return [[[t0, v0, t0]], [[tk, v0, tk]], ...(patamar ? [[[tk, vk, tk]]] : []), ajuste];
}

/** Curva cúbica monótona pelos pontos [x, y] já em unidades do SVG: passa por todos sem criar picos ou vales entre eles (Fritsch-Carlson). */
function suave(pts) {
  const n = pts.length;
  const d = pts.slice(1).map(([x, y], j) => (y - pts[j][1]) / (x - pts[j][0]));
  const m = pts.map((_, j) => {
    if (j === 0) return d[0];
    if (j === n - 1) return d[n - 2];
    return d[j - 1] * d[j] <= 0 ? 0 : (2 * d[j - 1] * d[j]) / (d[j - 1] + d[j]);
  });
  return pts.slice(1).map(([x, y], j) => {
    const [xa, ya] = pts[j];
    const h = (x - xa) / 3;
    return `C${(xa + h).toFixed(1)},${(ya + m[j] * h).toFixed(1)} ${(x - h).toFixed(1)},${(y - m[j + 1] * h).toFixed(1)} ${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
}

/**
 * paineis: [{ chave, rotulo, titulo, dados: [[t, v]], patamar, salto, niveis: [{ v, rotulo, t }], fmt, minimo, classe }]
 * niveis: valores com nome, do mais ao menos prioritário (dois nomes no mesmo valor: vale o primeiro); t é o instante a partir do qual o nível aparece.
 * t: [tIni, tFim]; tVisivel: último instante desenhado; momento: [t1, t2] (faixa da etapa) ou null;
 * marcos: [{ t, rotulo }]; destaque: chave do painel em evidência.
 */
export function seriesEmpilhadas({ titulo, paineis, t, tVisivel, momento, marcos = [], destaque, rotuloT = 't' }) {
  const id = `s${++contador}`;
  const L = 560;
  const m = { l: 86, r: 18, t: 30, b: 30 };
  const hPainel = paineis.length > 4 ? 70 : 86;
  const cabeca = 18; // linha com o símbolo da variável, sempre no mesmo lugar, acima de cada painel
  const gap = 6;
  const fundo = m.t + paineis.length * (cabeca + hPainel) + (paineis.length - 1) * gap;
  const H = fundo + m.b;
  const [t0, t1] = t;
  const px = (v) => m.l + ((v - t0) / (t1 - t0)) * (L - m.l - m.r);
  const partes = [];
  const topoPainel = (k) => m.t + k * (cabeca + hPainel + gap) + cabeca;

  // faixa do momento da etapa, atrás de tudo
  if (momento) {
    const [a, b] = momento;
    const xa = px(Math.max(t0, a)) - (a === b ? 7 : 0);
    const xb = px(Math.min(t1, b)) + (a === b ? 7 : 0);
    partes.push(`<rect class="serie-momento" x="${xa.toFixed(1)}" y="${m.t - 6}" width="${Math.max(4, xb - xa).toFixed(1)}" height="${(fundo - m.t + 6).toFixed(1)}" rx="4"/>`);
  }
  // marcos: linhas finas e letras no topo
  for (const mk of marcos) {
    if (mk.t < t0 || mk.t > t1) continue;
    const x = px(mk.t).toFixed(1);
    partes.push(`<line class="serie-marco" x1="${x}" y1="${m.t - 4}" x2="${x}" y2="${fundo}"/>`);
    partes.push(`<g class="serie-marco-rotulo${mk.atual ? ' atual' : ''}"><circle cx="${x}" cy="${m.t - 16}" r="9"/><text x="${x}" y="${m.t - 12}" text-anchor="middle">${indices(mk.rotulo)}</text></g>`);
  }

  paineis.forEach((p, k) => {
    const y0 = topoPainel(k);
    const valores = p.dados.map((d) => d[1]).concat(p.niveis.map((n) => n.v));
    const span = Math.max(...valores) - Math.min(...valores);
    const [a, b] = faixa(valores, { minimo: Math.max(p.minimo ?? 0, span), folga: 0.18 });
    const py = (v) => y0 + hPainel - ((v - a) / (b - a)) * hPainel;
    const ativo = p.chave === destaque;
    partes.push(`<g class="serie-painel${ativo ? ' ativo' : ''}" data-serie="${escapar(p.chave)}">`);
    partes.push(`<rect class="serie-fundo" x="${m.l}" y="${y0}" width="${L - m.l - m.r}" height="${hPainel}" rx="4"/>`);
    partes.push(`<text class="serie-nome" x="8" y="${y0 - 5}">${indices(p.rotulo)}</text>`);
    const niveis = [];
    for (const n of p.niveis) {
      if ((n.t ?? t0) <= tVisivel && !niveis.some((o) => Math.abs(py(o.v) - py(n.v)) < 1)) niveis.push(n);
    }
    espalhar(niveis.map((n) => ({ p: py(n.v), tam: 13 })), y0 + 4, y0 + hPainel - 4).forEach((q, j) => {
      const y = py(niveis[j].v);
      partes.push(`<line class="guia" x1="${m.l}" y1="${y.toFixed(1)}" x2="${L - m.r}" y2="${y.toFixed(1)}"/>`);
      partes.push(`<line class="marca-eixo" x1="${m.l - 5}" y1="${q.toFixed(1)}" x2="${m.l}" y2="${y.toFixed(1)}"/>`);
      partes.push(`<text class="valor-eixo" x="${m.l - 8}" y="${(q + 4).toFixed(1)}" text-anchor="end">${indices(niveis[j].rotulo)}</text>`);
    });
    const trechos = trajetoria(p.dados, { patamar: p.patamar, salto: p.salto })
      .map((trecho) => trecho.filter(([x, , tt]) => tt <= tVisivel && x <= t1).map(([x, v]) => [px(x), py(v)]))
      .filter((trecho) => trecho.length);
    if (trechos.length) {
      const d = trechos.map((trecho, j) => `${j ? 'L' : 'M'}${trecho[0][0].toFixed(1)},${trecho[0][1].toFixed(1)} ${trecho.length > 1 ? suave(trecho) : ''}`);
      // com a trajetória completa, o último valor segue até o fim do eixo
      if (tVisivel >= p.dados[p.dados.length - 1][0]) d.push(`L${px(t1).toFixed(1)},${trechos.at(-1).at(-1)[1].toFixed(1)}`);
      partes.push(`<path class="curva ${p.classe ?? 'c-serie'}" d="${d.join(' ')}"/>`);
    }
    partes.push(`</g>`);
  });

  // eixo de tempo comum
  partes.push(`<line class="eixo" x1="${m.l}" y1="${fundo + 6}" x2="${L - m.r + 8}" y2="${fundo + 6}" marker-end="url(#${id}-eixo)"/>`);
  partes.push(`<text class="rotulo-eixo" x="${L - m.r + 12}" y="${fundo + 10}">${escapar(rotuloT)}</text>`);
  const descr = paineis.map((p) => `${p.titulo} (${semIndices(p.rotulo)}): de ${p.fmt(p.dados[0][1])} a ${p.fmt(p.dados[p.dados.length - 1][1])}`).join('; ');
  return `<svg class="diag series-empilhadas" viewBox="0 0 ${L} ${H}" role="img" aria-labelledby="${id}-t ${id}-d" xmlns="http://www.w3.org/2000/svg">
    <title id="${id}-t">${escapar(titulo)}</title>
    <desc id="${id}-d">${escapar(descr)}.</desc>
    <defs><marker id="${id}-eixo" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path style="fill: var(--texto)" d="M0,0 L10,5 L0,10 z"/></marker></defs>
    ${partes.join('\n    ')}
  </svg>`;
}
