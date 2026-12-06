# Geração em lote: cotas, retomadas e reserva local

## Diagnóstico

O lote de trinta provas tinha dezoito posições processadas, catorze falhas e quatro provas preenchidas. A primeira recuperação preservou essas quatro provas e retomou somente os rascunhos vazios. Em uma consulta posterior, o lote retomado chegou a dezessete posições processadas, com seis falhas. O contador de posições processadas inclui falhas; não representa a quantidade de provas geradas com sucesso.

Foram identificadas causas diferentes:

- **Gemini:** o painel fornecido registrou pico de 17 solicitações por minuto para limite de 15. Os registros da aplicação também mostraram HTTP 503 e rejeições por enunciados repetidos em outras provas.
- **Groq:** o CSV fornecido contém 115 chamadas entre 04/12/2026 20:04 e 06/12/2026 01:38 UTC: 39 respostas 200, 45 respostas 429, 30 respostas 400 e uma 413. As respostas 429 apontam o limite de 8.000 tokens por minuto; a 413 informa um pedido de 8.393 tokens. Os erros 400 anteriores à divisão em partes relatam quantidade de questões diferente da solicitada. No trecho desde 06/12 às 00:17 UTC há doze respostas 200 e oito 429, sem novas 400.
- **Ollama:** o notebook usa CPU. Contextos extensos e reserva fixa de 32.768 tokens aumentavam a demora. Também houve respostas com `objective` vazio, recusadas pela validação. A presença de um campo no JSON não garante texto preenchido.

As datas UTC do CSV atravessam a meia-noite; o trabalho começou em 05/12 no horário de Brasília. A análise do CSV usa escape de barra invertida para ler corretamente os detalhes JSON dos erros. Credenciais, identificadores de chaves e conteúdos de alunos não foram copiados para este relatório.

## Alterações

1. `GEMINI_REQUESTS_PER_MINUTE=10`: intervalo mínimo de seis segundos entre chamadas por modelo, compartilhado entre professores e processos pelo cache do banco. O controle engloba geração, revisão e pesquisa que passam por `AiUsage`.
2. A fila espera a disponibilidade do Gemini sem registrar uma chamada que não aconteceu nem aumentar o contador de falhas. Uma resposta 429 curta define uma pausa compartilhada; cota diária identificada e pausas longas permitem o provedor reserva. As retomadas continuam limitadas pelo prazo e pelo número de pausas existentes, para evitar espera indefinida.
3. Cotas curtas do Groq permitem duas retomadas antes do processamento local. A prioridade permanece Gemini, Groq e Ollama.
4. Groq e Ollama recebem uma amostra menor de exemplos negativos: até doze enunciados completos e aproximadamente 2.400 bytes. Fontes, matéria, tópicos e perfil não são cortados por essa compactação. Gemini mantém até cem exemplos; a validação final compara com todo o conjunto anterior. Repetições detectadas são informadas explicitamente na tentativa de recuperação.
5. O conector local calcula a janela de contexto conforme o tamanho do pedido, entre 8.192 e 32.768 tokens, sem cortar anexos. Prompts locais mais curtos mantêm as regras de conteúdo, fontes e matemática. O esquema local exige textos não vazios; a recuperação informa os campos que falharam.
6. A retomada administrativa pode recolocar os rascunhos que falharam no fim do lote. A prova em execução conserva sua identidade, reserva e tarefas locais; provas preenchidas não são reescritas nem aprovadas automaticamente.

## Verificação

A rodada ampliada passou com 87 testes PHP e 744 asserções, incluindo geração, fallback, matemática, contadores e isolamento. O conector passou em oito testes Python. Após o ajuste de contexto e repetições, passaram 54 testes focados e 541 asserções. A retomada sem interrupção passou em um teste adicional com nove asserções.

Os cenários cobrem a cadência compartilhada entre contas, disputa de bloqueio, respeito ao prazo informado pelo provedor, preservação da geração ao adiar a revisão, ausência de chamadas fictícias na telemetria, recuperação de cota longa, campos locais obrigatórios e manutenção das provas prontas. Esses testes usam respostas simuladas e não comprovam disponibilidade permanente das APIs.

Nos registros reais do conector, etapas de revisão posteriores à redução de contexto levaram aproximadamente 28–47 segundos; houve gerações de duas questões em aproximadamente 104–216 segundos. Os tempos variam com o pedido e com a carga do computador. Trinta provas de trinta questões ainda podem demorar bastante se precisarem do processamento local.

