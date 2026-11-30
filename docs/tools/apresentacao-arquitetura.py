from tempfile import gettempdir
from pathlib import Path
# Reutiliza somente estilos e utilitários do resumo, sem executar sua geração.
base = Path(__file__).resolve().with_name('resumo-apresentacao.py').read_text(encoding='utf-8')
exec(base.split('story = [')[0].replace('Paragraph(text, styles[style])', "Paragraph(text.replace(chr(10), '<br/>'), styles[style])"))
from reportlab.platypus import Flowable
out = root / 'docs/apresentacao/Provaai-Arquitetura-e-Evolucao.pdf'
qa = Path(gettempdir()) / 'provaai-docs-qa' / 'arquitetura-evolucao'
qa.mkdir(parents=True, exist_ok=True)
story=[]
def page(title,subtitle):
 if story: story.append(PageBreak())
 story.extend([p(title,'title'),p(subtitle,'subtitle')])
def section(title,text):
 story.extend([p(title,'h'),p(text)])
def step(n,title,text):
 story.append(p(f'<b>{n}. {title}</b> {text}'))
def footer(c,doc):
 c.setFont('Arial',8);c.setFillColor(colors.HexColor('#526070'))
 c.drawString(42,27,'PROVAAI  |  Arquitetura e evolução  |  30/11/2026')
 c.drawRightString(A4[0]-42,27,f'{doc.page} / 7')

page('Provaai por dentro','Visão técnica para apresentação em sala de aula')
story.append(p('O Provaai é uma aplicação web que ajuda professores a organizar turmas e alunos, preparar avaliações personalizadas, revisar questões e exportar provas e gabaritos. Este material explica sua evolução e o caminho percorrido desde o acesso ao site até a entrega dos arquivos.'))
section('O percurso do projeto','A primeira arquitetura combinava <b>Next.js, Vercel e Supabase</b>. A evolução transferiu o backend para <b>Laravel em uma máquina virtual da AWS</b>, preservando React na interface e a Vercel como entrada pública. O banco de produção continuou sendo PostgreSQL, agora na infraestrutura da AWS.')
story.append(table(['Etapa','Evolução registrada'],[
 ('Início de novembro','Desenvolvimento inicial com Next.js e Supabase. O primeiro commit disponível é de 05/11/2026; o início em 04/11 é aproximado.'),
 ('10/11/2026','Preparação da VM de homologação na AWS, Docker, PostgreSQL e testes de login, importação e exportação.'),
 ('11/11/2026','Transferência validada dos dados e arquivos; entrada em produção do Laravel pelo domínio público da Vercel.'),
 ('Evolução posterior','Aprimoramentos de fórmulas, downloads, importação Excel, materiais de referência, indicadores e recuperação de falhas dos provedores.'),
 ],[128,383]))
section('O que o professor faz no sistema','Cadastra turmas e perfis pedagógicos; importa alunos por Excel; escolhe modelos de diagramação; anexa conteúdos; prepara provas coletivas ou individuais; revisa e aprova as questões; baixa PDF, Word ou gabarito; acompanha provas por período e consumo informado de tokens.')
section('Equipe e contexto acadêmico','<b>IFTO — Campus Paraíso do Tocantins</b><br/>Bacharelado em Sistemas de Informação<br/>Disciplina: Linguagens e Técnicas de Programação III<br/>Professor: <b>Marcos Raimundo</b><br/>Integrantes: Fernando de Paula Matos, Vinicius Celestino, João Francisco e Gabriel Gutemberg.')
story.append(p('Escopo: síntese do código e do histórico disponíveis em 30/11/2026. Os registros de evolução distinguem alterações locais de publicações; este documento não atesta que toda mudança local já esteja em produção.','small'))

