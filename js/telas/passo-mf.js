// Passo a passo do Mundell-Fleming (curto prazo, preços dados): ISXM-LM, PDJ e y_BT, com câmbio fixo ou flexível.

import { md, num, pct, escapar } from '../texto.js';
import { resolverMF, btMF, yBTmf, isxmY, lmY } from '../modelo.js';
import { figuraISXMLM, figuraPDJ, figuraSeriesMF, trilha as trilhaMF, visibilidadeMF, pontosMF, horizonteMF } from '../figuras-mf.js';
import { adaptar } from './passo.js';
import { gravarRota } from '../rota.js';
import { ligarNavegacao, mostrarFiguras, ligarPlacar, serieEmDestaque, nomeVar, faixaChoque, trilha, ligarTrilha, placar, cabecalhoEtapa, conferencia, ligarConferencia, navegacao, sentido } from './passo-comum.js';

export const ETAPAS_MF = [
  { id: 'partida', titulo: 'Ponto de partida', fase: 'Antes do choque' },
  { id: 'diagnostico', titulo: 'Diagnóstico', fase: 'Antes do choque' },
  { id: 'impacto', titulo: 'Impacto no juro', fase: 'Impacto' },
  { id: 'cambio', titulo: 'Mercado de câmbio', fase: 'Impacto' },
  { id: 'ajuste', titulo: 'Ajuste', fase: 'Ajuste' },
  { id: 'equilibrio', titulo: 'Novo equilíbrio', fase: 'Ajuste' },
  { id: 'politica', titulo: 'Política e variações', fase: 'Política' },
];

const NOME_REGIME = { fixo: 'câmbio fixo', flexivel: 'câmbio flexível' };
const seta = (s) => (s === '↑' ? '↑' : s === '↓' ? '↓' : '=');
const perto = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
const ref = (p) => p.istar + p.rho;
/** Número e porcentagem para usar dentro de $...$ (no TeX, % abre comentário e a vírgula ganha espaço). */
const N = (x, casas) => num(x, casas).replace(/,/g, '{,}');
const P = (x) => pct(x).replace(/,/g, '{,}').replace('%', '\\%');

/** Opções do modelo que os textos podem testar com a marcação [[...|...]]. */
export function condicoesMF(regime, c) {
  const s = new Set([regime]);
  if (!c || c.indisponivel) return s;
  s.add(c.opcoes.expectativas);
  s.add(c.opcoes.rigidez ? 'rigidez' : 'sem-rigidez');
  s.add({ valida: 'ml-valida', falha: 'ml-falha', curvaJ: 'curva-j' }[c.opcoes.ml]);
  s.add(c.colapso ? 'colapso' : 'sem-colapso');
  s.add(c.overshooting ? 'overshooting' : 'sem-overshooting');
  return s;
}

/** Texto de uma etapa (string ou objeto por regime), com os casos de expectativas racionais gerados a partir do modelo quando o arquivo de dados não traz um texto próprio. */
export function textoEtapaMF(def, sinal, etapa, regime, cond, c) {
  const doSinal = def.sinais?.[sinal]?.etapas?.[etapa];
  const comum = def.comum?.etapas?.[etapa];
  const v = doSinal ?? comum;
  let t = v === undefined || v === null ? '' : typeof v === 'string' ? v : v[regime] ?? v.ambos ?? '';
  const racionais = regime === 'flexivel' && c?.opcoes?.expectativas === 'racionais' && !c.colapso;
  if (racionais && ['impacto', 'cambio', 'ajuste'].includes(etapa) && !t.includes('[[racionais')) t = textoRacional(etapa, c);
  return adaptar(t, cond);
}

