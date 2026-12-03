# Auditoria de provas, modelos e compartilhamentos

Data: 02/12/2026. Este documento registra **inspeção estática dos handlers e das transições de estado**. Os resultados de execução das suítes pertencem ao relatório consolidado; não considero a leitura do código equivalente a um teste no navegador ou em produção.

## Estado e navegação comuns

- As seções são estados React dentro de `/`; `view` identifica `exams`, `recovery`, `templates` ou `sharing`. Não existe uma rota HTTP distinta por botão de menu.
- `current` seleciona a turma das provas coletivas. `modal` mantém preparação, revisão, downloads e envio como interfaces transitórias.
- `useWorkspaceHistory` guarda páginas estáveis, nunca a revisão ou o formulário aberto. Fechar/Cancelar restaura a página de origem; Voltar/Avançar percorrem páginas, sem restaurar formulários já encerrados.
- `reviewExam` clona a prova. Digitar altera somente a cópia até salvar. Fechar sem salvar descarta essa edição.
- Downloads recebem um snapshot das provas. A fila de modelos e o lote de geração continuam funcionando enquanto o professor visita outra seção.
- Os controles de geração/download usam bloqueios para evitar operações simultâneas incompatíveis. A fila de modelos permite até dois envios/leitura em paralelo.

Referências: `components/use-workspace-history.ts`, `teacher-workspace.tsx:208`, `teacher-workspace.tsx:235`, `teacher-workspace.tsx:320`, `teacher-workspace.tsx:810`, `use-exam-download.ts:27`, `use-template-queue.ts:49`.

## Matriz — provas coletivas e revisão

