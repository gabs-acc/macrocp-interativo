// Passo a passo do IS-LM (economia fechada, preços dados), com o banco central fixando a moeda ou o juro.

import { md, escapar } from '../texto.js';
import { resolverISLM, isY, lmJuro } from '../modelo.js';
import { figuraISLM, figuraMercadoMonetario, figuraCruz, visibilidadeISLM } from '../figuras-fechada.js';
import { adaptar } from './passo.js';
import { gravarRota } from '../rota.js';
import { ligarNavegacao, mostrarFiguras, ligarPlacar, serieEmDestaque, faixaChoque, trilha, ligarTrilha, placar, cabecalhoEtapa, conferencia, ligarConferencia, navegacao, sentido } from './passo-comum.js';

export const ETAPAS_ISLM = [
  { id: 'partida', titulo: 'Ponto de partida', fase: 'Antes do choque' },
  { id: 'diagnostico', titulo: 'Diagnóstico', fase: 'Antes do choque' },
  { id: 'impacto', titulo: 'Mercado monetário', fase: 'Ajuste' },
  { id: 'ajuste', titulo: 'Mercado de bens', fase: 'Ajuste' },
  { id: 'equilibrio', titulo: 'Novo equilíbrio', fase: 'Ajuste' },
  { id: 'politica', titulo: 'Política e comparação', fase: 'Política' },
];

const NOME_REGIME = { moeda: 'banco central fixa a moeda', juro: 'banco central fixa o juro' };
const perto = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
const f = (x, casas = 2) => {
  let s = (Math.round(x * 10 ** casas) / 10 ** casas).toFixed(casas);
  if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
  if (s === '-0') s = '0';
  return s.replace('.', ',');
};
const N = (x, casas) => f(x, casas).replace(/,/g, '{,}');

export function condicoesISLM(regime, c) {
  const s = new Set([regime]);
  if (c && !c.indisponivel) s.add(c.Z.piso || c.A.piso ? 'piso' : 'sem-piso');
  return s;
}

export function textoEtapaISLM(def, sinal, etapa, regime, cond) {
  const v = def.sinais?.[sinal]?.etapas?.[etapa] ?? def.comum?.etapas?.[etapa];
  const t = v === undefined || v === null ? '' : typeof v === 'string' ? v : v[regime] ?? '';
  return adaptar(t, cond);
}

function fatosISLM(etapa, c) {
  const L = [];
  const { p0, p1, A, B, Z, k } = c;
  if (etapa === 'partida') {
    L.push(`A: $Y = ${N(A.Y)}$, $i = ${N(A.i)}$ (inflação esperada zero, então $r = i$).`);
    L.push(`IS: $Y = k\\,(c_0 - c_1 T + I_0 + G - a\\,r)$, com $k = 1/(1 - c_1) = 1/(1 - ${N(p0.c1)}) = ${N(k)}$.`);
    L.push(c.regime === 'moeda' ? `LM: $M/P = l_y Y - l_i i = ${N(p0.ly)} \\times ${N(A.Y)} - ${N(p0.li)} \\times ${N(A.i)} = ${N(A.M)}$${A.piso ? ', e a moeda ofertada passa da demandada com juro zero: armadilha da liquidez' : ''}.` : `O banco central fixa $i = ${N(p0.ibar)}$ e oferta a moeda demandada: $M/P = ${N(A.M)}$.`);
  } else if (etapa === 'diagnostico') {
    const y0 = isY(A.i, p0);
    const y1 = isY(A.i, p1);
    if (!perto(y0, y1)) L.push(`A IS se desloca para a ${y1 > y0 ? 'direita' : 'esquerda'}: com $i = ${N(A.i)}$, o produto que equilibra o mercado de bens passa de ${f(y0)} para ${f(y1)} (variação do gasto autônomo vezes $k = ${N(k)}$).`);
    else L.push('A IS fica onde está.');
    if (c.regime === 'moeda') {
      const i0 = lmJuro(A.Y, p0);
      const i1 = lmJuro(A.Y, p1);
      if (!perto(i0, i1)) L.push(`A LM se desloca ${i1 < i0 ? 'para a direita (para baixo)' : 'para a esquerda (para cima)'}: com $Y = ${N(A.Y)}$, o juro que equilibra o mercado monetário passa de ${f(i0)} para ${f(i1)}.`);
      else L.push('A LM fica onde está.');
    } else if (!perto(p0.ibar, p1.ibar)) L.push(`O banco central muda o juro de ${f(p0.ibar)} para ${f(Math.max(0, p1.ibar))}: a LM horizontal se desloca.`);
    else L.push('O juro fixado pelo banco central fica onde está.');
  } else if (etapa === 'impacto') {
    L.push(`B: $Y = ${N(B.Y)}$ (o produto ainda não reagiu), $i = ${N(B.i)}$${c.regime === 'juro' ? `, moeda $= ${N(B.M)}$` : ''}.`);
  } else if (etapa === 'ajuste') {
    const dAut = isY(Z.i, p1) - isY(Z.i, p0);
    const semJuro = isY(A.i, p1) - A.Y;
    L.push(`Com o juro parado em ${f(A.i)}, o produto mudaria $k \\times \\Delta(\\text{gasto autônomo}) = ${N(semJuro)}$.`);
    if (!perto(Z.i, A.i)) L.push(`Como o juro ${Z.i > A.i ? 'sobe' : 'cai'} ${f(Math.abs(Z.i - A.i))}, o investimento ${Z.i > A.i ? 'cai' : 'sobe'} $a\\,|\\Delta i| = ${N(p1.aI * Math.abs(Z.i - A.i))}$ e o produto ${Z.i > A.i ? 'perde' : 'ganha'} $k \\times ${N(p1.aI * Math.abs(Z.i - A.i))} = ${N(k * p1.aI * Math.abs(Z.i - A.i))}$${Z.i > A.i ? ' (crowding out)' : ''}.`);
    L.push(`Variação final do produto: $\\Delta Y = ${N(Z.Y - A.Y)}$${perto(dAut, 0) ? '' : ''}.`);
  } else if (etapa === 'equilibrio') {
    const T = c.tabela;
    L.push(`Z: $Y = ${N(Z.Y)}$ (${T.Y}), $i = ${N(Z.i)}$ (${T.i}), moeda $= ${N(Z.M)}$ (${T.M}).`);
    L.push(`Consumo ${T.C} e investimento ${T.I}.`);
  }
  return L;
}

