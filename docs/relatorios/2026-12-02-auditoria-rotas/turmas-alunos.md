# Auditoria de caminhos — turmas, alunos e importações

Data: 02/12/2026.

## Método e alcance

Inspecionei os handlers, a ordem das alterações de estado, as chamadas HTTP e os testes existentes. Este documento é a análise estática do setor; **não representa execução independente de testes de navegador**. Os resultados executados e suas limitações ficam no relatório consolidado da auditoria.

Não alterei código de implementação, não executei build e não fiz staging, commit ou publicação.

## Como a navegação se organiza

As telas de turmas e alunos são estados React na página `/`, não rotas HTTP separadas como `/alunos` e `/turmas`. O estado `view` seleciona a seção; `current` seleciona a turma. `modal` controla cadastros, edição e importação.

`navigate(next)` troca a seção e limpa turma atual, busca, aluno de prova individual, filtro de retirados, menu móvel e modal. O histórico guarda somente `view` e a seleção estável de turma/filtro da biblioteca; não guarda o formulário. `closeModal()` restaura a página anterior e limpa o contexto transitório de edição. As implementações estão em `components/teacher-workspace.tsx:208`, `:320` e `components/use-workspace-history.ts`.

`saveClass()` executa `navigate('classes')`, depois seleciona a turma salva. `onClass()` do diretório segue a mesma sequência para levar à turma clicada. O `startNavigation` recebido pelo componente é o `startTransition` do React, e não um temporizador próprio. A suíte de navegação existente cobre os destinos resultantes dessas sequências.

## Matriz de ações — turmas

| Ponto de partida / ação | Destino ou efeito | Cancelamento, indisponibilidade e erro | Referência |
| --- | --- | --- | --- |
| Menu “Minhas turmas” | `view=classes`, `current=null`; lista de turmas | Limpa contexto da seção anterior e fecha menu móvel | `teacher-workspace.tsx:320`, `:963` |
| Filtro Ativas / Inativas / Todas | Altera `classStatus`; filtra `archived_at` | Não grava no backend; pode combinar com a busca por turma/matéria | `teacher-workspace.tsx:1134` |
| Buscar turma ou matéria | Filtra nome/matéria, sem diferenciação de caixa | Não altera cadastros nem o histórico de formulários | `teacher-workspace.tsx:1150` |
| Clicar no cartão / “Ver turma” | Seleciona `current=c.id`, limpa busca; abre detalhes | O cartão permanece independente dos botões de edição/importação | `teacher-workspace.tsx:1177` |
| Ícone “Editar turma” no cartão | Seleciona a turma e abre `edit-class` | Cancelar/fechar/Escape restauram a lista, sem criar página de edição no histórico | `teacher-workspace.tsx:1220` |
| “Nova turma”, banner ou cartão de nova turma | Abre modal `class` | Cancelar descarta os dados do formulário | `teacher-workspace.tsx:1060`, `:1081`, `:1235` |
| “Criar turma” / “Salvar alterações” | Valida campos, persiste em `/api/data/sala_classes`; seleciona a turma salva | Formulário bloqueado durante envio; erros mantêm o modal e mostram mensagem | `teacher-workspace.tsx:420`; `class-settings.tsx` |
| Adicionar/trocar foto | Prepara a imagem localmente e mostra prévia/recorte | Não salva turma automaticamente; limite e tipo são validados; versões antigas do processamento são ignoradas | `class-settings.tsx`, `lib/class-appearance.ts` |
| Arrastar foto / zoom / posição | Altera somente o rascunho de recorte | “Restaurar enquadramento” restaura valores padrão; “Concluir recorte” fecha os controles, sem persistir | `class-settings.tsx` |
| “Remover foto” | Limpa foto/caminho/recorte no rascunho | Só modifica o cadastro ao salvar; cancelar mantém a versão anterior | `class-settings.tsx` |
| Cor e ícone | Atualizam a prévia e o formulário | Mudanças só persistem ao salvar | `class-settings.tsx` |
| “Inativar turma” | Ação `sala_set_class_active`; registra inatividade e prazo de um ano | Mantém dados; novas importações, novos alunos e geração ficam indisponíveis | `teacher-workspace.tsx:898`, `:1743` |
| “Reativar turma” | Mesma ação, restaurando turma ativa | Bloqueado após prazo de retenção; backend também valida a operação | `teacher-workspace.tsx:898`, `:1311` |
| “Excluir turma” | Abre confirmação `delete-class` | Exige nome exato e justificativa de 5 a 1.000 caracteres; cancelar volta às configurações | `teacher-workspace.tsx:913`, `:1720` |
| “Excluir definitivamente” | Ação `sala_delete_class`, recarrega dados e volta à lista | Não é a mesma operação que inativar; remove recursos relacionados. Na demonstração altera apenas memória | `teacher-workspace.tsx:913` |
| “Todas as turmas” | Limpa `current`, mantendo seção classes | Ao voltar à lista, o filtro de status escolhido permanece | `teacher-workspace.tsx:1262` |
| “Compartilhar cópia” | Seleciona a turma e abre formulário de destinatário | A demonstração exige entrar na conta para enviar. Não concede acesso direto à turma original | `teacher-workspace.tsx:863`, `:1280` |
| “Importar alunos” no cartão ou detalhes | Abre modal com turma de destino fixa | Desabilitado se a turma está inativa ou geração em andamento | `teacher-workspace.tsx:1223`, `:1281`, `:1687` |
| “Preparar provas” | Abre formulário com a turma atual | Bloqueado para turma inativa, sem alunos, durante geração/download ou processamento de materiais | `teacher-workspace.tsx:1293` |

