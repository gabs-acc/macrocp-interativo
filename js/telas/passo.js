// Tela "Passo a passo": escolhe choque e sinal no mesmo controle, regime cambial e percorre as oito etapas.

import { md, num, pct, escapar } from '../texto.js';
import { resolverChoque, choqueTemporavel, adY, btY, eruY, wPS, wWS, saldo } from '../modelo.js';
import { figuraADBTERU, figuraWSPS, figuraSeriesADBTERU, tempoMedio, horizonte, visibilidade, curvasDeslocadas } from '../figuras.js';
import { gravarRota } from '../rota.js';
import { ligarNavegacao, mostrarFiguras, ligarPlacar, serieEmDestaque, nomeVar, faixaChoque, trilha, ligarTrilha, placar, cabecalhoEtapa, conferencia, ligarConferencia, navegacao } from './passo-comum.js';
import { DURACOES, ETAPA_COMUM, etapasTemporario, rotulosVolta, textoVolta, fatosVolta, cartaoTemporario } from './passo-volta.js';
import * as passoMF from './passo-mf.js';
import * as passo3eq from './passo-3eq.js';
import * as passoISLM from './passo-islm.js';

export const ETAPAS = [
  { id: 'partida', titulo: 'Ponto de partida', fase: 'Antes do choque', regras: [] },
  { id: 'diagnostico', titulo: 'Diagnóstico', fase: 'Antes do choque', regras: [] },
  { id: 'curto', titulo: 'Impacto', fase: 'Curto prazo', regras: [] },
  { id: 'pressao', titulo: 'Pressão sobre salários', fase: 'Médio prazo', regras: [1] },
  { id: 'ajuste', titulo: 'Ajuste', fase: 'Médio prazo', regras: [2] },
  { id: 'medio', titulo: 'Novo médio prazo', fase: 'Médio prazo', regras: [3, 4] },
  { id: 'longo', titulo: 'Longo prazo', fase: 'Longo prazo', regras: [4, 5] },
  { id: 'politica', titulo: 'Política', fase: 'Política', regras: [] },
];

const NOME_REGIME = { fixo: 'câmbio fixo', flexivel: 'câmbio flexível', uniao: 'união monetária', mr: 'câmbio flexível com meta de inflação' };

/**
 * Adapta um texto às opções escolhidas. Trechos marcados como [[fixo|...]], [[flexivel|...]], [[uniao|...]] ou [[pos-acima|...]] (posição do ponto de curto prazo em relação à ERU: pos-acima, pos-abaixo, pos-sobre) só aparecem quando a condição vale. Vários testes separados por vírgula valem como "ou": [[fixo,uniao|...]].
 */
export function adaptar(texto, condicoes) {
  if (typeof texto !== 'string' || !texto.includes('[[')) return texto ?? '';
  let out = '';
  let i = 0;
  while (i < texto.length) {
    const ini = texto.indexOf('[[', i);
    if (ini < 0) {
      out += texto.slice(i);
      break;
    }
    const barra = texto.indexOf('|', ini);
    const fim = texto.indexOf(']]', ini);
    const testes = barra > 0 ? texto.slice(ini + 2, barra) : '';
    if (barra < 0 || fim < 0 || barra > fim || !/^[a-z,-]+$/.test(testes)) {
      out += texto.slice(i, ini + 2);
      i = ini + 2;
      continue;
    }
    out += texto.slice(i, ini);
    if (testes.split(',').some((t) => condicoes.has(t))) out += texto.slice(barra + 1, fim);
    i = fim + 2;
  }
  // limpa espaços duplos e espaço antes de pontuação deixados por trechos removidos
  return out.replace(/ {2,}/g, ' ').replace(/ ([.,;:])/g, '$1').replace(/\( /g, '(').replace(/ \)/g, ')');
}

/** Condições que os textos podem testar: o regime e a posição do ponto de curto prazo em relação à ERU. */
export function condicoes(regime, c) {
  const s = new Set([regime]);
  if (c?.posicaoCurto) s.add(`pos-${c.posicaoCurto}`);
  return s;
}

/** Texto de uma etapa: string comum ou objeto por regime; cai para o bloco "comum" do choque. */
export function textoEtapa(def, sinal, etapa, regime, cond = new Set([regime])) {
  const doSinal = def.sinais?.[sinal]?.etapas?.[etapa];
  const comum = def.comum?.etapas?.[etapa];
  const v = doSinal ?? comum;
  if (v === undefined || v === null) return '';
  if (typeof v === 'string') return adaptar(v, cond);
  return adaptar(v[regime] ?? v.ambos ?? '', cond);
}

/** Rótulos dos pontos para o regime escolhido. */
export function rotulos(def, regime, sinal) {
  const r = { curto: regime === 'flexivel' ? 'D' : 'C', medio: 'B', longo: 'Z', ...(def.rotulos ?? {}) };
  const porSinal = def.sinais?.[sinal]?.rotulos ?? {};
  const out = {};
  for (const [k, v] of Object.entries({ ...r, ...porSinal })) out[k] = typeof v === 'object' ? v[regime] : v;
  return out;
}

const fmtSeta = (s) => (s === '↑' ? '↑' : s === '↓' ? '↓' : '=');