/** Textos dos casos com expectativas racionais (C&S 2006, Fig. 9.11b e pp. 323-324), montados com os números do modelo. */
function textoRacional(etapa, c) {
  const { A, B, Z } = pontosMF(c);
  const dirZ = Z.e > A.e ? 'deprecia' : 'aprecia';
  if (!c.opcoes.rigidez || !B) {
    if (etapa === 'impacto') return 'Com expectativas racionais e sem rigidez no mercado de bens, a economia vai direto de A para Z (C&S 2006, Fig. 9.11b). Os agentes entendem o choque, passam a esperar o câmbio do novo equilíbrio e o produto se ajusta no mesmo período. Não existe ponto intermediário.';
    if (etapa === 'cambio') return perto(Z.e, A.e) ? 'O câmbio fica onde está: o novo equilíbrio tem o mesmo câmbio do inicial.' : `O câmbio ${dirZ} de uma vez, de $e_0 = ${N(A.e, 3)}$ para $e_Z = ${N(Z.e, 3)}$. Como a expectativa já é $e_Z$, a PDJ vale com $i = i^* + \\rho$ desde o primeiro momento: não há expectativa de variação cambial a ser compensada pelo juro.`;
    return 'Não há ajuste gradual: as etapas B, C, ... do caso com expectativas graduais desaparecem.\nCondição: expectativas racionais e preços e quantidades que se ajustam na hora.';
  }
  const iB = B.i;
  const subiu = iB > ref(c.p1) + 1e-9;
  const caiu = iB < ref(c.p1) - 1e-9;
  if (etapa === 'impacto') {
    if (!subiu && !caiu) return 'O produto demora a reagir (rigidez no mercado de bens), mas o juro fica em $i = i^* + \\rho$, porque a LM não se move e o produto ainda é o inicial. Com a expectativa já em $e_Z$, nada obriga o câmbio a ir além do novo equilíbrio.';
    return `O produto demora a reagir (rigidez no mercado de bens), então no primeiro momento y fica em $y_0$. Com o produto parado, o juro sai da LM vigente: $i_B = ${P(iB)}$, ${subiu ? 'acima' : 'abaixo'} de $i^* + \\rho = ${P(ref(c.p1))}$. Os agentes já esperam o câmbio de Z.\n- produto parado + LM vigente -> i ${subiu ? '↑' : '↓'}`;
  }
  if (etapa === 'cambio') {
    if (!c.overshooting) return `O câmbio salta direto para $e_Z = ${N(Z.e, 3)}$, sem ir além dele: com o juro em $i^* + \\rho$, a PDJ só é satisfeita com o câmbio esperado.`;
    return `Pela PDJ, com o juro ${subiu ? 'acima' : 'abaixo'} de $i^* + \\rho$, os investidores só ficam satisfeitos se esperarem ${subiu ? 'depreciação' : 'apreciação'} daqui em diante. Como a expectativa é $e_Z$, o câmbio de hoje precisa ir além de $e_Z$:\n$$e_B = \\frac{e_Z}{1 + i_B - i^* - \\rho} = \\frac{${N(Z.e, 3)}}{1 + ${N(iB, 4)} - ${N(ref(c.p1), 4)}} = ${N(B.e, 3)}$$\nÉ o overshooting do câmbio (C&S 2006, pp. 323-324).\n- i ${subiu ? '↑' : '↓'} -> e salta além de e_Z -> espera-se ${subiu ? 'depreciação' : 'apreciação'} que compensa o diferencial de juros`;
  }
  return `Com o tempo, o câmbio ${B.e > Z.e ? 'depreciado' : 'apreciado'} além do equilíbrio move a ISXM, o produto caminha de $y_0$ para $y_Z = ${N(Z.y, 1)}$, o juro volta a $i^* + \\rho$ e o câmbio retorna de $e_B = ${N(B.e, 3)}$ para $e_Z = ${N(Z.e, 3)}$.\nCondição: o câmbio se move ${B.e > Z.e ? 'para baixo' : 'para cima'} durante o ajuste, ao contrário do salto inicial.`;
}

function descreverCurvas(c) {
  const { p0, p1, A } = c;
  const L = [];
  const iA = A.i;
  const yIS0 = isxmY(iA, A.e, p0);
  const yIS1 = isxmY(iA, c.regimeEfetivo === 'fixo' ? p1.ebar : A.e, p1);
  if (!perto(yIS0, yIS1, 1e-9)) L.push(`A ISXM se desloca para a ${yIS1 > yIS0 ? 'direita' : 'esquerda'}: com $i = ${P(iA)}$, o produto que equilibra o mercado de bens passa de ${num(yIS0, 1)} para ${num(yIS1, 1)}.`);
  else L.push('A ISXM fica onde está.');
  const yLM0 = lmY(iA, p0);
  const yLM1 = lmY(iA, p1);
  if (!perto(yLM0, yLM1, 1e-9)) L.push(`A LM se desloca para a ${yLM1 > yLM0 ? 'direita' : 'esquerda'}: com $i = ${P(iA)}$, o produto que equilibra o mercado monetário passa de ${num(yLM0, 1)} para ${num(yLM1, 1)}.`);
  else L.push('A LM fica onde está.');
  if (!perto(ref(p0), ref(p1), 1e-9)) L.push(`A reta $i = i^* + \\rho$ ${ref(p1) > ref(p0) ? 'sobe' : 'desce'} de ${pct(ref(p0))} para ${pct(ref(p1))}; no diagrama da PDJ, a curva se desloca junto.`);
  if (!perto(p0.eE, p1.eE, 1e-9) && c.expectativaExogena) L.push(`O câmbio esperado passa de ${num(p0.eE, 3)} para ${num(p1.eE, 3)}: a PDJ se desloca ${p1.eE > p0.eE ? 'para cima' : 'para baixo'} (para cada câmbio de hoje, o retorno esperado dos títulos externos ${p1.eE > p0.eE ? 'sobe' : 'cai'}).`);
  const bt0 = yBTmf(A.e, p0);
  const bt1 = yBTmf(c.regimeEfetivo === 'fixo' ? p1.ebar : A.e, p1);
  if (!perto(bt0, bt1, 1e-9)) L.push(`A reta $y_{BT}$ vai de ${num(bt0, 1)} para ${num(bt1, 1)}.`);
  return L;
}

