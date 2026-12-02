# Identidade visual do Provaai

[Abrir o kit de marca e telas no Figma](https://www.figma.com/design/56btn1bwQAtgCEk3gAi4ef?node-id=6-132)

O arquivo documenta a interface publicada, revisada em 02/12/2026. Os textos, formas, ícones e componentes são editáveis. Os exemplos utilizam dados fictícios; não reproduzem registros de professores em produção.

## Organização do arquivo

| Página | Conteúdo |
| --- | --- |
| 01 · Marca e componentes | Assinatura, paleta, tipografia, voz, mascote, botões, campos e estados de feedback |
| 02 · Desktop · versão publicada | 14 telas e estados de acesso, organização e acompanhamento |
| 03 · Mobile, formulários e estados | 13 telas mobile e 17 formulários e estados de uso |

As telas desktop incluem login por e-mail e código, Minhas turmas, detalhe da turma, Alunos, Provas coletivas e sua listagem por turma, Provas individuais com busca inicial e resultados, Modelos, Sobre, Compartilhamentos, alunos inativos e Área do professor.

Os formulários abrangem criação e edição de turma, cadastro de aluno, preparação coletiva e individual, anexação de modelos, revisão de prova, compartilhamento, download, envio em segundo plano, geração com IA, reativação de aluno, exclusão de turma, validação de login, sessão por inatividade e carregamento de página.

## Cores e fontes

| Uso | Cor |
| --- | --- |
| Ação principal | `#6034D7` |
| Destaque da marca | `#2ADFB8` |
| Texto principal | `#242640` |
| Fundo | `#E7EDFC` |
| Superfície | `#FFFFFF` |
| Borda | `#DCE3F2` |

A fonte de referência é definida em `resources/css/bloub-tokens.css`: Trebuchet MS nos títulos e Segoe UI no corpo. No Figma, usamos Lato e Open Sans como alternativas disponíveis. Essa substituição é exclusiva do arquivo de design.

O mascote vem de `public/bloub`, e os ícones seguem os SVGs usados pela interface. Os componentes de turma incluem as dez opções de ícone e as dez cores definidas no projeto.

## Movimento e comportamento

O kit registra as expressões do mascote e os estados dos controles. O site mantém transições suaves, ativação dos ícones por hover ou foco e respeito à preferência de movimento reduzido. As animações executáveis continuam implementadas no site; o arquivo não é uma reprodução funcional da autenticação, da IA ou dos downloads.

Os percentuais exibidos nos quadros são exemplos de estados do produto. Na aplicação, o progresso da geração é medido pelas etapas concluídas e o download acompanha o preparo e a transferência. Nenhuma tarefa real é executada pelo arquivo de design.

## Interface publicada em 02/12/2026

O kit acompanha a interface publicada. A implementação usa `resources/css/studio.css` após os estilos de base: fundo `#E7EDFC`, ação `#6034D7`, texto `#242640` e superfícies brancas. Os indicadores de turmas usam rosa `#EF83A5`, âmbar `#EFB650`, menta `#58CDB1` e violeta `#8054D1`.

A navegação principal fica no menu lateral. Retiramos a faixa superior com a indicação Demonstração e a etiqueta Área do professor. No celular, mantemos apenas o botão Menu para abrir a navegação, com fechamento por Escape e controle do foco. Meu espaço continua levando ao painel do professor; o modo de demonstração permanece identificado no perfil lateral.

O nível pedagógico aparece com texto e cor: vermelho para Em desenvolvimento, amarelo para Intermediário e verde para Avançado. Cadastro e edição oferecem as três opções por rádio; a faixa do cartão acompanha a escolha. Nível pedagógico e status Ativo/Inativo são informações independentes.

As capas das turmas usam proporção 2,5:1, base reta e cantos superiores arredondados; editor, cartão e página da turma compartilham o recorte. Os filtros Ativas/Inativas/Todas mantêm seleção roxa e suporte ao teclado, sem ícone de confirmação. O painel oferece seletores separados de mês e ano, setas e Mês atual, sem permitir meses futuros e com limite inferior em janeiro de 2000.

Nas listas de alunos cadastrados e acompanhados, a consulta vazia mostra os registros permitidos pelos filtros. A seleção para adicionar alunos a Provas individuais é a exceção: os nomes aparecem somente após digitar. Escolher uma turma sem preencher a busca não revela candidatos; apagar a consulta recolhe os resultados. A lista ocupa toda a largura abaixo dos controles, com altura limitada e adaptação para telas pequenas. A inclusão mantém o aluno na turma de origem.

Mantemos foco visível, rótulos textuais e respeito à preferência de movimento reduzido. O antigo indicador animado de header no kit não representa a navegação atual.

## Revisão e atualização

As telas são referências editáveis, com adaptações de tipografia, e não capturas idênticas de cada combinação possível de dados. Ao alterar uma tela no código, revise o quadro correspondente e os componentes compartilhados.

Na revisão atual, conferimos amostras desktop, mobile, busca, painel e aprovação. Corrigimos a largura dos rótulos, a escala do mascote e a resolução das cores ligadas a variáveis. A navegação antiga ficou arquivada fora das telas atuais.

O arquivo reúne 14 telas e estados desktop, 13 mobile e 17 formulários e estados de uso. O relatório registra as telas atualizadas, os links diretos e os limites da conferência: [Sincronização da versão publicada](relatorios/2026-12-02-figma-versao-publicada.md).
