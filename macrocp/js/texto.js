// Renderização de texto: subconjunto de Markdown com fórmulas em KaTeX. Suporta parágrafos, listas (- e 1.), **negrito**, *itálico*, `código`, $fórmula$ em linha, $$fórmula$$ em bloco e linhas "Condição: ..." destacadas.

export function escapar(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function katexPronto() {
  return typeof window !== 'undefined' && window.katex && typeof window.katex.renderToString === 'function';
}

export function formula(tex, bloco = false) {
  if (katexPronto()) {
    try {
      return window.katex.renderToString(tex, { displayMode: bloco, throwOnError: false, strict: 'ignore' });
    } catch (_) {
      /* cai para o texto cru */
    }
  }
  return bloco ? `<div class="tex-cru"><code>${escapar(tex)}</code></div>` : `<code>${escapar(tex)}</code>`;
}

/** Índices no texto corrido: y_0 e π^E_t viram subscrito e sobrescrito, quando vêm logo depois de uma letra. */
function indicesTexto(t) {
  return t
    .replace(/(?<=[A-Za-z\u0370-\u03ff)*'])\^(\{[^}]+\}|[A-Za-z0-9*]+)/g, (_, c) => `<sup>${c.replace(/^\{|\}$/g, '')}</sup>`)
    .replace(/(?<=[A-Za-z\u0370-\u03ff)*'>])_(\{[^}]+\}|[A-Za-z0-9*]+)/g, (_, c) => `<sub>${c.replace(/^\{|\}$/g, '')}</sub>`);
}

function emLinha(s) {
  // separa fórmulas antes de escapar o resto
  const partes = [];
  let resto = s;
  const re = /\$([^$]+)\$/;
  let m;
  while ((m = re.exec(resto))) {
    partes.push({ t: resto.slice(0, m.index) });
    partes.push({ f: m[1] });
    resto = resto.slice(m.index + m[0].length);
  }
  partes.push({ t: resto });
  return partes
    .map((p) => {
      if (p.f !== undefined) return formula(p.f, false);
      return escapar(p.t)
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        // itálico só com *palavra* separada por espaço, para não pegar P*, π* e i*
        .replace(/(^|[\s(])\*([^*\s](?:[^*]*[^*\s])?)\*(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>')
        .split(/(`[^`]+`)/)
        .map((t, k) => (k % 2 ? `<code>${t.slice(1, -1)}</code>` : indicesTexto(t)))
        .join('');
    })
    .join('');
}

/** Converte o subconjunto de Markdown em HTML. */
export function md(fonte) {
  if (!fonte) return '';
  const linhas = String(fonte).replace(/\r/g, '').split('\n');
  const out = [];
  let lista = null; // 'ul' | 'ol'
  let paragrafo = [];
  const fecharParagrafo = () => {
    if (paragrafo.length) {
      out.push(`<p>${emLinha(paragrafo.join(' '))}</p>`);
      paragrafo = [];
    }
  };
  const fecharLista = () => {
    if (lista) {
      out.push(`</${lista}>`);
      lista = null;
    }
  };
  for (let i = 0; i < linhas.length; i++) {
    const linha = linhas[i];
    const l = linha.trim();
    if (!l) {
      fecharParagrafo();
      fecharLista();
      continue;
    }
    if (l.startsWith('$$')) {
      fecharParagrafo();
      fecharLista();
      let tex = l.slice(2);
      if (tex.endsWith('$$')) tex = tex.slice(0, -2);
      else {
        while (++i < linhas.length && !linhas[i].trim().endsWith('$$')) tex += '\n' + linhas[i];
        if (i < linhas.length) tex += '\n' + linhas[i].trim().slice(0, -2);
      }
      out.push(formula(tex.trim(), true));
      continue;
    }
    const mCond = /^(Condição|Por quê|Atenção):\s*(.*)$/.exec(l);
    if (mCond) {
      fecharParagrafo();
      fecharLista();
      out.push(`<p class="condicao"><strong>${mCond[1]}:</strong> ${emLinha(mCond[2])}</p>`);
      continue;
    }
    const mUl = /^[-*]\s+(.*)$/.exec(l);
    const mOl = /^\d+\.\s+(.*)$/.exec(l);
    if (mUl || mOl) {
      fecharParagrafo();
      const tipo = mUl ? 'ul' : 'ol';
      if (lista !== tipo) {
        fecharLista();
        out.push(`<${tipo}>`);
        lista = tipo;
      }
      out.push(`<li>${emLinha((mUl || mOl)[1])}</li>`);
      continue;
    }
    fecharLista();
    paragrafo.push(l);
  }
  fecharParagrafo();
  fecharLista();
  return out.join('\n');
}

const fmt = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3, minimumFractionDigits: 0 });

/** Número no formato brasileiro, com casas decimais fixas. */
export function num(x, casas = 2) {
  if (!Number.isFinite(x)) return 'n/d';
  return new Intl.NumberFormat('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas }).format(x);
}

export function numCurto(x) {
  return fmt.format(x);
}

/** Percentual com uma casa (ex.: 0,025 vira "2,5%"). */
export function pct(x, casas = 1) {
  return `${num(100 * x, casas)}%`;
}
