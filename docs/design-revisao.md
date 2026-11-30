# Revisão de design: remoção do padrão visual de IA

Documento de decisões da reformulação da janela desktop. Registra o que foi
pesquisado, o que foi encontrado na própria interface e o porquê de cada troca.

## Fontes consultadas

| Fonte | O que forneceu |
| --- | --- |
| [`Wikipedia:Signs of AI writing`](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing) (WP:AISIGNS), lista mantida pela comunidade, coberta por NPR, TechCrunch, Ars Technica e Wired | Sinais de texto: emoji em título de seção, em-dash com espaços, paralelismo "não apenas X, mas também Y", regra de três, vocabulário de média (`delve`, `robust`, `pivotal`, `underscore`), fuga do verbo "ser" (`serves as`, `features`), hedge, title case, negrito em excesso, aspas curvas, "Certainly!" / "I hope this helps" |
| [`anthropics/claude-cookbooks`, "Prompting for Frontend Aesthetics"](https://github.com/anthropics/claude-cookbooks/blob/main/coding/prompting_for_frontend_aesthetics.ipynb) | Confirma que o padrão não é falha do modelo, é o comportamento padrão: "without guidance it tends toward generic, conservative designs". Recomenda orientar tipografia, cor, movimento e fundo explicitamente; e nomear os clichês a evitar |
| [`prg.sh`, "Why Your AI Keeps Building the Same Purple Gradient Website"](https://prg.sh/ramblings/Why-Your-AI-Keeps-Building-the-Same-Purple-Gradient-Website) | Origem do roxo: `bg-indigo-500` como padrão do Tailwind UI (Adam Wathan pediu desculpas publicamente). Lista os clichês: Inter, gradiente roxo, hero centralizado, três caixas com ícones, cantos arredondados, sombra de 0.1 de opacidade |
| [`dev.to`, "How to fix the 'AI-generated' look in your frontend"](https://dev.to/alanwest/how-to-fix-the-ai-generated-look-in-your-frontend-1ahh) | Três modos de falha: paleta padrão do Tailwind, vocabulário de layout de biblioteca de componentes, tipografia "segura". Correções: remover as cores padrão do tema, quebrar a gramática de layout, escolher um único vocabulário de raio |
| [`Vandelay Design`, "Why AI-Generated Designs Look the Same"](https://www.vandelaydesign.com/why-ai-generated-designs-look-the-same/) | O fenômeno é "média estatística", não criatividade: prompts genéricos ("limpo, moderno, profissional") convergem para o mesmo território visual |

## Diagnóstico da interface anterior

A primeira versão da janela reproduzia, item por item, a lista dos clichês:

| Sinal | Onde estava |
| --- | --- |
| Emoji como logotipo | `🏆` em `.topbar__logo` |
| Gradiente decorativo | `linear-gradient(135deg, #2c3a63, #1b2334)` no mesmo logotipo |
| Paleta "dashboard de IA" | fundo `#101319` com acento azul-índigo `#6c8cff` |
| Badge em pílula | `border-radius: 999px` no torneio ativo |
| Card em tudo | `border` + `border-radius` + fundo em cada bloco e formulário |
| Raio inconsistente | gradiente de 10px nos cards, 8px nos botões, 999px nas pílulas |
| Hierarquia só por tamanho | títulos de 11px a 18px, mesmo peso |
| Peso de fonte único | `Segoe UI` em 400/600 sem variação deliberada |
| Rótulo vago | "Ações" para um painel de quatro operações distintas |
| Plural de máquina | `0 partida(s)` |
| Duas fontes de verdade | subtítulo repetindo o mesmo texto da legenda da tabela |

## Decisões da reformulação

**Paleta.** Saiu o azul-índigo sobre quase-preto. Entrou um neutro grafite com
temperatura neutra (`#121417` … `#2c3138`) e **um** acento verde-petróleo
(`#4a7a6f`). O acento significa "ação primária" e "dado em destaque" — nada além
disso. `--accent-text: #9fc9bd` sobre `#171a1e` fica acima de 4.5:1.

**Tipografia.** Mantida `Segoe UI` porque a janela não distribui fonte e o alvo é
desktop Windows; a escolha é declarada, não herdada de `system-ui`. A hierarquia
agora usa três recursos ao mesmo tempo: tamanho, peso **e** cor, além de caixa alta
com `letter-spacing` para rótulos de grupo (nunca para texto de leitura).

**Densidade.** A tabela de classificação é o objeto primário da tela, então ela é
densa: cabeçalho fixo, linhas de 1px, `font-variant-numeric: tabular-nums` para os
números alinharem, sem cartão dentro de cartão.

**Elevação.** Um mecanismo só: borda de 1px. Nenhuma sombra, porque não há nada
flutuando. Se um modal for adicionado, ele passa a ser a única exceção.

**Raio.** Um único raio de 4px em todo o sistema, para sinal de sistema em vez de
"arredondei tudo".

**Layout.** O logotipo com emoji foi substituído por wordmark tipográfico
(`TORNEIOS` em caixa alta espaçada), que é o que uma empresa formal usa sem marca
própria. O painel "Ações" virou "Operações", em grade 2×2, cada uma com título
próprio — porque são quatro operações distintas e o rótulo anterior não dizia nada.

**Movimento.** Nenhuma animação de entrada. Só transição de cor em hover, e
`prefers-reduced-motion` desliga tudo.

**Texto.** Terceira pessoa e impessoal: "O torneio ativo é o destino padrão dos
comandos sem nome". Zero ponto de exclamação, zero emoji, zero "vamos" e zero
"certifique-se". Erros são motivo + saída; sucesso é particípio sem sujeito
("Torneio criado").

**Plural.** `0 partida(s)` foi substituído por `Nenhuma partida registrada`,
`1 partida registrada` e `N partidas registradas`.

## Verificação executada

- Varredura por termos proibidos no CSS/HTML (`indigo`, `#6366f1`, `#8b5cf6`,
  `Inter`, `rounded-xl`, `backdrop-filter`, `bg-gradient`, `border-radius: 999`,
  `box-shadow`): nenhuma ocorrência real.
- Contagem de emoji por expressão regular em `index.html`, `renderer.js` e
  `main.cjs`: zero.
- Renderização real da janela com dados de teste: 3 linhas na tabela, sem
  rolagem horizontal, fundo `rgb(18, 20, 23)`, fonte `Segoe UI` resolvida.
- `npm run check` e `npm test`: 30 passando.

## O que ainda não foi feito

- Não há teste automatizado de CSS; a verificação visual foi feita por captura de
  tela da janela real, não por teste de regressão visual.
- Contraste foi conferido nos pares principais por cálculo mental sobre os valores
  escolhidos, não por ferramenta automática (`axe`/`pa11y`). Se isso for requisito,
  entra como issue separada.