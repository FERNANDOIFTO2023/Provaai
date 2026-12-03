# Rotas, acesso, sessão e painel do professor

Data: 02/12/2026. Base inspecionada: `dd8aff1`.

Este documento é a parte **estática** da auditoria: descreve o que o código executa e identifica pontos para reprodução. Não executei testes neste subtrabalho, não acessei produção e não enviei códigos por e-mail nem pedidos a provedores de IA. Os resultados de execução ficam no relatório consolidado.

## Como a navegação funciona

O aplicativo tem uma página HTTP principal (`/`). Dentro dela, React troca a seção usando o estado `view`; os nomes `classes`, `students`, `exams`, `recovery`, `templates`, `sharing`, `dashboard` e `about` não são rotas HTTP independentes.

`navigate(next)` muda a seção e limpa turma selecionada, busca, aluno da prova individual, visualização de arquivados, menu móvel e diálogo. O histórico guarda páginas estáveis em `history.state.provaai`, separado por conta. Guarda `current` apenas em Turmas e Provas coletivas. Formulários não entram no histórico. Voltar/Avançar restaura página/turma e fecha formulários; não recupera os textos não salvos.

Referências: `components/teacher-workspace.tsx:208`, `components/teacher-workspace.tsx:320`, `components/use-workspace-history.ts:13`.

| Ação | Destino / resultado previsto pelo código |
| --- | --- |
| Marca Provaai no login | Link real para `/`; recarrega a entrada. |
| Explorar demonstração | Abre Minhas turmas com dados fictícios em memória; não cria conta. |
| Marca Provaai no menu interno | Seleciona Minhas turmas, sem trocar a URL. |
| Meu espaço / Área do professor | Abre o painel de atividade; não passa a ser página hierarquicamente superior às demais. |
| Minhas turmas | Abre a lista de turmas e limpa o contexto de turma anterior. |
| Alunos | Abre o diretório e seus filtros. |
| Provas coletivas | Abre a biblioteca, sem filtro de turma herdado da outra seção. |
| Provas individuais | Abre a lista de acompanhamento individual. |
| Modelos de prova | Abre a biblioteca de modelos. |
| Compartilhamentos | Abre convites; para conta autenticada, recarrega os convites permitidos. |
| Sobre | Abre a explicação funcional e técnica. |
| Menu em celular | Abre a lateral; foco fica contido nela; Escape, botão Fechar e fundo fecham. |
| Voltar / Avançar | Percorre as páginas salvas no histórico, sem reabrir edição ou progresso concluído. |
| Digitar `/alunos`, `/turmas` ou outra URL não cadastrada | Recebe 404; esses nomes não são rotas públicas deste aplicativo. |

**Limitação de produto:** não há links diretos estáveis por seção/turma para compartilhar ou favoritar. Um favorito para `/` não carrega, por si só, o contexto de outra aba/dispositivo. Isso é consequência da arquitetura atual, não evidência de botão quebrado.

## Inventário de rotas HTTP declaradas pelo projeto

Origem: `routes/web.php:19`. As rotas deste arquivo participam do grupo web do Laravel (sessão e CSRF para métodos mutáveis). “Sessão” na tabela é a exigência adicional do middleware `auth`. Respostas de API recebem JSON; uma conta sem autenticação não recebe os dados protegidos. Limites abaixo são os explicitamente anexados às rotas; ações específicas também validam propriedade e estado.

