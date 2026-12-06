# Macro CP interativo

Site estático de estudo de Macroeconomia de Curto Prazo baseado em Carlin e Soskice (2006, com remissões à edição de 2024). Cada choque ou política vem com diagrama, etapas encadeadas (causa, efeito, sentido de cada variável e condição que justifica o passo) e resultado em cada horizonte. Um único modelo numérico, em `js/modelo.js`, alimenta todas as telas e é conferido por testes automáticos.

O site é feito em HTML, CSS e JavaScript (módulos ES), com SVG para os gráficos e KaTeX (por CDN, versão fixa) para as fórmulas. Não há framework nem etapa de build. Todos os caminhos são relativos, para funcionar num subcaminho como `usuario.github.io/<repositorio>/`.

## Como rodar localmente

Os navegadores bloqueiam a leitura dos arquivos de dados quando a página é aberta direto do disco, então é preciso um servidor local. A partir da raiz do repositório:

```sh
python3 -m http.server 8000
```

Depois abra `http://localhost:8000/` no navegador.

## Testes

Os testes usam o executor nativo do Node (versão 18 ou mais nova) e não têm dependências. A partir da raiz do repositório:

```sh
node --test tests/*.test.mjs
```

- `tests/modelo.test.mjs`: propriedades do modelo AD-BT-ERU (inclinações, regimes, regra do salário real, convergência para o médio prazo).
- `tests/choques.test.mjs`: para cada choque do AD-BT-ERU, sinal e regime, confere se os resultados escritos nos arquivos de dados batem com o que o modelo calcula e se todas as etapas têm texto.
- `tests/mf.test.mjs`: resultados clássicos do Mundell-Fleming (eficácia das políticas nos dois regimes, overshooting, curva J, parada súbita, esterilização) e, para cada choque, sinal, regime e opção de expectativas e de Marshall-Lerner, a coerência entre os dados e o modelo.
- `tests/calculadora.test.mjs`: a calculadora resolve exemplos numéricos com resultados conhecidos.
- `tests/fechada.test.mjs`: economia fechada (regra de juros, ancoragem, choques do livro, razão de sacrifício, armadilha da deflação, viés, banco central que não percebe o novo equilíbrio, IS-LM e armadilha da liquidez) e, para cada choque, a coerência entre os dados e o modelo.
- `tests/temporarios.test.mjs`: choques temporários do AD-BT-ERU. Para cada choque, sinal, regime e hipótese de volta (no curto prazo ou no médio prazo), confere que a economia volta a A, que a volta parte do ponto certo, que os textos e a conferência existem, e os casos do guia de choques (fiscal, demanda negativa, oferta, petróleo, monetária, mudança de paridade).
- `tests/estudo.test.mjs`: material de estudo. Confere a estrutura das questões, do verdadeiro ou falso, dos resumos e do mapa; se todo link citado nos dados leva a um choque, regime, etapa, resumo ou questão que existe; se as contas das questões de cálculo batem com o modelo; se as respostas cobrem todas as questões de fim de capítulo dos caps. 9 a 11; e a classificação das zonas entre BT e ERU.

## Estrutura

- `index.html`: página única; as telas são trocadas pelo hash da URL (`#/passo`, `#/laboratorio` etc.).
- `css/estilo.css`: estilos, com tokens de cor para os temas claro e escuro.
- `js/modelo.js`: todas as equações e a simulação período a período. Nenhuma tela faz conta econômica por conta própria.
- `js/diagramas.js`, `js/figuras.js` (AD-BT-ERU), `js/figuras-mf.js` (ISXM-LM e PDJ), `js/figuras-fechada.js` (IS sobre PC-MR, WS-PS, IS-LM, mercado monetário e cruz keynesiana) e `js/figuras-estudo.js` (zonas entre BT e ERU e elipses de perda): desenho dos diagramas em SVG a partir dos valores do modelo.
- `js/telas/`: uma tela por aba (início, passo a passo, laboratório, calculadora, treino, resumos, mapa, glossário, fontes). O laboratório do modelo IS-PC-MR fica em `lab-3eq.js`, e as figuras interativas das páginas explicativas, em `interativos.js`.
- `js/telas/passo.js` (AD-BT-ERU), `passo-mf.js`, `passo-3eq.js` e `passo-islm.js`: o passo a passo de cada modelo. Cada um diz, no mapa `SUGESTAO`, qual aba de figura e qual série convêm a cada etapa e, no mapa `ALVOS_PLACAR`, o que cada ficha do placar abre.
- `js/telas/passo-volta.js`: choques temporários do AD-BT-ERU. O seletor de duração (permanente, temporário com volta no curto prazo ou no médio prazo) acrescenta à trilha as etapas da volta, geradas a partir do modelo: a volta é resolvida como um segundo choque (`c.volta`, de `resolverChoque` com a opção `duracao`), que parte de onde a economia está e leva de volta a A.
- `js/telas/passo-comum.js`: as peças que os quatro passo a passo compartilham. São a faixa com o gatilho, a trilha das etapas agrupadas por fase, o placar com o sentido de cada variável em relação ao ponto de partida (calculado da tabela de resultado do modelo, e não dos textos), a conferência recolhível, os botões Anterior e Próxima e as abas de figuras. Em tela larga, placar, botões e diagrama ficam presos no topo enquanto o texto rola; no celular, os botões ficam no rodapé. Em nenhum dos dois os botões mudam de lugar entre as etapas.
- `js/figuras-series.js`: séries no tempo empilhadas, um painel por variável no mesmo eixo de tempo, com as letras dos pontos do diagrama principal e uma faixa no momento da etapa.
- `js/estudo.js`: funções puras do material de estudo (conferência das rotas citadas nos dados, referências cruzadas entre exercícios, questões e resumos, correção das respostas numéricas).
- `js/texto.js`: subconjunto de Markdown com fórmulas KaTeX, usado nos textos dos dados.
- `dados/`: textos próprios em JSON (choques, regras de leitura, glossário, fontes, material de estudo). O material de estudo fica em `dados/estudo/` (questões, verdadeiro ou falso e respostas comentadas das questões de fim de capítulo do livro) e `dados/resumos/` (um arquivo por capítulo ou página explicativa, com `indice.json`). Os choques ficam em `dados/choques/aberta/` (AD-BT-ERU), `dados/choques/mf/` (Mundell-Fleming), `dados/choques/fechada/` (IS-PC-MR) e `dados/choques/islm/` (IS-LM), um arquivo por choque, com os dois sentidos; cada pasta tem um índice em `dados/choques/indice*.json`.
- `docs/`: notas sobre o modelo e as escolhas que vão além do texto do livro.
- `tests/`: testes em Node.
- `.nojekyll`: arquivo vazio que faz o GitHub Pages servir os arquivos como estão, sem passar pelo Jekyll.

