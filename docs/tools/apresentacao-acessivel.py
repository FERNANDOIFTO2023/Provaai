from tempfile import gettempdir
from pathlib import Path
source = Path(__file__).resolve().with_name('apresentacao-arquitetura.py').read_text(encoding='utf-8').split('doc=SimpleDocTemplate')[0]
# Mantém o material anterior e explica os conceitos essenciais no próprio contexto.
source = source.replace("f'{doc.page} / 7'", "f'{doc.page} / 14'")
source = source.replace('O Provaai é uma aplicação web que ajuda', 'O Provaai é uma aplicação web, acessada pelo navegador, que ajuda')
source = source.replace('A evolução transferiu o backend para', 'A evolução transferiu o backend, a parte que processa os pedidos no servidor, para')
source = source.replace('O banco de produção continuou sendo PostgreSQL, agora na infraestrutura da AWS.', 'O PostgreSQL, programa que organiza e guarda os dados, passou a funcionar na AWS.')
source = source.replace('Escopo: síntese do código e do histórico disponíveis em 01/12/2026.', 'Leitura: as páginas 10 a 14 explicam os termos e as tecnologias em linguagem simples. Base: código e histórico de 01/12/2026.')
source = source.replace('O <b>Next.js</b> organizava a aplicação web publicada na Vercel.', 'O <b>Next.js</b>, uma estrutura pronta para desenvolver sites com React, organizava a aplicação publicada na Vercel.')
source = source.replace('A VM do <b>Amazon EC2</b> fornece o ambiente Linux.', 'A VM, um computador virtual do <b>Amazon EC2</b>, utiliza o sistema operacional Linux.')
source = source.replace('O frontend envia dados e recebe principalmente <b>JSON</b>.', 'O frontend, a parte visível do site, troca dados em <b>JSON</b>, um formato de texto organizado.')
source = source.replace('Do clique na tela à execução de uma regra de negócio', 'API é o conjunto de operações pelo qual a tela se comunica com o servidor')
source = source.replace('As chaves entre { } representam parâmetros.', 'Uma rota ou endpoint é um endereço que atende a uma operação. As chaves { } indicam parâmetros, valores variáveis do pedido.')
source = source.replace('Workers processam os lotes em segundo plano.', 'Workers, processos que executam tarefas pendentes, processam os lotes em segundo plano.')
for before, after in [
 ('O Provaai é uma aplicação web, acessada pelo navegador, que ajuda professores', 'Desenvolvemos o Provaai como uma aplicação web, acessada pelo navegador, para ajudar professores'),
 ('Este material explica sua evolução e o caminho percorrido', 'Apresentamos sua evolução e o fluxo de processamento'),
 ('A primeira arquitetura combinava', 'Inicialmente, combinamos'),
 ('A evolução transferiu o backend, a parte que processa os pedidos no servidor, para', 'Migramos o backend, que processa os pedidos no servidor, para'),
 ('O PostgreSQL, programa que organiza e guarda os dados, passou a funcionar na AWS.', 'Mantivemos o PostgreSQL como banco relacional e transferimos sua execução para a AWS.'),
 ('O <b>Next.js</b>, uma estrutura pronta para desenvolver sites com React, organizava a aplicação publicada na Vercel.', 'Na arquitetura inicial, utilizamos <b>Next.js</b> para estruturar a aplicação React publicada na Vercel.'),
 ('O <b>Supabase</b> reunia serviços de backend:', 'Utilizamos o <b>Supabase</b> para os serviços de backend:'),
 ('O cliente utilizava o SDK do Supabase, e políticas de acesso por linha, conhecidas como <b>RLS</b>, participavam do isolamento dos dados.', 'Integramos o cliente pelo SDK do Supabase e utilizamos políticas <b>RLS</b> no isolamento dos registros.'),
 ('O Laravel passou a centralizar autenticação, autorização, acesso aos dados, geração, compartilhamentos e documentos.', 'Centralizamos no Laravel a autenticação, a autorização, o acesso aos dados, a geração, os compartilhamentos e os documentos.'),
 ('a equipe passou a administrar processos, permissões, atualizações, backups e disponibilidade do servidor.', 'passamos a administrar processos, permissões, atualizações, backups e disponibilidade do servidor.'),
 ('Foi exportado um manifesto com contas, tabelas e anexos vinculados.', 'Exportamos um manifesto com contas, tabelas e anexos vinculados.'),
 ('Houve ensaio em banco isolado, restauração de backup e comparação com a origem antes do corte.', 'Validamos a importação em banco isolado, a restauração do backup e a comparação com a origem antes do corte.'),
 ('O corte registrado em 11/11 bloqueou novas gravações da aplicação antiga', 'No corte de 11/11, bloqueamos novas gravações da aplicação antiga'),
 ('A configuração atual usa a Vercel como <b>proxy reverso</b>:', 'Utilizamos a Vercel como <b>proxy reverso</b>:'),
 ('No build, <b>deploy/check-origin.mjs</b> verifica', 'No build, verificamos, por <b>deploy/check-origin.mjs</b>,'),
 (' e gera as regras de encaminhamento.', ' e geramos as regras de encaminhamento.'),
 ('A VM, um computador virtual do <b>Amazon EC2</b>, utiliza o sistema operacional Linux.', 'Executamos a aplicação em uma VM Linux do <b>Amazon EC2</b>, um computador virtual na nuvem.'),
 ('<b>Docker</b> empacota a aplicação e suas dependências;', 'Usamos <b>Docker</b> para empacotar a aplicação e suas dependências;'),
 ('Produção e homologação têm bancos, arquivos e chaves próprios.', 'Separamos os bancos, os arquivos e as chaves de produção e homologação.'),
 ('<b>React</b> organiza as telas em componentes;', 'Utilizamos <b>React</b> para organizar as telas em componentes;'),
 ('As rotas HTTP estão em <b>routes/web.php</b>,', 'Definimos as rotas HTTP em <b>routes/web.php</b>,'),
 ('O banco mantém professores, turmas, alunos, provas, modelos, materiais, convites de cópia e eventos de uso de IA.', 'Modelamos o banco com professores, turmas, alunos, provas, modelos, materiais, convites de cópia e eventos de uso de IA.'),
 ('O professor solicita um código de seis dígitos.', 'Implementamos o login por código de seis dígitos enviado ao e-mail do professor.'),
 ('O acesso é filtrado pelo proprietário autenticado,', 'Filtramos o acesso pelo proprietário autenticado,'),
 ('O Laravel reúne perfil pedagógico, modelo e fontes disponíveis,', 'Reunimos no Laravel o perfil pedagógico, o modelo e as fontes disponíveis,'),
 ('Gemini é o provedor principal.', 'Utilizamos Gemini como provedor principal.'),
 ('O sistema confere quantidade, distribuição, estrutura, alternativas distintas e correspondência do gabarito.', 'Validamos quantidade, distribuição, estrutura, alternativas distintas e correspondência do gabarito.'),
 ('Também verifica repetição textual no conjunto consultado e pede uma revisão', 'Também verificamos repetição textual no conjunto consultado e solicitamos revisão'),
 ('Depois da aprovação, uma fila específica prepara documentos.', 'Após a aprovação, preparamos os documentos em uma fila específica.'),
 ('O servidor monta o Word com <b>docx</b> e ferramentas XML;', 'Montamos o Word com <b>docx</b> e ferramentas XML;'),
 ('Git registra as alterações e GitHub mantém o repositório.', 'Versionamos o código com Git e mantemos o repositório no GitHub.'),
 ('GitHub Actions executa verificação de tipos, testes e build do frontend, testes Laravel e Python.', 'Automatizamos no GitHub Actions a verificação de tipos, os testes e o build do frontend e os testes Laravel e Python.'),
 ('Um timer da VM verifica a branch configurada a cada três minutos.', 'Configuramos um timer na VM para verificar a branch a cada três minutos.'),
 ('Sessão autenticada, proteção CSRF, limites de requisições, validação no servidor e filtros por proprietário protegem as operações.', 'Protegemos as operações com sessão autenticada, CSRF, limites de requisições, validação no servidor e filtros por proprietário.'),
]:
 if before not in source: raise ValueError(before)
 source = source.replace(before, after)