function descreverDesloc(nome, f, c) {
  const th = c.A.theta;
  const y0 = f(th, c.p0);
  const y1 = f(th, c.p1);
  if (Math.abs(y1 - y0) < 1e-6) {
    const gira = [0.85, 1.15].some((x) => Math.abs(f(x, c.p0) - f(x, c.p1)) > 1e-6);
    return gira ? `A ${nome} gira em torno do ponto com θ = ${num(th, 2)}: muda a inclinação, e a posição em θ_A fica a mesma.` : `A ${nome} fica onde está.`;
  }
  const lado = y1 > y0 ? 'direita' : 'esquerda';
  return `A ${nome} se desloca para a ${lado}: na altura de θ_A, passa de y = ${num(y0, 1)} para y = ${num(y1, 1)}.`;
}

/** Conferência numérica de cada etapa, calculada pelo modelo (complementa o texto escrito). */
export function fatos(etapa, c, rot) {
  const L = [];
  const A = c.A;
  const desl = curvasDeslocadas(c);
  const refPi = c.regime === 'flexivel' ? 'a meta $\\pi^T$' : c.regime === 'uniao' ? 'a inflação da união' : c.regime === 'mr' ? 'a meta (igual a π*)' : 'π*';
  if (etapa === 'partida') {
    const bt0 = saldo(A.y, A.theta, c.p0);
    L.push(`A: y = ${num(A.y, 1)}, θ = ${num(A.theta, 3)}, saldo comercial = ${num(bt0, 2)}.`);
    if (Math.abs(bt0) < 1e-6) L.push(`A está sobre AD, BT e ERU: equilíbrio de longo prazo, com inflação igual a ${refPi}.`);
    else L.push(`A está sobre AD e ERU (médio prazo, inflação constante e igual a ${refPi}), mas ${bt0 < 0 ? 'abaixo da BT: déficit' : 'acima da BT: superávit'}. É equilíbrio de médio prazo, e não de longo; o longo prazo seria Z = ERU e BT, em y = ${num(c.Z0.y, 1)}, θ = ${num(c.Z0.theta, 3)}.`);
  } else if (etapa === 'diagnostico') {
    L.push(descreverDesloc('AD', adY, c));
    L.push(descreverDesloc('BT', btY, c));
    L.push(descreverDesloc('ERU', eruY, c));
    if (desl.WS) L.push(`A WS ${wWS(100, c.p1) > wWS(100, c.p0) ? 'sobe' : 'desce'}: para cada nível de emprego, os trabalhadores exigem salário real ${wWS(100, c.p1) > wWS(100, c.p0) ? 'maior' : 'menor'}.`);
    if (desl.PS) L.push(`A PS ${wPS(1, c.p1) > wPS(1, c.p0) ? 'sobe' : 'desce'} para θ dado: o salário real compatível com o mark-up ${wPS(1, c.p1) > wPS(1, c.p0) ? 'aumenta' : 'diminui'}.`);
  } else if (etapa === 'curto') {
    const s = c.curto;
    const T = c.tabela.curto;
    if (T.y === '=' && T.theta === '=' && T.w === '=') {
      L.push('O ponto de curto prazo coincide com A: salários e preços estão dados, e nem a AD nem o câmbio se moveram de modo a mudar o produto.');
    } else {
      L.push(`${rot.curto}: y ${fmtSeta(T.y)} (${num(s.y, 1)}), θ ${fmtSeta(T.theta)} (${num(s.theta, 3)}), salário real ${fmtSeta(T.w)}.`);
      L.push(`Saldo comercial em ${rot.curto}: ${T.saldo === 'zero' ? 'zero' : `${T.saldo} de ${num(Math.abs(saldo(s.y, s.theta, c.p1)), 2)}`}.`);
    }
    if (c.regime === 'flexivel' && T.e !== '=') L.push(`Câmbio nominal: ${T.e === '↑' ? 'deprecia' : 'aprecia'} ${pct(Math.abs(s.theta / A.theta - 1))} no impacto (P e P* parados).`);
    if (c.regime === 'fixo') L.push(`Reservas ${fmtSeta(T.reservas)} e oferta de moeda ${fmtSeta(T.moeda)}: o banco central acomoda a demanda por moeda para manter i = i* + ρ.`);
    if (c.regime === 'uniao') L.push('Na união monetária, o juro nominal é o do banco central da união e o câmbio com os parceiros é fixo por construção: o país perde os dois instrumentos.');
    if (c.regime === 'mr' && c.caminho[2]?.premio !== undefined) L.push(c.caminho[2].premio === 0 && c.caminho[1].theta !== c.A.theta ? 'Com expectativas cambiais racionais, o câmbio salta para o do novo equilíbrio e o banco central não precisa mexer no juro.' : 'O banco central ainda não reagiu: o juro é o mundial e o câmbio fica parado. O ponto de curto prazo é o mesmo do câmbio fixo (C&S 2006, p. 404).');
  } else if (etapa === 'pressao') {
    const s = c.curto;
    const E = s.y / c.p1.lambda;
    const ws = wWS(E, c.p1);
    const ps = wPS(s.theta, c.p1);
    const nome = c.tabela.curto.y === '=' && c.tabela.curto.theta === '=' ? 'A' : rot.curto;
    L.push(`Em ${nome}: salário exigido pela WS = ${num(ws, 3)}; salário real vigente (sobre a PS) = ${num(ps, 3)}.`);
    if (c.posicaoCurto === 'acima') L.push(`${nome} está acima da ERU: o salário vigente fica abaixo do exigido, os salários nominais sobem mais que o esperado e a inflação passa de ${refPi} (regra 1).`);
    else if (c.posicaoCurto === 'abaixo') L.push(`${nome} está abaixo da ERU: o salário vigente fica acima do exigido, os salários nominais sobem menos que o esperado e a inflação fica abaixo de ${refPi} (regra 1).`);
    else if (c.tabela.inflacao !== 'igual') L.push(`${nome} está sobre a ERU, então a pressão vinda do mercado de trabalho é nula; a inflação se afasta de ${refPi} por outro motivo (um choque nos reajustes ou uma nova inflação de referência), e o afastamento tira a economia da ERU nas rodadas seguintes.`);
    else L.push(`${nome} está sobre a ERU: o salário vigente é o exigido e a inflação fica em ${refPi}.`);
  } else if (etapa === 'ajuste') {
    const ini = c.curto;
    const B = c.B;
    if (Math.abs(B.theta - ini.theta) > 1e-6) L.push(`θ vai de ${num(ini.theta, 3)} para ${num(B.theta, 3)} ao longo da AD vigente (regra 2: Δθ/θ = π* + Δe/e - π, aproximadamente).`);
    else if (c.tabela.inflacao !== 'igual') L.push(`θ se afasta de ${num(ini.theta, 3)} e depois volta ao mesmo valor: a inflação ${c.tabela.inflacao} de ${refPi} é compensada mais tarde (regra 2).`);
    else L.push('θ fica parado: a inflação permanece igual à de referência.');
    L.push(`Inflação durante o ajuste: ${c.tabela.inflacao === 'igual' ? 'igual à de referência' : `${c.tabela.inflacao} de ${refPi}`}.`);
    if (c.regime === 'mr' && Math.abs(c.caminho[2]?.premio ?? 0) > 1e-9) L.push(`Juro real fixado pelo banco central acima do mundial: ${c.caminho.slice(2, 6).map((q) => pct(q.juro)).join('; ')} nos períodos 2 a 5. Pela PDJ, com expectativas inerciais, o câmbio nominal ${c.caminho[2].premio > 0 ? 'aprecia' : 'deprecia'} a cada período em que o juro fica ${c.caminho[2].premio > 0 ? 'acima' : 'abaixo'} do mundial.`);
  } else if (etapa === 'medio') {
    const B = c.B;
    const T = c.tabela.medio;
    L.push(`${rot.medio}: y ${fmtSeta(T.y)} (${num(B.y, 1)}), θ ${fmtSeta(T.theta)} (${num(B.theta, 3)}), salário real ${fmtSeta(T.w)} (${num(wPS(B.theta, c.p1), 3)}).`);
    if (desl.PS && !desl.WS) L.push(`Regra 3: a PS se deslocou por outro motivo além de θ, então o salário real se lê na WS, que ficou parada: com emprego ${T.E === '↑' ? 'maior' : T.E === '↓' ? 'menor' : 'igual'}, w ${fmtSeta(T.w)}.`);
    else if (desl.PS && desl.WS) L.push('Regra 3: WS e PS se deslocaram juntas, e o sentido de w depende das magnitudes; o modelo calcula o resultado acima.');
    else L.push(`Regra 3: a PS só muda com θ, então o salário real se lê na PS: θ ${fmtSeta(T.theta)}, logo w ${fmtSeta(T.w)}.`);
    L.push(`Regra 4: ${rot.medio} está ${c.posicaoB === 'abaixo' ? 'abaixo da BT (déficit)' : c.posicaoB === 'acima' ? 'acima da BT (superávit)' : 'sobre a BT (saldo zero)'}; saldo = ${num(saldo(B.y, B.theta, c.p1), 2)}.`);
  } else if (etapa === 'longo') {
    const B = c.B;
    const Z = c.Z;
    const bt = saldo(B.y, B.theta, c.p1);
    if (Math.abs(bt) > 1e-6) L.push(`Regra 5: com ${bt < 0 ? 'déficit' : 'superávit'} em ${rot.medio}, a riqueza externa ${bt < 0 ? 'cai' : 'sobe'} e a AD se desloca para a ${bt < 0 ? 'esquerda' : 'direita'} até passar por Z.`);
    else L.push(`${rot.medio} já está sobre a BT: o saldo é zero e a riqueza externa fica constante.`);
    if (Z) {
      const igual = Math.abs(Z.y - c.Z0.y) < 1e-4 && Math.abs(Z.theta - c.Z0.theta) < 1e-6;
      L.push(igual ? `Z coincide com A (y = ${num(Z.y, 1)}, θ = ${num(Z.theta, 3)}): só ERU e BT mudam Z, e as duas ficaram paradas.` : `Novo Z: y = ${num(Z.y, 1)} (${fmtSeta(c.tabela.longo.y)}), θ = ${num(Z.theta, 3)} (${fmtSeta(c.tabela.longo.theta)}), porque a ${curvasDeslocadas(c).ERU ? 'ERU' : 'BT'}${curvasDeslocadas(c).ERU && curvasDeslocadas(c).BT ? ' e a BT' : ''} mudaram de lugar.`);
    }
  }
  return L.map((x) => x.replace(/ de a (meta|inflação)/g, ' da $1'));
}

