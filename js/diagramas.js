// Desenho dos diagramas em SVG. Recebe pontos já calculados pelo modelo e deixa as contas econômicas para modelo.js. Curvas antigas tracejadas, novas sólidas.

import { escapar } from './texto.js';

let contador = 0;

/** Espaço acima da área do gráfico, para o rótulo do eixo vertical não ser cortado. */
export const FOLGA_TOPO = 14;

/**
 * Converte a marcação ASCII de índices em tspans do SVG: "y_0" vira y com 0 subscrito; "π^E_t" vira π com E sobrescrito e t subscrito. Índices com mais de um caractere vão entre chaves: "θ_{B}".
 */
export function indices(s) {
  const seguro = escapar(s);
  return seguro.replace(/([_^])(\{[^}]*\}|[A-Za-z0-9\u0370-\u03ff*])/g, (_, tipo, conteudo) => {
    const c = conteudo.startsWith('{') ? conteudo.slice(1, -1) : conteudo;
    const desloc = tipo === '_' ? 'sub' : 'super';
    return `<tspan baseline-shift="${desloc}" font-size="72%">${c}</tspan>`;
  });
}

/** Texto para leitores de tela: remove a marcação de índices. */
export function semIndices(s) {
  return String(s).replace(/[_^]\{([^}]*)\}/g, '$1').replace(/[_^]/g, '');
}

/**
 * Afasta rótulos de um eixo que ficariam sobrepostos. itens: [{ p, tam }] (posição desejada e espaço ocupado, em unidades do viewBox). Devolve as posições na ordem recebida; cada grupo que colide fica centrado nas posições desejadas e dentro de [min, max].
 */
export function espalhar(itens, min, max) {
  const ordem = itens.map((it, k) => ({ ...it, k })).sort((a, b) => a.p - b.p);
  const arrumar = (g) => {
    let acum = 0;
    const desloc = g.itens.map((it, j) => (acum += j ? (g.itens[j - 1].tam + it.tam) / 2 : 0));
    const centro = g.itens.reduce((s, it, j) => s + it.p - desloc[j], 0) / g.itens.length;
    const inicio = Math.max(min, Math.min(max - acum, centro));
    g.pos = desloc.map((d) => inicio + d);
    return g;
  };
  const grupos = [];
  for (const it of ordem) {
    let g = arrumar({ itens: [it] });
    while (grupos.length) {
      const a = grupos[grupos.length - 1];
      if (g.pos[0] - a.pos[a.pos.length - 1] >= (a.itens[a.itens.length - 1].tam + g.itens[0].tam) / 2) break;
      grupos.pop();
      g = arrumar({ itens: [...a.itens, ...g.itens] });
    }
    grupos.push(g);
  }
  const saida = [];
  grupos.forEach((g) => g.itens.forEach((it, j) => (saida[it.k] = g.pos[j])));
  return saida;
}