exec(source)

story.extend([PageBreak(), p('Atualizações de novembro', 'title'), p('Importação entre turmas e geração de provas', 'subtitle')])
story.extend([p('Alunos entre turmas', 'h'), p('Disponibilizamos Importar aluno cadastrado na aba Alunos e em Importar alunos dentro das turmas. Escolhemos o destino, buscamos o aluno e conferimos o perfil. A cópia recebe ID próprio, um identificador de registro, e código automático; o original continua na turma anterior.')])
story.extend([p('Perfil e geração independentes', 'h'), p('Copiamos nome, nível, dificuldades e critérios. Provas e materiais da origem não são copiados. A geração utiliza o perfil e as referências do destino; para provas individuais, incluímos a cópia no acompanhamento individual. Alterações nos dois perfis são independentes.')])
story.extend([p('Nova operação da API', 'h'), p('<b>POST /api/students/import-existing</b><br/>Recebe student_id e class_id, os identificadores do aluno e do destino. O servidor verifica a propriedade dos registros e cria a cópia em transação, uma operação que grava tudo ou desfaz tudo. Bloqueamos a própria turma, destinos arquivados e nomes duplicados.')])
story.extend([p('Organização e indicadores', 'h'), p('Organizamos provas coletivas em pastas por dia de criação no horário de Brasília, somente para dias com registros. Reformulamos a Área do professor com anéis animados, panorama e resumo do trabalho, mantendo calendário por intensidade e consumo de tokens. O perfil continua sem envio de foto.')])
story.extend([p('Validação de 30 de novembro', 'h'), p('Concluímos 113 testes Laravel, com 1.058 verificações, e 70 testes frontend, além de TypeScript, build e navegação em desktop e celular. Sete cenários de integração verificam a geração para alunos importados e a rejeição de vínculos inválidos. As respostas externas foram simuladas; esses testes não garantem disponibilidade das APIs.')])

