# Conversão da auditoria de rotas para PDF

Convertei o relatório consolidado de 02/12/2026 e os três anexos técnicos para `2026-12-02-auditoria-rotas/Provaai-Auditoria-de-Rotas-e-Funcionalidades.pdf`.

- PDF com 40 páginas em A4 horizontal, 16 tabelas, cabeçalhos repetidos e quatro marcadores de navegação.
- Texto selecionável, fontes Arial incorporadas e tabelas vetoriais, sem rasterizar o texto.
- Mantive a data e as conclusões da auditoria original. A capa identifica a conversão em 03/12/2026 e explica que as evidências binárias permanecem na pasta original.
- Geração reproduzível por `docs/tools/pdf-auditoria-rotas.py`, executado com o Python fornecido pelo ambiente e ReportLab.
- Validei abertura, extração de texto, presença dos principais achados e resultados, marcadores e incorporação de fontes com pypdf. Renderizei as 40 páginas com pypdfium2 e revisei visualmente a paginação e as tabelas.
- `git diff --check` executado. Nenhum código funcional do site foi modificado; não se aplicam testes frontend/PHP a esta conversão.

Somente arquivos locais. Sem staging, commit ou publicação.
