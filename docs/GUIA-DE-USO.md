# Guia de uso do Provaai

Atualizado em 06/12/2026. Descreve a versão local do código; a publicação depende do fluxo de entrega do projeto.

## Navegar

A navegação principal fica no menu lateral. Retiramos a faixa superior com a indicação Demonstração e a etiqueta Área do professor. No celular, mantemos apenas o botão Menu para abrir a navegação, com fechamento por Escape e controle do foco. Meu espaço continua levando ao painel do professor; o modo de demonstração permanece identificado no perfil lateral.

## Encontrar alunos

A busca compara o início do nome completo, sem distinguir acentos, maiúsculas ou espaços excedentes. Digitar “a” encontra Ana e outros nomes iniciados por essa letra; sobrenome isolado, código e matéria não substituem a busca pelo início do nome. Os filtros de turma e status continuam aplicados.

Nas listas de alunos cadastrados e acompanhados, a consulta vazia mostra os registros permitidos pelos filtros. A seleção para adicionar alunos a Provas individuais é a exceção: os nomes aparecem somente após digitar. Escolher uma turma sem preencher a busca não revela candidatos; apagar a consulta recolhe os resultados. A lista ocupa toda a largura abaixo dos controles, com altura limitada e adaptação para telas pequenas. A inclusão mantém o aluno na turma de origem.

## Entender níveis e status

O nível pedagógico aparece com texto e cor: vermelho para Em desenvolvimento, amarelo para Intermediário e verde para Avançado. Cadastro e edição oferecem as três opções por rádio; a faixa do cartão acompanha a escolha. Nível pedagógico e status Ativo/Inativo são informações independentes.

Retirar um aluno da turma torna seu cadastro inativo. Em Alunos inativos, o professor pode reativá-lo e escolher a turma de destino. Adicionar a Provas individuais não retira o aluno da turma. Importar aluno cadastrado cria uma cópia independente, com novo ID e código, preservando o original.

## Organizar turmas e períodos

As capas das turmas usam proporção 2,5:1, base reta e cantos superiores arredondados; editor, cartão e página da turma compartilham o recorte. Os filtros Ativas/Inativas/Todas mantêm seleção roxa e suporte ao teclado, sem ícone de confirmação. O painel oferece seletores separados de mês e ano, setas e Mês atual, sem permitir meses futuros e com limite inferior em janeiro de 2000.

## Preparar e baixar avaliações

1. Cadastre a turma e seus alunos, ou importe os cadastros.
2. Escolha o modelo da prova e, se necessário, anexe materiais à turma.
3. Prepare a avaliação coletiva ou inclua um aluno em Provas individuais. Informe matéria, conteúdos e divisão entre questões objetivas e discursivas.
4. Acompanhe a geração em segundo plano. Revise conteúdo, respostas e fórmulas antes de aprovar.
5. Após a confirmação de aprovação, use a tela de downloads para PDF, DOCX ou gabarito. A preparação antecipada não precisa terminar para os botões aparecerem. Uma edição exige nova aprovação.

O título interno organiza as provas no site e não é acrescentado à prova do aluno. O cabeçalho do modelo aparece somente na primeira página. Durante o download, é possível continuar navegando; outras gerações e downloads ficam bloqueados até a conclusão.

### Filtrar e selecionar dentro das pastas

Em Provas coletivas, abra a turma e a pasta da data desejada. Cada pasta oferece busca por aluno, código ou título, filtro de situação e sua própria seleção, incluindo rascunhos. **Selecionar todas desta pasta** marca apenas as provas visíveis daquela data; o botão Baixar usa somente essa seleção, mesmo que outra pasta também tenha provas marcadas. O download só fica disponível quando todas as selecionadas estiverem aprovadas. Com várias provas, o download é um ZIP. PDF e DOCX são escolhidos dentro da pasta.

Os filtros acima das pastas continuam disponíveis para pesquisar em toda a turma. Alterar um filtro retira da seleção as provas que deixam de aparecer. As datas seguem o horário de Brasília.

### Excluir uma prova

