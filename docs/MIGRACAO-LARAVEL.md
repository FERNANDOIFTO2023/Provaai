# Migração para Laravel

## Estado em 11/11/2026

Backend migrado para Laravel 13/PHP 8.3+, com React/Vite na apresentação. Next.js, SDK Supabase no navegador e Edge Functions deixaram o runtime. Login, negócio, Eloquent, IA, compartilhamento, filas e arquivos são controlados pelo Laravel. Node permanece apenas como conversor.

Os testes cobrem autenticação, isolamento entre professores, cópias, geração com IA simulada, filas, documentos e transferência de dados. O GitHub Actions também constrói a imagem Docker de produção, migra um schema PostgreSQL temporário, abre a aplicação, importa um usuário fictício e extrai o cabeçalho de um modelo PDF. A homologação roda na AWS com PostgreSQL. O Gemini gerou provas coletivas e individuais, e o Gmail autenticou o remetente. Um código solicitado pelo login de homologação chegou à caixa de entrada do Gmail usado como remetente. A importação e a restauração de uma cópia dos dados reais passaram na AWS.

A produção e a homologação da AWS usam bancos, volumes de documentos e chaves de sessão próprios. O SQLite local é independente desses ambientes.

## Histórico de alterações

### 06/12/2026 — Comparação entre provas e conferência de lotes

A comparação ainda dependia da igualdade literal dos campos de matéria e tópicos, escolhia somente uma referência próxima para a revisão e não reservava a turma durante gerações concorrentes. A triagem local também não tratava mudanças editoriais nem cópias numéricas dentro da própria prova. Esses caminhos foram reproduzidos em testes; não constituem, por si só, diagnóstico de cada repetição já salva em produção.

Matéria e tópicos agora são normalizados para consulta ao histórico, mantendo o isolamento por conta, turma e conteúdo. A comparação local preserva operadores e negações, mas ignora diferenças editoriais e o comando inicial explique/descreva. A revisão recebe até três referências distintas por posição, dentro do mesmo orçamento de 12.000 caracteres. Uma reserva por turma impede duas gerações de compararem simultaneamente o mesmo histórico incompleto. Checkpoints usam `diversity-v2`; os limites de chamadas e a escolha dos provedores permanecem iguais.

O comando administrativo `provaai:audit-diversity` confere provas salvas sem alterações ou chamadas de IA. Mostra contagens e posições, sem nomes de alunos ou enunciados, separando cópias locais de candidatos à avaliação semântica. Testes verificam que o diagnóstico preserva os registros.

Validação local: 124 testes passaram, com 1.441 asserções, cobrindo comparação, concorrência, contexto, recuperação de provedores, cadência, materiais e preparação de lotes. As respostas de IA são simuladas. Três integrações que exigem Node/Python no contêiner PHP ficaram fora desta rodada (notação matemática, resposta objetiva de matemática e leitura real de PDF/Word). Nenhum arquivo da interface foi alterado; não houve nova chamada real ao Gemini para medir a qualidade das provas.

A interface publicada contém a atualização anterior e o CI do commit `6019db4` terminou com sucesso. A conferência dos exemplos reais ficou pendente porque a sessão do site expirou e o SSH não respondeu. Esta alteração permanece local, sem commit, push ou deploy; não modifica nem regenera provas já preenchidas. A revisão docente continua necessária para avaliar equivalência pedagógica que a triagem textual não identifica.

### 06/12/2026 — Diversidade e adaptação das questões

A verificação anterior bloqueava repetições textuais, enquanto a revisão do perfil verificava somente desvio de conteúdo. Isso permitia questões parecidas e avaliações com pouca adaptação observável. A comparação também dependia do título nas provas coletivas e do aluno nas individuais.

Adicionada triagem de cópias numéricas e comparação de referências da mesma turma, matéria e tópicos, sem depender do título. A revisão existente passou a exigir parecer de diversidade e adequação ao perfil, preservando a prioridade dos conteúdos e materiais. Prompts orientam tarefas distintas e apoio pedagógico observável; variação apenas cosmética não basta. O fluxo em partes agrega os novos campos, e checkpoints antigos não são reutilizados. Sem nova chamada obrigatória de revisão; correções ainda respeitam cotas, prazos e limites de recuperação.

Validação local com provas e respostas simuladas, sem alterar as trinta provas já salvas, credenciais ou configuração de produção. A conferência não promete exclusividade semântica absoluta e não substitui revisão docente. Alteração local, sem commit, push ou deploy.

Passaram 126 testes focados, com 6.372 asserções, incluindo lotes de trinta alunos, recuperação Gemini, reserva Groq/Ollama, materiais e contratos de revisão. Checagem TypeScript e build concluídos. Três testes de integração de cálculo e leitura real de documentos não passaram no contêiner PHP isolado, que não dispõe dos executáveis Python/Node; ficaram fora dessa rodada focada. Esses três precisam de nova execução no ambiente completo de CI. Não houve chamada real aos provedores para medir a qualidade pedagógica desta alteração.

### 06/12/2026 — Exclusão em lote antes da revisão

A seleção dentro das pastas passou a incluir provas em revisão. O botão **Excluir selecionadas** abre a lista e a quantidade de provas, exigindo **Excluir** ou **excluir** antes de confirmar. A seleção continua limitada à pasta e aos filtros atuais. Downloads permanecem bloqueados quando houver rascunhos selecionados.

A API valida todos os identificadores e permissões antes de excluir, em uma única transação. Prova inexistente, pertencente a outra conta ou em geração impede a operação inteira. Testes locais cobrem exclusão múltipla, confirmação, preservação dos itens não selecionados e liberação de reservas após falha. Prévia local atualizada com dados fictícios. Sem commit, push ou deploy.

### 06/12/2026 — Seleção por data e exclusão de provas

A seleção geral das provas coletivas foi substituída por controles dentro de cada pasta diária. Busca por aluno, código ou título, filtro de situação, seleção de aprovadas e formato de download pertencem àquela data. O ZIP não inclui provas de outras pastas, mesmo quando elas também estão selecionadas. Filtros gerais da turma continuam disponíveis.

Adicionada exclusão individual nas provas coletivas e no histórico de provas individuais. A confirmação apresenta título e aluno e exige digitar **Excluir** ou **excluir**, tanto na interface quanto na validação da API. A operação preserva turma, aluno e demais provas. Geração ativa impede exclusão; na interface, downloads em andamento também bloqueiam a ação. Erros mantêm a prova e a seleção para nova tentativa, e pastas vazias deixam de aparecer.