/** Conferência numérica de cada etapa. */
export function fatosMF(etapa, c) {
  const L = [];
  const { p0, p1, A, Z } = c;
  const { B, C } = pontosMF(c);
  const fixo = c.regime === 'fixo';
  if (etapa === 'partida') {
    L.push(`A: $y = ${N(A.y, 1)}$, $i = ${P(A.i)}$, $e = ${N(A.e, 3)}$ (com $P = P^* = 1$, o câmbio real é igual ao nominal).`);
    L.push(`LM: $M/P = l_y\\,y - l_i\\,i = ${N(p0.ly, 2)} \\times ${N(A.y, 1)} - ${N(p0.li, 0)} \\times ${N(A.i, 3)} = ${N(p0.M, 1)}$.`);
    L.push(`PDJ: $i = i^* + \\rho + (e^E - e)/e = ${P(p0.istar)} + ${P(p0.rho)} + 0$; o câmbio esperado é o atual.`);
    L.push(`$y_{BT}(e_0) = ${N(yBTmf(A.e, p0), 1)}$: o saldo comercial em A é ${num(btMF(A.y, A.e, p0), 2)}. Reservas do banco central: ${num(p0.R0, 1)}.`);
  } else if (etapa === 'diagnostico') {
    L.push(...descreverCurvas(c));
  } else if (etapa === 'impacto') {
    if (!B) L.push('A economia vai direto de A para Z, sem ponto intermediário.');
    else {
      const sobre = ref(p1);
      L.push(`B: $y = ${N(B.y, 1)}$, $i = ${P(B.i)}$${fixo ? '' : `, $e = ${N(B.e, 3)}$`}.`);
      if (B.i > sobre + 1e-9) L.push(`Em B, $i > i^* + \\rho = ${P(sobre)}$: os títulos domésticos rendem mais que os externos (ajustados pelo risco), e entra capital.`);
      else if (B.i < sobre - 1e-9) L.push(`Em B, $i < i^* + \\rho = ${P(sobre)}$: os títulos externos rendem mais, e sai capital.`);
      else L.push(`Em B, o juro está em $i^* + \\rho = ${P(sobre)}$.`);
      if (fixo && B.n !== undefined) L.push(`Curva J: no primeiro momento, o volume exportado e importado quase não reage; o efeito preço domina e o saldo comercial cai para ${num(btMF(B.y, B.e, p1, B.n), 2)}.`);
    }
    if (fixo && !perto(p1.eE, p1.ebar, 1e-9)) L.push(`Expectativa de ${p1.eE > p1.ebar ? 'desvalorização' : 'valorização'} da paridade: $(e^E - \\bar e)/\\bar e = ${P((p1.eE - p1.ebar) / p1.ebar)}$, que se soma a $i^* + \\rho$ na PDJ.`);
  } else if (etapa === 'cambio') {
    if (fixo && !c.colapso) {
      const dR = c.reservas.final - c.reservas.inicial;
      const dCred = p1.credito - p0.credito;
      if (c.esterilizacao) L.push(`Fluxo de divisas por período (saldo comercial + entrada de capital): ${num(c.esterilizacao.fluxo, 2)}. O banco central compensa cada variação de reservas com uma operação de títulos de mesmo valor e sinal oposto, e a moeda fica em ${num(p1.M, 1)}.`);
      else {
        L.push(`Variação de reservas: $\\Delta R = ${N(dR, 2)}$ (de ${num(c.reservas.inicial, 1)} para ${num(c.reservas.final, 1)}).`);
        L.push(`Oferta de moeda: $M = \\text{crédito} + R$ vai de ${num(p0.M, 1)} para ${num(Z.M, 1)}${dCred ? ` (o crédito doméstico mudou ${num(dCred, 1)} e as reservas, ${num(dR, 1)})` : ''}.`);
      }
    } else if (c.colapso) {
      L.push(`Para defender a paridade, o banco central precisaria vender mais reservas do que tem (${num(p0.R0, 1)}). As reservas se esgotam, a oferta de moeda cai para ${num(p1.M, 1)} e o câmbio passa a flutuar.`);
    } else if (B) {
      L.push(`$e_B = \\dfrac{e^E}{1 + i_B - i^* - \\rho} = \\dfrac{${N(B.eE ?? Z.e, 3)}}{1 + ${N(B.i, 4)} - ${N(ref(p1), 4)}} = ${N(B.e, 3)}$ (${B.e > A.e ? 'depreciação' : B.e < A.e ? 'apreciação' : 'sem variação'}).`);
    }
  } else if (etapa === 'ajuste') {
    const h = horizonteMF(c);
    if (C && !(B && perto(C.y, B.y) && perto(C.i, B.i) && perto(C.e, B.e))) L.push(`C: $y = ${N(C.y, 1)}$, $i = ${P(C.i)}$, $e = ${N(C.e, 3)}$.`);
    if (!fixo && c.opcoes.expectativas === 'graduais' && !perto(Z.e, A.e)) L.push(`A economia chega perto de Z (a 3% da distância total) em cerca de ${h} períodos.`);
    if (fixo && !c.esterilizacao && !c.colapso) L.push(`Ao fim da intervenção, $i = ${P(Z.i)}$ e a moeda é ${num(Z.M, 1)}.`);
    if (c.esterilizacao) {
      const R = c.caminho.map((q) => q.R);
      L.push(`Reservas ao longo dos períodos: ${R.slice(0, 6).map((r) => num(r, 1)).join(', ')}, ...${R.some((r) => r <= 0) ? ' Elas se esgotam: a esterilização deixa de ser possível.' : ''}`);
    }
  } else if (etapa === 'equilibrio') {
    const T = c.tabela;
    L.push(`Z: $y = ${N(Z.y, 1)}$ (${seta(T.y)}), $i = ${P(Z.i)}$ (${seta(T.i)}), $e = ${N(Z.e, 3)}$ (${seta(T.e)}).`);
    const bt = btMF(Z.y, Z.e, p1);
    const ybt = yBTmf(Z.e, p1);
    L.push(`$y_{BT}(e_Z) = ${N(ybt, 1)}$ e saldo comercial $= ${N(bt, 2)}$: ${T.saldo === 'zero' ? 'Z está sobre a reta $y_{BT}$' : T.saldo === 'déficit' ? 'Z está à direita de $y_{BT}$ (déficit)' : 'Z está à esquerda de $y_{BT}$ (superávit)'}.`);
    if (fixo) L.push(`Reservas ${seta(T.reservas)} (${num(c.reservas.final, 1)}) e oferta de moeda ${seta(T.moeda)} (${num(Z.M, 1)}).`);
    else L.push(`Oferta de moeda ${seta(T.moeda)} (${num(Z.M, 1)}); reservas paradas, porque o banco central não intervém.`);
    const saldos = (pt, p) => {
      const T = p.T0 + p.ty * pt.y;
      const cons = p.c0 + p.cy * (pt.y - T);
      const inv = p.a0 - p.a1 * pt.i;
      return { privado: pt.y - T - cons - inv, governo: T - p.g };
    };
    const s0 = saldos(A, p0);
    const s1 = saldos(Z, p1);
    L.push(`Saldos setoriais (privado + governo = ILE): em A, ${num(s0.privado, 2)} + (${num(s0.governo, 2)}) = ${num(btMF(A.y, A.e, p0), 2)}; em Z, ${num(s1.privado, 2)} + (${num(s1.governo, 2)}) = ${num(bt, 2)}.`);
  }
  return L;
}