| Método | Caminho | Acesso e limite | Controlador / efeito |
| --- | --- | --- | --- |
| GET/HEAD | `/` | Público | View `app`; monta login, demonstração ou área autenticada conforme sessão. |
| Qualquer | `/{path}` quando contém segmento começando por ponto | Público, mas bloqueado | Retorna 403 para caminhos ocultos, como `/.env` e `/.git/config`. |
| GET/HEAD | `/preview/errors/{status}` | Somente `APP_ENV=local`; status 403 ou 404 | Prévia com status HTTP correspondente. Não é registrada fora do ambiente local. |
| GET/HEAD | `/api/config` | Público | Retorna apenas `aiConfigured` e identificação do backend; não envia chave de API. |
| GET/HEAD | `/api/auth/session` | Público | Retorna sessão da própria requisição ou `null`, com `Cache-Control: no-store`. |
| POST | `/api/auth/code` | Público; 30/min por limite de rota | Solicita/reutiliza ou verifica código; há limite adicional de 6 envios/hora por e-mail. |
| POST | `/api/auth/logout` | Sessão web/CSRF, sem middleware `auth` obrigatório | Invalida a sessão atual e renova CSRF; pode ser chamado mesmo sem conta ativa. |
| GET/HEAD | `/api/teacher/dashboard` | Sessão; 60/min | Agrega provas e consumo apenas do professor autenticado. |
| GET/HEAD | `/api/classes/{classId}/materials` | Sessão; UUID | Lista materiais da turma pertencente à conta. |
| POST | `/api/classes/{classId}/materials` | Sessão; UUID; 15/min | Anexa e processa material da turma. |
| PATCH | `/api/classes/{classId}/materials` | Sessão; UUID | Atualiza a permissão de pesquisa/conteúdo externo. |
| GET/HEAD | `/api/classes/{classId}/materials/{materialId}` | Sessão; UUIDs | Baixa um material permitido daquela turma. |
| DELETE | `/api/classes/{classId}/materials/{materialId}` | Sessão; UUIDs | Remove material permitido. |
| POST | `/api/students/import` | Sessão; 20/min | Valida/importa planilha para turma própria. |
| POST | `/api/students/import-existing` | Sessão; 20/min | Copia o vínculo de aluno próprio para outra turma própria, segundo as validações. |
| POST | `/api/data/{resource}` | Sessão; recursos/colunas/operações permitidos | `RecordsController`; não é acesso arbitrário ao banco. |
| POST | `/api/actions/{action}` | Sessão; ações permitidas | `ActionsController`; status/exclusão de turma, reativação, cópias e início de lote. |
| POST | `/api/files/{bucket}` | Sessão; buckets permitidos | Upload privado de modelo ou banner, com validação de conteúdo. |
| GET/HEAD | `/api/files/{bucket}` | Sessão; caminho validado | Download privado, sem criar URL pública permanente. |
| DELETE | `/api/files/{bucket}` | Sessão; caminhos validados | Remove arquivos próprios permitidos; arquivo vinculado a modelo é recusado. |
| POST | `/api/template/process` | Sessão; 60/min | Processa ou atualiza o texto extraído do modelo próprio. |
| POST | `/api/export/exam` | Sessão | Valida propriedade e aprovação antes de exportar. |
| GET/HEAD | `/api/export/progress/{id}` | Sessão; UUID | Consulta progresso do download autorizado. |
| POST | `/api/generate` | Sessão; 20/min | Gera prova própria; recurso alheio/inexistente mantém 404 e erro operacional de IA retorna 502. |
| POST | `/api/exam-batch` | Sessão | Acorda o processamento de lotes da conta e retorna 202. |

O framework também declara o endpoint de saúde `/up` em `bootstrap/app.php:21`. O inventário efetivo de `route:list` é produzido na execução principal da auditoria.

### Proteções observadas

- `RecordsController` parte de `ownedBy($uid)` e ignora uma alegação de proprietário enviada pelo cliente; o proprietário vem da sessão. Os relacionamentos turma/aluno/modelo também são revalidados antes de gravações.
- Convites são visíveis ao remetente ou ao destinatário por e-mail; receber uma cópia não abre acesso irrestrito ao registro original.
- `OwnedPolicy` compara o usuário autenticado com `record.user_id` para leitura, atualização e exclusão.
- Nomes de recursos não permitidos retornam 404; operações não permitidas têm recusa explícita. Tipos de arquivo e caminhos são validados no servidor.
- O download de prova não aprovada retorna 409. Alterações relevantes no conteúdo retiram a aprovação.
- O navegador usa cookie da mesma origem e CSRF. O `access_token` exposto ao relógio da interface é apenas marcador de atividade, não substitui o cookie de autenticação.

Referências: `app/Http/Controllers/RecordsController.php:28`, `app/Policies/OwnedPolicy.php:20`, `app/Http/Controllers/DocumentsController.php:58`, `lib/api-client.ts:20`, `app/Http/Controllers/AuthController.php:124`.

## Login, sessão e saída

