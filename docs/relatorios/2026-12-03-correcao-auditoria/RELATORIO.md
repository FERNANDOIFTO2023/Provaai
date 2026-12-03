# Correção das falhas confirmadas na auditoria de rotas

Data: 03/12/2026. Base local: `dd8aff1`.

## 1. Resultado e escopo

Corrigi localmente os quatro problemas reproduzidos na auditoria anterior: A-01, A-EX-01, TA-01 e TA-02. Acrescentei seis cenários de regressão em navegador e executei as verificações do frontend, do Laravel, da navegação e das respostas HTTP locais.

Não fiz staging, commit, push ou publicação. Não alterei banco, migrações, dependências, credenciais, definições de rotas, controladores ou serviços PHP. As alterações e evidências estão disponíveis para revisão antes de qualquer commit.

Os testes passaram nos cenários descritos abaixo. Isso não equivale a uma garantia absoluta sobre todas as combinações possíveis de uso ou sobre a disponibilidade de serviços externos em produção.

## 2. A-01 — Saída da conta após falha no servidor

### Causa

O método `signOut()` limpava a sessão do cliente e emitia `SIGNED_OUT` mesmo quando `POST /api/auth/logout` retornava erro. Esse evento desmontava a área autenticada antes que a mensagem de falha pudesse ser mostrada. O professor via a tela de login, embora o encerramento remoto não tivesse sido confirmado.

### Correção

Em `lib/api-client.ts`, condicionei a limpeza da sessão e o evento de saída ao sucesso da requisição. Se houver erro, o método devolve o resultado sem anunciar uma saída bem-sucedida. O tratamento já existente no workspace mantém a área autenticada e exibe a mensagem, permitindo uma nova tentativa.

Preservei o bloqueio por inatividade: esse fluxo retira o usuário da interface e marca a sessão local como encerrada antes de solicitar o logout remoto. Ele não depende de uma resposta bem-sucedida para esconder a área autenticada.

### Testes

- Simulei HTTP 503 ao clicar em **Sair da conta**: a área autenticada permaneceu visível, a falha apareceu e a tela de login não foi exibida indevidamente.
- Na segunda tentativa, simulei sucesso: o site retornou ao login e o servidor simulado confirmou o encerramento.
- Forcei 31 minutos de inatividade e falha 503 no logout: a interface permaneceu bloqueada, com o aviso de encerramento por inatividade.

Evidência: [erro de saída visível](evidencias/logout-erro-visivel.png).

## 3. A-EX-01 — Provas concluídas ausentes após falha de sincronização

### Causa

O acompanhamento do lote registrava seu último estado antes de terminar a atualização da lista de provas. Se a consulta a `sala_exams` falhasse, a próxima consulta do lote encontrava o mesmo identificador e contador e não repetia a carga. A interface podia anunciar conclusão com dados antigos. Além disso, o aviso de sincronização só aparecia enquanto a geração estava em andamento.

### Correção

Em `components/use-exam-batch.ts`:

1. Passei a confirmar o último lote sincronizado somente depois da atualização bem-sucedida das provas.
2. Acrescentei `pendingSync` para conservar a necessidade de sincronização após uma falha. Isso também cobre falha na primeira observação do lote, seguida de conclusão antes da próxima consulta.
3. Passei a anunciar a conclusão depois de carregar a lista atualizada.
4. Mantive a consulta periódica existente: aproximadamente 1,5 segundo durante a geração e 12 segundos quando ela termina, além da consulta ao retornar o foco à janela. Esses intervalos são os agendados; abas em segundo plano podem sofrer limitação do navegador.

Em `components/teacher-workspace.tsx`, removi a condição que escondia `syncError` quando o lote já estava concluído. O aviso fica visível enquanto a atualização está pendente e desaparece após a recuperação.

A recuperação repete a leitura das provas; ela não pede uma nova geração. As regras existentes de execução do lote e a reserva de trabalho no servidor permanecem intactas.

### Testes

- Simulei a transição de lote em andamento para concluído e HTTP 503 na leitura das provas.
- Confirmei que o aviso de sincronização aparecia e que a conclusão ainda não era anunciada.
- Aguardei a consulta periódica, sem clicar ou recarregar a página: a leitura foi repetida e o aviso desapareceu.
- Abri a biblioteca de provas e confirmei o título atualizado retornado pela consulta recuperada.
- Fiz nova consulta com o lote inalterado: não houve recarga desnecessária da lista nem chamada a `/api/exam-batch`.
- Simulei falha na primeira sincronização e conclusão do lote antes da próxima consulta: a lista também foi recuperada.

Evidência: [aviso de sincronização pendente](evidencias/sincronizacao-pendente.png).

## 4. TA-01 — Ações incompatíveis em turmas inativas

### Causa

Alguns botões verificavam apenas se o aluno estava retirado ou se havia uma operação em andamento. Não verificavam o arquivamento da turma. A interface oferecia ações que o backend já recusava, causando erro somente depois do clique ou salvamento.

