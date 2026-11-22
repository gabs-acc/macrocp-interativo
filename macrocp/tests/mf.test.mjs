// Mundell-Fleming: propriedades do modelo (resultados clássicos do cap. 9 de 2006) e coerência dos dados de cada choque com o modelo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolverMF, calibrarMF, equilibrioMF, btMF, yBTmf, isxmY, lmI, pdjI } from '../js/modelo.js';
import { adaptar } from '../js/telas/passo.js';
import { condicoesMF, textoEtapaMF, ETAPAS_MF } from '../js/telas/passo-mf.js';

const perto = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} != ${b}`);

test('calibração: A satisfaz ISXM, LM e PDJ, com comércio equilibrado', () => {
  const p = calibrarMF();
  perto(isxmY(p.istar + p.rho, p.e0, p), p.y0);
  perto(lmI(p.y0, p), p.istar + p.rho);
  perto(pdjI(p.e0, p), p.istar + p.rho);
  perto(btMF(p.y0, p.e0, p), 0);
  perto(yBTmf(p.e0, p), p.y0);
});

test('mobilidade perfeita: monetária ineficaz no fixo, fiscal ineficaz no flexível (C&S 2006, cap. 9, seção 5)', () => {
  const mon = { modelo: { variacoes: { credito: 4 } } };
  const fis = { modelo: { variacoes: { g: 3 } } };
  const mFixo = resolverMF(mon, '+', 'fixo');
  perto(mFixo.Z.y, mFixo.A.y);
  assert.equal(mFixo.tabela.reservas, '↓');
  const fFlex = resolverMF(fis, '+', 'flexivel');
  perto(fFlex.Z.y, fFlex.A.y);
  assert.equal(fFlex.tabela.e, '↓');
  // fiscal no fixo: multiplicador inteiro da economia aberta
  const fFixo = resolverMF(fis, '+', 'fixo');
  const p = fFixo.p0;
  perto(fFixo.Z.y - fFixo.A.y, 3 / (1 - p.cy * (1 - p.ty) + p.m1));
});

test('expectativas graduais: A -> B -> C -> ... converge para Z (Fig. 9.11a)', () => {
  const c = resolverMF({ modelo: { variacoes: { credito: 4 } } }, '+', 'flexivel');
  assert.ok(c.caminho.length > 4);
  const penultimo = c.caminho[c.caminho.length - 2];
  perto(penultimo.e, c.Z.e, 1e-4);
  perto(penultimo.y, c.Z.y, 1e-4);
  // o câmbio sobe de forma monótona
  for (let k = 1; k < c.caminho.length; k++) assert.ok(c.caminho[k].e >= c.caminho[k - 1].e - 1e-9);
});

test('expectativas racionais sem rigidez: salto direto de A para Z (Fig. 9.11b)', () => {
  const c = resolverMF({ modelo: { variacoes: { credito: 4 } } }, '+', 'flexivel', { expectativas: 'racionais', rigidez: false });
  assert.equal(c.caminho.length, 2);
  assert.equal(c.overshooting, false);
});

test('overshooting na contração com rigidez: o câmbio aprecia além de e_Z e depois volta (C&S 2006, Fig. 9.12)', () => {
  const c = resolverMF({ modelo: { variacoes: { credito: 4 } } }, '-', 'flexivel', { expectativas: 'racionais', rigidez: true });
  const B = c.caminho[1];
  assert.ok(B.e < c.Z.e && c.Z.e < c.A.e, 'e_B < e_Z < e_A');
  perto(B.y, c.A.y);
  assert.ok(B.i > c.A.i, 'o juro sobe no impacto');
  assert.equal(c.overshooting, true);
  // a fiscal com rigidez vai direto a Z, sem overshooting
  const f = resolverMF({ modelo: { variacoes: { g: 3 } } }, '+', 'flexivel', { expectativas: 'racionais', rigidez: true });
  assert.equal(f.overshooting, false);
});

test('curva J e falha de Marshall-Lerner na desvalorização (C&S 2006, cap. 9, seção 1.6)', () => {
  const peg = { regimes: ['fixo'], modelo: { relativas: { ebar: 1.1 } } };
  const j = resolverMF(peg, '+', 'fixo', { ml: 'curvaJ' });
  const bt = j.caminho.map((q) => btMF(q.y, q.e, j.p1, q.n));
  assert.ok(bt[1] < 0 && bt[bt.length - 1] > 0, 'o saldo piora antes de melhorar');
  assert.equal(j.tabela.y, '↑');
  const f = resolverMF(peg, '+', 'fixo', { ml: 'falha' });
  assert.equal(f.tabela.y, '↓');
  assert.equal(f.tabela.saldo, 'déficit');
});

test('mobilidade nula com câmbio flexível: comércio equilibrado em Z e depreciação com a expansão fiscal', () => {
  const c = resolverMF({ modelo: { variacoes: { g: 3 } } }, '+', 'flexivel', { mobilidade: 'nula' });
  perto(btMF(c.Z.y, c.Z.e, c.p1), 0, 1e-8);
  assert.equal(c.tabela.e, '↑');
  assert.equal(c.tabela.y, '↑');
});

test('parada súbita: o desfecho depende das reservas', () => {
  const def = { regimes: ['fixo'], modelo: { tipo: 'sudden-stop', variacoes: { rho: 0.04 }, parametros: { R0: 10 } } };
  const pouco = resolverMF(def, '+', 'fixo');
  assert.equal(pouco.colapso, true);
  assert.equal(pouco.tabela.e, '↑');
  perto(pouco.reservas.final, 0);
  const muito = resolverMF(def, '+', 'fixo', { reservas: 11 });
  assert.equal(muito.colapso, false);
  assert.equal(muito.tabela.e, '=');
});

test('esterilização: moeda parada e reservas que mudam a cada período', () => {
  const def = { regimes: ['fixo'], modelo: { tipo: 'esterilizacao', variacoes: { credito: 4 } } };
  const exp = resolverMF(def, '+', 'fixo');
  const R = exp.caminho.map((q) => q.R);
  for (let k = 2; k < R.length; k++) assert.ok(R[k] <= R[k - 1]);
  perto(R[R.length - 1], 0);
  for (const q of exp.caminho.slice(1)) perto(q.M, exp.p1.M);
  const con = resolverMF(def, '-', 'fixo');
  assert.ok(con.caminho[con.caminho.length - 1].R > con.p0.R0);
});

test('equilíbrio flexível com expectativa dada: PDJ vale com e^E fora do câmbio de Z', () => {
  const c = resolverMF({ modelo: { tipo: 'expectativa', variacoes: { eE: 0.04 } } }, '+', 'flexivel');
  perto(c.Z.i, pdjI(c.Z.e, c.p1));
  assert.ok(c.Z.i > c.p1.istar + c.p1.rho);
});

// dados dos choques
const raiz = new URL('../dados/choques/', import.meta.url);
const indice = JSON.parse(readFileSync(new URL('indice-mf.json', raiz), 'utf8'));
const ids = indice.grupos.flatMap((g) => g.choques);
const OPCOES = [
  {},
  { expectativas: 'racionais', rigidez: true },
  { expectativas: 'racionais', rigidez: false },
  { ml: 'curvaJ' },
  { ml: 'falha' },
];

for (const id of ids) {
  const def = JSON.parse(readFileSync(new URL(`mf/${id}.json`, raiz), 'utf8'));
  const regimes = def.regimes ?? ['fixo', 'flexivel'];

  test(`MF ${id}: estrutura`, () => {
    assert.equal(def.id, id);
    assert.ok(def.refs?.cs2006 && def.refs?.cs2024, 'referências');
    for (const s of ['+', '-']) {
      const sinal = def.sinais[s];
      assert.ok(sinal?.nome && sinal.gatilho, `${s}: nome e gatilho`);
      for (const e of ETAPAS_MF.map((x) => x.id)) {
        const v = sinal.etapas?.[e] ?? def.comum?.etapas?.[e];
        assert.ok(v, `${s}: falta a etapa ${e}`);
        if (typeof v === 'object') for (const r of regimes) assert.ok(v[r], `${s}: etapa ${e} sem texto para ${r}`);
      }
      for (const r of regimes) assert.ok(sinal.resultado?.[r], `${s}: resultado para ${r}`);
    }
  });

  for (const s of ['+', '-']) {
    for (const r of regimes) {
      test(`MF ${id} ${s} ${r}: resultado declarado = modelo`, () => {
        const c = resolverMF(def, s, r);
        assert.ok(!c.indisponivel);
        for (const [k, v] of Object.entries(def.sinais[s].resultado[r])) assert.equal(c.tabela[k], v, k);
      });
      test(`MF ${id} ${s} ${r}: textos sem marcação sobrando, em todas as opções`, () => {
        for (const o of OPCOES) {
          if (r === 'flexivel' && o.ml === 'falha') continue;
          const c = resolverMF(def, s, r, o);
          const cond = condicoesMF(r, c);
          for (const e of ETAPAS_MF) {
            const t = textoEtapaMF(def, s, e.id, r, cond, c);
            assert.ok(t.trim().length > 20, `etapa ${e.id} vazia com ${JSON.stringify(o)}`);
            assert.ok(!t.includes('[[') && !t.includes(']]'), `etapa ${e.id} com marcação`);
          }
          const sinal = def.sinais[s];
          for (const campo of [sinal.intuicao, def.espelho, def.aviso, ...(sinal.naoMuda ?? []), ...(sinal.ressalvas ?? []), ...(sinal.pegadinhas ?? [])]) {
            if (!campo) continue;
            const t = adaptar(campo, cond);
            assert.ok(!t.includes('[[') && !t.includes(']]'), `campo com marcação: ${campo.slice(0, 40)}`);
          }
        }
      });
    }
  }
}
