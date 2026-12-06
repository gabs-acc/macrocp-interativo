// Material de estudo: treino, verdadeiro ou falso, resumos e mapa. Confere a estrutura dos dados, os links entre as telas, as contas das questões de cálculo (refeitas pelo modelo) e as figuras explicativas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as modelo from '../js/modelo.js';
import { validarRota, conferirNumero, embaralhar } from '../js/estudo.js';
import { figuraZonas, figuraPerda, dominioZonas } from '../js/figuras-estudo.js';
import { economiaZonas } from '../js/telas/interativos.js';

const raiz = new URL('../', import.meta.url);
const ler = (p) => JSON.parse(fs.readFileSync(new URL(p, raiz), 'utf8'));
const perto = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} != ${b}`);

const carregarPasta = (indice, pasta) => new Map(ler(`dados/choques/${indice}`).grupos.flatMap((g) => g.choques).map((id) => [id, ler(`dados/choques/${pasta}/${id}.json`)]));
const Q = ler('dados/estudo/questoes.json');
const V = ler('dados/estudo/vf.json');
const LV = ler('dados/estudo/livro.json');
const indiceResumos = ler('dados/resumos/indice.json');
const resumos = new Map([...indiceResumos.capitulos, ...indiceResumos.explicadores].map((id) => [id, ler(`dados/resumos/${id}.json`)]));
const D = {
  choques: carregarPasta('indice.json', 'aberta'),
  choquesMF: carregarPasta('indice-mf.json', 'mf'),
  choques3eq: carregarPasta('indice-3eq.json', 'fechada'),
  choquesISLM: carregarPasta('indice-islm.json', 'islm'),
  resumos,
  questoes: new Set(Q.questoes.map((q) => q.id)),
  vf: new Set(V.itens.map((v) => v.id)),
  livro: new Set(LV.capitulos.flatMap((c) => c.itens.map((x) => x.id))),
};
const conferirRotas = (lista, onde) => {
  for (const l of lista ?? []) {
    assert.ok(l.rotulo, `${onde}: link sem rótulo`);
    const erro = validarRota(l.rota, D);
    assert.equal(erro, null, `${onde}: ${erro}`);
  }
};
const unicos = (ids, nome) => assert.equal(new Set(ids).size, ids.length, `${nome}: ids repetidos`);

test('validarRota reconhece rotas boas e recusa as quebradas', () => {
  assert.equal(validarRota('#/passo?m=3eq&c=meta&s=pos&b=2', D), null);
  assert.equal(validarRota('#/passo?c=fiscal&s=neg&r=flexivel&e=6', D), null);
  assert.equal(validarRota('#/resumos?cap=zonas&s=quatro-zonas', D), null);
  assert.match(validarRota('#/passo?m=3eq&c=nao-existe', D), /inexistente/);
  assert.match(validarRota('#/passo?c=peg&r=flexivel', D), /regime/);
  assert.match(validarRota('#/passo?m=mf&c=fiscal&e=9', D), /etapa/);
  assert.match(validarRota('#/resumos?cap=2006-cap10&s=nada', D), /seção/);
  assert.match(validarRota('#/calculadora?f=xyz', D), /ferramenta/);
  assert.equal(validarRota('#/treino?v=livro&cap=10&i=c10-k9', D), null);
  assert.match(validarRota('#/treino?v=livro&cap=10&i=c10-k99', D), /livro inexistente/);
});

test('conferirNumero aceita vírgula e respeita a tolerância; embaralhar é determinístico', () => {
  assert.deepEqual(conferirNumero('2,5', 2.5), { valido: true, certo: true, valor: 2.5 });
  assert.equal(conferirNumero('2.52', 2.5).certo, false);
  assert.equal(conferirNumero('abc', 1).valido, false);
  assert.deepEqual(embaralhar([1, 2, 3, 4, 5], 7), embaralhar([1, 2, 3, 4, 5], 7));
  assert.deepEqual(embaralhar([1, 2, 3, 4, 5], 7).sort(), [1, 2, 3, 4, 5]);
});

// ---------------------------------------------------------------------------------------
// Questões com resposta esperada
// ---------------------------------------------------------------------------------------

test('questões: estrutura e links', () => {
  unicos(Q.questoes.map((q) => q.id), 'questões');
  for (const q of Q.questoes) {
    assert.ok(Q.temas[q.tema], `${q.id}: tema ${q.tema}`);
    assert.ok(['discursiva', 'calculo', 'identificacao'].includes(q.tipo), `${q.id}: tipo`);
    assert.ok(q.titulo && q.pergunta, `${q.id}: título e pergunta`);
    assert.ok(q.resposta && (q.resposta.mecanismo?.length || q.resposta.conta), `${q.id}: resposta sem mecanismo nem conta`);
    assert.ok(q.resposta.resultado, `${q.id}: resposta sem resultado`);
    assert.ok(q.criterios?.length >= 3, `${q.id}: poucos critérios de correção`);
    assert.ok(q.refs && (q.refs.cs2006 || q.refs.cs2024), `${q.id}: sem referência ao livro`);
    conferirRotas(q.diagramas, q.id);
    if (q.tipo === 'calculo') {
      assert.ok(q.campos?.length && q.verificacao?.length, `${q.id}: cálculo sem campos ou verificação`);
      unicos(q.campos.map((c) => c.id), `${q.id} campos`);
    }
    if (q.tipo === 'identificacao') {
      assert.ok(q.opcoes?.length >= 3 && Number.isInteger(q.correta) && q.opcoes[q.correta], `${q.id}: alternativas`);
    }
  }
  // todos os módulos têm pelo menos uma questão ou um item de verdadeiro ou falso
  for (const m of Object.keys(Q.temas)) assert.ok(Q.questoes.some((q) => q.tema === m) || V.itens.some((v) => v.tema === m), `módulo ${m} sem treino`);
});

test('questões de cálculo: cada valor esperado é refeito pelo modelo', () => {
  for (const q of Q.questoes.filter((x) => x.tipo === 'calculo')) {
    const conferidos = new Set();
    for (const v of q.verificacao) {
      const f = modelo[v.funcao];
      assert.equal(typeof f, 'function', `${q.id}: função ${v.funcao}`);
      const saida = Array.isArray(v.args) ? f(...v.args) : f(v.args);
      for (const [campo, chave] of Object.entries(v.saidas)) {
        const c = q.campos.find((x) => x.id === campo);
        assert.ok(c, `${q.id}: campo ${campo}`);
        const calculado = chave === '_' ? saida : saida[chave];
        assert.ok(Math.abs(calculado - c.valor) <= (c.tolerancia ?? 0.01), `${q.id}.${campo}: esperado ${c.valor}, modelo dá ${calculado}`);
        conferidos.add(campo);
      }
    }
    for (const c of q.campos) assert.ok(conferidos.has(c.id), `${q.id}: campo ${c.id} sem verificação`);
  }
});

test('questões de identificação: a alternativa certa bate com o choque do modelo', () => {
  // as trajetórias descritas nos enunciados, conferidas no modelo IS-PC-MR
  const def = (id) => D.choques3eq.get(id);
  const inf = modelo.resolver3eq(def('choque-inflacionario'), '+');
  assert.ok(inf.caminho[0].pi > inf.p0.piT && Math.abs(inf.caminho[0].y - inf.p0.ye) < 1e-9 && inf.caminho[1].y < inf.p0.ye);
  perto(inf.Z.r, inf.p0.rS);
  const tmp = modelo.resolver3eq(def('demanda-temporaria'), '+');
  assert.ok(tmp.caminho[0].y > tmp.p0.ye && tmp.caminho[0].pi > tmp.p0.piT && tmp.caminho[1].y < tmp.p0.ye);
  perto(tmp.Z.r, tmp.p0.rS);
  const per = modelo.resolver3eq(def('demanda-permanente'), '+');
  assert.ok(per.caminho[0].y > per.p0.ye && per.Z.r > per.p0.rS);
  perto(per.Z.y, per.p0.ye);
  const of = modelo.resolver3eq(def('oferta-ps'), '-');
  assert.ok(of.caminho[0].pi > of.p0.piT && of.Z.y < of.p0.ye && of.Z.r > of.p0.rS);
  perto(of.caminho[0].y, of.p0.ye);
});

test('choque combinado de oferta e inflação: o juro cai em relação ao inicial com a inflação acima da meta', () => {
  const c = modelo.resolver3eq(D.choques3eq.get('oferta-inflacionario'), '+');
  const k = modelo.coeficienteRegra(c.p1);
  assert.ok(c.caminho[0].pi > c.p0.piT, 'inflação do período 0 acima da meta');
  perto(c.caminho[0].r, c.p1.rS + k * (c.caminho[0].pi - c.p1.piT));
  assert.ok(c.p1.rS < c.caminho[0].r && c.caminho[0].r < c.p0.rS, 'r_S nova < r_0 < r_S antiga');
  assert.ok(c.caminho[1].y > c.p0.ye && c.caminho[1].y < c.p1.ye, 'produto do período 1 entre o antigo e o novo equilíbrio');
});

// ---------------------------------------------------------------------------------------
// Verdadeiro ou falso
// ---------------------------------------------------------------------------------------

test('verdadeiro ou falso: estrutura, justificativa em 2 a 4 passos e links', () => {
  unicos(V.itens.map((v) => v.id), 'verdadeiro ou falso');
  for (const v of V.itens) {
    assert.ok(Q.temas[v.tema], `${v.id}: tema`);
    assert.equal(typeof v.veredito, 'boolean', `${v.id}: veredito`);
    assert.ok(v.justificativa.length >= 2 && v.justificativa.length <= 4, `${v.id}: justificativa`);
    conferirRotas(v.diagramas, v.id);
  }
  const verdadeiras = V.itens.filter((v) => v.veredito).length;
  assert.ok(verdadeiras > V.itens.length * 0.3 && verdadeiras < V.itens.length * 0.7, 'proporção equilibrada de verdadeiras e falsas');
});

// ---------------------------------------------------------------------------------------
// Exercícios de fim de capítulo do livro (C&S 2006, caps. 9 a 11)
// ---------------------------------------------------------------------------------------

test('exercícios do livro: todas as questões de checklist e problemas dos caps. 9, 10 e 11, com resposta, páginas e links', () => {
  const esperado = {
    9: { checklist: 14, problema: ['A', 'B', 'C', 'D', 'E'] },
    10: { checklist: 9, problema: ['A', 'B', 'C', 'D'] },
    // fora as questões sobre as seções além da p. 401 (união monetária), que não fazem parte do conteúdo da PF
    11: { checklist: [1, 2, 3, 4, 5, 6, 7, 10, 11, 12], problema: ['A', 'B', 'D', 'E', 'F'] },
  };
  assert.deepEqual(LV.capitulos.map((c) => c.capitulo), [9, 10, 11]);
  unicos([...D.livro], 'exercícios do livro');
  for (const c of LV.capitulos) {
    const e = esperado[c.capitulo];
    const numeros = (tipo) => c.itens.filter((x) => x.tipo === tipo).map((x) => x.numero);
    assert.deepEqual(numeros('checklist'), (Array.isArray(e.checklist) ? e.checklist : Array.from({ length: e.checklist }, (_, k) => k + 1)).map(String), `cap. ${c.capitulo}: checklist`);
    assert.deepEqual(numeros('problema'), e.problema, `cap. ${c.capitulo}: problemas`);
    for (const x of c.itens) {
      assert.equal(x.id, `c${c.capitulo}-${x.tipo === 'checklist' ? 'k' : 'p'}${x.numero.toLowerCase()}`);
      assert.ok(x.tema && x.paginas && x.resposta.length > 250, `${x.id}: tema, páginas e resposta`);
      assert.ok(x.site.length, `${x.id}: sem link no site`);
      conferirRotas(x.site, x.id);
    }
  }
});

test('exercícios do livro: o exemplo numérico de Marshall-Lerner (cap. 9, checklist 5) confere com a calculadora', () => {
  const txt = LV.capitulos[0].itens.find((x) => x.id === 'c9-k5').resposta;
  const a = modelo.marshallLerner({ X0: 200, ex: 0.6, em: 0.7, d: 0.02 });
  const b = modelo.marshallLerner({ X0: 200, ex: 0.2, em: 0.3, d: 0.02 });
  perto(a.bt, 1.256);
  perto(b.bt, -1.976);
  for (const n of ['202{,}4', '201{,}144', '1{,}256', '200{,}8', '202{,}776', '-1{,}976']) assert.ok(txt.includes(n), `falta ${n} no texto`);
});

test('resumos dos caps. 9 a 11 apontam para as respostas comentadas', () => {
  for (const [id, cap] of [['2006-cap09', '9'], ['2006-cap10', '10'], ['2006-cap11', '11']]) {
    assert.equal(resumos.get(id).exercicios, `#/treino?v=livro&cap=${cap}`);
    assert.equal(validarRota(resumos.get(id).exercicios, D), null);
  }
});