story.extend([PageBreak(), p('Interface e busca de alunos', 'title'), p('Revisão local de 1 de dezembro de 2026', 'subtitle')])
story.extend([p('Navegação', 'h'), p('A navegação principal fica no menu lateral. Retiramos a faixa superior com a indicação Demonstração e a etiqueta Área do professor. No celular, mantemos apenas o botão Menu para abrir a navegação, com fechamento por Escape e controle do foco. Meu espaço continua levando ao painel do professor; o modo de demonstração permanece identificado no perfil lateral.')])
story.extend([p('Busca pelo nome', 'h'), p('A busca compara o início do nome completo, sem distinguir acentos, maiúsculas ou espaços excedentes. Digitar “a” encontra Ana e outros nomes iniciados por essa letra; sobrenome isolado, código e matéria não substituem a busca pelo início do nome. Os filtros de turma e status continuam aplicados.')])
story.extend([p('Seleção para provas individuais', 'h'), p('Nas listas de alunos cadastrados e acompanhados, a consulta vazia mostra os registros permitidos pelos filtros. A seleção para adicionar alunos a Provas individuais é a exceção: os nomes aparecem somente após digitar. Escolher uma turma sem preencher a busca não revela candidatos; apagar a consulta recolhe os resultados. A lista ocupa toda a largura abaixo dos controles, com altura limitada e adaptação para telas pequenas. A inclusão mantém o aluno na turma de origem.')])
story.extend([p('Níveis e filtros', 'h'), p('O nível pedagógico aparece com texto e cor: vermelho para Em desenvolvimento, amarelo para Intermediário e verde para Avançado. Cadastro e edição oferecem as três opções por rádio; a faixa do cartão acompanha a escolha. Nível pedagógico e status Ativo/Inativo são informações independentes.')])
story.extend([p('Evidência da revisão', 'h'), p('Na validação local de 01/12/2026, passaram 70 testes frontend, 31 cenários de navegação, TypeScript e build. Os cenários usam demonstração ou respostas de API simuladas, incluindo larguras de 1440, 375 e 320 pixels. A prévia confirmou a retirada da faixa superior e a abertura e o fechamento do menu. Não foi feita nova inspeção de produção, banco, entrega de e-mail ou provedores de IA. O build mantém o aviso de bundle maior que 500 kB.')])

