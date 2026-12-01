# Filtros e busca de alunos

Data: 01/12/2026

## Alterações

- Retirado o ícone de confirmação dos filtros de turmas. A seleção roxa, os rótulos, o foco e o comportamento dos radios permanecem.
- Removida a etiqueta Área do professor do cabeçalho da conta. O menu móvel e o acesso ao painel pelo menu lateral permanecem. A prévia continua identificada como Demonstração.
- Busca pelo início do nome completo em Alunos, dentro da turma, na seleção e no acompanhamento individual e na importação de aluno cadastrado. A comparação ignora caixa, acentos e espaços excedentes. Código, matéria e sobrenome isolado deixam de produzir correspondências nessas buscas por nome; os filtros de turma e status permanecem independentes.
- Uma consulta vazia mostra todos os alunos nas listas de cadastrados e acompanhados, respeitando os filtros. Na seleção para adicionar alunos a Provas individuais, os nomes só aparecem ao digitar o início do nome; escolher uma turma, por si só, não os revela. Apagar a busca recolhe os resultados. Alunos já incluídos continuam separados dos candidatos.
- Os resultados dessa seleção ficam abaixo da apresentação e dos controles, ocupando toda a largura interna do painel. A lista tem altura máxima responsiva e controles que podem quebrar linha em telas estreitas, sem cortar resultados após 20 alunos.

## Validação

`npm run typecheck`, `npm test` (70 testes), `npm run test:navigation` (31 cenários) e `npm run build` concluíram sem falhas. `git diff --check` passou. O build mantém o aviso de bundle maior que 500 kB. Os cenários novos verificam seleção vazia, filtro de turma sem consulta, ausência de resultados, limpeza da busca, largura do painel e ausência de rolagem horizontal em 1440, 375 e 320 px.

Os testes verificam busca desde a primeira letra, nomes com acentos, correspondência exclusiva pelo início, limpeza da consulta, turma, status e participação em provas individuais. A revisão dos componentes manteve estado derivado no render, entradas controladas, chaves estáveis e nomes acessíveis, conforme a revisão de boas práticas React.

A prévia local usa o build atual com dados fictícios, sem banco ou provedores de IA. Aberta no Chrome em `http://127.0.0.1:8871/`: o diretório mostrou sete alunos, a consulta “a” mostrou somente Ana Clara e apagar o texto restaurou os sete. Na seleção individual, foi conferido o estado inicial sem nomes, o resultado de “a” na largura do painel e seu recolhimento ao limpar a busca. A aba foi deixada aberta em Provas individuais.

A primeira execução de navegação teve uma página vazia durante uma compilação concorrente que substituiu os assets. A suíte foi repetida sem outro build em paralelo para verificar o resultado final.

Sem alterações no backend, banco ou produção. Sem staging, commit, push ou deploy.
