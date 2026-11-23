// Propriedades do modelo AD-BT-ERU que precisam valer qualquer que seja o choque (C&S 2006, caps. 10 e 11).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE, adY, btY, eruY, saldo, wPS, equilibrioMedio, equilibrioLongo, resolverChoque, calibrar, PARAMETROS_ABERTA } from '../js/modelo.js';

const perto = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
const inclinacao = (f, p, th = 1, d = 1e-5) => d / (f(th + d, p) - f(th, p)); // dθ/dy

test('A = (100, 1) está sobre AD, BT e ERU, com saldo zero', () => {
  assert.ok(perto(adY(1, BASE), 100));
  assert.ok(perto(btY(1, BASE), 100));
  assert.ok(perto(eruY(1, BASE), 100));
  assert.ok(Math.abs(saldo(100, 1, BASE)) < 1e-9);
});

test('AD e BT crescentes, BT mais plana que a AD, ERU decrescente', () => {
  const ad = inclinacao(adY, BASE);
  const bt = inclinacao(btY, BASE);
  const eru = inclinacao(eruY, BASE);
  assert.ok(ad > 0 && bt > 0, 'AD e BT crescentes no plano (y, θ)');
  assert.ok(bt < ad, 'BT mais plana que a AD (C&S 2006, cap. 10, seção 3)');
  assert.ok(eru < 0, 'ERU decrescente com φ > 0');
});

test('com φ = 0 a ERU é vertical', () => {
  const p = calibrar({ ...PARAMETROS_ABERTA, phi: 0, nu: 0 });
  assert.ok(perto(eruY(0.8, p), eruY(1.2, p)));
});

test('a ERU gira em torno de θ = 1 quando φ muda', () => {
  const p1 = calibrar({ ...PARAMETROS_ABERTA, phi: 0.5 });
  assert.ok(perto(eruY(1, p1), eruY(1, BASE)));
  assert.ok(Math.abs(inclinacao(eruY, p1)) < Math.abs(inclinacao(eruY, BASE)), 'mais aberta, ERU mais plana');
});

test('abaixo da BT há déficit e acima há superávit', () => {
  assert.ok(saldo(100, 0.95, BASE) < 0);
  assert.ok(saldo(100, 1.05, BASE) > 0);
});

test('PS decrescente em θ', () => {
  assert.ok(wPS(1.1, BASE) < wPS(1, BASE));
});

const fiscal = { modelo: { variacoes: { g: 3 } } };

test('expansão fiscal: mesmo B nos dois regimes; C com θ parado; D com y parado', () => {
  const fixo = resolverChoque(fiscal, '+', 'fixo');
  const flex = resolverChoque(fiscal, '+', 'flexivel');
  assert.ok(perto(fixo.B.y, flex.B.y) && perto(fixo.B.theta, flex.B.theta));
  assert.ok(perto(fixo.curto.theta, fixo.A.theta));
  assert.ok(perto(flex.curto.y, flex.A.y));
  // a simulação converge para B
  const fim = fixo.caminho[fixo.caminho.length - 1];
  assert.ok(perto(fim.y, fixo.B.y, 1e-4) && perto(fim.theta, fixo.B.theta, 1e-4));
});

test('choque de demanda puro mantém Z; choque de oferta e choque de comércio mudam Z', () => {
  const z = (def) => resolverChoque(def, '+', 'fixo');
  const d = z(fiscal);
  assert.ok(perto(d.Z.y, d.Z0.y));
  const s = z({ modelo: { variacoes: { zw: -0.01 } } });
  assert.ok(s.Z.y > s.Z0.y);
  const c = z({ modelo: { variacoes: { sy: 3 } } });
  assert.ok(!perto(c.Z.y, c.Z0.y));
});

test('regra 3: com choque na WS, w anda contra θ; com choque na PS, w sobe com o emprego', () => {
  const ws = resolverChoque({ modelo: { variacoes: { zw: -0.01 } } }, '+', 'fixo').tabela.medio;
  assert.equal(ws.theta, '↑');
  assert.equal(ws.w, '↓');
  const ps = resolverChoque({ modelo: { variacoes: { lambda: 0.03 } } }, '+', 'fixo').tabela.medio;
  assert.equal(ps.theta, '↑');
  assert.equal(ps.E, '↑');
  assert.equal(ps.w, '↑');
});

test('política monetária e paridade: médio prazo volta a A', () => {
  for (const [def, r] of [
    [{ modelo: { variacoes: { dM: 2 } } }, 'flexivel'],
    [{ modelo: { tipo: 'peg', desvalorizacao: 0.08 } }, 'fixo'],
  ]) {
    const c = resolverChoque(def, '+', r);
    assert.ok(perto(c.B.y, c.A.y) && perto(c.B.theta, c.A.theta));
    assert.equal(c.tabela.curto.y, '↑');
    assert.equal(c.tabela.inflacao, 'acima');
  }
});

test('choque externo de comércio no flexível: A\' tem comércio equilibrado', () => {
  const c = resolverChoque({ modelo: { variacoes: { sy: -3 } } }, '+', 'flexivel');
  assert.ok(Math.abs(saldo(c.curto.y, c.curto.theta, c.p1)) < 1e-6);
});

test('equilíbrios existem com os parâmetros padrão', () => {
  assert.ok(equilibrioMedio(BASE));
  assert.ok(equilibrioLongo(BASE));
});