### Correção

- **Dentro da turma:** desativei edição de aluno e inclusão em Provas individuais quando a turma está inativa. Acrescentei orientação para reativar a turma.
- **Diretório Alunos:** desativei Editar perfil e Inativar aluno para vínculos em turmas inativas, com explicação visível.
- **Busca de Provas individuais:** o aluno continua identificável, mas o botão Adicionar fica desativado e informa a necessidade de reativar a turma.
- **Operações do workspace:** acrescentei verificações de turma inativa antes de salvar edição, adicionar ao acompanhamento individual ou retirar/restaurar um aluno. Assim, o comportamento local também respeita a regra, além da proteção do backend.

Mantive leitura do histórico e compartilhamento. A opção de reativar um aluno retirado pelo fluxo que permite escolher uma turma ativa continua disponível; ela é diferente de editar diretamente o vínculo em uma turma inativa.

### Testes

- Verifiquei os botões desativados nas três telas: detalhes da turma, diretório Alunos e busca de Provas individuais.
- Confirmei a explicação e a disponibilidade do botão de compartilhar no diretório.
- Confirmei que nenhuma requisição de atualização ou inclusão foi enviada nesses cenários bloqueados.
- Em turma ativa, salvei um perfil e adicionei o aluno a Provas individuais; as duas operações continuaram funcionando.
- A suíte Laravel manteve aprovadas as verificações de ciclo de turmas, autorização, importação e isolamento entre professores.

Evidência: [ações da turma inativa](evidencias/turma-inativa-acoes.png).

## 5. TA-02 — Busca sem resultado dentro da turma

### Causa

O estado vazio era decidido pelo total de alunos ativos antes da busca. Quando uma turma tinha alunos, mas nenhum correspondia ao texto digitado, a tabela ficava sem linhas e sem explicação.

### Correção

Em `components/teacher-workspace.tsx`, centralizei a lista exibida em `visibleStudents`, aplicando turma, situação e busca antes da renderização. A mesma lista determina as linhas e o estado vazio.

Agora há três situações distintas:

- Turma sem alunos ativos, sem busca: orientação para cadastrar o primeiro aluno.
- Busca sem correspondência: **Nenhum aluno encontrado**, com orientação para alterar ou limpar a busca.
- Filtro de retirados sem registros: **Nenhum aluno retirado**, com orientação para retornar aos ativos.

A mensagem de ausência de resultados usa `role="status"`. Preservei a regra existente de busca por início do nome.

### Testes

Digitei um nome inexistente e conferi a mensagem; pesquisei Ana e conferi uma linha; limpei a busca e recuperei a lista; alternei para retirados e de volta aos ativos. O fluxo de edição e inclusão individual funcionou depois dessas ações.

Evidência: [busca sem correspondência](evidencias/busca-sem-resultados.png).

## 6. Validação do frontend

| Comando | Resultado | Registro |
|---|---|---|
| `npm run typecheck` | Aprovado, sem erros de TypeScript | [Log](logs/typecheck.log) |
| `npm test` | 71 testes aprovados; nenhum ignorado ou reprovado | [Log](logs/frontend.log) |
| `npm run build` | Aprovado; bundle e páginas estáticas 403/404 gerados | [Log](logs/build.log) |
| `node --experimental-strip-types tests/browser/audit-regressions.mjs` | 6 cenários aprovados; nenhuma exceção JavaScript no navegador | [Log](logs/regressoes.log), [resultados](evidencias/resultados.json) |

O teste novo usa o build real, Chrome e API simulada com dados controlados. Ele reproduz falhas sem acessar contas reais ou provedores externos. Deve ser executado depois do build. `PLAYWRIGHT_MODULE` e `CHROME_PATH` permitem indicar a instalação local do Playwright e do Chrome; `AUDIT_REGRESSION_DIR` define a pasta das evidências.

## 7. Validação do backend e serviços

Executei `php artisan test --no-ansi` com PHP 8.3 e limite de memória de 512 MB: **118 testes aprovados, 1.093 verificações**, em 76,19 segundos. [Log completo](logs/laravel.log).

Usei ambiente de teste, SQLite em memória, sessão/cache em memória, fila síncrona e e-mail de teste. As chaves dos provedores foram desabilitadas no processo. Não alterei o arquivo `.env` nem a base real.

A suíte exercitou, entre outros:

- Autenticação, propriedade dos registros e isolamento entre professores.
- Cadastro de turmas/alunos, códigos automáticos, arquivamento e reativação.
- Importação por Excel e de aluno já cadastrado; geração para o novo vínculo.
- Compartilhamento com cópias independentes e regras de destinatário.
- Referências anexadas, preservação de restrições e leitura de documentos.
- Geração, revisão, recuperação de falhas, conteúdo inválido e prevenção de trabalho duplicado, com fornecedores simulados.
- Aprovação, exportação PDF/DOCX, conversão e controle de progresso.
- Métricas do painel do professor e registro de uso.