| Ação / condição | Efeito observado no código | Falha / caso alternativo |
| --- | --- | --- |
| Enviar e-mail vazio ou malformado | Validação HTML impede o envio, foca o campo e mostra instrução. | Não avança para código. |
| Receber código por e-mail | POST `action=request`; e-mail é normalizado; após sucesso abre a etapa do código e foca o campo. | Falha de envio apresenta erro; limite retorna 429. Interface bloqueia duplicação enquanto pedido está pendente. |
| Solicitar novamente antes da validade terminar | Servidor reutiliza o código e mantém a data de expiração; não envia uma nova mensagem. | A interface informa que deve ser usado o código anterior. |
| Reenviar código | Fica bloqueado durante a contagem; após liberar faz nova solicitação. | Prazo do servidor é a fonte da validade. |
| Alterar e-mail | Retorna à etapa inicial, limpa código, aviso e contagem. | Não cancela um código já entregue pelo servidor. |
| Verificar código válido | Servidor autentica, regenera sessão e marcador; cliente registra atividade e consulta a sessão confirmada. | Se confirmação da sessão falhar, mostra erro em vez de aceitar apenas o marcador local. |
| Código incorreto | Servidor incrementa tentativas; interface indica rejeição e permite corrigir. | Na quinta tentativa incorreta o servidor rotaciona o código e envia outro. |
| Código vencido | Resposta 422, com opção de nova solicitação. | Não abre a área do professor. |
| Entrar sem conta anterior | `firstOrCreate` cria a conta somente depois do código verificado. | O envio de e-mail por si só não cria usuário autenticado. |
| Acesso autenticado normal | TeacherApp monta TeacherWorkspace com a identidade atual. | Uma falha de sessão inicial pode levar ao login; não há uma mensagem de “consulta de sessão indisponível” nessa transição. |
| Após 28 minutos sem atividade | Aviso de dois minutos restantes. | Atividade comum no aviso não renova automaticamente; requer “Continuar”. |
| Continuar sessão | Atualiza relógio local do marcador existente. | Não recupera sessão cujo prazo já expirou. |
| 30 minutos sem atividade | Limpa a conta da interface, marca encerramento entre abas e solicita logout. | Trabalho em andamento pode adiar a saída até concluir. A autorização real continua no servidor. |
| Sair da demonstração | `leaveDemo()` retorna ao login. | Não chama logout de uma conta real. |
| Sair durante download | Abre o acompanhamento do download e impede a saída imediata. | Ação já ocupada também impede repetição. |
| Sair normalmente | POST `/api/auth/logout`; na resposta, o cliente emite evento de saída. | Ver achado A-01: o evento também é emitido diante de falha. |

Referências: `components/email-login.tsx:82`, `lib/pending-email-code.ts:16`, `components/use-idle-session.ts:31`, `lib/idle-session.ts:7`, `components/teacher-workspace.tsx:787`.

## Painel do professor: ação e resultado

| Controle | Resultado no código | Guarda / tratamento |
| --- | --- | --- |
| Atualizar dados | Incrementa a revisão e refaz `/api/teacher/dashboard?month=...&period=...`. | Desabilitado enquanto carrega; erro oferece Tentar novamente. |
| Período | Seleciona mês, 3 meses ou 12 meses terminando no mês escolhido. | Atualiza métricas e barras; não muda a página. |
| Mês e ano | Ajusta a referência e seleciona o primeiro dia do mês, ou hoje no mês atual. | Faixa de janeiro/2000 ao mês atual. Trocar para o ano atual ajusta um mês futuro automaticamente. |
| Setas de referência e calendário | Mesma função `changeMonth`; mantém os controles sincronizados. | Próximo mês bloqueado no atual; anterior bloqueado em janeiro/2000. |
| Mês atual | Retorna à referência de hoje. | Desabilitado quando já está no mês atual. |
| Dia do calendário | Seleciona o dia e mostra totais, coletivas e individuais. | Datas futuras desabilitadas; dias sem provas mostram zero. |
| Ver valores do gráfico | Expande tabela de valores do período. | Alternativa textual aos gráficos visuais. |
| Como esse consumo é contado | Expande explicação, campos medidos, falhas e provedores. | Valor ausente aparece como “—”; não é apresentado como cobrança. |
| Revisar na lista de pendências | Clona a prova e abre o diálogo de revisão. | A lista usa provas reais carregadas da conta, independentemente do período das métricas. |
| Ir para minhas turmas | `onNavigate('classes')`, lista principal de turmas. | Limpa contexto transitório. |
| Ver provas coletivas | `onNavigate('exams')`, biblioteca coletiva. | Não é um link para uma turma específica do ranking. |
| Rolar até o gráfico circular | Anima os anéis quando 60% aparecem; uma vez por montagem. | Respeita movimento reduzido. Trocar período remonta a composição. |

O efeito de carregamento usa `AbortController`: mudar rapidamente mês/período aborta a requisição anterior e impede que sua resposta substitua a seleção atual. As consultas do backend são filtradas pelo professor. Datas são agrupadas no horário de Brasília. Rascunhos vazios ficam fora da contagem; uso de IA considera somente eventos efetivamente registrados.

Referências: `components/teacher-dashboard.tsx:48`, `components/teacher-dashboard.tsx:57`, `components/teacher-dashboard.tsx:75`, `app/Http/Controllers/TeacherDashboardController.php:14`.

