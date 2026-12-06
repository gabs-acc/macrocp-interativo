# O modelo numérico

Este documento descreve as equações de `js/modelo.js`, a calibração e as hipóteses. Os números são ilustrativos: o que importa é o sentido dos movimentos, que os testes conferem contra o livro.

## Economia aberta de médio e longo prazo

Plano (y, θ), com θ = eP*/P (θ maior é depreciação real).

AD (C&S 2006, cap. 10, seção 3): $y = c(1-t)y + c_0 + I_0 - a_1(r^* + \rho) + g + \sigma(\theta)y^* - \theta m(\theta) y - \nu\tau\theta y$, com $\sigma(\theta)y^* = s_y\theta^{\varepsilon_x}$ e $\theta m(\theta) = m_y\theta^{1-\varepsilon_m}$. A condição de Marshall-Lerner é $\varepsilon_x + \varepsilon_m > 1$; o padrão usa 1 e 1.

BT: $\sigma(\theta)y^* - \theta m(\theta)y - \nu\tau\theta y = 0$.

ERU: WS = PS, com WS linear no emprego, $w = \bar w (\lambda/\lambda_0)^{\kappa_\lambda} + z_w + b(E - E_0)$, $E = y/\lambda$ (apêndice do cap. 10 de 2006), e PS $w = \lambda(1-\mu)(1-t)(1-t_f)/[1 + \phi(\theta-1) + \nu\tau\theta]$. O livro apresenta separadamente a PS com bens finais importados (φ, cap. 10, seção 2.1.2) e a PS com matéria-prima importada (ν e τ, cap. 11, nota 7); o modelo soma os dois termos no denominador, e cada forma do livro aparece quando o outro termo é zero. A cunha fiscal segue o cap. 4, seção 2.1: o imposto de renda t entra na demanda e na PS; contribuições sobre a folha e impostos indiretos (t_f) entram só na PS. Com $\psi_R > 0$, juro real maior reduz a produtividade efetiva na PS (cap. 4, p. 109); o padrão é zero.

Curto prazo (cap. 11, seção 1.1): no câmbio fixo, θ só muda com mudança da paridade e o produto vem da AD nova; no flexível, com moeda dada, o produto vem da LM com $i = i^* + \rho$ (no médio prazo do flexível, $i = r^* + \pi^T + \rho$, porque a expectativa de variação cambial compensa a diferença de inflação) e o câmbio salta até pôr esse produto sobre a AD nova.

Médio prazo: depois do impacto, a cada período $\pi_t = \pi^E_t + \kappa \cdot (w^{WS} - w^{PS})/w_0 + \varepsilon_t$, usando o hiato do período anterior, e $\theta_t = \theta_{t-1}(1 + \pi^* + \Delta e/e - \pi_t)$, com a economia sobre a AD. As expectativas são uma média entre a referência (π* no fixo, π^T no flexível) e a inflação passada; o padrão é ancorado (peso 1), como no apêndice do cap. 11 de 2006. O salário real efetivo fica sempre sobre a PS (cap. 11, p. 379).

Longo prazo: Z é a interseção de ERU e BT; a AD de longo prazo é a AD deslocada (efeito riqueza) até passar por Z.

Zonas entre BT e ERU (cap. 10, seção 5.2): com expectativas cambiais orientadas pela balança comercial, `zonaBTERU` classifica um ponto (y, θ) pela posição em relação às duas curvas. A pressão do câmbio sobre θ vem do saldo (déficit: depreciação esperada, θ ↑; superávit: θ ↓) e a de salários e preços vem da ERU (acima: π > π*, θ ↓; abaixo: θ ↑). Zona I: as duas sobem θ; zona II: as duas descem θ; zona III (déficit e acima da ERU): inflação crescente; zona IV (superávit e abaixo da ERU): inflação decrescente. A página explicativa usa a economia depois de um aumento do gasto (g + 3), em que o médio prazo B tem déficit. O livro descreve essas pressões sem fixar um ritmo, então o site mostra a direção das pressões, e não uma trajetória.

Reservas e moeda no câmbio fixo: a oferta de moeda é igual à demanda $L = l_y y - l_i i + m_d$; crédito doméstico criado pelo banco central sai como perda de reservas.

### Choques temporários

`resolverChoque(def, sinal, regime, { duracao: 'curto' | 'medio' })` acrescenta ao cenário a volta do choque (`c.volta`), resolvida como um segundo choque entre os mesmos conjuntos de parâmetros, de $p_1$ para $p_0$, a partir de onde a economia está (regra 6 do guia de choques; método da disciplina, não do livro). As hipóteses são as do guia: as curvas são retas e voltam exatamente ao lugar original, e os efeitos de riqueza durante o episódio (o saldo acumulado) são ignorados.

