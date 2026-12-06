// Economia fechada: propriedades do modelo de 3 equações, do mercado de trabalho e do IS-LM (C&S 2024, caps. 1 a 4; C&S 2006, caps. 2, 3 e 5).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolver3eq, calibrar3eq, coeficienteRegra, produtoMR, inflacaoMR, regraMonetaria, trabalhoFechada, calibrarISLM, equilibrioISLM, resolverISLM, isY, lmJuro } from '../js/modelo.js';

const perto = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} != ${b}`);

test('calibração: y_e = λN_e e r_S = (A - y_e)/a', () => {
  const p = calibrar3eq();
  const t = trabalhoFechada(p);
  perto(p.ye, 100);
  perto(t.N, 100);
  perto(p.rS, (p.A - p.ye) / p.a);
});

test('regra de juros com α = β = a = 1: r_0 - r_S = 0,5(π_0 - π^T) (C&S 2006, Fig. 5.10)', () => {
  const p = calibrar3eq();
  perto(coeficienteRegra(p), 0.5);
  const r = regraMonetaria({ alpha: 1, beta: 1, a: 1, chi: 0, pi0: 4, piT: 2, rS: 2 });
  perto(r.r0, 3);
  perto(r.hiato1, -1);
  perto(r.pi1, 3);
});

test('regra com ancoragem: o coeficiente cai com χ e some com χ = 1 (C&S 2024, apêndice 3.5.1)', () => {
  const k = (chi) => coeficienteRegra(calibrar3eq({ ...calibrar3eq(), chi }));
  perto(k(0.5), 0.25);
  perto(k(1), 0);
  // banco central mais avesso à inflação: MR mais plana e regra mais forte
  assert.ok(coeficienteRegra(calibrar3eq({ ...calibrar3eq(), beta: 2 })) > k(0));
});

test('MR: tangência entre a PC esperada e a perda (y - y_e = -αβ(π - π^T))', () => {
  const p = calibrar3eq();
  const y = produtoMR(4, p);
  const pi = 4 + p.alpha * (y - p.ye);
  perto(y - p.ye, -p.alpha * p.beta * (pi - p.piT));
  perto(inflacaoMR(y, p), pi);
});

test('choque inflacionário: A -> B -> C -> ... -> Z, com produto caindo no período 1 (C&S 2024, Fig. 3.9)', () => {
  const c = resolver3eq({ modelo: { variacoes: { eps: 2 } } }, '+');
  perto(c.B.y, 100);
  perto(c.B.pi, 4);
  perto(c.B.r - c.p0.rS, 1);
  assert.ok(c.C.y < 100 && c.C.pi < c.B.pi);
  assert.ok(c.converge);
});

test('demanda permanente: novo juro de estabilização maior e salto inicial maior que no choque temporário (C&S 2024, Fig. 3.11)', () => {
  const perm = resolver3eq({ modelo: { variacoes: { A: 2 } } }, '+');
  const temp = resolver3eq({ modelo: { variacoes: { A: 2 }, temporario: true } }, '+');
  perto(perm.Z.r, perm.p0.rS + 2);
  perto(temp.Z.r, temp.p0.rS);
  assert.ok(perm.B.r > temp.B.r);
  // sem defasagem, o banco central vai direto de A a Z
  const semLag = resolver3eq({ modelo: { variacoes: { A: 2 } } }, '+', { defasagem: false });
  perto(semLag.B.y, 100);
  perto(semLag.B.pi, 2);
});

test('dupla defasagem: regra de Taylor r_0 - r_S = k[(1 - χ)(π_0 - π^T) + α(y_0 - y_e)] (C&S 2006, cap. 5, seção 4)', () => {
  const c = resolver3eq({ modelo: { variacoes: { eps: 2 } } }, '+', { defasagem: 'dupla' });
  // o choque entra direto na PC: π_0 = 4 com y_0 = y_e; a inflação de 1 ainda é 4 e a de 2 já cai
  perto(c.B.y, 100);
  perto(c.B.pi, 4);
  perto(c.B.r - c.p0.rS, 0.5 * 2);
  perto(c.C.pi, 4);
  perto(c.C.y, 99);
  perto(c.caminho[2].pi, 3);
  assert.ok(c.converge);
  // com α = β = a = 1, os dois coeficientes da regra são 0,5
  const d = resolver3eq({ modelo: { variacoes: { A: 2 } } }, '+', { defasagem: 'dupla' });
  perto(d.B.y, 102);
  perto(d.B.pi, 2);
  const k = coeficienteRegra(d.p1);
  perto(d.B.r - d.p1.rS, k * (d.B.pi - d.p1.piT) + k * d.p1.alpha * (d.B.y - d.p1.ye));
  // para qualquer χ, a regra vale em todos os períodos e a economia chega ao mesmo equilíbrio que com uma defasagem
  for (const chi of [0, 0.5]) {
    const e = resolver3eq({ modelo: { variacoes: { A: 2 } } }, '+', { defasagem: 'dupla', chi });
    const ref = resolver3eq({ modelo: { variacoes: { A: 2 } } }, '+', { chi });
    const kk = coeficienteRegra(e.p1);
    for (const q of e.caminho.slice(0, 8)) perto(q.r - e.p1.rS, kk * ((1 - chi) * (q.pi - e.p1.piT) + e.p1.alpha * (q.y - e.p1.ye)), 1e-6);
    assert.ok(e.converge);
    perto(e.Z.pi, ref.Z.pi);
    perto(e.Z.r, ref.Z.r);
  }
  // sem defasagem, uma e dupla: a dupla leva mais períodos para estabilizar
  const T = (o) => resolver3eq({ modelo: { variacoes: { eps: 2 } } }, '+', o).caminho.findIndex((q, i, v) => v.slice(i).every((w) => Math.abs(w.pi - 2) < 0.05));
  assert.ok(T({ defasagem: 'dupla' }) > T({ defasagem: true }));
});

test('choque de oferta: novo y_e pela WS-PS, MR deslocada e inflação de volta à meta (C&S 2024, Fig. 3.14)', () => {
  const c = resolver3eq({ modelo: { variacoes: { zw: -0.008 } } }, '+');
  perto(c.p1.ye, 102);
  assert.ok(c.B.pi < c.p0.piT);
  perto(c.Z.y, 102);
  perto(c.Z.pi, 2);
  assert.equal(c.tabela.final.N, '↑');
});

test('razão de sacrifício com curva de Phillips linear: 1/α, sem depender de β (C&S 2006, seção 3.2.6)', () => {
  for (const beta of [0.5, 1, 2]) {
    const c = resolver3eq({ modelo: { variacoes: { piT: -2 } } }, '+', { beta });
    perto(c.sacrificio.razao, 1 / c.p1.alpha, 1e-4);
  }
});

test('armadilha da deflação: com o piso do juro, um choque grande de demanda leva a deflação crescente; política fiscal ou ancoragem evitam (C&S 2024, seção 3.3.3)', () => {
  const def = { modelo: { variacoes: { A: -5 } } };
  const c = resolver3eq(def, '+');
  assert.equal(c.armadilha, true);
  assert.ok(c.caminho[5].pi < c.caminho[2].pi);
  assert.equal(resolver3eq(def, '+', { resgateFiscal: true }).converge, true);
  assert.equal(resolver3eq(def, '+', { chi: 1 }).converge, true);
  assert.equal(resolver3eq(def, '+', { zlb: false }).converge, true);
});

test('sem banco central estabilizador, a inflação sobe sem parar depois de um choque positivo permanente (C&S 2024, seção 2.3.1)', () => {
  const c = resolver3eq({ modelo: { variacoes: { A: 2 } } }, '+', { politica: 'juro-fixo' });
  for (let t = 1; t < 6; t++) assert.ok(c.caminho[t].pi > c.caminho[t - 1].pi);
});

test('banco central que não percebe o novo y_e: produto vai a y_e, inflação fica longe da meta pelo erro de previsão (C&S 2006, seção 11.7.1)', () => {
  const c = resolver3eq({ modelo: { variacoes: { zw: -0.008 } } }, '+', { percepcao: 'nao-percebe' });
  assert.ok(c.converge);
  perto(c.Z.y, 102);
  perto(c.caminho[30].pi, c.Z.pi, 1e-4);
  assert.ok(c.Z.pi < c.p1.piT);
});

test('viés inflacionário: π = π^T + (y^T - y_e)/(αβ) com produto em y_e (C&S 2006, Fig. 5.13)', () => {
  const c = resolver3eq({ modelo: { variacoes: { desvioMeta: 2 } } }, '+');
  perto(c.Z.y, 100);
  perto(c.Z.pi, 4);
  const conservador = resolver3eq({ modelo: { variacoes: { desvioMeta: 2 } } }, '+', { beta: 2 });
  perto(conservador.Z.pi, 3);
});

test('IS-LM: multiplicador inteiro com juro fixo; crowding out com moeda fixa', () => {
  const p = calibrarISLM();
  const A = equilibrioISLM(p, 'moeda');
  perto(A.Y, 100);
  perto(A.i, 4);
  const juro = resolverISLM({ modelo: { variacoes: { G: 5 } } }, '+', 'juro');
  perto(juro.Z.Y - juro.A.Y, 5 / (1 - p.c1));
  assert.equal(juro.tabela.M, '↑');
  const moeda = resolverISLM({ modelo: { variacoes: { G: 5 } } }, '+', 'moeda');
  assert.ok(moeda.Z.Y - moeda.A.Y < juro.Z.Y - juro.A.Y);
  assert.equal(moeda.tabela.i, '↑');
  assert.equal(moeda.tabela.I, '↓');
  // orçamento equilibrado com juro fixo: multiplicador 1
  const oe = resolverISLM({ modelo: { variacoes: { G: 5, T: 5 } } }, '+', 'juro');
  perto(oe.Z.Y - oe.A.Y, 5);
});

test('armadilha da liquidez: com o juro em zero, mais moeda deixa o produto parado (C&S 2006, Fig. 2.6)', () => {
  const p = calibrarISLM({ ...calibrarISLM(), G: 5 });
  const base = { ...p, M: p.M + 40 };
  const e1 = equilibrioISLM(base, 'moeda');
  const e2 = equilibrioISLM({ ...base, M: base.M + 10 }, 'moeda');
  assert.equal(e1.piso, true);
  perto(e1.Y, e2.Y);
  perto(e1.Y, isY(0, base));
  assert.ok(lmJuro(e1.Y, base) < 0);
});

// dados dos choques da economia fechada
import { readFileSync } from 'node:fs';
import { adaptar } from '../js/telas/passo.js';
import { ETAPAS_3EQ, condicoes3eq, textoEtapa3eq } from '../js/telas/passo-3eq.js';
import { ETAPAS_ISLM, condicoesISLM, textoEtapaISLM } from '../js/telas/passo-islm.js';

const raiz = new URL('../dados/choques/', import.meta.url);
const ler = (caminho) => JSON.parse(readFileSync(new URL(caminho, raiz), 'utf8'));
const semMarcacao = (t, onde) => assert.ok(!t.includes('[[') && !t.includes(']]'), `${onde}: marcação sobrando`);
const camposExtras = (def, s) => [def.sinais[s].intuicao, def.espelho, def.aviso, ...(def.sinais[s].naoMuda ?? []), ...(def.sinais[s].ressalvas ?? []), ...(def.sinais[s].pegadinhas ?? [])].filter(Boolean);

const OPCOES_3EQ = [{}, { beta: 0.5 }, { beta: 2 }, { chi: 0.5 }, { chi: 1 }, { defasagem: false }, { defasagem: 'dupla' }, { politica: 'juro-fixo' }, { resgateFiscal: true }, { zlb: false }, { percepcao: 'nao-percebe' }];
for (const id of ler('indice-3eq.json').grupos.flatMap((g) => g.choques)) {
  const def = ler(`fechada/${id}.json`);
  test(`3 equações ${id}: estrutura e referências`, () => {
    assert.equal(def.id, id);
    assert.ok(def.refs?.cs2024 && def.refs?.cs2006);
    for (const s of ['+', '-']) {
      assert.ok(def.sinais[s]?.nome && def.sinais[s].gatilho);
      for (const e of ETAPAS_3EQ) assert.ok(def.sinais[s].etapas?.[e.id] ?? def.comum?.etapas?.[e.id], `${s}: falta ${e.id}`);
      assert.ok(def.sinais[s].resultado);
    }
  });
  for (const s of ['+', '-']) {
    test(`3 equações ${id} ${s}: resultado declarado = modelo`, () => {
      const c = resolver3eq(def, s);
      for (const [fase, vals] of Object.entries(def.sinais[s].resultado)) for (const [k, v] of Object.entries(vals)) assert.equal(c.tabela[fase][k], v, `${fase}.${k}`);
    });
    test(`3 equações ${id} ${s}: textos sem marcação sobrando`, () => {
      for (const o of OPCOES_3EQ) {
        const c = resolver3eq(def, s, o);
        const cond = condicoes3eq(c);
        for (const e of ETAPAS_3EQ) {
          const t = textoEtapa3eq(def, s, e.id, cond, c);
          assert.ok(t.trim().length > 20, `${e.id} vazia com ${JSON.stringify(o)}`);
          semMarcacao(t, `${e.id} ${JSON.stringify(o)}`);
        }
        for (const campo of camposExtras(def, s)) semMarcacao(adaptar(campo, cond), campo.slice(0, 40));
      }
    });
  }
}

for (const id of ler('indice-islm.json').grupos.flatMap((g) => g.choques)) {
  const def = ler(`islm/${id}.json`);
  const regimes = def.regimes ?? ['moeda', 'juro'];
  test(`IS-LM ${id}: estrutura`, () => {
    assert.equal(def.id, id);
    for (const s of ['+', '-']) {
      for (const e of ETAPAS_ISLM) {
        const v = def.sinais[s].etapas?.[e.id] ?? def.comum?.etapas?.[e.id];
        assert.ok(v, `${s}: falta ${e.id}`);
        if (typeof v === 'object') for (const r of regimes) assert.ok(v[r], `${s}: ${e.id} sem ${r}`);
      }
    }
  });
  for (const s of ['+', '-']) for (const r of regimes) {
    test(`IS-LM ${id} ${s} ${r}: resultado declarado = modelo e textos limpos`, () => {
      const c = resolverISLM(def, s, r);
      for (const [k, v] of Object.entries(def.sinais[s].resultado[r])) assert.equal(c.tabela[k], v, k);
      const cond = condicoesISLM(r, c);
      for (const e of ETAPAS_ISLM) {
        const t = textoEtapaISLM(def, s, e.id, r, cond);
        assert.ok(t.trim().length > 20, `${e.id} vazia`);
        semMarcacao(t, e.id);
      }
      for (const campo of [...camposExtras(def, s), def.sinais[s].gatilho]) semMarcacao(adaptar(campo, cond), campo.slice(0, 40));
    });
  }
}