Verificação local com testes de API e de navegador para PDF/DOCX em desktop e celular, checagem de tipos e build. Nenhuma prova real foi excluída nos testes. Alteração local, sem migração de banco, commit, push ou deploy.

### 06/12/2026 — Recuperação exclusiva pelo Gemini

O controle de cadência já limitava as chamadas, mas a rejeição de conteúdo ainda
acionava Groq e Ollama. Adicionado `GEMINI_ONLY`: a geração, as correções e a
revisão permanecem no Gemini. HTTP 429 mantém a etapa em espera, inclusive
quando o provedor informa mais de cinco minutos. Falhas transitórias e respostas
inválidas têm retomadas limitadas; as validações de conteúdo continuam obrigatórias.
Uma cota diária identificada informa a necessidade de aguardar renovação.

Validação em PHP 8.3: 69 testes e 5.515 asserções, incluindo cadência, recuperação,
preservação de rascunhos e retomada administrativa. As APIs foram simuladas nos
testes. A imagem `provaai-producao:gemini-only-20261206` foi publicada manualmente
com os três arquivos conferidos por SHA-256. Banco e ambiente copiados para
`/opt/provaai-manual/gemini-only-backup-20261206` antes da ativação.

Às 04h44min38s de Brasília, 24 provas já estavam preenchidas. Seus conteúdos
permaneceram idênticos na retomada; os seis rascunhos vazios voltaram à fila com
Gemini exclusivo e dez chamadas por minuto. Saúde pública HTTP 200 após a troca.
Sem commit ou push; resultados finais do lote no
[registro operacional](relatorios/2026-12-05-geracao-cotas-lote.md).

Conferência final às 12h48 de Brasília: trinta provas preenchidas e validadas
estruturalmente, zero falhas finais, nenhuma tarefa local pendente. As seis
pendências terminaram usando somente Gemini; a última chamada ocorreu às
04h49min51s. Uma resposta HTTP 503 foi recuperada sem trocar de provedor.

### 06/12/2026 — Retomada pelo Gemini e substituição de questões repetidas

A continuidade do provedor nos checkpoints mantinha o Ollama nas provas já
iniciadas. Uma retomada confirmou resposta HTTP 200 do Gemini, mas a detecção
de enunciados repetidos acionava as reservas. A geração passou a substituir
primeiro somente essas questões pelo Gemini, preservando tipos e pontuação.
O contexto de uma recuperação completa também passou a persistir nas pausas
por cota, evitando nova rejeição da resposta original a cada retomada.

Setenta testes passaram, com 650 asserções. Publicação manual sobre `89f18cd`,
sem commit ou push, na imagem `provaai-producao:gemini-repair-20261205`.
Backup do banco, configuração e registros em
`/opt/provaai-manual/gemini-repair-backup-20261206`. Arquivo publicado conferido
por SHA-256, serviços em execução e saúde HTTP 200. O lote anterior terminou
com quinze provas preenchidas e quinze falhas; somente os quinze rascunhos
vazios foram retomados. Os hashes dos conteúdos já preenchidos não mudaram.

Na verificação real às 04h26 de Brasília, duas provas adicionais foram geradas
e revisadas pelo Gemini, sem novas falhas. O lote ficou com dezessete provas
preenchidas e treze pendentes; o controle de dez chamadas por minuto permaneceu
ativo. A troca manual não cria commit e continua protegida contra a reaplicação
da mesma revisão pelo timer.

### 05/12/2026 — Cadência das APIs e recuperação do lote

Diagnóstico de cotas e respostas inválidas na geração de trinta provas. A primeira
recuperação preservou quatro provas preenchidas e retomou os rascunhos. Foram
reduzidos os exemplos negativos enviados ao Groq/Ollama e a janela de contexto
local passou a acompanhar o tamanho do pedido. Na atualização seguinte, Gemini
passou a usar dez chamadas por minuto, com espera compartilhada no banco,
preservação de etapas e tratamento separado de cota diária. Acrescentados
feedback específico de repetições e exigência de campos locais não vazios.

Publicação manual sobre `89e8fda`, sem commit ou push. Imagem ativa
`provaai-producao:pacing-20261205`; cópia de segurança do banco, configuração e
registros em `/opt/provaai-manual/pacing-backup-20261205`. O primeiro início do
script parou antes de alterar a aplicação devido às quebras de linha Windows;
o formato foi convertido para Linux. A execução seguinte terminou com
`PACING_DEPLOY_OK`, confirmou a cadência e o cache central, e os cinco serviços
do Supervisor ficaram em execução. A saúde pública respondeu HTTP 200.

O timer continua protegido pela revisão manual atual; o próximo commit aprovado
na branch acompanhada retoma a publicação normal. Inclua os arquivos novos e
alterados desta correção no próximo commit. [Diagnóstico e testes](relatorios/2026-12-05-geracao-cotas-lote.md).

Na conferência após a publicação, seis rascunhos com falha voltaram ao fim do
lote sem interromper a etapa em execução. Onze provas preenchidas passaram na
validação estrutural; dezenove continuavam pendentes. Nenhuma foi aprovada
automaticamente.

### 05/12/2026 — Ativação do conector Ollama na produção

Publicação manual do código local, sem commit ou push, sobre `c7c144f`. Aplicada a
migração de tarefas locais; ativados modelo `qwen3:4b` e token privado no ambiente
da produção. Gemini e Groq permanecem configurados. A imagem final é
`provaai-producao:manual-ollama-proxy-20261205`. Banco e configuração anteriores
foram copiados para `/opt/provaai-manual/ollama-20261205`, com acesso restrito.

O proxy existente remove `Authorization`. A autenticação do conector foi ajustada
para `X-Provaai-Worker-Token`, preservando a exigência do segredo. O teste real de
transporte terminou em `done`: uma tarefa sintética criada na AWS foi processada
no computador e devolvida com a resposta esperada. Não foram usadas informações
de alunos nessa tarefa. `/up` respondeu 200 e a fila sem credencial respondeu 401.

O timer de produção permanece ativo. `PROVAAI_MANUAL_BASE` impede que a revisão
atual da main substitua a imagem manual; um novo commit aprovado no CI retoma a
publicação normal. Essa condição também foi incluída em `deploy/release.sh`.
Não houve mudança na regra SSH, abertura de portas no computador, troca de VM ou
contratação de serviço. [Operação e limites do conector](OLLAMA-LOCAL.md).

### 05/12/2026 — Partes menores e reserva Ollama local