const LINHAS_TABELA = [
  ['y', 'Produto (y)'],
  ['E', 'Emprego (E)'],
  ['theta', 'Câmbio real (θ)'],
  ['e', 'Câmbio nominal (e)'],
  ['w', 'Salário real (W/P_c)'],
  ['saldo', 'Saldo comercial'],
  ['PrelPstar', 'Preço doméstico relativo a P*'],
  ['reservas', 'Reservas do BC'],
  ['moeda', 'Oferta de moeda'],
];

function celula(v) {
  if (v === undefined || v === null) return '<td class="seta">n/a</td>';
  return `<td class="seta">${escapar(v)}</td>`;
}

export function tabelaResultado(c, o = {}) {
  const T = c.tabela;
  const cols = o.colunas ?? ['Curto prazo', 'Médio prazo', 'Longo prazo'];
  const ini = o.inicio ?? 'A';
  const linhas = LINHAS_TABELA.filter(([k]) => !((c.regime === 'flexivel' || c.regime === 'mr') && k === 'reservas')).map(([k, nome]) => {
    const longo = T.longo && ['y', 'E', 'theta', 'w'].includes(k) ? T.longo[k] : k === 'saldo' ? 'zero' : undefined;
    return `<tr><th scope="row">${nomeVar(nome)}</th>${celula(T.curto[k])}${o.soCurto ? '' : `${celula(T.medio[k])}${celula(longo)}`}</tr>`;
  });
  const setaInfl = T.inflacao === 'acima' ? '↑' : T.inflacao === 'abaixo' ? '↓' : '=';
  linhas.push(`<tr><th scope="row">Inflação</th><td class="seta">=</td>${o.soCurto ? '' : `<td class="seta">${setaInfl}${setaInfl === '=' ? '' : '<span class="nota-celula">durante o ajuste; volta à referência</span>'}</td><td class="seta">=</td>`}</tr>`);
  linhas.push(c.regime === 'mr' ? `<tr><th scope="row">Juro real (r)</th><td colspan="${o.soCurto ? 1 : 3}" class="celula-junta">${c.tabela.inflacao === 'igual' ? 'igual ao mundial em todos os horizontes' : `${c.tabela.inflacao === 'acima' ? 'acima' : 'abaixo'} do mundial durante o ajuste; volta a r* + ρ no médio prazo`}</td></tr>` : `<tr><th scope="row">Juro nominal (i)</th><td colspan="${o.soCurto ? 1 : 3}" class="celula-junta">i = i* + ρ em todos os horizontes (PDJ com mobilidade perfeita)</td></tr>`);
  return `<div class="tabela-rolagem"><table class="tabela-horizontes">
    <caption class="texto-suave pequeno" style="caption-side: bottom; text-align: left; padding-top: 6px">${o.legenda ?? 'Curto prazo: comparação com A. Médio prazo: B contra A. Longo prazo: Z contra A. Câmbio nominal, preços relativos e reservas no médio prazo: valor acumulado ao fim do ajuste. Os sinais vêm do modelo.'}</caption>
    <thead><tr><th>Variável</th>${(o.soCurto ? cols.slice(0, 1) : cols).map((t) => `<th>${t}</th>`).join('')}</tr></thead>
    <tbody>${linhas.join('')}</tbody></table></div>`;
}