// ---------------------------------------------------------------------------------------
// Resumos e mapa por tópico
// ---------------------------------------------------------------------------------------

test('resumos: índice, seções, páginas e links', () => {
  for (const [id, r] of resumos) {
    assert.equal(r.id, id);
    assert.ok(r.rotulo && r.titulo && r.paginas2006, `${id}: cabeçalho`);
    assert.ok(r.secoes.length >= 3, `${id}: poucas seções`);
    unicos(r.secoes.map((s) => s.id), `${id} seções`);
    for (const s of r.secoes) {
      assert.ok(s.titulo && s.texto && s.texto.length > 80, `${id}/${s.id}: texto`);
      assert.ok(s.p2006 || s.p2024, `${id}/${s.id}: sem página do livro`);
      if (s.interativo) assert.ok(['zonas', 'perda'].includes(s.interativo), `${id}/${s.id}: interativo ${s.interativo}`);
      conferirRotas(s.site, `${id}/${s.id}`);
    }
  }
  const z = resumos.get('zonas');
  for (const k of ['I', 'II', 'III', 'IV', 'BT', 'ERU', 'Z']) assert.ok(z.zonas[k], `zonas: falta o texto de ${k}`);
  const p = resumos.get('perda');
  for (const k of ['igual', 'maior', 'menor']) assert.ok(p.perda[k], `perda: falta o texto de ${k}`);
});

