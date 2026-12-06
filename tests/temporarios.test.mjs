// Choques temporários na economia aberta (regra 6 do guia de choques): o choque original seguido do choque oposto, a partir de onde a economia está.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolverChoque, choqueTemporavel } from '../js/modelo.js';
import { fatos, tabelaResultado, estadoEtapa } from '../js/telas/passo.js';
import { rotulos } from '../js/telas/passo.js';
import { ETAPA_COMUM, etapasTemporario, rotulosVolta, textoVolta, cartaoTemporario } from '../js/telas/passo-volta.js';

const raiz = new URL('../dados/choques/', import.meta.url);
const ler = (id) => JSON.parse(readFileSync(new URL(`aberta/${id}.json`, raiz), 'utf8'));
const ids = JSON.parse(readFileSync(new URL('indice.json', raiz), 'utf8')).grupos.flatMap((g) => g.choques);
const dist = (p, q) => Math.hypot(p.y - q.y, (p.theta - q.theta) * 100);

for (const id of ids) {
  const def = ler(id);
  const regimes = def.regimes ?? ['fixo', 'flexivel'];
  if (!choqueTemporavel(def)) {
    test(`${id}: choque sem versão temporária`, () => {
      const c = resolverChoque(def, '+', regimes[0], { duracao: 'medio' });
      assert.equal(c.volta, undefined);
    });
    continue;
  }
  for (const s of ['+', '-']) for (const r of regimes) for (const q of ['curto', 'medio']) {
    test(`${id} ${s} ${r} (volta no ${q}): a economia volta a A, e os textos e a conferência existem`, () => {
      const c = resolverChoque(def, s, r, { duracao: q });
      assert.ok(c.volta, 'sem volta');
      const v = c.volta;
      // fim da volta: o caminho termina em A
      assert.ok(dist(v.caminho[v.caminho.length - 1], c.A) < 1e-4, 'não volta a A');
      assert.ok(dist(v.B, c.A) < 1e-6, 'o médio prazo da volta é A');
      // ponto de partida da volta: onde a economia está
      const ponto = q === 'curto' ? c.curto : c.B;
      assert.ok(dist(v.A, ponto) < 1e-9, 'a volta não parte do lugar certo');
      // em (a), a volta no curto prazo desfaz o impacto sem inflação transitória
      if (q === 'curto') assert.equal(v.tabela.inflacao, 'igual');
      const rot = rotulos(def, r, s);
      const rotV = rotulosVolta(c, rot);
      for (const e of etapasTemporario(q)) {
        if (!e.id.startsWith('volta')) continue;
        const t = textoVolta(e.id, c, rot, rotV);
        assert.ok(t.trim().length > 40 && !t.includes('[['), `${e.id}: texto`);
        assert.ok(Array.isArray(fatos(ETAPA_COMUM[e.id], v, rotV)));
        assert.ok(estadoEtapa(ETAPA_COMUM[e.id], v, rotV).valores);
      }
      assert.ok(tabelaResultado(v, { colunas: ['a', 'b', 'c'] }).includes('<table'));
      assert.ok(cartaoTemporario(c, r).length >= 4);
    });
  }
}

const ciclo = (id, s, r, q) => resolverChoque(ler(id), s, r, { duracao: q });

test('expansão fiscal temporária que reverte no médio prazo: tabela do guia (fixo e flexível)', () => {
  const fixo = ciclo('fiscal', '+', 'fixo', 'medio').volta;
  assert.equal(fixo.tabela.curto.y, '↓');
  assert.equal(fixo.tabela.curto.theta, '=');
  assert.equal(fixo.tabela.inflacao, 'abaixo');
  const flex = ciclo('fiscal', '+', 'flexivel', 'medio').volta;
  assert.equal(flex.tabela.curto.y, '=');
  assert.equal(flex.tabela.curto.theta, '↑');
  assert.equal(flex.tabela.inflacao, 'acima');
});

test('demanda negativa e comércio negativo temporários: a volta é o oposto da expansão fiscal', () => {
  for (const id of ['demanda-privada', 'comercio-externo', 'juro-mundial']) {
    const s = id === 'juro-mundial' ? '+' : '-';
    const fixo = ciclo(id, s, 'fixo', 'medio').volta;
    assert.equal(fixo.tabela.curto.y, '↑', `${id} fixo`);
    assert.equal(fixo.tabela.curto.theta, '=');
    assert.equal(fixo.tabela.inflacao, 'acima');
    const flex = ciclo(id, s, 'flexivel', 'medio').volta;
    assert.equal(flex.tabela.curto.theta, '↓', `${id} flexível`);
    assert.equal(flex.tabela.inflacao, 'abaixo');
  }
});

test('oferta temporária: nada no curto prazo da volta, e a inflação transitória tem o sinal oposto', () => {
  const fav = ciclo('oferta-ws', '+', 'fixo', 'medio');
  assert.equal(fav.tabela.inflacao, 'abaixo');
  assert.equal(fav.volta.tabela.curto.y, '=');
  assert.equal(fav.volta.tabela.curto.theta, '=');
  assert.equal(fav.volta.tabela.inflacao, 'acima');
  const adv = ciclo('oferta-ws', '-', 'flexivel', 'medio');
  assert.equal(adv.volta.tabela.inflacao, 'abaixo');
});

test('petróleo temporário: a volta do aumento tem y maior no fixo e θ menor no flexível', () => {
  const fixo = ciclo('petroleo', '+', 'fixo', 'medio').volta;
  assert.equal(fixo.tabela.curto.y, '↑');
  assert.equal(fixo.tabela.inflacao, 'abaixo');
  const flex = ciclo('petroleo', '+', 'flexivel', 'medio').volta;
  assert.equal(flex.tabela.curto.theta, '↓');
  assert.equal(flex.tabela.inflacao, 'abaixo');
});

test('política monetária temporária: no flexível, a volta é uma contração monetária a partir de A; no fixo não há nada', () => {
  const flex = ciclo('monetaria', '+', 'flexivel', 'medio');
  assert.equal(flex.tabela.curto.y, '↑');
  assert.equal(flex.volta.tabela.curto.y, '↓');
  assert.equal(flex.volta.tabela.curto.theta, '↓');
  assert.equal(flex.volta.tabela.inflacao, 'abaixo');
  const fixo = ciclo('monetaria', '+', 'fixo', 'medio');
  assert.equal(fixo.volta.tabela.curto.y, '=');
});

test('desvalorização temporária no câmbio fixo: desfeita é uma revalorização, com os preços já mais altos', () => {
  const c = ciclo('peg', '+', 'fixo', 'medio');
  assert.equal(c.tabela.curto.y, '↑');
  assert.equal(c.volta.tabela.curto.y, '↓');
  assert.equal(c.volta.tabela.curto.theta, '↓');
  assert.equal(c.volta.tabela.inflacao, 'abaixo');
  // se a volta é imediata, só o impacto aparece
  const imediata = ciclo('peg', '+', 'fixo', 'curto');
  assert.equal(imediata.volta.tabela.inflacao, 'igual');
});

test('as etapas da volta: curto prazo tem cinco; médio prazo, nove', () => {
  assert.equal(etapasTemporario('curto').length, 5);
  assert.equal(etapasTemporario('medio').length, 9);
  assert.equal(etapasTemporario('medio').at(-1).id, 'volta-fim');
});
