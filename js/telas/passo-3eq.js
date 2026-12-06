// Passo a passo do modelo de 3 equações (IS-PC-MR) da economia fechada, com banco central que segue meta de inflação.

import { md, escapar } from '../texto.js';
import { resolver3eq, coeficienteRegra } from '../modelo.js';
import { figuraISPCMR, figuraSeries3eq, figuraWSPSfechada, visibilidade3eq, horizonte3eq } from '../figuras-fechada.js';
import { adaptar } from './passo.js';
import { gravarRota } from '../rota.js';
import { ligarNavegacao, mostrarFiguras, ligarPlacar, serieEmDestaque, nomeVar, faixaChoque, trilha, ligarTrilha, placar, cabecalhoEtapa, conferencia, ligarConferencia, navegacao, sentido } from './passo-comum.js';

export const ETAPAS_3EQ = [
  { id: 'partida', titulo: 'Ponto de partida', fase: 'Antes do choque' },
  { id: 'choque', titulo: 'Choque', fase: 'Período 0' },
  { id: 'resposta', titulo: 'Resposta do banco central', fase: 'Período 0' },
  { id: 'periodo1', titulo: 'Período 1', fase: 'Ajuste' },
  { id: 'ajuste', titulo: 'Ajuste ao longo da MR', fase: 'Ajuste' },
  { id: 'equilibrio', titulo: 'Novo equilíbrio', fase: 'Ajuste' },
  { id: 'politica', titulo: 'Política e variações', fase: 'Política' },
];

const ROT = ['B', 'C', 'D', 'E', 'F'];
const perto = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
/** Número no formato do site, sem casas quando é inteiro. */
const f = (x, casas = 2) => {
  let s = (Math.round(x * 10 ** casas) / 10 ** casas).toFixed(casas);
  if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
  if (s === '-0') s = '0';
  return s.replace('.', ',');
};
/** Número para dentro de $...$. */
const N = (x, casas) => f(x, casas).replace(/,/g, '{,}');
const seta = (s) => (s === '↑' ? '↑' : s === '↓' ? '↓' : '=');

/** Opções que os textos podem testar com [[...|...]]. */
export function condicoes3eq(c) {
  const s = new Set();
  if (!c) return s;
  s.add(c.opcoes.defasagem === 'dupla' ? 'dupla-defasagem' : c.opcoes.defasagem ? 'com-defasagem' : 'sem-defasagem');
  s.add(c.opcoes.politica === 'juro-fixo' ? 'juro-fixo' : 'mr');
  s.add(c.p1.chi >= 1 ? 'ancoradas' : c.p1.chi > 0 ? 'parciais' : 'adaptativas');
  s.add(c.p1.beta > 1 ? 'beta-alto' : c.p1.beta < 1 ? 'beta-baixo' : 'beta-1');
  s.add(c.armadilha ? 'armadilha' : 'sem-armadilha');
  s.add(c.opcoes.resgateFiscal ? 'resgate' : 'sem-resgate');
  s.add(c.opcoes.zlb ? 'com-piso' : 'sem-piso');
  s.add(c.opcoes.percepcao === 'nao-percebe' ? 'nao-percebe' : 'percebe');
  return s;
}

/** Texto de uma etapa. Os casos sem defasagem e sem banco central estabilizador são gerados a partir do modelo quando o arquivo de dados não traz texto próprio. */
export function textoEtapa3eq(def, sinal, etapa, cond, c) {
  const v = def.sinais?.[sinal]?.etapas?.[etapa] ?? def.comum?.etapas?.[etapa];
  let t = typeof v === 'string' ? v : '';
  const meio = ['choque', 'resposta', 'periodo1', 'ajuste'].includes(etapa);
  if (cond.has('nao-percebe') && ['resposta', 'periodo1', 'ajuste', 'equilibrio'].includes(etapa) && !t.includes('[[nao-percebe') && !cond.has('juro-fixo')) t = textoNaoPercebe(etapa, c);
  else if (meio && cond.has('juro-fixo') && !t.includes('[[juro-fixo')) t = textoJuroFixo(etapa, c);
  else if (meio && cond.has('sem-defasagem') && !t.includes('[[sem-defasagem')) t = textoSemDefasagem(etapa, c);
  else if (cond.has('dupla-defasagem') && ['choque', 'resposta', 'periodo1', 'ajuste'].includes(etapa) && !t.includes('[[dupla-defasagem')) t = textoDuplaDefasagem(etapa, c);
  return adaptar(t, cond);
}

function textoJuroFixo(etapa, c) {
  const { B, C } = c;
  if (etapa === 'choque') return `No período 0, o choque leva a economia de A para B: $y_0 = ${N(B.y)}$ e $\\pi_0 = ${N(B.pi)}$.\nCondição: IS e PC do período 0.`;
  if (etapa === 'resposta') return `Sem um banco central que estabilize a economia, o juro real fica em $r_S = ${N(c.p0.rS)}$, o valor anterior ao choque. Nada empurra a economia para a MR (C&S 2024, seção 2.3.1).\nCondição: $r_t = r_S$ em todos os períodos.`;
  if (etapa === 'periodo1') return `No período 1, a economia está em C: $y_1 = ${N(C.y)}$ e $\\pi_1 = ${N(C.pi)}$. ${Math.abs(C.y - c.p1.ye) > 1e-6 ? `Como o produto continua ${C.y > c.p1.ye ? 'acima' : 'abaixo'} de $y_e$, os salários são reajustados ${C.y > c.p1.ye ? 'acima' : 'abaixo'} da inflação passada e a inflação ${C.y > c.p1.ye ? 'sobe' : 'cai'} de novo.` : 'O produto voltou a $y_e$, e a inflação fica parada no nível em que estiver: com expectativas adaptativas, ela só volta à meta se alguém a trouxer de volta.'}\nCondição: PC com $\\pi^E_t = \\pi_{t-1}$.`;
  return `${c.converge ? 'A economia volta ao equilíbrio sem ação do banco central, porque o choque se desfaz sozinho.' : 'A inflação não para de mudar: a cada período, o hiato de barganha soma mais um degrau à inflação herdada. Este é o motivo para delegar a estabilização a um banco central com meta de inflação.'}\nCondição: sem regra monetária, o juro não reage à inflação.`;
}