// ---------------------------------------------------------------------------------------
// Zonas entre BT e ERU e elipses de perda
// ---------------------------------------------------------------------------------------

test('zonas entre BT e ERU: B (médio prazo com déficit) fica sobre a ERU e as quatro zonas seguem a Fig. 10.13 (C&S 2006, p. 371)', () => {
  const p = economiaZonas();
  const { Z, B } = dominioZonas(p);
  assert.equal(modelo.zonaBTERU(Z, p).zona, 'Z');
  const zb = modelo.zonaBTERU(B, p);
  assert.equal(zb.zona, 'ERU');
  assert.equal(zb.bt, 'abaixo', 'B tem déficit');
  assert.equal(zb.cambio, '↑', 'déficit: depreciação esperada');
  const meio = (y) => ({ y, theta: (modelo.thetaNaBT(y, p) + modelo.thetaNaERU(y, p)) / 2 });
  const direita = modelo.zonaBTERU(meio(Z.y + 3), p);
  assert.equal(direita.zona, 'III');
  assert.deepEqual([direita.cambio, direita.salarios], ['↑', '↓'], 'zona III: cabo de guerra');
  const esquerda = modelo.zonaBTERU(meio(Z.y - 3), p);
  assert.equal(esquerda.zona, 'IV');
  assert.deepEqual([esquerda.cambio, esquerda.salarios], ['↓', '↑']);
  const alto = modelo.zonaBTERU({ y: Z.y, theta: Z.theta + 0.2 }, p);
  assert.equal(alto.zona, 'II');
  assert.deepEqual([alto.cambio, alto.salarios], ['↓', '↓']);
  const baixo = modelo.zonaBTERU({ y: Z.y, theta: Z.theta - 0.2 }, p);
  assert.equal(baixo.zona, 'I');
  assert.deepEqual([baixo.cambio, baixo.salarios], ['↑', '↑']);
  // a BT é crescente e a ERU decrescente no plano (y, θ)
  assert.ok(modelo.thetaNaBT(Z.y + 2, p) > Z.theta && modelo.thetaNaERU(Z.y + 2, p) < Z.theta);
});