Não alterei o verificador matemático. Os testes do frontend e do backend que o integram passaram nesta execução; a suíte Python isolada não foi repetida nesta rodada.

## 8. Validação de navegação

Executei `node tests/browser/workspace-navigation.mjs` com `BROWSER_SKIP_BUILD=1`, reutilizando o build validado: **31 cenários aprovados, zero falhas**. [Log](logs/navegacao.log).

Os cenários cobrem navegação entre seções, histórico Voltar/Avançar, salvar/cancelar/fechar formulários, edição de turma e aluno, níveis, pastas diárias, preparação de rascunhos, revisão, aprovação, downloads, reativação, compartilhamento e modelos. Há verificações em larguras de 1440, 375 e 320 pixels, conforme o cenário.

Mantive os controles de histórico e navegação existentes. Não introduzi novas URLs para as seções internas do workspace.

## 9. Validação de rotas HTTP

Salvei o inventário com `APP_ENV=testing php artisan route:list --json`: **25 entradas**. [Inventário](rotas.json). Os arquivos de rotas não têm alterações nesta correção.

Subi um servidor Laravel somente em `127.0.0.1:8892`, em ambiente isolado de teste, e validei **14 respostas HTTP**. [Log](logs/rotas-http.log).

| Requisição | Resultado esperado e recebido |
|---|---|
| GET `/`, `/up`, `/api/auth/session`, `/api/config` | 200 |
| GET `/api/teacher/dashboard`, `/api/files/templates`, materiais e progresso com UUID válido, sem autenticação | 401 |
| GET `/api/inexistente` | 404 |
| GET `/api/generate` | 405, pois a rota exige POST |
| GET `/.env`, `/.git/config` | 403 |
| GET `/alunos` | 404; Alunos é seção interna da aplicação em `/` |
| POST `/api/data/sala_classes`, sem token CSRF | 419 |

Executei também `node tests/browser/http-errors.mjs` nesse servidor: **18 cenários aprovados**. Cobrem páginas 403/404, retorno ao início, telas pequenas, movimento reduzido e páginas estáticas sem JavaScript. [Log](logs/http-errors.log).

As rotas autenticadas e operações de escrita também são exercitadas pelos testes Laravel; as sondagens HTTP acima não substituem esses testes.

## 10. Arquivos desta correção

| Arquivo | Alteração |
|---|---|
| `lib/api-client.ts` | Confirma saída apenas após sucesso remoto |
| `components/use-exam-batch.ts` | Mantém sincronização pendente e repete leitura após falha |
| `components/teacher-workspace.tsx` | Aviso persistente de sincronização, proteção de ações e estados vazios da busca |
| `components/students-workspace.tsx` | Ações coerentes com turma inativa no diretório |
| `components/recovery-workspace.tsx` | Bloqueio explicado na inclusão individual de aluno de turma inativa |
| `tests/browser/audit-regressions.mjs` | Seis cenários de regressão com falhas controladas |
| `docs/relatorios/2026-12-03-correcao-auditoria/` | Relatório, inventário, logs e capturas |

As alterações já existentes em `tests/browser/collections-visual.mjs` e `tests/browser/workspace-navigation.mjs`, os arquivos da auditoria anterior e os artefatos de conversão para PDF foram preservados. Não fazem parte das novas correções de comportamento descritas aqui.

## 11. Avisos e limites

- Permanecem avisos anteriores sobre bundle maior que 500 kB, SVG público resolvido em tempo de execução e fontes/indexação de PDF nos testes. Não impediram as verificações.
- Durante a elaboração dos testes de regressão, ajustei dois seletores do próprio teste: o texto exato de encerramento por inatividade e o nome do menu de provas, que inclui um contador. As execuções intermediárias falharam nesses seletores; a execução final dos seis cenários passou integralmente.
- Não testei envio real de e-mail, provedores Gemini/Groq ao vivo, AWS, Vercel ou o navegador de uma conta de produção. Não publiquei a correção.
- Os riscos classificados como **não confirmados dinamicamente** na seção 6 da auditoria anterior não estão declarados como corrigidos: esta entrega trata os quatro defeitos reproduzidos. As limitações de cobertura da seção 8 daquele relatório continuam registradas.
- Executei `git diff --check` na conferência final. O projeto permanece local para revisão e decisão de commit pelo responsável.

## 12. Revisão manual sugerida

Abra a versão local e confira uma turma ativa e outra inativa, os avisos dos botões bloqueados e a busca por um nome inexistente. Para os cenários de falha 503 e recuperação da lista, use o teste de regressão: ele injeta as falhas de forma controlada, sem precisar interromper serviços reais.

O resultado histórico da auditoria e seu PDF permanecem como registro dos problemas encontrados. Este relatório documenta as correções e as evidências posteriores.
