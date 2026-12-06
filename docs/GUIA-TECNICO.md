# Guia técnico — Laravel

Atualizado em 06/12/2026. Centralizamos no Laravel o controle de HTTP, autenticação, autorização, regras de negócio, Eloquent, filas e IA. Utilizamos React na apresentação e Node como conversor auxiliar de arquivos, sem servidor HTTP ou acesso ao banco. Executamos a aplicação e o PostgreSQL de produção na AWS e utilizamos a Vercel para encaminhar o domínio público a essa origem.

## Organização

Para localizar os fluxos e entender os setores comentados em português, consulte o [Mapa do código para manutenção](MAPA-DO-CODIGO.md).

| Caminho | Responsabilidade |
| --- | --- |
| `routes/web.php` | Página Blade e API de mesma origem, com sessão e CSRF. |
| `app/Http/Controllers` | Login, registros, compartilhamento e documentos. |
| `app/Models`, `app/Policies` | Eloquent, JSON e autorização por proprietário. |
| `app/Services`, `app/Jobs` | IA, validação, fila e conversão. |
| `app/Console/Commands`, `routes/console.php` | Importação/exportação, retomada de lotes e limpeza. |
| `database/migrations` | Esquema executável do Laravel. |
| `database/legacy-supabase` | Referência histórica; não executar no banco novo. |
| `resources`, `components`, `lib` | Interface, estilos, prompts e bibliotecas de documentos. |
| `scripts/render-document.mjs` | Conversor acionado pelo serviço PHP. |
| `storage/app/private` | Arquivos privados fora da raiz pública. |

## Ambiente

Siga o README. Use PHP 8.3+, Node 24 e Composer 2. Configure PHP com `upload_max_filesize=20M`, `post_max_size=21M` e prazo de execução de 150 segundos. `NODE_BINARY` aceita caminho absoluto quando Node não está no PATH.