## Como acrescentar um choque

1. Crie `dados/choques/aberta/<id>.json` seguindo um arquivo existente: `modelo` traz a variação de parâmetros no sentido positivo; `sinais` traz, para `+` e `-`, o nome, o gatilho, as oito etapas (com textos separados por regime quando o caminho difere) e o resultado declarado.
2. Inclua o `id` num grupo de `dados/choques/indice.json`.
3. Rode os testes: se o resultado declarado divergir do modelo, o teste aponta a etapa e a variável.

Para um choque do Mundell-Fleming, o caminho é o mesmo com `dados/choques/mf/<id>.json` e `dados/choques/indice-mf.json`. As etapas são sete (partida, diagnóstico, impacto, câmbio, ajuste, equilíbrio, política) e o resultado é declarado por regime. Os textos podem usar a marcação `[[fixo|...]]`, `[[flexivel|...]]`, `[[graduais|...]]`, `[[racionais|...]]`, `[[curva-j|...]]`, `[[ml-falha|...]]`, `[[colapso|...]]` e semelhantes, e os casos de expectativas racionais que o arquivo não escrever são gerados a partir do modelo.

No modelo IS-PC-MR, as etapas são sete (partida, choque, resposta, período 1, ajuste, equilíbrio, política) e o resultado é declarado por fase (`impacto`, `seguinte`, `final`). Os textos são escritos para o caso padrão (β = 1, expectativas adaptativas, uma defasagem, banco central com MR); os casos sem defasagem, com dupla defasagem, com juro real fixo e com o banco central que não percebe o novo $y_e$ são gerados a partir do modelo quando o arquivo não traz a marcação própria (`[[sem-defasagem|...]]`, `[[dupla-defasagem|...]]`, `[[juro-fixo|...]]`, `[[nao-percebe|...]]`). No IS-LM, as etapas são seis e os textos podem variar por regime (`moeda` ou `juro`).

## Como acrescentar material de estudo

- **Questão** (`dados/estudo/questoes.json`): `tema` (um código de `temas`, no mesmo arquivo), `tipo` (`discursiva`, `calculo` ou `identificacao`), a pergunta escrita do zero, a `resposta` (situação inicial, mecanismo em passos, conta, resultado, o que não muda, intuição, ressalvas), os `criterios` de correção e os `diagramas` (rotas do site). Questões de cálculo trazem `campos` com o valor esperado e uma `verificacao` que diz qual função de `js/modelo.js` refaz cada conta; o teste falha se os números não baterem.
- **Verdadeiro ou falso** (`dados/estudo/vf.json`): afirmação própria, `veredito`, justificativa em 2 a 4 passos e diagramas.
- **Exercício do livro** (`dados/estudo/livro.json`): para cada questão de fim de capítulo dos caps. 9 a 11 de C&S 2006, o número, o tema em uma linha (sem copiar o enunciado), a resposta comentada, as páginas para reler e os links do site. O teste confere que nenhuma questão desses capítulos ficou de fora.
- **Resumo** (`dados/resumos/<id>.json` e `indice.json`): cabeçalho com as páginas das duas edições, seções com páginas, texto próprio e links do site. Uma seção pode trazer `interativo` (`zonas` ou `perda`).

Nas fórmulas, a vírgula decimal vai como `0{,}5`: escrita como `0,5`, o KaTeX põe um espaço depois da vírgula.

## Regras de conteúdo

As explicações são próprias. O texto do livro fica fora do repositório; o site cita Carlin e Soskice por referência (edição, capítulo, seção, página e figura). As escolhas que vão além do livro ficam registradas em `docs/divergencias.md`.