Confirmada posteriormente a publicação do contrato anterior de revisão. Novas falhas identificadas: HTTP 400 por quantidade de questões e HTTP 413 na revisão do Groq. Incluídos geração e revisão em partes, espera de cota com checkpoints cifrados e Ollama como terceira opção. A instalação do modelo ocorre no computador; a AWS recebe uma fila autenticada consultada pelo conector local, sem abrir portas no notebook. Código e testes locais, sem commit/deploy. [Diagnóstico](relatorios/2026-12-05-limites-groq-provas-extensas.md) e [operação](OLLAMA-LOCAL.md).

### 05/12/2026 — Recuperação da geração e revisão com Groq

Separadas respostas de revisão incompletas de reprovações por conteúdo. Gemini
e Groq passam a receber um contrato explícito da revisão. Falhas técnicas,
JSON inválido e truncamento do Gemini acionam a reserva configurada. Uma revisão
incompleta repete só o parecer; reprovação ou estrutura inválida permitem uma
nova prova no Groq, com nova conferência e preservação do pedido original.
As tentativas compartilham um prazo e não liberam conteúdo sem validação.
Incluídos testes de lote com 30 alunos, falha dos dois provedores, ausência de
chave e esgotamento do prazo. Suíte completa: 173 testes e 3.028 verificações
aprovados, com HTTP simulado. Alteração local, sem commit ou publicação.
[Relatório e limites da validação](relatorios/2026-12-05-recuperacao-groq.md).

Conferência posterior na AWS: chave Groq carregada e válida em duas chamadas
reais com dados fictícios (geração e revisão, ambas HTTP 200); worker em
execução. Os logs registram troca Gemini → Groq após HTTP 503. O contrato novo
`ExamReview` ainda não existe na imagem de produção. Nenhum deploy, reinício
ou mudança de configuração foi realizado nessa inspeção.

### 03/12/2026 — Prioridade dos conteúdos na geração

Reforçada a separação entre assuntos da avaliação e adaptações pedagógicas.
Matéria, conteúdos e materiais permitidos definem o escopo; dificuldades e
critérios não podem substituí-lo. A revisão recebe o perfil sem nome ou código
para conferir desvios e exige confirmação antes de salvar. Pedidos cujo
conteúdo apenas repete a matéria, sem materiais de conteúdo, são recusados
antes da fila e da API. A regra abrange provas coletivas, individuais e novas
tentativas de rascunhos vazios, sem adicionar chamadas de IA ao fluxo.
[Relatório](relatorios/2026-12-03-prioridade-conteudos.md).

### 02/12/2026 — Telas animadas para endereços bloqueados e inexistentes

Adicionadas páginas 403 e 404 com o mascote, fundo branco, animações suaves e um único botão Voltar ao início. Endereços ocultos como `/.env` continuam bloqueados. O Nginx entrega uma versão estática gerada do mesmo componente, sem depender de JavaScript ou PHP; o Laravel mantém os códigos HTTP e os contratos JSON da API. Implementação e prévia locais, sem publicação. [Relatório](relatorios/2026-12-02-erros-http.md).

Compactados o mascote, os títulos e os espaçamentos para manter o botão visível em janelas menores. A ilustração se adapta à altura disponível. As duas telas foram verificadas sem rolagem em sete dimensões, incluindo 320 × 480 e celular na horizontal, preservando animações e área de toque.

### 02/12/2026 — Kit do Figma atualizado com o site publicado

Atualizadas as telas do Figma a partir da versão publicada em demonstração: navegação lateral, cores, turmas, importação de alunos, busca individual, modelos, Sobre, compartilhamentos e Área do professor. Organizados 14 quadros desktop, 13 mobile e 17 formulários e estados, incluindo revisão e prova aprovada. Reutilizados componentes, variáveis e textos editáveis; conferidas amostras por renderização. Revisada a redação da documentação para descrever diretamente as mudanças e seus resultados. [Relatório](relatorios/2026-12-02-figma-versao-publicada.md).

### 01/12/2026 — Documentação consolidada

Atualizados README, índice, guia de uso, guia técnico, mapa do código, identidade visual, documentação dos testes e especificação acadêmica. Sincronizados os PDFs e os materiais de apresentação com as buscas, os filtros e a navegação atuais. Preservados a capa institucional e os registros históricos, distinguindo validação local de publicação. [Relatório](relatorios/2026-12-01-atualizacao-documentacao.md).

### 01/12/2026 — Remoção da faixa superior

Retirada a faixa de cabeçalho que exibia Demonstração. O conteúdo passa a ocupar esse espaço no computador. No celular, permanece apenas o botão Menu para abrir a navegação lateral, com foco de teclado e fechamento por Escape preservados. [Relatório](relatorios/2026-12-01-remocao-faixa-superior.md).

### 01/12/2026 — Filtros e busca de alunos

Retirado o ícone de confirmação dos filtros Ativas/Inativas/Todas, mantendo a seleção roxa e os controles de teclado. Removida a etiqueta Área do professor do cabeçalho; a identificação da demonstração permanece. As buscas de alunos passam a comparar o início do nome, sem distinguir acentos ou maiúsculas, respeitando a turma, o status e os participantes de cada área. Após revisão do layout, a seleção para adicionar alunos a Provas individuais exibe nomes somente ao digitar. Os resultados ocupam a largura abaixo dos controles, com adaptação para celular. As listas de alunos cadastrados e acompanhados continuam completas quando não há busca. [Relatório](relatorios/2026-12-01-filtros-busca-alunos.md).

### 25/11/2026 — Atualização da documentação acadêmica

Atualizada a especificação acadêmica em Markdown e sincronizadas suas duas cópias PDF. O histórico passou a incluir a confirmação da aprovação, a tela compacta de downloads, o tratamento da espera no salvamento e a retirada do título impresso. Revisados os requisitos, o mapa de telas e as evidências de testes, distinguindo conferência em uso, validação local e publicação. Mantida a capa anterior, conferida por comparação de imagens. [Relatório documental](relatorios/2026-11-25-documentacao-academica.md).

### 25/11/2026 — Provas sem título impresso

Retirada a impressão automática do título interno nos arquivos PDF e DOCX destinados ao aluno, tanto no layout padrão quanto nos modelos anexados. Mantidos o título usado na organização do site, a identificação, as instruções, as questões e o cabeçalho do professor. O gabarito permanece no formato anterior. Atualizada a versão do cache de documentos para não reutilizar arquivos com o título antigo. [Relatório de validação](relatorios/2026-11-25-provas-sem-titulo.md).

### 25/11/2026 — Tela de downloads após a revisão