const LINHAS = [
  ['y', 'Produto (y)'],
  ['i', 'Juro nominal (i)'],
  ['e', 'Câmbio (e = θ)'],
  ['saldo', 'Saldo comercial'],
  ['yBT', 'Produto de comércio equilibrado (y_BT)'],
  ['moeda', 'Oferta de moeda'],
  ['reservas', 'Reservas do BC'],
];

function sinaisImpacto(c) {
  const { A, B } = pontosMF(c);
  if (!B) return null;
  return { y: sentidoS(B.y, A.y), i: sentidoS(B.i, A.i), e: sentidoS(B.e, A.e), saldo: rotulo(btMF(B.y, B.e, c.p1, B.n)), yBT: sentidoS(yBTmf(B.e, c.p1), yBTmf(A.e, c.p0)), moeda: sentidoS(B.M, A.M), reservas: sentidoS(B.R, A.R) };
}
const sentidoS = (a, b) => (Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)) ? '=' : a > b ? '↑' : '↓');
const rotulo = (bt) => (Math.abs(bt) <= 1e-6 ? 'zero' : bt > 0 ? 'superávit' : 'déficit');

export function tabelaMF(c) {
  const T = c.tabela;
  const imp = sinaisImpacto(c);
  const linhas = LINHAS.filter(([k]) => !(c.regime === 'flexivel' && k === 'reservas')).map(([k, nome]) => `<tr><th scope="row">${nomeVar(nome)}</th><td class="seta">${escapar(imp ? imp[k] : T[k])}</td><td class="seta">${escapar(T[k])}</td></tr>`);
  return `<div class="tabela-rolagem"><table>
    <caption class="texto-suave pequeno" style="caption-side: bottom; text-align: left; padding-top: 6px">Impacto: ponto B contra A (${c.regime === 'fixo' ? 'antes de a intervenção mudar as reservas' : 'primeiro período'}). Novo equilíbrio: Z contra A. Preços e salários estão dados: este é o curto prazo do cap. 9. Os sinais vêm do modelo.</caption>
    <thead><tr><th>Variável</th><th>Impacto (B)</th><th>Novo equilíbrio (Z)</th></tr></thead>
    <tbody>${linhas.join('')}</tbody></table></div>`;
}

