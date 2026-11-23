// Tela inicial: o que o site faz, como usar, as cinco regras de leitura e os três horizontes.

import { md, escapar } from '../texto.js';

export async function render(main, params, dados) {
  const { regras, horizontes, fonte } = dados.regras;
  main.innerHTML = `
    <div class="prosa">
      <h1>Macroeconomia de Curto Prazo, passo a passo</h1>
      <p>Este site acompanha o curso de Macroeconomia de Curto Prazo do Insper e segue Carlin e Soskice (2006, com remissões à edição de 2024). Cada choque ou política vem com o diagrama, as etapas encadeadas e o resultado em cada horizonte, no formato de uma resposta discursiva completa: causa, efeito, sentido de cada variável e a condição que justifica cada passo.</p>
      <h2>Como usar</h2>
      <ul>
        <li><a href="#/passo">Passo a passo</a>: escolha o modelo (IS-LM e 3 equações para a economia fechada; Mundell-Fleming e AD-BT-ERU para a aberta), o choque (o sentido já vem no nome) e as hipóteses, e avance pelas etapas. Em cada etapa há uma conferência numérica feita pelo modelo.</li>
        <li><a href="#/laboratorio">Laboratório</a>: mude a intensidade do choque, os parâmetros e as hipóteses, no modelo de 3 equações ou no AD-BT-ERU, e veja a trajetória período a período.</li>
        <li><a href="#/calculadora">Calculadora</a>: resolve as contas típicas (mercado de bens, IS-LM com juro fixo, ISXM com saldos setoriais, Marshall-Lerner, balanço de pagamentos, regra monetária e de juros, viés inflacionário) com os valores substituídos passo a passo.</li>
        <li><a href="#/treino">Treino</a>: questões discursivas com a resposta esperada e uma lista do que a resposta precisa ter; contas e identificação de choques corrigidas na hora; verdadeiro ou falso com justificativa em poucos passos; e respostas comentadas de todas as questões de fim de capítulo dos caps. 9 a 11 de C&amp;S 2006.</li>
        <li><a href="#/resumos">Resumos</a>: um resumo por capítulo de 2006, com as páginas das duas edições, e páginas explicativas com figuras interativas (zonas entre BT e ERU, elipses de perda).</li>
        <li><a href="#/mapa">Mapa</a>: onde cada tópico está nas duas edições do livro e no site.</li>
        <li><a href="#/glossario">Glossário e notação</a>: símbolos e diferenças de notação entre as duas edições do livro.</li>
      </ul>
      <h2 id="regras">As cinco regras de leitura</h2>
      <ol class="regras">${regras.map((r) => `<li><strong>${escapar(r.titulo)}.</strong> ${md(r.texto).replace(/^<p>|<\/p>$/g, '')}</li>`).join('')}</ol>
      <p class="texto-suave pequeno">Base: ${escapar(fonte)}</p>
      <h2>Os três horizontes</h2>
      <dl class="glossario">${horizontes.map((h) => `<dt>${escapar(h.nome)}</dt><dd>${md(h.texto).replace(/^<p>|<\/p>$/g, '')}</dd>`).join('')}</dl>
    </div>`;
  if (params.get('secao') === 'regras') main.querySelector('#regras')?.scrollIntoView();
}