## Matriz de ações — alunos

| Ponto de partida / ação | Destino ou efeito | Cancelamento, indisponibilidade e erro | Referência |
| --- | --- | --- | --- |
| “Adicionar aluno” dentro da turma | Abre formulário com código automático sugerido | Bloqueado em turma inativa; aguarda confirmação do código antes do cadastro | `teacher-workspace.tsx:1283`, `:469` |
| Salvar novo aluno | Insere em `/api/data/sala_students`; servidor atribui código; atualiza lista local | Trata colisão de código; erro mantém formulário aberto | `teacher-workspace.tsx:469`; `lib/student-code.ts` |
| Editar aluno na turma | Abre o perfil associado àquela turma | Aluno retirado não pode ser editado por esse botão; cancelar descarta campos | `teacher-workspace.tsx:1413` |
| “Editar perfil” no diretório Alunos | Seleciona aluno/turma e abre o mesmo formulário | Salvar/fechar retornam a Alunos, sem navegar para a turma; ver ressalva sobre turma inativa abaixo | `students-workspace.tsx:53`; `teacher-workspace.tsx:1444` |
| Trocar nível pedagógico | Altera radio do formulário; após salvar muda bolinha e faixa do cartão | Nível continua expresso em texto, sem depender somente de cor | `components/student-level.tsx`; `students-workspace.tsx:46` |
| “Retirar” / “Inativar aluno” | Confirmação nativa e atualização de `archived_at`; preserva provas | Cancelar confirmação não muda o cadastro; ver ressalva sobre turma inativa | `teacher-workspace.tsx:827`; `students-workspace.tsx:56` |
| “Alunos retirados” / “Ver alunos ativos” | Alterna a listagem da turma, sem requisição de gravação | Mantém busca atual; veja a ressalva sobre resultado vazio abaixo | `teacher-workspace.tsx:1339` |
| “Restaurar” dentro da turma | Limpa `archived_at` no mesmo registro | Bloqueado em turma inativa; mantém código e histórico | `teacher-workspace.tsx:1430`, `:827` |
| “Reativar aluno” em Alunos | Abre escolha da turma de destino | Apenas turmas ativas; cancelar fecha sem mudar aluno | `teacher-workspace.tsx:1728` |
| Confirmar reativação | Ação `sala_reactivate_student`; atualiza registro e acompanhamento individual | Mesma turma mantém código; outra turma recebe código novo; histórico de provas não é descartado | `teacher-workspace.tsx:840` |
| “Prova individual” na linha do aluno | Inclui acompanhamento em `sala_recovery_students` e navega para Provas individuais | Não remove aluno da turma; repetição é evitada; ver ressalva sobre turma inativa | `teacher-workspace.tsx:813`, `:1424` |
| “Turma vinculada” no cartão Alunos | Navega à turma selecionada | Mantém vínculo real; pode abrir turma inativa para consulta | `students-workspace.tsx:49`; `teacher-workspace.tsx:1447` |
| Busca no diretório | Combina início do nome, situação e turma; normaliza acentos | Resultado zero mostra mensagem e orientação | `students-workspace.tsx:25`, `:60`; `lib/classroom.ts:28` |

