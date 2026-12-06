# Ollama como reserva local

O Provaai tenta Gemini, depois Groq e, quando configurado, Ollama. A instalação
local usa o modelo `qwen3:4b`, baixado no computador. Não utiliza modelos de nuvem
do Ollama nem cobra por requisição. Energia, internet e a infraestrutura AWS
continuam sendo recursos necessários; não existe garantia de hospedagem gratuita.

## Funcionamento

1. Gemini continua como primeira opção. Groq recebe a etapa quando o Gemini falha.
2. Se Groq falhar ou atingir a cota, o servidor cria uma tarefa privada para Ollama.
3. O conector do computador consulta a fila por HTTPS com um token exclusivo.
4. Ollama gera a resposta em `127.0.0.1:11434`. O conector devolve o resultado à AWS.
5. A fila retoma a prova, confere estrutura, conteúdo e matemática, e mantém a
   aprovação final com o professor. Resposta parcial não libera download.

O professor pode continuar navegando. A interface informa quando aguarda a IA
de reserva. O computador precisa estar ligado, conectado, sem suspender, com Ollama
e o conector abertos. Sem isso, a tarefa aguarda até o limite de retomadas; o
rascunho permanece preservado. Um notebook sem GPU dedicada pode levar vários
minutos por etapa. Lotes grandes não têm garantia de tempo de conclusão.

## Preparar o computador