| Ação/origem | Destino e efeito | Condições, cancelamento e falhas | Referência |
| --- | --- | --- | --- |
| Menu Provas coletivas | `view=exams`; mostra cartões das turmas | Limpa seleção de turma e contexto transitório da outra seção | `teacher-workspace.tsx:320` |
| Buscar turma/aluno/avaliação | Filtra cartões por nome/matéria/série ou provas correspondentes | Não altera registros; mostra estado vazio quando não encontra | `exam-library.tsx:74` |
| Abrir provas | Seleciona `current=turma`; lista provas coletivas dessa turma | Zera busca, seleção e filtro de situação ao mudar pelo botão | `exam-library.tsx:67` |
| Todas as turmas | Volta aos cartões das provas coletivas | Limpa filtros/seleção desta biblioteca | `exam-library.tsx:69` |
| Abrir pasta de data | Expande um `details` com provas daquela data | Não cria histórico adicional; Enter/Espaço do navegador acionam o `summary` | `exam-library.tsx:37` |
| Buscar prova / selecionar situação | Filtra título, aluno, código e matéria; todas/rascunhos/aprovadas | Limpa seleção de download ao mudar o filtro | `exam-library.tsx:62` |
| Selecionar aprovada | Marca item para download | Rascunhos têm checkbox desabilitado | `exam-library.tsx:21` |
| Selecionar aprovadas de todas as pastas filtradas | Marca apenas aprovadas visíveis no filtro atual | Não inclui rascunhos nem provas de outra turma | `exam-library.tsx:92` |
| Baixar PDF/DOCX/ZIP | Abre acompanhamento; um arquivo por prova ou ZIP para conjunto | Só baixa aprovadas; bloqueia nova geração/download simultâneo; erro aparece no acompanhamento | `exam-library.tsx:95`, `teacher-workspace.tsx:236`, `lib/export.ts:170` |
| Preparar / Preparar provas | Abre formulário de preparação para a turma correta | Turma arquivada e operação incompatível bloqueiam o botão/handler | `teacher-workspace.tsx:800` |
| Cancelar/Fechar/Escape na preparação | Retorna à biblioteca ou turma onde abriu | Não grava provas e não cria entrada de formulário no histórico | `teacher-workspace.tsx:1678`, `use-workspace-history.ts:59` |
| Criar rascunhos | Grava uma prova por aluno selecionado; abre a biblioteca da turma | Valida turma, alunos, título, matéria, tópicos, 1–30 questões e modelo pronto; mensagem de erro conserva o formulário | `teacher-workspace.tsx:511` |
| Gerar com IA | Solicita `sala_begin_exam_batch`, inicia `/api/exam-batch`, fecha formulário e acompanha em segundo plano | Demonstração não chama IA; exige configuração e modelo pronto; resultado continua sujeito à revisão docente | `teacher-workspace.tsx:541`, `use-exam-batch.ts:75` |
| Ver provas no aviso de geração | Fecha o aviso e abre a biblioteca geral | A navegação zera `current`; é necessário escolher a turma na biblioteca | `teacher-workspace.tsx:1019` |
| Revisar rascunho | Abre editor com clone da prova | Desabilitado enquanto aquela prova consta entre as pendentes do lote | `exam-library.tsx:31`, `teacher-workspace.tsx:810` |
| Revisar prova aprovada | Abre “Baixar prova aprovada” | Pode baixar ou escolher Editar prova; não altera aprovação apenas por abrir | `teacher-workspace.tsx:810`, `teacher-workspace.tsx:1966` |
| Editar questão/instruções/resposta | Altera clone e o marca como rascunho | Download deixa de ser oferecido até salvar/aprovar novamente | `teacher-workspace.tsx:2000` |
| Adicionar questão discursiva | Inclui questão vazia no clone | Limite de 30; precisa preencher antes de salvar | `teacher-workspace.tsx:2230` |
| Salvar rascunho | Valida conteúdo e persiste `status=draft`; mantém revisão aberta | Rejeita campos ausentes, alternativas inválidas e duplicação exata detectada | `teacher-workspace.tsx:611` |
| Revisei e aprovo | Salva rascunho validado, solicita aprovação separadamente e abre downloads | Se aprovação falhar, não anuncia prova aprovada; conteúdo salvo permanece como rascunho | `teacher-workspace.tsx:646` |
| Gerar com IA em rascunho vazio | Solicita nova tentativa pelo identificador da prova | Só aparece sem questões; exige aluno ativo na turma e modelo pronto | `teacher-workspace.tsx:2256` |
| Gabarito | Solicita PDF docente da prova aprovada | Não mistura gabarito no arquivo do aluno | `teacher-workspace.tsx:1983`, `lib/export.ts` |
| Continuar navegando / fechar progresso | Fecha apenas o diálogo | O download continua; aviso permite acompanhar novamente | `teacher-workspace.tsx:1694`, `use-exam-download.ts` |
| Recarregar/sair durante download | `beforeunload` alerta; Sair abre acompanhamento | A confirmação final do navegador depende do suporte e interação prévia do usuário | `use-exam-download.ts:20`, `teacher-workspace.tsx:789` |

## Matriz — provas individuais

| Ação | Resultado inspecionado | Referência |
| --- | --- | --- |
| Adicionar aluno no cabeçalho | Move o foco à busca, sem criar cadastro | `recovery-workspace.tsx:35` |
| Digitar início do nome / filtrar turma | Exibe candidatos elegíveis, excluindo já incluídos; consulta vazia não lista todos | `recovery-workspace.tsx:26` |
| Adicionar candidato | Registra participação em `sala_recovery_students`, mantém turma e evita duplicação no estado | `teacher-workspace.tsx:813` |
| Adicionar pela turma | Faz a mesma inclusão e abre Provas individuais | `teacher-workspace.tsx:822` |
| Buscar na lista / Ativos/Inativos | Filtra o acompanhamento e mantém histórico das provas | `recovery-workspace.tsx:55` |
| Preparar prova | Abre preparação com turma e único aluno; finalidade `recovery` | `teacher-workspace.tsx:1458`, `teacher-workspace.tsx:518` |
| Reativar aluno inativo | Abre escolha de turma ativa; preserva código na mesma turma, atribui novo ao mudar de turma | `teacher-workspace.tsx:840` |
| Expandir histórico | Abre/fecha `details`; organiza provas individuais por mês | `recovery-workspace.tsx:73` |
| Revisar / aprovar / baixar | Usa os mesmos fluxos de revisão e downloads das provas coletivas | `ExamRows`, `reviewExam`, `saveExam` |

