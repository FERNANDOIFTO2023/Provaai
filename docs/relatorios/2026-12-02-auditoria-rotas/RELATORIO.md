# Auditoria de rotas, cliques e funcionalidades — Provaai

**Data:** 02/12/2026 · **Base:** `dd8aff1` (Error 403 e 404) · **Execução:** local, sem commit, push ou deploy.

## Resultado geral

Verifiquei os caminhos principais do site, a relação entre botões e destinos, o histórico do navegador, formulários, operações com alunos, provas, modelos, materiais e respostas HTTP. Os fluxos cobertos pelas suítes existentes passaram. A investigação adicional confirmou **quatro problemas de comportamento**, descritos abaixo. Portanto, os testes aprovados não significam que todos os comportamentos possíveis estejam corretos.

Não alterei a implementação do site durante esta auditoria. Preparei evidências e recomendações para revisão. Ajustei somente dois executores de teste para permitir reutilizar um build pronto durante a execução conjunta, sem substituir arquivos que outro navegador estava usando.

## 1. Como interpretar as evidências

| Modalidade | O que foi verificado | O que ela não comprova |
| --- | --- | --- |
| Navegador com build real e API simulada/demonstração | Cliques, foco, validações, destinos, estados visuais, erros controlados e Voltar/Avançar | Disponibilidade da AWS, autenticação de uma conta real ou tempo do provedor de IA |
| Laravel com SQLite em memória | Rotas, controladores, autorização, importação, cópias, geração com fornecedores simulados, documentos e persistência isolada | Configuração do PostgreSQL e da fila atualmente em produção |
| Requisições HTTP ao Laravel local | Status, métodos, conteúdo HTML/JSON, proteção de caminhos ocultos, sessão e CSRF sem credenciais | Mesmas respostas em firewall/CDN/Nginx de produção |
| Inspeção estática dos handlers | Ordem das chamadas, mudanças de estado e caminhos não cobertos dinamicamente | Reprodução prática de todos os riscos encontrados |

Usei dados fictícios. Não enviei e-mails nem pedidos reais aos provedores de IA. Nenhum cadastro de professor foi alterado. A análise seguiu o método da skill `ecc:click-path-audit`: acompanhar a ação até o estado final, em vez de conferir apenas se o botão possui um handler.

## 2. Resultados dos comandos e testes

| Comando / conjunto | Resultado desta execução | Evidência |
| --- | --- | --- |
| `npm run typecheck`, com `CI=true` | Aprovado | [Log](evidencias/typecheck.txt) |
| `npm test`, com `CI=true` | **71 testes aprovados** | [Log](evidencias/frontend.txt) |
| `npm run build`, com `CI=true` | Aprovado, incluindo os HTMLs 403/404 | [Log](evidencias/build.txt) |
| `php artisan test --no-ansi` | **118 testes, 1.093 verificações aprovadas** | [Log](evidencias/laravel.txt) |
| `python -m unittest discover -s tests/math_verifier` | **7 testes aprovados** | [Log](evidencias/matematica.txt) |
| `node tests/browser/workspace-navigation.mjs` | **31 cenários aprovados** | [Log](evidencias/navegacao.txt) |
| `node tests/browser/teacher-dashboard.mjs` | 1440, 768, 375 e 320 px aprovados, mais cenário de data controlada | [Log](evidencias/painel.txt) |
| `node tests/browser/collections-visual.mjs` | Modelos e provas individuais em 1440 e 375 px aprovados | [Log](evidencias/colecoes.txt) |
| `node tests/browser/student-import.mjs` | Importação em 1440 e 375 px aprovada | [Log](evidencias/importacao.txt) |
| `node tests/browser/class-materials.mjs` | Materiais em 1440, 768, 375 e 320 px aprovados | [Log](evidencias/materiais.txt) |
| `node tests/browser/studio-visual.mjs` | 11 telas por largura, em 1440, 768, 375 e 320 px, aprovadas | [Log](evidencias/visual.txt) |
| `node tests/browser/http-errors.mjs` | **18 cenários aprovados**, com Laravel local real e páginas estáticas | [Log](evidencias/http.txt) |
| `php artisan route:list --json` | 25 entradas no ambiente testing | [Inventário](evidencias/rotas.json) |
| Requisições HTTP adicionais | **13 respostas de acordo com o contrato esperado** | [Resultados](evidencias/http-rotas.json) |
| Diagnósticos de falha | **4 problemas reproduzidos**, não aprovações do produto | [Resultados](evidencias/diagnosticos.json) · [Script](evidencias/diagnosticos.mjs) |
| `git diff --check` | Sem erros de whitespace | Conferência final |

