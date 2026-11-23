// Glossário, notação e avisos sobre as fontes.

import { md, escapar } from '../texto.js';

export async function render(main, params, dados) {
  const g = dados.glossario;
  const grupos = g.grupos
    .map(
      (grupo) => `<h2>${escapar(grupo.nome)}</h2><dl class="glossario">${grupo.termos
        .map((t) => `<dt>${md(t.termo).replace(/^<p>|<\/p>$/g, '')}</dt><dd>${md(t.definicao).replace(/^<p>|<\/p>$/g, '')}</dd>`)
        .join('')}</dl>`,
    )
    .join('');
  main.innerHTML = `
    <div class="prosa">
      <h1>Glossário e notação</h1>
      <p class="texto-suave">${escapar(g.introducao)}</p>
      <h2>Diferenças de notação</h2>
      <div class="tabela-rolagem"><table>
        <thead><tr><th>Conceito</th><th>Este site</th><th>Onde aparece diferente</th></tr></thead>
        <tbody>${g.notacao.map((n) => `<tr><td>${md(n.conceito).replace(/^<p>|<\/p>$/g, '')}</td><td>${md(n.site).replace(/^<p>|<\/p>$/g, '')}</td><td>${md(n.outras).replace(/^<p>|<\/p>$/g, '')}</td></tr>`).join('')}</tbody>
      </table></div>
      ${grupos}
    </div>`;
}