test('elipses de perda: o banco central escolhe a tangência, que está na MR e minimiza a perda na curva de Phillips', () => {
  for (const beta of [0.5, 1, 2]) {
    const p = modelo.calibrar3eq({ ...modelo.PARAMETROS_3EQ, beta });
    const piE = p.piT + 2;
    const C = modelo.escolhaBC(piE, p);
    perto(C.pi, modelo.inflacaoMR(C.y, p));
    for (const d of [-0.3, -0.01, 0.01, 0.3]) {
      const y = C.y + d;
      assert.ok(modelo.perdaBC(y, modelo.inflacaoPC(y, piE, p), p) > C.perda, `β = ${beta}: ponto vizinho com perda menor`);
    }
  }
});

test('figuras explicativas: SVG com as curvas, os rótulos e a descrição para leitores de tela', () => {
  const p = economiaZonas();
  const { svg, zona } = figuraZonas(p, dominioZonas(p).B);
  for (const s of ['BT', 'ERU', 'AD', '>Z<', 'III', 'IV']) assert.ok(svg.includes(s), `zonas: falta ${s}`);
  assert.equal(zona.zona, 'ERU');
  const f = figuraPerda(modelo.calibrar3eq({ ...modelo.PARAMETROS_3EQ, beta: 2 }), 4);
  for (const s of ['MR', 'PC(π', 'c-perda tangente', '<desc']) assert.ok(f.svg.includes(s), `perda: falta ${s}`);
});