Instale [Ollama para Windows](https://docs.ollama.com/windows) e execute:

```powershell
ollama pull qwen3:4b
```

Use o ambiente Python `.venv` do projeto. O conector utiliza somente a biblioteca
padrão do Python; não exige pacote pago nem uma chave de IA adicional.

Na raiz do projeto:

```powershell
./scripts/Configure-OllamaWorker.ps1 -Server https://provaai.vercel.app
```

A configuração fica em `%LOCALAPPDATA%/Provaai/ollama/worker.json`. O script
restringe a pasta à conta atual e ao sistema. Também cria `server.env` nessa
mesma pasta, com as três variáveis que devem ser cadastradas na AWS. Não copie
esses arquivos para o repositório, mensagens, capturas de tela ou documentação.
Uma configuração existente é preservada; o script não substitui tokens.

## Ativar no servidor após publicar o código

1. Publique a versão com a migração `2026_12_05_180000_create_local_ai_tasks`.
2. Execute `php artisan migrate --force` pelo procedimento normal de deploy.
3. Cadastre os valores de `server.env` no ambiente privado da aplicação:
   `OLLAMA_ENABLED`, `OLLAMA_MODEL` e `OLLAMA_WORKER_TOKEN`.
4. Recrie a aplicação e seus workers pelo procedimento de publicação para
   carregar o ambiente. Mantenha as chaves Gemini/Groq existentes.
5. Abra Ollama no computador e inicie o conector:

```powershell
./scripts/Start-OllamaWorker.ps1
```

Para acompanhar em primeiro plano, use `-Foreground`. Para parar essa execução,
pressione Ctrl+C. O processo iniciado sem essa opção informa seu identificador;
ele pode ser encerrado pelo Gerenciador de Tarefas. O registro operacional fica
em `%LOCALAPPDATA%/Provaai/ollama/worker.log`, sem prompts, respostas ou tokens.
O conector não foi cadastrado como inicialização automática do Windows.

Não é necessário mudar regras de entrada da AWS, do roteador ou expor a porta
11434. A aplicação no servidor não acessa diretamente o computador. Apenas o
conector faz conexões de saída. O token segue no cabeçalho `X-Provaai-Worker-Token`,
pois o proxy da AWS remove `Authorization`. O servidor exige o mesmo segredo;
isso não concede acesso pelas sessões comuns dos professores.
URLs remotas precisam usar HTTPS; redirecionamentos
não são seguidos com o token. HTTP só é permitido em loopback para testes locais.

## Limites e proteção dos dados

- Ollama trabalha em partes de até duas questões. Groq usa até cinco, com divisão
  adicional se uma requisição não couber. Depois das partes há conferência global
  dos assuntos. Nenhum anexo é cortado para caber silenciosamente no modelo.
- Matéria, conteúdos e fontes continuam prioritários; o perfil apenas orienta
  adaptações. Nome e código do aluno não fazem parte do contexto pedagógico enviado.
- Tarefas e resultados temporários são cifrados com `APP_KEY`. Expiram em duas
  horas e são removidos pelo agendador e pela consulta da fila.
- Há uma tarefa local em execução por vez. A reserva dura 12 minutos; a chamada
  ao modelo tem prazo de 10 minutos. Uma reserva perdida permite mais uma tentativa.
- Cada prova pode aguardar até duas horas/240 retomadas locais. No Groq, são até
  uma hora/30 retomadas, respeitando pausas curtas de cota. Cotas longas não criam
  um ciclo infinito de chamadas.
- O token do conector é administrativo e pode ler as tarefas locais dos professores.
  Ele não deve ser entregue aos usuários do site. Troque-o nos dois ambientes se
  houver suspeita de vazamento. `OLLAMA_ENABLED=false` desativa os endpoints.
- Receber uma resposta do computador não equivale a aprovar a prova: os contratos
  e a revisão pedagógica continuam obrigatórios. Recusas explícitas do provedor
  não são encaminhadas para outra IA para contorná-las.
- O conector não executa comandos recebidos do servidor, não instala modelos e
  não altera arquivos de provas no computador. Só usa o modelo local configurado.

## Diagnóstico

| Situação | O que conferir |
| --- | --- |
| HTTP 404 no conector | Código publicado e `OLLAMA_ENABLED=true` no servidor. |
| HTTP 401 | Mesmo token no servidor e no arquivo privado do computador. |
| Modelo indisponível | Ollama aberto e `ollama list` mostrando `qwen3:4b`. |
| Aguarda IA local | Computador sem suspensão e conector em execução. |
| Etapa lenta | Uso do processador, tamanho dos materiais e quantidade de provas. |
| Resposta recusada na validação | Rever o pedido; não remover as verificações para liberar a prova. |

## Histórico de alterações

### 05/12/2026 — Redução de espera e controle de cotas

A inferência local passou a usar contexto dimensionado entre 8.192 e 32.768
tokens e instruções mais curtas, mantendo fontes e assuntos. Exemplos negativos
são limitados a doze enunciados completos e aproximadamente 2.400 bytes; a
verificação final continua comparando todas as provas anteriores. Campos textuais
obrigatórios não podem ficar vazios no esquema enviado ao modelo local.

Antes de usar o computador, a aplicação aguarda cotas curtas: Gemini recebe no
máximo dez chamadas por minuto por modelo; Groq permite duas retomadas antes
de passar ao Ollama. Isso evita acionar a inferência em CPU por uma pausa breve
da API. O conector registra tokens e duração, sem registrar o conteúdo dos alunos.
Veja [diagnóstico e limites](relatorios/2026-12-05-geracao-cotas-lote.md).

### 05/12/2026

Instalação local do Ollama, inclusão da terceira opção de geração, fila de tarefas
temporárias cifradas, conector por HTTPS e indicação de espera na interface.
Credenciais mantidas fora do Git. Integração ativada manualmente na produção da
AWS em 05/12/2026, sem commit ou push. Migração aplicada, token privado carregado
e conector iniciado no computador. A publicação mantém a ordem Gemini → Groq →
Ollama. Não foi criada outra VM nem contratado serviço adicional.

O primeiro teste público retornou HTTP 401 porque o Nginx da AWS remove o
cabeçalho `Authorization`. O conector passou a usar um cabeçalho exclusivo,
com testes para token correto, incorreto e ausência de credencial. Após o ajuste,
uma tarefa sintética percorreu AWS → computador → AWS e terminou em `done`,
com a resposta esperada `{"ready":true,"sum":5}`. Nenhuma prova de professor foi
criada ou aprovada por esse teste. Saúde pública HTTP 200; consulta da fila sem
credencial HTTP 401. Os nove testes focados de fallback/autenticação e os sete
testes Python passaram.

A imagem manual usa o código local sobre a revisão `c7c144f`. O timer continua
ativo e ignora somente essa revisão já substituída manualmente. Um novo commit
na branch acompanhada, com CI aprovado, retoma o deploy normal. Inclua todos os
arquivos desta integração ao publicar a próxima versão. Veja o registro em
[Migração e publicação](MIGRACAO-LARAVEL.md).

## Medição local em 05/12/2026

Notebook com Intel Core i5-10210U, aproximadamente 32 GB de RAM e Intel UHD
integrada, executando `qwen3:4b` no Ollama 0.40.21. Uma geração sintética de duas
questões (uma objetiva e uma discursiva) levou 267,172 segundos, com 1.721 tokens
de entrada e 391 de saída. A revisão levou 100,968 segundos (1.650 de entrada,
39 de saída). Os testes automatizados da aplicação também estavam em execução
no computador durante a medição; esses tempos não representam uma promessa.

O pedido foi soma/subtração de frações, com dificuldade do perfil em Cálculo 1.
O modelo manteve frações, e as respostas conferidas foram 19/12 e 5/24. A revisão
estruturada confirmou o escopo. O verificador matemático marcou os dois itens
como `needs_review`, preservando a necessidade de conferência do professor.
Pesos retornados pelo modelo são normalizados para totalizar dez pontos na
integração. Esse teste pequeno não comprova qualidade universal em matemática.

O serviço local foi conferido escutando somente em `127.0.0.1:11434`. A integração
na produção foi ativada e conferida pelo teste de conectividade acima. Nenhum
teste real acionou Gemini ou Groq nesta etapa de instalação. O teste de transporte
não substitui a avaliação de qualidade de uma prova completa.
