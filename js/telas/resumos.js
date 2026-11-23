// Tela "Resumos": um resumo por capítulo de Carlin e Soskice (2006), com as páginas das duas edições, escritos com palavras próprias, e as páginas explicativas com figuras interativas.

import { md, escapar, formula } from '../texto.js';
import { gravarRota } from '../rota.js';
import { ARQUIVOS_ESTUDO, caminhoResumo } from '../estudo.js';
import { montarInterativo } from './interativos.js';

const emLinha = (t) => md(t).replace(/^<p>|<\/p>$/g, '');

/** Carrega o índice e todos os resumos (são poucos e pequenos). */
export async function carregarResumos(dados) {
  const indice = await dados.carregar(ARQUIVOS_ESTUDO.resumos);
  const ids = [...indice.capitulos, ...indice.explicadores];
  const lista = await Promise.all(ids.map((id) => dados.carregar(caminhoResumo(id))));
  return { indice, mapa: new Map(lista.map((r) => [r.id, r])) };
}

function links(lista) {
  if (!lista?.length) return '';
  return lista.map((l) => `<a href="${escapar(l.rota)}">${escapar(l.rotulo)}</a>`).join('; ');
}

export async function render(main, params, dados) {
  const { indice, mapa } = await carregarResumos(dados);
  const id = mapa.has(params.get('cap')) ? params.get('cap') : indice.capitulos[0];
  const r = mapa.get(id);
  const item = (k) => {
    const x = mapa.get(k);
    return `<li><a href="#/resumos?cap=${k}" ${k === id ? 'aria-current="page"' : ''}>${escapar(x.rotulo)}: ${escapar(x.titulo)}</a></li>`;
  };
  const meta = [
    r.paginas2006 ? `C&amp;S 2006: ${emLinha(r.paginas2006)}` : '',
    r.cs2024 ? `C&amp;S 2024: ${emLinha(r.cs2024)}` : '',
  ].filter(Boolean);
  const secoes = r.secoes
    .map((s) => {
      const fontes = [s.p2006 && `2006: ${emLinha(s.p2006)}`, s.p2024 && `2024: ${emLinha(s.p2024)}`].filter(Boolean).join(' | ');
      return `<section class="secao-resumo" id="sec-${s.id}" tabindex="-1">
        <h2>${escapar(s.titulo)}</h2>
        ${fontes ? `<p class="pequeno texto-suave">${fontes}</p>` : ''}
        ${md(s.texto)}
        ${s.interativo ? `<div class="interativo" data-interativo="${s.interativo}"></div>` : ''}
        ${s.site?.length ? `<p class="pequeno"><strong>No site:</strong> ${links(s.site)}.</p>` : ''}
      </section>`;
    })
    .join('');
  main.innerHTML = `
    <div class="resumos-grade">
      <nav class="resumos-nav" aria-label="Resumos">
        <h2>Capítulos (C&amp;S 2006)</h2>
        <ul>${indice.capitulos.map(item).join('')}</ul>
        <h2>Páginas explicativas</h2>
        <ul>${indice.explicadores.map(item).join('')}</ul>
      </nav>
      <article class="prosa resumo">
        <h1>${escapar(r.rotulo)}: ${escapar(r.titulo)}</h1>
        <p class="pequeno texto-suave">${meta.join('<br />')}</p>
        ${r.aviso ? `<div class="aviso-caixa">${md(r.aviso)}</div>` : ''}
        ${r.exercicios ? `<p class="cartao chamada-exercicios"><a href="${escapar(r.exercicios)}">Respostas comentadas das questões de fim de capítulo</a> (checklist e problemas do livro).</p>` : ''}
        ${r.ideia ? `<div class="cartao ideia"><h2>Ideia central</h2>${md(r.ideia)}</div>` : ''}
        ${r.secoes.length > 2 ? `<nav class="sumario" aria-label="Seções deste resumo"><ol>${r.secoes.map((s) => `<li><a href="#/resumos?cap=${id}&amp;s=${s.id}">${escapar(s.titulo)}</a></li>`).join('')}</ol></nav>` : ''}
        ${secoes}
        ${r.equacoes?.length ? `<h2>Equações do capítulo</h2><dl class="glossario">${r.equacoes.map((e) => `<dt>${escapar(e.nome)}</dt><dd>${formula(e.tex, true)}${e.nota ? `<p class="pequeno texto-suave">${emLinha(e.nota)}</p>` : ''}</dd>`).join('')}</dl>` : ''}
        ${r.figuras?.length ? `<h2>Figuras do livro para rever</h2><ul>${r.figuras.map((f) => `<li>${emLinha(f)}</li>`).join('')}</ul>` : ''}
        ${r.pegadinhas?.length ? `<h2>Pegadinhas</h2><ul>${r.pegadinhas.map((f) => `<li>${emLinha(f)}</li>`).join('')}</ul>` : ''}
      </article>
    </div>`;
  main.querySelectorAll('[data-interativo]').forEach((el) => montarInterativo(el.dataset.interativo, el, r));
  gravarRota('resumos', { cap: id, ...(params.get('s') ? { s: params.get('s') } : {}) });
  const alvo = params.get('s') && main.querySelector(`#sec-${CSS.escape(params.get('s'))}`);
  if (alvo) {
    alvo.scrollIntoView();
    alvo.focus({ preventScroll: true });
  }
}
