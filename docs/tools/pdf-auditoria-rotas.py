"""Converte a auditoria e seus anexos em PDF vetorial com tabelas legíveis."""
from pathlib import Path
import html
import re
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, PageBreak, LongTable, TableStyle

ROOT = Path(__file__).resolve().parents[2]
BASE = ROOT / 'docs/relatorios/2026-12-02-auditoria-rotas'
OUTPUT = BASE / 'Provaai-Auditoria-de-Rotas-e-Funcionalidades.pdf'
for name, file in [('Arial', 'arial.ttf'), ('Arial-Bold', 'arialbd.ttf'), ('Arial-Italic', 'ariali.ttf'), ('Arial-BoldItalic', 'arialbi.ttf')]:
    pdfmetrics.registerFont(TTFont(name, str(Path('C:/Windows/Fonts') / file)))
pdfmetrics.registerFontFamily('Arial', normal='Arial', bold='Arial-Bold', italic='Arial-Italic', boldItalic='Arial-BoldItalic')

INK = colors.HexColor('#172536')
PURPLE = colors.HexColor('#50369b')
styles = {
    'body': ParagraphStyle('body', fontName='Arial', fontSize=10.5, leading=14, textColor=INK, spaceAfter=6, splitLongWords=True),
    'title': ParagraphStyle('title', fontName='Arial-Bold', fontSize=22, leading=27, textColor=INK, spaceAfter=17, keepWithNext=True),
    'h2': ParagraphStyle('h2', fontName='Arial-Bold', fontSize=15, leading=20, textColor=PURPLE, spaceBefore=15, spaceAfter=9, keepWithNext=True),
    'h3': ParagraphStyle('h3', fontName='Arial-Bold', fontSize=12, leading=17, textColor=INK, spaceBefore=12, spaceAfter=7, keepWithNext=True),
    'cell': ParagraphStyle('cell', fontName='Arial', fontSize=10, leading=14, textColor=INK, spaceAfter=0, splitLongWords=True),
    'th': ParagraphStyle('th', fontName='Arial-Bold', fontSize=10, leading=14, textColor=colors.white, spaceAfter=0),
}
sources = [('RELATORIO.md', 'relatorio'), ('turmas-alunos.md', 'anexo-a'), ('provas-modelos-compartilhamentos.md', 'anexo-b'), ('rotas-acesso-painel.md', 'anexo-c')]
anchors = dict(sources)

def inline(text):
    text = html.escape(text, quote=False)
    def link(match):
        label, target = match.groups()
        if target in anchors:
            return f'<link href="#{anchors[target]}" color="#50369b">{label}</link>'
        if target.startswith(('https://', 'http://')):
            return f'<link href="{html.escape(html.unescape(target), quote=True)}" color="#50369b">{label}</link>'
        # Evidências locais acompanham o relatório-fonte; não simulamos links públicos no PDF.
        return label
    text = re.sub(r'\[([^\]]+)\]\(([^)]+)\)', link, text)
    text = re.sub(r'`([^`]+)`', r'<font color="#344860">\1</font>', text)
    text = re.sub(r'\*\*([^*]+)\*\*', r'<b>\1</b>', text)
    return text

class AuditDoc(SimpleDocTemplate):
    def afterFlowable(self, flowable):
        if hasattr(flowable, 'section_anchor'):
            self.canv.bookmarkPage(flowable.section_anchor)
            self.canv.addOutlineEntry(flowable.getPlainText(), flowable.section_anchor, level=0)

PAGE = landscape(A4)
doc = AuditDoc(str(OUTPUT), pagesize=PAGE, leftMargin=40, rightMargin=40, topMargin=44, bottomMargin=40,
               title='Provaai — Auditoria de rotas e funcionalidades', author='Provaai', pageCompression=1)
