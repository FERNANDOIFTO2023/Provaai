# Cabeçalho e seleção de turmas

Data: 01/12/2026. Alterações locais, sem staging, commit, push ou deploy.

## Alterações

- Removi o caminho de navegação do cabeçalho, incluindo “Meu espaço / Minhas turmas”. O painel do professor deixa de aparecer como origem hierárquica das demais seções. Os títulos das páginas e o menu lateral continuam identificando a seção aberta.
- Mantive o botão do menu móvel, o controle de foco, o fechamento por Escape e a identificação da sessão.
- Troquei o seletor de status das turmas por três opções sempre visíveis: Ativas, Inativas e Todas. A opção selecionada recebe fundo roxo, texto branco e visto.
- Agrupei o filtro junto da busca em desktop. Em celular ele ocupa a linha acima da busca, sem transbordar.
- Usei radios nativos para manter seleção única, foco visível e navegação por setas. As transições curtas respeitam a preferência de movimento reduzido, sem dependências novas.
- Preservei as alterações locais anteriores de capas e cores dos níveis dos alunos.

## Testes executados

| Comando | Resultado |
| --- | --- |
| `npm run typecheck` | Aprovado. |
| `npm test` | 70 testes aprovados, nenhuma falha. |
| `npm run build` | Aprovado. |
| `node tests/browser/workspace-navigation.mjs` | 27 cenários aprovados. |
| `node tests/browser/studio-visual.mjs` | 11 telas em 1440, 768, 375 e 320 px; filtros por clique/setas, ausência do caminho no cabeçalho e responsividade aprovados. |
| `node tests/browser/student-import.mjs` | Aprovado em 1440 e 375 px, incluindo a seleção de turmas inativas. |
| `node tests/browser/class-materials.mjs` | Aprovado em 1440, 768, 375 e 320 px, incluindo anexos, teclado, foco, persistência simulada e turma arquivada. |
| `git diff --check` | Aprovado. |

Usei Chrome e Playwright locais, configurados por `CHROME_PATH` e `PLAYWRIGHT_MODULE`. As capturas desta execução estão nas subpastas deste relatório.

## Ajustes durante a validação

- A asserção antiga alinhava o topo do select à busca. Atualizei a verificação para o alinhamento pelos centros, pois o novo controle tem borda e espaçamento próprios.
- O teste de anexos teve timeout ao enviar Enter globalmente depois de operações assíncronas. Passei a enviar Enter diretamente ao botão “Selecionar arquivo”, reafirmando o foco. A suíte completa passou depois do ajuste.
- Na revisão visual, restringi o estilo das opções ao elemento filho direto para não aplicar a cor de texto secundário ao invólucro do ícone selecionado.

## Avisos e limites

- O build continua indicando pacote principal acima de 500 kB; tamanho final aproximado de 658,62 kB antes de gzip. Nenhuma biblioteca foi acrescentada.
- A suíte emite os avisos existentes de fontes/indexação de PDF. O Git informa normalização LF/CRLF. Nenhum deles impediu a validação.
- Os testes de navegador usam demonstração ou API simulada, sem acessar dados reais de professores. Nenhum código PHP, geração de provas ou banco de dados foi alterado.
- A prévia permanece em http://127.0.0.1:8871/ (Explorar demonstração). Pronto para revisão local; publicação e commit ficam a cargo do usuário.
