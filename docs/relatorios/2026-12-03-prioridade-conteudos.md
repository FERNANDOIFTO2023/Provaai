# Prioridade dos conteúdos na geração de provas

## Diagnóstico

A geração já recebia matéria e tópicos e tinha uma instrução geral de prioridade.
Porém, repetir apenas “Matemática” nos dois campos não delimitava quais assuntos
cobrar. O perfil podia fornecer um recorte indevido, como Cálculo 1. Além disso,
a revisão recebia apenas o pedido e as questões, sem o perfil necessário para
conferir esse desvio. Pertencer à mesma matéria não basta para confirmar a
aderência aos conteúdos pretendidos.

Esta análise foi feita no código local. A resposta específica observada em
produção não foi reproduzida nem inspecionada nos registros do provedor.

## Correção

- Matéria, conteúdos e materiais permitidos delimitam o escopo antes de qualquer
  adaptação ao perfil. O complemento externo mantém essa mesma prioridade.
- Dificuldades e critérios podem ajustar linguagem, etapas de apoio e
  complexidade. Não podem introduzir, substituir, omitir ou concentrar assuntos.
- A série da turma é enviada como contexto educacional. O nível de apoio do
  aluno não passa a representar uma série ou disciplina.
- Quando o conteúdo apenas repete a matéria e não há texto de materiais,
  `AssessmentScope` retorna validação no campo `topics`. A comparação ignora
  caixa, acentos, espaços e pontuação. O bloqueio ocorre antes de criar o lote,
  antes de uma nova tentativa e antes da chamada direta ao provedor.
- Com materiais de conteúdo, um pedido amplo pode ser delimitado pelos anexos
  compatíveis com a matéria. O modelo de diagramação não é usado para contornar
  a exigência de conteúdo.
- Quando há dificuldades ou critérios, a revisão recebe esses campos
  pedagógicos, sem nome ou código do aluno. Ela deve confirmar
  `profileScopePreserved: true` e `offProfileScopeQuestions: []`.
  Parecer ausente, inválido, contraditório ou negativo impede salvar as questões.
- A regra é compartilhada pelas provas coletivas e individuais. A validação
  matemática, as fontes, a distribuição de questões e a revisão docente foram
  preservadas. Provas já geradas não são reescritas automaticamente.

O fluxo continua com geração e revisão, sem uma chamada adicional. O contexto
e o parecer ficaram um pouco maiores; isso não representa redução garantida
de tokens. Pedidos indefinidos barrados antes da geração não consomem a API.

## Validação local

Executados com PHP 8.3.35, SQLite em memória, chave efêmera de teste e Python
da `.venv`. O arquivo de ambiente de testes foi criado temporariamente e removido
ao terminar. Os provedores Gemini, Groq e Mistral foram simulados; nenhuma
credencial ou cota de produção foi usada.

| Verificação | Resultado |
| --- | --- |
| `php artisan test --filter='AssessmentScopeTest\|ImportedStudentGenerationTest\|ClassMaterialsTest\|AiTest'` | 46 testes, 635 verificações, aprovados |
| `php artisan test` após a revisão final | 135 testes, 1.286 verificações, aprovados |
| `git diff --check` | Sem erros |

Os novos cenários cobrem:

- matéria repetida nos conteúdos, com diferença de acentos e caixa;
- bloqueio antes da fila, da chamada direta e da nova tentativa, sem criar
  provas adicionais ou disparar requisições;
- provas coletivas e individuais, sem anexos, com anexos restritos e com
  pesquisa externa autorizada;
- o mesmo escopo nas chamadas de geração e revisão, com perfil separado de
  conteúdo e identificação pessoal ausente;
- rejeição de questões de derivadas no cenário de frações quando a auditoria
  aponta desvio, omite o parecer ou retorna um tipo inválido;
- permissão de derivadas quando esse é o conteúdo informado pelo professor;
- geração para alunos importados e preservação das regras de fontes e acesso.

As respostas simuladas verificam o contrato, os dados enviados e os bloqueios
de salvamento. Não comprovam, por si, a qualidade semântica de uma resposta real
do modelo. A conferência automática continua sendo probabilística, e a revisão
do professor permanece necessária antes da aprovação.

## Entrega

Código e documentação atualizados localmente, sem commit, push ou deploy.
Não há migração de banco. A publicação deve incluir os serviços PHP e os
dois prompts, com atualização dos workers que executam a geração.
