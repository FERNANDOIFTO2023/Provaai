# Alinhamento dos filtros do painel

Removi o contorno e o título adicional que deixavam o seletor de referência mais alto que Período. Organizei Período, Mês e Ano com rótulos e campos na mesma linha em desktop; as setas e Mês atual seguem a altura dos campos. O intervalo consultado e o fuso de Brasília ficam em uma linha informativa abaixo. Em telas menores, os controles quebram em linhas sem transbordar.

Preservei as listas, limites de datas, atalhos, sincronização com o calendário, foco e nomes acessíveis. O agrupamento Mês de referência continua disponível para leitores de tela. Não alterei dados, API ou animações do painel.

## Validação

- `npm run typecheck`: aprovado.
- `npm test`: 70 aprovados, zero falhas.
- `npm run build`: aprovado.
- `node --experimental-strip-types tests/browser/teacher-dashboard.mjs`: aprovado em 1440, 768, 375 e 320 px, além do cenário de meses futuros com data controlada.
- `git diff --check`: aprovado.

Acrescentei verificações de alinhamento vertical no desktop, altura uniforme dos campos, mês/ano na mesma linha e intervalo abaixo dos atalhos. Os testes existentes verificam teclado, limites, mudança de ano, requisições, calendário, períodos, animações, erro, vazio e navegação. As APIs são simuladas; não houve alteração de dados de produção.

Usei os runtimes locais de Node/Playwright e Chrome, com `DASHBOARD_SCREENSHOT_DIR=docs/relatorios/2026-12-01-filtros-alinhados`. Inspecionei as capturas `filtros-1440.png`, `filtros-768.png` e `filtros-375.png` para conferir o conjunto dos controles, além das verificações automatizadas.

O build mantém o aviso de bundle acima de 500 kB (657,11 kB; 191,79 kB gzip). Os testes de PDF mantêm avisos de fonte e indexação, sem falhas. PHP e verificador matemático não foram alterados e suas suítes não foram executadas.

Alterações locais, sem staging, commit ou publicação. Prévia em http://127.0.0.1:8871/, via Explorar demonstração → Área do professor.
