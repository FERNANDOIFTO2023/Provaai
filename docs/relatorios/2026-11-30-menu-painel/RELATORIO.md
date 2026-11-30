# Menu principal e painel do professor — 30/11/2026

## Alteração local

Reorganizei o menu em Organização (turmas e alunos), Avaliações (provas coletivas, individuais e modelos) e Colaboração (compartilhamentos). Mantive Meu espaço em destaque, Sobre e a identificação da conta com saída no rodapé. O cabeçalho agora mostra a localização atual, incluindo o nome da turma quando aberta, em vez de repetir todos os destinos do menu lateral.

No celular, mantive o movimento de abertura do menu e acrescentei fundo de proteção, botão de fechamento, fechamento com Escape, bloqueio da rolagem do conteúdo e contenção do foco. O conteúdo principal fica inerte durante a abertura. Ao passar para a largura desktop, o menu móvel fecha e libera a rolagem.

No painel, preservei os três anéis animados, as barras animadas, o calendário, os filtros de período, os detalhes de consumo e a preferência de movimento reduzido. Uniformizei as cores de provas coletivas e individuais entre anéis e barras. Retirei a repetição de total/aprovações do resumo e incluí “Continue de onde parou”, com até três provas reais da conta em rascunho e com questões. O botão Revisar abre o editor existente. A fila considera todas as datas e informa isso, independentemente do período dos indicadores. Provas aprovadas e rascunhos vazios não entram nessa fila.

## Antes e depois

| Antes | Depois |
|---|---|
| Navegação duplicada no topo e na lateral | Menu lateral agrupado e localização no topo |
| Mesma categoria com cores diferentes nos gráficos | Cor consistente para cada tipo de prova |
| Totais repetidos em cartões vizinhos | Resumo com questões/tokens e acesso à revisão |
| Menu móvel sobre o conteúdo sem contenção de foco | Fundo de proteção, Escape, foco contido e conteúdo inerte |

## Testes executados

Usei Node 24 do runtime local e o CLI npm disponível em `C:/Users/R3/.cache/codex-tools/npm/package/bin/npm-cli.js`. Para os testes de navegador, configurei `PLAYWRIGHT_MODULE` com o Playwright instalado no runtime e `CHROME_PATH` com o Chrome local. A API dos testes é simulada.

- `npm run typecheck`: passou sobre o código final.
- `npm test`: 70 testes passaram, nenhuma falha. Reexecutado após o ajuste final de texto/cor.
- `npm run build`: passou sobre o código final.
- `node tests/browser/workspace-navigation.mjs`: 22 testes passaram, nenhuma falha; histórico, formulários, seções e downloads. Depois dessa execução, houve apenas ajuste de singular/plural e cor do percentual, cobertos novamente pela suíte do painel.
- `node --experimental-strip-types tests/browser/teacher-dashboard.mjs`: passou em 1440, 768, 375 e 320 px, incluindo o build final. Conferi calendário, intensidade das cores, filtros, tabela acessível, erro/repetição, estado vazio e ausência de transbordamento horizontal. Acrescentei verificações de consistência de cores, fila de revisão, abertura do editor e teclado do menu móvel.
- `git diff --check`: passou.
- Prévia local: HTTP 200 em `http://127.0.0.1:8871`.
- Inspeção visual das capturas: painel desktop/mobile e menu móvel conferidos.

O build avisa sobre um pacote JavaScript maior que 500 kB. A suíte de PDF emite avisos sobre fonte padrão e indexação de objetos, mas os respectivos testes passaram. Esses avisos não foram corrigidos nesta alteração visual.

## Prévia para revisão

Abra **http://127.0.0.1:8871**, escolha **Explorar demonstração** e depois **Meu espaço / Área do professor**. O servidor está restrito ao computador local e serve o build real com os dados da demonstração. Não conecta ao banco de produção nem faz chamadas aos provedores de IA. Cadastro por e-mail e operações autenticadas não estão disponíveis nesse servidor de prévia.

Para reiniciar a prévia, a partir da raiz do projeto:

```powershell
& 'C:/Users/R3/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node.exe' docs/relatorios/2026-11-30-menu-painel/preview.mjs
```

É necessário gerar novamente o build após futuras alterações. O controle do navegador integrado ficou indisponível por timeout nesta sessão; por isso não confirmei a abertura da aba para o usuário. A disponibilidade HTTP e os testes automatizados locais foram confirmados separadamente.

Capturas com API simulada: [visão desktop](visao-geral-1440.png), [painel mobile](painel-375.png) e [menu mobile](menu-375.png). As imagens são estáticas; a prévia preserva as animações.

## Escopo e entrega

Arquivos de aplicação: `components/workspace-header.tsx`, `components/teacher-workspace.tsx`, `components/teacher-dashboard.tsx`, `resources/css/workspace-header.css` e `resources/css/teacher-dashboard.css`. Teste atualizado: `tests/browser/teacher-dashboard.mjs`.

Não alterei o backend, o banco, os provedores de geração ou a tela de Alunos. A documentação da revisão anterior permanece preservada. Alterações prontas localmente para avaliação do usuário, sem staging, commit, push ou deploy. A aprovação visual do usuário fica pendente.
