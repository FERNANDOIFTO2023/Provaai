# Atualização da documentação e dos PDFs

Atualizamos os documentos para refletir as entregas de 27 a 30/11/2026: pastas diárias de provas coletivas, nova Área do professor, importação de aluno já cadastrado entre turmas e validação da geração para a cópia no destino.

## Conteúdo atualizado

Revisamos README, índice documental, guia técnico, mapa do código, segurança e especificação acadêmica. Incluímos o requisito RF023, a rota `POST /api/students/import-existing`, o acesso pela interface, a atribuição de ID e código próprios, a independência dos perfis e a utilização dos materiais do destino. Diferenciamos importação interna, Excel e compartilhamento entre professores.

Registramos os resultados da validação funcional anterior de 30/11: 113 testes Laravel, 1.058 verificações, 70 testes frontend e navegação desktop/celular. Identificamos explicitamente as respostas externas simuladas e os limites da evidência. Preservamos relatórios históricos e as alterações de testes já presentes na árvore de trabalho.

Mantivemos a linguagem técnica em primeira pessoa do plural nos trechos narrativos, sem atribuição de autoria a assistentes. Preservamos Fernando de Paula Matos, Vinicius Celestino, João Francisco e Gabriel Gutemberg como integrantes, e Marcos Raimundo como professor.

## PDFs e reprodução

- `docs/ESPECIFICACAO-LTP3-PROVAAI.pdf`: 17 páginas; capa institucional preservada.
- `docs/Especificacao-Provaai.pdf`: cópia binariamente idêntica da especificação.
- `docs/apresentacao/Provaai-Resumo-Tecnico.pdf`: 3 páginas, incluindo as novas funcionalidades e a rota de importação interna.
- `docs/apresentacao/Provaai-Arquitetura-e-Evolucao.pdf`: 13 páginas, mantendo a arquitetura, a migração Supabase/Laravel/AWS e os cinco blocos de glossário.

Incluímos em `docs/tools/` os três geradores de apresentação antes disponíveis apenas nas ferramentas locais. Eles resolvem o repositório a partir do próprio arquivo; as imagens de conferência são geradas na pasta temporária do sistema. O índice documenta como executar os geradores. As fontes das apresentações continuam sendo Arial instalada no Windows; o gerador acadêmico recebe os caminhos das fontes por argumento.

## Validação documental

Executamos com o Python do ambiente de documentos, ReportLab, pypdf, pypdfium2 e Pillow:

```powershell
python docs/tools/render-specification.py --font-regular C:/Windows/Fonts/times.ttf --font-bold C:/Windows/Fonts/timesbd.ttf --table-font-regular C:/Windows/Fonts/arial.ttf --table-font-bold C:/Windows/Fonts/arialbd.ttf
python docs/tools/resumo-apresentacao.py
python docs/tools/apresentacao-acessivel.py
git diff --check
```

Os geradores concluíram sem erro. Conferimos extração de texto, data, novos termos, nomes da equipe e ausência de caracteres de substituição ou atribuições de autoria a assistentes. Validamos 120 links locais dos documentos alterados e a sintaxe Python dos geradores com `ast.parse`.

Renderizamos e inspecionamos as 33 páginas distintas: 17 acadêmicas, três do resumo e 13 da apresentação completa. Conferimos também em maior escala o quadro de funcionalidades após a última alteração. Não observamos texto cortado ou sobreposição. Preservamos Times New Roman no texto acadêmico e Arial de 11 pontos nos quadros, com texto vetorial. A comparação por pixels confirmou a capa acadêmica idêntica à anterior; os dois nomes de PDF acadêmico contêm os mesmos bytes.

`git diff --check` passou; o Git apenas informa normalização futura de LF/CRLF. As prévias e backups temporários desta revisão foram guardados fora do repositório.

## Entrega

Esta etapa altera documentação, PDFs e seus geradores. Não altera a aplicação, o banco ou a infraestrutura; não repetimos as suítes funcionais, já executadas e registradas na verificação anterior. Não realizamos staging, commit, push ou publicação. Os documentos estão prontos localmente para revisão e commit do responsável.
