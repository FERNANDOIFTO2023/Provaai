# Revisão de design e usabilidade — 30/11/2026

## Parecer

Avaliei a demonstração publicada em https://provaai.vercel.app e conferi os componentes locais relacionados aos problemas encontrados. A identidade visual está boa: roxo e menta, títulos, cartões, ícones e estados selecionados formam um conjunto reconhecível. Eu manteria essa identidade e priorizaria clareza, leitura e acesso às tarefas frequentes.

Esta revisão não implementa mudanças no aplicativo. Os exemplos são propostas com dados fictícios, sem integração com os serviços do projeto.

## Método e limites

Usei as skills ECC Frontend Design Direction, Accessibility e Make Interfaces Feel Better. Inspecionei login, Minhas turmas, detalhes de uma turma, Alunos, Área do professor e Modelos de prova. Abri o perfil de um aluno sem salvar e conferi o fechamento com Escape. O modo demonstração evita acesso aos dados reais dos professores.

Inspecionei a apresentação desktop com viewport solicitado de 1440 × 900 e a lista de alunos com 375 × 812. Na lista mobile, a leitura do DOM confirmou `innerWidth=375` e `documentElement.scrollWidth=375`, sem transbordamento horizontal naquele estado. Capturas de página inteira podem descontar a barra vertical de rolagem.

Não realizei uma auditoria WCAG completa, teste com leitor de tela, medição integral de contrastes, teste de todos os fluxos, geração de provas, envio de anexos ou verificação dos serviços em produção. A área de materiais da demonstração informa que é necessário entrar na conta para anexar; não extrapolei essa observação para a interface autenticada. Estados de erro e carregamento prolongado precisam de avaliação específica posterior. Não certifico acessibilidade ou responsividade global.

## O que está funcionando bem

- Identidade visual consistente, com roxo nas ações e menta em estados de destaque.
- Agrupamento em cartões, títulos reconhecíveis e campos com rótulos.
- Calendário com intensidade e nomes acessíveis que incluem data e quantidade de provas: a informação não depende apenas da cor.
- Painel explica o significado de tokens e diferencia consumo de cobrança.
- Gráfico oferece alternativa textual em “Ver valores do gráfico”.
- Lista de alunos se reorganiza em uma coluna no celular, sem rolagem horizontal no estado examinado.
- Modelo padrão claramente identificado e materiais com informações adicionais recolhidas.

## Melhorias por prioridade

| Prioridade | Evidência atual | Proposta e benefício |
|---|---|---|
| Alta | Em Alunos, os dois blocos de importação aparecem antes da busca e da lista. A posição vertical do título do primeiro aluno foi aproximadamente 1007 px no viewport mobile de 375 × 812. | Um botão “Adicionar alunos” com “Cadastrar novo”, “Trazer de outra turma” e “Importar Excel”. Manter modelo e envio juntos no fluxo de Excel. Exibir busca e lista primeiro. |
| Alta | “Coletivas” é verde nos anéis e roxo nas barras; “Individuais” é amarelo nos anéis e verde nas barras. | Usar cores fixas por tipo em todos os gráficos. Separar tipo (coletiva/individual) de estado (aprovada/em revisão), evitando anéis que misturam categorias sobrepostas. |
| Alta | O diálogo “Perfil do aluno” tem `h2`, mas não tem `aria-label` nem `aria-labelledby`. A abertura levou o foco a “Fechar”; Escape fechou o formulário. | Associar o título ao diálogo com `aria-labelledby` e um identificador único. Depois testar anúncio do nome e retorno de foco com leitor de tela/teclado. Não considerei o título visual suficiente para nomear o diálogo. |
| Média | Menu lateral e menu superior repetem as mesmas áreas em desktop. | Uma navegação principal lateral; no topo, localização e contexto. No celular, um menu com indicação clara da área atual. |
| Média | Total e aprovações se repetem no panorama e no resumo. Aprovação aparece também na barra. | Manter um resumo enxuto e usar o espaço para “Continue de onde parou”, com provas pendentes de revisão. Preservar detalhes de tokens, questões e gráficos em nível secundário. |
| Média | Botões de ações dos alunos têm fonte de 11 px e altura de 35–36 px na amostra mobile. | Aumentar o texto das ações para cerca de 14 px e áreas de toque para 44 px como meta de conforto. Isso é recomendação de usabilidade, não declaração de que 35 px viola automaticamente WCAG. |
| Média | Dentro da turma há uma capa decorativa grande, cinco ações no cabeçalho e várias ações por linha. | Reduzir a capa, destacar “Preparar provas”, agrupar inclusão/importação e mover ações pouco frequentes para “Mais ações” ou para o perfil. Manter textos claros nas ações principais. |

