# Testes de navegação

## Páginas 403 e 404

Com `npm run build` concluído e o Laravel local em execução, rode
`node tests/browser/http-errors.mjs`. O teste aceita `TEST_ORIGIN`
(padrão: `http://127.0.0.1:8000`), `PLAYWRIGHT_MODULE` e `CHROMIUM_CHANNEL`
(padrão: `chrome`). Confere os códigos HTTP reais, o botão único de retorno
inteiramente visível sem rolagem em sete dimensões (de 320 × 480 a
1440 × 900, incluindo celular na horizontal), movimento reduzido, ausência de erros
JavaScript e as páginas estáticas animadas sem JavaScript. Capturas ficam
na pasta temporária do sistema, em `provaai-http-errors`.

## Importação de alunos

Depois de `npm run build`, execute `node --experimental-strip-types tests/browser/student-import.mjs`
com as variáveis Playwright/Chromium descritas abaixo. Verifica download do modelo,
formato inválido, erros por linha, prévia, troca de turma/arquivo, confirmação única
e atualização da lista em 1440 e 375 pixels. A API é simulada, sem dados reais.
Também cobre importação pelo cartão e pela página de uma turma, destino fixo,
atualização do contador, bloqueio de turma inativa e histórico Voltar/Avançar.
Capturas ficam em `docs/relatorios/2026-11-23-importacao-alunos/`.
O processamento de XLSX e a gravação no banco são exercitados por
`php artisan test --filter=StudentImportTest` usando banco isolado e arquivos reais.

## Modelos e provas individuais

`npm run test:collections` usa os mesmos requisitos de Playwright/navegador
abaixo para conferir as telas de Modelos e Provas individuais em 1440 × 1000
e 375 × 1000. A suíte abre o build real com uma conta inteiramente fictícia e
respostas de API simuladas; não acessa contas ou bancos reais.

Verifica filtros, busca vazia, seleção de padrão, modelo pendente, falha de
processamento, resposta de permissão negada, edição de texto extraído, inclusão
de aluno, totais, revisão de provas, teclado, movimento reduzido e largura do
texto no celular. Capturas são gravadas em
`docs/relatorios/2026-11-13-colecoes/` para inspeção visual.

## Navegação geral

`npm run test:navigation` compila o frontend e abre um navegador isolado,
sem usar a sessão pessoal do navegador. O servidor temporário serve o build
real do aplicativo em uma porta local disponível e é encerrado ao final.

Os testes usam a demonstração com dados fictícios. Nos cenários de demonstração, apenas `/api/auth/session`
e `/api/config` recebem respostas simuladas; chamadas inesperadas à API
fazem o cenário falhar. Os cenários de aprovação autenticada têm respostas
específicas simuladas para os pedidos de gravação e aprovação. Não é necessário iniciar Laravel nem configurar banco,
conta ou IA. Erros JavaScript não tratados também fazem o cenário falhar.

## Requisitos e execução

Além das dependências normais do projeto, disponibilize o pacote Playwright
(validado com 1.62.1) e um navegador Chromium. Se Playwright não estiver
instalado no projeto, `PLAYWRIGHT_MODULE` pode apontar para seu `index.mjs`
com uma URL `file:///...`, como nos testes existentes de prévia de e-mail.
`CHROME_PATH` pode apontar para Chrome ou Edge instalado; sem essa variável,
Playwright usa seu Chromium padrão.

Exemplo PowerShell, ajustando os caminhos da instalação:

```powershell
$env:PLAYWRIGHT_MODULE = 'file:///C:/ferramentas/node_modules/playwright/index.mjs'
$env:CHROME_PATH = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
npm run test:navigation
```

Para repetir um cenário específico, defina `NAVIGATION_TEST_FILTER` com um
trecho de seu nome. Remova a variável para executar a suíte completa.

## Cobertura registrada em 01/12/2026

A última execução de `test:navigation` passou com 31 cenários. Inclui níveis pedagógicos, filtros, busca pelo início do nome, consulta vazia, seleção individual somente após digitar e layout sem rolagem horizontal nas larguras cobertas. Os testes de aprovação autenticada usam respostas de API simuladas; os demais fluxos principais usam demonstração em memória.

Não execute outro build enquanto a suíte estiver aberta: a substituição dos assets pode invalidar a página em teste. Para conferir visualmente, use um servidor de prévia com o build concluído. A prévia em `docs/relatorios/2026-11-30-menu-painel/preview.mjs` oferece somente dados fictícios e não testa banco, login real ou IA.

## Comportamento esperado

- Voltar e Avançar percorrem páginas e a turma selecionada, sem reabrir
  cadastros, revisões ou janelas de progresso já encerradas.
- Cancelar, Fechar e Escape retornam à página onde o formulário foi aberto.
- Salvar uma turma leva aos detalhes; Voltar retorna à lista sem reabrir a edição.
- O histórico não armazena rascunhos de formulários. Ao usar Voltar com um
  formulário aberto, o navegador retorna à página anterior e fecha o formulário.
- Recarregar não restaura um formulário aberto, inclusive em entradas de
  histórico criadas pela versão anterior.
- O menu móvel, os filtros por turma na biblioteca e os campos de histórico
  pertencentes a outros componentes continuam funcionando.
