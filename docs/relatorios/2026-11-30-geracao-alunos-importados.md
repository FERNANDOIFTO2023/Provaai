# Geração de provas para alunos importados entre turmas

Verificamos a importação de um aluno já cadastrado e a geração de provas para seu novo cadastro na turma de destino. Não encontramos defeito no comportamento exercitado. Acrescentamos testes de integração e de navegador para proteger esse fluxo contra regressões, sem alterar o código de produção.

## Cenários conferidos

- Importamos pela rota autenticada e confirmamos que a cópia recebe ID próprio e código automático do destino.
- Inativamos o aluno e a turma originais, alteramos os critérios dos dois perfis e confirmamos que a geração utiliza o perfil da cópia. O original e sua prova anterior permanecem intactos.
- Preparamos lotes pela mesma ação usada pelo site e executamos o trabalhador `GenerateBatchStep`, passando pela geração, revisão e persistência. Cada cenário termina com uma prova de dez questões, cinco objetivas e cinco discursivas, vinculada à cópia e à turma de destino, em rascunho para revisão do professor.
- Exercitamos provas coletivas e individuais sem anexos, com anexos restritos e com pesquisa externa autorizada. Os caminhos Gemini e Groq são cobertos. Em provas individuais, cadastramos explicitamente a cópia no acompanhamento individual.
- Conferimos que os materiais e a permissão de pesquisa pertencem ao destino. No modo restrito, não ocorre pesquisa; no modo externo, conferimos os argumentos da chamada de pesquisa. A leitura dos arquivos não é repetida.
- Conferimos o contexto enviado ao provedor: matéria, tópicos, distribuição e perfil pedagógico corretos, sem nome ou código privado do aluno, sem material, critério ou questão da origem.
- Tentativas de usar o ID original na turma de destino são rejeitadas. Uma seleção mista, com a cópia válida seguida do ID original inválido, não deixa provas parciais nem lote em fila. Aluno ou destino inativados também impedem a preparação.
- No navegador, importamos o aluno e abrimos a preparação de provas da turma de destino. Selecionamos apenas a cópia e conferimos o pedido enviado: ID da cópia, turma, matéria, dez questões, cinco objetivas, finalidade coletiva e modelo escolhido. O cadastro original não aparece como opção nessa turma.

## Arquivos

- `tests/Feature/ImportedStudentGenerationTest.php`: sete cenários de integração, com banco isolado e respostas dos provedores simuladas.
- `tests/browser/student-import.mjs`: ampliação do fluxo existente para conferir a preparação de provas após importar o aluno.

## Resultados

| Comando | Resultado |
| --- | --- |
| `php artisan test --no-ansi --filter=ImportedStudentGenerationTest` | 7 testes aprovados, 275 verificações. |
| `php artisan test --no-ansi` | 113 testes aprovados, 1.058 verificações; 43,47 segundos. |
| `npm run typecheck` | Aprovado. |
| `npm test` | 70 testes aprovados, zero falhas. |
| `npm run build` | Aprovado; aviso preexistente de bundle acima de 500 kB. |
| `node --experimental-strip-types tests/browser/student-import.mjs` | Aprovado em 1440 e 375 pixels, incluindo regressão da importação Excel e navegação. |
| `git diff --check` | Sem erros de whitespace. |

Na primeira execução do novo cenário de navegador, um seletor por rótulo exato não reconheceu o campo de matéria, cujo rótulo inclui texto auxiliar. Ajustamos os seletores de matéria e modelo para aceitar o texto auxiliar e repetimos o fluxo com sucesso.

## Limites e entrega

Os testes usam banco local isolado, respostas HTTP simuladas para geração/revisão e pesquisa externa simulada. Eles verificam a integração e o conteúdo enviado aos provedores, sem consumir créditos nem criar provas na conta de produção. Não representam garantia de disponibilidade futura das APIs ou de qualidade de toda resposta gerada. A prova continua exigindo revisão humana antes da aprovação.

Os testes confirmam chamadas de geração novas, sem copiar perguntas da turma original; não demonstram originalidade semântica absoluta de futuras respostas da IA.

Não foi necessária mudança de funcionalidade nem migração. Os testes e este relatório ficam locais para revisão e commit pelo usuário. Não executamos staging, commit, push ou publicação.