Após a confirmação da aprovação pelo servidor, a revisão abre uma tela compacta com PDF, DOCX e gabarito, sem exigir rolagem até o fim das questões. Reabrir uma prova aprovada leva à mesma tela; a opção de editar continua disponível e alterações exigem nova aprovação. O salvamento informa a etapa atual e cada requisição de gravação da prova tem limite de espera de 60 segundos, preservando o editor e avisando que um pedido sem resposta pode ter sido salvo no servidor. A preparação antecipada e os bloqueios durante geração ou download permanecem. Validação local: 68 testes de frontend, 20 de navegador com API simulada, TypeScript e build aprovados. A inspeção do site aberto ficou limitada à leitura: a ferramenta de controle do Chrome falhou ao clicar e capturar a janela. Sem commit ou deploy. [Relatório](relatorios/2026-11-25-revisao-downloads.md).

### 24/11/2026 — Aprovação com acesso imediato aos downloads

Separada a confirmação de aprovação do salvamento do conteúdo. A interface envia somente o status na segunda chamada e confere se o servidor devolveu a mesma prova como aprovada antes de anunciar sucesso. Isso evita reenviar o conteúdo e o parecer matemático como uma possível nova edição. A resposta de cada gravação atualiza a prova localmente, eliminando duas recargas completas da conta. PDF, DOCX e gabarito ficam disponíveis após a confirmação, independentemente da preparação antecipada dos arquivos. Testes: 67 de frontend, 18 de navegador e 10 de preparação de downloads no backend (90 verificações), além de TypeScript e build. Alteração local, sem commit ou deploy. [Relatório](relatorios/2026-11-24-aprovacao-downloads.md).

### 14/11/2026 — Conferência e encerramento da avaliação externa

Concluído o download do ambiente Kali e conferido o relatório da execução 2 do PentAGI. Confirmadas as consultas de cabeçalhos à página pública e registradas as limitações do relatório automático. A lista de ferramentas desabilitadas não impediu essas consultas, portanto não foi considerada uma barreira de isolamento validada. O fluxo foi encerrado, seu contêiner temporário removido e as evidências exportadas sanitizadas. Mantida a regra SSH sem ampliar o acesso; inspeção interna da VM e testes com duas contas seguem pendentes. Documentação revisada sem commit ou publicação. [Relatório](relatorios/2026-11-13-seguranca-pentagi.md).

### 13/11/2026 — Instalação do PentAGI e verificações externas

Instalados Docker Desktop, WSL atualizado e os serviços locais do PentAGI, fora do repositório. Configurada chave Gemini separada e substituída a senha administrativa padrão. Confirmados o estado da instância AWS e o motivo do bloqueio SSH: a estação usa um IP diferente do permitido. A regra foi mantida sem ampliar o acesso. As verificações externas observaram bloqueio de arquivos internos, autenticação obrigatória, proteção CSRF e restrição de portas. Identificada ausência de cabeçalhos de proteção na página inicial; a correção e a inspeção interna permanecem pendentes. Iniciada a revisão automatizada das evidências. [Resultados, limites e comandos](SEGURANCA-PENTAGI.md).

### 12/11/2026 — Correção do gabarito das questões objetivas

Investigada a recusa “Questões objetivas precisam de quatro alternativas distintas e resposta igual à correta”. A validação comparava o gabarito e a opção como texto exato; diferenças de delimitadores LaTeX ou a indicação por letra podiam recusar uma resposta associável a uma opção. A mensagem antiga também agrupava alternativas repetidas, quantidade incorreta e gabarito sem correspondência, sem distinguir a causa. A resposta original dessa tentativa não foi persistida, portanto não foi possível determinar qual condição ocorreu naquele caso.

A geração passou a pedir `answerIndex` de 0 a 3 nas objetivas, e o servidor copia a opção indicada para o campo `answer`. O Gemini recebe um esquema JSON com quatro alternativas nas objetivas, nenhuma nas discursivas e a quantidade total solicitada. Respostas no formato anterior continuam aceitas quando a correspondência é única, inclusive com delimitadores matemáticos diferentes ou indicação explícita da alternativa. Indicações conflitantes, índices inválidos, opções ausentes e duplicadas continuam sendo recusados; o sistema não inventa alternativas nem deduz um gabarito a partir de explicações livres.

A comparação de alternativas preserva maiúsculas de variáveis e símbolos sobrescritos, evitando confundir `x` com `X` ou `x²` com `x2`. As mensagens agora identificam a questão e a condição inválida. A conferência de matéria, conteúdos e cálculos permanece após a associação do gabarito.

Teste real no ambiente AWS: o Gemini retornou três questões fictícias, duas objetivas e uma discursiva. As duas respostas objetivas corresponderam exatamente às opções selecionadas, a validação passou e a revisão de matéria/conteúdos aprovou o resultado. A geração levou 2,44 segundos nessa amostra; isso não é garantia de tempo para outros pedidos. O teste não salvou provas nem alterou o código publicado. A correção permanece local, aguardando commit e push.

Validação automatizada: a suíte completa do backend passou com 40 testes e 244 verificações. As regressões cobrem associação por índice, diferenças de delimitadores, letras, conflitos, alternativas repetidas e geração coletiva e individual. Nenhuma alteração de banco foi necessária.

### 12/11/2026 — Conferência local de resultados matemáticos

Integrado SymPy ao término da geração e ao salvamento da revisão. O cálculo explícito do enunciado é comparado com o resultado final do gabarito; equações de primeiro e segundo grau são conferidas nos reais, e alternativas equivalentes recebem aviso. A interface distingue resultado conferido, divergência e revisão manual. Alterações nos dados da questão invalidam o aviso anterior, e o servidor recalcula sem confiar em relatórios enviados pelo navegador ou pela IA.

Casos fora do escopo e instruções que possam mudar domínio ou precisão permanecem para revisão. A explicação dos passos não é certificada. O processo tem limites de entrada, memória e tempo e não usa avaliação de código recebido. Docker e CI foram preparados com Python e dependências fixadas. O serviço preserva as questões se o verificador estiver indisponível. [Escopo, instalação e operação](VERIFICACAO-MATEMATICA.md).

Validação local: sete testes Python, 52 testes JavaScript/TypeScript e a suíte completa de 33 testes Laravel passaram, com 204 verificações no backend, incluindo conversão de documentos. A integração usa o processo Python real; as chamadas de geração Gemini são simuladas nos testes. Build e checagem de tipos concluídos. A revisão para publicação confirmou a instalação do SymPy no Docker, a conferência dentro da imagem pelo CI e a exclusão de credenciais, ambiente virtual e caches do Git. Sem commit, push ou deploy; a nova imagem Docker ainda precisa ser construída e validada pelo CI na publicação.

