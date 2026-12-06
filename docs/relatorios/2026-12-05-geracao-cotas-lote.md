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