/** Tabela das variações do modelo: mobilidade de capital, Marshall-Lerner e expectativas. */
function variacoes(def, sinal, regime, base) {
  const casos = [
    ['Caso padrão (mobilidade perfeita, Marshall-Lerner vale)', {}],
    ['Mobilidade imperfeita de capital (curva BP)', { mobilidade: 'imperfeita' }],
    ['Mobilidade nula de capital (BT = 0)', { mobilidade: 'nula' }],
    ...(regime === 'fixo' ? [['Marshall-Lerner falha', { ml: 'falha' }]] : []),
  ];
  const linhas = casos.map(([nome, o]) => {
    const c = resolverMF(def, sinal, regime, { ...base, ...o });
    if (c.indisponivel) return '';
    const T = c.tabela;
    return `<tr><th scope="row">${nomeVar(nome)}</th><td class="seta">${T.y}</td><td class="seta">${T.i}</td><td class="seta">${T.e}</td><td>${escapar(T.saldo)}</td>${regime === 'fixo' ? `<td class="seta">${T.reservas}</td>` : ''}</tr>`;
  });
  return `<div class="tabela-rolagem"><table>
    <caption class="texto-suave pequeno" style="caption-side: bottom; text-align: left; padding-top: 6px">Z contra A em cada variação, calculado pelo modelo (C&S 2006, cap. 9, seção 6.2, para a mobilidade imperfeita, e seção 1.6, para Marshall-Lerner).</caption>
    <thead><tr><th>Variação</th><th>y</th><th>i</th><th>e</th><th>Saldo</th>${regime === 'fixo' ? '<th>Reservas</th>' : ''}</tr></thead>
    <tbody>${linhas.join('')}</tbody></table></div>`;
}

/** Estado das variáveis em cada etapa: o ponto da trajetória e o sentido de cada variável em relação a A. */
export function estadoEtapaMF(id, c) {
  const { A, B, C } = pontosMF(c);
  const T = c.tabela;
  const deP = (q) => ({ y: sentido(q.y, A.y), i: sentido(q.i, A.i), e: sentido(q.e, A.e), saldo: rotulo(btMF(q.y, q.e, c.p1, q.n)), moeda: sentido(q.M, A.M), reservas: sentido(q.R, A.R) });
  const Z = { y: T.y, i: T.i, e: T.e, saldo: T.saldo, moeda: T.moeda, reservas: T.reservas };
  if (id === 'partida' || id === 'diagnostico') return { ponto: 'A', valores: { y: '=', i: '=', e: '=', saldo: rotulo(btMF(A.y, A.e, c.p0)), moeda: '=', reservas: '=' } };
  if (id === 'impacto') return B ? { ponto: 'B', valores: deP(B) } : { ponto: 'Z', valores: Z };
  if (id === 'cambio') return C ? { ponto: 'C', valores: deP(C) } : B ? { ponto: 'B', valores: deP(B) } : { ponto: 'Z', valores: Z };
  if (id === 'ajuste') return { ponto: 'Z', legenda: 'a caminho de Z', valores: Z };
  return { ponto: 'Z', valores: Z };
}

function placarMF(c, k) {
  const { B, C } = pontosMF(c);
  const linhas = [['y', 'Produto (y)'], ['i', 'Juro (i)'], ['e', 'Câmbio (e)'], ['saldo', 'Saldo comercial'], ['moeda', 'Oferta de moeda'], ...(c.regime === 'fixo' ? [['reservas', 'Reservas do BC']] : [])];
  const agora = estadoEtapaMF(ETAPAS_MF[k].id, c);
  const antes = k > 0 ? estadoEtapaMF(ETAPAS_MF[k - 1].id, c).valores : null;
  return placar({ pontos: ['A', B && 'B', C && 'C', 'Z'].filter(Boolean), ponto: agora.ponto, legenda: agora.legenda ?? 'sentido de cada variável em relação a A', linhas, atual: agora.valores, anterior: antes, clicaveis: DICAS_PLACAR_MF });
}