## Matriz — modelos

| Ação | Resultado inspecionado e falhas | Referência |
| --- | --- | --- |
| Buscar / Todos / PDF / Word | Filtra modelos; não altera padrão; “Ver todos os modelos” limpa filtros | `template-library.tsx:18` |
| Definir como padrão | Grava `sala_teacher_template_defaults`; atualiza selo somente após sucesso | `teacher-workspace.tsx:403` |
| Definir modelo pendente como padrão | Botão desabilitado até processamento pronto | `teacher-workspace.tsx:396` |
| Adicionar modelos | Abre seleção de arquivos e nomes; valida extensão, assinatura inicial e 20 MB | `teacher-workspace.tsx:703`, `teacher-workspace.tsx:730` |
| Enviar modelos | Cria trabalho por arquivo; envia arquivo, registra metadados e chama `/api/template/process` | `teacher-workspace.tsx:711`, `teacher-workspace.tsx:751` |
| Falha de cadastro depois do upload | Tenta remover arquivo enviado para evitar órfão | `teacher-workspace.tsx:781` |
| Falha de leitura após salvar | Mantém arquivo e mostra instrução para tentar nova leitura | `teacher-workspace.tsx:691` |
| Ler arquivo novamente / Validar PDF novamente | Enfileira nova leitura do mesmo identificador; não exige novo envio | `teacher-workspace.tsx:1498` |
| Revisão e opções / Revisar texto extraído | Expande controles; texto Word pode ser editado e salvo | `teacher-workspace.tsx:1492`, `teacher-workspace.tsx:1514` |
| Ajustar cabeçalho do PDF | Abre controles específicos de recorte; salva pelo componente `PdfHeaderSettings` | `teacher-workspace.tsx:1509` |
| Abrir original | Obtém URL privada temporária e chama `window.open` em nova aba | `teacher-workspace.tsx:1548` |
| Fechar envio / navegar em outra seção | Fila permanece ativa; aviso mostra tarefas; desmontar área aborta leituras em curso | `use-template-queue.ts:23`, `teacher-workspace.tsx:1702` |

## Matriz — compartilhamentos

| Ação | Resultado inspecionado e falhas | Referência |
| --- | --- | --- |
| Compartilhar cópia na turma/aluno | Abre formulário com recurso exato; não dá acesso ao original | `teacher-workspace.tsx:866` |
| Disponibilizar cópia | Normaliza e-mail; mantém identificador da tentativa para idempotência; chama `sala_send_copy` | `copy-sharing.tsx:17`, `teacher-workspace.tsx:870` |
| Enviar na demonstração | Campo e envio desabilitados; pede autenticação | `copy-sharing.tsx:26` |
| Cancelar formulário | Fecha sem disponibilizar cópia | `copy-sharing.tsx:29` |
| Recebidos / Enviados | Filtra convites conforme proprietário; mostra estados pendente/recebido/cancelado | `copy-sharing.tsx:39` |
| Atualizar convites | Reconsulta registros visíveis à conta | `teacher-workspace.tsx:1448` |
| Receber cópia de turma | Chama `sala_accept_copy`; recarrega dados e abre turma criada | `teacher-workspace.tsx:881` |
| Receber cópia de aluno | Exige turma ativa de destino; backend cria novo perfil/código preservando status | `copy-sharing.tsx:61` |
| Cancelar convite enviado / Recusar recebido | Chama `sala_cancel_copy` e atualiza listagem | `teacher-workspace.tsx:889` |
| Convite já recebido/cancelado | Não apresenta ações de aceite/cancelamento | `copy-sharing.tsx:56` |