## Matriz de ações — importações

| Ação | Destino ou efeito | Garantia / comportamento de erro | Referência |
| --- | --- | --- | --- |
| “Modelo Excel” | Download de `/modelos/modelo-alunos.xlsx` | Não cadastra alunos; disponível também na demonstração | `student-import.tsx:81` |
| “Importar alunos” em Alunos | Expande formulário da planilha | “Fechar importação” recolhe; o estado local do formulário permanece até desmontar a tela | `student-import.tsx:82` |
| Escolher turma | Define destino global; no modal da turma o destino fica travado | Trocar turma descarta a prévia, erros e mensagem anteriores | `student-import.tsx:93` |
| Escolher arquivo | Aceita `.xlsx` até 5 MB | Tipo/tamanho inválidos limpam seleção e mostram erro; mudar arquivo descarta prévia anterior | `student-import.tsx:98` |
| “Conferir arquivo” | `POST /api/students/import`, `preview=1` | Não grava; mostra erros com linha ou tabela de prévia; 401/419 orientam novo login | `student-import.tsx:40` |
| “Cancelar prévia” | Limpa tabela, erros e mensagem | Não cancela cadastro já confirmado; arquivo e turma continuam selecionados | `student-import.tsx:36`, `:121` |
| “Confirmar importação” | Reenvia arquivo com `preview=0`; recebe registros/códigos definitivos | Guarda `inFlight` evita clique duplo; backend valida novamente; falha de rede orienta conferir a lista antes de repetir | `student-import.tsx:40` |
| Sucesso Excel na guia Alunos | Inclui registros retornados; ajusta filtro para turma importada, situação Ativos e busca vazia | Limpa arquivo e prévia; exibe contagem e destino | `students-workspace.tsx:30`; `student-import.tsx:61` |
| Sucesso Excel dentro da turma | Inclui registros, limpa busca da turma e mostra alunos ativos | Modal permanece para leitura do resultado; fechar restaura a página de origem | `teacher-workspace.tsx:1687` |
| “Importar aluno cadastrado” | Expande seleção de aluno da própria conta | Demonstração orienta login; não oferece turma inativa como destino | `existing-student-import.tsx:53` |
| Escolher destino/buscar origem | Exclui alunos da turma de destino; mostra origem e se inativo | Trocar destino ou digitar busca limpa a seleção anterior | `existing-student-import.tsx:21`, `:63` |
| Selecionar aluno | Mostra nível, dificuldades e critérios antes de confirmar | Não copia provas; não modifica origem | `existing-student-import.tsx:76` |
| “Confirmar importação do aluno” | `POST /api/students/import-existing` somente com IDs de origem e destino | Cópia independente, código novo e perfil ativo; `inFlight` evita clique duplo; backend verifica propriedade e duplicidade | `existing-student-import.tsx:28` |

O frontend não deve ser confundido com a autorização. A checagem final de propriedade, turma ativa, duplicidade e códigos acontece no backend. O comportamento de confirmação da planilha é atômico, coberto pelos testes existentes `StudentImportTest`; a importação interna e rejeição de repetição são cobertas por `ExistingStudentImportTest`.

## Achados e pontos de atenção

### TA-01 — Ações sobre aluno continuam disponíveis em turma inativa

**Prioridade: média. Evidência: inspeção de frontend e backend; confirmação dinâmica recomendada.**

Dentro de uma turma inativa, o botão de editar aluno é desabilitado apenas se o próprio aluno estiver retirado, e “Prova individual” é desabilitado por ocupação ou por já pertencer ao acompanhamento. No diretório Alunos, “Editar perfil” e “Inativar aluno” consideram somente `busy`. A situação da turma não é verificada nesses controles.

Entretanto, `RecordsController.php:87` recusa atualização de aluno em turma arquivada com 409 e a mensagem “Reative a turma primeiro”. A inclusão em acompanhamento exige turma não arquivada em `RecordsController.php:207`, produzindo 404 se a turma estiver inativa.