Na revisão de cores e tamanhos, recomendo verificar o contraste computado, incluindo foco e estados: texto comum deve atender à razão aplicável de 4,5:1; alvos mínimos WCAG 2.2 AA são de 24 × 24 CSS px, sujeitos às exceções do critério. A meta de 44 px sugerida acima é mais confortável e não substitui a análise de espaçamento. Referências: [contraste W3C](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) e [tamanho de alvos W3C](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html).

Para animações, eu manteria transições curtas que expliquem abertura, seleção e carregamento, evitando animar cada cartão ou contador sem necessidade. A implementação deve respeitar movimento reduzido. Não fiz teste completo dessa preferência nesta revisão.

## Exemplos

- [Exemplos navegáveis](exemplos.html): alternância entre Alunos e Painel; busca de alunos, filtro por turma, ausência de resultados, expansão do perfil e opções de inclusão. Os controles não cadastram, importam nem geram provas reais.
- [Esquema do painel proposto](exemplo-painel.png): composição ilustrativa original, desenhada pelo script [gerar-esquema.py](gerar-esquema.py), sem editar capturas do sistema. A versão final deve preservar seletores de período, detalhes acessíveis do calendário e demais funções existentes.
- Evidências da versão atual: [painel](painel-desktop.jpg), [alunos desktop](alunos-desktop.jpg), [alunos mobile](alunos-mobile.jpg), [modelos](modelos-desktop.jpg).

## Evidências no código

- `components/teacher-dashboard.tsx`, linhas 15–17: cores dos anéis. `resources/css/teacher-dashboard.css`, linhas 65–66: cores dos tipos nas barras.
- `components/workspace-ui.tsx`, linha 27: diálogo sem associação programática ao título.

## Verificação e resultados

- Navegação somente de leitura no navegador: telas e estados citados acima conferidos; nenhuma gravação de perfil ou consumo de geração.
- Protótipo: buscar “Elisa” retornou 1 resultado; filtrar “8º ano B” retornou 2; buscar “zzz” mostrou a mensagem vazia; expansão/recolhimento do perfil e troca Alunos/Painel funcionaram.
- A captura da prévia local apresentou enquadramento inconsistente: o controle de viewport solicitado não se refletiu no DOM, que informou 746 px. Não usei essas capturas como prova de responsividade do protótipo. Disponibilizei o HTML e um esquema ilustrativo separado; a inspeção mobile de 375 px do site publicado é uma evidência distinta e confirmada.
- `python docs/relatorios/2026-11-30-revisao-design/gerar-esquema.py`: executado com sucesso; imagem conferida visualmente.
- Validação estrutural do HTML, sintaxe JavaScript do exemplo, JSON de evidências e integridade das imagens: conferidas por comando local.
- `check-evidence.js evidencias.json`: não aprova a revisão como entrega de interface, pois acessibilidade e estados não testados permanecem pendentes. O arquivo registra essas pendências sem convertê-las artificialmente em aprovação.
- `git diff --check`: executado sem erros. Verificação adicional de espaços finais nos arquivos novos realizada, pois o diff não inclui arquivos não rastreados.
- As suítes de aplicação não foram executadas nesta tarefa: não houve modificação de React, TypeScript, PHP ou configuração. As mudanças são documentação e exemplos isolados.

Pronto: análise, evidências e propostas para decisão. Pendente: escolher melhorias a implementar e, após implementação, executar os testes de frontend/backend pertinentes. Não fiz staging, commit ou publicação.
