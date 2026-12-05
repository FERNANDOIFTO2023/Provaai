# Recuperação da geração com Groq

Data: 05/12/2026. Escopo: código local, geração coletiva e individual.

## Problema e diagnóstico

Um lote exibiu 2 de 30 provas geradas e aviso de que a revisão não confirmou
o respeito ao conteúdo diante do perfil do aluno. A inspeção do código revelou
que a ausência de campos do parecer produzia o mesmo aviso de uma reprovação
pedagógica. A revisão não tinha contrato JSON explícito equivalente ao da
geração. Também havia respostas inválidas ou truncadas que encerravam a etapa
sem encaminhá-la ao Groq.

Essas condições foram reproduzidas com respostas controladas nos testes.
O aviso da interface, isoladamente, não permite concluir qual ocorreu no lote
real; isso depende dos registros e da configuração da origem AWS.

## Correção

- `ExamReview` define campos obrigatórios conforme perfil e fontes, valida
  booleanos, listas e posições das questões e distingue parecer incompleto de
  reprovação por matéria, fontes ou desvio pelo perfil.
- A revisão usa saída estruturada no Gemini e, nos modelos Groq compatíveis,
  JSON Schema estrito. A validação local continua obrigatória.
- Falhas HTTP recuperáveis, conexão, timeout, JSON inválido, resposta vazia e
  truncamento do Gemini passam a etapa ao Groq. A troca persiste nas etapas
  seguintes da mesma prova. Recusa explícita de segurança não aciona reserva.
- Parecer incompleto permite repetir somente a revisão. Reprovação efetiva ou
  estrutura inválida permitem uma regeneração completa no Groq, seguida de
  nova validação e revisão. Não há repetição ilimitada.
- O perfil adapta apoio, linguagem e complexidade; não escolhe outros assuntos.
  Ignorar uma dificuldade alheia ao conteúdo não é motivo de reprovação.
- O prazo compartilhado de 110 segundos reserva margem para conferência
  matemática e gravação antes do timeout da fila. Rascunhos não recebem
  questões sem aprovação das validações; falhas liberam o bloqueio.

## Testes

Suíte completa Laravel: **173 testes aprovados, 3.028 verificações**, em
46,99 segundos. Executada com PHP 8.3.35, SQLite em memória, Python/SymPy local
e chamadas HTTP simuladas. Comando: `php artisan test --no-ansi`.
O PHP local recebeu um INI temporário com `memory_limit=512M`: o limite padrão
de 128 MB interrompia o teste de rejeição de ZIP expandido na importação de
alunos. Nenhuma configuração de produção foi alterada. O arquivo temporário
de ambiente dos testes foi removido ao final. `git diff --check` passou.

`tests/Feature/GroqRecoveryTest.php` cobre erros HTTP, timeout, JSON inválido,
truncamento, resposta vazia, revisão incompleta, reprovação por perfil/tópicos/
fontes, estrutura inválida, nova revisão após regenerar, falta da chave Groq,
prazo encerrado e indisponibilidade dos dois provedores. Confere preservação
do contexto e das instruções e ausência de nome/código do aluno nas chamadas.

Um lote de 30 alunos usa a fila real com HTTP simulado: 30 gerações, 30 revisões
incompletas no Gemini e 30 revisões completas no Groq, terminando com 30 provas,
zero falhas e nenhuma reserva de execução pendente. Esse cenário mede o fluxo
da aplicação; não mede latência, qualidade pedagógica ou cota real das APIs.

## Operação e limites

A recuperação depende de `GROQ_API_KEY` válida no processo do worker, além da
configuração do provedor. Não basta cadastrar a chave somente na Vercel: a
geração roda na AWS. Na instalação atual, o arquivo privado de produção fica
em `/opt/provaai-producao/.env.production`. Após alteração de configuração,
é necessário atualizar o ambiente do contêiner e o cache de configuração e
reiniciar os workers pelo procedimento de release, sem expor chaves em logs.

Os dois provedores podem atingir cotas ou ficar indisponíveis. Nessa situação,
a prova permanece como rascunho e o lote continua; não se substitui a validação
por aprovação automática. A pesquisa externa possui fluxo próprio e não é
substituída pelo Groq. O professor continua responsável por revisar a prova.

Não foram usados dados reais nem chaves de produção nos testes automatizados.
Esta correção não altera o banco e não foi publicada nem commitada.

## Conferência na AWS em 05/12/2026

Inspeção pelo EC2 Instance Connect no contêiner de produção
`provaai-producao-app-1`, sem alterar configuração, reiniciar serviços ou
publicar código:

- A aplicação carrega `provider=gemini`, chave Gemini presente e chave Groq
  presente. Modelo reserva: `openai/gpt-oss-120b`. Os valores das chaves não
  foram exibidos. Não há cache de configuração ativo nesse contêiner.
- `documents`, `nginx`, `php`, `queue` e `schedule` estavam `RUNNING`.
- Duas chamadas reais ao Groq, a partir do contêiner e com contexto fictício
  de fotossíntese, retornaram HTTP 200 e `finish_reason=stop`: uma geração com
  uma questão e uma revisão estruturada. O parecer retornou `aligned=true`
  e `profileScopePreserved=true`, mesmo com dificuldade fictícia em Cálculo 1.
  Não houve gravação de prova ou envio de cadastro real de aluno. Esse teste
  direto confirma credencial, conectividade e suporte ao contrato; não testa
  a recuperação nova ponta a ponta na fila de produção.
- Os registros recentes mostram HTTP 503 do Gemini e `ai_fallback` para Groq
  tanto na geração quanto na revisão. A recuperação técnica antiga já está
  sendo acionada. Esses eventos não comprovam que todas as provas do lote
  passaram na validação pedagógica.
- `class_exists(App\\Services\\ExamReview::class)` retornou falso: a nova
  correção de revisão incompleta/regeneração ainda está somente no código
  local. A publicação deve levar os arquivos novos e modificados juntos.

A chave Groq respondeu no momento da conferência. Isso não garante cota para
qualquer lote futuro nem elimina indisponibilidades dos provedores. A consulta
dos registros mostrou somente horários, eventos, provedor, etapa, status e
duração, sem conteúdo das provas ou credenciais.

Referências: [saída estruturada Gemini](https://aistudio.google.com/docs/structured-output)
e [saída estruturada Groq](https://console.groq.com/docs/structured-outputs).


## Verificação posterior em 05/12/2026

Uma inspeção posterior confirmou que o contrato desta correção passou a existir na imagem em produção. Novas falhas de limite e quantidade no Groq foram analisadas separadamente em [Provas extensas, cotas e reserva local](2026-12-05-limites-groq-provas-extensas.md). O registro anterior descreve o ambiente no horário daquela inspeção.