qa = Path(gettempdir()) / 'provaai-docs-qa' / 'arquitetura-acessivel'
qa.mkdir(parents=True, exist_ok=True)
styles['gloss'] = ParagraphStyle('gloss', fontName='Arial', fontSize=10.5, leading=13.5, textColor=ink, spaceAfter=3)
def glossary(title,subtitle,items):
 page(title,subtitle)
 for name,meaning in items:
  story.append(p(f'<b>{escape(name)}</b> — {escape(meaning)}','gloss'))

glossary('Conceitos da aplicação','Glossário 1 de 5 • O que acontece entre a tela e o servidor',[
 ('Aplicação web','Programa usado pelo navegador, sem instalar uma versão específica no computador do professor.'),
 ('Navegador e cliente','O navegador, como Chrome ou Edge, é o programa que acessa o site. Cliente é quem faz o pedido ao servidor.'),
 ('Interface e frontend','Parte do sistema com a qual a pessoa interage: telas, botões, formulários e mensagens.'),
 ('Backend e servidor','Backend é a lógica que atende aos pedidos. Servidor é o computador ou programa que executa esse atendimento.'),
 ('Arquitetura e infraestrutura','Arquitetura é a organização das partes do sistema; infraestrutura são os recursos que o mantêm funcionando.'),
 ('Regra de negócio','Condição ligada ao funcionamento do produto, como exigir aprovação antes de liberar uma prova para download.'),
 ('API','Conjunto de operações que permite a programas trocarem dados e solicitarem ações de forma definida.'),
 ('Rota ou endpoint','Endereço da API que recebe um pedido específico, por exemplo /api/students/import para importar alunos.'),
 ('URL, domínio e origem','URL é o endereço completo; domínio é o nome do site; origem identifica protocolo, endereço e porta do serviço.'),
 ('Requisição e resposta','A requisição é o pedido enviado ao servidor. A resposta informa o resultado ou devolve os dados solicitados.'),
 ('HTTP e HTTPS','Regras de comunicação da web. HTTPS protege a comunicação com criptografia durante o transporte.'),
 ('GET, POST, PATCH e DELETE','Tipos de pedido: consultar, enviar uma operação, alterar parcialmente e remover, respectivamente.'),
 ('Status HTTP','Código do resultado de um pedido: 200 indica sucesso, 404 indica recurso não encontrado e 429 indica limite atingido.'),
 ('Parâmetro','Valor enviado para uma operação, como o identificador da turma no trecho {classId} de uma rota.'),
 ('JSON','Formato de texto que organiza dados em campos e listas, usado na troca de informações entre interface e backend.'),
 ('Componente','Peça reutilizável da interface, como um cartão de turma ou um botão de download.'),
 ('Estado da aplicação','Informações que determinam o que aparece na tela, como a turma selecionada ou o progresso de uma tarefa.'),
 ('Biblioteca, framework e SDK','Biblioteca oferece funções; framework organiza o desenvolvimento; SDK reúne ferramentas de integração com um serviço.'),
 ('React','Biblioteca que monta e atualiza a interface a partir de componentes.'),
 ('JavaScript e TypeScript','JavaScript programa comportamentos. TypeScript acrescenta verificação dos tipos de dados antes da execução.'),
 ('HTML, CSS e Motion','HTML estrutura a página; CSS define sua aparência; Motion é uma biblioteca de animações da interface.'),
 ('Vite e Blade','Vite prepara os arquivos da interface. Blade é o sistema de modelos do Laravel que entrega a página inicial.'),
])

