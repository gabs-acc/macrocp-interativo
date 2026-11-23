// Painel de séries empilhadas: várias variáveis no mesmo eixo de tempo, com os pontos do diagrama principal (A, C, B, Z) marcados nos instantes correspondentes e uma faixa no momento da etapa atual.

import { escapar } from './texto.js';
import { indices, faixa } from './diagramas.js';

let contador = 0;

/**
 * paineis: [{ chave, rotulo, titulo, dados: [[t, v]], ref, fmt, minimo, classe }]
 * t: [tIni, tFim]; tVisivel: último instante desenhado; momento: [t1, t2] (faixa da etapa) ou null;
 * marcos: [{ t, rotulo }]; destaque: chave do painel em evidência.
 */
export function seriesEmpilhadas({ titulo, paineis, t, tVisivel, momento, marcos = [], destaque, rotuloT = 't' }) {
  const id = `s${++contador}`;
  const L = 560;
  const m = { l: 70, r: 18, t: 30, b: 30 };
  const hPainel = paineis.length > 4 ? 66 : 82;
  const gap = 12;
  const H = m.t + paineis.length * hPainel + (paineis.length - 1) * gap + m.b;
  const [t0, t1] = t;
  const px = (v) => m.l + ((v - t0) / (t1 - t0)) * (L - m.l - m.r);
  const partes = [];
  const topoPainel = (k) => m.t + k * (hPainel + gap);
  const fundo = m.t + paineis.length * hPainel + (paineis.length - 1) * gap;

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
    const valores = p.dados.map((d) => d[1]).concat([p.ref]);
    const span = Math.max(...valores) - Math.min(...valores);
    const [a, b] = faixa(valores, { minimo: Math.max(p.minimo ?? 0, span), folga: 0.18 });
    const py = (v) => y0 + hPainel - ((v - a) / (b - a)) * hPainel;
    const ativo = p.chave === destaque;
    partes.push(`<g class="serie-painel${ativo ? ' ativo' : ''}" data-serie="${escapar(p.chave)}">`);
    partes.push(`<rect class="serie-fundo" x="${m.l}" y="${y0}" width="${L - m.l - m.r}" height="${hPainel}" rx="4"/>`);
    // o nome fica no alto do painel, ou embaixo quando o valor de referência ocupa o alto
    const yNome = py(p.ref) - y0 < 30 ? y0 + hPainel - 4 : y0 + 15;
    partes.push(`<text class="serie-nome" x="${m.l - 8}" y="${yNome.toFixed(1)}" text-anchor="end">${indices(p.rotulo)}</text>`);
    partes.push(`<line class="guia" x1="${m.l}" y1="${py(p.ref).toFixed(1)}" x2="${L - m.r}" y2="${py(p.ref).toFixed(1)}"/>`);
    partes.push(`<text class="valor-eixo" x="${m.l - 8}" y="${(py(p.ref) + 4).toFixed(1)}" text-anchor="end">${escapar(p.fmt(p.ref))}</text>`);
    // degrau: cada valor vale até o instante seguinte
    const vis = p.dados.filter(([tt]) => tt <= tVisivel);
    if (vis.length) {
      const d = [];
      vis.forEach(([tt, v], j) => {
        if (j > 0) d.push([tt, vis[j - 1][1]]);
        d.push([tt, v]);
      });
      if (vis[vis.length - 1][0] >= p.dados[p.dados.length - 1][0]) d.push([t1, vis[vis.length - 1][1]]);
      partes.push(`<path class="curva ${p.classe ?? 'c-serie'}" d="${d.map(([tt, v], j) => `${j ? 'L' : 'M'}${px(tt).toFixed(1)},${py(v).toFixed(1)}`).join(' ')}"/>`);
    }
    partes.push(`</g>`);
  });

  // eixo de tempo comum
  partes.push(`<line class="eixo" x1="${m.l}" y1="${fundo + 6}" x2="${L - m.r + 8}" y2="${fundo + 6}" marker-end="url(#${id}-eixo)"/>`);
  partes.push(`<text class="rotulo-eixo" x="${L - m.r + 12}" y="${fundo + 10}">${escapar(rotuloT)}</text>`);
  const descr = paineis.map((p) => `${p.titulo}: de ${p.fmt(p.dados[0][1])} a ${p.fmt(p.dados[p.dados.length - 1][1])}`).join('; ');
  return `<svg class="diag series-empilhadas" viewBox="0 0 ${L} ${H}" role="img" aria-labelledby="${id}-t ${id}-d" xmlns="http://www.w3.org/2000/svg">
    <title id="${id}-t">${escapar(titulo)}</title>
    <desc id="${id}-d">${escapar(descr)}.</desc>
    <defs><marker id="${id}-eixo" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path style="fill: var(--texto)" d="M0,0 L10,5 L0,10 z"/></marker></defs>
    ${partes.join('\n    ')}
  </svg>`;
}