/** Plano cartesiano que acumula elementos e devolve o SVG como texto. */
export class Plano {
  constructor({
    largura = 560,
    altura = 420,
    margem = { t: 18, r: 78, b: 46, l: 56 },
    x,
    y,
    rotuloX = '',
    rotuloY = '',
    titulo = '',
    descricao = '',
  }) {
    this.id = `d${++contador}`;
    Object.assign(this, { largura, altura, margem, xDom: x, yDom: y, rotuloX, rotuloY, titulo, descricao });
    this.camadas = { fundo: [], curvas: [], setas: [], pontos: [], textos: [] };
    this.marcas = { x: [], y: [] };
  }
  px(v) {
    const [a, b] = this.xDom;
    return this.margem.l + ((v - a) / (b - a)) * (this.largura - this.margem.l - this.margem.r);
  }
  py(v) {
    const [a, b] = this.yDom;
    return this.altura - this.margem.b - ((v - a) / (b - a)) * (this.altura - this.margem.t - this.margem.b);
  }
  dentro(x, y) {
    const [x0, x1] = this.xDom;
    const [y0, y1] = this.yDom;
    return x >= x0 && x <= x1 && y >= y0 && y <= y1;
  }
  /** Linha poligonal; pts = [[x, y], ...]. Rótulo junto ao último ponto visível. */
  curva(pts, { classe = '', velha = false, longo = false, rotulo = '', classeRotulo = '', lado = 'fim', dx = 6, dy = 0, ancora = 'start' } = {}) {
    const vis = pts.filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
    if (vis.length < 2) return this;
    const d = vis.map(([x, y], k) => `${k ? 'L' : 'M'}${this.px(x).toFixed(1)},${this.py(y).toFixed(1)}`).join('');
    const cls = `curva ${classe}${velha ? ' velha' : ''}${longo ? ' longo' : ''}`;
    this.camadas.curvas.push(`<path class="${cls}" d="${d}" clip-path="url(#${this.id}-clip)"/>`);
    if (rotulo) {
      const dentro = vis.filter(([x, y]) => this.dentro(x, y));
      const alvo = lado === 'fim' ? dentro[dentro.length - 1] : dentro[0];
      if (alvo) {
        const [x, y] = alvo;
        this.texto(this.px(x) + dx, this.py(y) + dy, rotulo, { classe: `rotulo-curva ${classeRotulo}`, ancora, bruto: true });
      }
    }
    return this;
  }
  /** Área preenchida (polígono fechado), atrás das curvas; pts em coordenadas do modelo. */
  area(pts, classe = '') {
    const vis = pts.filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
    if (vis.length < 3) return this;
    const d = vis.map(([x, y], k) => `${k ? 'L' : 'M'}${this.px(x).toFixed(1)},${this.py(y).toFixed(1)}`).join('') + 'Z';
    this.camadas.fundo.push(`<path class="area ${classe}" d="${d}" clip-path="url(#${this.id}-clip)"/>`);
    return this;
  }
  /** Inverso de px e py: coordenadas do modelo a partir de coordenadas do viewBox. */
  valor(X, Y) {
    const [a, b] = this.xDom;
    const [c, d] = this.yDom;
    const x = a + ((X - this.margem.l) / (this.largura - this.margem.l - this.margem.r)) * (b - a);
    const y = c + ((this.altura - this.margem.b - Y) / (this.altura - this.margem.t - this.margem.b)) * (d - c);
    return [x, y];
  }
  guia(x1, y1, x2, y2) {
    this.camadas.fundo.push(
      `<line class="guia" x1="${this.px(x1).toFixed(1)}" y1="${this.py(y1).toFixed(1)}" x2="${this.px(x2).toFixed(1)}" y2="${this.py(y2).toFixed(1)}"/>`,
    );
    return this;
  }
  /** Linhas tracejadas do ponto até os eixos, com rótulos nos eixos. */
  projecao(x, y, { rotX = '', rotY = '' } = {}) {
    this.guia(x, this.yDom[0], x, y);
    this.guia(this.xDom[0], y, x, y);
    return this.marcaX(x, rotX).marcaY(y, rotY);
  }
  /** Nome de um valor no eixo. Dois nomes no mesmo valor: vale o primeiro. Nomes próximos são afastados ao montar o SVG. */
  marcaX(v, rotulo) {
    return this.marca('x', this.px(v), rotulo);
  }
  marcaY(v, rotulo) {
    return this.marca('y', this.py(v), rotulo);
  }
  marca(eixo, p, rotulo) {
    if (rotulo && !this.marcas[eixo].some((m) => Math.abs(m.p - p) < 1)) {
      const letras = semIndices(rotulo).length;
      this.marcas[eixo].push({ p, rotulo, tam: eixo === 'y' ? 13 : 7 * letras + 5 });
    }
    return this;
  }
  desenharMarcas() {
    const x0 = this.margem.l;
    const y0 = this.altura - this.margem.b;
    const linha = (x1, y1, x2, y2) => this.camadas.fundo.push(`<line class="marca-eixo" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`);
    const { x, y } = this.marcas;
    espalhar(y, this.margem.t, y0).forEach((q, k) => {
      const { p, rotulo } = y[k];
      const solto = Math.abs(q - p) > 2;
      if (solto) linha(x0 - 5, q, x0, p);
      this.texto(x0 - (solto ? 7 : 6), q + 4, rotulo, { classe: 'valor-eixo', ancora: 'end', bruto: true });
    });
    espalhar(x, x0, this.largura - this.margem.r).forEach((q, k) => {
      const { p, rotulo } = x[k];
      if (Math.abs(q - p) > 2) linha(p, y0, q, y0 + 6);
      this.texto(q, y0 + 17, rotulo, { classe: 'valor-eixo', ancora: 'middle', bruto: true });
    });
    this.marcas = { x: [], y: [] };
  }
  ponto(x, y, rotulo = '', { destaque = false, pos = 'ne' } = {}) {
    if (!this.dentro(x, y)) return this;
    const cx = this.px(x);
    const cy = this.py(y);
    this.camadas.pontos.push(`<circle class="ponto${destaque ? ' destaque' : ''}" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4.5"/>`);
    if (rotulo) {
      const off = { ne: [7, -7, 'start'], nw: [-7, -7, 'end'], se: [7, 15, 'start'], sw: [-7, 15, 'end'], n: [0, -10, 'middle'], s: [0, 18, 'middle'], e: [9, 4, 'start'], w: [-9, 4, 'end'] }[pos] ?? [7, -7, 'start'];
      this.texto(cx + off[0], cy + off[1], rotulo, { classe: 'rotulo-ponto', ancora: off[2], bruto: true });
    }
    return this;
  }
  /** Seta ao longo de uma sequência de pontos (em coordenadas do modelo). */
  seta(pts, { deslocamento = false, recuo = 7, cor = '' } = {}) {
    const vis = pts.filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y)).map(([x, y]) => [this.px(x), this.py(y)]);
    if (vis.length < 2) return this;
    // recua o início e o fim para não cobrir os pontos
    const recuar = (a, b, r) => {
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const n = Math.hypot(dx, dy) || 1;
      return [a[0] + (dx / n) * r, a[1] + (dy / n) * r];
    };
    vis[0] = recuar(vis[0], vis[1], recuo);
    const k = vis.length - 1;
    vis[k] = recuar(vis[k], vis[k - 1], recuo);
    // trajetórias que voltam ao ponto de partida também são desenhadas; só caminhos minúsculos ficam de fora
    let comprimento = 0;
    for (let i = 1; i < vis.length; i++) comprimento += Math.hypot(vis[i][0] - vis[i - 1][0], vis[i][1] - vis[i - 1][1]);
    if (comprimento < 6) return this;
    const d = vis.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');
    const marcador = cor ? `${this.id}-ponta-${cor}` : deslocamento ? `${this.id}-ponta-d` : `${this.id}-ponta`;
    this.camadas.setas.push(`<path class="seta${deslocamento ? ' deslocamento' : ''}${cor ? ` seta-${cor}` : ''}" d="${d}" marker-end="url(#${marcador})"/>`);
    return this;
  }
  texto(x, y, s, { classe = '', ancora = 'start', bruto = false } = {}) {
    const X = bruto ? x : this.px(x);
    const Y = bruto ? y : this.py(y);
    this.camadas.textos.push(
      `<text class="${classe}" x="${X.toFixed(1)}" y="${Y.toFixed(1)}" text-anchor="${ancora}">${indices(s)}</text>`,
    );
    return this;
  }
  svg() {
    this.desenharMarcas();
    const { largura: W, altura: H, margem: m } = this;
    const x0 = m.l;
    const y0 = H - m.b;
    const eixos = `
      <line class="eixo" x1="${x0}" y1="${y0}" x2="${W - m.r + 24}" y2="${y0}" marker-end="url(#${this.id}-eixo)"/>
      <line class="eixo" x1="${x0}" y1="${y0}" x2="${x0}" y2="${m.t - 6}" marker-end="url(#${this.id}-eixo)"/>
      <text class="rotulo-eixo" x="${W - m.r + 30}" y="${y0 + 4}">${indices(this.rotuloX)}</text>
      <text class="rotulo-eixo" x="${x0 - 7}" y="${m.t - 4}" text-anchor="end">${indices(this.rotuloY)}</text>`;
    const defs = `<defs>
      <clipPath id="${this.id}-clip"><rect x="${x0}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.t - m.b}"/></clipPath>
      <marker id="${this.id}-ponta" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="ponta" d="M0,0 L10,5 L0,10 z"/></marker>
      <marker id="${this.id}-ponta-d" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path class="ponta deslocamento" d="M0,0 L10,5 L0,10 z"/></marker>
      <marker id="${this.id}-ponta-bt" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="ponta ponta-bt" d="M0,0 L10,5 L0,10 z"/></marker>
      <marker id="${this.id}-ponta-eru" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="ponta ponta-eru" d="M0,0 L10,5 L0,10 z"/></marker>
      <marker id="${this.id}-eixo" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path style="fill: var(--texto)" d="M0,0 L10,5 L0,10 z"/></marker>
    </defs>`;
    const c = this.camadas;
    return `<svg class="diag" viewBox="0 -${FOLGA_TOPO} ${W} ${H + FOLGA_TOPO}" role="img" aria-labelledby="${this.id}-t ${this.id}-d" xmlns="http://www.w3.org/2000/svg">
      <title id="${this.id}-t">${escapar(this.titulo)}</title>
      <desc id="${this.id}-d">${escapar(this.descricao)}</desc>
      ${defs}
      ${c.fundo.join('')}
      ${eixos}
      ${c.curvas.join('')}
      ${c.setas.join('')}
      ${c.pontos.join('')}
      ${c.textos.join('')}
    </svg>`;
  }
}

/** Faixa que contém todos os valores, com folga e tamanho mínimo. */
export function faixa(valores, { folga = 0.18, minimo = 0 } = {}) {
  const v = valores.filter(Number.isFinite);
  let a = Math.min(...v);
  let b = Math.max(...v);
  const centro = (a + b) / 2;
  let largura = Math.max(b - a, minimo);
  largura *= 1 + 2 * folga;
  a = centro - largura / 2;
  b = centro + largura / 2;
  return [a, b];
}