Para excluir várias provas antes de revisar, abra uma pasta, escolha **Em revisão** no filtro e marque as provas desejadas ou **Selecionar todas desta pasta**. Clique em **Excluir selecionadas**, confira a quantidade e a lista de provas e digite **Excluir** ou **excluir**. Somente as selecionadas daquela pasta são removidas. Se qualquer item estiver indisponível ou em geração, nenhuma prova do pedido será excluída; atualize a lista e tente novamente.

Use a lixeira ao lado de Revisar, nas provas coletivas ou no histórico de provas individuais. Confira o título e o aluno, digite **Excluir** ou **excluir** e confirme. O botão fica desabilitado enquanto a palavra não estiver correta; cancelar ou abrir outra prova exige uma nova confirmação.

A exclusão é definitiva e remove apenas aquela prova. O aluno, a turma e as demais provas permanecem. A última prova excluída de uma data faz a pasta desaparecer. Durante geração ou download, aguarde a conclusão antes de excluir. Se houver erro, a prova permanece na lista para nova tentativa. Arquivos já baixados no computador não são apagados.

### Matéria, conteúdos e perfil do aluno

Matéria e conteúdos definem os assuntos da avaliação. Os materiais de conteúdo
da turma delimitam as fontes conforme a opção de complemento externo. O modelo
de prova orienta o formato, não substitui esses materiais.

A dificuldade e os critérios do aluno são complementares: ajustam linguagem,
apoio e complexidade dentro dos assuntos pedidos. Por exemplo, uma dificuldade
em Cálculo 1 não transforma uma avaliação de frações e porcentagens em uma
prova de derivadas. Quando derivadas são o conteúdo solicitado, a dificuldade
pode orientar mais apoio nas questões desse conteúdo.

Sem materiais, preencher matéria e conteúdo apenas com “Matemática” pede
mais detalhes antes da geração, sem consumir a API. Informe, por exemplo,
“Frações e porcentagens”. Com materiais de conteúdo anexados, eles podem
delimitar o assunto dentro da matéria. Uma prova cuja revisão identifique
desvio pelo perfil não tem as questões salvas; o rascunho permanece disponível.

### Como conferir a personalização

A personalização deve aparecer no apoio, na linguagem, na complexidade e nas tarefas, mantendo os conteúdos solicitados. Trocar somente números, nomes ou a ordem das alternativas não é suficiente. A geração compara referências de outras provas da turma e confere a adaptação ao perfil durante a revisão automática. Necessidades sem relação com a matéria são ignoradas. Se o cadastro trouxer critérios específicos, como instruções curtas ou resolução em etapas, a IA terá orientações mais claras para adaptar a avaliação.

Essa conferência não garante que todas as questões sejam semanticamente exclusivas. Os alunos estudam os mesmos conteúdos e podem compartilhar habilidades; confira se as tarefas e o apoio são adequados a cada um. Provas antigas não são reescritas por essa mudança, e a revisão do professor continua necessária.

### Quando a geração precisa de recuperação

Com a reserva Groq configurada no servidor, falhas técnicas do Gemini passam
a etapa para o provedor reserva. Uma revisão incompleta é refeita sobre as
mesmas questões. Se a revisão identificar conteúdo fora do pedido, o Groq pode
refazer a prova uma vez, mantendo matéria, tópicos, fontes e distribuição;
as novas questões também passam pela revisão.

Essa recuperação acontece na fila, sem precisar iniciar outra geração. Se os
dois provedores falharem, faltar tempo ou a nova prova não passar na conferência,
o rascunho permanece vazio e o lote segue para os próximos alunos. O aviso
distingue revisão incompleta de conteúdo reprovado. A aprovação do professor
continua obrigatória antes do download.

Veja também [modelos e arquivos](PDF-E-ARQUIVOS.md), [verificação matemática](VERIFICACAO-MATEMATICA.md) e [índice da documentação](README.md).


## Quando a geração aguarda a IA

Ao atingir uma cota temporária, o Provaai pode aguardar e retomar a mesma prova, preservando as partes recebidas. Se a reserva Ollama estiver habilitada, a interface informa que aguarda a IA de reserva. Nesse caso, o computador responsável pelo conector precisa permanecer ligado, sem suspensão e conectado. Você pode continuar navegando, mas não iniciar outro lote simultâneo. A espera tem limite; provedores indisponíveis não garantem conclusão automática. Nenhuma prova parcial é liberada para download.