Não somei larguras de tela, verificações internas e casos de teste em um único número, pois medem coisas diferentes.

## 3. Para onde cada menu leva

O endereço principal é `/`. As seções são estados do React e não endereços HTTP separados. O histórico usa `history.state.provaai` para guardar seção e turma, associado à conta. Isso permite voltar entre telas sem mudar o endereço da barra.

| Clique | Destino | Resultado verificado |
| --- | --- | --- |
| Explorar demonstração | Minhas turmas | Abre dados fictícios sem cadastrar usuário |
| Marca Provaai dentro do aplicativo | Minhas turmas | Retorna à lista e limpa a turma selecionada |
| Meu espaço / Área do professor | Painel | Exibe métricas, calendário e consumo; permanece uma seção independente |
| Minhas turmas | Lista de turmas | Filtros Ativas/Inativas/Todas e busca |
| Alunos | Diretório de alunos | Busca, filtro por turma/situação e importação |
| Provas coletivas | Biblioteca por turma | Abrir turma mostra pastas diárias e provas |
| Provas individuais | Acompanhamento individual | Busca para inclusão e histórico dos alunos acompanhados |
| Modelos de prova | Biblioteca de modelos | Busca, filtro, padrão e processamento |
| Compartilhamentos | Convites recebidos/enviados | Ações de receber, recusar ou cancelar cópias |
| Sobre | Informações do projeto | Explicações de funcionalidades e restauração da demonstração |
| Menu no celular | Navegação lateral | Abertura, fechamento, Escape e foco testados |

**Limitação atual:** copiar a URL não cria um link direto para uma turma ou prova. Digitar `/alunos` diretamente retornou 404, como previsto pelas rotas atuais. Favoritar e compartilhar seções por URL seria uma melhoria de produto.

## 4. O que acontece nas principais ações

