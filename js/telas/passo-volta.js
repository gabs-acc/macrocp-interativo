// Choques temporários na economia aberta (AD-BT-ERU): etapas, rótulos e textos da volta.
// Regra 6 do guia de choques: um choque temporário é o choque original seguido do choque oposto, e o ponto de partida do segundo é onde a economia está quando as curvas voltam (C&S 2006, cap. 11, seção 1; hipótese do guia).

import { num, pct } from '../texto.js';
import { saldo } from '../modelo.js';

/** Duração do choque: permanente (as curvas ficam deslocadas), temporário com volta no curto prazo (antes de salários e preços reagirem) ou no médio prazo (depois de a economia chegar a B). */
export const DURACOES = [
  ['perm', 'Permanente'],
  ['curto', 'Temporário: volta no curto prazo'],
  ['medio', 'Temporário: volta no médio prazo'],
];

/** Correspondência entre as etapas da volta e as etapas comuns, para figuras, placar e conferência. */
export const ETAPA_COMUM = { 'volta-curto': 'curto', 'volta-ajuste': 'ajuste', 'volta-fim': 'medio' };

const IDA = [
  { id: 'partida', titulo: 'Ponto de partida', fase: 'Antes do choque', regras: [] },
  { id: 'diagnostico', titulo: 'Diagnóstico', fase: 'Antes do choque', regras: [] },
  { id: 'curto', titulo: 'Impacto', fase: 'Curto prazo', regras: [] },
];
const MEIO = [
  { id: 'pressao', titulo: 'Pressão sobre salários', fase: 'Médio prazo', regras: [1] },
  { id: 'ajuste', titulo: 'Ajuste', fase: 'Médio prazo', regras: [2] },
  { id: 'medio', titulo: 'Novo médio prazo', fase: 'Médio prazo', regras: [3, 4] },
];

/** Etapas de um choque temporário: a ida (até onde o choque dura) e a volta. */
export function etapasTemporario(quando) {
  if (quando === 'curto') {
    return [...IDA, { id: 'volta-curto', titulo: 'Volta: impacto', fase: 'Volta', regras: [] }, { id: 'volta-fim', titulo: 'Fim do episódio', fase: 'Volta', regras: [] }];
  }
  return [
    ...IDA,
    ...MEIO,
    { id: 'volta-curto', titulo: 'Volta: impacto', fase: 'Volta', regras: [] },
    { id: 'volta-ajuste', titulo: 'Volta: pressão e ajuste', fase: 'Volta', regras: [1, 2] },
    { id: 'volta-fim', titulo: 'Fim do episódio', fase: 'Volta', regras: [3, 4] },
  ];
}

/** Rótulos dos pontos da volta: parte de B (ou do ponto de impacto), passa por E e chega a A. */
export function rotulosVolta(c, rot) {
  const igualA = Math.abs(c.volta.curto.y - c.volta.B.y) < 1e-6 && Math.abs(c.volta.curto.theta - c.volta.B.theta) < 1e-9;
  const inicio = c.volta.quando === 'curto' ? rot.curto : rot.medio;
  return { inicio, curto: igualA ? 'A' : 'E', medio: 'A', longo: 'A' };
}

const verbo = (s, nome) => (s === '↑' ? `${nome} sobe` : s === '↓' ? `${nome} cai` : `${nome} não muda`);
/** Inflação de referência do regime, em duas formas: depois de "de" e depois de "a". */
const refPiDe = (regime) =>
  regime === 'flexivel' ? { de: 'da meta $\\pi^T$', a: 'à meta $\\pi^T$' }
    : regime === 'uniao' ? { de: 'da inflação da união', a: 'à inflação da união' }
      : regime === 'mr' ? { de: 'da meta (igual a $\\pi^*$)', a: 'à meta (igual a $\\pi^*$)' }
        : { de: 'de $\\pi^*$', a: 'a $\\pi^*$' };
const rotuloPos = (p) => (p === 'acima' ? 'acima' : p === 'abaixo' ? 'abaixo' : 'sobre');