page('Do Supabase ao Laravel','A migração mudou a organização do backend e a infraestrutura')
section('Como funcionava inicialmente','O <b>Next.js</b> organizava a aplicação web publicada na Vercel. O <b>Supabase</b> reunia serviços de backend: PostgreSQL, autenticação, armazenamento de arquivos e Edge Functions. O cliente utilizava o SDK do Supabase, e políticas de acesso por linha, conhecidas como <b>RLS</b>, participavam do isolamento dos dados.')
story.append(table(['Responsabilidade','Arquitetura inicial','Arquitetura atual'],[
 ('Interface web','React com Next.js','React + TypeScript + Vite; página inicial entregue por Blade'),
 ('Autenticação','Supabase Auth','Código por e-mail e sessão Laravel'),
 ('Regras de negócio','Integração com Supabase e Edge Functions','Controllers, Services, Jobs e Policies do Laravel'),
 ('Dados','PostgreSQL no Supabase','PostgreSQL na AWS, acessado pelo Eloquent'),
 ('Arquivos','Supabase Storage','Armazenamento privado persistente na AWS'),
 ('Execução do backend','Serviços distribuídos entre as plataformas','PHP, filas e processos auxiliares na VM'),
 ],[122,180,209]))
section('O resultado técnico da mudança','O Laravel passou a centralizar autenticação, autorização, acesso aos dados, geração, compartilhamentos e documentos. A VM permite manter workers e conversores em execução. Em contrapartida, a equipe passou a administrar processos, permissões, atualizações, backups e disponibilidade do servidor.')
section('Como os dados foram transferidos','Foi exportado um manifesto com contas, tabelas e anexos vinculados. O importador validou referências, proprietários e hashes SHA-256 dos arquivos, preservando os UUIDs. Houve ensaio em banco isolado, restauração de backup e comparação com a origem antes do corte.')
story.append(p('O corte registrado em 11/11 bloqueou novas gravações da aplicação antiga para evitar divergência entre as bases. As sessões não foram reaproveitadas: os professores passaram a entrar novamente por código de e-mail. O diretório <b>database/legacy-supabase</b> permanece como referência histórica; suas migrações não são as do banco atual.'))

class Architecture(Flowable):
 def __init__(self): Flowable.__init__(self); self.width=511;self.height=202
 def draw(self):
  c=self.canv
  boxes=[(0,145,150,44,'Navegador','React no dispositivo'),(180,145,150,44,'Vercel','Entrada pública HTTPS'),(361,145,150,44,'AWS EC2','Nginx e Laravel'),(0,44,150,49,'PostgreSQL','Dados, sessões e filas'),(180,44,150,49,'Arquivos privados','Modelos, anexos e provas'),(361,44,150,49,'Serviços auxiliares','IA, SMTP e conversão')]
  for x,y,w,h,a,b in boxes:
   c.setFillColor(colors.HexColor('#F3F5F8'));c.setStrokeColor(colors.HexColor('#B8C2CE'));c.roundRect(x,y,w,h,5,fill=1,stroke=1)
   c.setFillColor(ink);c.setFont('ArialBold',10);c.drawCentredString(x+w/2,y+h-17,a);c.setFont('Arial',8.5);c.drawCentredString(x+w/2,y+12,b)
  c.setStrokeColor(ink);c.setFillColor(ink)
  for x in (150,330):
   c.line(x,167,x+30,167);c.line(x+30,167,x+25,170);c.line(x+30,167,x+25,164)
  c.line(436,145,436,116);c.line(75,116,436,116)
  for x in (75,255,436):
   c.line(x,116,x,93);c.line(x,93,x-3,99);c.line(x,93,x+3,99)
  c.setFont('Arial',8);c.drawString(0,17,'As setas resumem o caminho das solicitações e as dependências do backend.')