| Ação / situação | Resultado e regras | Evidência de execução |
| --- | --- | --- |
| Criar turma e salvar | Abre detalhes da turma criada; Voltar retorna à lista | Navegação + CRUD Laravel |
| Editar cartão de turma e salvar | Mantém turma correta; Voltar/Avançar não reabrem edição | Navegação desktop/celular |
| Cancelar, Fechar ou Escape | Fecha formulário transitório e restaura a tela de origem | Navegação |
| Voltar com formulário aberto | Fecha o formulário e restaura a página anterior; texto não salvo é descartado | Navegação |
| Recarregar com formulário aberto | Não restaura o formulário nem dados de edição transitórios | Navegação |
| Selecionar foto/recorte da turma | Prévia e cartão mantêm proporção; salvar confirma o recorte | Navegação e testes de geometria |
| Inativar/reativar/excluir turma | Backend aplica propriedade, prazo e confirmação; cancelar exclusão não apaga | Laravel + cancelamento no navegador |
| Cadastrar/editar aluno | Salva na turma correta, com código atribuído/protegido pelo servidor | Navegação + WorkspaceTest |
| Mudar nível | Atualiza texto, bolinha e faixa do cartão após salvar | Navegação em três larguras |
| Buscar aluno por nome | Busca desde a primeira letra, combina filtros e respeita acentos | Navegação + testes de busca |
| Retirar/reativar aluno | Preserva histórico; reativação considera turma e código | Navegação + Laravel |
| Baixar modelo Excel | Obtém modelo compatível; instruções da planilha não são importadas como alunos | Navegador + StudentImportTest |
| Anexar planilha inválida | Mostra erro; não confirma importação | Navegador + Laravel |
| Prévia/confirmar importação | Prévia sem gravação; confirmação valida novamente e grava atomicamente | Navegador + Laravel |
| Importar no cartão/detalhe | Turma de destino fixa; contador e lista se atualizam | Navegador |
| Importar aluno já cadastrado | Cria perfil/vínculo independente e novo código na turma destino | Navegador + ExistingStudentImportTest |
| Gerar para aluno importado | Usa matéria e contexto da turma destino, mantendo dados de origem | Navegador com pedido simulado + ImportedStudentGenerationTest |
| Anexar material | Processa, exibe resultado, prévia e opção de remover | Navegador + leitura de arquivos reais no backend |
| Alterar pesquisa externa | Persiste preferência; novas provas recebem snapshot dos materiais | Navegador + ClassMaterialsTest |
| Preparar provas sem IA na demonstração | Cria rascunhos; navega à biblioteca | Navegação |
| Preparar geração com IA | Contratos, fallback, repetição limitada, conteúdo inválido e falhas testados com fornecedores simulados | AiTest, GeminiRetryTest, ClassMaterialsTest |
| Abrir pasta de data | Expande somente provas agrupadas naquele dia; sem criar tela no histórico | Navegação |
| Selecionar aprovadas/filtrar | Download considera apenas aprovadas filtradas; mudança de filtro limpa seleção | Navegação |
| Revisar, editar e salvar prova | Trabalha com cópia; edição exige nova aprovação | Navegação + WorkspaceTest |
| Aprovar prova | Só libera download após confirmação de aprovação | Navegação autenticada simulada + testes de exportação |
| Baixar PDF/DOCX/gabarito | Documentos e autorização testados; arquivo docente separado do aluno | Navegação + DocumentsTest + testes de exportação |
| Fechar acompanhamento de download | Transferência continua; aviso permite acompanhar novamente | Navegação desktop/celular |
| Definir modelo padrão | Atualiza selo após sucesso; modelo pendente e permissão negada tratados | Coleções |
| Revisar texto extraído | Expande editor, salva e preserva estado de biblioteca | Coleções |
| Incluir aluno em Provas individuais | Mantém turma de origem e abre/acrescenta acompanhamento | Coleções + navegação |
| Compartilhar/aceitar cópia | Backend preserva propriedade, destinatário e idempotência; não compartilha o original | TeacherIsolationTest + WorkspaceTest; abertura/fechamento no navegador |
| Trocar mês/ano/período | Recalcula métricas; bloqueia meses futuros e sincroniza calendário | Painel + TeacherDashboardTest |
| Falha/403 no painel | Remove métricas antigas, informa erro e oferece nova tentativa | Painel |
| Painel sem dados | Mostra zero ou “—” conforme ausência de medição; não inventa consumo | Painel + Laravel |

As matrizes completas com referências de código, ações intermediárias e estados alternativos estão nos três anexos técnicos ao final.

## 5. Problemas confirmados

### A-01 — Sair da conta pode aparentar sucesso quando o servidor recusou o logout

**Prioridade alta.** Simulei 503 em `POST /api/auth/logout`. O site voltou ao login, sem mostrar o erro, embora uma consulta posterior de sessão ainda retornasse o usuário da sessão simulada.

**Reprodução:** entrar com sessão válida → clicar Sair da conta → falhar logout → consultar sessão. **Esperado:** distinguir falha do encerramento remoto e oferecer nova tentativa, sem anunciar implicitamente sucesso. **Causa:** `lib/api-client.ts:79` limpa a sessão local e emite `SIGNED_OUT` mesmo quando `request()` devolve erro; o workspace é desmontado antes de exibir sua mensagem.

**Impacto:** o usuário pode acreditar que encerrou a sessão no servidor quando isso não ocorreu. Não foi constatado acesso entre contas. **Recomendação:** emitir confirmação de saída somente após sucesso remoto ou expor um estado explícito de saída local com invalidação remota pendente. Revalidar também os fluxos de expiração de sessão.

Evidência: [captura após logout 503](evidencias/logout-503.png), diagnóstico A-01.

