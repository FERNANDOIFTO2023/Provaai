# Capas das turmas e faixas dos alunos

Data: 01/12/2026. Alterações somente locais, sem staging, commit, push ou publicação.

## Alterações

- Deixei a base da capa das turmas reta, mantendo os cantos superiores arredondados.
- Aumentei a altura em 20%: a proporção passou de 3:1 para 2,5:1. O editor, o cartão e a capa da página da turma compartilham a mesma geometria.
- Ajustei o posicionamento das imagens para preservar a proporção original. Os parâmetros de recorte salvos continuam sendo usados; a janela mais alta pode mostrar um enquadramento diferente do anterior.
- Vinculei a faixa superior dos cartões da guia Alunos ao nível pedagógico: vermelho para Em desenvolvimento, amarelo para Intermediário e verde para Avançado. A faixa usa a mesma definição de cor da bolinha e acompanha a edição do nível.
- Mantive os textos dos níveis, para que a informação não dependa somente da cor.

## Validação

| Comando | Resultado |
| --- | --- |
| `npm run typecheck` | Aprovado, sem erros de tipos. |
| `npm test` | 70 testes aprovados. |
| `npm run build` | Aprovado. |
| `node tests/browser/workspace-navigation.mjs` | 27 cenários aprovados, nenhuma falha. |
| `node tests/browser/studio-visual.mjs` | 11 telas verificadas em cada largura: 1440, 768, 375 e 320 px. |
| `git diff --check` | Aprovado. |

Nos testes de navegador usei Chrome e Playwright do ambiente local, configurados por `CHROME_PATH` e `PLAYWRIGHT_MODULE`. As capturas estão nas pastas `visual/` e `navegacao/` deste relatório.

Os cenários adicionais verificam a base reta e a proporção da capa, o envio de uma imagem de teste em desktop e celular, a correspondência do recorte entre editor e cartão e a atualização da faixa depois de salvar o nível do aluno. Os testes unitários exercitam imagens em retrato, paisagem, quadradas e panorâmicas, com diferentes ampliações e posições.

## Avisos e limites

- O build mantém o aviso de tamanho do pacote principal acima de 500 kB. Não foram adicionadas dependências ou animações nesta alteração.
- Os testes de PDF emitiram avisos de fontes/indexação, sem falhas na suíte. O Git indicou normalização LF/CRLF em alguns arquivos, sem erros de whitespace.
- Os testes de interface usam dados de demonstração e uma imagem sintética; não validam armazenamento remoto ou autenticação em produção. Esta alteração não modifica o backend.
- Revisei visualmente as capturas da capa com foto e dos cartões com os três níveis.

Prévia local: http://127.0.0.1:8871/ — entrar em “Explorar demonstração”. Pronto para revisão local e decisão do usuário sobre o commit.