page('Vercel e a VM da AWS','O endereço público e a execução da aplicação têm papéis distintos')
story.append(Architecture())
section('O papel atual da Vercel','O professor continua acessando <b>provaai.vercel.app</b>. A configuração atual usa a Vercel como <b>proxy reverso</b>: ela recebe as requisições e as encaminha à origem HTTPS da AWS. A variável <b>PROVAAI_ORIGIN</b> indica esse destino, com configuração separada para prévia e produção.')
story.append(p('No build, <b>deploy/check-origin.mjs</b> verifica <b>/up</b> e <b>/api/config</b> e gera as regras de encaminhamento. Em produção, também exige a indicação de IA configurada. Isso verifica configuração e resposta do backend, mas não garante que o provedor de IA esteja disponível naquele instante. O Laravel não é executado pela Vercel.'))
section('O que roda na AWS','A VM do <b>Amazon EC2</b> fornece o ambiente Linux. <b>Docker</b> empacota a aplicação e suas dependências; <b>Compose</b> configura serviços e volumes. <b>Nginx</b> recebe HTTP e entrega arquivos públicos, e <b>PHP-FPM</b> executa o Laravel. O <b>Supervisor</b> mantém o servidor, os workers e o agendador em execução.')
story.append(p('O PostgreSQL armazena os registros. Os documentos ficam em volume persistente privado. <b>Node.js</b> executa ferramentas auxiliares de leitura e conversão; não é o servidor principal da API. <b>Python</b> executa a conferência matemática local.'))
section('Ambientes separados','Produção e homologação têm bancos, arquivos e chaves próprios. A homologação serve para validar mudanças antes da publicação. Localmente, o projeto também pode utilizar SQLite. A origem AWS precisa estar saudável: o domínio da Vercel disponível não substitui o backend.')

page('Interface e rotas da API','Do clique na tela à execução de uma regra de negócio')
story.append(p('<b>React</b> organiza as telas em componentes; <b>TypeScript</b> verifica tipos; <b>Vite</b> prepara os arquivos; <b>CSS, Motion e ícones animados</b> cuidam da apresentação. A navegação interna usa estado da aplicação e o histórico do navegador. As telas do menu não correspondem necessariamente a URLs distintas.'))
story.append(p('As rotas HTTP estão em <b>routes/web.php</b>, mesmo tendo prefixo <b>/api</b>. Elas usam sessão e proteção CSRF. O frontend envia dados e recebe principalmente <b>JSON</b>. GET consulta; POST solicita operações; PATCH altera configurações; DELETE remove recursos autorizados.'))
story.append(table(['Método e endereço','Responsabilidade'],[
 ('GET /','Entregar a página inicial com React.'),
 ('GET /api/config','Informar o backend e a presença de configuração de IA.'),
 ('POST /api/auth/code','Solicitar ou validar o código de e-mail.'),
 ('GET /api/auth/session\nPOST /api/auth/logout','Consultar a sessão ou sair da conta.'),
 ('POST /api/data/{resource}','Consultar e gravar recursos permitidos, conforme a operação enviada.'),
 ('POST /api/actions/{action}','Executar ações como compartilhamento e início de lote.'),
 ('POST /api/students/import','Conferir e importar uma planilha de alunos.'),
 ('GET, POST ou PATCH\n/api/classes/{classId}/materials','Listar materiais, enviar arquivos ou ajustar a pesquisa externa.'),
 ('GET ou DELETE\n/api/classes/{classId}/materials/{materialId}','Baixar ou remover um material da turma.'),
 ('GET, POST ou DELETE\n/api/files/{bucket}','Consultar, enviar ou remover arquivos permitidos.'),
 ('POST /api/template/process','Processar um modelo de prova.'),
 ('POST /api/generate\nPOST /api/exam-batch','Gerar uma prova ou acionar o processamento do lote.'),
 ('POST /api/export/exam\nGET /api/export/progress/{id}','Exportar documentos e acompanhar o progresso.'),
 ('GET /api/teacher/dashboard','Consultar indicadores da conta do professor.'),
 ],[244,267],True))
story.append(Spacer(1,9))
story.append(p('As chaves entre { } representam parâmetros. A rota genérica de dados aceita uma lista controlada de recursos e campos; não permite executar consultas arbitrárias ao banco. O endpoint de saúde <b>/up</b> é configurado na inicialização do Laravel.','small'))

page('Dados e acesso dos professores','Organização das informações e isolamento entre contas')
section('Modelagem e persistência','O banco mantém professores, turmas, alunos, provas, modelos, materiais, convites de cópia e eventos de uso de IA. Uma turma reúne alunos e avaliações; cada registro de negócio possui vínculo com o professor responsável. <b>Eloquent</b> representa essas tabelas como modelos PHP, enquanto as <b>migrações</b> versionam alterações do esquema.')
story.append(table(['Informação','Como é tratada'],[
 ('Prova','Metadados no banco e questões estruturadas, com instruções, alternativas, respostas e pontuação.'),
 ('Perfil pedagógico','Dificuldades, critérios e nível orientam a personalização; a preparação registra o contexto utilizado.'),
 ('Arquivos','Conteúdo binário no armazenamento privado; registros e referências ficam no banco.'),
 ('Sessão, cache e fila','Usam o banco nesta configuração, compartilhado pelos processos web e workers.'),
 ('Uso de IA','Registra provedor, modelo, etapa, tokens informados, duração e status HTTP; não grava o prompt nessa tabela.'),
 ],[126,385]))