function textoNaoPercebe(etapa, c) {
  const { p0, p1, C, Z } = c;
  const subiu = p1.ye > p0.ye;
  if (etapa === 'resposta') return `O banco central não percebe que $y_e$ mudou: continua usando a MR do equilíbrio antigo e prevê a curva de Phillips como se ela ainda cortasse a inflação esperada em $y_e = ${N(p0.ye)}$. Nessa conta errada, escolhe o ponto C da MR antiga e fixa o juro.\nCondição: MR e previsão com o $y_e$ antigo (C&S 2006, seção 11.7.1).`;
  if (etapa === 'periodo1') return `No período 1, a economia chega a C: $y_1 = ${N(C.y)}$, $\\pi_1 = ${N(C.pi)}$. A inflação sai ${subiu ? 'abaixo' : 'acima'} da prevista, porque a curva de Phillips verdadeira corta a inflação esperada em $y_e' = ${N(p1.ye)}$, e não em $y_e$.\nCondição: erro de previsão $= \\alpha(y_e' - y_e) = ${N(p1.alpha * (p1.ye - p0.ye))}$ por período.`;
  if (etapa === 'ajuste') return `A cada período, o banco central volta a errar a previsão no mesmo sentido. O produto converge para o novo $y_e'$, que é o que o mercado de trabalho sustenta com inflação estável, mas a inflação converge para um valor ${subiu ? 'abaixo' : 'acima'} da meta.\nCondição: com o $y_e$ errado, a MR do banco central passa pelo ponto errado.`;
  return `Em Z, o produto é $y_e' = ${N(Z.y)}$, mas a inflação fica em ${f(Z.pi)}%, ${subiu ? 'abaixo' : 'acima'} da meta de ${f(p1.piT)}%: o banco central persegue o equilíbrio antigo. Os dados mostram o erro: no período 0, com o produto ainda em $y_e$, a inflação ${subiu ? 'caiu' : 'subiu'} em relação à anterior, e a distância entre as duas curvas de Phillips revela o novo $y_e$. O livro conclui que, sem erros de medida, o banco central consegue inferir $y_e'$ e se comportar como se conhecesse o modelo (C&S 2006, seção 11.7.1).\nCondição: $y_e' - y_e = -(\\pi_0 - \\pi_{-1})/\\alpha$ quando $y_0 = y_e$.`;
}

function textoSemDefasagem(etapa, c) {
  const { B, C } = c;
  if (etapa === 'choque') return `Sem defasagem, o juro de hoje afeta o produto de hoje. O banco central vê o choque e reage no mesmo período: escolhe o ponto da MR sobre a curva de Phillips do período 0 e fixa $r_0 = ${N(B.r)}$. A economia vai de A para B: $y_0 = ${N(B.y)}$ e $\\pi_0 = ${N(B.pi)}$.\nCondição: IS sem defasagem, $y_t = A - a\\,r_t$ (C&S 2024, seção 3.3.2).`;
  if (etapa === 'resposta') return perto(B.y, c.p1.ye) && perto(B.pi, c.Z.pi) ? 'O banco central compensou o choque por inteiro já no período 0: ele não precisa de uma trajetória de ajuste.\nCondição: com a IS deslocada e sem defasagem, basta mudar o juro para o novo $r_S$.' : `B já está sobre a MR. Daí em diante, a cada período o banco central escolhe o ponto da MR sobre a curva de Phillips do período e ajusta o juro na hora.\nCondição: MR, $y_t - y_e = -\\alpha\\beta(\\pi_t - \\pi^T)$.`;
  if (etapa === 'periodo1') return `No período 1, a curva de Phillips é a da inflação de B, e a economia vai a C, também sobre a MR: $y_1 = ${N(C.y)}$, $\\pi_1 = ${N(C.pi)}$.\nCondição: PC($\\pi^E_1 = \\pi_0$) e MR.`;
  return 'A economia desce pela MR até Z, sem o período de espera que a defasagem impõe.\nCondição: sem defasagem, o banco central chega à MR um período antes.';
}

