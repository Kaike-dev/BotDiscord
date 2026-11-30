# Bot de Torneios para Discord

Bot em **JavaScript (ES Modules) + discord.js** para criar torneios, cadastrar jogadores, registrar partidas e consultar a classificação pelo Discord.

Os dados continuam no mesmo formato JSON, agora em `data/tournaments.json`. Os torneios que já estavam cadastrados foram preservados.

## Funcionalidades

- Criação de torneios nos formatos pontos corridos, fase de grupos, suíço e mata-mata.
- Cadastro manual de jogadores.
- Registro de vitórias, derrotas e empates.
- Tabela com jogos, resultados, pontos e porcentagens de vitória.
- Vários torneios, com seleção de um torneio ativo.
- Persistência local em JSON.
- Interface desktop (Electron) que usa as mesmas regras e o mesmo arquivo.

## Interface desktop

Existe uma janela local para operar os torneios sem digitar comandos. Ela lê e
grava exatamente o mesmo `data/tournaments.json` do bot, então as duas entradas
mostram os mesmos torneios.

```bash
npm install
npm run desktop
```

Opcional: defina `DATA_FILE` para apontar a interface para outro arquivo de
dados (o bot usa a mesma variável).

### Como o projeto está organizado

| Camada | Onde | Responsabilidade |
| --- | --- | --- |
| Domínio | `src/core/tournaments.js` | Validação, pontuação, torneio ativo e tabela. Não conhece Discord nem Electron. |
| Cálculo da tabela | `src/domain/standings.js` | Ordenação por pontos, vitórias e percentual. |
| Persistência | `src/data/json-store.js` | Leitura validada e escrita atômica do JSON. |
| Interface Discord | `src/commands/` | Slash commands que traduzem o domínio para mensagens. |
| Interface desktop | `src/desktop/` | Processo principal (Electron), ponte `preload` e tela em HTML/CSS. |

Por isso a regra de negócio existe uma vez só: corrigir a pontuação em
`src/core/tournaments.js` muda as duas interfaces de uma vez.

### Segurança da janela

- `contextIsolation` e `sandbox` ligados, `nodeIntegration` desligado.
- A tela só fala com o processo principal pelos canais expostos em
  `src/desktop/preload.cjs`.
- CSP restrita e navegação externa bloqueada.

## Testes

```bash
npm test      # regras, comandos e interface do domínio
npm run check # checagem de sintaxe de todos os pontos de entrada
```
