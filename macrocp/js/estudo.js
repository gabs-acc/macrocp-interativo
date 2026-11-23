// Funções puras do material de estudo (treino, verdadeiro ou falso, resumos e mapa): leitura e conferência das rotas citadas nos dados, correção de respostas numéricas e embaralhamento. Sem DOM, para os testes em Node.

export const ARQUIVOS_ESTUDO = {
  questoes: 'dados/estudo/questoes.json',
  vf: 'dados/estudo/vf.json',
  livro: 'dados/estudo/livro.json',
  resumos: 'dados/resumos/indice.json',
};

export const caminhoResumo = (id) => `dados/resumos/${id}.json`;

/** Lê uma rota do site ("#/tela?chave=valor") sem depender de location. */
export function lerRotaTexto(rota) {
  const h = String(rota).replace(/^#\/?/, '');
  const [tela, consulta = ''] = h.split('?');
  return { tela: tela || 'inicio', params: new URLSearchParams(consulta) };
}

const TELAS = ['inicio', 'passo', 'laboratorio', 'calculadora', 'treino', 'resumos', 'mapa', 'glossario', 'fontes'];
const FERRAMENTAS = ['fechada', 'aberta', 'ml', 'bp', 'regra', 'vies'];
const ETAPAS = { aberta: 8, mf: 7, '3eq': 7, islm: 6 };

/**
 * Confere se uma rota citada nos dados leva a algo que existe. d: { choques, choquesMF, choques3eq, choquesISLM, resumos (Map id -> resumo), questoes (Set), vf (Set) }.
 * Devolve null quando a rota vale, ou uma mensagem com o problema.
 */
export function validarRota(rota, d) {
  if (typeof rota !== 'string' || !rota.startsWith('#/')) return `rota sem "#/": ${rota}`;
  const { tela, params } = lerRotaTexto(rota);
  if (!TELAS.includes(tela)) return `tela desconhecida: ${tela}`;
  if (tela === 'passo' || tela === 'laboratorio') {
    const s = params.get('s');
    if (s !== null && !['pos', 'neg'].includes(s)) return `sinal inválido: ${s}`;
    const m = params.get('m') ?? 'aberta';
    const mapa = { aberta: d.choques, mf: d.choquesMF, '3eq': d.choques3eq, islm: d.choquesISLM }[m];
    if (!mapa) return `modelo desconhecido: ${m}`;
    if (tela === 'laboratorio' && !['aberta', '3eq'].includes(m)) return `o laboratório não tem o modelo ${m}`;
    const c = params.get('c');
    if (c !== null && !mapa.has(c)) return `choque inexistente em ${m}: ${c}`;
    const def = c ? mapa.get(c) : null;
    const r = params.get('r');
    if (r !== null) {
      const validos = { aberta: ['fixo', 'flexivel', 'uniao', 'mr'], mf: ['fixo', 'flexivel'], '3eq': [], islm: ['moeda', 'juro'] }[m];
      if (!validos.includes(r)) return `regime inválido para ${m}: ${r}`;
      if (def?.regimes && !def.regimes.includes(r)) return `o choque ${c} não tem o regime ${r}`;
    }
    const e = params.get('e');
    if (e !== null && !(Number.isInteger(+e) && +e >= 0 && +e < ETAPAS[m])) return `etapa inválida: ${e}`;
    if (m === '3eq') {
      if (params.has('b') && !['0.5', '1', '2'].includes(params.get('b'))) return `β inválido: ${params.get('b')}`;
      if (params.has('x') && !['0', '0.5', '1'].includes(params.get('x'))) return `χ inválido: ${params.get('x')}`;
    }
    if (m === 'mf' && params.has('x') && params.get('x') !== 'racionais') return `expectativa inválida: ${params.get('x')}`;
    return null;
  }
  if (tela === 'calculadora') {
    const f = params.get('f');
    return f === null || FERRAMENTAS.includes(f) ? null : `ferramenta inexistente: ${f}`;
  }
  if (tela === 'resumos') {
    const cap = params.get('cap');
    if (cap === null) return null;
    const r = d.resumos?.get(cap);
    if (!r) return `resumo inexistente: ${cap}`;
    const sec = params.get('s');
    if (sec !== null && !r.secoes.some((x) => x.id === sec)) return `seção inexistente em ${cap}: ${sec}`;
    return null;
  }
  if (tela === 'treino') {
    const q = params.get('q');
    if (q !== null && !d.questoes?.has(q)) return `questão inexistente: ${q}`;
    const i = params.get('i');
    if (params.get('v') === 'livro') {
      const cap = params.get('cap');
      if (cap !== null && !['9', '10', '11'].includes(cap)) return `capítulo sem exercícios no site: ${cap}`;
      if (i !== null && !d.livro?.has(i)) return `exercício do livro inexistente: ${i}`;
      return null;
    }
    if (i !== null && !d.vf?.has(i)) return `item de verdadeiro ou falso inexistente: ${i}`;
    return null;
  }
  return null;
}

/** Confere uma resposta numérica: aceita vírgula ou ponto e tolerância absoluta. */
export function conferirNumero(texto, esperado, tolerancia = 0.01) {
  const v = parseFloat(String(texto).trim().replace(/\s/g, '').replace(',', '.'));
  if (!Number.isFinite(v)) return { valido: false, certo: false };
  return { valido: true, certo: Math.abs(v - esperado) <= tolerancia + 1e-12, valor: v };
}

/** Embaralhamento determinístico (para o treino e para os testes). */
export function embaralhar(lista, semente = 1) {
  const a = lista.slice();
  let s = semente >>> 0 || 1;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