const SETA_INFL = { acima: '↑', abaixo: '↓', igual: '=' };

/** Estado das variáveis em cada etapa, a partir da tabela de resultado do modelo. */
export function estadoEtapa(id, c, rot) {
  const T = c.tabela;
  const saldoA = saldo(c.A.y, c.A.theta, c.p0);
  const base = { y: '=', theta: '=', w: '=', pi: '=', saldo: Math.abs(saldoA) < 1e-6 ? 'zero' : saldoA < 0 ? 'déficit' : 'superávit', e: '=' };
  const curtoIgualA = T.curto.y === '=' && T.curto.theta === '=';
  const pi = SETA_INFL[T.inflacao] ?? '=';
  const doH = (h) => ({ y: h.y, theta: h.theta, w: h.w, saldo: h.saldo, e: h.e });
  const ini = rot.inicio ?? 'A';
  if (id === 'partida' || id === 'diagnostico') return { ponto: ini, valores: base };
  if (id === 'curto') return { ponto: curtoIgualA ? ini : rot.curto, valores: { ...doH(T.curto), pi: '=' } };
  if (id === 'pressao') return { ponto: curtoIgualA ? ini : rot.curto, valores: { ...doH(T.curto), pi } };
  if (id === 'ajuste') return { ponto: rot.medio, legenda: `a caminho de ${rot.medio}`, valores: { ...doH(T.medio), pi } };
  if (id === 'medio') return { ponto: rot.medio, valores: { ...doH(T.medio), pi: '=' } };
  const L = T.longo ?? T.medio;
  return { ponto: rot.longo, valores: { y: L.y, theta: L.theta, w: L.w, pi: '=', saldo: 'zero', e: 'n/a' } };
}