/** Aba sugerida em cada etapa e, nas séries, a variável em destaque. */
const SUGESTAO_MF = { diagnostico: { aba: 'pdj' }, impacto: { aba: 'pdj' }, ajuste: { aba: 'series', serie: 'y' }, equilibrio: { aba: 'series', serie: 'bt' } };

/** O que cada ficha do placar abre. */
const ALVOS_PLACAR_MF = { y: { aba: 'series', serie: 'y' }, i: { aba: 'series', serie: 'i' }, e: { aba: 'series', serie: 'e' }, saldo: { aba: 'series', serie: 'bt' }, reservas: { aba: 'series', serie: 'R' } };
const DICAS_PLACAR_MF = Object.fromEntries(Object.keys(ALVOS_PLACAR_MF).map((k) => [k, 'Ver esta variável nas séries no tempo']));

function lista(itens) {
  if (!itens || !itens.length) return '';
  return `<ul class="lista-compacta">${itens.map((i) => `<li>${md(i).replace(/^<p>|<\/p>$/g, '')}</li>`).join('')}</ul>`;
}

function opcoesSelect(dados) {
  return dados.indiceMF.grupos
    .map((g) => {
      const ops = g.choques
        .flatMap((id) => {
          const d = dados.choquesMF.get(id);
          if (!d) return [];
          return ['+', '-'].filter((s) => d.sinais?.[s]).map((s) => `<option value="${id}|${s}">${escapar(d.sinais[s].nome)}</option>`);
        })
        .join('');
      return `<optgroup label="${escapar(g.nome)}">${ops}</optgroup>`;
    })
    .join('');
}

const segmento = (nome, rotuloGrupo, opcoes) => `<div class="controle"><span class="rotulo" id="rot-${nome}">${escapar(rotuloGrupo)}</span><div class="segmentado" role="group" aria-labelledby="rot-${nome}">${opcoes.map(([v, t]) => `<button type="button" data-${nome}="${v}">${escapar(t)}</button>`).join('')}</div></div>`;

