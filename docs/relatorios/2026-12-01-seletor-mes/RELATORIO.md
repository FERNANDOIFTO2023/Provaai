# Seleção de mês e ano — Área do professor

## Alteração

Substituí o campo nativo `input type="month"` por seletores separados de mês e ano. Mantive o visual restaurado do projeto e concentrei a alteração no filtro de referência.

| Antes | Depois |
| --- | --- |
| Calendário de mês dependente da interface do navegador | Lista de meses por extenso e lista de anos do atual até 2000 |
| Mudança de período concentrada no calendário | Setas junto ao filtro e botão Mês atual |
| Campo único para escolher mês/ano | Rótulos explícitos, foco visível e controles de pelo menos 44 px |

Os controles atualizam os mesmos indicadores e permanecem sincronizados com o calendário. Meses futuros ficam desabilitados. Ao escolher o ano atual enquanto um mês futuro estava selecionado em outro ano, o filtro se ajusta ao mês atual. Preservei janeiro de 2000 como limite inferior, os períodos mensal/trimestral/anual e o fuso de Brasília.

No celular, mês e ano ficam lado a lado e os atalhos ocupam a linha seguinte. Usei seletores HTML para manter suporte nativo ao teclado e às opções de acessibilidade do dispositivo. Nenhuma dependência nova foi instalada.

## Validação

- `npm run typecheck`: aprovado.
- `npm test`: 70 testes aprovados, zero falhas.
- `npm run build`: aprovado.
- `node --experimental-strip-types tests/browser/teacher-dashboard.mjs`: aprovado em 1440, 768, 375 e 320 px, com API simulada.
- Cenário adicional com data fixa em 15/06/2026: julho a dezembro desabilitados; dezembro do ano anterior ajustado para junho ao selecionar 2026.
- `git diff --check`: aprovado.

O teste do navegador verifica seletores, requisições com o mês correto, limite inferior, virada dezembro/janeiro, atalho Mês atual, foco por Tab, sincronização com as setas do calendário, filtros de período, estados de erro/vazio e ausência de transbordamento horizontal. Também preserva a verificação dos anéis animados por visibilidade. Ajustei a expectativa desse teste para calcular a proporção pelos dados do mês, evitando um valor fixo que dependia da data de execução.

Configurei `PLAYWRIGHT_MODULE` e `CHROME_PATH` para os runtimes locais disponíveis e `DASHBOARD_SCREENSHOT_DIR=docs/relatorios/2026-12-01-seletor-mes`. As capturas `seletor-1440.png` e `seletor-320.png` foram inspecionadas visualmente; as demais registram o painel nas quatro larguras.

## Avisos e limites

O build apresenta o aviso existente de bundle acima de 500 kB (principal: 657,05 kB; 191,79 kB gzip). Os testes de PDF emitem avisos de fonte padrão e indexação, mas passaram. Não alterei backend, consultas, banco ou geração de provas; os testes do navegador não usam dados de produção. Não executei testes PHP ou do verificador matemático porque esses módulos não foram modificados.

Prévia local disponível em http://127.0.0.1:8871/: escolha Explorar demonstração e abra Área do professor. O servidor respondeu HTTP 200 após o build final.

As alterações estão locais, sem staging, commit ou publicação.