section('Login por e-mail','O professor solicita um código de seis dígitos. O Laravel envia a mensagem por SMTP, valida o código e cria a sessão. O código tem validade e limites de tentativas; seu resumo HMAC é armazenado em vez do valor em texto aberto. O cookie de sessão HttpOnly autentica as próximas requisições, e o login regenera a sessão.')
section('Importação de alunos','O professor baixa o modelo Excel, preenche os dados, escolhe uma turma e confere a prévia. A importação XLSX usa <b>OpenSpout</b>, admite até 500 alunos e arquivo de até 5 MB. Os códigos na turma são atribuídos pelo servidor, com validações e transação para evitar gravação parcial.')
section('Compartilhamento e privacidade','O acesso é filtrado pelo proprietário autenticado, inclusive em uploads, downloads e vínculos entre turma e aluno. Um convite aceito cria uma <b>cópia independente</b> para o destinatário; não concede acesso à turma original. Os materiais privados e as provas do remetente não acompanham a cópia da turma.')
story.append(p('Importar uma planilha cadastra os dados fornecidos na conta de destino; não abre acesso à conta que originou o arquivo. A aba do professor apresenta calendário de atividade, provas por período e consumo de tokens; a ausência de medição não é tratada como consumo zero.'))

page('Geração e documentos','Como a prova passa do pedido do professor ao arquivo final')
step(1,'Preparação do contexto.','O professor escolhe matéria, tópicos, quantidade e distribuição de questões. O Laravel reúne perfil pedagógico, modelo e fontes disponíveis, sem enviar nome ou e-mail do aluno no contexto pedagógico.')
step(2,'Materiais de referência.','PDF, Word e PowerPoint são lidos no envio. O texto e a preferência de pesquisa são preservados na preparação. Sem anexos, a geração continua pelos conteúdos informados. Com anexos e pesquisa externa desativada, a revisão exige apoio nas fontes.')
step(3,'Chamada aos provedores.','Gemini é o provedor principal. Groq atua como reserva quando configurado e nas falhas previstas; Mistral existe como opção de configuração. As chaves ficam no backend. A pesquisa externa usa um fluxo próprio e pode adicionar tempo ao pedido.')
step(4,'Validação e revisão.','O sistema confere quantidade, distribuição, estrutura, alternativas distintas e correspondência do gabarito. Também verifica repetição textual no conjunto consultado e pede uma revisão de aderência à matéria e aos materiais. Essas verificações não certificam originalidade semântica absoluta.')
step(5,'Fila e rascunho.','Workers processam os lotes em segundo plano. Reservas temporárias evitam que dois trabalhadores executem a mesma etapa. A prova só é salva após as verificações exigidas e permanece sujeita à revisão e aprovação do professor.')
section('Modelos de prova não são materiais de estudo','O <b>modelo</b> orienta a diagramação: o PDF fornece o recorte visual do cabeçalho, e o Word permite aproveitar estrutura e formatação. O <b>material da turma</b> fornece o conteúdo pedagógico. Cada finalidade tem seu próprio processamento.')
section('Do DOCX ao PDF','Depois da aprovação, uma fila específica prepara documentos. O servidor monta o Word com <b>docx</b> e ferramentas XML; <b>LibreOffice WebAssembly</b>, acionado por Node, faz a conversão para PDF. <b>PDF.js e Canvas</b> ajudam a extrair cabeçalhos, <b>word-extractor</b> lê Word e <b>JSZip</b> reúne arquivos em ZIP.')
story.append(p('Arquivos prontos podem ser reutilizados para a <b>mesma versão da prova</b>, evitando reconversão. Uma alteração invalida a aprovação e a versão do documento. Esse cache não é um banco de perguntas reutilizadas entre avaliações.'))
section('Fórmulas e limites de leitura','<b>KaTeX</b> mostra fórmulas; <b>mathml2omml</b> produz equações editáveis no Word; <b>Python e SymPy</b> verificam cálculos suportados. Casos não reconhecidos exigem revisão. Não há OCR integrado: PDFs digitalizados e slides com animações ou elementos visuais complexos podem não fornecer texto útil.')