/** Texto de cada etapa da volta, gerado a partir do modelo. */
export function textoVolta(id, c, rot, rotV) {
  const v = c.volta;
  const T = v.tabela.curto;
  const ref = refPiDe(c.regime);
  const E = rotV.curto;
  const ini = rotV.inicio;
  const regimeFixo = c.regime === 'fixo' || c.regime === 'uniao';
  if (id === 'volta-curto') {
    const quando = v.quando === 'curto'
      ? `O choque dura só o período de impacto: antes de salários e preços reagirem, as curvas voltam aos lugares originais. A economia parte de ${ini}, o ponto de impacto.`
      : `Depois de chegar a ${ini}, no médio prazo, o choque se desfaz e as curvas voltam aos lugares originais. É um novo choque, de sinal oposto, e ele parte de ${ini}, e não de A (regra 6).`;
    const como = regimeFixo
      ? `Com o câmbio nominal fixo e P e P* parados, θ não muda: ${verbo(T.y, 'o produto')}, indo para ${num(v.curto.y, 1)}, e o salário real ${T.w === '=' ? 'fica igual' : T.w === '↑' ? 'sobe' : 'cai'}.`
      : c.regime === 'mr'
        ? `O juro continua no mundial e o câmbio nominal não reage no impacto: ${verbo(T.y, 'o produto')}, indo para ${num(v.curto.y, 1)}, com θ ${T.theta === '=' ? 'igual' : T.theta === '↑' ? 'maior' : 'menor'}.`
        : `Com câmbio flexível, ${T.y === '=' ? 'o produto não muda no impacto e θ salta até a AD original' : `${verbo(T.y, 'o produto')} e θ vai até a AD original`}: ${verbo(T.theta, 'θ')}, indo para ${num(v.curto.theta, 3)}, e o salário real ${T.w === '=' ? 'fica igual' : T.w === '↑' ? 'sobe' : 'cai'}.`;
    const fim = v.quando === 'curto' ? ' Como nada mais se moveu, a economia volta a A.' : ` O ponto ${E} fica sobre a AD original e ${rotuloPos(v.posicaoCurto) === 'sobre' ? 'sobre a ERU' : `${rotuloPos(v.posicaoCurto)} da ERU`}.`;
    return `${quando}\n${como}${fim}`;
  }
  if (id === 'volta-ajuste') {
    const infl = v.tabela.inflacao;
    const ida = c.tabela.inflacao;
    const th0 = v.curto.theta;
    const th1 = v.B.theta;
    const oposto = infl !== 'igual' && ida !== 'igual' && infl !== ida;
    const comp = infl === 'igual' ? '' : oposto ? ' O sinal é o oposto ao da ida.' : ' Neste caso o sinal coincide com o da ida: ele vem da posição de E em relação à ERU original, e não de uma simetria com a ida.';
    return `${E} está ${v.posicaoCurto === 'sobre' ? 'sobre a ERU original' : `${v.posicaoCurto} da ERU original`}, então a inflação fica ${infl === 'igual' ? `igual ${ref.a}` : `${infl} ${ref.de}`} durante a volta (regra 1).${comp}\n${Math.abs(th1 - th0) > 1e-6 ? `Pela regra 2, θ ${th1 > th0 ? 'sobe' : 'cai'} de ${num(th0, 3)} para ${num(th1, 3)} ao longo da AD original, até chegar a A.` : 'θ fica parado e a economia já está em A.'} O caminho de volta não repete o da ida: só o destino e o sinal valem, e a regra 1 aplicada ao ponto de partida da volta dá o sinal certo.`;
  }
  // volta-fim
  const bt = c.volta.quando === 'medio' ? c.tabela.medio.saldo : 'zero';
  const nota = v.quando === 'medio' && bt !== 'zero' ? ` Enquanto o choque durou, o país acumulou ${bt === 'déficit' ? 'dívida' : 'ativos'} externos; esse efeito de riqueza é ignorado aqui, e o modelo supõe que as curvas voltam às posições originais.` : '';
  const longo = v.quando === 'curto' ? ' Não há efeito de médio nem de longo prazo: só o episódio de curto prazo, o ponto de impacto, e depois ele some.' : '';
  return `A economia volta a A = Z: produto, emprego, θ, salário real e saldo comercial retornam aos valores iniciais, e a inflação volta ${ref.a}.${longo}${nota}`;
}

/** Conferência extra da volta: o que o modelo calcula sobre o ponto de partida da volta. */
export function fatosVolta(c, rot, rotV) {
  const v = c.volta;
  const L = [];
  L.push(`Ponto de partida da volta, ${rotV.inicio}: y = ${num(v.A.y, 1)}, θ = ${num(v.A.theta, 3)}, saldo = ${num(saldo(v.A.y, v.A.theta, v.p0), 2)}.`);
  L.push(`Chegada: A, com y = ${num(c.A.y, 1)} e θ = ${num(c.A.theta, 3)}.`);
  return L;
}

/** Cartão explicativo do choque temporário, com a hipótese adotada e a alternativa. */
export function cartaoTemporario(c, regime) {
  const v = c.volta;
  const hip = v.quando === 'curto'
    ? 'Hipótese (a): o choque acaba ainda no curto prazo, antes de salários e preços responderem. A economia vai de A ao ponto de impacto e volta a A, sem efeitos de médio nem de longo prazo.'
    : 'Hipótese (b): o choque acaba depois de a economia chegar ao médio prazo. A volta é um segundo choque, oposto ao primeiro, que parte do médio prazo e não de A.';
  const alt = v.quando === 'curto'
    ? 'Se o choque durasse até o médio prazo (hipótese b), haveria também a volta a partir de B, com a inflação transitória de sinal contrário.'
    : 'Se o choque acabasse já no curto prazo (hipótese a), só o ponto de impacto apareceria, e a economia retornaria direto a A.';
  return [
    hip,
    alt,
    'Regra 6: um choque temporário é o choque original seguido do choque oposto. O segundo se resolve com as mesmas regras de leitura, mas parte de onde a economia está.',
    'Se o enunciado diz que o choque é temporário e não diz quando ele acaba, declare a hipótese (a ou b) antes de responder.',
    'Ida e volta não são simétricas no caminho, só no destino: a volta parte de outro ponto, e a inflação transitória costuma ter o sinal oposto ao da ida, mas isso depende da posição do ponto de partida da volta.',
  ];
}