function textoDuplaDefasagem(etapa, c) {
  const { A, B, C, p1 } = c;
  const D = c.caminho[2];
  const q = c.caminho[0];
  const dy = B.y - A.y;
  if (etapa === 'choque') return `Com dupla defasagem, o juro de ontem fixa o produto de hoje e o produto de ontem fixa a inflação de hoje. No período 0, a economia vai de A para B: $y_0 = ${N(B.y)}$ e $\\pi_0 = ${N(B.pi)}$. ${Math.abs(c.caminho[0].eps) > 1e-9 || !perto(c.p0.ye, p1.ye) ? 'A inflação já sente o choque no período 0 porque ele entra direto na curva de Phillips.' : Math.abs(dy) > 1e-9 ? 'A inflação ainda não se mexeu: o aumento do produto só chega à curva de Phillips no período 1.' : 'Nada muda ainda.'}\nCondição: IS, $y_t = A - a\\,r_{t-1}$, e PC com o produto defasado, $\\pi_t = \\pi^E_t + \\alpha(y_{t-1} - y_e) + \\varepsilon_t$ (C&S 2006, cap. 5, seção 4).`;
  if (etapa === 'resposta') return `Em 0, o banco central já conhece a inflação do período 1, que depende do produto de 0: $\\pi_1 = ${N(C.pi)}$. O juro de hoje só afeta o produto de 1, e este só afeta a inflação de 2. Por isso ele escolhe $y_1 = ${N(C.y)}$ sobre a MR, de modo que $\\pi_2 = ${N(D.pi)}$, e fixa $r_0 = ${N(q.r)}$.\nCondição: MR entre $y_1$ e $\\pi_2$, $y_1 - y_e = -\\alpha\\beta(\\pi_2 - \\pi^T)$. O produto de hoje entra na regra do juro porque prevê a inflação de amanhã.`;
  if (etapa === 'periodo1') return `No período 1, a economia está em C: $y_1 = ${N(C.y)}$ e $\\pi_1 = ${N(C.pi)}$, a inflação que o banco central já esperava. Agora ele fixa $r_1 = ${N(C.r)}$ para levar o produto de 2 a $y_2 = ${N(D.y)}$ e a inflação de 2 já é $\\pi_2 = ${N(D.pi)}$.\nCondição: PC com o produto de $t-1$ e MR entre $y_{t+1}$ e $\\pi_{t+2}$.`;
  return `A economia desce pela MR até Z, mas o ajuste é mais lento que com uma defasagem só, porque cada decisão do banco central leva dois períodos para chegar à inflação. A cada período, a inflação de amanhã já está dada e o juro de hoje escolhe o ponto da MR que vale para depois de amanhã.\nCondição: a regra de juros inclui o produto, $r_t - r_S = k\\left[(1 - \\chi)(\\pi_t - \\pi^T) + \\alpha(y_t - y_e)\\right]$, porque o produto de hoje prevê a inflação de amanhã.`;
}

