// Confere, para cada choque, sinal e regime, que os resultados escritos nos dados batem com o modelo, e que todas as etapas têm texto.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolverChoque } from '../js/modelo.js';

const raiz = new URL('../dados/choques/', import.meta.url);
const indice = JSON.parse(readFileSync(new URL('indice.json', raiz), 'utf8'));
const ids = indice.grupos.flatMap((g) => g.choques);
const ETAPAS = ['partida', 'diagnostico', 'curto', 'pressao', 'ajuste', 'medio', 'longo', 'politica'];

for (const id of ids) {
  const def = JSON.parse(readFileSync(new URL(`aberta/${id}.json`, raiz), 'utf8'));
  const regimes = def.regimes ?? ['fixo', 'flexivel'];

  test(`${id}: estrutura`, () => {
    assert.equal(def.id, id);
    for (const s of ['+', '-']) {
      const sinal = def.sinais[s];
      assert.ok(sinal, `${id} sem o sinal ${s}`);
      assert.ok(sinal.nome && sinal.gatilho, `${id} ${s}: nome e gatilho`);
      for (const e of ETAPAS) {
        const v = sinal.etapas?.[e] ?? def.comum?.etapas?.[e];
        assert.ok(v, `${id} ${s}: falta a etapa ${e}`);
        if (typeof v === 'object') for (const r of regimes) assert.ok(v[r] || v.ambos, `${id} ${s}: etapa ${e} sem texto para ${r}`);
      }
    }
  });

  for (const s of ['+', '-']) {
    const decl = def.sinais[s].resultado;
    if (!decl) continue;
    for (const r of regimes) {
      test(`${id} ${s} ${r}: resultado declarado = modelo`, () => {
        const c = resolverChoque(def, s, r);
        assert.ok(!c.indisponivel, 'cenário indisponível');
        const T = c.tabela;
        const curto = decl.curto?.[r] ?? decl.curto?.ambos;
        for (const [k, v] of Object.entries(curto ?? {})) assert.equal(T.curto[k], v, `curto prazo, ${k}`);
        for (const [k, v] of Object.entries(decl.medio ?? {})) {
          const esperado = typeof v === 'object' ? v[r] : v;
          if (esperado !== undefined) assert.equal(T.medio[k], esperado, `médio prazo, ${k}`);
        }
        for (const [k, v] of Object.entries(decl.longo ?? {})) assert.equal(T.longo[k], v, `longo prazo, ${k}`);
        const infl = decl.inflacao?.[r] ?? decl.inflacao?.ambos;
        if (infl) assert.equal(T.inflacao, infl, 'inflação transitória');
        const pos = decl.posicaoCurto?.[r];
        if (pos) assert.equal(c.posicaoCurto, pos, 'posição do curto prazo em relação à ERU');
      });
    }
  }
}
