# Provaai — visual restaurado e revisado localmente

Recuperei a composição ilustrada anterior usando as imagens fornecidas como referência: fundo azul suave, superfícies brancas, menu claro, ações violetas, banner com Bloub e painel com gráficos centrais e calendário na lateral. Preservei os filtros alinhados de mês e ano e a animação de 2,2 segundos dos anéis por visibilidade.

## Ajustes solicitados

1. Indicadores: substituí os fundos pastéis por violeta escuro `#49347d`, texto branco e decoração discreta. A razão de contraste entre branco e a cor base é aproximadamente 10,14:1. Os valores continuam vindo dos mesmos dados.
2. Turmas: agrupei Status das turmas e busca em um bloco à direita do título. Em telas estreitas, esse bloco quebra em linhas.
3. Banner: o botão anterior só focava o título da lista. Agora Criar nova turma abre o formulário de cadastro, incluindo fechamento por Escape e histórico preservado.
4. Alunos: importações em branco com borda lateral violeta e ícones escuros. Mantive o fundo geral azul para separar os blocos sem usar lavanda pálida nas importações.
5. Provas individuais: acrescentei recuo interno de 24 px no desktop e 20 px no celular, inclusive antes do primeiro ícone. Em 320/375 px, os três indicadores ficam em linhas para preservar leitura.

O tema fica em `resources/css/studio.css`, importado após os estilos existentes. Reorganizei a apresentação do painel e a abertura das turmas. Não adicionei dependências nem alterei banco, autenticação ou geração de questões. O perfil continua sem opção de foto.

## Testes e evidências

| Comando | Resultado |
| --- | --- |
| `npm run typecheck` | Aprovado |
| `npm test` | 70 aprovados, zero falhas |
| `npm run build` | Aprovado |
| `node tests/browser/studio-visual.mjs` | 11 telas/estados em 1440, 768, 375 e 320 px; 44 capturas, sem transbordamento ou erros de execução |
| `node --experimental-strip-types tests/browser/teacher-dashboard.mjs` | Quatro larguras; meses/anos, calendário, teclado, anéis por visibilidade, movimento reduzido, erros 500/403, vazio e consumo parcial |
| `node --experimental-strip-types tests/browser/collections-visual.mjs` | Modelos e provas individuais em 1440 e 375 px; filtros, padrões, erros, teclado, inclusão, revisão e preparação simulada |
| `node tests/browser/workspace-navigation.mjs` | 22 cenários de formulários, navegação Voltar/Avançar e downloads com API simulada |
| `git diff --check` | Aprovado |

Os testes específicos conferem a ação real do banner, filtros de status/busca, cor dos indicadores, fundo branco das importações e distância dos ícones às bordas. Inspecionei as capturas de turmas, alunos, provas individuais e painel no desktop, além de turmas e acesso em 320 px. As capturas nesta pasta e nas subpastas `painel` e `colecoes` são do build real com dados demonstrativos ou APIs simuladas.

Usei os runtimes locais de Node e Playwright, com `CHROME_PATH` apontando para Chrome e as variáveis `DASHBOARD_SCREENSHOT_DIR` e `COLLECTIONS_SCREENSHOT_DIR` apontando para esta pasta. A primeira execução do novo teste visual encontrou uma busca de botão que não considerava o contador de provas no nome acessível; corrigi o seletor do teste e repeti com sucesso nas quatro larguras.

## Limites e avisos

O build mantém o aviso de bundle principal acima de 500 kB: cerca de 657,98 kB (192,05 kB gzip). Os testes de PDF mantêm avisos de fonte padrão e indexação, com sucesso. A verificação visual não equivale a uma auditoria completa de acessibilidade. As respostas 403 são simuladas e não comprovam a autorização do backend. Não executei testes PHP ou do verificador matemático, pois esses módulos não foram alterados.

Prévia: http://127.0.0.1:8871/ — recarregue e escolha Explorar demonstração. O servidor respondeu HTTP 200 após o build. As alterações permanecem apenas locais: sem staging, commit, push ou publicação.
