// Fontes: as duas edições do livro e as observações sobre o texto do livro.

import { md, escapar } from '../texto.js';

export async function render(main, params, dados) {
  const f = dados.fontes;
  const sec = (titulo, itens) => `<h2>${escapar(titulo)}</h2><ul>${itens.map((i) => `<li>${md(i).replace(/^<p>|<\/p>$/g, '')}</li>`).join('')}</ul>`;
  main.innerHTML = `
    <div class="prosa">
      <h1>Fontes</h1>
      <p class="texto-suave">${escapar(f.introducao)}</p>
      ${sec('Livro', f.livro)}
      ${f.erros?.length ? sec('Observações sobre o texto do livro', f.erros) : ''}
    </div>`;
}
