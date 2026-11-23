// Inicialização, roteamento por hash e carregamento dos dados. Todos os caminhos são relativos, para funcionar em usuario.github.io/<repositorio>/.

import * as inicio from './telas/inicio.js';
import * as passo from './telas/passo.js';
import * as laboratorio from './telas/laboratorio.js';
import * as glossario from './telas/glossario.js';
import * as fontes from './telas/fontes.js';
import * as calculadora from './telas/calculadora.js';
import * as treino from './telas/treino.js';
import * as resumos from './telas/resumos.js';
import * as mapa from './telas/mapa.js';
import { lerRota } from './rota.js';

const TELAS = { inicio, passo, laboratorio, calculadora, treino, resumos, mapa, glossario, fontes };

const cache = new Map();

export async function carregarJSON(caminho) {
  if (!cache.has(caminho)) {
    cache.set(
      caminho,
      fetch(caminho).then((r) => {
        if (!r.ok) throw new Error(`Não foi possível carregar ${caminho} (${r.status}).`);
        return r.json();
      }),
    );
  }
  return cache.get(caminho);
}

let dados = null;

async function carregarDados() {
  if (dados) return dados;
  const [indice, indiceMF, indice3eq, indiceISLM, regras, glos, refs] = await Promise.all([
    carregarJSON('dados/choques/indice.json'),
    carregarJSON('dados/choques/indice-mf.json'),
    carregarJSON('dados/choques/indice-3eq.json'),
    carregarJSON('dados/choques/indice-islm.json'),
    carregarJSON('dados/regras.json'),
    carregarJSON('dados/glossario.json'),
    carregarJSON('dados/fontes.json'),
  ]);
  const ids = indice.grupos.flatMap((g) => g.choques);
  const lista = await Promise.all(ids.map((id) => carregarJSON(`dados/choques/aberta/${id}.json`)));
  const choques = new Map(lista.map((c) => [c.id, c]));
  const carregarPasta = async (ind, pasta) => {
    const lst = await Promise.all(ind.grupos.flatMap((g) => g.choques).map((id) => carregarJSON(`dados/choques/${pasta}/${id}.json`)));
    return new Map(lst.map((c) => [c.id, c]));
  };
  const [choquesMF, choques3eq, choquesISLM] = await Promise.all([carregarPasta(indiceMF, 'mf'), carregarPasta(indice3eq, 'fechada'), carregarPasta(indiceISLM, 'islm')]);
  // o material de estudo (treino, resumos e mapa) é carregado só quando a tela precisa dele
  dados = { indice, choques, indiceMF, choquesMF, indice3eq, choques3eq, indiceISLM, choquesISLM, regras, glossario: glos, fontes: refs, carregar: carregarJSON };
  return dados;
}

async function desenhar() {
  const main = document.getElementById('conteudo');
  const { tela, params } = lerRota();
  const modulo = TELAS[tela] ?? TELAS.inicio;
  document.querySelectorAll('.abas a').forEach((a) => {
    if (a.dataset.aba === (TELAS[tela] ? tela : 'inicio')) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  try {
    const d = await carregarDados();
    await modulo.render(main, params, d);
  } catch (erro) {
    console.error(erro);
    main.innerHTML = `<div class="aviso-caixa"><p><strong>Erro ao carregar o conteúdo.</strong> ${String(erro.message)}</p>
      <p class="pequeno">Se você abriu o arquivo direto do disco, rode um servidor local (veja o README): os navegadores bloqueiam a leitura dos arquivos de dados fora de um servidor.</p></div>`;
  }
}

// As telas gravam o próprio estado com history.replaceState, que não dispara hashchange; então todo hashchange é navegação de verdade (link, voltar, avançar) e redesenha a tela, inclusive quando só os parâmetros mudam.
window.addEventListener('hashchange', () => {
  if (!location.hash.startsWith('#/')) return;
  desenhar().then(() => {
    // as telas com seções (resumos) rolam até a seção pedida; nas demais, a navegação começa no topo
    const alvo = lerRota().params.get('s');
    if (alvo && document.getElementById(`sec-${alvo}`)) return;
    window.scrollTo(0, 0);
    document.getElementById('conteudo').focus({ preventScroll: true });
  });
});

// O link "Pular para o conteúdo" leva o foco ao conteúdo sem trocar a rota.
document.querySelector('.pular')?.addEventListener('click', (ev) => {
  ev.preventDefault();
  document.getElementById('conteudo').focus();
});

function iniciarTema() {
  const botao = document.getElementById('botao-tema');
  const raiz = document.documentElement;
  const escuroAgora = () => raiz.dataset.tema === 'escuro' || (!raiz.dataset.tema && window.matchMedia('(prefers-color-scheme: dark)').matches);
  // o rótulo diz para qual tema o botão muda
  const rotular = () => {
    const t = escuroAgora() ? 'Mudar para o tema claro' : 'Mudar para o tema escuro';
    botao.setAttribute('aria-label', t);
    botao.title = t;
  };
  rotular();
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', rotular);
  botao.addEventListener('click', () => {
    raiz.dataset.tema = escuroAgora() ? 'claro' : 'escuro';
    try {
      localStorage.setItem('macrocp-tema', raiz.dataset.tema);
    } catch (_) {}
    rotular();
  });
}

// Quando o KaTeX termina de carregar, redesenha para trocar o TeX cru pelas fórmulas.
function aguardarKatex() {
  const s = document.querySelector('script[src*="katex"]');
  if (!s || window.katex) return;
  s.addEventListener('load', () => desenhar());
}

iniciarTema();
desenhar();
aguardarKatex();