story = []
cover = Paragraph('Auditoria de rotas<br/>e funcionalidades', styles['title'])
story.extend([Spacer(1, 35), cover, Paragraph('Provaai', styles['h2']),
              Paragraph('Relatório técnico de 2 de dezembro de 2026<br/>Conversão para PDF em 3 de dezembro de 2026', styles['body']),
              Spacer(1, 20), Paragraph('Relatório completo e três anexos de navegação', styles['h3']),
              Paragraph('Este PDF preserva o conteúdo da auditoria. Os achados representam o estado observado em 02/12/2026; esta conversão não executa novos testes nem atualiza as conclusões.', styles['body']),
              Paragraph('Os logs, scripts, capturas e arquivos JSON citados permanecem na pasta de evidências do relatório original. Não estão incorporados como anexos binários neste PDF.', styles['body']),
              Spacer(1, 15)])
for label, anchor in [('Relatório consolidado', 'relatorio'), ('Anexo A — Turmas, alunos e importações', 'anexo-a'), ('Anexo B — Provas, modelos e compartilhamentos', 'anexo-b'), ('Anexo C — Rotas, acesso, sessão e painel', 'anexo-c')]:
    story.append(Paragraph(f'<link href="#{anchor}" color="#50369b">{label}</link>', styles['body']))

table_count = 0
for filename, anchor in sources:
    story.append(PageBreak())
    lines = (BASE / filename).read_text(encoding='utf-8-sig').splitlines()
    i = 0
    while i < len(lines):
        line = lines[i].strip()
        if not line:
            i += 1
            continue
        if line.startswith('|'):
            rows = []
            while i < len(lines) and lines[i].strip().startswith('|'):
                cells = [c.strip() for c in lines[i].strip().strip('|').split('|')]
                if not all(re.fullmatch(r':?-{3,}:?', c) for c in cells):
                    rows.append(cells)
                i += 1
            columns = len(rows[0])
            assert all(len(row) == columns for row in rows), filename
            ratios = {2: [0.32, 0.68], 3: [0.25, 0.43, 0.32], 4: [0.19, 0.34, 0.32, 0.15]}[columns]
            # O inventário HTTP precisa de mais espaço para o caminho e para o efeito.
            if rows[0][0] == 'Método':
                ratios = [0.12, 0.29, 0.24, 0.35]
            values = [[Paragraph(inline(cell), styles['th' if r == 0 else 'cell']) for cell in row] for r, row in enumerate(rows)]
            table = LongTable(values, colWidths=[doc.width * n for n in ratios], repeatRows=1, hAlign='LEFT', spaceBefore=4, spaceAfter=12)
            table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), INK),
                ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f3f5f8')]),
                ('VALIGN', (0, 0), (-1, -1), 'TOP'),
                ('LEFTPADDING', (0, 0), (-1, -1), 9), ('RIGHTPADDING', (0, 0), (-1, -1), 9),
                ('TOPPADDING', (0, 0), (-1, -1), 6), ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
                ('LINEBELOW', (0, 0), (-1, -1), 0.3, colors.HexColor('#d8dee7')),
            ]))
            story.append(table)
            table_count += 1
            continue
        if line.startswith('#'):
            level = len(line) - len(line.lstrip('#'))
            para = Paragraph(inline(line.lstrip('#').strip()), styles['title' if level == 1 else 'h2' if level == 2 else 'h3'])
            if level == 1:
                para.section_anchor = anchor
            story.append(para)
            i += 1
            continue
        if line.startswith('- '):
            story.append(Paragraph('• ' + inline(line[2:]), styles['body']))
            i += 1
            continue
        parts = [line]
        i += 1
        while i < len(lines) and lines[i].strip() and not lines[i].lstrip().startswith(('#', '|', '- ')):
            parts.append(lines[i].strip())
            i += 1
        story.append(Paragraph(inline(' '.join(parts)), styles['body']))

def page_chrome(canvas, document):
    canvas.saveState()
    canvas.setFont('Arial', 8)
    canvas.setFillColor(colors.HexColor('#536174'))
    canvas.drawString(40, PAGE[1] - 26, 'PROVAAI  /  AUDITORIA DE ROTAS E FUNCIONALIDADES')
    canvas.drawString(40, 23, 'Auditoria: 02/12/2026    |    PDF: 03/12/2026')
    canvas.drawRightString(PAGE[0] - 40, 23, f'Página {document.page}')
    canvas.restoreState()

doc.build(story, onFirstPage=page_chrome, onLaterPages=page_chrome)
print(f'{OUTPUT}\nTabelas convertidas: {table_count}')