## Limites operacionais

O controle reduz rajadas de requisições, mas não amplia cotas. Outra aplicação usando o mesmo projeto Google pode consumir parte do limite. Cotas de tokens e diárias também se aplicam. Esperar não corrige conteúdo inválido: estrutura, gabarito, distribuição e aderência continuam sendo verificados antes de salvar, e a revisão do professor continua obrigatória.

Não foi ativado faturamento, contratado serviço adicional ou ampliada a VM. O Ollama depende do computador ligado e do conector em execução. Créditos e custos já existentes da AWS não são alterados por essa configuração.

## Histórico de alterações

- **05/12/2026:** diagnóstico do lote, análise do CSV e dos registros, redução de contexto local, retomada preservando as quatro provas iniciais e publicação manual da imagem `provaai-producao:recovery-20261205`.
- **05/12/2026:** implementação da cadência Gemini, espera de cota, feedback de repetições e campos vazios, testes e preparação da atualização `provaai-producao:pacing-20261205`. Código local mantido sem commit ou push.
- **05/12/2026:** atualização aplicada na AWS e saúde pública HTTP 200. Configuração de dez chamadas por minuto e cache central no banco conferidos no contêiner. Seis rascunhos que falharam foram recolocados no fim do lote, mantendo a etapa local em andamento. Na conferência após a retomada, onze das trinta provas estavam preenchidas e passaram na validação estrutural; dezenove ainda aguardavam conclusão. Esse retrato não comprova término do lote nem substitui a revisão pedagógica.
- **05/12/2026:** conferência final dos arquivos publicados por SHA-256, todos iguais ao pacote validado. Uma reserva sintética no cache de produção confirmou espera de seis segundos na segunda tentativa, sem chamar a API ou consumir sua cota. O conector permaneceu processando a etapa local após a troca de imagem.

