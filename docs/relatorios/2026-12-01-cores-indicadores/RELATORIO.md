# Paleta e movimento dos indicadores

Distribuí as cores dos quatro indicadores de turmas nesta sequência:

| Indicador | Fundo | Contraste do branco sobre a cor base |
| --- | --- | --- |
| Turmas criadas | Azul `#294b83` | 8,65:1 |
| Alunos cadastrados | Verde-petróleo `#17645f` | 6,94:1 |
| Perfis personalizados | Terracota `#94492f` | 6,46:1 |
| Provas preparadas | Violeta `#60418a` | 8,01:1 |

O painel do professor usa a mesma sequência nos seus três indicadores. Preservei texto branco, valores e organização dos cartões. As cores dos níveis dos alunos permanecem independentes.

## Movimento e custo

Animei somente os círculos decorativos, por CSS, usando `transform` e `opacity`. Cada círculo faz uma passagem de 3,8 segundos; o último começa com atraso de 0,45 segundo. Não há loop, vídeo, canvas, imagens adicionais, novas dependências ou JavaScript de animação. A decoração não interfere no clique e não move texto ou altera o layout.

A preferência `prefers-reduced-motion` e o controle de movimento existente desativam o efeito. Depois da passagem, não permanece uma animação desses fundos em execução. Isso limita o trabalho adicional, mas não equivale a uma garantia de custo zero em qualquer dispositivo. Não executei benchmark de FPS ou consumo de bateria em hardware móvel.

O bundle JavaScript principal manteve os valores arredondados da versão anterior: 658,53 kB e 192,20 kB gzip. A mudança funcional está restrita ao CSS e ao teste visual.

## Testes

- `npm run typecheck`: aprovado.
- `npm test`: 70 aprovados, zero falhas.
- `npm run build`: aprovado; permanece o aviso existente de bundle acima de 500 kB.
- `node tests/browser/studio-visual.mjs`: aprovado em 1440, 768, 375 e 320 px, cobrindo 11 telas/estados por largura e capturas dos indicadores.
- O teste verifica as quatro cores, ausência de animação com movimento reduzido, duração de 3,8 segundos, uma única iteração, uso exclusivo de transform/opacity nos quadros e término das animações decorativas.
- `git diff --check`: aprovado, com avisos LF/CRLF em arquivos de alterações anteriores.

Usei Playwright e Chrome locais, com `STUDIO_SCREENSHOT_DIR=docs/relatorios/2026-12-01-cores-indicadores`. Inspecionei a captura dos indicadores em desktop. Os testes usam demonstração/API simulada e não modificam produção. Os testes de PDF mantêm avisos de fonte padrão e indexação, sem falhas. Não alterei PHP ou o verificador matemático.

Prévia em http://127.0.0.1:8871/, disponível com resposta HTTP 200. Recarregue e escolha Explorar demonstração; com movimento reduzido desativado no sistema, o efeito aparece ao entrar na tela.

As alterações anteriores foram preservadas. Tudo permanece local, sem staging, commit, push ou publicação.
