// A calculadora resolve exemplos numéricos com resultados conhecidos: mercado de bens, IS-LM com juro fixo, ISXM com saldos setoriais, viés inflacionário e Marshall-Lerner.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bensFechada, moedaParaJuro, juroParaProduto, isxm, thetaParaProduto, viesInflacionario, marshallLerner, balancoPagamentos } from '../js/modelo.js';

const perto = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} != ${b}`);

const bensEndogenos = { c0: 150, c1: 0.6, T: 100, h0: 100, h1: 0.1, h2: 1000, i: 0.1, g0: 50, g1: 0.1 };

test('bens com gasto e investimento que dependem da renda: k = 5, Y = 700, M = 250, Sg = -20, Sp = 90, I = 70', () => {
  const r = bensFechada(bensEndogenos);
  perto(r.k, 5);
  perto(r.Y, 700);
  perto(moedaParaJuro({ ly: 0.5, li: 1000, Y: r.Y, i: 0.1 }), 250);
  perto(r.Sg, -20);
  perto(r.Sp, 90);
  perto(r.I, 70);
  perto(r.conferencia, 0);
});

test('corte do gasto: Y = 600 com superávit; i = 0,08 e M = 270 para manter Y = 700', () => {
  const r = bensFechada({ ...bensEndogenos, g0: 30 });
  perto(r.Y, 600);
  perto(r.G, 90);
  assert.ok(r.Sg > 0);
  perto(moedaParaJuro({ ly: 0.5, li: 1000, Y: r.Y, i: 0.1 }), 200);
  const i = juroParaProduto({ ...bensEndogenos, g0: 30 }, 700);
  perto(i, 0.08);
  perto(moedaParaJuro({ ly: 0.5, li: 1000, Y: 700, i }), 270);
});

test('mercado de bens simples: Y = 1200, C = 800, Sp = 200, Sg = -50; orçamento equilibrado com multiplicador 1', () => {
  const r = bensFechada({ c0: 100, c1: 0.7, T: 200, h0: 150, g0: 250 });
  perto(r.Y, 1200);
  perto(r.C, 800);
  perto(r.Sp, 200);
  perto(r.Sg, -50);
  const r2 = bensFechada({ c0: 100, c1: 0.7, T: 300, h0: 150, g0: 350 });
  perto(r2.Y - r.Y, 100);
});

test('paradoxo da parcimônia: menor propensão a consumir reduz o produto', () => {
  perto(bensFechada({ c0: 200, c1: 0.8, h0: 200 }).Y, 2000);
  perto(bensFechada({ c0: 200, c1: 0.6, h0: 200 }).Y, 1000);
  perto(bensFechada({ c0: 200, c1: 0.8, h0: 200 }).Sp, bensFechada({ c0: 200, c1: 0.6, h0: 200 }).Sp);
  perto(bensFechada({ c0: 200, c1: 0.8, T: 100, h0: 200, g0: 150 }).Y, 2350);
  perto(bensFechada({ c0: 200, c1: 0.7, T: 100, h0: 200, g0: 150 }).Y, 1600);
});

const aberta = { c0: 1.16, cy: 0.6, ty: 0.2, a0: 2, a1: 0.5, rstar: 2, g: 2, x0: 1, x2: 0.5, m1: 0.2, m2: 0.1, theta: 1 };

test('ISXM: y = 8, y_BT = 8, saldos 0,4, -0,4 e 0', () => {
  const r = isxm(aberta);
  perto(r.y, 8);
  perto(r.yBT, 8);
  perto(r.privado, 0.4);
  perto(r.governo, -0.4);
  perto(r.ile, 0, 1e-9);
});

test('expansão fiscal no flexível: θ = 2/3 mantém y = 8, com y_BT = 7 e saldo -0,2', () => {
  const v = { ...aberta, g: 2.2 };
  const th = thetaParaProduto(v, 8);
  perto(th, 2 / 3);
  const r = isxm({ ...v, theta: th });
  perto(r.y, 8);
  perto(r.yBT, 7);
  perto(r.bt, -0.2);
  perto(r.privado, 0.4);
  perto(r.governo, -0.6);
  perto(r.ile, -0.2);
});

test('viés inflacionário: viés de 0,02 (π = 5%) e de 0,01 com β dobrado (π = 4%)', () => {
  perto(viesInflacionario({ piT: 0.03, alpha: 1, beta: 1, hiatoMeta: 0.02 }).pi, 0.05);
  perto(viesInflacionario({ piT: 0.03, alpha: 1, beta: 2, hiatoMeta: 0.02 }).pi, 0.04);
});

test('Marshall-Lerner: saldos 0,255 com elasticidades 0,75 e 0,5 e -0,245 com 0,25 e 0,5', () => {
  perto(marshallLerner({ ex: 0.75, em: 0.5, d: 0.01 }).bt, 0.255);
  perto(marshallLerner({ ex: 0.25, em: 0.5, d: 0.01 }).bt, -0.245);
});

test('Balanço de pagamentos: déficit em TC financiado por capital deixa as reservas paradas', () => {
  const r = balancoPagamentos({ X: 90, M: 100, INT: -2, F: 12 });
  perto(r.TC, -12);
  perto(r.dR, 0);
});
