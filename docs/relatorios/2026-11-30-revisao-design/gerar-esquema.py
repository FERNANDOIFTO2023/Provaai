"""Desenha um esquema original da proposta, sem modificar capturas do site."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

BASE = Path(__file__).resolve().parent
image = Image.new('RGB', (1200, 710), '#f6f5f9')
draw = ImageDraw.Draw(image)

def text(x, y, value, size=18, color='#15222d', bold=False):
    font = ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf' if bold else 'C:/Windows/Fonts/arial.ttf', size)
    draw.text((x, y), value, fill=color, font=font)

def box(x, y, w, h, fill='white', radius=14):
    draw.rounded_rectangle((x, y, x+w, y+h), radius=radius, fill=fill, outline='#ddd9e7')

draw.rectangle((0, 0, 1200, 55), fill='#eee7fd')
text(28, 17, 'PROPOSTA ILUSTRATIVA  •  Dados fictícios  •  Não implementada no site', 17, '#4915a0', True)
draw.rectangle((0, 55, 210, 710), fill='white')
text(24, 85, 'Provaai.', 31, bold=True)
for i, label in enumerate(['Meu espaço', 'Minhas turmas', 'Alunos', 'Provas coletivas', 'Provas individuais', 'Modelos de prova', 'Compartilhamentos', 'Sobre']):
    if i == 0:
        box(14, 159, 182, 45, '#eee7fd', 8)
    text(28, 172+i*52, label, 17, '#5412d1' if i == 0 else '#52616c', i == 0)
text(244, 84, 'Olá, professor.', 32, bold=True)
text(244, 129, 'Seu trabalho em novembro de 2026', 18, '#52616c')
for x, label, value, hint in [(244, 'Provas criadas', '116', '83 coletivas · 33 individuais'), (557, 'Aguardando revisão', '24', '92 provas aprovadas'), (870, 'Consumo de IA', '162.400', 'Tokens · não é cobrança')]:
    box(x, 176, 288, 130)
    text(x+20, 191, label, 18, '#52616c')
    text(x+20, 221, value, 34, bold=True)
    text(x+20, 272, hint, 15, '#52616c')
box(244, 328, 497, 300)
text(266, 350, 'Continue de onde parou', 22, bold=True)
text(266, 385, 'Provas que precisam da sua conferência.', 17, '#52616c')
draw.line((266, 422, 719, 422), fill='#ddd9e7')
text(266, 441, 'Matemática · 7º ano A', 19, bold=True)
text(266, 471, '30 nov · 10 questões · Em revisão', 16, '#52616c')
box(266, 515, 175, 46, '#5412d1', 9)
text(287, 528, 'Revisar prova  →', 17, 'white', True)
text(266, 589, 'Ver todas as provas pendentes  →', 16, '#5412d1')
box(762, 328, 396, 300)
text(784, 350, 'Calendário de atividade', 22, bold=True)
text(784, 387, 'Novembro de 2026', 17, '#52616c')
colors = ['#f1edf8', '#e3d4ff', '#bea0ed', '#8350bf', '#4b217d']
for i in range(30):
    col, row = (i+6) % 7, (i+6) // 7
    level = 0 if (i+1) % 7 == 0 else (i+1) % 5
    x, y = 784 + col*49, 422 + row*28
    box(x, y, 43, 24, colors[level], 5)
    text(x+12, y+4, str(i+1), 13, 'white' if level > 2 else '#34204e')
text(784, 602, 'Mais escuro = mais provas no dia', 15, '#52616c')
text(244, 662, 'Uma navegação • Indicadores sem repetição • Próxima ação em destaque', 18, '#4915a0', True)
image.save(BASE / 'exemplo-painel.png')