export async function render(main, params, dados, cabecalho) {
  const primeiro = dados.indiceMF.grupos[0].choques[0];
  const estado = {
    id: dados.choquesMF.has(params.get('c')) ? params.get('c') : primeiro,
    sinal: params.get('s') === 'neg' ? '-' : '+',
    regime: params.get('r') === 'flexivel' ? 'flexivel' : 'fixo',
    etapa: Math.min(Math.max(parseInt(params.get('e') ?? '0', 10) || 0, 0), ETAPAS_MF.length - 1),
    expectativas: params.get('x') === 'racionais' ? 'racionais' : 'graduais',
    rigidez: params.get('rg') !== '0',
    ml: ['curvaJ', 'falha'].includes(params.get('ml')) ? params.get('ml') : 'valida',
    reservas: params.has('R') ? parseFloat(params.get('R')) : undefined,
  };
  main.innerHTML = `
    ${cabecalho}
    <div class="controles">
      <div class="controle"><label for="sel-choque">Choque ou política</label><select id="sel-choque">${opcoesSelect(dados)}</select></div>
      ${segmento('regime', 'Regime cambial', [['fixo', 'Fixo'], ['flexivel', 'Flexível']])}
      ${segmento('expectativas', 'Expectativas cambiais', [['graduais', 'Graduais'], ['racionais', 'Racionais']])}
      ${segmento('rigidez', 'Mercado de bens', [['1', 'Com rigidez'], ['0', 'Sem rigidez']])}
      ${segmento('ml', 'Marshall-Lerner', [['valida', 'Vale'], ['curvaJ', 'Curva J'], ['falha', 'Falha']])}
      <div class="controle" id="controles-extra"></div>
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
    Object.assign(estado, { id, sinal: s, etapa: 0, reservas: undefined });
    atualizar();
  });
  const liga = (nome, f) => main.querySelectorAll(`[data-${nome}]`).forEach((b) => b.addEventListener('click', () => { f(b.dataset[nome]); atualizar(); }));
  liga('regime', (v) => (estado.regime = v));
  liga('expectativas', (v) => (estado.expectativas = v));
  liga('rigidez', (v) => (estado.rigidez = v === '1'));
  liga('ml', (v) => (estado.ml = v));
  main.addEventListener('keydown', (ev) => {
    if (ev.target.closest('select, input, textarea')) return;
    if (ev.key === 'ArrowRight' && estado.etapa < ETAPAS_MF.length - 1) {
      estado.etapa++;
      atualizar();
    } else if (ev.key === 'ArrowLeft' && estado.etapa > 0) {
      estado.etapa--;
      atualizar();
    }
  });
  atualizar();
}

function marcar(main, nome, valor, desativados = []) {
  main.querySelectorAll(`[data-${nome}]`).forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset[nome] === valor));
    b.disabled = desativados.includes(b.dataset[nome]);
  });
}

function desenhar(main, dados, estado) {
  const def = dados.choquesMF.get(estado.id);
  const regimes = def.regimes ?? ['fixo', 'flexivel'];
  if (!regimes.includes(estado.regime)) estado.regime = regimes[0];
  // com câmbio flexível, Marshall-Lerner falhando torna o ajuste instável; no fixo crível, as expectativas cambiais não mudam o caminho
  if (estado.regime === 'flexivel' && estado.ml === 'falha') estado.ml = 'valida';
  const flex = estado.regime === 'flexivel';
  marcar(main, 'regime', estado.regime, ['fixo', 'flexivel'].filter((r) => !regimes.includes(r)));
  marcar(main, 'expectativas', estado.expectativas, flex ? [] : ['graduais', 'racionais']);
  marcar(main, 'rigidez', estado.rigidez ? '1' : '0', flex && estado.expectativas === 'racionais' ? [] : ['1', '0']);
  marcar(main, 'ml', estado.ml, flex ? ['falha'] : []);

  const extra = main.querySelector('#controles-extra');
  const ctrl = (def.controles ?? []).find((k) => k.tipo === 'reservas');
  if (ctrl && estado.regime === 'fixo') {
    const v = estado.reservas ?? ctrl.padrao;
    extra.innerHTML = `<div class="deslizante" style="min-width: 240px"><label for="ctl-R">${escapar(ctrl.rotulo)}</label><input type="range" id="ctl-R" min="${ctrl.min}" max="${ctrl.max}" step="${ctrl.passo}" value="${v}" /><output for="ctl-R">${num(v, 0)}</output></div>`;
    const inp = extra.querySelector('input');
    inp.addEventListener('input', () => {
      estado.reservas = parseFloat(inp.value);
      extra.querySelector('output').textContent = num(estado.reservas, 0);
      desenhar(main, dados, estado);
    });
  } else extra.innerHTML = '';

  const opcoes = { expectativas: flex ? estado.expectativas : 'graduais', rigidez: estado.rigidez, ml: estado.ml };
  if (ctrl && estado.regime === 'fixo') opcoes.reservas = estado.reservas ?? ctrl.padrao;
  const c = resolverMF(def, estado.sinal, estado.regime, opcoes);
  const aviso = main.querySelector('#aviso-choque');
  if (c.indisponivel) {
    aviso.innerHTML = `<div class="aviso-caixa">${md(def.indisponivel?.[estado.regime] ?? 'Este caso fica fora do regime escolhido.')}</div>`;
    return;
  }
  const cond = condicoesMF(estado.regime, c);
  const ad = (t) => adaptar(t, cond);
  const adLista = (itens) => (itens ?? []).map(ad).filter((t) => t && t.trim());
  const avisos = [];
  if (def.aviso) avisos.push(ad(def.aviso));
  aviso.innerHTML = avisos.length ? `<div class="aviso-caixa">${avisos.map((a) => md(a)).join('')}</div>` : '';

  const etapa = ETAPAS_MF[estado.etapa];
  const vis = visibilidadeMF(etapa.id);
  gravarRota('passo', {
    m: 'mf', c: estado.id, s: estado.sinal === '-' ? 'neg' : 'pos', r: estado.regime, e: String(estado.etapa),
    ...(flex && estado.expectativas === 'racionais' ? { x: 'racionais', ...(estado.rigidez ? {} : { rg: '0' }) } : {}),
    ...(estado.ml !== 'valida' ? { ml: estado.ml } : {}),
    ...(estado.reservas !== undefined ? { R: String(estado.reservas) } : {}),
  });


  const sinal = def.sinais[estado.sinal];
  const nomeRegime = c.colapso ? 'câmbio fixo que passa a flutuar' : NOME_REGIME[estado.regime];
  main.querySelector('#faixa-choque').innerHTML = faixaChoque(sinal.nome, nomeRegime, sinal.gatilho && `**Gatilho:** ${ad(sinal.gatilho)}`);
  const ol = main.querySelector('#etapas');
  ol.innerHTML = trilha(ETAPAS_MF, estado.etapa);
  ligarTrilha(ol, (k) => {
    estado.etapa = k;
    desenhar(main, dados, estado);
    main.querySelector('#cartao').focus?.({ preventScroll: true });
  });
  main.querySelector('#placar').innerHTML = placarMF(c, estado.etapa);
  const legenda = (t) => md(t).replace(/^<p>|<\/p>$/g, '');

  const texto = textoEtapaMF(def, estado.sinal, etapa.id, estado.regime, cond, c);
  const conf = fatosMF(etapa.id, c);
  const cartao = main.querySelector('#cartao');
  cartao.setAttribute('tabindex', '-1');
  cartao.innerHTML = `
    ${cabecalhoEtapa(ETAPAS_MF, estado.etapa)}
    <div>${md(texto)}</div>
    ${etapa.id === 'politica' ? `<h3>Variações do modelo</h3>${variacoes(def, estado.sinal, estado.regime, opcoes)}` : ''}
    ${conferencia(conf)}`;
  ligarConferencia(cartao);

  ligarNavegacao(main, ETAPAS_MF, estado, () => desenhar(main, dados, estado));

  const fixo = estado.regime === 'fixo' && !c.colapso;
  // figuras em abas sobre o diagrama preso; a série em destaque e a aba sugerida dependem da etapa
  const { B: pB, C: pC } = pontosMF(c);
  const Tm = trilhaMF(c).length - 1;
  const momentos = { partida: [0, 0], diagnostico: [0, 0], impacto: pB ? [1, 1] : [Tm, Tm], cambio: pC ? [2, 2] : pB ? [1, 1] : [Tm, Tm], ajuste: [pC ? 2 : 1, Tm], equilibrio: [Tm, Tm], politica: [Tm, Tm] };
  const pontoAtual = estadoEtapaMF(etapa.id, c).ponto;
  const marcos = [{ t: 0, rotulo: 'A' }, pB && { t: 1, rotulo: 'B' }, pC && { t: 2, rotulo: 'C' }, { t: Tm, rotulo: 'Z' }].filter(Boolean).map((m) => ({ ...m, atual: m.rotulo === pontoAtual }));
  const sug = etapa.id === 'cambio' ? { aba: 'series', serie: estado.regime === 'fixo' ? 'R' : 'e' } : SUGESTAO_MF[etapa.id] ?? { aba: 'principal' };
  const construir = () => [
    ['principal', 'ISXM-LM', `${figuraISXMLM(c, vis)}<figcaption>${legenda(`Diagrama ISXM-LM, ${nomeRegime}. Reta horizontal: $i = i^* + \\rho$; reta vertical: produto com comércio equilibrado ($y_{BT}$). Curvas tracejadas: posição anterior. Seta laranja: trajetória da economia.`)}</figcaption>`],
    ['pdj', 'PDJ', `${figuraPDJ(c, vis)}<figcaption>${legenda(`PDJ no plano (e, i): $i = i^* + \\rho + (e^E - e)/e$. Acima da curva entra capital; abaixo, sai.${fixo ? ' Reta pontilhada: a paridade.' : ''}`)}</figcaption>`],
    ['series', 'Séries no tempo', `${figuraSeriesMF(c, vis, { momento: momentos[etapa.id], marcos, destaque: serieEmDestaque(estado, sug.serie) })}<figcaption>Cada painel é uma variável, no mesmo eixo de tempo; as linhas tracejadas são os valores que ela assume, com os nomes usados nos diagramas (índice 0 em A; os demais, a letra do ponto). As letras são os pontos do diagrama ISXM-LM, e a faixa laranja marca o momento desta etapa.</figcaption>`],
  ];
  mostrarFiguras(main, estado, sug.aba, construir);
  ligarPlacar(main, estado, ALVOS_PLACAR_MF, sug.aba, construir);

  const nao = adLista(sinal.naoMuda);
  const ressalvas = adLista(sinal.ressalvas);
  const pegadinhas = adLista(sinal.pegadinhas);
  const refs = def.refs ?? {};
  main.querySelector('#resultado').innerHTML = `
    <section class="cartao largo"><h2>Resultado (${nomeRegime})</h2>${tabelaMF(c)}</section>
    ${nao.length ? `<section class="cartao"><h2>O que não muda</h2>${lista(nao)}</section>` : ''}
    ${sinal.intuicao ? `<section class="cartao"><h2>Intuição</h2>${md(ad(sinal.intuicao))}</section>` : ''}
    ${ressalvas.length ? `<section class="cartao"><h2>Ressalvas</h2>${lista(ressalvas)}</section>` : ''}
    ${pegadinhas.length ? `<section class="cartao"><h2>Pegadinhas</h2>${lista(pegadinhas)}</section>` : ''}
    ${def.espelho ? `<section class="cartao"><h2>O outro sentido</h2>${md(ad(def.espelho))}</section>` : ''}
    <section class="cartao"><h2>Referências</h2>${lista([refs.cs2006 && `C&S 2006: ${refs.cs2006}`, refs.cs2024 && `C&S 2024: ${refs.cs2024}`].filter(Boolean))}
      ${def.questoes?.length ? `<h3>Exercícios do livro</h3>${lista(def.questoes)}` : ''}</section>`;
}
