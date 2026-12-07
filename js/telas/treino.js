// Tela "Treino": questões próprias com resposta esperada (situação inicial, mecanismo, resultado, intuição e critérios de correção), verdadeiro ou falso com justificativa e respostas comentadas das questões de fim de capítulo do livro (C&S 2006, caps. 9 a 11).

import { md, escapar } from '../texto.js';
import { gravarRota } from '../rota.js';
import { ARQUIVOS_ESTUDO, conferirNumero, embaralhar } from '../estudo.js';

const TIPOS = { discursiva: 'Discursiva', calculo: 'Cálculo', identificacao: 'Identificação' };
const emLinha = (t) => md(t).replace(/^<p>|<\/p>$/g, '');

function lerLocal(chave) {
  try {
    return localStorage.getItem(chave) ?? '';
  } catch (_) {
    return '';
  }
}
function gravarLocal(chave, valor) {
  try {
    if (valor) localStorage.setItem(chave, valor);
    else localStorage.removeItem(chave);
  } catch (_) {}
}

function links(lista) {
  if (!lista?.length) return '';
  return `<ul class="links-estudo">${lista.map((l) => `<li><a href="${escapar(l.rota)}">${escapar(l.rotulo)}</a></li>`).join('')}</ul>`;
}

function refs(r) {
  if (!r) return '';
  const linhas = [];
  if (r.cs2006) linhas.push(`<li>C&amp;S 2006: ${emLinha(r.cs2006)}</li>`);
  if (r.cs2024) linhas.push(`<li>C&amp;S 2024: ${emLinha(r.cs2024)}</li>`);
  return linhas.length ? `<h3>Referências</h3><ul class="lista-compacta pequeno">${linhas.join('')}</ul>` : '';
}

function seletorTema(temas, atual, id) {
  return `<div class="controle"><label for="${id}">Tema</label><select id="${id}"><option value="">Todos os temas</option>${Object.entries(temas)
    .map(([k, nome]) => `<option value="${k}" ${k === atual ? 'selected' : ''}>${escapar(k)}: ${escapar(nome)}</option>`)
    .join('')}</select></div>`;
}

export async function render(main, params, dados) {
  const [Q, V, LV] = await Promise.all([dados.carregar(ARQUIVOS_ESTUDO.questoes), dados.carregar(ARQUIVOS_ESTUDO.vf), dados.carregar(ARQUIVOS_ESTUDO.livro)]);
  const temas = Q.temas;
  const modo = ['vf', 'livro'].includes(params.get('v')) ? params.get('v') : 'questoes';
  const intro = { questoes: Q.introducao, vf: V.introducao, livro: LV.introducao }[modo];
  main.innerHTML = `
    <h1>Treino</h1>
    <p class="texto-suave">${escapar(intro)}</p>
    <div class="controles"><div class="controle"><span class="rotulo" id="rot-modo">Formato</span><div class="segmentado" role="group" aria-labelledby="rot-modo">
      <button type="button" data-modo="questoes" aria-pressed="${modo === 'questoes'}">Questões com resposta esperada</button>
      <button type="button" data-modo="vf" aria-pressed="${modo === 'vf'}">Verdadeiro ou falso</button>
      <button type="button" data-modo="livro" aria-pressed="${modo === 'livro'}">Exercícios do livro</button>
    </div></div></div>
    <div id="treino-corpo"></div>`;
  main.querySelectorAll('[data-modo]').forEach((b) =>
    b.addEventListener('click', () => {
      const p = new URLSearchParams(b.dataset.modo === 'questoes' ? {} : { v: b.dataset.modo });
      gravarRota('treino', p);
      render(main, p, dados);
    }),
  );
  const corpo = main.querySelector('#treino-corpo');
  if (modo === 'vf') renderVF(corpo, params, V, temas);
  else if (modo === 'livro') renderLivro(corpo, params, LV);
  else renderQuestoes(corpo, params, Q, temas);
}

// ---------------------------------------------------------------------------------------
// Exercícios de fim de capítulo do livro, com respostas comentadas
// ---------------------------------------------------------------------------------------