- Volta no curto prazo (`'curto'`): a volta parte do ponto de impacto, antes de salários e preços reagirem. A economia vai de A ao impacto e volta a A, sem inflação transitória.
- Volta no médio prazo (`'medio'`): a volta parte de B. No câmbio fixo, o produto ajusta de imediato à AD original com θ parado. No câmbio flexível, o produto não muda no impacto e θ salta até a AD original; a inflação transitória tem o sinal da posição de E em relação à ERU original.
- Choques de moeda (`dM`, `md`) são desfeitos como um choque oposto a partir de B, com o nível de preços já mais alto: a desvalorização desfeita é uma revalorização, e a expansão monetária desfeita é uma contração.
- Ficam de fora os choques que já são episódicos (inflacionário), os que mudam a inflação de referência (π* ou $\pi^T$) e os montados a partir do equilíbrio (combinação com Z e acordo com desvalorização): `choqueTemporavel(def)` é falso para eles.

## Curto prazo com preços dados: Mundell-Fleming

Plano (y, i) e plano (e, i), com $P = P^* = 1$, de modo que θ = e (C&S 2006, cap. 9, seções 2 a 6).

ISXM: $y = [c_0 - c_y \bar T + a_0 - a_1 i + g + x_0 + (x_2 + m_2)e]/[1 - c_y(1 - t_y) + m_1]$, com exportações $x_0 + x_2 e$ e importações $m_1 y - m_2 e$. A sensibilidade $x_2 + m_2 > 0$ é a versão linear de Marshall-Lerner.

LM: $M = l_y y - l_i i + m_d$, com $M$ = crédito doméstico + reservas.

PDJ: $i = i^* + \rho + (e^E - e)/e$. Com expectativas validadas ($e^E = e$), vira a reta $i = i^* + \rho$.

$y_{BT}(e) = [x_0 + (x_2 + m_2)e]/m_1$.

Equilíbrio (Z). Câmbio fixo: $e = \bar e$ e $i = i^* + \rho + (e^E - \bar e)/\bar e$; o produto sai da ISXM e a moeda se ajusta (as reservas variam o necessário além da mudança de crédito). Câmbio flexível: a moeda é dada; com expectativas validadas, $i = i^* + \rho$, o produto sai da LM e o câmbio da ISXM; com $e^E$ dado de fora (choque de expectativa), ISXM, LM e PDJ são resolvidas juntas. Uma mudança crível da paridade leva a expectativa junto.

Trajetória. Fixo: A, o ponto de pressão B (ISXM e LM com a moeda ainda sem intervenção) e Z. Flexível com expectativas graduais (Fig. 9.11a): a cada período, a ISXM usa o câmbio do período anterior, o juro sai da interseção com a LM e o câmbio sai da PDJ com a expectativa igual ao câmbio anterior; o processo converge para Z. Expectativas racionais sem rigidez (Fig. 9.11b): salto direto a Z. Expectativas racionais com rigidez no mercado de bens (Fig. 9.12): o produto se ajusta uma fração por período em direção à ISXM, o juro sai da LM com o produto vigente e o câmbio sai da PDJ com a expectativa igual a $e_Z$, o que produz o overshooting quando a LM se move.

Variações. Curva J: no primeiro período, a sensibilidade das exportações líquidas ao câmbio é negativa (efeito preço domina), e depois volta ao normal. Marshall-Lerner falhando: sensibilidade negativa o tempo todo; só no câmbio fixo, porque no flexível o ajuste fica instável. Mobilidade imperfeita: o balanço de pagamentos fecha com $BT + f\,(i - i^* - \rho) = 0$; mobilidade nula: $BT = 0$.

Extensões. Parada súbita: um aumento grande de ρ no câmbio fixo; se a perda de reservas necessária para a defesa passar do estoque inicial, as reservas vão a zero, a moeda fica igual ao crédito doméstico e o câmbio passa a flutuar. Intervenção esterilizada (C&S 2006, seção 6.6): depois de uma operação de crédito, o banco central compensa cada variação de reservas com títulos; a economia fica no ponto de pressão e as reservas mudam, a cada período, o saldo comercial mais $f\,(i - i^* - \rho)$.