O convite aparece dentro do site; o texto do formulário informa explicitamente que não é enviado e-mail. Provas e arquivos de modelos não são copiados.

## Achados e cenários a confirmar

### A-EX-01 — Falha transitória pode deixar a lista desatualizada após geração

**Prioridade: média. Evidência por inspeção, pendente de reprodução funcional.**

Em `use-exam-batch.ts:32`, `last.current` recebe o novo lote antes de `await onProgressRef.current()` em `:41`. Se a atualização da lista de provas falhar, o `catch` apresenta “Tentando novamente…”. Na consulta seguinte, o lote tem o mesmo identificador e contador; a condição de atualização não é satisfeita e `setSyncError('')` remove o aviso. A prova concluída pode não aparecer até a próxima alteração de contador ou até recarregar a página.

Cenário recomendado: lote muda para concluído; primeira consulta subsequente a `sala_exams` retorna erro; segunda consulta tem sucesso. Esperado: tentar novamente a atualização da lista mesmo sem mudança do contador do lote. Sugestão: separar marcador de lote observado de marcador de lista sincronizada ou conservar uma pendência de sincronização até `onProgress` terminar com sucesso.

### A-EX-02 — Abertura do modelo original depende da permissão de pop-up

**Prioridade: baixa. Risco de compatibilidade, não falha reproduzida.**

`teacher-workspace.tsx:1548` espera a URL privada e só depois chama `window.open`. Atrasos e políticas de pop-up podem impedir a nova aba. Não há retorno visual quando `window.open` não abre. Validar em navegadores com bloqueio estrito e resposta de URL assinada lenta. Uma alternativa é criar a aba durante o clique e depois direcioná-la, fechando-a em caso de erro, ou oferecer link explícito quando a URL estiver pronta.

### A-EX-03 — Aceite pode navegar antes de conseguir recarregar a cópia

**Prioridade: baixa/média. Evidência por inspeção, pendente de reprodução funcional.**

`acceptCopy` espera `load()` e então navega para o identificador retornado. Porém `load()` em `teacher-workspace.tsx:258` apenas apresenta `dbError` e retorna se algum recurso falha; não lança exceção. Assim a cópia pode ter sido criada corretamente no backend, mas a interface pode ir para um contexto que ainda não existe no conjunto carregado e mostrar mensagem de recebimento. Testar falha de rede na recarga depois do aceite; preservar confirmação do backend e oferecer recarga explícita sem duplicar a cópia.

## Cobertura existente identificada no repositório

- `tests/browser/workspace-navigation.mjs`: navegação geral, pastas, preparação/cancelamento, revisão, aprovação autenticada simulada, download e histórico.
- `tests/browser/collections-visual.mjs`: filtros de modelos, padrão com permissão negada, pendência, texto extraído, busca/inclusão individual, totais e responsividade.
- `tests/Feature/WorkspaceTest.php` e `TeacherIsolationTest.php`: cópia independente, aceite idempotente, destinatário autorizado e isolamento entre contas.
- `tests/Feature/GeneratedExamContentTest.php`, `AiTest.php`, `GeminiRetryTest.php`, `ImportedStudentGenerationTest.php`: contratos de geração e validação no servidor com fornecedores controlados.
- `tests/Feature/DocumentsTest.php`, `PreparedDownloadsTest.php`, `ExportTimingTest.php`: aprovação e exportação.
- `tests/export*.test.*`, testes de conteúdo/modelos: documentos e validação de conteúdo.

Não foram usados provedores de IA reais, envio real de e-mail ou contas de professores nesta inspeção. A qualidade pedagógica e o tempo real dos fornecedores não podem ser deduzidos somente desses handlers.