### 12/11/2026 — Fórmulas matemáticas, áreas de resposta e cabeçalho

Integradas prévias KaTeX para instruções, enunciados, alternativas e gabaritos. As orientações da geração agora pedem notação LaTeX delimitada, com escape correto no JSON. O código existente de conferência da matéria foi preservado. Não houve chamadas reais ao Gemini nesta validação: as respostas da API foram simuladas nos testes.

DOCX e PDF de produção usam equações editáveis convertidas de MathML para OMML. Corrigidos argumentos vazios de integrais, delimitadores de matrizes que não acompanhavam a altura e perda da notação de conjuntos numéricos. A exportação recusa fórmulas inválidas ou incompatíveis com aviso para revisão. KaTeX carrega sob demanda; texto comum e provas anteriores permanecem compatíveis.

Retiradas as linhas de resposta das questões discursivas de matemática, preservando espaço para cálculos. Nas outras matérias, as linhas ocupam a largura útil da folha, respeitando as margens. O cabeçalho escolhido, tanto de PDF quanto de Word, aparece somente na primeira página; rodapés de modelos Word são preservados. A versão do cache de documentos foi alterada para invalidar arquivos do formato anterior.

Verificação local: 51 testes JavaScript/TypeScript passaram; oito testes de geração com API simulada passaram, com 38 verificações; dois testes das rotas de documentos passaram, com 20 verificações. Build e checagem de tipos concluídos. Conferidas a revisão em desktop e celular, fórmulas incompletas e exportações reais com várias páginas, com modelos PDF e DOCX. SymPy e a validação automática de cálculos permanecem para outra etapa. Alterações locais, sem commit, push ou deploy.

### 12/11/2026 — Instalação do KaTeX

Adicionado `katex` 0.19.1 às dependências npm, com atualização do arquivo de versões `package-lock.json`. A instalação foi conferida com `npm ls katex` e o build de produção concluiu. Esta etapa prepara o suporte à notação matemática; a integração com a revisão das provas e a conversão das equações para DOCX/PDF ainda não foram implementadas. Sem commit ou publicação nesta etapa.
### 12/11/2026 — Destaque da navegação

A página selecionada na header passou a usar fundo verde-menta claro e texto escuro, sem a linha roxa inferior. O efeito ao passar o mouse usa um fundo neutro discreto. A mesma seleção aparece no menu Mais e nas opções recolhidas. Foram preservados o tamanho da header, a navegação por texto, a animação de transição e o respeito à preferência por movimento reduzido.

Build concluído e navegação conferida na demonstração local, com seleção de páginas no desktop e no menu móvel. Não houve rolagem horizontal nas larguras de 320, 375, 760, 1024 e 1440 px. Alteração local, sem commit ou publicação.
### 12/11/2026 — E-mail de acesso sem mascote

Retirados o GIF e o PNG incorporados ao e-mail de login. O cabeçalho agora usa a marca Provaai sobre roxo, com acabamento verde-menta; o código recebe destaque sobre fundo menta claro. A mensagem mantém texto selecionável, versão textual, validade de dez minutos e instruções de acesso. Nenhuma regra de autenticação ou credencial SMTP foi alterada.

O template foi aplicado diretamente no contêiner de produção da AWS, sem commit ou push. A cópia anterior está em `/var/backups/provaai/email-20261112-without-mascot/login-code.blade.php`. As views compiladas foram limpas, a renderização foi conferida pelo transporte em memória e o endpoint de saúde respondeu normalmente. O SHA-256 do template e do HTML renderizado confere com a versão local. Não foi enviado e-mail real.

Validação: quatro testes de e-mail/login passaram, com 38 verificações; a prévia foi conferida em 320, 375, 600 e 900 px, sem rolagem horizontal ou dependência de imagens. Os arquivos e as prévias estão em `docs/email`. A aplicação direta permanece ao reiniciar o contêiner, mas a recriação a partir da imagem antiga pode revertê-la. A alteração precisa entrar no próximo commit e push para fazer parte das publicações automáticas.

### 11/11/2026 — Histórico da especificação acadêmica

Ampliado o histórico em `docs/ESPECIFICACAO-LTP3-PROVAAI.md` e no PDF correspondente, com 22 registros sobre interface, autenticação, turmas, modelos, geração, segurança e migração. O início foi indicado como aproximadamente 04/11/2026; o primeiro commit disponível é de 05/11. Os nomes do professor e dos quatro integrantes foram registrados no texto. A capa original do PDF foi restaurada, mantendo o brasão do IFTO, a diagramação e os campos anteriores. As oito páginas seguintes, incluindo o histórico atualizado, foram preservadas. O documento distingue a especificação-base de 10/11 das entregas posteriores e mantém as pendências registradas.

### 11/11/2026 — Kit de marca e telas no Figma