| Variável | Uso |
| --- | --- |
| `APP_KEY` | Chave privada gerada uma vez; preservar entre deploys. |
| `APP_URL` | Origem pública do site. |
| `APP_ENV`, `APP_DEBUG` | Produção: `production` e `false`. |
| `DB_CONNECTION` | `sqlite` local; `pgsql` para produção. |
| `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` | Conexão PostgreSQL privada. |
| `DB_SCHEMA`, `DB_SSLMODE` | Schema privado e TLS (`require` em conexão externa). |
| `SESSION_DRIVER`, `SESSION_ENCRYPT`, `SESSION_SECURE_COOKIE` | `database`, `true` e `true` em HTTPS. |
| `CACHE_STORE`, `QUEUE_CONNECTION` | `database`, compartilhado por web/worker/agendador. |
| `DB_QUEUE_RETRY_AFTER` | 180 segundos, maior que o timeout do worker. |
| `MAIL_MAILER` | `log` somente local; `smtp` em produção. |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_SCHEME` | Transporte e credenciais SMTP. |
| `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME` | Remetente autorizado. |
| `AI_PROVIDER` | `gemini` por padrão; `mistral` opcional. |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Chave privada e modelo principal. |
| `GEMINI_REQUESTS_PER_MINUTE` | Cadência compartilhada por modelo; padrão 10 (uma chamada a cada seis segundos). Zero desativa somente para testes isolados. |
| `GEMINI_ONLY` | Quando `true` e `AI_PROVIDER=gemini`, mantém geração, correção e revisão no Gemini. Não usa Groq/Ollama, mesmo configurados. Padrão `false`. |
| `GROQ_API_KEY` | Reserva `openai/gpt-oss-120b`; atende também quando só ela está configurada. |
| `MISTRAL_API_KEY`, `MISTRAL_MODEL` | Provedor opcional. |

Não coloque segredos em variáveis `VITE_`, JavaScript, Git ou logs. `.env` está ignorado. No Docker, alterar `.env.production` exige recriar o serviço com os mesmos arquivos Compose, projeto e imagem da instalação para aplicar as novas variáveis. Apenas reiniciar o contêiner ou limpar cache não recarrega seu `env_file`. Se houver cache de configuração, regenere-o no ambiente atualizado e reinicie os workers. Preserve os volumes e não misture produção e homologação.

## Funcionamento

O login usa código de seis dígitos, dez minutos de validade, digest HMAC, limite de tentativas/envios e regeneração de sessão. O marcador de atividade enviado ao frontend não autentica requisições; a credencial é o cookie HttpOnly do Laravel.

Registros são filtrados pelo proprietário e recursos/campos permitidos são explícitos. Referências de aluno, turma e modelo são verificadas no servidor. Códigos de alunos são atribuídos sob transação. O navegador não consulta Supabase diretamente.

Inativar turma define prazo de um ano-calendário. O agendador elimina turmas vencidas e registra o motivo. Exclusão manual exige motivo de 5 a 1.000 caracteres. Compartilhamentos aparecem na aba da conta destinatária identificada pelo e-mail; não há envio de e-mail de convite nesta versão. A aceitação produz cópia independente sem provas/anexos do remetente.

## IA e desempenho

O escopo pedagógico parte de `subject`, `topics` e `source_snapshot`. A série
da turma contextualiza a complexidade, sem substituir o conteúdo. O perfil
orienta somente adaptações dentro desse escopo. `AssessmentScope` rejeita
conteúdo vazio ou igual à matéria quando não há texto de materiais, antes da
fila, nas novas tentativas e no serviço de geração. A comparação ignora caixa,
acentos, espaços e pontuação.

Quando há dificuldades, critérios ou nível de apoio, a revisão recebe `adaptation_profile`
apenas com os campos pedagógicos e deve devolver `profileScopePreserved: true`
e `offProfileScopeQuestions: []`. Parecer ausente, inválido ou negativo impede
o salvamento. O fluxo normal usa a chamada de revisão existente. Falhas podem
acionar a recuperação limitada descrita abaixo. Os testes de integração ficam
em `AssessmentScopeTest.php` e `GroqRecoveryTest.php`.

### Personalização e diversidade das questões

O perfil ajusta linguagem, apoio e complexidade dentro de matéria, tópicos e fontes. A geração deve variar a tarefa, a representação ou o raciocínio, sem se limitar a trocar números, nomes ou palavras. Perfis semelhantes podem receber apoio semelhante; isso não exige mudar os conteúdos nem inventar características do aluno.

`QuestionDiversity` compara enunciados com provas da mesma conta, turma, matéria e tópicos, independentemente do título ou do aluno. Matéria e tópicos são comparados sem diferença de maiúsculas, acentos ou espaços excedentes; assuntos diferentes continuam separados. A triagem local detecta repetições literais, mudanças de pontuação/delimitadores, troca do comando inicial explique/descreva e trocas numéricas com a mesma estrutura em cálculos ou problemas contextualizados, inclusive dentro da própria prova. Operadores matemáticos, símbolos gregos e negações continuam significativos. Vocabulário parecido sozinho não reprova uma questão.

A revisão recebe até três referências diferentes por questão, priorizando uma referência para cada posição antes das adicionais. O orçamento permanece em 12.000 caracteres, com até 1.500 por referência e redução proporcional à quantidade de questões; textos longos podem ser truncados e esgotar o orçamento antes das referências adicionais. Essa busca é uma triagem, não uma garantia de exclusividade semântica absoluta.

A chamada de revisão existente exige `distinctQuestions` e `similarQuestions`, além de `adaptationAppropriate` e `insufficientAdaptationQuestions` quando há perfil pedagógico. Ela distingue compartilhar a habilidade de repetir a tarefa. Campos ausentes ou inválidos não liberam o rascunho. O processamento em partes remapeia referências e posições, agrega os resultados e mantém a revisão global. Parecer negativo aciona a recuperação limitada já existente e preserva a prioridade de provedor e a cadência configuradas. Não há chamada obrigatória extra; referências aumentam a entrada, e correções podem demandar novas chamadas.

Uma reserva de 150 segundos por professor e turma serializa a comparação e o salvamento entre gerações concorrentes, além da reserva existente por prova. Quem não obtém a reserva aguarda cinco segundos na fila, sem chamar a IA nem registrar falha. A reserva é liberada também nas pausas de cota; na retomada o histórico é lido novamente. A prioridade de provedor e os limites de requisições não mudam.

Os checkpoints da geração usam a versão `diversity-v2` para não reutilizar pareceres anteriores à nova comparação. Provas já preenchidas não são alteradas automaticamente. `QuestionDiversityTest.php` cobre cópias numéricas e editoriais, tarefas diferentes no mesmo conteúdo, limites de contexto, personalização, nomes privados, isolamento de turma/conta/assunto, concorrência, recusa de parecer incompleto, referências entre títulos e remapeamento em partes. Testes com respostas simuladas validam o fluxo; a qualidade pedagógica final continua dependendo da revisão docente.

Para conferir um lote salvo no servidor: `php artisan provaai:audit-diversity UUID_DA_TURMA --date=2026-12-06`. A data é opcional e usa o horário de Brasília. O diagnóstico consulta o histórico anterior de outros alunos no mesmo escopo e mostra UUIDs das provas, posições de cópias locais e candidatos à conferência semântica, sem nomes nem enunciados. Candidatos são aproximações por vocabulário, não duplicatas confirmadas. O comando não altera registros, não gera provas e não usa a API. É uma ferramenta administrativa de terminal, sem endpoint público.

Laravel envia matéria, tópicos, distribuição e perfil pedagógico, sem nome/e-mail do aluno. Gemini e Groq preservam as mesmas regras pedagógicas; exemplos negativos de questões anteriores são compactados no Groq para reduzir o consumo. Não há transferência de raciocínio interno. Falhas de rede, timeout, HTTP 400/401/403/404/408/5xx, JSON inválido, resposta vazia e truncamento do Gemini acionam uma tentativa da etapa no Groq, quando configurado. Recusas explícitas de segurança não são encaminhadas.

Geração, revisão e pesquisa via `AiUsage` compartilham uma cadência por modelo do Gemini no cache central. Com o padrão de dez chamadas por minuto, uma reserva aguarda seis segundos antes da próxima. Essa espera libera o worker, preserva os checkpoints e não conta como prova com falha. HTTP 429 respeita `Retry-After`/`retryDelay` (60 segundos quando não há indicação). No modo automático, cota diária identificada ou espera acima de cinco minutos libera a reserva Groq → Ollama; no Groq, até duas retomadas de cota curta antecedem o Ollama. Limites de tokens, cota diária e consumo de outras aplicações no mesmo projeto ainda podem causar espera. [Diagnóstico, configuração e testes](relatorios/2026-12-05-geracao-cotas-lote.md).

Com `GEMINI_ONLY=true`, a espera longa também permanece no Gemini. Uma cota diária identificada encerra a tentativa com mensagem para aguardar renovação, sem trocar de provedor. Falhas transitórias permitem até cinco retomadas por etapa; respostas malformadas, até três. Conteúdo rejeitado permite até quatro recuperações completas com feedback e nova validação. Cada recuperação tem contexto próprio persistido, evitando reaproveitar a resposta rejeitada. O limite de tempo e pausas dos checkpoints continua aplicável; esse modo não promete disponibilidade ou aprovação de qualquer resposta.

`ExamReview` exige um contrato estruturado nos dois provedores e valida os tipos e as posições das questões. Campos ausentes não equivalem a reprovação pedagógica. Uma revisão incompleta permite repetir somente o parecer no Groq. Conteúdo reprovado ou estrutura inválida permitem uma regeneração completa no Groq, seguida de todas as validações e de nova revisão. Matéria, tópicos, fontes, perfil, instruções e distribuição são preservados. A recuperação não aprova automaticamente a prova.

Quando o Gemini repete enunciados de outras provas, há antes uma tentativa de
substituir somente esses itens no próprio Gemini. Tipos, pesos e questões não
repetidas são preservados, e o conjunto completo passa novamente pela validação
e pela revisão de escopo. A substituição respeita a cadência e os checkpoints.
Recuperações completas guardam seu contexto durante pausas de cota para evitar
rejeitar novamente a resposta original e avançar indevidamente para o Ollama.

O prazo compartilhado das chamadas é de 110 segundos por execução do worker; nenhuma chamada começa sem tempo restante. Checkpoints permitem continuar em outra execução. O fluxo Gemini sem falhas costuma usar geração e revisão; Groq divide provas extensas em partes e acrescenta uma revisão global. Ollama opcional usa tarefas assíncronas em partes de duas questões. Os eventos `ai_fallback`, `ai_review_recovery` e `ai_review_rejected` registram etapa e motivo sem o conteúdo dos alunos. Pesquisa externa continua usando seu serviço próprio, antes da geração; a reserva não substitui essa pesquisa. Veja [diagnóstico e testes da recuperação](relatorios/2026-12-05-recuperacao-groq.md).

Formato, distribuição, duplicatas e pertinência são validados antes de salvar o rascunho. A aprovação humana permanece obrigatória. Lotes avançam no worker mesmo sem navegador aberto; uma reserva temporária evita etapas concorrentes e o agendador retoma interrupções. Cabeçalhos PDF usam cache privado de cinco minutos. Exportações prontas ficam em armazenamento privado por versão, com preparação antecipada na fila `documents`; veja [PDF e arquivos](PDF-E-ARQUIVOS.md).

Na inspeção de produção de 23/11, o Gemini retornou HTTP 503 e a chave Groq estava ausente. O fallback depende de `GROQ_API_KEY` válida no processo que executa a etapa. `aiConfigured: true` informa presença de configuração, não saúde da API. Testes simples não substituem uma geração com revisão. Consulte o [diagnóstico](relatorios/2026-11-23-verificacao-provedores.md) para as evidências datadas.

## Importação, materiais e indicadores

- `POST /api/students/import-existing`: recebe `student_id` e `class_id`, valida a propriedade da origem e do destino e cria uma cópia ativa do perfil. Retorna HTTP 201 com `students` e `count`. Rejeita IDs inválidos (422), recursos alheios/inexistentes (404), própria turma (422), destino arquivado e nome duplicado (409). A transação compartilha o bloqueio por professor com o cadastro manual e o Excel. Não exige migração nova.
- A cópia tem ID próprio, novo código e perfil independente. `sala_begin_exam_batch` confere o ID dentro da turma de destino e preserva perfil e fontes no rascunho. Provas individuais exigem inclusão explícita desse ID em `sala_recovery_students`. Não copia provas, arquivos ou acompanhamento individual da origem.

- `POST /api/students/import`: prévia e confirmação de XLSX para turma ativa do proprietário. Modelo em `public/modelos/modelo-alunos.xlsx`; até 5 MB e 500 alunos. A gravação é transacional e atribui códigos sem receber uma coluna de código.
- Materiais da turma: PDF/DOC/DOCX/PPT/PPTX, até cinco arquivos e 60.000 caracteres agregados. A leitura ocorre no envio; fontes e preferência ficam congeladas no rascunho. Pesquisa externa começa desativada e, sem materiais, o fluxo anterior continua. Não há OCR. Arquivos não acompanham o compartilhamento de cópias.
- `GET /api/teacher/dashboard`: sessão, filtro por proprietário e resposta `private, no-store`. Períodos de um, três ou doze meses, calendário no fuso de São Paulo e contagem de provas com questões pela criação. Tokens vêm dos provedores; ausência não equivale a zero.
- As migrações de materiais e `ai_usage_events` precisam acompanhar o código. O processo de release executa migrações; um commit ou deploy da Vercel isolado não comprova atualização da origem.
- A conferência matemática usa Python/SymPy local, com entradas delimitadas e aviso de revisão para casos não suportados. Instalação e limites em [Verificação matemática](VERIFICACAO-MATEMATICA.md).

## Navegação e filtros da interface

A navegação principal fica no menu lateral. Retiramos a faixa superior com a indicação Demonstração e a etiqueta Área do professor. No celular, mantemos apenas o botão Menu para abrir a navegação, com fechamento por Escape e controle do foco. Meu espaço continua levando ao painel do professor; o modo de demonstração permanece identificado no perfil lateral.

A busca compara o início do nome completo, sem distinguir acentos, maiúsculas ou espaços excedentes. Digitar “a” encontra Ana e outros nomes iniciados por essa letra; sobrenome isolado, código e matéria não substituem a busca pelo início do nome. Os filtros de turma e status continuam aplicados.

Nas listas de alunos cadastrados e acompanhados, a consulta vazia mostra os registros permitidos pelos filtros. A seleção para adicionar alunos a Provas individuais é a exceção: os nomes aparecem somente após digitar. Escolher uma turma sem preencher a busca não revela candidatos; apagar a consulta recolhe os resultados. A lista ocupa toda a largura abaixo dos controles, com altura limitada e adaptação para telas pequenas. A inclusão mantém o aluno na turma de origem.

O nível pedagógico aparece com texto e cor: vermelho para Em desenvolvimento, amarelo para Intermediário e verde para Avançado. Cadastro e edição oferecem as três opções por rádio; a faixa do cartão acompanha a escolha. Nível pedagógico e status Ativo/Inativo são informações independentes.

As capas das turmas usam proporção 2,5:1, base reta e cantos superiores arredondados; editor, cartão e página da turma compartilham o recorte. Os filtros Ativas/Inativas/Todas mantêm seleção roxa e suporte ao teclado, sem ícone de confirmação. O painel oferece seletores separados de mês e ano, setas e Mês atual, sem permitir meses futuros e com limite inferior em janeiro de 2000.

Essas mudanças são de apresentação e filtragem dos dados já carregados. Não substituem autorização no servidor, não exigem novas migrações e não alteram os contratos de geração ou exportação. O tema final é aplicado por `resources/css/studio.css`; respeite a ordem de importação dos estilos.

## Publicação

As pastas de provas coletivas são agrupamentos da interface por data de criação em `America/Sao_Paulo`, apenas para dias com registros; não são diretórios físicos. Cada `DailyExamFolder` mantém busca, situação, formato e seleção independentes. A seleção considera provas visíveis, aprovadas ou em revisão, fora de geração; é depurada após filtros, exclusão ou início de geração. O download exige que todas as selecionadas estejam aprovadas. O download recebe apenas as provas daquela pasta. O painel do professor apresenta anéis por proporção, resumo do trabalho e calendário por intensidade. Essas mudanças visuais não exigem novas migrações. Testes da geração para alunos importados estão em `tests/Feature/ImportedStudentGenerationTest.php`; o teste de navegador `tests/browser/student-import.mjs` confere o pedido de geração após importar.

A ação autenticada `sala_delete_exam` exige `p_exam` (UUID da prova) e `p_confirmation` (`Excluir` ou `excluir`). Ela verifica propriedade, serializa operações pelo professor e bloqueia exclusão durante lote ativo ou geração avulsa. A interface também impede exclusão durante download. A transação remove somente a prova; aluno, turma e demais avaliações permanecem. Exportações posteriores retornam 404, inclusive quando existia cache; artefatos privados seguem a limpeza periódica de cache. A exclusão genérica de registros continua desabilitada. `tests/Feature/ExamDeletionTest.php` cobre autenticação, propriedade, confirmação, preservação de registros e concorrência. Os testes de pastas em `tests/browser/workspace-navigation.mjs` cobrem seleção isolada, filtros, ZIP PDF/DOCX, cancelamento, falha de exclusão e telas de 1440 e 375 pixels.

Para exclusão em lote, `sala_delete_exams` recebe `p_exams` (1 a 1.000 UUIDs distintos) e `p_confirmation` (`Excluir` ou `excluir`). A operação valida propriedade de todos os registros e adquire todas as reservas de geração antes de remover qualquer prova. Uma falha preserva o lote inteiro e libera as reservas adquiridas. A mesma rotina atende exclusões individuais. Rascunhos podem ser excluídos sem aprovação; downloads continuam exigindo aprovação. Os testes de API cobrem lotes com IDs alheios, inexistentes, repetidos e em geração; os testes de navegador cobrem seleção mista e exclusão múltipla em desktop e celular.

O Dockerfile prepara PHP-FPM, Nginx, Node, conversor, Python/SymPy, workers de geração e documentos e agendador. A construção da imagem e a migração PostgreSQL integram o CI; os relatórios de 23/11 registram execução aprovada e publicação. Os passos abaixo orientam novas instalações e alterações, sem substituir validação em homologação.

1. Provisione PHP 8.3+/Node 24, PostgreSQL e disco persistente; a raiz pública é somente `public/`.
2. Configure segredos, SMTP real, HTTPS, `APP_DEBUG=false` e `SESSION_SECURE_COOKIE=true`.
3. Use `composer install --no-dev --optimize-autoloader`, `npm ci` e `npm run build`. Inclua as dependências Node de produção e `public/build` na imagem. O pacote de conversão do LibreOffice já contém o motor usado nas exportações.
4. Em banco novo, execute `php artisan migrate --force`; importe/confira o legado pelo guia de migração. Nunca execute `migrate:fresh` em produção.
5. Dê escrita ao processo PHP em `storage/` e `bootstrap/cache/`; preserve `storage/app/private` entre versões e faça backups de banco e arquivos.
6. Supervisione `php artisan queue:work --tries=1 --timeout=130`, `php artisan queue:work documents --queue=documents --tries=1 --timeout=420` e `php artisan schedule:work`. A conexão `documents` tem reserva de 480 segundos, superior ao timeout do worker. Como alternativa ao agendador contínuo, rode `schedule:run` por cron a cada minuto.
7. Execute `php artisan optimize` e `php artisan queue:restart`; valide `/up`, login, isolamento, upload, geração e exportação em homologação.
8. Só então altere domínio/roteamento; mantenha backup e o ambiente anterior durante a conferência.

**Supabase como PostgreSQL:** use banco novo ou schema dedicado `provaai`, criado pelo administrador e configurado com `DB_SCHEMA=provaai`. Não exponha esse schema pela Data API nem conceda acesso a `anon`/`authenticated`. Em projeto exclusivo do Laravel, a Data API pode ficar desabilitada. Laravel usa credenciais PostgreSQL privadas. Não aplique as novas migrações nas tabelas `public.sala_*` existentes.

A Vercel usa `PROVAAI_ORIGIN` para encaminhar à AWS. O serviço de release da VM consulta a branch configurada, exige CI aprovado, constrói a imagem e aplica as migrações. Confira a versão servida pela origem e os logs do release quando uma funcionalidade não aparecer. Veja [Migração e publicação](MIGRACAO-LARAVEL.md).

Referências: [Laravel 13 — deploy](https://laravel.com/docs/13.x/deployment), [Supabase — segurança da Data API](https://supabase.com/docs/guides/api/securing-your-api).


## Reserva local de IA e provas extensas (05/12/2026)

O fluxo opcional segue Gemini → Groq → Ollama. A geração Groq acima de cinco questões usa partes, revisão de cada parte e uma revisão global; portanto, não se limita a duas chamadas por prova. O orçamento de 110 segundos vale por execução do worker, com retomadas e checkpoints cifrados. Ollama usa uma fila própria e partes de duas questões; a inferência acontece fora da AWS. Instalação, migração, variáveis e limites estão em [Ollama local](OLLAMA-LOCAL.md). As configurações novas vêm desativadas por padrão.