function placarADBTERU(c, rot, k, lista = ETAPAS, mapa = (id) => id, nomeInicio = 'A') {
  const linhas = [['y', 'Produto (y)'], ['theta', 'Câmbio real (θ)'], ['w', 'Salário real (W/P_c)'], ['pi', 'Inflação (π)'], ['saldo', 'Saldo comercial'], ...(c.regime === 'flexivel' || c.regime === 'mr' ? [['e', 'Câmbio nominal (e)']] : [])];
  const agora = estadoEtapa(mapa(lista[k].id), c, rot);
  // a primeira etapa da volta não se compara com a anterior, que está medida contra A
  const antes = k > 0 && lista[k].id !== 'volta-curto' ? estadoEtapa(mapa(lista[k - 1].id), c, rot).valores : null;
  const pontos = [nomeInicio, rot.curto, rot.medio, rot.longo].filter((p, i, arr) => p && arr.indexOf(p) === i);
  return placar({ pontos, ponto: agora.ponto, legenda: agora.legenda ?? `sentido de cada variável em relação a ${nomeInicio}`, linhas, atual: agora.valores, anterior: antes, clicaveis: DICAS_PLACAR });
}

/** Aba sugerida em cada etapa e, nas séries, a variável em destaque. */
const SUGESTAO = { pressao: { aba: 'trabalho' }, ajuste: { aba: 'series', serie: 'pi' }, medio: { aba: 'series', serie: 'w' } };

/** O que cada ficha do placar abre. */
const ALVOS_PLACAR = { y: { aba: 'series', serie: 'y' }, theta: { aba: 'series', serie: 'theta' }, w: { aba: 'series', serie: 'w' }, pi: { aba: 'series', serie: 'pi' }, saldo: { aba: 'series', serie: 'bt' } };
const DICAS_PLACAR = Object.fromEntries(Object.keys(ALVOS_PLACAR).map((k) => [k, 'Ver esta variável nas séries no tempo']));

function lista(itens) {
  if (!itens || !itens.length) return '';
  return `<ul class="lista-compacta">${itens.map((i) => `<li>${md(i).replace(/^<p>|<\/p>$/g, '')}</li>`).join('')}</ul>`;
}

function opcoesSelect(dados) {
  return dados.indice.grupos
    .map((g) => {
      const ops = g.choques
        .flatMap((id) => {
          const d = dados.choques.get(id);
          if (!d) return [];
          return ['+', '-'].filter((s) => d.sinais?.[s]).map((s) => `<option value="${id}|${s}">${escapar(d.sinais[s].nome)}</option>`);
        })
        .join('');
      return `<optgroup label="${escapar(g.nome)}">${ops}</optgroup>`;
    })
    .join('');
}

/** Cabeçalho comum às duas versões do passo a passo, com o seletor de modelo. */
const MODELOS = [
  ['islm', 'IS-LM', 'Economia fechada com preços dados: mercado de bens (IS) e mercado monetário (LM), com o banco central fixando a quantidade de moeda ou o juro (C&S 2006, cap. 2).'],
  ['3eq', 'IS-PC-MR', 'Economia fechada com banco central que segue meta de inflação: IS com defasagem, curva de Phillips e regra monetária (C&S 2024, cap. 3). Escolha o choque e as hipóteses sobre o banco central e as expectativas, e avance período a período.'],
  ['mf', 'Mundell-Fleming', 'Economia aberta no curto prazo do cap. 9 de 2006: preços e salários dados, mercado de bens (ISXM), mercado monetário (LM) e mercado de câmbio (PDJ). Escolha o choque, o regime e as hipóteses sobre expectativas, e avance pelas etapas.'],
  ['adbteru', 'AD-BT-ERU', 'Economia aberta no médio e no longo prazo (C&S 2006, caps. 10 e 11). Escolha o choque (já com o sentido), o regime cambial e avance pelas etapas. Cada etapa traz a explicação, o diagrama correspondente e uma conferência numérica feita pelo modelo.'],
];

/** Cabeçalho comum às versões do passo a passo, com o seletor de modelo. */
function cabecalho(modelo) {
  const atual = MODELOS.find((m) => m[0] === modelo) ?? MODELOS[3];
  return `<h1>Passo a passo dos choques</h1>
    <div class="controles"><div class="controle"><span class="rotulo" id="rot-modelo">Modelo</span><div class="segmentado modelos" role="group" aria-labelledby="rot-modelo">
      ${MODELOS.map(([id, nome]) => `<button type="button" data-modelo="${id}" aria-pressed="${id === atual[0]}">${nome}</button>`).join('')}
    </div></div></div>
    <p class="texto-suave">${atual[2]}</p>`;
}

function ligarModelo(main, dados) {
  main.querySelectorAll('[data-modelo]').forEach((b) =>
    b.addEventListener('click', () => {
      const params = new URLSearchParams(b.dataset.modelo === 'adbteru' ? {} : { m: b.dataset.modelo });
      gravarRota('passo', params);
      render(main, params, dados);
    }),
  );
}