Criado o arquivo [Provaai — Marca e telas](https://www.figma.com/design/56btn1bwQAtgCEk3gAi4ef?node-id=6-132) na equipe FERNANDO DE PAULA MATOS's team. O material reúne a paleta, o mascote em SVG, estilos de texto, componentes reutilizáveis e representações editáveis de 12 telas desktop, 10 telas mobile e 16 formulários e estados de uso. O inventário e as referências estão em [Identidade visual](IDENTIDADE-VISUAL.md).

As cores e os ícones foram extraídos do projeto. Como Trebuchet MS e Segoe UI não estavam disponíveis na conexão do Figma, o arquivo usa Lato e Open Sans, como alternativas disponíveis. As fontes do site permanecem iguais. Foram revisados visualmente os quadros de marca, componentes, login, turmas, modelos e formulários selecionados, corrigindo espaçamento, escala do mascote e largura dos rótulos.

A limpeza da captura temporária de referência e a conferência final de todos os quadros aguardam acesso de edição ao arquivo. A conexão foi restabelecida com outra conta, que ainda não possui essa permissão. Esta atualização altera apenas a documentação local; não publica uma nova versão do site.

### 11/11/2026 — Porcentagem da geração com IA

O aviso de geração usa a mesma barra animada dos downloads. Cada prova contribui com três etapas para o progresso do lote: preparo do pedido, geração e validação das questões, e conferência da matéria com gravação do rascunho. A fila registra a etapa da prova em andamento para que o professor possa acompanhar o lote ao mudar de página ou recarregar a aba. Se uma tentativa falhar, o aviso informa quantas provas foram geradas e o motivo da falha.

A seção de tecnologias da README descreve as ferramentas presentes no código, suas funções e os provedores de IA opcionais. Os logotipos usam o catálogo Devicons. A atualização do banco inclui o campo de etapa em `sala_exam_batches`, aplicado pelo processo de publicação da AWS.

### 11/11/2026 — Modelo vinculado à prova e andamento do download

Uma prova individual aprovada tinha um modelo Word de extensão DOC. A aplicação lia o texto desse modelo, mas ao exportar usava a diagramação interna. O conversor agora abre o DOC como Word, transforma-o em DOCX e utiliza a mesma diagramação para os dois formatos de saída. A preparação e a revisão identificam o arquivo escolhido. Se o padrão do professor mudar em outra aba durante a preparação, a aplicação pede que ele confira a escolha.

O download mostra a porcentagem das etapas de preparação e acompanha os bytes recebidos. Nos lotes, inclui a montagem do ZIP. O conversor usa o LibreOffice instalado na imagem da aplicação. PDF e DOCX compartilham a montagem da mesma prova durante o período do cache. O teste local conferiu o cabeçalho institucional, a tabela e a distribuição das questões nas páginas com modelos PDF, DOCX e DOC.

A README voltou a usar a capa animada e o fluxo visual anteriores à migração. A instalação, as ferramentas de teste e a publicação descrevem o projeto Laravel atual.

### 11/11/2026 — Geração de questões a partir de um rascunho

Quando a primeira geração falhava, o botão **Gerar com IA** em **Revisar prova** enviava o identificador da prova, mas a API exigia os campos de um lote novo. O professor recebia “The class id field is required”, mesmo com a turma já vinculada. A retomada agora enfileira apenas o rascunho selecionado, com sua matéria, conteúdo e modelo. O professor pode ajustar a divisão das questões na revisão. Um segundo clique não duplica a prova e questões já existentes não são sobrescritas.

O registro da falha original do Gemini não informava o status HTTP. A aplicação agora registra a etapa, o modelo e o status das respostas de erro, sem incluir o pedido do professor. A interface distingue limite de uso, acesso recusado e indisponibilidade temporária. Sem provedor reserva, uma falha rápida de servidor permite uma nova tentativa automática dentro do tempo da etapa. O limite de uso não dispara essa repetição.

Na homologação, uma prova fictícia de inglês sobre o *simple present* foi gerada e passou pela revisão com dez questões discursivas e nenhuma objetiva. A transação foi revertida após o teste. Os testes locais cobrem a retomada, o isolamento entre professores, a falha temporária e o limite de uso.

### 11/11/2026 — Entrada em produção

- A primeira imagem compilada no checkout privado herdou permissões que impediam o PHP de ler a aplicação e devolveu HTTP 404. A verificação de saúde restaurou a imagem anterior. O build agora atribui permissão de leitura ao código da imagem, e a publicação verifica a inicialização do Laravel com o usuário do servidor web antes de trocar o contêiner. As credenciais ficam fora do contexto de build.
- Uma conta temporária entrou pelo domínio público, consultou suas turmas e provas vazias e encerrou a sessão. A conta foi removida após o teste.
- O domínio público passou a servir o Laravel na AWS após o avanço de `main` para `96124ff`. A página de login e os arquivos de interface responderam pelo domínio. A rota de login rejeitou um endereço inválido com HTTP 422 e a rota de dados exigiu autenticação. [Publicação na Vercel](https://vercel.com/fernandotribalism-1622/provaai/DTNeR1VjsAJEj9FKAupe971sZnGf)
- A comparação dos campos importados com o manifesto passou. Uma prova aprovada foi exportada em PDF e DOCX a partir da cópia na AWS. Uma segunda cópia do backup foi guardada fora da VM e conferida por SHA-256.
- O corte confirmou, na mesma transação no Supabase, que os dados ainda correspondiam à exportação, que os anexos vinculados existiam e que não havia lote ativo. Os gatilhos `provaai_arquivo_20261111` bloqueiam gravações da aplicação antiga. As sessões de professores recomeçam por código enviado ao e-mail de cadastro.
- Para consultar a atualização automática, use `sudo journalctl -u provaai-producao-release.service`. A configuração de produção está em `/etc/provaai/release-production.env` e o checkout em `/opt/provaai-producao`. O timer de homologação usa a sua própria configuração.
- Para restaurar uma versão anterior do Laravel, preserve o banco e os documentos atuais e confira a compatibilidade do esquema. Para voltar ao Supabase depois de novas gravações na AWS, reconcilie os registros e anexos primeiro. Só depois remova os gatilhos do corte nas relações que usam `public.provaai_arquivo_20261111()` e redirecione o domínio.

### 11/11/2026 — Restauração de dados e origem de produção

- O manifesto real foi importado em um PostgreSQL isolado. O banco e os anexos foram copiados e restaurados em outro destino. Conferiram os identificadores dos professores e dos registros, além do conteúdo de cada arquivo por SHA-256.
- A instalação de produção recebeu o conjunto validado, em rede, banco e volume próprios. O serviço escuta em 127.0.0.1:8081. O Nginx encaminha o prefixo HTTPS /producao para essa instalação. A Vercel usa esse prefixo na variável PROVAAI_ORIGIN de Production.
- A atualização por GitHub permite escolher o checkout, o endereço de saúde local e o repositório de imagens de cada instalação. A produção acompanha main e a homologação acompanha sua branch de trabalho.

### 11/11/2026 — Preparação do ensaio com dados do Supabase

- O painel do projeto indicou ausência de backups. Foi preparada uma exportação das contas, tabelas e anexos vinculados para uma pasta privada na AWS. A credencial é usada apenas durante a leitura da origem.
- A rotina de restauração foi exercitada com um manifesto vazio em um PostgreSQL isolado na VM. Ela importa o manifesto, copia o banco e os documentos, restaura a cópia em outro banco e compara os identificadores e os hashes dos arquivos. O ensaio com dados reais depende da exportação.

### 11/11/2026 — Autenticação do Gmail na homologação

- A VM autenticou o remetente no Gmail por SMTP com STARTTLS na porta 587. Após a troca da caixa de testes pelo Gmail, o contêiner passou a usar o novo servidor e o Laravel respondeu HTTP 200 em `/up`. A senha de app fica na configuração privada da VM. No teste de entrega, a rota de login emitiu um código novo para o endereço do próprio remetente. O Gmail aceitou o envio e o destinatário confirmou o recebimento na caixa de entrada.

### 11/11/2026 — Preparação da publicação contínua

- O Nginx da homologação recebeu um certificado TLS para o IPv4 da VM, com renovação automática pelo Certbot e recarga do Nginx. A porta 80 só atende ao desafio de emissão. A porta 443 exige autenticação de homologação, exceto em `/up` e `/api/config`. PostgreSQL e Mailpit continuam privados. Uma mudança do IPv4 exige reemitir o certificado e atualizar a origem da prévia.
- A Vercel recebeu `PROVAAI_ORIGIN` apenas na prévia da branch de homologação. O navegador entrou pelo endereço da Vercel, recebeu o código na caixa de testes e concluiu o envio de PDF e DOCX ao Laravel na AWS. A conta e os anexos temporários foram removidos. O timer também instalou a imagem do commit aprovado. [Prévia compilada na Vercel](https://vercel.com/fernandotribalism-1622/provaai/2DFq18RreMtGbCgtpXJoVyfkyb9u) · [Testes do commit](https://github.com/FERNANDOIFTO2023/Provaai/actions/runs/42962684013)
- Após configurar o Gemini, a geração e a revisão reais produziram uma prova coletiva de Ciências e uma individual de Matemática com uma questão objetiva e uma discursiva cada. A primeira chamada da individual recebeu erro do provedor e preservou o rascunho vazio. A repetição passou pelas duas etapas. Os dados fictícios do teste foram revertidos. O Supabase de produção usa Gmail com SMTP na porta 587. A entrega real pelo Laravel e a transferência dos dados ainda precisam de validação antes do corte.
- A homologação passou a consultar o resultado do GitHub Actions antes de instalar um commit. O serviço escolhe o SHA exato da branch configurada, constrói a imagem e só troca o contêiner depois de aplicar as migrações. Em seguida, verifica `/up` e a resposta Laravel em `/api/config`. Uma falha nessa etapa aciona a restauração da imagem anterior. A restauração da imagem não desfaz alterações no banco.
- A configuração da Vercel passou a gerar rotas pela Build Output API. Ela usa `PROVAAI_ORIGIN` para encaminhar as requisições ao Laravel. O build exige uma origem HTTPS que responda às verificações de saúde e, em produção, que informe um provedor de IA configurado. A folha de estilos e o JavaScript usam caminhos relativos ao domínio pelo qual o professor acessou o site.
- A suíte com IA simulada e a migração Docker/PostgreSQL passaram no CI. Na geração solicitada diretamente na VM, o Laravel informou ausência da chave de IA e preservou o rascunho vazio. A caixa de teste, o banco da homologação e o acesso pelo túnel são independentes do e-mail, dos dados e do endereço de produção. [Verificação do GitHub Actions](https://github.com/FERNANDOIFTO2023/Provaai/actions/runs/42961655122)

### 11/11/2026 — Validação de modelos de prova na AWS

- O upload de um PDF terminava, mas a leitura retornava HTTP 500 e o modelo permanecia pendente. Na VM, o conversor encerrava o processo quando apenas 65.536 bytes da resposta tinham sido entregues ao Laravel. A imagem do cabeçalho precisava de várias escritas no canal entre os processos.
- O conversor agora aguarda a entrega completa do resultado. Se uma resposta chegar incompleta, a aplicação registra a falha de leitura e permite tentar novamente. Um teste executa o conversor com um cabeçalho maior que 128 KiB e compara a imagem recebida byte a byte. [Correção e testes no GitHub](https://github.com/FERNANDOIFTO2023/Provaai/actions/runs/42960420564)
- A imagem `8fdc9f9` foi instalada na VM de homologação. O PDF pendente foi reprocessado a partir do arquivo já salvo e a prévia PNG foi conferida. Em uma conta de teste, o envio simultâneo de PDF e DOCX pelo navegador concluiu a validação dos dois formatos. A conta e os anexos de teste foram removidos.
- A produção na Vercel acompanha os pushes para `main`. A Vercel também tentou construir uma prévia da branch de homologação; a prévia falhou na configuração Next.js do projeto. A atualização da VM usa Docker Compose e é feita separadamente. [Deploy de produção verificado](https://vercel.com/fernandotribalism-1622/provaai/7yCqPjMT1i1yQvcMHwxYnYFhBCUv)

### 10/11/2026 — Validação da branch e preparação da VM

1. A branch de homologação incorporou a versão de `main` com suporte ao cabeçalho PDF. Um teste local com o modelo fornecido confirmou a presença do cabeçalho no arquivo exportado.
2. O GitHub Actions passou a construir a imagem de produção e testar a migração em PostgreSQL 16. Na primeira execução, o teste HTTP encontrou a conexão fechada durante a inicialização do servidor. Depois do ajuste na espera, passaram a inicialização do site, a importação de uma conta fictícia e a extração do cabeçalho PDF dentro da imagem. [Execução validada em `aa2a51f`](https://github.com/FERNANDOIFTO2023/Provaai/actions/runs/42925429907)
3. Após conferir as instâncias existentes e a elegibilidade do tipo de máquina, foi criada a VM de homologação na região `us-east-1`, com Ubuntu 24.04, instância `t3.small`, créditos de CPU no modo padrão e volume gp3 criptografado de 24 GiB. O grupo de segurança permite SSH apenas a partir do IP da estação de administração.
4. A VM recebeu Docker, Compose, Buildx e 2 GiB de swap para a compilação. O checkout foi fixado em `aa2a51f`. O PostgreSQL tem volume persistente e o Mailpit recebe os e-mails de homologação. A configuração privada está em `/etc/provaai` na VM.
5. A estação de administração recebeu o atalho **Abrir Provaai AWS**. Ele usa um túnel SSH para abrir o site em `http://127.0.0.1:18080` e a caixa de e-mails de teste em `http://127.0.0.1:18025`. Se o IP da estação mudar, é preciso atualizar a regra de SSH. Se a VM for parada e receber outro IPv4 ao religar, é preciso atualizar também o destino do túnel.
6. A imagem compilou na VM e o Laravel aplicou as quatro migrações. O EC2 confirmou a integridade do sistema e da instância. O endpoint `/up` respondeu HTTP 200 e o volume de documentos aceitou escrita pelo usuário do PHP. Nginx, PHP-FPM, o consumidor de filas e o agendador estavam em execução.
7. O teste pelo Edge abriu a página pelo túnel, solicitou um código para um endereço fictício, leu a mensagem no Mailpit e entrou no painel com a sessão autenticada. A conta, o código e a sessão de teste foram removidos. A contagem de professores voltou a zero para permitir o ensaio de importação.
8. Dentro do contêiner, o conversor extraiu o cabeçalho do modelo PDF de teste e exportou uma prova fictícia nos dois formatos. Foram conferidos a assinatura do arquivo PDF e a integridade do pacote DOCX. Os arquivos temporários foram removidos ao final.

## Transferir dados

Faça backup completo do Supabase antes do corte. O exportador transfere contas sem senhas/tokens, tabelas funcionais e modelos/capas vinculados. Não inclui sessões, códigos, fila em andamento, auditorias antigas de exclusão ou arquivos órfãos; preserve-os no backup completo conforme a política de retenção.

1. Conclua lotes e suspenda novas gravações no ambiente antigo durante a exportação para obter um conjunto consistente.
2. Configure temporariamente `LEGACY_SUPABASE_URL` e `LEGACY_SUPABASE_SERVICE_KEY` no ambiente de migração, nunca no Git/navegador. Só são aceitas URLs HTTPS de projeto Supabase.
3. Exporte para pasta nova fora do repositório:

```sh
php artisan provaai:export-supabase CAMINHO_DO_BACKUP
```

4. Configure banco Laravel novo e execute suas migrações. Valide sem gravar:

```sh
php artisan provaai:import-legacy CAMINHO_DO_BACKUP/manifest.json
```

5. Confira contagens e aplique no destino vazio:

```sh
php artisan provaai:import-legacy CAMINHO_DO_BACKUP/manifest.json --apply
```

O importador preserva UUIDs, valida proprietários/referências e hashes, converte convites antigos e recusa contas ou arquivos já existentes no destino. Professores entram novamente por código de e-mail. Os testes utilizaram dados fictícios e HTTP simulado; a primeira transferência real exige conferência em homologação.

6. Compare quantidades por professor, turmas, alunos, provas e modelos; abra anexos, aceite cópia pendente e exporte provas amostradas. Teste login real e isolamento entre contas.
7. Remova os secrets administrativos temporários e proteja o backup. Só então mude o tráfego público. Após novas gravações no Laravel, uma reversão exige reconciliar esses dados.

## Contrato do backup

JSON com `version: 1`, `users`, `tables` e `files`. Cada arquivo informa `bucket`, `path`, `source` relativo ao manifesto e `sha256`. Buckets: `sala-templates` e `class-banners`. O exportador produz esse contrato; o importador também aceita manifesto preparado manualmente.

`database/legacy-supabase` é referência histórica, não deve ser executada no destino novo.

## Operação e referência de instalação

### Publicar novas versões pelo GitHub

O timer `provaai-release.timer` consulta a branch a cada três minutos, mesmo com a estação do professor desligada. Na VM de teste, `/etc/provaai/release.env` seleciona a branch de homologação pela variável `PROVAAI_BRANCH` e os arquivos Compose da homologação. O serviço é instalado a partir de `deploy/release.sh` em `/usr/local/sbin/provaai-release`; as duas unidades de `deploy/` ficam em `/etc/systemd/system/`. Para acompanhar uma atualização, use `sudo journalctl -u provaai-release.service -f`. Versões que alterem o esquema precisam ser compatíveis com a versão anterior até o fim da troca.

Para o primeiro corte, prepare um banco e um volume de documentos próprios para produção. A homologação já contém dados de teste e o importador exige destino vazio. Configure o SMTP externo, o remetente e a chave do provedor de IA no ambiente privado da aplicação. Mantenha a credencial administrativa do Supabase em um ambiente temporário exclusivo da exportação. Valide uma prova coletiva e uma individual com temas diferentes, a entrega do código por e-mail, a importação de uma cópia dos dados e a restauração do backup.

Na Vercel, configure `PROVAAI_ORIGIN` separadamente para Preview e Production com a URL HTTPS da instalação correspondente. Teste a prévia de ponta a ponta com o domínio da Vercel, inclusive a sessão após o login e os downloads. Depois da homologação e da transferência final, a instalação de produção deve acompanhar `PROVAAI_BRANCH=main`. O push para `main` dispara o build na Vercel e o CI usado pela VM. O acompanhamento da branch exige um serviço já instalado e em execução na VM de destino.

### Escolher o servidor de homologação

Uma instância Linux x86-64 do Amazon EC2 pode hospedar o Compose durante a homologação. Para contas elegíveis criadas a partir de 15/07/2025, o plano gratuito termina em seis meses ou quando os créditos acabam, o que ocorrer primeiro. Confira o saldo e a data de término no painel de faturamento antes de criar a VM. Inclua as exportações PDF e DOCX no teste de memória e mantenha uma cópia dos dados fora da VM. [Regras do EC2 Free Tier](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-free-tier-usage.html)

### Subir o ambiente Linux

O arquivo `compose.yaml` utiliza o Linux com Docker já disponível no servidor. Ele mantém PDFs, modelos e capas em um volume local persistente. As contas, provas, fila e sessões ficam no PostgreSQL. Web, worker e agendador rodam no mesmo serviço.

1. No servidor, confira que a hospedagem e o espaço em disco estão incluídos a custo zero. Confira também que as contas dos provedores de IA, SMTP e banco estão nas modalidades gratuitas, sem cobrança por excedente. Atinja a cota e aguarde a renovação, sem ativar faturamento.
2. Crie `.env.production` fora do controle de versão, com permissões de leitura restritas. Use a configuração PostgreSQL, a chave Laravel, o SMTP, a URL HTTPS e as chaves de IA descritas no guia técnico. Aponte o Laravel para um schema privado vazio, separado da versão atual.
3. No diretório do projeto execute `docker compose build`, depois `docker compose run --rm app php artisan migrate --force` e `docker compose up -d`. Confira `http://127.0.0.1:8080/up` no servidor. Configure o proxy HTTPS da instituição ou da VM para esse endereço.
4. Mantenha o novo endereço restrito à equipe até concluir a transferência. Entregue o manifesto e a pasta de anexos juntos por canal privado. Execute a importação com o mesmo usuário do PHP (`docker compose exec --user www-data app php artisan provaai:import-legacy CAMINHO/manifest.json`, primeiro sem e depois com `--apply`).
5. Inclua o volume de documentos e o banco nas cópias de segurança. Recriar o contêiner preserva o volume. O comando `docker compose down -v` remove o volume e seus documentos.

Antes de direcionar o domínio ao Laravel, configure a entrega externa de e-mail e o provedor de IA, teste uma geração de ponta a ponta e ensaie a importação e a restauração de uma cópia do backup. A VM e seus volumes consomem créditos enquanto estiverem em uso.