function fatos3eq(etapa, c) {
  const L = [];
  const { p0, p1, A, B, C, Z } = c;
  const pts = c.caminho;
  const k = coeficienteRegra(p1);
  if (etapa === 'partida') {
    if (perto(A.pi, p0.piT)) L.push(`A: $y = y_e = ${N(A.y)}$, $\\pi = \\pi^T = ${N(A.pi)}$, $r = r_S = ${N(A.r)}$ e $i = r_S + \\pi^T = ${N(A.r + p0.piT)}$.`);
    else L.push(`A: $y = y_e = ${N(A.y)}$, $r = r_S = ${N(A.r)}$ e $\\pi = ${N(A.pi)}$, acima da meta $\\pi^T = ${N(p0.piT)}$ (equilíbrio com viés).`);
    L.push(`IS: $y = A - a\\,r$, com $A = ${N(p0.A)}$ e $a = ${N(p0.a)}$, logo $r_S = (A - y_e)/a = (${N(p0.A)} - ${N(p0.ye)})/${N(p0.a)} = ${N(p0.rS)}$.`);
    L.push(`MR: $y - y_e = -\\alpha\\beta(\\pi - \\pi^T)$, com $\\alpha = ${N(p1.alpha)}$ e $\\beta = ${N(p1.beta)}$. Expectativas: $\\pi^E_t = \\chi\\pi^T + (1 - \\chi)\\pi_{t-1}$, com $\\chi = ${N(p1.chi)}$.`);
  } else if (etapa === 'choque') {
    if (!perto(p0.A, p1.A)) L.push(`A IS se desloca para a ${p1.A > p0.A ? 'direita' : 'esquerda'}: $A$ passa de ${f(p0.A)} para ${f(p1.A)}${c.opcoes.temporario ? ', só no período 0' : ', de forma permanente'}.`);
    if (pts[0] && Math.abs(pts[0].eps) > 1e-9) L.push(`A curva de Phillips do período 0 sobe ${f(pts[0].eps)} ponto${Math.abs(pts[0].eps) === 1 ? '' : 's'}: $\\varepsilon_0 = ${N(pts[0].eps)}$.`);
    if (!perto(p0.ye, p1.ye)) L.push(`O equilíbrio do mercado de trabalho muda: $y_e$ passa de ${f(p0.ye)} para ${f(p1.ye)}, e a PC e a MR passam a cortar o eixo do produto em $y_e' = ${N(p1.ye)}$.`);
    if (!perto(p0.piT, p1.piT)) L.push(`A meta passa de ${f(p0.piT)}% para ${f(p1.piT)}%: a MR se desloca ${p1.piT < p0.piT ? 'para baixo' : 'para cima'}.`);
    if (!perto(p0.yT, p1.yT)) L.push(`A meta de produto passa a ser $y^T = ${N(p1.yT)}$, acima de $y_e = ${N(p1.ye)}$: a MR se desloca para a direita.`);
    if (c.opcoes.defasagem === 'dupla') L.push(`B (período 0): $y_0 = A - a\\,r_{-1} = ${N(pts[0].A)} - ${N(p1.a)} \\times ${N(pts[0].rAnterior)} = ${N(B.y)}$ e $\\pi_0 = \\pi^E_0 + \\alpha(y_{-1} - y_e)${Math.abs(pts[0].eps) > 1e-9 ? ' + \\varepsilon_0' : ''} = ${N(B.pi)}$, com $y_{-1} = ${N(A.y)}$.`);
    else if (c.opcoes.defasagem) L.push(`B (período 0): $y_0 = A - a\\,r_S = ${N(pts[0].A)} - ${N(p1.a)} \\times ${N(pts[0].rAnterior)} = ${N(B.y)}$ e $\\pi_0 = \\pi^E_0 + \\alpha(y_0 - y_e)${Math.abs(pts[0].eps) > 1e-9 ? ' + \\varepsilon_0' : ''} = ${N(B.pi)}$.`);
    else L.push(`B (período 0): $r_0 = ${N(B.r)}$, $y_0 = ${N(B.y)}$, $\\pi_0 = ${N(B.pi)}$.`);
  } else if (etapa === 'resposta') {
    const q = pts[0];
    const piE1 = pts[1]?.piE;
    if (c.opcoes.politica === 'juro-fixo') L.push(`Juro real mantido em $r_S = ${N(p0.rS)}$.`);
    else if (c.opcoes.defasagem === 'dupla') {
      const D = pts[2];
      L.push(`Inflação já determinada para o período 1: $\\pi_1 = \\pi^E_1 + \\alpha(y_0 - y_e) = ${N(C.pi)}$.`);
      L.push(`Curva de Phillips esperada para o período 2: $\\pi^E_2 = \\chi\\pi^T + (1 - \\chi)\\pi_1 = ${N(D.piE)}$. Ponto escolhido na MR: $y_1 = ${N(C.y)}$ e $\\pi_2 = ${N(D.pi)}$.`);
      L.push(`Juro pela IS do período 1: $r_0 = (A_1 - y_1)/a = (${N(pts[1].A - (pts[1].fiscal ?? 0))}${pts[1].fiscal ? ` + ${N(pts[1].fiscal)}` : ''} - ${N(C.y)})/${N(p1.a)} = ${N(q.r)}$; juro nominal $i_0 = r_0 + \\pi^E_1 = ${N(q.i)}$.`);
      if (q.noPiso) L.push(`O juro nominal bateria abaixo de zero: o banco central para no piso, $r_0 = -\\pi^E_1 = ${N(q.r)}$, e não alcança a MR.`);
      if (!c.opcoes.temporario && perto(p0.A, p1.A) && perto(p0.ye, p1.ye) && perto(p0.yT, p1.yT) && !q.noPiso && perto(p0.piT, p1.piT)) L.push(`Regra de Taylor: $r_0 - r_S = k\\left[(1 - \\chi)(\\pi_0 - \\pi^T) + \\alpha(y_0 - y_e)\\right] = ${N(k, 3)} \\times ${N((1 - p1.chi) * (B.pi - p1.piT) + p1.alpha * (B.y - p1.ye))} = ${N(q.r - p1.rS)}$.`);
    } else if (c.opcoes.defasagem) {
      L.push(`Curva de Phillips que o banco central espera para o período 1: $\\pi^E_1 = \\chi\\pi^T + (1 - \\chi)\\pi_0 = ${N(piE1)}$.`);
      L.push(`Ponto C escolhido na MR: $y_1 - y_e = -\\dfrac{\\alpha\\beta(\\pi^E_1 - \\pi^T)}{1 + \\alpha^2\\beta}${perto(p1.yT, p1.ye) ? '' : ' + \\dfrac{y^T - y_e}{1 + \\alpha^2\\beta}'} = ${N(C.y - p1.ye)}$, logo $y_1 = ${N(C.y)}$ e $\\pi_1 = ${N(C.pi)}$.`);
      L.push(`Juro pela IS do período 1: $r_0 = (A_1 - y_1)/a = (${N(pts[1].A - (pts[1].fiscal ?? 0))}${pts[1].fiscal ? ` + ${N(pts[1].fiscal)}` : ''} - ${N(C.y)})/${N(p1.a)} = ${N(q.r)}$; juro nominal $i_0 = r_0 + \\pi^E_1 = ${N(q.i)}$.`);
      if (q.noPiso) L.push(`O juro nominal bateria abaixo de zero: o banco central para no piso, $r_0 = -\\pi^E_1 = ${N(q.r)}$, e não alcança a MR.`);
      if (pts[1]?.fiscal > 1e-9) L.push(`A política fiscal desloca a IS do período 1 em ${f(pts[1].fiscal)}, o que permite chegar à MR com o juro no piso.`);
      if (!c.opcoes.temporario && perto(p0.A, p1.A) && perto(p0.ye, p1.ye) && perto(p0.yT, p1.yT) && !q.noPiso && perto(p0.piT, p1.piT)) L.push(`Regra de juros: $r_0 - r_S = \\dfrac{\\alpha\\beta(1 - \\chi)}{a(1 + \\alpha^2\\beta)}(\\pi_0 - \\pi^T) = ${N(k, 3)} \\times ${N(B.pi - p1.piT)} = ${N(q.r - p1.rS)}$.`);
    } else L.push(`Sem defasagem, o juro já reagiu no período 0: $r_0 = ${N(q.r)}$.`);
  } else if (etapa === 'periodo1') {
    if (c.opcoes.defasagem === 'dupla') L.push(`C (período 1): $y_1 = A - a\\,r_0 = ${N(C.y)}$, $\\pi_1 = \\pi^E_1 + \\alpha(y_0 - y_e) = ${N(C.pi)}$ (já conhecida em 0).`);
    else L.push(`C (período 1): $y_1 = A - a\\,r_0 = ${N(C.y)}$, $\\pi_1 = ${N(C.pi)}$; ${c.opcoes.politica === 'juro-fixo' ? `o juro continua em ${f(C.r)}.` : `o banco central fixa $r_1 = ${N(C.r)}$ para chegar a D.`}`);
    if (pts[2]) L.push(`D (período 2): $y_2 = ${N(pts[2].y)}$, $\\pi_2 = ${N(pts[2].pi)}$.`);
  } else if (etapa === 'ajuste') {
    if (c.converge) {
      const h = horizonte3eq(c);
      const fator = (1 - p1.chi) / (1 + p1.alpha * p1.alpha * p1.beta);
      L.push(`A distância da inflação à meta cai pela fração $\\dfrac{1 - \\chi}{1 + \\alpha^2\\beta} = ${N(fator, 3)}$ a cada período; a economia fica perto de Z em cerca de ${h} períodos.`);
    } else if (c.armadilha) L.push(`Inflação nos primeiros períodos: ${pts.slice(0, 5).map((q) => f(q.pi)).join('; ')}. O juro real mínimo, $-\\pi^E$, sobe a cada período: a deflação aumenta e o produto cai.`);
    else L.push(`Inflação nos primeiros períodos: ${pts.slice(0, 5).map((q) => f(q.pi)).join('; ')}.`);
  } else if (etapa === 'equilibrio') {
    const T = c.tabela.final;
    if (c.converge) L.push(`Z: $y = ${N(Z.y)}$ (${seta(T.y)}), $\\pi = ${N(Z.pi)}$ (${seta(T.pi)}), $r = ${N(Z.r)}$ (${seta(T.r)}), $i = ${N(Z.i)}$.`);
    else L.push('A economia não chega a um novo equilíbrio com essas opções.');
    if (!perto(p0.ye, p1.ye)) L.push(`Mercado de trabalho: emprego de equilíbrio ${seta(T.N)} (${f(c.trabalho.antes.N, 1)} para ${f(c.trabalho.depois.N, 1)}) e salário real ${seta(T.w)} (${f(c.trabalho.antes.wPS, 3)} para ${f(c.trabalho.depois.wPS, 3)}), lido na PS.`);
    if (c.sacrificio) L.push(`Razão de sacrifício: perda acumulada de produto ${f(c.sacrificio.perda)} dividida pela queda de ${f(p0.piT - p1.piT)} ponto${Math.abs(p0.piT - p1.piT) === 1 ? '' : 's'} na inflação = ${f(c.sacrificio.razao)}. Com a PC linear, vale $1/\\alpha$, qualquer que seja β.`);
    if (!perto(p1.yT, p1.ye)) L.push(`Viés inflacionário: $\\pi = \\pi^T + \\dfrac{y^T - y_e}{\\alpha\\beta} = ${N(p1.piT)} + \\dfrac{${N(p1.yT - p1.ye)}}{${N(p1.alpha)} \\times ${N(p1.beta)}} = ${N(Z.pi)}$.`);
  }
  return L;
}