Passos sugeridos: inativar uma turma com aluno ativo; abrir seus detalhes ou localizar o aluno no diretório; tentar editar/salvar, inativar o aluno ou adicioná-lo a Provas individuais. Na conta real, a operação deve ser recusada pelo backend. Na demonstração, os handlers pulam a API e podem aparentar sucesso, tornando o comportamento diferente.

Recomendação: manter leitura disponível, mas desabilitar as ações incompatíveis ou mostrar explicação “Reative a turma primeiro” antes de abrir o formulário. Não é evidência de acesso indevido; o servidor aplica a restrição.

### TA-02 — Busca vazia dentro de uma turma não explica ausência de resultados

**Prioridade: baixa. Evidência: inspeção de JSX.**

O estado vazio em `teacher-workspace.tsx:1352` considera somente a quantidade total de alunos ativos, antes da busca. Uma turma com alunos, mas busca sem correspondência, renderiza o cabeçalho da tabela e nenhum corpo/aviso. O mesmo ocorre ao abrir retirados quando não há itens.

Recomendação: calcular a lista filtrada uma vez e renderizar “Nenhum aluno encontrado” ou “Nenhum aluno retirado” conforme o contexto. O diretório Alunos já aplica esse padrão.

### TA-03 — Limite de dados carregados pode ocultar cadastros em contas grandes

**Prioridade: média, condicionada a mais de 1.000 registros. Evidência: inspeção estática; sem teste de volume nesta revisão.**

`TeacherWorkspace.load()` aplica `.limit(1000)` em turmas, alunos, provas e acompanhamento. Não há paginação equivalente à usada na leitura dos códigos. Os filtros de tela e seletores de aluno existente operam apenas sobre esse conjunto recebido. Assim, a ausência na busca não comprova que o registro não existe quando a conta excede o limite.

Recomendação: paginação no backend/interface ou carregamento incremental com indicação de total. A geração automática de código já lê páginas, mas isso não corrige a listagem geral.

### TA-04 — Fechar formulário de importação durante requisição não cancela a operação

**Observação de comportamento, não classificada como falha de dados.**

O importador controla `pending` internamente, enquanto o fechamento do `Dialog` verifica apenas `busy` do pai (`teacher-workspace.tsx:1677`). Fechar o modal durante confirmação não aborta o pedido HTTP já enviado; a resposta pode atualizar os alunos depois que o modal fechou. O usuário deve conferir a lista antes de repetir. Os testes existentes cobrem clique duplo no mesmo componente, mas não esse ciclo de fechar/reabrir enquanto o envio está em andamento.

Recomendação: testar resposta lenta e fechamento/reabertura; considerar bloquear fechamento somente na confirmação final ou manter aviso de operação em andamento fora do modal. Não prometer que fechar significa desfazer uma gravação já enviada.

## Cobertura existente identificada

- `tests/browser/workspace-navigation.mjs`: edição e criação de turma, foto e recorte, Voltar/Avançar, cancelamento/fechamento/Escape, cadastro/edição/níveis de aluno, reativação, filtros e busca pelo início do nome.
- `tests/browser/student-import.mjs`: modelo Excel, erros de formato/linha, prévia, troca de arquivo/destino, confirmação única, importação em Alunos/cartão/detalhes, turma inativa e importação de aluno já cadastrado.
- `tests/Feature/WorkspaceTest.php`: CRUD com propriedade, códigos do servidor, ciclo de turma, prazo de retenção e exclusão justificada.
- `tests/Feature/StudentImportTest.php`: prévia sem gravação, confirmação atômica, duplicidade, autorização, turma arquivada, cabeçalhos/fórmulas, limites e planilha real.
- `tests/Feature/ExistingStudentImportTest.php`: cópia independente, código novo, repetição, destino inativo e propriedade das duas pontas.
- `tests/Feature/ImportedStudentGenerationTest.php`: geração com os perfis importados e contexto da turma de destino.
- `tests/Feature/TeacherIsolationTest.php`: IDs e filtros forjados não permitem acessar outros professores.

Não considerei a mera existência desses testes como aprovação. Consulte o relatório consolidado para os comandos efetivamente executados nesta auditoria.