function tabelaISLM(c) {
  const T = c.tabela;
  const linhas = [['Y', 'Produto (Y)'], ['i', 'Juro (i = r)'], ['M', 'Oferta de moeda'], ['C', 'Consumo'], ['I', 'Investimento']].map(([k, nome]) => `<tr><th scope="row">${nome}</th><td class="seta">${T[k]}</td></tr>`);
  return `<div class="tabela-rolagem"><table>
    <caption class="texto-suave pequeno" style="caption-side: bottom; text-align: left; padding-top: 6px">Z contra A, com preços dados. Os sinais vêm do modelo.</caption>
    <thead><tr><th>Variável</th><th>Novo equilíbrio (Z)</th></tr></thead><tbody>${linhas.join('')}</tbody></table></div>`;
}

function comparacao(def, sinal) {
  const regimes = def.regimes ?? ['moeda', 'juro'];
  const linhas = regimes.map((r) => {
    const c = resolverISLM(def, sinal, r);
    return `<tr><th scope="row">${escapar(NOME_REGIME[r])}</th><td>${f(c.Z.Y - c.A.Y)}</td><td>${f(c.Z.i - c.A.i)}</td><td>${f(c.Z.M - c.A.M)}</td></tr>`;
  });
  return `<div class="tabela-rolagem"><table>
    <caption class="texto-suave pequeno" style="caption-side: bottom; text-align: left; padding-top: 6px">Variações de Z contra A nos dois regimes, calculadas pelo modelo (C&S 2006, cap. 3, seção 3.1).</caption>
    <thead><tr><th>Regime</th><th>ΔY</th><th>Δi</th><th>ΔM</th></tr></thead><tbody>${linhas.join('')}</tbody></table></div>`;
}

/** Estado das variáveis em cada etapa: B é o ajuste imediato do mercado monetário; Z, o novo equilíbrio. */
export function estadoEtapaISLM(id, c) {
  const { A, B, tabela: T } = c;
  if (id === 'partida' || id === 'diagnostico') return { ponto: 'A', valores: { Y: '=', i: '=', M: '=' } };
  if (id === 'impacto') return { ponto: 'B', valores: { Y: sentido(B.Y, A.Y), i: sentido(B.i, A.i), M: sentido(B.M, A.M) } };
  if (id === 'ajuste') return { ponto: 'Z', legenda: 'a caminho de Z', valores: T };
  return { ponto: 'Z', valores: T };
}

function placarISLM(c, k) {
  const linhas = [['Y', 'Produto (Y)'], ['i', 'Juro (i = r)'], ['M', 'Oferta de moeda']];
  const agora = estadoEtapaISLM(ETAPAS_ISLM[k].id, c);
  const antes = k > 0 ? estadoEtapaISLM(ETAPAS_ISLM[k - 1].id, c).valores : null;
  return placar({ pontos: ['A', 'B', 'Z'], ponto: agora.ponto, legenda: agora.legenda ?? 'sentido de cada variável em relação a A', linhas, atual: agora.valores, anterior: antes, clicaveis: DICAS_PLACAR_ISLM });
}

