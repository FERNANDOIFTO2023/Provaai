# Provas extensas, cotas e reserva local

## Diagnóstico

Uma nova inspeção na AWS confirmou que a correção anterior da revisão já estava
publicada. As falhas seguintes tinham causas adicionais: geração Groq com HTTP
400 (`json_validate_failed`, 34 questões para um pedido de 30) e revisão com HTTP
413. O cabeçalho de uma chamada sintética informou limite de 8.000 tokens por
minuto naquela conta. Esse valor é uma observação do ambiente, não uma cota
universal nem permanente do provedor.

Não foram usadas provas reais no teste sintético da API. A inspeção não alterou
a configuração de produção. A restrição posterior de orçamento mantém os testes
novos em HTTP simulado e no modelo local, sem contratar serviços adicionais.

## Alterações locais

Groq gera provas extensas em partes de até cinco questões. Cada parte preserva
fontes, escopo e distribuição; o conjunto recebe pontuação normalizada. Uma
falha do modo JSON estrito permite uma tentativa em JSON comum, sem retirar as
validações locais. HTTP 413 reduz a parte; não corta anexos ou questões.

A revisão confere partes e, ao final, a cobertura global dos enunciados. Respostas
negativas ou incompletas não liberam provas. HTTP 429 adia a mesma etapa conforme
a espera informada, com limites de tentativas. Checkpoints cifrados preservam
as partes já recebidas e impedem repetir chamadas apenas porque o worker retomou.

Incluída a reserva [Ollama local](../OLLAMA-LOCAL.md), acionada após Gemini e Groq.
O computador consulta a AWS por HTTPS autenticado, sem porta de entrada pública.
O servidor só salva a prova depois de conferir o resultado completo. O prazo
do worker da AWS permanece curto: ele não fica bloqueado aguardando inferência
no notebook.

## Validação e publicação

Testes cobrem ordem dos provedores, cotas, retomada, revisão, isolamento, proteção
do token, reservas expiradas e resposta inválida. O conector tem testes próprios
para HTTPS, recusa de redirecionamento, modelo ausente e reenvio sem repetir a
inferência. Uma geração real com dados fictícios mede o desempenho do notebook.

As alterações foram preparadas localmente, sem commit ou deploy automático.
Os números finais da execução e a medição do modelo local estão registrados no
guia da integração após a conclusão dos testes.


### Resultados executados

- Suíte completa Laravel: 186 testes, 6.754 verificações aprovadas.
- Interface: 75 testes aprovados; TypeScript e build concluídos. O build mantém
  o aviso conhecido de arquivos JavaScript acima de 500 kB.
- Conector Python: seis testes aprovados.
- Geração real local: duas questões em 267,172 segundos; revisão em 100,968
  segundos, com contrato de aderência aprovado. Conferência matemática mantém
  revisão humana. Detalhes e ressalvas no guia Ollama.

Após o ajuste de pontuação e a ampliação dos cenários de falha HTTP, a suíte
focada de geração foi executada novamente: 53 testes, 5.415 verificações aprovadas. Não houve commit, push ou deploy.

### Ativação posterior na AWS, em 05/12/2026

O conjunto foi publicado manualmente, sem commit ou push. O teste de transporte
confirmou a fila AWS → Ollama no computador → AWS. O proxy removia `Authorization`
e causava HTTP 401; um cabeçalho exclusivo autenticado corrigiu o encaminhamento.
Após esse ajuste, nove testes PHP focados e sete testes Python passaram. A saúde
pública permaneceu em HTTP 200 e o acesso à fila sem token em HTTP 401.
Esse teste de conectividade usa dados sintéticos e não comprova a qualidade de
todos os conteúdos gerados. [Registro operacional](../OLLAMA-LOCAL.md).