Referências: [limites do Gemini](https://aistudio.google.com/docs/rate-limits), [limites do Groq](https://console.groq.com/docs/rate-limits), [janela de contexto do Ollama](https://docs.ollama.com/context-length).

### Conferência de andamento — 05/12/2026, 23h24 (Brasília)

Consulta somente de leitura na AWS: onze provas preenchidas, dezenove pendentes,
nenhuma nova falha contabilizada e `last_error` vazio. A etapa atual permanecia
em `waiting_local`, com uma tarefa local em execução. Desde a publicação das
23h13, a telemetria registrava quatro etapas Ollama com HTTP 200 e nenhuma tarefa
local marcada como falha. A última entrega registrada no computador ocorreu às
23h23, seguida do início de outra etapa. Portanto, havia progresso interno,
mas nenhuma nova prova completa desde a conferência anterior. Não houve mudança
de código, reinício de lote ou commit nesta consulta.

### Retorno ao Gemini — 05/12/2026

A preferência pelo provedor fica salva nos checkpoints da prova em execução.
Assim, reduzir a cadência do Gemini não muda uma prova que já está no Ollama.
A retomada solicitada preservou onze provas prontas e reiniciou os dezenove
rascunhos vazios. Os hashes dos conteúdos preenchidos permaneceram iguais.

Na primeira tentativa, Gemini respondeu HTTP 200, mas foram encontrados
enunciados repetidos em outras provas. A recuperação acionou Groq, que encontrou
cota, e o processamento voltou ao Ollama. Portanto, nessa tentativa o obstáculo
não foi uma recusa de cota do Gemini.

O fluxo foi ajustado para substituir somente as questões repetidas pelo Gemini
antes de recorrer à reserva. Os pesos, tipos e questões não repetidas são
preservados; a prova completa ainda passa pelas validações e revisão de escopo.
Essa substituição também respeita a cadência e seus resultados são reaproveitados
após a pausa. A recuperação completa passou a guardar seu contexto para não
reexaminar a resposta original e trocar novamente de provedor após uma espera
de cota. Passaram setenta testes PHP, com 650 asserções. Não houve commit.

### Publicação e nova retomada — 06/12/2026

A sessão da AWS expirou antes da ativação e exigiu novo login. Na reconexão,
o lote havia terminado com quinze provas preenchidas e quinze falhas. O ajuste
foi publicado manualmente sobre `89f18cd`, com cópia de segurança e verificação
do arquivo por SHA-256. Às 04h25 de Brasília, os quinze rascunhos vazios foram
retomados. Os conteúdos das quinze provas prontas permaneceram idênticos.
Cadência Gemini mantida em dez chamadas por minuto; sem commit ou push.

Às 04h26, o lote chegou a dezessete provas preenchidas, com zero novas falhas.
As duas provas adicionais passaram pela geração e revisão no Gemini; a
telemetria recente registrou respostas HTTP 200. Treze provas ainda estavam
pendentes nessa consulta. O resultado comprova a retomada pelo provedor
principal, mas não representa a conclusão das trinta provas.

### Conferência das treze pendências — 06/12/2026, 04h33 (Brasília)

Consulta somente de leitura no banco e nos registros da AWS. Às 04h33min18s,
o lote tinha dezenove provas preenchidas, vinte itens processados e uma falha;
dez itens ainda aguardavam conclusão. Das treze pendências da consulta anterior,
duas foram concluídas, uma falhou e dez continuavam em processamento ou na fila.
O estágio do lote era `generating`.

Os registros mostraram rejeição de questões repetidas na resposta do Gemini às
04h26min45s, seguida de recuperação pela Groq. A Groq retornou HTTP 429 por limite
de requisições em três chamadas e acionou o Ollama às 04h27min19s. Às 04h32min50s,
a resposta local foi rejeitada por não respeitar a quantidade e a distribuição
solicitadas. Essa mensagem apareceu também como último erro do lote na consulta
das 04h33. Portanto, o lote avançou, mas não terminou sem erros.

Nenhum lote foi reiniciado e nenhuma configuração de produção foi alterada
nesta conferência. Registro atualizado localmente, sem commit ou push.

### Recuperação exclusiva pelo Gemini — 06/12/2026

Separada a política de recuperação da disponibilidade de chaves de reserva.
`GEMINI_ONLY=true`, com `AI_PROVIDER=gemini`, impede a troca para Groq/Ollama
na geração e na revisão. Questões rejeitadas geram feedback e novo contexto
persistido para até quatro recuperações completas. Respostas malformadas e
falhas transitórias também têm retomadas limitadas no mesmo provedor. As
validações de distribuição, alternativas, repetição e escopo continuam ativas.

HTTP 429 respeita a espera informada mesmo acima de cinco minutos. Cota diária
identificada preserva o rascunho e informa a necessidade de aguardar renovação,
sem acionar reserva. O controle compartilhado continua em dez chamadas por minuto.
Os checkpoints deste modo são separados dos checkpoints do modo automático.

Passaram 69 testes PHP, com 5.515 asserções, usando respostas simuladas e banco
SQLite isolado. A imagem `provaai-producao:gemini-only-20261206` foi construída
na AWS e os arquivos foram conferidos por SHA-256. O backup anterior à troca
está em `/opt/provaai-manual/gemini-only-backup-20261206`.

Às 04h44min38s de Brasília, a retomada preservou os hashes de 24 provas prontas
e recolocou seis rascunhos vazios na fila. Novo lote:
`c8aecc39-a50d-4359-86d3-feb3f07e8627`. Configuração efetiva conferida:
Gemini exclusivo e dez chamadas por minuto. Saúde pública HTTP 200.
Alterações locais e publicação manual, sem commit ou push.

### Resultado final — 06/12/2026

A conferência às 12h48min09s de Brasília confirmou trinta provas preenchidas,
trinta itens processados, zero falhas finais e nenhum último erro. As trinta
provas passaram novamente pelo `ExamValidator`, com a quantidade e a distribuição
solicitadas. Não havia tarefas Ollama pendentes ou em execução para essa conta.
A revisão pedagógica e a aprovação para download continuam sendo do professor.

Desde a retomada das 04h44min38s, a telemetria registrou somente Gemini: 28
respostas HTTP 200 e uma HTTP 503, recuperada automaticamente. Não houve chamadas
Groq ou Ollama nesse intervalo. A última chamada foi registrada às 04h49min51s
de Brasília. Os seis rascunhos pendentes foram concluídos; as 24 provas já prontas
foram preservadas. A configuração efetiva continuava com `GEMINI_ONLY=true` e
dez chamadas por minuto. Documentação atualizada sem commit ou push.