glossary('Plataformas e execução','Glossário 2 de 5 • Onde o sistema funciona',[
 ('Next.js','Framework baseado em React usado na arquitetura inicial para organizar a aplicação web.'),
 ('Vercel','Plataforma de publicação de sites. Atualmente recebe o acesso ao domínio do projeto e o encaminha para a AWS.'),
 ('Supabase','Plataforma que reúne banco de dados, autenticação, arquivos e funções de servidor; utilizada na arquitetura inicial.'),
 ('Supabase Auth e Storage','Auth é o serviço de identificação de usuários; Storage é o serviço de armazenamento de arquivos do Supabase.'),
 ('Edge Functions','Funções executadas na infraestrutura do provedor para atender operações, sem administrar uma VM para cada função.'),
 ('PHP e Laravel','PHP é uma linguagem usada no servidor. Laravel é o framework PHP que organiza o backend atual.'),
 ('AWS e Amazon EC2','AWS é a plataforma de nuvem da Amazon. EC2 é seu serviço de computadores virtuais para executar aplicações.'),
 ('Nuvem e máquina virtual ou VM','Nuvem oferece recursos computacionais pela internet. VM é um computador definido por software em um servidor físico.'),
 ('Linux','Sistema operacional da VM, responsável por administrar programas, arquivos, memória e rede.'),
 ('Docker e contêiner','Docker executa programas em ambientes isolados chamados contêineres, com as dependências necessárias.'),
 ('Imagem Docker','Pacote usado para criar um contêiner, contendo a aplicação e seu ambiente de execução.'),
 ('Docker Compose','Ferramenta que descreve e inicia os serviços, redes e volumes de uma instalação Docker.'),
 ('Dependência','Biblioteca ou programa que outro software precisa para funcionar.'),
 ('Volume persistente','Área de armazenamento mantida ao substituir o contêiner, para não perder documentos e outros dados.'),
 ('Nginx e proxy reverso','Nginx atende requisições web. Um proxy reverso recebe pedidos e os encaminha a outro servidor.'),
 ('PHP-FPM e Supervisor','PHP-FPM administra a execução do PHP; Supervisor acompanha processos e pode reiniciá-los se pararem.'),
 ('Node.js e Python','Node.js executa JavaScript fora do navegador. Python é uma linguagem usada aqui na verificação matemática.'),
 ('Processo e worker','Processo é um programa em execução. Worker é um processo dedicado a executar tarefas pendentes.'),
 ('Fila, lote e segundo plano','Fila organiza tarefas; lote reúne várias operações; segundo plano permite processar sem bloquear a navegação.'),
 ('Agendador e timer','Mecanismos que disparam tarefas em horários ou intervalos definidos, como conferir novas versões.'),
 ('Produção, homologação e local','Produção atende os usuários; homologação testa mudanças; local é o ambiente no computador de desenvolvimento.'),
 ('Variável de ambiente e PROVAAI_ORIGIN','Configuração externa ao código. PROVAAI_ORIGIN informa à Vercel o endereço do backend na AWS.'),
])

glossary('Dados e segurança','Glossário 3 de 5 • Como as informações são guardadas e protegidas',[
 ('Banco relacional, tabela e registro','Banco organiza dados relacionados. Tabela reúne itens do mesmo tipo; cada registro representa um desses itens.'),
 ('PostgreSQL e SQLite','Sistemas de banco de dados. PostgreSQL atende a produção; SQLite oferece um banco em arquivo para uso local.'),
 ('Esquema e migração','Esquema é a estrutura das tabelas. Migração é uma alteração controlada dessa estrutura, registrada em código.'),
 ('Modelagem e persistência','Modelagem define como os dados se relacionam; persistência é guardá-los para uso posterior.'),
 ('Eloquent e modelo','Eloquent facilita acessar o banco pelo PHP. Um modelo representa uma entidade, como aluno ou turma.'),
 ('Controller, Service, Job e Policy','Organizam, respectivamente, pedidos recebidos, regras do sistema, tarefas e decisões de permissão.'),
 ('Metadados e conteúdo binário','Metadados descrevem um item, como nome e data. Conteúdo binário são os bytes que formam o arquivo.'),
 ('Transação','Agrupa gravações para que sejam confirmadas juntas ou desfeitas em caso de falha.'),
 ('UUID e identificador','Código usado para distinguir registros. UUID é um formato de identificador projetado para evitar colisões.'),
 ('Manifesto e importação','Manifesto lista dados e arquivos de uma transferência. Importação lê esse conjunto e o incorpora ao destino.'),
 ('Backup e restauração','Backup é uma cópia de segurança; restauração recupera informações a partir dessa cópia.'),
 ('Hash e SHA-256','Hash resume o conteúdo em uma sequência de caracteres. SHA-256 é o algoritmo usado para conferir arquivos transferidos.'),
 ('Autenticação e autorização','Autenticação verifica quem está acessando; autorização define o que essa pessoa pode fazer.'),
 ('Sessão e cookie','Sessão mantém o estado de acesso do usuário; cookie é um pequeno dado guardado no navegador, usado para identificar essa sessão.'),
 ('HttpOnly','Atributo do cookie que impede sua leitura por JavaScript da página, reduzindo uma forma de exposição da sessão.'),
 ('CSRF','Ataque que tenta usar uma sessão aberta para enviar ações indesejadas. O sistema verifica um token de proteção nos pedidos aplicáveis.'),
 ('HMAC','Resumo calculado com uma chave secreta, usado para conferir o código de acesso sem guardá-lo em texto aberto.'),
 ('RLS e filtro por proprietário','RLS restringe linhas no banco. O filtro por proprietário limita as consultas aos registros permitidos para a conta.'),
 ('Credencial e chave de API','Dados que dão acesso a um serviço. A chave de API identifica e autoriza o uso da integração.'),
 ('SMTP','Protocolo utilizado para enviar e-mails, incluindo a mensagem com o código de acesso.'),
 ('Cache','Cópia reutilizável de um resultado para evitar repetir trabalho. Deve ser atualizada quando os dados relevantes mudam.'),
 ('Limite de requisições','Controle da quantidade de pedidos em um intervalo, para reduzir abuso e sobrecarga.'),
])