const LINHAS = [
  ['y', 'Produto (y)'],
  ['pi', 'Inflação (π)'],
  ['r', 'Juro real (r)'],
];

export function tabela3eq(c) {
  const T = c.tabela;
  const linhas = LINHAS.map(([k, nome]) => `<tr><th scope="row">${nomeVar(nome)}</th><td class="seta">${T.impacto[k]}</td><td class="seta">${T.seguinte[k]}</td><td class="seta">${c.converge ? T.final[k] : 'n/a'}</td></tr>`);
  if (!perto(c.p0.ye, c.p1.ye)) {
    linhas.push(`<tr><th scope="row">Emprego de equilíbrio (N<sub>e</sub>)</th><td class="seta">=</td><td class="seta">=</td><td class="seta">${T.final.N}</td></tr>`);
    linhas.push(`<tr><th scope="row">Salário real (na PS)</th><td class="seta">=</td><td class="seta">=</td><td class="seta">${T.final.w}</td></tr>`);
  }
  return `<div class="tabela-rolagem"><table>
    <caption class="texto-suave pequeno" style="caption-side: bottom; text-align: left; padding-top: 6px">Período 0: B contra A; período 1: C contra A; novo equilíbrio: Z contra A. O juro real de cada período é o que o banco central fixa nele. Os sinais vêm do modelo.</caption>
    <thead><tr><th>Variável</th><th>Período 0 (B)</th><th>Período 1 (C)</th><th>Novo equilíbrio (Z)</th></tr></thead>
    <tbody>${linhas.join('')}</tbody></table></div>`;
}

