# Identificação visual dos níveis dos alunos

Adicionei uma bolinha junto ao texto do nível: vermelho para Em desenvolvimento, amarelo para Intermediário e verde para Avançado. Centralizei a associação em `components/student-level.tsx` e os estilos em `resources/css/student-level.css`.

Os cartões de Alunos, a tabela dentro da turma e a prévia de importação usam o mesmo indicador. O nome permanece visível para não depender apenas da cor; a bolinha é decorativa para leitores de tela. A identificação Ativo/Inativo continua independente do nível pedagógico.

No cadastro e na edição, substituí o seletor suspenso por três opções nativas de rádio, todas visíveis com cor e texto. O grupo tem o nome Nível atual, aceita Tab e setas e destaca a opção selecionada. Mantive os valores originais do campo `level` e o padrão Intermediário para novos alunos. Não há migração ou mudança de contrato da API.

## Testes

| Comando | Resultado |
| --- | --- |
| `npm run typecheck` | Aprovado |
| `npm test` | 70 aprovados, zero falhas |
| `npm run build` | Aprovado |
| `node tests/browser/workspace-navigation.mjs` | 25 cenários aprovados, zero falhas |
| `git diff --check` | Aprovado |

Acrescentei três cenários de níveis, nas larguras 1440, 375 e 320 px. Verifiquei cada cor e rótulo no formulário, a troca entre os três níveis, o valor produzido por FormData, salvar e reabrir, a atualização no cartão, navegação por teclado, foco visível, cancelamento sem gravar e criação de aluno avançado com indicador na turma e no diretório. A suíte também cobre a navegação e os formulários existentes.

Usei Node/Playwright e Chrome dos runtimes locais, com `NAVIGATION_SCREENSHOT_DIR=docs/relatorios/2026-12-01-niveis-alunos`. Inspecionei visualmente `niveis-alunos-1440.png`, `niveis-edicao-1440.png` e `niveis-edicao-320.png`. Os testes de níveis usam demonstração em memória; não gravam alunos reais nem comprovam persistência no servidor. A prévia da importação reutiliza o indicador, mas a importação de planilha não foi exercitada nesta rodada.

## Avisos e entrega

O build mantém o aviso de bundle acima de 500 kB (658,53 kB; 192,20 kB gzip). Os testes de PDF mantêm avisos de fonte padrão e indexação, sem falhas. O Git avisa sobre conversão LF/CRLF em dois arquivos, sem erro no diff. Não alterei PHP ou o verificador matemático; suas suítes não foram necessárias.

Prévia em http://127.0.0.1:8871/ — recarregue, escolha Explorar demonstração e abra Alunos. O servidor respondeu HTTP 200 após o build final.

Preservei as alterações visuais anteriores. Tudo permanece local, sem staging, commit, push ou publicação.