### A-EX-01 — Prova concluída pode não aparecer após falha na atualização da lista

**Prioridade média.** Fiz o lote passar de em andamento para concluído e simulei 503 na consulta seguinte a `sala_exams`. A tela anunciou conclusão. Outra consulta do lote aconteceu, mas não repetiu a atualização de provas: o contador de leituras permaneceu em **3 antes e depois do novo poll**.

**Esperado:** repetir a sincronização até receber a lista atualizada, com aviso enquanto ela estiver pendente. **Causa:** `components/use-exam-batch.ts:32` registra o lote observado antes de concluir `onProgress`; no próximo poll, identificador/contador não mudaram e a recarga é ignorada. Além disso, `teacher-workspace.tsx:1023` só exibe `syncError` enquanto a geração está ocupada, ocultando a falha de sincronização depois da conclusão.

**Impacto:** gera percepção de prova ausente mesmo após trabalho concluído. **Recomendação:** separar lote observado de lista sincronizada, manter tentativa pendente e exibir falhas de sincronização também depois da geração. Evidência: diagnóstico A-EX-01 em [JSON](evidencias/diagnosticos.json).

### TA-01 — Turma inativa ainda oferece edição e prova individual de aluno

**Prioridade média.** Com turma arquivada, confirmei que Editar aluno e Prova individual continuam habilitados. Abrir edição e salvar chega ao servidor; a resposta simulada 409 “Reative a turma primeiro” é mostrada somente depois da tentativa.

**Esperado:** desabilitar ações incompatíveis ou explicar previamente a necessidade de reativação. **Causa:** os controles de aluno verificam aluno retirado/ocupação, mas não todos verificam `active.archived_at`. O backend recusa essas alterações; isso é inconsistência de interface, não falha de autorização.

Referências: `teacher-workspace.tsx:1413`, `:1424`, `students-workspace.tsx:53`; recusa inspecionada em `RecordsController.php:87` e `:207`. **Limite da reprodução:** clique/salvamento testados contra API simulada; regras de recusa conferidas no código e suíte backend. Evidência: [captura](evidencias/turma-inativa-edicao.png).

### TA-02 — Busca sem correspondência dentro da turma deixa tabela vazia sem explicação

**Prioridade baixa.** Digitei um nome inexistente em uma turma com alunos: nenhuma linha permaneceu e não apareceu “Nenhum aluno encontrado”.

**Esperado:** estado vazio claro com opção de limpar busca. **Causa:** o estado vazio considera o total antes do filtro. **Recomendação:** usar a lista filtrada para decidir a mensagem; distinguir ausência de alunos, ausência de retirados e busca sem correspondência. Diagnóstico TA-02.

## 6. Riscos por inspeção, sem confirmação dinâmica nesta rodada

Estes itens não entram na contagem dos quatro problemas reproduzidos.

| ID | Risco / condição | Próxima verificação recomendada |
| --- | --- | --- |
| TA-03 | Listas carregadas com limite de 1.000 registros podem esconder cadastros de contas maiores | Criar fixture com mais de 1.000 registros e validar paginação, total e busca |
| TA-04 | Fechar importação durante confirmação não aborta gravação já enviada | Simular resposta lenta, fechar/reabrir e verificar aviso, atualização e duplicidade |
| A-02 | Restaurar dados fictícios não limpa `recoveryMembers` | Adicionar aluno ao acompanhamento, restaurar demonstração e conferir se participação permanece |
| A-03 | Falha inicial de consulta da sessão pode parecer usuário deslogado | Responder 503 na sessão inicial e verificar mensagem de indisponibilidade/recuperação |
| A-EX-02 | Abrir original após aguardar URL pode ser bloqueado como pop-up | URL privada lenta com bloqueio estrito no navegador |
| A-EX-03 | Aceitar cópia pode anunciar sucesso/navegar sem os dados, se a recarga falhar | Aceitar com sucesso no backend e falhar uma consulta de `load()` |

## 7. Rotas, permissões e casos negativos