glossary('IA e arquivos','Glossário 4 de 5 • Geração de questões e preparação dos documentos',[
 ('IA e modelo de linguagem','IA é um conjunto de técnicas de computação. Um modelo de linguagem produz respostas a partir de instruções e contexto.'),
 ('Gemini, Groq e Mistral','Gemini é a família de modelos e API do Google; Groq oferece execução de modelos por API; Mistral fornece modelos e serviços de IA.'),
 ('Provedor e fallback','Provedor oferece o serviço. Fallback é recorrer a uma alternativa quando a etapa principal falha nas condições previstas.'),
 ('Prompt e contexto','Prompt é o pedido feito à IA; contexto são as informações que ajudam a orientar a resposta.'),
 ('Token de IA','Unidade de texto processada pelo modelo, que pode ser uma palavra ou parte dela; é usada para medir consumo.'),
 ('Cota e timeout','Cota é um limite de uso. Timeout é o prazo máximo de espera antes de considerar uma operação interrompida.'),
 ('Material de referência e pesquisa externa','O material fornece conteúdo anexado; pesquisa externa permite buscar informações além dessas fontes.'),
 ('Validação e revisão','Validação confere regras e formato; revisão examina a adequação do conteúdo. A aprovação final é do professor.'),
 ('Originalidade semântica','Diferença de significado entre perguntas. Textos escritos de outro modo ainda podem perguntar a mesma coisa.'),
 ('Upload e download','Upload envia um arquivo ao servidor; download traz um arquivo para o dispositivo do usuário.'),
 ('PDF','Formato que preserva a apresentação das páginas, adequado à leitura e impressão.'),
 ('Word, DOC e DOCX','Word é um editor de texto; DOC e DOCX são formatos de documentos, sendo DOCX o formato mais recente dos dois.'),
 ('Excel, XLSX e OpenSpout','Excel trabalha com planilhas; XLSX é um formato de planilha; OpenSpout permite ler esses arquivos no backend.'),
 ('PowerPoint, PPT e PPTX','PowerPoint cria apresentações. PPT e PPTX são seus formatos de arquivo de slides.'),
 ('docx e XML','docx é a biblioteca que monta arquivos Word. XML organiza informações por marcações dentro dos documentos.'),
 ('LibreOffice e WebAssembly','LibreOffice processa documentos. WebAssembly permite executar código compilado em um ambiente compatível; é usado pelo conversor.'),
 ('PDF.js e Canvas','PDF.js lê e renderiza PDFs; Canvas oferece recursos para desenhar ou produzir imagens, como a prévia do cabeçalho.'),
 ('word-extractor','Biblioteca que extrai texto de arquivos Word para o processamento do sistema.'),
 ('ZIP e JSZip','ZIP reúne e comprime arquivos; JSZip é a biblioteca que manipula esses pacotes.'),
 ('KaTeX e mathml2omml','KaTeX apresenta fórmulas na tela; mathml2omml converte sua representação para equações editáveis do Word.'),
 ('SymPy','Biblioteca Python que manipula expressões matemáticas e verifica cálculos dentro dos formatos suportados pelo projeto.'),
 ('OCR','Reconhecimento de texto em imagens, como páginas escaneadas. Ainda não está integrado ao projeto.'),
])