/** Aba sugerida em cada etapa. */
const SUGESTAO_ISLM = { diagnostico: { aba: 'cruz' }, impacto: { aba: 'moeda' }, ajuste: { aba: 'cruz' } };

/** O que cada ficha do placar abre: o produto na cruz keynesiana, o juro e a moeda no mercado monetário. */
const ALVOS_PLACAR_ISLM = { Y: { aba: 'cruz' }, i: { aba: 'moeda' }, M: { aba: 'moeda' } };
const DICAS_PLACAR_ISLM = { Y: 'Ver na cruz keynesiana', i: 'Ver no mercado monetário', M: 'Ver no mercado monetário' };

function lista(itens) {
  if (!itens || !itens.length) return '';
  return `<ul class="lista-compacta">${itens.map((i) => `<li>${md(i).replace(/^<p>|<\/p>$/g, '')}</li>`).join('')}</ul>`;
}

function opcoesSelect(dados) {
  return dados.indiceISLM.grupos
    .map((g) => `<optgroup label="${escapar(g.nome)}">${g.choques
      .flatMap((id) => {
        const d = dados.choquesISLM.get(id);
        return d ? ['+', '-'].filter((s) => d.sinais?.[s]).map((s) => `<option value="${id}|${s}">${escapar(d.sinais[s].nome)}</option>`) : [];
      })
      .join('')}</optgroup>`)
    .join('');
}

export async function render(main, params, dados, cabecalho) {
  const primeiro = dados.indiceISLM.grupos[0].choques[0];
  const estado = {
    id: dados.choquesISLM.has(params.get('c')) ? params.get('c') : primeiro,
    sinal: params.get('s') === 'neg' ? '-' : '+',
    regime: params.get('r') === 'juro' ? 'juro' : 'moeda',
    etapa: Math.min(Math.max(parseInt(params.get('e') ?? '0', 10) || 0, 0), ETAPAS_ISLM.length - 1),
  };
  main.innerHTML = `
    ${cabecalho}
    <div class="controles">
      <div class="controle"><label for="sel-choque">Choque ou política</label><select id="sel-choque">${opcoesSelect(dados)}</select></div>
      <div class="controle"><span class="rotulo" id="rot-regime">Banco central</span><div class="segmentado" role="group" aria-labelledby="rot-regime">
        <button type="button" data-regime="moeda">Fixa a moeda (LM)</button><button type="button" data-regime="juro">Fixa o juro</button></div></div>
    </div>
    <div id="aviso-choque"></div>
    <div id="faixa-choque"></div>
    <nav class="trilha" id="etapas" aria-label="Etapas"></nav>
    <div class="barra-etapa" id="barra-etapa">
      <div id="placar"></div>
      <nav class="etapa-nav" id="nav-etapas" aria-label="Navegação entre etapas"></nav>
    </div>
    <div class="passo-grade">
      <div class="coluna-figura">
        <div class="abas-figura" id="abas-figura" role="tablist" aria-label="Figuras"></div>
        <figure class="figura" id="fig-principal"></figure>
      </div>
      <div class="coluna-texto">
        <section class="cartao etapa-cartao" id="cartao" aria-live="polite"></section>
      </div>
    </div>
    <div class="blocos-resultado" id="resultado"></div>`;
  const sel = main.querySelector('#sel-choque');
  sel.value = `${estado.id}|${estado.sinal}`;
  const atualizar = () => desenhar(main, dados, estado);
  sel.addEventListener('change', () => {
    const [id, s] = sel.value.split('|');
    Object.assign(estado, { id, sinal: s, etapa: 0 });
    atualizar();
  });
  main.querySelectorAll('[data-regime]').forEach((b) => b.addEventListener('click', () => { estado.regime = b.dataset.regime; atualizar(); }));
  main.addEventListener('keydown', (ev) => {
    if (ev.target.closest('select, input, textarea')) return;
    if (ev.key === 'ArrowRight' && estado.etapa < ETAPAS_ISLM.length - 1) {
      estado.etapa++;
      atualizar();
    } else if (ev.key === 'ArrowLeft' && estado.etapa > 0) {
      estado.etapa--;
      atualizar();
    }
  });
  atualizar();
}