page('Publicação e qualidade','Como as mudanças chegam ao site e como são verificadas')
step(1,'Versionamento.','Git registra as alterações e GitHub mantém o repositório. Colaboradores seguem o fluxo de pull request, aprovação do responsável e CI. O histórico permite identificar o que mudou e qual revisão foi publicada.')
step(2,'Validação automática.','GitHub Actions executa verificação de tipos, testes e build do frontend, testes Laravel e Python. Outro job constrói a imagem Docker e testa migração/importação em PostgreSQL isolado e processamento de documentos.')
step(3,'Publicação na AWS.','Um timer da VM verifica a branch configurada a cada três minutos. O script exige sucesso do CI para o SHA escolhido, constrói a imagem, aplica as migrações e troca o contêiner da aplicação.')
step(4,'Conferência da versão.','O processo testa /up e /api/config. Se a troca falhar, tenta restaurar a imagem anterior. Essa recuperação não desfaz automaticamente mudanças no banco: compatibilidade e backup continuam necessários.')
story.append(p('<b>Vercel e AWS têm publicações distintas.</b> O push também pode iniciar o build da Vercel, mas a mensagem de sucesso da Vercel não comprova que o backend da VM já recebeu a nova versão. Migrações precisam acompanhar as alterações de código.'))
section('Segurança aplicada','Sessão autenticada, proteção CSRF, limites de requisições, validação no servidor e filtros por proprietário protegem as operações. Arquivos ficam fora da pasta pública. Credenciais são mantidas em variáveis privadas, sem entrar no Git ou no JavaScript do navegador. Os backups devem incluir <b>banco e documentos</b>.')
section('Testes e manutenção','<b>PHPUnit, Mockery e Faker</b> apoiam testes do backend; o executor do <b>Node.js</b> cobre regras e documentos; <b>TypeScript</b> verifica os tipos; testes de navegador cobrem navegação; <b>unittest</b> valida o verificador matemático. <b>npm</b> e <b>Composer</b> gerenciam as dependências, com versões registradas nos arquivos de lock.')
section('Limites que devem ser apresentados','A geração depende de disponibilidade, cotas e qualidade dos provedores. Filas, leitura prévia dos materiais e cache de documentos reduzem trabalho repetido, mas não garantem resposta imediata. O professor continua responsável pela revisão. Gratuidade de uma API não significa custo zero para VM, armazenamento ou outros serviços.')
story.append(p('<b>Fontes internas consultadas</b><br/>README.md; docs/MIGRACAO-LARAVEL.md; docs/GUIA-TECNICO.md; docs/SEGURANCA-LEGADO.md; docs/PDF-E-ARQUIVOS.md; docs/ESPECIFICACAO-LTP3-PROVAAI.md; routes/web.php; bootstrap/app.php; deploy/check-origin.mjs; deploy/release.sh; deploy/supervisord.conf; .github/workflows/validate.yml; package.json e composer.json.','small'))

doc=SimpleDocTemplate(str(out),pagesize=A4,rightMargin=42,leftMargin=42,topMargin=37,bottomMargin=43,title='Provaai Arquitetura e evolução',author='Equipe Provaai')
doc.build(story,onFirstPage=footer,onLaterPages=footer)
reader=PdfReader(str(out))
assert len(reader.pages)==7, f'Paginação inesperada: {len(reader.pages)}'
alltext='\n'.join(page.extract_text() for page in reader.pages)
for term in ['Supabase','Next.js','PROVAAI_ORIGIN','Laravel','SHA-256','/api/students/import','SymPy','Marcos Raimundo']:
 assert term in alltext,term
pdf=pdfium.PdfDocument(str(out))
for i,page in enumerate(pdf): page.render(scale=1.25).to_pil().save(qa/f'pagina-{i+1}.png')
print(out)
print(f'{len(reader.pages)} páginas; conteúdo extraído e conferido.')