Extraí 25 entradas de rota no ambiente `testing`. A prévia `/preview/errors/{status}` não está registrada nesse ambiente; aparece somente em `local`. O inventário completo contém método, ação e middleware, e o anexo de rotas explica cada endpoint.

Nas requisições reais ao servidor local confirmei:

- `/`, `/up`, `/api/auth/session` e `/api/config`: 200.
- Painel, download de arquivo e materiais sem autenticação: 401 JSON.
- API inexistente: 404 JSON; método GET em `/api/generate`, que exige POST: 405.
- `/.env` e `/.git/config`: 403 HTML sem acesso ao conteúdo desses arquivos.
- `/alunos`: 404, pois é seção interna e não rota HTTP.
- POST em dados sem token CSRF: 419 JSON. Com CSRF válido mas sem autenticação, a exigência de sessão continua se aplicando; não se deve confundir a recusa CSRF com falha na rota.

Os testes de isolamento entre professores passaram com IDs e filtros forjados, cópias, destinatários, arquivos e progresso de exportação. Isso comprova os cenários testados, não constitui garantia absoluta contra qualquer vulnerabilidade ou uma auditoria de infraestrutura de produção.

## 8. Cobertura que continua pendente

- Envio/recebimento real de códigos por e-mail e sessão autenticada ponta a ponta em produção.
- Disponibilidade, latência e qualidade pedagógica de Gemini/Groq/Mistral reais; filas/workers na AWS.
- Nginx/CDN/Vercel atuais, rede móvel real e browsers Safari/Firefox.
- Importações simultâneas de múltiplos professores e testes de carga/volume acima dos limites atuais.
- Cada combinação possível de cliques, falhas e recarregamentos. As tabelas registram as famílias de ações inspecionadas e quais foram efetivamente exercitadas.

## 9. Reprodução e avisos

Ambiente usado: Windows, Node 24.22.3, PHP 8.3, Python do ambiente `math-docs-venv`, Chrome e Playwright locais. Laravel executado com `APP_ENV=testing`, SQLite em memória, sessão/cache/e-mail em `array`, fila síncrona e chave de teste. As chamadas de IA dos testes usam respostas controladas.

Para as suítes de navegador, configure `PLAYWRIGHT_MODULE` e `CHROME_PATH`. Para reaproveitar um build validado nas suítes de navegação e coleções, use `BROWSER_SKIP_BUILD=1`. Sem essa variável, o comportamento anterior de compilar antes continua. Não executar outro build durante navegadores abertos.

O teste HTTP usou `TEST_ORIGIN=http://127.0.0.1:8892`. O script de diagnósticos está na pasta de evidências e deve ser executado da raiz do projeto. Ele termina com sucesso quando **reproduz os defeitos atuais**; depois de corrigidos, precisa ser transformado em regressão que exige o comportamento correto.

As primeiras execuções desse diagnóstico precisaram corrigir o seletor do botão de saída e a expectativa de visibilidade do erro de sincronização. O resultado final reproduziu os quatro achados; as tentativas intermediárias não foram contabilizadas como falhas do produto.

Permanecem avisos já existentes de bundle maior que 500 kB, SVG público resolvido em runtime e fontes/indexação de PDF. Não causaram falhas nos testes. Não executei `npm ci` nem alterei dependências nesta rodada.

## 10. Documentação complementar

- [Turmas, alunos e importações: matriz completa de cliques](turmas-alunos.md).
- [Provas, modelos e compartilhamentos: matriz completa de cliques](provas-modelos-compartilhamentos.md).
- [Rotas HTTP, acesso, sessão, painel e Sobre](rotas-acesso-painel.md).
- [Inventário efetivo de rotas](evidencias/rotas.json).
- [Diagnósticos reproduzíveis](evidencias/diagnosticos.mjs) e [resultados](evidencias/diagnosticos.json).

**Ordem sugerida de correção:** logout → sincronização após geração → ações em turma inativa → estado vazio da busca. Os demais riscos exigem os testes adicionais listados antes de concluir sua extensão. Tudo está disponível localmente para revisão; não houve commit ou publicação.
