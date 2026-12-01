# Cartão e indicadores do painel do professor

## Cartão conforme a referência

Recriei a composição solicitada: cabeçalho violeta com curva, saudação, frase de apoio, ilustração de Bloub com folha e livros, identificação Meu espaço com iniciais e totais de turmas/alunos. O botão Ir para minhas turmas mantém a navegação real. Os totais continuam vindo do resumo consultado, sem valores fixos.

A ilustração usa o mascote existente e formas CSS, sem novas imagens ou bibliotecas. A arte participa do fluxo para não cobrir a identificação; é decorativa e fica oculta para leitores de tela. Não adicionei foto de perfil. Mantive as animações e a preferência de movimento reduzido.

## Cores dos três indicadores

Adaptei a segunda referência para tons mais intensos, sem pastel: rosa `#ad3863`, âmbar `#95580e` e violeta `#59409b`. Com texto branco, o contraste sobre as cores base é de aproximadamente 5,96:1, 5,71:1 e 7,98:1, respectivamente. A alteração dessas três cores está restrita ao painel. A paleta de quatro indicadores de Minhas turmas permanece como na revisão anterior.

O movimento decorativo curto em CSS permanece, com uma passagem de 3,8 segundos, sem loop. Não alterei a contagem ou a interpretação dos indicadores.

## Validação final

- `npm run typecheck`: aprovado.
- `npm test`: 70 aprovados, zero falhas.
- `npm run build`: aprovado.
- `node --experimental-strip-types tests/browser/teacher-dashboard.mjs`: aprovado em 1440, 768, 375 e 320 px, incluindo calendário, meses/anos, teclado, filtros, movimento reduzido, anéis por visibilidade, erro/repetição, 403, vazio, medição parcial e navegação.
- Acrescentei verificações de carregamento do mascote, identificação abaixo da arte, totais reais da fixture e cores dos três indicadores.
- `git diff --check`: aprovado.

Repeti typecheck, testes, build e navegador depois da alteração final de cores. Usei Node/Playwright e Chrome locais, com `DASHBOARD_SCREENSHOT_DIR=docs/relatorios/2026-12-01-cartao-professor`. Inspecionei o cartão em 1440 e 320 px e os indicadores em desktop. Os arquivos `cartao-professor-*.png` e `indicadores-painel-*.png` registram a implementação em execução; as demais capturas mostram filtros e estados do painel.

## Avisos e entrega

As consultas do navegador são simuladas; não houve uso de dados reais ou alterações em produção. O build mantém aviso de bundle principal acima de 500 kB (659,25 kB; 192,30 kB gzip). Os testes PDF mantêm avisos de fonte e indexação, sem falhas. O Git avisa sobre LF/CRLF em arquivos de alterações anteriores. Não alterei PHP, banco ou verificador matemático, e não executei suas suítes.

Prévia local: http://127.0.0.1:8871/ → Explorar demonstração → Área do professor. Recarregue a página para receber o build novo.

Todas as alterações anteriores permanecem disponíveis. Sem staging, commit, push ou publicação.
