from tempfile import gettempdir
from pathlib import Path
from xml.sax.saxutils import escape
from reportlab.pdfgen import canvas
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
import pypdfium2 as pdfium
from pypdf import PdfReader

root = Path(__file__).resolve().parents[2]
out = root / 'docs/apresentacao/Provaai-Resumo-Tecnico.pdf'
out.parent.mkdir(parents=True, exist_ok=True)
qa = Path(gettempdir()) / 'provaai-docs-qa' / 'resumo-tecnico'
qa.mkdir(parents=True, exist_ok=True)
pdfmetrics.registerFont(TTFont('Arial', 'C:/Windows/Fonts/arial.ttf'))
pdfmetrics.registerFont(TTFont('ArialBold', 'C:/Windows/Fonts/arialbd.ttf'))
pdfmetrics.registerFontFamily('Arial', normal='Arial', bold='ArialBold')
ink = colors.HexColor('#182332')
styles = {
 'title': ParagraphStyle('title', fontName='ArialBold', fontSize=24, leading=29, textColor=ink, spaceAfter=10),
 'subtitle': ParagraphStyle('subtitle', fontName='Arial', fontSize=11, leading=16, textColor=colors.HexColor('#526070'), spaceAfter=15),
 'body': ParagraphStyle('body', fontName='Arial', fontSize=10.5, leading=15, textColor=ink, spaceAfter=9),
 'h': ParagraphStyle('h', fontName='ArialBold', fontSize=13, leading=18, spaceBefore=13, spaceAfter=8, textColor=ink),
 'cell': ParagraphStyle('cell', fontName='Arial', fontSize=11, leading=14, textColor=colors.black),
 'head': ParagraphStyle('head', fontName='ArialBold', fontSize=11, leading=14, textColor=colors.black),
 'route': ParagraphStyle('route', fontName='Arial', fontSize=10.5, leading=13.5, textColor=colors.black),
 'small': ParagraphStyle('small', fontName='Arial', fontSize=8.5, leading=12, textColor=colors.HexColor('#526070')),
}
def p(text, style='body'):
 return Paragraph(text, styles[style])
def table(headers, rows, widths, route=False):
 data = [[p(escape(x), 'head') for x in headers]]
 data += [[p(escape(x), 'route' if route and i==0 else 'cell') for i,x in enumerate(row)] for row in rows]
 t = Table(data, colWidths=widths, repeatRows=1, hAlign='LEFT')
 t.setStyle(TableStyle([
  ('BACKGROUND',(0,0),(-1,0),colors.HexColor('#E8EDF3')),
  ('BACKGROUND',(0,1),(-1,-1),colors.white),
  ('GRID',(0,0),(-1,-1),.5,colors.HexColor('#D9D9D9')),
  ('VALIGN',(0,0),(-1,-1),'MIDDLE'),
  ('LEFTPADDING',(0,0),(-1,-1),9),('RIGHTPADDING',(0,0),(-1,-1),9),
  ('TOPPADDING',(0,0),(-1,-1),5.5),('BOTTOMPADDING',(0,0),(-1,-1),5.5),
 ]))
 return t
def footer(c, doc):
 c.setFont('Arial',8)
 c.setFillColor(colors.HexColor('#526070'))
 c.drawString(42,27,'PROVAAI  |  Resumo técnico para apresentação  |  01/12/2026')
 c.drawRightString(A4[0]-42,27,f'{doc.page} / 4')

story = [p('Provaai','title'),p('Resumo técnico para apresentação em sala de aula','subtitle'),
 p('Desenvolvemos uma aplicação web para organizar turmas e alunos, gerar provas personalizadas e exportar avaliações e gabaritos. Integramos interface, regras de negócio, banco de dados e serviços de inteligência artificial.'),
 p('Tecnologias e responsabilidades','h')]