Calibração: `calibrarMF()` põe A = (y, i, e) = (100; 0,05; 1) sobre ISXM, LM e PDJ, com comércio equilibrado, ajustando $x_0$, $g$ e $M$. Reservas iniciais 20 (10 no choque de parada súbita), crédito doméstico igual a $M$ menos as reservas.

## Regra monetária na economia aberta

Regime "câmbio flexível com meta de inflação" do AD-BT-ERU (C&S 2006, cap. 11, seção 7). Meta igual à inflação mundial. No impacto, o banco central ainda não reagiu: o juro é o mundial e o câmbio fica parado, e o ponto de curto prazo é o do câmbio fixo. Depois, a cada período, ele escolhe o prêmio de juro $x_t = r_t - (r^* + \rho)$ que minimiza $(y_{t+1} - y_B)^2 + \beta(\pi_{t+2} - \pi^*)^2$, com $y_B$ o novo médio prazo (AD' e ERU) e $\beta = 1/\alpha^2$, onde $\alpha = \kappa b/(\lambda w_0)$ é a inclinação da curva de Phillips em termos de produto. A AD usa o juro $r^* + \rho + x_t$. Com expectativas cambiais inerciais, pela PDJ o câmbio nominal varia $-x_t$ por período; com expectativas racionais, o câmbio salta para o do novo equilíbrio e a economia vai direto para lá (p. 406).

## Economia fechada

Mercado de trabalho (C&S 2024, seção 2.2.1): WS $w = z_w + bN$ e PS horizontal $w = \lambda(1 - \mu)$; $N_e = (\lambda(1 - \mu) - z_w)/b$ e $y_e = \lambda N_e$. Calibração: $\lambda = 1$, $\mu = 0{,}4$, $z_w = 0{,}2$, $b = 0{,}004$, o que dá $N_e = y_e = 100$.

Modelo IS-PC-MR (C&S 2024, cap. 3 e seções 4.3 e 4.4; C&S 2006, caps. 3 e 5), com inflação e juros em pontos percentuais:

- IS: $y_t = A_t - a\,r_{t-1}$ (sem defasagem, $r_t$), com $A = 104$ e $a = 1$, o que dá $r_S = 4$.
- PC: $\pi_t = \pi^E_t + \alpha(y_t - y_e) + \varepsilon_t$, com $\pi^E_t = \chi\pi^T + (1 - \chi)\pi_{t-1}$ e $\pi^T = 2$.
- MR: o banco central escolhe $y_{t+1}$ minimizando $(y - y^T)^2 + \beta(\pi - \pi^T)^2$ sobre a PC que prevê para $t + 1$, o que dá $y = [y^T + \alpha^2\beta y_e - \alpha\beta(\pi^E_{t+1} - \pi^T)]/(1 + \alpha^2\beta)$; o juro sai da IS prevista: $r_t = (A_{t+1} - y_{t+1})/a$. Com $y^T = y_e$, isso é a regra $r_t - r_S = \alpha\beta(1 - \chi)(\pi_t - \pi^T)/[a(1 + \alpha^2\beta)]$.
- Dupla defasagem (opção `defasagem: 'dupla'`, C&S 2006, cap. 5, seção 4): além da IS defasada, a PC usa o produto do período anterior, $\pi_t = \pi^E_t + \alpha(y_{t-1} - y_e) + \varepsilon_t$. Em $t$, o banco central já conhece $\pi_{t+1}$ e, ao fixar $r_t$, escolhe $y_{t+1}$ sobre a MR com a PC esperada de $t + 2$. A regra de juros passa a ser $r_t - r_S = k\,[(1 - \chi)(\pi_t - \pi^T) + \alpha(y_t - y_e)]$, com $k = \alpha\beta/[a(1 + \alpha^2\beta)]$, que é a regra de Taylor com $0{,}5$ e $0{,}5$ quando $a = \alpha = \beta = 1$ e $\chi = 0$. O produto aparece na regra porque prevê a inflação seguinte, não porque o banco central o valorize. Em $t = 0$, o produto defasado é o de A (o equilíbrio inicial) contra o novo $y_e$.
- Piso: $i_t = r_t + \pi^E_{t+1} \ge 0$. Com a opção de resgate fiscal, quando o piso prende o banco central, a política fiscal desloca a IS do período seguinte o bastante para o produto desejado caber no juro mínimo.
- Sem banco central estabilizador: $r_t = r_S$ inicial em todos os períodos.
- Banco central que não percebe o novo $y_e$: usa o $y_e$ antigo na MR e na previsão da PC; no equilíbrio, o produto vai ao $y_e$ verdadeiro e a inflação fica em $\pi^T + (y^T_{BC} - y_e)/(\alpha\beta) - \alpha(y_e - y_{e,BC})$.

Choques: inflacionário ($\varepsilon_0$), demanda temporária ou permanente (A), oferta pela WS ($z_w$) ou pela PS ($\mu$), oferta pela WS junto com um choque inflacionário ($z_w$ e $\varepsilon_0$ no mesmo período), meta de inflação ($\pi^T$), meta de produto acima de $y_e$ (viés) e um choque grande de demanda para a armadilha da deflação.

Função perda: `perdaBC` calcula $(y - y^T)^2 + \beta(\pi - \pi^T)^2$ e `escolhaBC` dá o ponto da curva de Phillips que o banco central escolhe (a tangência com a menor elipse, que está na MR). A página explicativa desenha as elipses com a mesma escala nos dois eixos, para que β = 1 apareça como círculos. A razão de sacrifício é a soma dos hiatos negativos menos os positivos, dividida pela queda da meta.

IS-LM (C&S 2006, cap. 2): IS $Y = k(c_0 - c_1 T + I_0 + G - a\,r)$, com $k = 1/(1 - c_1)$ e $r = i - \pi^E$ ($\pi^E = 0$); LM $M/P = l_y Y - l_i i + m_d$. Com o banco central fixando o juro, $i = \bar i$ e a moeda se ajusta. Piso $i \ge 0$: abaixo dele a LM é horizontal (armadilha da liquidez). Calibração: $(Y, i) = (100, 4)$ com $c_1 = 0{,}75$, $l_y = 0{,}5$ e $l_i = 5$. O ponto B (mercado monetário ajustado com o produto antigo) segue a Fig. 2.5 de 2006.

## Calculadora

Funções separadas do modelo calibrado, que recebem os números digitados: mercado de bens fechado com gasto e investimento que dependem da renda e do juro (`bensFechada`), moeda endógena com juro fixado (`moedaParaJuro`) e juro que mantém um produto (`juroParaProduto`), ISXM com $y_{BT}$ e saldos setoriais (`isxm`) e câmbio que mantém o produto no flexível (`thetaParaProduto`), viés inflacionário (`viesInflacionario`), exemplo numérico de Marshall-Lerner (`marshallLerner`), balanço de pagamentos (`balancoPagamentos`) e regra monetária e de juros com ancoragem (`regraMonetaria`). `tests/calculadora.test.mjs` e `tests/fechada.test.mjs` conferem exemplos numéricos e os resultados do livro.

## Calibração

O ponto inicial A = (y, θ) = (100, 1) fica sobre as três curvas por construção: `calibrar()` ajusta as exportações em θ = 1, o gasto, o intercepto da WS e a oferta real de moeda. Com os valores padrão, as inclinações dθ/dy em A são 0,028 (AD), 0,012 (BT) e -0,015 (ERU), o que reproduz a geometria das figuras do livro: AD íngreme, BT mais plana, ERU decrescente.

Cada choque define, em `dados/choques/aberta/<id>.json`, a variação de parâmetros no sentido positivo (`variacoes` somam, `relativas` multiplicam); o sentido negativo inverte a variação. Tipos especiais: `peg` (mudança da paridade no câmbio fixo) e `inflacao` (choque de um período nos reajustes).

## Limites conhecidos

- Com os números padrão, choques que deslocam duas curvas no mesmo sentido (imposto de renda sem compensação, petróleo) dão um sentido definido para θ e para o saldo, que no livro depende das magnitudes. Os textos dizem isso explicitamente.
- O modelo supõe Marshall-Lerner. Com elasticidades somando 1 ou menos, a AD pode deixar de ser crescente; o laboratório avisa.
- No flexível, os choques seguem os caps. 10 e 11 de 2006 (moeda dada e câmbio nominal parado depois do salto). A regra de juros na economia aberta (cap. 11, seção 7) é um regime à parte, usado no choque de demanda com meta de inflação.
- No modelo IS-PC-MR, a armadilha da deflação é explosiva com os parâmetros padrão: a deflação dobra a cada período. Serve para mostrar a direção; o passo a passo mostra só os primeiros períodos.
- No Mundell-Fleming, as velocidades de ajuste (expectativas graduais e produto com rigidez) são ilustrativas: o livro descreve o caminho sem fixar um ritmo. O fluxo de capital por período, usado na esterilização e na mobilidade imperfeita, depende do parâmetro f, que o livro deixa em aberto.
