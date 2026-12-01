# Paleta mais luminosa dos indicadores de turmas

Substituí os fundos escuros dos quatro indicadores de Minhas turmas por rosa `#ef83a5`, âmbar `#efb650`, menta `#58cdb1` e violeta `#8054d1`. Os três primeiros usam texto escuro `#30223b`; o violeta mantém texto branco. Isso permite fundos mais luminosos sem comprometer a leitura. Ícones acompanham a cor do texto.

Preservei a paleta específica do painel do professor, os dados, o layout e a animação decorativa curta em CSS. Não adicionei recursos, bibliotecas ou animações contínuas.

## Validação

- `npm run typecheck`: aprovado.
- `npm test`: 70 aprovados, zero falhas.
- `npm run build`: aprovado.
- `node tests/browser/studio-visual.mjs`: aprovado em 1440, 768, 375 e 320 px; 11 telas/estados por largura.
- O teste confere as quatro cores, os textos correspondentes e razão de contraste mínima de 4,5:1 sobre as cores base. Também confirma movimento reduzido, animação de uma passagem e ausência de transbordamento.
- `git diff --check`: aprovado.

As capturas estão nesta pasta, incluindo `indicadores-1440.png`, inspecionada visualmente. Usei Playwright e Chrome locais com `STUDIO_SCREENSHOT_DIR=docs/relatorios/2026-12-01-paleta-turmas`. Testes de navegador em demonstração/API simulada, sem alteração de produção.

O build mantém aviso de bundle acima de 500 kB (659,25 kB; 192,30 kB gzip). Testes PDF mantêm avisos de fonte/indexação, sem falhas. Há avisos LF/CRLF em arquivos de mudanças anteriores. Não alterei backend ou verificador matemático.

Prévia local: http://127.0.0.1:8871/ → Explorar demonstração → Minhas turmas. Recarregue a página. Mantive todas as alterações anteriores, sem staging, commit, push ou publicação.