story.append(table(['Tecnologia','Uso no projeto'],[
 ('React + TypeScript','Interface interativa, componentes reutilizáveis e verificação de tipos.'),
 ('Vite','Desenvolvimento e preparação dos arquivos da interface para publicação.'),
 ('PHP + Laravel','Backend com autenticação, rotas, regras de negócio e processamento de provas.'),
 ('PostgreSQL + Eloquent','Banco relacional e acesso aos registros de professores, turmas, alunos e provas.'),
 ('Gemini + Groq','Geração e revisão de questões. Groq atua como alternativa em falhas do Gemini.'),
 ('Python + SymPy e KaTeX','Verificação de cálculos suportados e exibição de fórmulas na interface.'),
 ('OpenSpout, docx, PDF.js e LibreOffice','Importação de planilhas, leitura de materiais e produção ou conversão de documentos.'),
 ('Docker + AWS + Vercel','Aplicação em contêineres na AWS; a Vercel encaminha o acesso público ao servidor.'),
 ('GitHub + GitHub Actions','Versionamento do código e verificações automatizadas das alterações.'),
 ],[170,341]))
story += [p('Arquitetura da aplicação','h'),p('<b>Interface React → API Laravel → banco de dados e serviços</b>'),
 p('Utilizamos requisições HTTP e respostas em JSON na comunicação entre navegador e servidor. Centralizamos no Laravel a validação das operações, o acesso ao banco e a coordenação de arquivos, filas e chamadas aos provedores de IA.'),
 PageBreak(),p('Rotas e funcionamento','title'),p('Os endpoints conectam as ações da interface às operações do backend.','subtitle')]
story.append(table(['Método e rota','Finalidade'],[
 ('GET /','Carregar a interface React.'),
 ('POST /api/auth/code','Solicitar ou validar o código de acesso enviado por e-mail.'),
 ('GET /api/auth/session','Consultar a sessão do professor.'),
 ('POST /api/data/{resource}','Consultar, cadastrar, editar ou excluir registros permitidos.'),
 ('POST /api/students/import','Importar alunos por planilha.'),
 ('GET ou POST\n/api/classes/{classId}/materials','Listar ou anexar materiais de referência da turma.'),
 ('POST /api/generate','Gerar uma prova.'),
 ('POST /api/exam-batch','Acionar o processamento de provas em lote.'),
 ('POST /api/export/exam','Exportar a avaliação ou o gabarito.'),
 ('GET /api/teacher/dashboard','Consultar estatísticas e consumo de IA.'),
 ],[241,270],True))
story += [Spacer(1,7),p('As rotas estão em <b>routes/web.php</b>. GET consulta dados; POST envia solicitações. Campos entre chaves representam parâmetros, como o identificador de uma turma.','small'),
 p('Geração e revisão das provas','h'),
 p('O professor define conteúdos e quantidade de questões. O backend reúne o contexto e os materiais anexados, solicita a geração e valida estrutura, alternativas e aderência ao conteúdo. O lote é processado em uma fila em segundo plano. A prova fica como rascunho até a aprovação do professor.'),
 p('Segurança e qualidade','h'),
 p('Implementamos autenticação por código de e-mail, sessões, proteção CSRF, limites de requisições e verificação de propriedade dos registros. Restringimos o acesso aos dados de cada professor por essas verificações.'),
 p('A validação do projeto inclui testes de backend com <b>PHPUnit</b>, testes com <b>Node.js</b>, verificação de tipos com <b>TypeScript</b> e testes de navegação.'),
 p('Base técnica: package.json, composer.json, routes/web.php, controladores, serviços e configurações de publicação do repositório.','small')]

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

doc = SimpleDocTemplate(str(out),pagesize=A4,rightMargin=42,leftMargin=42,topMargin=38,bottomMargin=42,title='Provaai Resumo técnico',author='Provaai')
doc.build(story,onFirstPage=footer,onLaterPages=footer)
reader = PdfReader(str(out))
assert len(reader.pages)==4, len(reader.pages)
text='\n'.join(page.extract_text() for page in reader.pages)
for needle in ['TypeScript','/api/generate','/api/students/import','CSRF','PostgreSQL']:
 assert needle in text,needle
pdf=pdfium.PdfDocument(str(out))
for i,page in enumerate(pdf):
 page.render(scale=1.4).to_pil().save(qa/f'pagina-{i+1}.png')
print(str(out))
print('4 páginas; conteúdo e extração de texto conferidos.')