/** Tabela de variações: preferências do banco central, ancoragem e defasagem. */
function variacoes(def, sinal, base) {
  const casos = [
    ['Caso escolhido', {}],
    ['Banco central menos avesso à inflação (β = 0,5)', { beta: 0.5 }],
    ['Banco central mais avesso à inflação (β = 2)', { beta: 2 }],
    ['Expectativas parcialmente ancoradas (χ = 0,5)', { chi: 0.5 }],
    ['Expectativas ancoradas na meta (χ = 1)', { chi: 1 }],
    ['Sem defasagem do juro', { defasagem: false }],
    ['Dupla defasagem (o produto também age com atraso na inflação)', { defasagem: 'dupla' }],
  ];
  const linhas = casos.map(([nome, o]) => {
    const c = resolver3eq(def, sinal, { ...base, ...o });
    const q0 = c.caminho[0];
    const q1 = c.caminho[1];
    return `<tr><th scope="row">${nomeVar(nome)}</th><td>${f(q0.r)}</td><td>${f(q1.y)}</td><td>${f(q1.pi)}</td><td>${c.converge ? horizonte3eq(c) : 'não converge'}</td></tr>`;
  });
  return `<div class="tabela-rolagem"><table>
    <caption class="texto-suave pequeno" style="caption-side: bottom; text-align: left; padding-top: 6px">Calculado pelo modelo. β: peso da inflação na perda (C&S 2006, seção 5.3.3). χ: ancoragem (C&S 2024, seção 4.4.1). Defasagem: C&S 2024, seção 3.3.2. Dupla defasagem: C&S 2006, cap. 5, seção 4.</caption>
    <thead><tr><th>Variação</th><th>r_0</th><th>y_1</th><th>π_1</th><th>Períodos até Z</th></tr></thead>
    <tbody>${linhas.join('')}</tbody></table></div>`;
}

/** Estado das variáveis em cada etapa, a partir da tabela de resultado do modelo. No choque, o juro ainda é o de antes; na resposta, entra o juro que o banco central fixa no período 0. */
export function estadoEtapa3eq(id, c) {
  const T = c.tabela;
  const fim = c.converge ? T.final : { y: 'n/a', pi: 'n/a', r: 'n/a' };
  if (id === 'partida') return { ponto: 'A', valores: { y: '=', pi: '=', r: '=' } };
  if (id === 'choque') return { ponto: 'B', valores: { y: T.impacto.y, pi: T.impacto.pi, r: '=' } };
  if (id === 'resposta') return { ponto: 'B', valores: T.impacto };
  if (id === 'periodo1') return { ponto: 'C', valores: T.seguinte };
  if (id === 'ajuste') return { ponto: 'Z', legenda: 'a caminho de Z', valores: fim };
  return { ponto: 'Z', valores: fim };
}

function placar3eq(c, k) {
  const linhas = [['y', 'Produto (y)'], ['pi', 'Inflação (π)'], ['r', 'Juro real (r)']];
  const agora = estadoEtapa3eq(ETAPAS_3EQ[k].id, c);
  const antes = k > 0 ? estadoEtapa3eq(ETAPAS_3EQ[k - 1].id, c).valores : null;
  return placar({ pontos: ['A', 'B', 'C', 'Z'], ponto: agora.ponto, legenda: agora.legenda ?? 'sentido de cada variável em relação a A', linhas, atual: agora.valores, anterior: antes, clicaveis: DICAS_PLACAR_3EQ });
}

/** Aba sugerida em cada etapa e, nas séries, a variável em destaque. */
const SUGESTAO_3EQ = { choque: { aba: 'series', serie: 'pi' }, resposta: { aba: 'series', serie: 'r' }, periodo1: { aba: 'series', serie: 'y' }, ajuste: { aba: 'series', serie: 'pi' }, equilibrio: { aba: 'series', serie: 'y' } };

/** O que cada ficha do placar abre. */
const ALVOS_PLACAR_3EQ = { y: { aba: 'series', serie: 'y' }, pi: { aba: 'series', serie: 'pi' }, r: { aba: 'series', serie: 'r' } };
const DICAS_PLACAR_3EQ = Object.fromEntries(Object.keys(ALVOS_PLACAR_3EQ).map((k) => [k, 'Ver esta variável nas séries no tempo']));

function lista(itens) {
  if (!itens || !itens.length) return '';
  return `<ul class="lista-compacta">${itens.map((i) => `<li>${md(i).replace(/^<p>|<\/p>$/g, '')}</li>`).join('')}</ul>`;
}

function opcoesSelect(dados) {
  return dados.indice3eq.grupos
    .map((g) => `<optgroup label="${escapar(g.nome)}">${g.choques
      .flatMap((id) => {
        const d = dados.choques3eq.get(id);
        return d ? ['+', '-'].filter((s) => d.sinais?.[s]).map((s) => `<option value="${id}|${s}">${escapar(d.sinais[s].nome)}</option>`) : [];
      })
      .join('')}</optgroup>`)
    .join('');
}

const segmento = (nome, rotuloGrupo, opcoes) => `<div class="controle"><span class="rotulo" id="rot-${nome}">${escapar(rotuloGrupo)}</span><div class="segmentado" role="group" aria-labelledby="rot-${nome}">${opcoes.map(([v, t]) => `<button type="button" data-${nome}="${v}">${escapar(t)}</button>`).join('')}</div></div>`;

