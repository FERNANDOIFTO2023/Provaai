# Sincronização do site publicado com o Figma

Registro: 02/12/2026. Estado: telas atualizadas no Figma e documentação revisada.

## Referência

Atualizamos o [kit de marca e telas](https://www.figma.com/design/56btn1bwQAtgCEk3gAi4ef) a partir do [Provaai publicado](https://provaai.vercel.app/), com camadas editáveis, componentes reutilizáveis e quadros organizados por dispositivo e fluxo.

A inspeção utilizou o modo demonstração, com dados fictícios. Foram lidas as telas de turmas, alunos, provas coletivas, pastas por dia, revisão, provas individuais, modelos, Área do professor, Sobre e Compartilhamentos. Não foram geradas provas, enviados convites, gravados alunos ou consumidos serviços de IA.

O HTML publicado referenciava `app-DDdYe-4f.js` e `app-B3mIHOL5.css`, os mesmos nomes de assets no manifesto local conferido. Essa correspondência identifica a referência de interface desta inspeção; não comprova igualdade entre configurações de servidor.

## Diferenças observadas

| Área | Referência publicada a reproduzir |
| --- | --- |
| Navegação | Menu lateral por Organização, Avaliações e Colaboração; Meu espaço; Sobre; perfil. Sem faixa superior de demonstração. |
| Turmas | Banner violeta com mascote, indicadores rosa/âmbar/menta/violeta, filtros sem marca de confirmação e edição no cartão. |
| Alunos | Dois blocos de importação, busca pelo início do nome, filtros de turma/status e faixa colorida do nível. |
| Provas coletivas | Organização por turma e pastas por data; revisão acessível dentro da pasta. |
| Provas individuais | Indicadores, busca inicialmente sem nomes, filtro de turma e acompanhamento separado. |
| Modelos | Resumo do padrão, filtros Todos/PDF/Word, busca e cartões com prévia. |
| Área do professor | Período, mês e ano separados, revisões pendentes, panorama, calendário e consumo. Dados da demonstração explicitamente ilustrativos. |
| Sobre | Explicações de turmas/alunos, apoio da IA, impressão e tecnologias; substitui Ajustes. |
| Compartilhamentos | Filtro recebidos/enviados e estado vazio da demonstração. |

## Arquivo de destino

- Página `0:1`: marca, mascotes, botões, campos, ícones e variáveis locais; paleta e nota de referência atualizadas.
- Página `6:269`: **02 · Desktop · versão publicada**, com 14 telas e estados.
- Página `6:270`: **03 · Mobile, formulários e estados**, com 13 telas mobile e 17 formulários e estados.

Reutilizamos a marca horizontal, as expressões do mascote, os botões, campos, indicadores de status e ícones. Acrescentamos componentes de navegação, resumo, alunos, resultados de busca, calendário e atividade. As cores e os raios usam variáveis locais. O kit usa Lato e Open Sans; o site mantém Trebuchet MS e Segoe UI.

## Telas e estados atualizados

- [Minhas turmas](https://www.figma.com/design/56btn1bwQAtgCEk3gAi4ef?node-id=7-712): banner violeta, indicadores coloridos, filtros e edição dos cartões.
- [Alunos](https://www.figma.com/design/56btn1bwQAtgCEk3gAi4ef?node-id=7-1086): importação, busca, situação e perfis.
- [Provas individuais](https://www.figma.com/design/56btn1bwQAtgCEk3gAi4ef?node-id=7-1461): busca inicial sem nomes e acompanhamento separado.
- [Resultados da busca](https://www.figma.com/design/56btn1bwQAtgCEk3gAi4ef?node-id=34-1792): lista abaixo dos controles, ocupando a largura disponível.
- [Área do professor](https://www.figma.com/design/56btn1bwQAtgCEk3gAi4ef?node-id=34-1378): filtros de período, revisões pendentes, gráficos, resumo, consumo e calendário.
- [Provas individuais no celular](https://www.figma.com/design/56btn1bwQAtgCEk3gAi4ef?node-id=8-267) e [menu aberto](https://www.figma.com/design/56btn1bwQAtgCEk3gAi4ef?node-id=39-2476).
- [Prova aprovada](https://www.figma.com/design/56btn1bwQAtgCEk3gAi4ef?node-id=35-545): estado separado da revisão, com PDF, DOCX e gabarito disponíveis.
- Modelos, Sobre e Compartilhamentos com a organização atual. Navegação superior antiga retirada das telas; componentes históricos mantidos fora dos quadros atuais.

## Conferência e limites

Conferimos amostras desktop, mobile, busca, painel e aprovação por renderização no Figma. Corrigimos quebra de rótulos, escala do mascote, faixa do nível pedagógico, estado de aprovação e cores de fundo que estavam sendo renderizadas em preto nos aliases das variáveis. Os textos, controles, vetores e gráficos permanecem editáveis; as telas atuais não são imagens achatadas.

O kit representa os principais fluxos e estados, com adaptações de tipografia e dados de demonstração. Não reproduz cada combinação de registros, nem executa autenticação, geração de provas ou downloads. A conferência visual foi feita por amostragem, não em todas as combinações de estado e largura.

Revisados os links locais e executado `git diff --check`. Sem alterações no código funcional, banco ou infraestrutura. As mudanças de documentação permanecem locais, sem staging, commit, push ou deploy.

## Redação da documentação

Padronizamos a redação dos guias e relatórios em linguagem direta, preservando evidências, pendências, nomes técnicos e responsabilidades do professor no uso do produto. A especificação acadêmica e suas duas cópias PDF receberam a mesma revisão.

## Validação final

- Figma: 14 quadros desktop, 13 mobile e 17 formulários e estados; sem sobreposição entre os quadros de cada página. Conferência visual por amostragem, incluindo a tela compacta de download aprovado e a busca mobile com resultado.
- PDF acadêmico: 19 páginas. A comparação por pixels confirmou a capa idêntica à versão anterior, e as duas cópias são binariamente iguais. Conferidas a grade de páginas, a nova linha do histórico e a seção de definição do projeto.
- Links: 197 referências locais válidas. Dois caminhos de funções removidas do Supabase passaram a ser identificados como referências históricas no relatório do legado.
- Redação: busca no código funcional sem as expressões de solicitação revisadas; removidas essas formulações dos guias, relatórios e PDF. Mantidas referências técnicas a usuários, autores e ao professor responsável.
- Reprodução do PDF: `python docs/tools/render-specification.py --font-regular C:/Windows/Fonts/times.ttf --font-bold C:/Windows/Fonts/timesbd.ttf --table-font-regular C:/Windows/Fonts/arial.ttf --table-font-bold C:/Windows/Fonts/arialbd.ttf`.
- `git diff --check`: aprovado. As suítes funcionais não foram repetidas, pois esta revisão altera apenas documentação e o arquivo de design.
