# Correção da recusa do Gemini na geração de provas

Data: 04/12/2026.

## Causa confirmada na produção

Conferi o servidor AWS pelo EC2 Instance Connect. O contêiner de produção estava
executando a revisão `f69a8947aff6d32a185be63bf3299c1c3868d0ca`, correspondente
ao commit disponível no GitHub. Portanto, a falha não era simplesmente ausência
da publicação anterior. O modelo configurado era `gemini-3.5-flash-lite`, com
reserva Groq configurada. Nenhuma credencial foi exibida ou alterada.

Os cinco eventos recentes consultados registravam HTTP 400 na etapa de geração.
Reproduzi a rejeição com um pedido sintético, sem dados dos alunos, usando o
esquema atual para 30 questões, sendo 15 objetivas e 15 discursivas. A API retornou
`INVALID_ARGUMENT`: o esquema produzia estados demais para o serviço processar.
Não era, nessa chamada, chave inválida, limite de uso ou demora na geração.

O esquema combinava limites exatos de comprimento do array de questões com
variantes de questões e restrições internas. Ao retirar somente `minItems` e
`maxItems` desse array externo, a mesma API aceitou o pedido com HTTP 200.
Nesse primeiro teste, limitei a saída a 32 tokens: o término `MAX_TOKENS` era
esperado e serviu apenas para verificar a aceitação do esquema, não uma prova
completa.

## Alterações locais

- Adicionei `GeneratedExamContent::geminiSchema`, que preserva o formato de cada
  questão e retira somente os limites de comprimento do array externo enviado
  ao Gemini. Uma descrição informa a quantidade e a distribuição solicitadas.
- Alterei a chamada do Gemini em `AiService` para utilizar esse esquema. O
  esquema estrito do Groq permanece como antes.
- Mantive a quantidade e a distribuição no contexto e no prompt. A conferência
  local continua obrigatória: não salva 29 ou 31 questões quando foram pedidas
  30, nem aceita distribuição incorreta. A recuperação existente solicita uma
  nova geração à IA dentro de seu orçamento de tempo, sem cortar questões.
- Preservei validação de alternativas, gabaritos, repetição de enunciados,
  escopo da matéria, perfil pedagógico, materiais e verificação matemática.
  Não introduzi banco de perguntas nem geração sem IA.
- Acrescentei cobertura para o esquema Gemini nas distribuições 0/30, 15/15 e
  30/0 e para dois lotes simulados de 30 alunos com 30 questões cada.

Nenhuma rota, configuração de credenciais, migração ou componente visual foi
alterado. Não fiz staging, commit, push ou publicação desta correção.

## Validação com a API real

Executei um teste independente no servidor, usando o esquema corrigido somente
na memória do processo, os prompts reais do projeto e um contexto fictício de
Ciências, Fotossíntese, 7º ano, nível intermediário. O código publicado e os
registros de provas dos professores não foram modificados.

| Etapa | Resultado observado |
| --- | --- |
| Primeira tentativa completa | HTTP 503 em 0,82 s: alta demanda do modelo |
| Nova tentativa, geração completa | HTTP 200, `STOP`, 10,69 s |
| Validação local da resposta real | 30 questões; 15 objetivas e 15 discursivas; alternativas e correspondência dos gabaritos aprovadas pelo `ExamValidator` |
| Revisão pelo Gemini | HTTP 200, `STOP`; `aligned=true`, nenhuma questão fora do assunto, nenhum tópico ausente, perfil preservado |
| Tempo total da tentativa concluída | 15,05 s, incluindo geração e revisão |

Esse teste enviou apenas conteúdo sintético. Não criou prova na conta do
professor, não retomou seu lote de 30 alunos e não constitui um teste de carga de
900 questões contra a API. O tempo observado não é garantia para todos os
conteúdos, anexos ou condições do provedor. A revisão automatizada não substitui
a revisão docente do conteúdo.

## Testes automatizados

- Testes focados: `php artisan test --filter='LargeExamGenerationTest|GeneratedExamContentTest' --no-ansi`:
  **17 aprovados, 1.468 verificações**.
- Suíte completa: `php artisan test -d memory_limit=512M --no-ansi`:
  **146 aprovados, 2.729 verificações, 40,40 segundos**.
- `git diff --check`: aprovado.

Na primeira execução da suíte completa, o PHP local, limitado a 128 MB,
esgotou memória no teste existente de importação de ZIP expandido
(`StudentImportTest`). Reexecutei a suíte inteira com 512 MB somente no processo
de testes; não alterei memória da produção nem removi testes. O resultado final
está em `2026-12-04-correcao-esquema-gemini-tests.txt`.

Os novos testes de lote simulam as respostas HTTP do Gemini, incluindo a recusa
quando o esquema antigo com limites externos é enviado. Cobrem tanto respostas
corretas quanto uma primeira resposta com 31 questões para cada aluno, seguida
de recuperação pela IA. Verificam 30 provas de 30 questões, distribuição 15/15,
900 enunciados distintos nos dados de teste e nenhuma falha no lote. As demais
verificações de segurança e integridade continuam na suíte completa.

## Publicação pendente

A correção está local para revisão e commit do proprietário. Para funcionar no
site, a AWS precisa executar a nova revisão após a validação e a publicação.
Os rascunhos que falharam não são preenchidos automaticamente por este ajuste.
Depois da publicação, é necessário solicitar novamente a geração pelo fluxo do
site. Não apaguei os rascunhos existentes.

A causa específica do HTTP 400 foi reproduzida e resolvida no teste real. Ainda
podem ocorrer falhas externas, como o HTTP 503 observado ou limites do plano do
provedor. Não alterei esses limites, o plano de cobrança ou a política de
validação para forçar o salvamento de provas inválidas.