export async function render(main, params, dados) {
  const outros = { mf: passoMF, '3eq': passo3eq, islm: passoISLM };
  const m = params.get('m');
  if (outros[m]) {
    await outros[m].render(main, params, dados, cabecalho(m));
    ligarModelo(main, dados);
    return;
  }
  const primeiro = dados.indice.grupos[0].choques[0];
  const estado = {
    id: dados.choques.has(params.get('c')) ? params.get('c') : primeiro,
    sinal: params.get('s') === 'neg' ? '-' : '+',
    regime: ['flexivel', 'uniao', 'mr'].includes(params.get('r')) ? params.get('r') : 'fixo',
    cambioRacional: params.get('cr') === '1',
    duracao: ['curto', 'medio'].includes(params.get('du')) ? params.get('du') : 'perm',
    etapa: Math.max(parseInt(params.get('e') ?? '0', 10) || 0, 0),
    dY: params.has('dy') ? parseFloat(params.get('dy')) : undefined,
  };

  main.innerHTML = `
    ${cabecalho('adbteru')}
    <div class="controles">
      <div class="controle">
        <label for="sel-choque">Choque ou política</label>
        <select id="sel-choque">${opcoesSelect(dados)}</select>
      </div>
      <div class="controle">
        <span class="rotulo" id="rot-regime">Regime cambial</span>
        <div class="segmentado" role="group" aria-labelledby="rot-regime">
          <button type="button" data-regime="fixo">Fixo</button>
          <button type="button" data-regime="flexivel">Flexível</button>
          <button type="button" data-regime="uniao" hidden>União monetária</button>
          <button type="button" data-regime="mr" hidden>Flexível com meta de inflação</button>
        </div>
      </div>
      <div class="controle" id="ctl-duracao">
        <span class="rotulo" id="rot-duracao">Duração do choque</span>
        <div class="segmentado" role="group" aria-labelledby="rot-duracao">
          ${DURACOES.map(([v, t]) => `<button type="button" data-duracao="${v}">${t}</button>`).join('')}
        </div>
      </div>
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

  ligarModelo(main, dados);
  const sel = main.querySelector('#sel-choque');
  const atualizar = () => desenhar(main, dados, estado);

  sel.value = `${estado.id}|${estado.sinal}`;
  sel.addEventListener('change', () => {
    const [id, s] = sel.value.split('|');
    estado.id = id;
    estado.sinal = s;
    estado.etapa = 0;
    estado.dY = undefined;
    atualizar();
  });
  main.querySelectorAll('[data-regime]').forEach((b) =>
    b.addEventListener('click', () => {
      estado.regime = b.dataset.regime;
      atualizar();
    }),
  );
  main.querySelectorAll('[data-duracao]').forEach((b) =>
    b.addEventListener('click', () => {
      estado.duracao = b.dataset.duracao;
      atualizar();
    }),
  );
  main.addEventListener('keydown', (ev) => {
    if (ev.target.closest('select, input, textarea')) return;
    if (ev.key === 'ArrowRight' && estado.etapa < estado.nEtapas - 1) {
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
  const def = dados.choques.get(estado.id);
  const regimes = def.regimes ?? ['fixo', 'flexivel'];
  if (!regimes.includes(estado.regime)) estado.regime = regimes[0];
  main.querySelectorAll('[data-regime]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.regime === estado.regime));
    b.disabled = !regimes.includes(b.dataset.regime);
    if (b.dataset.regime === 'uniao' || b.dataset.regime === 'mr') b.hidden = !regimes.includes(b.dataset.regime);
  });

  // controles específicos do choque (por exemplo, a posição do ponto de curto prazo)
  const extra = main.querySelector('#controles-extra');
  const ctrl = (def.controles ?? []).find((k) => k.tipo === 'dYcurto');
  if (ctrl && estado.regime === 'flexivel') {
    const v = estado.dY ?? ctrl.padrao;
    extra.innerHTML = `<div class="deslizante" style="min-width: 260px">
      <label for="ctl-dy">${escapar(ctrl.rotulo)}</label>
      <input type="range" id="ctl-dy" min="${ctrl.min}" max="${ctrl.max}" step="${ctrl.passo}" value="${v}" />
      <output for="ctl-dy">${num(v, 1)}</output></div>`;
    const inp = extra.querySelector('input');
    inp.addEventListener('input', () => {
      estado.dY = parseFloat(inp.value);
      extra.querySelector('output').textContent = num(estado.dY, 1);
      desenhar(main, dados, estado);
    });
  } else extra.innerHTML = '';
  const ctrlCR = (def.controles ?? []).find((k) => k.tipo === 'cambioRacional');
  if (ctrlCR) {
    extra.innerHTML = `<span class="rotulo">Expectativas cambiais</span><label class="caixa-marcar"><input type="checkbox" id="ctl-cr" ${estado.cambioRacional ? 'checked' : ''}/> ${escapar(ctrlCR.rotulo)}</label>`;
    extra.querySelector('#ctl-cr').addEventListener('change', (ev) => {
      estado.cambioRacional = ev.target.checked;
      desenhar(main, dados, estado);
    });
  }

  // duração do choque: só os choques que deslocam curvas ou parâmetros têm versão temporária
  const temporavel = choqueTemporavel(def);
  const ctlDur = main.querySelector('#ctl-duracao');
  ctlDur.hidden = !temporavel;
  if (!temporavel) estado.duracao = 'perm';
  ctlDur.querySelectorAll('[data-duracao]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.duracao === estado.duracao)));

  const opcoes = {};
  if (estado.duracao !== 'perm') opcoes.duracao = estado.duracao;
  if (ctrlCR) opcoes.cambioRacional = estado.cambioRacional;
  if (ctrl && estado.regime === 'flexivel') opcoes.dYcurto = estado.dY ?? ctrl.padrao;
  const c = resolverChoque(def, estado.sinal, estado.regime, opcoes);
  const aviso = main.querySelector('#aviso-choque');
  if (c.indisponivel) {
    aviso.innerHTML = `<div class="aviso-caixa">${md(def.indisponivel?.[estado.regime] ?? 'Este caso fica fora do regime escolhido.')}</div>`;
    return;
  }
  const cond = condicoes(estado.regime, c);
  cond.add(estado.cambioRacional && ctrlCR ? 'cambio-racional' : 'cambio-inercial');
  const ad = (t) => adaptar(t, cond);
  const adLista = (itens) => (itens ?? []).map(ad).filter((t) => t && t.trim());
  aviso.innerHTML = def.aviso ? `<div class="aviso-caixa">${md(ad(def.aviso))}</div>` : '';

  const rot = rotulos(def, estado.regime, estado.sinal);
  // choque temporário: a trilha termina na volta, resolvida como um segundo choque a partir de onde a economia está
  const temp = !!c.volta;
  const trilhaEtapas = temp ? etapasTemporario(c.duracao) : ETAPAS;
  estado.nEtapas = trilhaEtapas.length;
  estado.etapa = Math.min(estado.etapa, trilhaEtapas.length - 1);
  const etapa = trilhaEtapas[estado.etapa];
  const naVolta = temp && etapa.id.startsWith('volta');
  const idX = naVolta ? ETAPA_COMUM[etapa.id] : etapa.id;
  const rotV = naVolta ? rotulosVolta(c, rot) : null;
  const cx = naVolta ? c.volta : c;
  const rx = naVolta ? rotV : rot;
  const vis = visibilidade(idX);

  gravarRota('passo', { c: estado.id, s: estado.sinal === '-' ? 'neg' : 'pos', r: estado.regime, ...(temp ? { du: c.duracao } : {}), e: String(estado.etapa), ...(opcoes.dYcurto !== undefined && estado.dY !== undefined ? { dy: String(estado.dY) } : {}), ...(ctrlCR && estado.cambioRacional ? { cr: '1' } : {}) });

  const sinal = def.sinais[estado.sinal];
  main.querySelector('#faixa-choque').innerHTML = faixaChoque(sinal.nome, `${NOME_REGIME[estado.regime]}${temp ? (c.duracao === 'curto' ? ', temporário (volta no curto prazo)' : ', temporário (volta no médio prazo)') : ''}`, sinal.gatilho && `**Gatilho:** ${ad(sinal.gatilho)}`);
  const ol = main.querySelector('#etapas');
  ol.innerHTML = trilha(trilhaEtapas, estado.etapa);
  ligarTrilha(ol, (k) => {
    estado.etapa = k;
    desenhar(main, dados, estado);
    main.querySelector('#cartao').focus?.();
  });
  main.querySelector('#placar').innerHTML = naVolta ? placarADBTERU(cx, rx, estado.etapa, trilhaEtapas, (id) => ETAPA_COMUM[id] ?? id, rotV.inicio) : placarADBTERU(c, rot, estado.etapa, trilhaEtapas);


  const texto = naVolta ? textoVolta(etapa.id, c, rot, rotV) : textoEtapa(def, estado.sinal, etapa.id, estado.regime, cond);
  const conf = naVolta ? [...fatos(idX, cx, rx), ...(etapa.id === 'volta-curto' ? fatosVolta(c, rot, rotV) : [])] : fatos(etapa.id, c, rot);
  const regras = etapa.regras.map((n) => `<a class="ficha" href="#/inicio?secao=regras">Regra ${n}: ${escapar(dados.regras.regras[n - 1].titulo)}</a>`).join('');
  const cartao = main.querySelector('#cartao');
  cartao.setAttribute('tabindex', '-1');
  cartao.innerHTML = `
    ${cabecalhoEtapa(trilhaEtapas, estado.etapa)}
    <div>${md(texto)}</div>
    ${regras ? `<div class="fichas">${regras}</div>` : ''}
    ${conferencia(conf)}`;
  ligarConferencia(cartao);

  ligarNavegacao(main, trilhaEtapas, estado, () => desenhar(main, dados, estado));

  // figuras em abas sobre o diagrama preso; a série em destaque e a aba sugerida dependem da etapa
  const tB = tempoMedio(cx);
  const momentos = { partida: [0, 0], diagnostico: [0, 0], curto: [1, 1], pressao: [1, 1], ajuste: [1, tB], medio: [tB, tB] };
  const pontoAtual = estadoEtapa(idX, cx, rx).ponto;
  const nomeInicio = rx.inicio ?? 'A';
  const curtoMudou = cx.tabela.curto.y !== '=' || cx.tabela.curto.theta !== '=';
  const marcos = [{ t: 0, rotulo: nomeInicio }, ...(curtoMudou ? [{ t: 1, rotulo: rx.curto }] : []), ...(tB > 1 ? [{ t: tB, rotulo: rx.medio }] : [])].map((m) => ({ ...m, atual: m.rotulo === pontoAtual }));
  const desl = curvasDeslocadas(cx);
  const sug = idX === 'diagnostico' ? { aba: desl.WS || desl.PS ? 'trabalho' : 'principal' } : SUGESTAO[idX] ?? { aba: 'principal' };
  const refPi = estado.regime === 'flexivel' ? 'a meta' : estado.regime === 'uniao' ? 'a inflação da união' : 'π*';
  const construir = () => [
    ['principal', 'AD-BT-ERU', `${figuraADBTERU(cx, vis, rx)}<figcaption>Diagrama AD-BT-ERU, ${NOME_REGIME[estado.regime]}${naVolta ? ', volta do choque temporário' : ''}. Curvas tracejadas: posição ${naVolta ? 'durante o choque' : 'original'}. Seta laranja: trajetória da economia.</figcaption>`],
    ['trabalho', 'Mercado de trabalho', `${figuraWSPS(cx, vis, rx)}<figcaption>Mercado de trabalho: WS e PS(θ). O salário real efetivo fica sempre sobre a PS (C&S 2006, cap. 11, seção 1.1).</figcaption>`],
    ['series', 'Séries no tempo', `${figuraSeriesADBTERU(cx, vis, { momento: momentos[idX] ?? null, marcos, destaque: serieEmDestaque(estado, sug.serie) })}<figcaption>Cada painel é uma variável, no mesmo eixo de tempo; tracejado: valor em A (na inflação, ${refPi}). As letras são os pontos do diagrama AD-BT-ERU, e a faixa laranja marca o momento desta etapa. As séries vão até o médio prazo; o ajuste de longo prazo até Z, pela riqueza externa, fica fora da simulação.</figcaption>`],
  ];
  mostrarFiguras(main, estado, sug.aba, construir);
  ligarPlacar(main, estado, ALVOS_PLACAR, sug.aba, construir);

  // no choque temporário, o que a economia deixa de ter no longo prazo é diferente; os avisos escritos para o choque permanente saem
  const nao = temp ? [] : adLista(sinal.naoMuda);
  const ressalvas = temp ? [] : adLista(sinal.ressalvas);
  const pegadinhas = temp ? [] : adLista(sinal.pegadinhas);
  const refs = def.refs ?? {};
  main.querySelector('#resultado').innerHTML = `
    <section class="cartao largo"><h2>${temp ? 'Resultado da ida' : 'Resultado'} (${NOME_REGIME[estado.regime]})</h2>${temp ? tabelaResultado(c, { soCurto: c.duracao === 'curto', legenda: c.duracao === 'curto' ? 'Só o impacto aparece: o choque acaba antes de salários e preços reagirem. Comparação com A.' : 'Ida, enquanto o choque dura. Curto prazo: comparação com A. Médio prazo: B contra A. Longo prazo: Z contra A (se o choque fosse permanente). Os sinais vêm do modelo.' }) : tabelaResultado(c)}</section>
    ${temp ? `<section class="cartao largo"><h2>Resultado da volta</h2>${tabelaResultado(c.volta, { colunas: ['Impacto da volta', 'Ajuste da volta', 'Final'], inicio: rotV?.inicio, legenda: `Cada coluna compara com ${c.duracao === 'curto' ? 'o ponto de impacto' : 'o médio prazo B'}, de onde a volta parte. No fim, a economia está em A.` })}</section>
    <section class="cartao"><h2>Choque temporário</h2>${lista(cartaoTemporario(c, estado.regime))}</section>` : ''}
    ${nao.length ? `<section class="cartao"><h2>O que não muda</h2>${lista(nao)}</section>` : ''}
    ${sinal.intuicao ? `<section class="cartao"><h2>Intuição</h2>${md(ad(sinal.intuicao))}</section>` : ''}
    ${ressalvas.length ? `<section class="cartao"><h2>Ressalvas</h2>${lista(ressalvas)}</section>` : ''}
    ${pegadinhas.length ? `<section class="cartao"><h2>Pegadinhas</h2>${lista(pegadinhas)}</section>` : ''}
    ${def.espelho ? `<section class="cartao"><h2>O outro sentido</h2>${md(ad(def.espelho))}</section>` : ''}
    <section class="cartao"><h2>Referências</h2>${lista([refs.cs2006 && `C&S 2006: ${refs.cs2006}`, refs.cs2024 && `C&S 2024: ${refs.cs2024}`].filter(Boolean))}
      ${def.questoes?.length ? `<h3>Exercícios do livro</h3>${lista(def.questoes)}` : ''}</section>`;
}