## Sobre e páginas de erro

- Sobre tem quatro blocos informativos. Não oferece upload de foto nem um falso formulário de ajustes.
- “Restaurar dados fictícios” existe apenas na demonstração, repõe `data` e a preferência de modelo; ver A-02 sobre o alcance parcial da restauração.
- 403 e 404 usam um único link “Voltar ao início”, com `href="/"`. O status HTTP é preservado; erros JSON de API não são transformados em página visual.
- O Nginx tem versões estáticas internas para 403/404, úteis mesmo sem PHP. Acesso direto às páginas internas não é liberado. Rotas ocultas permanecem bloqueadas, não apenas disfarçadas visualmente.

Referências: `components/teacher-workspace.tsx:1564`, `components/http-error-page.tsx:45`, `bootstrap/app.php:30`, `deploy/nginx.conf:8`.

## Achados que merecem reprodução / decisão

### A-01 — Saída pode parecer concluída quando o servidor recusou o logout

**Prioridade: alta para correção de confiabilidade da sessão. Evidência: inspeção do fluxo; reprodução dinâmica solicitada ao executor principal.**

`lib/api-client.ts:79` chama `/api/auth/logout` e, independentemente de `result.error`, zera a sessão em memória e notifica `SIGNED_OUT`. O ouvinte de `useIdleSession` remove o usuário e marca o relógio como encerrado. Só depois `TeacherWorkspace.signout` verifica o erro, quando o workspace já pode ter sido desmontado. A pessoa vê o login, mas uma resposta 500 ou falha de rede não garante a invalidação do cookie no servidor.

Não foi constatada exposição a outra conta; o risco concreto é apresentar uma saída como concluída sem confirmação do servidor e perder o aviso de falha. Recomendo reproduzir logout com 503/offline e conferir a resposta posterior de `/api/auth/session`, corrigindo a distinção entre encerramento local de proteção e logout remoto confirmado.

### A-02 — Restaurar demonstração não restaura todos os estados relacionados

**Prioridade: baixa; somente demonstração. Evidência: inspeção.**

O botão em Sobre chama `setData(demoData())`, `setTeacherTemplate(null)` e mostra sucesso. Não limpa `recoveryMembers`. Assim, uma inclusão de aluno na lista individual pode sobreviver à restauração, mesmo quando os registros-base foram repostos. O texto “Restaurar dados fictícios” sugere uma restauração completa. Recomendo decidir se o botão restaura toda a sessão de demonstração ou apenas os registros e testar o fluxo de incluir aluno → Sobre → restaurar → provas individuais.

### A-03 — Sessão indisponível na abertura se parece com sessão ausente

**Prioridade: média de experiência; evidência: inspeção.**

`apiClient.auth.onAuthStateChange` entrega `r.data.session` à interface sem propagar `r.error` do primeiro `getSession(true)`. Uma falha HTTP/rede na abertura entrega `null` e mostra login; não existe ali uma mensagem específica nem botão de tentar a consulta de sessão novamente. O servidor continua protegido, mas o professor pode interpretar uma indisponibilidade temporária como perda de login. Deve ser reproduzido com `/api/auth/session` retornando 503.

## Cobertura existente lida, ainda sem execução neste documento

- `tests/Feature/WorkspaceTest.php`: código reutilizado, login/sessão/logout, recursos e propriedade.
- `tests/Feature/LoginCodeMailTest.php`: conteúdo real da mensagem gerada com transporte simulado, expiração, rotação e falha de entrega.
- `tests/Feature/TeacherIsolationTest.php`: acesso cruzado entre contas e relacionamentos.
- `tests/Feature/TeacherDashboardTest.php`: agregações, datas, uso de IA e privacidade.
- `tests/Feature/HttpErrorPagesTest.php`: status HTTP, caminhos ocultos, respostas genéricas e preservação de JSON.
- `tests/browser/teacher-dashboard.mjs`: calendário, filtros, teclado, erro/repetição, vazio, navegação e responsividade.
- `tests/browser/http-errors.mjs`: respostas locais, retorno ao login, tamanhos de tela, movimento reduzido e páginas estáticas sem JavaScript.
- `tests/idle-session.test.*` e `tests/teacher-dashboard.test.*`: consultar os nomes concretos no inventário principal; a auditoria leu as regras e sua cobertura, sem somar aprovações não executadas.

Não há validação de entrega real de e-mail, disponibilidade real dos provedores, configuração efetiva de produção, fila AWS ou autorização ponta a ponta de uma sessão real neste subtrabalho.
