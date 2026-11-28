# Importação de aluno já cadastrado para outra turma

Implementamos a seleção de um aluno da própria conta para cadastrar uma cópia do perfil em outra turma. O novo cadastro recebe um código automático no destino e mantém o cadastro original intacto.

## Acesso e comportamento

- Na aba **Alunos**, abrimos **Importar aluno cadastrado**, escolhemos a turma de destino, buscamos e selecionamos o aluno, conferimos o perfil e confirmamos.
- No cartão ou na página de uma turma, **Importar alunos** também oferece **Importar aluno cadastrado**. Nesse contexto, o destino já fica fixado na turma aberta.
- Copiamos nome, nível, dificuldades/objetivos e critérios. Provas, arquivos e vínculos de provas individuais não são copiados. Os dois perfis podem ser editados independentemente.
- Um aluno inativo na origem pode ser importado como ativo no destino; a interface informa essa condição antes da confirmação.
- A importação Excel permanece disponível no mesmo fluxo.

## Implementação e segurança

Adicionamos o componente `components/existing-student-import.tsx`, integrado ao importador e às telas existentes. A interface permite busca por nome, código ou turma de origem, apresenta o perfil antes de gravar, bloqueia confirmações simultâneas e informa erros e sucesso.

A rota autenticada `POST /api/students/import-existing` recebe apenas os identificadores do aluno e da turma. O controlador lê o perfil do banco e verifica a propriedade do aluno, da turma original e do destino pela sessão. Dados extras enviados pelo cliente não substituem o perfil nem o proprietário. A rota usa a proteção de sessão/CSRF existente e limita requisições.

A gravação é transacional e usa o mesmo bloqueio por professor do cadastro manual e do Excel. O código segue a numeração do destino, incluindo alunos inativos. Impedimos importação para a própria turma, destino arquivado e nome duplicado no destino, normalizando espaços e caixa. Para homônimos, orientamos conferir os cadastros e usar o cadastro manual.

Não há alteração do esquema nem migração nova. Não há vínculo automático de sincronização entre os dois perfis.

## Validação

| Comando | Resultado |
| --- | --- |
| `npm run typecheck` | Aprovado, sem erros de TypeScript. |
| `npm test` | 70 testes aprovados, zero falhas. |
| `npm run build` | Aprovado. |
| `php artisan test --no-ansi` | 106 testes aprovados, 783 verificações, 74,06 segundos. |
| `node --experimental-strip-types tests/browser/student-import.mjs` | Fluxo testado em 1440 e 375 pixels, com API simulada; inclui importação interna e regressão do Excel. |
| `git diff --check` | Sem erros de whitespace. |

Os três novos testes PHP cobrem a rota real em SQLite isolado: perfil e código, preservação do original, reenvio, nomes duplicados ativos/inativos, destino arquivado, própria turma, autenticação, IDs inválidos e isolamento entre professores. A suíte completa também verifica os fluxos existentes de geração e exportação.

No navegador, conferimos seleção e busca, prévia do perfil, limpeza da seleção ao trocar destino, exclusão de alunos da turma escolhida, ausência de destinos arquivados, erro de duplicidade e nova tentativa, botão bloqueado durante envio, atualização da lista com origem e cópia, destino fixado pelo cartão, navegação e ausência de transbordamento horizontal. A regressão do Excel inclui download do modelo, validação, prévia, importação e atualização das turmas. Uma primeira execução apontou um seletor antigo de teste amplo demais, que também identificava o novo botão de confirmação; corrigimos o seletor e repetimos a suíte.

## Ambiente e limitações

Usamos Node 24.22.3, PHP 8.3 com extensões locais, Python do ambiente de matemática existente e Chrome via Playwright. Os serviços externos são simulados nos testes; não gravamos alunos em produção. O build mantém o aviso preexistente de bundle acima de 500 kB. O Git informa conversão LF/CRLF conforme a configuração local.

Alterações locais prontas para revisão e commit pelo usuário, sem staging, commit ou push. Para aparecer no site, a mudança precisa ser publicada pelo fluxo normal do projeto. O relatório anterior de verificação do painel, já presente na árvore de trabalho, foi preservado.