export async function render(main, params, dados, cabecalho) {
  const primeiro = dados.indice3eq.grupos[0].choques[0];
  const lerNum = (k, padrao, validos) => (validos.includes(params.get(k)) ? parseFloat(params.get(k)) : padrao);
  const estado = {
    id: dados.choques3eq.has(params.get('c')) ? params.get('c') : primeiro,
    sinal: params.get('s') === 'neg' ? '-' : '+',
    etapa: Math.min(Math.max(parseInt(params.get('e') ?? '0', 10) || 0, 0), ETAPAS_3EQ.length - 1),
    beta: lerNum('b', 1, ['0.5', '1', '2']),
    chi: lerNum('x', 0, ['0', '0.5', '1']),
    defasagem: params.get('d') === '0' ? false : params.get('d') === '2' ? 'dupla' : true,
    politica: params.get('p') === 'juro-fixo' ? 'juro-fixo' : 'mr',
    resgate: params.get('f') === '1',
    zlb: params.get('z') !== '0',
    percepcao: params.get('v') === 'n' ? 'nao-percebe' : 'percebe',
  };
  main.innerHTML = `
    ${cabecalho}
    <div class="controles">
      <div class="controle"><label for="sel-choque">Choque ou política</label><select id="sel-choque">${opcoesSelect(dados)}</select></div>
      ${segmento('beta', 'Banco central (β)', [['0.5', 'Menos avesso à inflação'], ['1', 'β = 1'], ['2', 'Mais avesso à inflação']])}
      ${segmento('chi', 'Expectativas (χ)', [['0', 'Adaptativas'], ['0.5', 'Parciais'], ['1', 'Ancoradas']])}
      ${segmento('defasagem', 'Efeito do juro', [['1', 'Uma defasagem'], ['2', 'Dupla defasagem'], ['0', 'Sem defasagem']])}
      ${segmento('politica', 'Política', [['mr', 'Banco central com MR'], ['juro-fixo', 'Juro real fixo']])}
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
    Object.assign(estado, { id, sinal: s, etapa: 0 });
    atualizar();
  });
  const liga = (nome, fn) => main.querySelectorAll(`[data-${nome}]`).forEach((b) => b.addEventListener('click', () => { fn(b.dataset[nome]); atualizar(); }));
  liga('beta', (v) => (estado.beta = parseFloat(v)));
  liga('chi', (v) => (estado.chi = parseFloat(v)));
  liga('defasagem', (v) => (estado.defasagem = v === '0' ? false : v === '2' ? 'dupla' : true));
  liga('politica', (v) => (estado.politica = v));
  main.addEventListener('keydown', (ev) => {
    if (ev.target.closest('select, input, textarea')) return;
    if (ev.key === 'ArrowRight' && estado.etapa < ETAPAS_3EQ.length - 1) {
      estado.etapa++;
      atualizar();
    } else if (ev.key === 'ArrowLeft' && estado.etapa > 0) {
      estado.etapa--;
      atualizar();
    }
  });
  atualizar();
}

function marcar(main, nome, valor) {
  main.querySelectorAll(`[data-${nome}]`).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset[nome] === valor)));
}

function desenhar(main, dados, estado) {
  const def = dados.choques3eq.get(estado.id);
  marcar(main, 'beta', String(estado.beta));
  marcar(main, 'chi', String(estado.chi));
  marcar(main, 'defasagem', estado.defasagem === 'dupla' ? '2' : estado.defasagem ? '1' : '0');
  marcar(main, 'politica', estado.politica);

  // controles próprios do choque: piso do juro e resgate fiscal na armadilha da deflação
  const extra = main.querySelector('#controles-extra');
  const temPiso = (def.controles ?? []).includes('piso');
  const temPercepcao = (def.controles ?? []).includes('percepcao');
  extra.innerHTML = temPercepcao ? `<span class="rotulo" id="rot-percepcao">O banco central</span><div class="segmentado" role="group" aria-labelledby="rot-percepcao"><button type="button" data-percepcao="percebe" aria-pressed="${estado.percepcao !== 'nao-percebe'}">Percebe o novo y_e</button><button type="button" data-percepcao="nao-percebe" aria-pressed="${estado.percepcao === 'nao-percebe'}">Não percebe</button></div>` : temPiso ? `<span class="rotulo">Opções do choque</span><label class="caixa-marcar"><input type="checkbox" id="ctl-zlb" ${estado.zlb ? 'checked' : ''}/> Juro nominal não pode ser negativo</label><label class="caixa-marcar"><input type="checkbox" id="ctl-fiscal" ${estado.resgate ? 'checked' : ''}/> Política fiscal desloca a IS</label>` : '';
  extra.querySelector('#ctl-zlb')?.addEventListener('change', (ev) => { estado.zlb = ev.target.checked; desenhar(main, dados, estado); });
  extra.querySelector('#ctl-fiscal')?.addEventListener('change', (ev) => { estado.resgate = ev.target.checked; desenhar(main, dados, estado); });
  extra.querySelectorAll('[data-percepcao]').forEach((b) => b.addEventListener('click', () => { estado.percepcao = b.dataset.percepcao; desenhar(main, dados, estado); }));

  const opcoes = { beta: estado.beta, chi: estado.chi, defasagem: estado.defasagem, politica: estado.politica, zlb: temPiso ? estado.zlb : true, resgateFiscal: temPiso && estado.resgate, percepcao: temPercepcao ? estado.percepcao : 'percebe' };
  const c = resolver3eq(def, estado.sinal, opcoes);
  const cond = condicoes3eq(c);
  const ad = (t) => adaptar(t, cond);
  const adLista = (itens) => (itens ?? []).map(ad).filter((t) => t && t.trim());
  main.querySelector('#aviso-choque').innerHTML = def.aviso ? `<div class="aviso-caixa">${md(ad(def.aviso))}</div>` : '';

  const etapa = ETAPAS_3EQ[estado.etapa];
  const vis = visibilidade3eq(etapa.id);
  gravarRota('passo', {
    m: '3eq', c: estado.id, s: estado.sinal === '-' ? 'neg' : 'pos', e: String(estado.etapa),
    ...(estado.beta !== 1 ? { b: String(estado.beta) } : {}), ...(estado.chi !== 0 ? { x: String(estado.chi) } : {}),
    ...(estado.defasagem === true ? {} : { d: estado.defasagem === 'dupla' ? '2' : '0' }), ...(estado.politica === 'mr' ? {} : { p: estado.politica }),
    ...(temPiso && estado.resgate ? { f: '1' } : {}), ...(temPiso && !estado.zlb ? { z: '0' } : {}), ...(temPercepcao && estado.percepcao === 'nao-percebe' ? { v: 'n' } : {}),
  });


  const sinal = def.sinais[estado.sinal];
  main.querySelector('#faixa-choque').innerHTML = faixaChoque(sinal.nome, '', sinal.gatilho && `**Gatilho:** ${ad(sinal.gatilho)}`);
  const ol = main.querySelector('#etapas');
  ol.innerHTML = trilha(ETAPAS_3EQ, estado.etapa);
  ligarTrilha(ol, (k) => {
    estado.etapa = k;
    desenhar(main, dados, estado);
    main.querySelector('#cartao').focus?.();
  });
  main.querySelector('#placar').innerHTML = placar3eq(c, estado.etapa);
  const legenda = (t) => md(t).replace(/^<p>|<\/p>$/g, '');

  const texto = textoEtapa3eq(def, estado.sinal, etapa.id, cond, c);
  const conf = fatos3eq(etapa.id, c);
  const cartao = main.querySelector('#cartao');
  cartao.setAttribute('tabindex', '-1');
  cartao.innerHTML = `
    ${cabecalhoEtapa(ETAPAS_3EQ, estado.etapa)}
    <div>${md(texto)}</div>
    ${etapa.id === 'politica' ? `<h3>Variações do modelo</h3>${variacoes(def, estado.sinal, opcoes)}` : ''}
    ${conferencia(conf)}`;
  ligarConferencia(cartao);

  ligarNavegacao(main, ETAPAS_3EQ, estado, () => desenhar(main, dados, estado));

  const oferta = !perto(c.p0.ye, c.p1.ye);
  // figuras em abas sobre o diagrama preso; a série em destaque e a aba sugerida dependem da etapa
  const T3 = horizonte3eq(c);
  const momentos = { partida: [-1, -1], choque: [0, 0], resposta: [0, 0], periodo1: [1, 1], ajuste: [1, T3], equilibrio: [T3, T3], politica: [T3, T3] };
  const pontoAtual = estadoEtapa3eq(etapa.id, c).ponto;
  const marcos = [{ t: -1, rotulo: 'A' }, { t: 0, rotulo: 'B' }, { t: 1, rotulo: 'C' }, ...(c.converge ? [{ t: T3, rotulo: 'Z' }] : [])].map((m) => ({ ...m, atual: m.rotulo === pontoAtual }));
  const sug = etapa.id === 'equilibrio' && oferta ? { aba: 'trabalho' } : SUGESTAO_3EQ[etapa.id] ?? { aba: 'principal' };
  const construir = () => [
    ['principal', 'IS-PC-MR', `${figuraISPCMR(c, vis)}<figcaption>${legenda('Em cima, a IS no plano (y, r); embaixo, as curvas de Phillips e a MR no plano (y, π), com o mesmo eixo de produto. Os pontos B, C, D, ... são os períodos 0, 1, 2, ... Curvas tracejadas: posição anterior.')}</figcaption>`],
    ['series', 'Séries no tempo', `${figuraSeries3eq(c, vis, { momento: momentos[etapa.id], marcos, destaque: serieEmDestaque(estado, sug.serie) })}<figcaption>${legenda('Cada painel é uma variável, no mesmo eixo de tempo; tracejado: produto de equilíbrio, meta, $r_S$ e juro nominal inicial. O período -1 é o ponto A. As letras são os pontos do diagrama IS-PC-MR, e a faixa laranja marca o momento desta etapa.')}</figcaption>`],
    ...(oferta ? [['trabalho', 'Mercado de trabalho', `${figuraWSPSfechada(c, vis)}<figcaption>${legenda('Mercado de trabalho: o novo equilíbrio define $y_e$ (C&S 2024, seção 2.2.1).')}</figcaption>`]] : []),
  ];
  mostrarFiguras(main, estado, sug.aba, construir);
  ligarPlacar(main, estado, ALVOS_PLACAR_3EQ, sug.aba, construir);

  const nao = adLista(sinal.naoMuda);
  const ressalvas = adLista(sinal.ressalvas);
  const pegadinhas = adLista(sinal.pegadinhas);
  const refs = def.refs ?? {};
  main.querySelector('#resultado').innerHTML = `
    <section class="cartao largo"><h2>Resultado</h2>${tabela3eq(c)}</section>
    ${nao.length ? `<section class="cartao"><h2>O que não muda</h2>${lista(nao)}</section>` : ''}
    ${sinal.intuicao ? `<section class="cartao"><h2>Intuição</h2>${md(ad(sinal.intuicao))}</section>` : ''}
    ${ressalvas.length ? `<section class="cartao"><h2>Ressalvas</h2>${lista(ressalvas)}</section>` : ''}
    ${pegadinhas.length ? `<section class="cartao"><h2>Pegadinhas</h2>${lista(pegadinhas)}</section>` : ''}
    ${def.espelho ? `<section class="cartao"><h2>O outro sentido</h2>${md(ad(def.espelho))}</section>` : ''}
    <section class="cartao"><h2>Referências</h2>${lista([refs.cs2024 && `C&S 2024: ${refs.cs2024}`, refs.cs2006 && `C&S 2006: ${refs.cs2006}`].filter(Boolean))}
      ${def.questoes?.length ? `<h3>Exercícios do livro</h3>${lista(def.questoes)}` : ''}</section>`;
}