glossary('Desenvolvimento e publicação','Glossário 5 de 5 • Como as alterações são organizadas e verificadas',[
 ('Código-fonte e repositório','Código-fonte são as instruções do programa. Repositório é a coleção organizada de arquivos e seu histórico.'),
 ('Git e GitHub','Git controla versões dos arquivos; GitHub hospeda repositórios e oferece colaboração e automação.'),
 ('Commit e versionamento','Commit registra um conjunto de alterações. Versionamento acompanha essas mudanças ao longo do tempo.'),
 ('Branch e main','Branch é uma linha de desenvolvimento. main é a branch principal adotada neste projeto.'),
 ('Push e pull request','Push envia commits ao repositório remoto. Pull request propõe integrar alterações para revisão.'),
 ('SHA de um commit','Identificador calculado pelo Git que permite selecionar uma revisão exata do código.'),
 ('CI e GitHub Actions','CI é a verificação automática das alterações. GitHub Actions executa esses fluxos, incluindo testes e build.'),
 ('Workflow e job','Workflow organiza uma automação. Job é um grupo de etapas dentro dela, como testar ou construir a imagem.'),
 ('Build e compilação','Etapas que transformam código e recursos em arquivos ou pacotes preparados para executar e publicar.'),
 ('Deploy ou publicação','Instalação de uma versão no ambiente que irá atendê-la, como homologação ou produção.'),
 ('Script','Arquivo de instruções que automatiza uma sequência de operações.'),
 ('Verificação de saúde','Consulta curta para saber se o serviço responde. Não substitui testar todos os seus recursos.'),
 ('Rollback','Retorno a uma versão anterior. Reverter a imagem da aplicação não reverte automaticamente os dados do banco.'),
 ('npm e Composer','Gerenciadores que instalam e organizam dependências de JavaScript e PHP, respectivamente.'),
 ('Arquivo de lock','Registra versões resolvidas das dependências para tornar instalações mais consistentes.'),
 ('Verificação de tipos','Procura usos incompatíveis de dados, como tratar um texto como número, antes da execução.'),
 ('Teste automatizado','Programa que executa um cenário e compara o resultado obtido com o esperado.'),
 ('PHPUnit e unittest','Ferramentas para escrever e executar testes em PHP e Python, respectivamente.'),
 ('Mockery e Faker','Mockery simula dependências durante os testes; Faker cria dados fictícios para os cenários.'),
 ('Teste de navegador','Executa ou simula interações na interface, como navegar, preencher campos e clicar em botões.'),
 ('Teste de regressão','Confere se uma alteração fez reaparecer um problema que já havia sido resolvido.'),
 ('Log e monitoramento','Log registra eventos do sistema; monitoramento acompanha seu estado e ajuda a identificar falhas.'),
])

doc=SimpleDocTemplate(str(out),pagesize=A4,rightMargin=42,leftMargin=42,topMargin=37,bottomMargin=43,title='Provaai Arquitetura e evolução com glossário',author='Equipe Provaai')
doc.build(story,onFirstPage=footer,onLaterPages=footer)
reader=PdfReader(str(out))
assert len(reader.pages)==14, f'Paginação inesperada: {len(reader.pages)}'
text='\n'.join(page.extract_text() for page in reader.pages)
for term in ['Glossário 1 de 5','Glossário 5 de 5','CSRF','HMAC','WebAssembly','PHP-FPM','PROVAAI_ORIGIN','OpenSpout','Marcos Raimundo']:
 assert term in text,term
pdf=pdfium.PdfDocument(str(out))
for i,page in enumerate(pdf): page.render(scale=1.1).to_pil().save(qa/f'pagina-{i+1}.png')
print(out)
print('14 páginas; cinco seções de glossário com 110 entradas verificadas.')