function renderLivro(corpo, params, LV) {
  const caps = LV.capitulos.map((c) => String(c.capitulo));
  const alvo = params.get('i');
  const doAlvo = alvo && LV.capitulos.find((c) => c.itens.some((x) => x.id === alvo));
  const estado = { cap: doAlvo ? String(doAlvo.capitulo) : caps.includes(params.get('cap')) ? params.get('cap') : caps[0] };
  corpo.innerHTML = `
    <div class="controles">
      <div class="controle"><span class="rotulo" id="rot-cap">Capítulo de C&amp;S 2006</span><div class="segmentado" role="group" aria-labelledby="rot-cap">
        ${LV.capitulos.map((c) => `<button type="button" data-cap="${c.capitulo}" aria-pressed="${String(c.capitulo) === estado.cap}">Cap. ${c.capitulo}</button>`).join('')}
      </div></div>
      <div class="controle"><span class="rotulo" id="rot-abrir">Respostas</span><div class="segmentado" role="group" aria-labelledby="rot-abrir">
        <button type="button" data-abrir="1">Abrir todas</button><button type="button" data-abrir="0">Fechar todas</button>
      </div></div>
    </div>
    <div id="livro-lista"></div>`;
  const desenhar = () => {
    const c = LV.capitulos.find((x) => String(x.capitulo) === estado.cap);
    gravarRota('treino', { v: 'livro', cap: estado.cap });
    const grupo = (tipo, titulo) => {
      const itens = c.itens.filter((x) => x.tipo === tipo);
      return itens.length ? `<h2>${titulo}</h2>${itens.map(item).join('')}` : '';
    };
    corpo.querySelector('#livro-lista').innerHTML = `<p class="pequeno texto-suave">Cap. ${c.capitulo}: ${escapar(c.titulo)}.</p>${grupo('checklist', 'Questões de checklist')}${grupo('problema', 'Problemas e questões para discussão')}`;
  };
  const item = (x) => `<details class="cartao item-livro" id="li-${x.id}" ${x.id === alvo ? 'open' : ''}>
      <summary><strong>${x.tipo === 'checklist' ? 'Checklist' : 'Problema'} ${escapar(x.numero)}</strong>: ${escapar(x.tema)}</summary>
      <div class="resposta-esperada">${md(x.resposta)}
        <p class="pequeno texto-suave">Para reler no livro: ${escapar(x.paginas)}.</p>
        ${x.site?.length ? `<p class="pequeno"><strong>No site:</strong> ${x.site.map((l) => `<a href="${escapar(l.rota)}">${escapar(l.rotulo)}</a>`).join('; ')}.</p>` : ''}
      </div>
    </details>`;
  corpo.querySelectorAll('[data-cap]').forEach((b) =>
    b.addEventListener('click', () => {
      estado.cap = b.dataset.cap;
      corpo.querySelectorAll('[data-cap]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      desenhar();
    }),
  );
  corpo.querySelectorAll('[data-abrir]').forEach((b) =>
    b.addEventListener('click', () => corpo.querySelectorAll('details.item-livro').forEach((d) => (d.open = b.dataset.abrir === '1'))),
  );
  desenhar();
  if (alvo && corpo.querySelector(`#li-${alvo}`)) corpo.querySelector(`#li-${alvo}`).scrollIntoView();
}

// ---------------------------------------------------------------------------------------
// Questões com resposta esperada
// ---------------------------------------------------------------------------------------

function renderQuestoes(corpo, params, Q, temas) {
  const estado = { tema: temas[params.get('t')] ? params.get('t') : '', id: params.get('q') };
  const filtradas = () => Q.questoes.filter((q) => !estado.tema || q.tema === estado.tema);
  if (!Q.questoes.some((q) => q.id === estado.id)) estado.id = filtradas()[0]?.id;
  else if (estado.tema && Q.questoes.find((q) => q.id === estado.id).tema !== estado.tema) estado.tema = '';

  corpo.innerHTML = `
    <div class="controles">
      ${seletorTema(temas, estado.tema, 'tr-tema')}
      <div class="controle" style="flex:1; min-width:260px"><label for="tr-questao">Questão</label><select id="tr-questao"></select></div>
      <button type="button" class="botao" id="tr-sortear">Sortear outra</button>
    </div>
    <article class="cartao questao" id="tr-cartao" tabindex="-1"></article>
    <div class="etapa-nav"><button type="button" class="botao" id="tr-ant">Questão anterior</button><span class="etapa-indicador" id="tr-ind"></span><button type="button" class="botao primario" id="tr-prox">Próxima questão</button></div>`;
  const $ = (s) => corpo.querySelector(s);
  const preencherLista = () => {
    const lst = filtradas();
    $('#tr-questao').innerHTML = Object.keys(temas)
      .map((k) => {
        const daqui = lst.filter((q) => q.tema === k);
        return daqui.length ? `<optgroup label="${escapar(k)}: ${escapar(temas[k])}">${daqui.map((q) => `<option value="${q.id}">${escapar(q.titulo)}</option>`).join('')}</optgroup>` : '';
      })
      .join('');
    $('#tr-questao').value = estado.id;
  };
  const ir = (id) => {
    estado.id = id;
    preencherLista();
    desenhar();
    $('#tr-cartao').focus({ preventScroll: true });
  };
  $('#tr-tema').addEventListener('change', (ev) => {
    estado.tema = ev.target.value;
    const lst = filtradas();
    if (!lst.some((q) => q.id === estado.id)) estado.id = lst[0]?.id;
    preencherLista();
    desenhar();
  });
  $('#tr-questao').addEventListener('change', (ev) => ir(ev.target.value));
  $('#tr-sortear').addEventListener('click', () => {
    const lst = filtradas().filter((q) => q.id !== estado.id);
    if (lst.length) ir(embaralhar(lst, Date.now() % 100000)[0].id);
  });
  const passo = (d) => {
    const lst = filtradas();
    const k = lst.findIndex((q) => q.id === estado.id);
    const novo = lst[(k + d + lst.length) % lst.length];
    if (novo) ir(novo.id);
  };
  $('#tr-ant').addEventListener('click', () => passo(-1));
  $('#tr-prox').addEventListener('click', () => passo(1));

  function desenhar() {
    const q = Q.questoes.find((x) => x.id === estado.id);
    const lst = filtradas();
    $('#tr-ind').textContent = `${lst.findIndex((x) => x.id === estado.id) + 1} de ${lst.length}`;
    gravarRota('treino', { ...(estado.tema ? { t: estado.tema } : {}), q: q.id });
    const chave = `macrocp-resposta-${q.id}`;
    let interacao = '';
    if (q.tipo === 'calculo') {
      interacao = `<div class="campos">${q.campos
        .map((c) => `<label class="campo">${emLinha(c.rotulo)}<input type="text" inputmode="decimal" data-campo="${c.id}" autocomplete="off" /><span class="resultado-campo pequeno" data-res="${c.id}" aria-live="polite"></span></label>`)
        .join('')}</div><p class="pequeno texto-suave">Use vírgula ou ponto. ${escapar(q.formato ?? '')}</p><button type="button" class="botao" id="tr-conferir">Conferir</button>`;
    } else if (q.tipo === 'identificacao') {
      interacao = `<fieldset class="opcoes-escolha"><legend class="pequeno">Escolha uma alternativa</legend>${q.opcoes
        .map((o, k) => `<label class="caixa-marcar"><input type="radio" name="tr-op" value="${k}" /> ${emLinha(o)}</label>`)
        .join('')}</fieldset><button type="button" class="botao" id="tr-conferir">Conferir</button><p id="tr-res-op" aria-live="polite"></p>`;
    } else {
      interacao = `<label class="campo">Sua resposta (fica guardada só neste navegador)<textarea id="tr-texto" rows="7">${escapar(lerLocal(chave))}</textarea></label>`;
    }
    $('#tr-cartao').innerHTML = `
      <p class="fichas"><span class="ficha">${escapar(q.tema)}: ${escapar(temas[q.tema])}</span><span class="ficha">${TIPOS[q.tipo]}</span></p>
      <h2>${escapar(q.titulo)}</h2>
      ${md(q.pergunta)}
      ${q.dica ? `<details class="dica"><summary>Dica</summary>${md(q.dica)}</details>` : ''}
      <div class="interacao">${interacao}</div>
      <p><button type="button" class="botao primario" id="tr-mostrar" aria-expanded="false" aria-controls="tr-resposta">Ver a resposta esperada</button></p>
      <section id="tr-resposta" class="resposta-esperada" hidden>${resposta(q)}</section>`;
    const txt = $('#tr-texto');
    if (txt) txt.addEventListener('input', () => gravarLocal(chave, txt.value));
    $('#tr-conferir')?.addEventListener('click', () => conferir(q));
    $('#tr-mostrar').addEventListener('click', (ev) => {
      const sec = $('#tr-resposta');
      sec.hidden = !sec.hidden;
      ev.target.setAttribute('aria-expanded', String(!sec.hidden));
      ev.target.textContent = sec.hidden ? 'Ver a resposta esperada' : 'Esconder a resposta esperada';
    });
    const marcas = corpo.querySelectorAll('[data-criterio]');
    const contar = () => {
      const n = [...marcas].filter((m) => m.checked).length;
      const el = $('#tr-contagem');
      if (el) el.textContent = `${n} de ${marcas.length} itens presentes na sua resposta.`;
    };
    marcas.forEach((m) => m.addEventListener('change', contar));
    contar();
  }

  function conferir(q) {
    if (q.tipo === 'calculo') {
      for (const c of q.campos) {
        const inp = corpo.querySelector(`[data-campo="${c.id}"]`);
        const out = corpo.querySelector(`[data-res="${c.id}"]`);
        const r = conferirNumero(inp.value, c.valor, c.tolerancia ?? 0.01);
        out.textContent = !r.valido ? 'Digite um número.' : r.certo ? 'Certo.' : 'Não confere: refaça a conta ou veja a resolução.';
        out.className = `resultado-campo pequeno ${r.valido ? (r.certo ? 'certo' : 'errado') : ''}`;
      }
    } else if (q.tipo === 'identificacao') {
      const marcada = corpo.querySelector('input[name="tr-op"]:checked');
      const out = corpo.querySelector('#tr-res-op');
      if (!marcada) {
        out.textContent = 'Marque uma alternativa.';
        out.className = '';
        return;
      }
      const certo = +marcada.value === q.correta;
      out.textContent = certo ? 'Certo. Confira a justificativa na resposta esperada.' : 'Não é essa. Pense no que a trajetória mostra e tente de novo, ou veja a resposta esperada.';
      out.className = certo ? 'certo' : 'errado';
    }
  }

  preencherLista();
  desenhar();
}

/** Resposta esperada: situação inicial, mecanismo, resultado, o que não muda, intuição, ressalvas, contas, diagramas e referências. */
export function resposta(q) {
  const r = q.resposta;
  const bloco = (titulo, conteudo) => (conteudo ? `<h3>${titulo}</h3>${conteudo}` : '');
  const mec = r.mecanismo?.length ? `<ol class="mecanismo">${r.mecanismo.map((m) => `<li>${md(m)}</li>`).join('')}</ol>` : '';
  const criterios = q.criterios?.length
    ? `<h3>Confira a sua resposta</h3><p class="pequeno texto-suave">Marque o que a sua resposta tem. Numa questão discursiva, cada item costuma valer parte da nota.</p><ul class="criterios">${q.criterios
        .map((c, k) => `<li><label class="caixa-marcar"><input type="checkbox" data-criterio="${k}" /> ${emLinha(c)}</label></li>`)
        .join('')}</ul><p class="pequeno" id="tr-contagem" aria-live="polite"></p>`
    : '';
  return [
    bloco('Situação inicial', r.situacao && md(r.situacao)),
    bloco('Mecanismo, passo a passo', mec),
    bloco('Conta', r.conta && md(r.conta)),
    bloco('Resultado', r.resultado && md(r.resultado)),
    bloco('O que não muda', r.naoMuda && md(r.naoMuda)),
    bloco('Intuição', r.intuicao && md(r.intuicao)),
    bloco('Ressalvas', r.ressalvas && md(r.ressalvas)),
    bloco('Diagramas no site', links(q.diagramas)),
    refs(q.refs),
    criterios,
  ].join('');
}

// ---------------------------------------------------------------------------------------
// Verdadeiro ou falso
// ---------------------------------------------------------------------------------------

function renderVF(corpo, params, V, temas) {
  const estado = { tema: temas[params.get('t')] ? params.get('t') : '', ordem: 'curso', respostas: new Map() };
  corpo.innerHTML = `
    <div class="controles">
      ${seletorTema(temas, estado.tema, 'vf-tema')}
      <div class="controle"><span class="rotulo" id="rot-ordem">Ordem</span><div class="segmentado" role="group" aria-labelledby="rot-ordem">
        <button type="button" data-ordem="curso" aria-pressed="true">Em ordem</button><button type="button" data-ordem="sorteio" aria-pressed="false">Embaralhada</button>
      </div></div>
    </div>
    <p class="placar" id="vf-placar" aria-live="polite"></p>
    <ol class="lista-vf" id="vf-lista"></ol>`;
  const $ = (s) => corpo.querySelector(s);
  let semente = 1;
  $('#vf-tema').addEventListener('change', (ev) => {
    estado.tema = ev.target.value;
    desenhar();
  });
  corpo.querySelectorAll('[data-ordem]').forEach((b) =>
    b.addEventListener('click', () => {
      estado.ordem = b.dataset.ordem;
      semente = (Date.now() % 100000) + 1;
      corpo.querySelectorAll('[data-ordem]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      desenhar();
    }),
  );

  const placar = () => {
    const visiveis = itens().map((v) => v.id);
    const resp = visiveis.filter((id) => estado.respostas.has(id));
    const certas = resp.filter((id) => estado.respostas.get(id).certo);
    $('#vf-placar').textContent = `${resp.length} de ${visiveis.length} respondidas; ${certas.length} acertos.`;
  };
  const itens = () => {
    const lst = V.itens.filter((v) => !estado.tema || v.tema === estado.tema);
    return estado.ordem === 'sorteio' ? embaralhar(lst, semente) : lst;
  };

  function cartao(v) {
    const r = estado.respostas.get(v.id);
    const julgamento = r
      ? `<div class="julgamento ${r.certo ? 'certo' : 'errado'}" tabindex="-1"><p><strong>${r.certo ? 'Você acertou.' : 'Você errou.'}</strong> A afirmação é ${v.veredito ? 'verdadeira' : 'falsa'}.</p>
        <ol class="mecanismo">${v.justificativa.map((j) => `<li>${md(j)}</li>`).join('')}</ol>
        ${links(v.diagramas)}
        ${refs(v.refs)}</div>`
      : '';
    return `<li class="cartao item-vf" id="vf-${v.id}">
      <p class="fichas"><span class="ficha">${escapar(v.tema)}: ${escapar(temas[v.tema])}</span></p>
      <div class="afirmacao">${md(v.afirmacao)}</div>
      <div class="botoes-vf" role="group" aria-label="Julgue a afirmação">
        <button type="button" class="botao" data-vf="${v.id}" data-valor="1" ${r ? 'disabled' : ''}>Verdadeiro</button>
        <button type="button" class="botao" data-vf="${v.id}" data-valor="0" ${r ? 'disabled' : ''}>Falso</button>
        ${r ? `<button type="button" class="botao" data-refazer="${v.id}">Responder de novo</button>` : ''}
      </div>
      ${julgamento}
    </li>`;
  }

  function desenhar() {
    gravarRota('treino', { v: 'vf', ...(estado.tema ? { t: estado.tema } : {}) });
    $('#vf-lista').innerHTML = itens().map(cartao).join('');
    ligar();
    placar();
  }
  function redesenharItem(id) {
    const v = V.itens.find((x) => x.id === id);
    const li = $(`#vf-${id}`);
    li.outerHTML = cartao(v);
    ligar();
    placar();
    $(`#vf-${id}`).querySelector('.julgamento, .botoes-vf button')?.focus?.({ preventScroll: true });
  }
  function ligar() {
    corpo.querySelectorAll('[data-vf]').forEach((b) => {
      if (b.dataset.ligado) return;
      b.dataset.ligado = '1';
      b.addEventListener('click', () => {
        const v = V.itens.find((x) => x.id === b.dataset.vf);
        estado.respostas.set(v.id, { certo: (b.dataset.valor === '1') === v.veredito });
        redesenharItem(v.id);
      });
    });
    corpo.querySelectorAll('[data-refazer]').forEach((b) => {
      if (b.dataset.ligado) return;
      b.dataset.ligado = '1';
      b.addEventListener('click', () => {
        estado.respostas.delete(b.dataset.refazer);
        redesenharItem(b.dataset.refazer);
      });
    });
  }
  desenhar();
  const alvo = params.get('i');
  if (alvo && corpo.querySelector(`#vf-${alvo}`)) corpo.querySelector(`#vf-${alvo}`).scrollIntoView();
}