function desenhar(main, dados, estado) {
  const def = dados.choquesISLM.get(estado.id);
  const regimes = def.regimes ?? ['moeda', 'juro'];
  if (!regimes.includes(estado.regime)) estado.regime = regimes[0];
  main.querySelectorAll('[data-regime]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.regime === estado.regime));
    b.disabled = !regimes.includes(b.dataset.regime);
  });
  const c = resolverISLM(def, estado.sinal, estado.regime);
  const cond = condicoesISLM(estado.regime, c);
  const ad = (t) => adaptar(t, cond);
  const adLista = (itens) => (itens ?? []).map(ad).filter((t) => t && t.trim());
  main.querySelector('#aviso-choque').innerHTML = def.aviso ? `<div class="aviso-caixa">${md(ad(def.aviso))}</div>` : '';
  const etapa = ETAPAS_ISLM[estado.etapa];
  const vis = visibilidadeISLM(etapa.id);
  gravarRota('passo', { m: 'islm', c: estado.id, s: estado.sinal === '-' ? 'neg' : 'pos', r: estado.regime, e: String(estado.etapa) });


  const sinal = def.sinais[estado.sinal];
  main.querySelector('#faixa-choque').innerHTML = faixaChoque(sinal.nome, NOME_REGIME[estado.regime], sinal.gatilho && `**Gatilho:** ${ad(sinal.gatilho)}`);
  const ol = main.querySelector('#etapas');
  ol.innerHTML = trilha(ETAPAS_ISLM, estado.etapa);
  ligarTrilha(ol, (k) => {
    estado.etapa = k;
    desenhar(main, dados, estado);
    main.querySelector('#cartao').focus?.({ preventScroll: true });
  });
  main.querySelector('#placar').innerHTML = placarISLM(c, estado.etapa);
  const texto = textoEtapaISLM(def, estado.sinal, etapa.id, estado.regime, cond);
  const conf = fatosISLM(etapa.id, c);
  const cartao = main.querySelector('#cartao');
  cartao.setAttribute('tabindex', '-1');
  cartao.innerHTML = `
    ${cabecalhoEtapa(ETAPAS_ISLM, estado.etapa)}
    <div>${md(texto)}</div>
    ${etapa.id === 'politica' ? `<h3>Os dois regimes lado a lado</h3>${comparacao(def, estado.sinal)}` : ''}
    ${conferencia(conf)}`;
  ligarConferencia(cartao);

  ligarNavegacao(main, ETAPAS_ISLM, estado, () => desenhar(main, dados, estado));

  // figuras em abas sobre o diagrama preso; a aba sugerida depende da etapa
  const sug = SUGESTAO_ISLM[etapa.id] ?? { aba: 'principal' };
  const construir = () => [
    ['principal', 'IS-LM', `${figuraISLM(c, vis)}<figcaption>Diagrama IS-LM, ${NOME_REGIME[estado.regime]}. Curvas tracejadas: posição anterior. Seta laranja: o mercado monetário se ajusta na hora (A para B) e o de bens devagar (B para Z), como na Fig. 2.5 de 2006.</figcaption>`],
    ['moeda', 'Mercado monetário', `${figuraMercadoMonetario(c, vis)}<figcaption>Mercado monetário: demanda por moeda para cada renda e oferta ${estado.regime === 'moeda' ? 'vertical (moeda fixada)' : 'horizontal no juro fixado (moeda endógena)'}.</figcaption>`],
    ['cruz', 'Cruz keynesiana', `${figuraCruz(c, vis)}<figcaption>Cruz keynesiana: o mercado de bens equilibra onde a demanda planejada cruza a reta de 45 graus, com o juro de cada equilíbrio.</figcaption>`],
  ];
  mostrarFiguras(main, estado, sug.aba, construir);
  ligarPlacar(main, estado, ALVOS_PLACAR_ISLM, sug.aba, construir);

  const refs = def.refs ?? {};
  const nao = adLista(sinal.naoMuda);
  const ressalvas = adLista(sinal.ressalvas);
  const pegadinhas = adLista(sinal.pegadinhas);
  main.querySelector('#resultado').innerHTML = `
    <section class="cartao largo"><h2>Resultado (${NOME_REGIME[estado.regime]})</h2>${tabelaISLM(c)}</section>
    ${nao.length ? `<section class="cartao"><h2>O que não muda</h2>${lista(nao)}</section>` : ''}
    ${sinal.intuicao ? `<section class="cartao"><h2>Intuição</h2>${md(ad(sinal.intuicao))}</section>` : ''}
    ${ressalvas.length ? `<section class="cartao"><h2>Ressalvas</h2>${lista(ressalvas)}</section>` : ''}
    ${pegadinhas.length ? `<section class="cartao"><h2>Pegadinhas</h2>${lista(pegadinhas)}</section>` : ''}
    ${def.espelho ? `<section class="cartao"><h2>O outro sentido</h2>${md(ad(def.espelho))}</section>` : ''}
    <section class="cartao"><h2>Referências</h2>${lista([refs.cs2006 && `C&S 2006: ${refs.cs2006}`, refs.cs2024 && `C&S 2024: ${refs.cs2024}`].filter(Boolean))}
      ${def.questoes?.length ? `<h3>Exercícios do livro</h3>${lista(def.questoes)}` : ''}</section>`;
}
