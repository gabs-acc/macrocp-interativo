// Tela "Mapa": onde cada tópico está nas duas edições do livro (2006 e 2024) e no site. A tabela sai das seções dos resumos.

import { md, escapar } from '../texto.js';
import { gravarRota } from '../rota.js';
import { carregarResumos } from './resumos.js';

const emLinha = (t) => md(t).replace(/^<p>|<\/p>$/g, '');
const semAcento = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export async function render(main, params, dados) {
  const { indice, mapa } = await carregarResumos(dados);
  const resumos = [...indice.capitulos, ...indice.explicadores].map((id) => mapa.get(id));
  main.innerHTML = `
    <h1>Mapa dos tópicos</h1>
    <p class="texto-suave">Cada linha é uma seção dos resumos: onde o assunto está nas duas edições de Carlin e Soskice e onde ele aparece no site.</p>
    <div class="controles">
      <div class="controle" style="flex:1; min-width:220px"><label for="mapa-busca">Filtrar</label><input type="search" id="mapa-busca" placeholder="por exemplo: Phillips, prêmio de risco, overshooting" value="${escapar(params.get('q') ?? '')}" /></div>
    </div>
    <div id="mapa-corpo">${tabela(resumos)}</div>`;
  const corpo = main.querySelector('#mapa-corpo');
  const busca = main.querySelector('#mapa-busca');
  const filtrar = () => {
    // o texto digitado vale como frase, sem diferenciar acentos e maiúsculas
    const frase = semAcento(busca.value).trim().replace(/\s+/g, ' ');
    corpo.querySelectorAll('tbody tr').forEach((tr) => {
      tr.hidden = !!frase && !semAcento(tr.textContent).replace(/\s+/g, ' ').includes(frase);
    });
    gravarRota('mapa', busca.value ? { q: busca.value } : {});
  };
  busca.addEventListener('input', filtrar);
  filtrar();
}

function tabela(resumos) {
  const linhas = resumos.flatMap((r) =>
    r.secoes.map(
      (s) => `<tr>
        <td>${escapar(r.rotulo)}: ${escapar(r.titulo)}</td>
        <td><a href="#/resumos?cap=${r.id}&amp;s=${s.id}">${escapar(s.titulo)}</a></td>
        <td>${s.p2006 ? emLinha(s.p2006) : ''}</td>
        <td>${s.p2024 ? emLinha(s.p2024) : ''}</td>
        <td>${(s.site ?? []).map((l) => `<a href="${escapar(l.rota)}">${escapar(l.rotulo)}</a>`).join('; ')}</td>
      </tr>`,
    ),
  );
  return `<div class="tabela-rolagem"><table class="tabela-mapa">
    <thead><tr><th>Capítulo ou página</th><th>Seção do resumo</th><th>C&amp;S 2006</th><th>C&amp;S 2024</th><th>No site</th></tr></thead>
    <tbody>${linhas.join('')}</tbody></table></div>`;
}
