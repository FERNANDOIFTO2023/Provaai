# Visual Provaai — revisão local

Restauro a composição ilustrada anterior a partir das capturas fornecidas e dos componentes existentes. O professor deve localizar turmas, alunos e provas rapidamente. A hierarquia prioriza ações reais, leitura e dados; Bloub e o violeta mantêm a identidade.

- Turmas: banner e quatro indicadores lado a lado no desktop. Indicadores em violeta escuro com texto claro. Banner abre Nova turma. Filtro de status e busca formam um grupo à direita do título, com quebra responsiva.
- Alunos: importação em branco com borda lateral violeta e ícones com fundo contrastante; sem a superfície lavanda pálida que se confundia com o fundo.
- Provas individuais: indicadores brancos com no mínimo 20 px de espaço interno nas bordas, inclusive antes do primeiro ícone.
- Painel: revisões e gráficos na área central, cartão ilustrado e calendário à direita. Preservar meses/anos alinhados e anéis lentos acionados ao entrar na tela.
- Demais telas: fundo azul suave, menu claro, superfícies brancas, ações violetas, mesma tipografia e proporção. Nenhuma foto de perfil.

Verifico 1440x1000, 768x1000, 375x1000 e 320x1000: navegação, foco, rótulos, contraste, botões úteis e ausência de transbordamento. Estados: carregamento por consulta; vazio por falta de dados; erro com nova tentativa; medição parcial sinalizada; sucesso mostra dados reais/simulados identificados; recusa 403 não mantém dados anteriores. APIs simuladas não comprovam autorização do backend.

Sem novas dependências, mudanças de banco ou geração. Testes e relatório antes da entrega. Sem staging, commit, push ou publicação.
