# Modelo Excel e animação dos anéis — 30/11/2026

## Alterações

Melhorei o arquivo `public/modelos/modelo-alunos.xlsx`, baixado pelo botão Modelo Excel em “Traga sua lista de alunos”, com cabeçalho roxo legível, larguras ajustadas, quebra de texto, linhas alternadas, tabela nativa com filtros e cabeçalho congelado. Mantive a lista de níveis, as quatro colunas na primeira linha, a aba Alunos e 500 linhas de preenchimento vazias. Não há coluna de código. O servidor continua atribuindo o código durante a importação.

Atualizei a aba Instruções com orientações para importar tanto pela tela Alunos quanto dentro de uma turma. Acrescentei um exemplo fictício nessa aba, que não é importada. A aba Alunos permanece sem registros de exemplo. Configurei a impressão em A4 paisagem, com as quatro colunas na mesma largura de página. O arquivo final tem aproximadamente 13 kB.

No painel, ajustei `ExamOverview` em `components/teacher-dashboard.tsx`: o preenchimento dos anéis passou de 0,7 para 2,2 segundos, com intervalo de 0,15 segundo entre os anéis. Um observador de visibilidade inicia a animação quando 60% do SVG entra na tela. A animação ocorre uma vez por montagem do gráfico; sair e voltar pela rolagem não a reinicia. Trocar período, atualizar os dados ou reabrir o painel monta um novo gráfico. Se o gráfico já estiver visível ao abrir, ele começa sem exigir uma rolagem artificial. A preferência de movimento reduzido mostra os valores imediatamente, sem animação. Os outros movimentos do painel permanecem preservados.

## Validação

- `npm run typecheck`: passou.
- `npm run build`: passou; permanece aviso de pacote maior que 500 kB.
- `npm test`: 70 testes passaram; avisos já existentes nas rotinas PDF não impediram aprovação.
- `node --experimental-strip-types tests/browser/teacher-dashboard.mjs`: passou em 1440, 768, 375 e 320 px. O cenário em 1440 usa inicialmente altura de 450 px para manter os anéis fora da tela, espera um segundo e confirma que não começaram. Depois rola até o gráfico, verifica um valor intermediário após 800 ms, espera a conclusão e confirma que nova rolagem não reinicia os anéis. Os demais cenários verificam movimento reduzido. Corrigi uma ambiguidade inicial do seletor SVG no teste; a execução final passou.
- `php artisan test --no-ansi --filter=StudentImportTest`: 14 testes passaram, 96 verificações, sobre o XLSX final. Inclui preenchimento do arquivo baixável, importação com código A001, instruções ignoradas, limite de 500 alunos, erros de formato, duplicidade e isolamento entre professores.
- Inspeção do XLSX exportado: cabeçalhos preservados, linhas 2 a 501 vazias, tabela A1:D501, congelamento A2 e validação B2:B501 confirmados.
- Conversão com o LibreOffice usado pelo projeto e inspeção visual das três páginas resultantes: cabeçalhos e instruções legíveis. O renderizador do Artifact Tool encerrou com erro nativo no Windows; a conferência visual foi concluída por essa alternativa. O arquivo foi criado com Artifact Tool; a configuração de impressão foi completada diretamente no OOXML. Não foi realizado teste interativo no Microsoft Excel.
- `git diff --check`: passou.

Não houve alteração de PHP ou do contrato de importação. A prévia local em http://127.0.0.1:8871 serve o build atualizado e o novo arquivo; recarregue a página. O download está em Alunos → Modelo Excel. Na demonstração é possível baixar o arquivo, mas a importação exige a aplicação autenticada.

As alterações anteriores de menu e painel permanecem locais. Não fiz staging, commit, push ou deploy.
