# Remoção da faixa superior

Data: 01/12/2026

## Alterações

Retirada a faixa superior que exibia Demonstração e ocupava espaço acima do conteúdo. A remoção também vale para a conta autenticada. No celular, um botão Menu independente mantém o acesso à navegação lateral; permanecem os controles de foco, fechamento por Escape e adaptação ao tamanho da tela.

Esta revisão substitui a decisão anterior de manter a identificação da demonstração no cabeçalho, registrada no relatório de filtros e busca de alunos. O modo de demonstração continua disponível pelo login e identificado no perfil lateral.

## Validação

- `npm run typecheck`: aprovado.
- `npm test`: 70 testes aprovados.
- `npm run test:navigation`: 31 cenários aprovados, incluindo navegação em tela pequena.
- `npm run build`: aprovado; permanece o aviso de bundle maior que 500 kB.
- `git diff --check`: aprovado.

Na prévia local, conferidos a ausência da faixa, a abertura do menu e o fechamento por Escape. O servidor de prévia estava desligado e foi reiniciado em `http://127.0.0.1:8871/`. Essa prévia utiliza dados fictícios, sem conexão ao banco ou à IA.

Alterações prontas para revisão local. Sem staging, commit, push ou deploy.
