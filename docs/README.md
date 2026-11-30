# Documentação do Provaai

Revisada em 30/11/2026. Projeto do Bacharelado em Sistemas de Informação do IFTO, Campus Paraíso do Tocantins, na disciplina Linguagens e Técnicas de Programação III.

**Professor:** Marcos Raimundo.

**Integrantes:** Fernando de Paula Matos, Vinicius Celestino, João Francisco e Gabriel Gutemberg.

## Documentos atuais

| Documento | Finalidade |
| --- | --- |
| [Especificação editável](ESPECIFICACAO-LTP3-PROVAAI.md) | Identificação acadêmica, histórico, requisitos, funcionalidades, arquitetura e limites. |
| [Especificação em PDF](ESPECIFICACAO-LTP3-PROVAAI.pdf) | Versão para leitura, impressão e entrega. |
| [PDF com nome anterior](Especificacao-Provaai.pdf) | Cópia idêntica, mantida para compatibilidade com links existentes. |
| [Guia técnico](GUIA-TECNICO.md) | Instalação, variáveis, processos e publicação. |
| [Mapa do código](MAPA-DO-CODIGO.md) | Localização dos módulos e regras de manutenção. |
| [PDF e arquivos](PDF-E-ARQUIVOS.md) | Modelos, materiais, preparação dos downloads e formatos. |
| [Verificação matemática](VERIFICACAO-MATEMATICA.md) | Instalação, cobertura e limites da conferência local. |
| [Segurança](SEGURANCA.md) | Autorização, isolamento e limites conhecidos. |
| [Migração e publicação](MIGRACAO-LARAVEL.md) | Procedimentos e registros históricos da transição para Laravel/AWS. |

Os relatórios em `relatorios/` são evidências datadas. Seus resultados se referem à versão e ao ambiente de cada execução, não a uma garantia de disponibilidade atual. Recursos planejados, como Google Drive e tema claro/escuro, estão separados das funcionalidades implementadas.

## Novidades documentadas

Registramos a importação de alunos já cadastrados entre turmas, com perfis independentes, e a validação da geração usando o cadastro e os materiais do destino. Incluímos também as pastas diárias de provas coletivas e o novo panorama da Área do professor.

- [Resumo técnico em PDF](apresentacao/Provaai-Resumo-Tecnico.pdf): tecnologias, rotas e novas funcionalidades.
- [Arquitetura e evolução em PDF](apresentacao/Provaai-Arquitetura-e-Evolucao.pdf): Vercel, Supabase, Laravel/AWS, fluxos e glossário.
- [Validação da geração após importar](relatorios/2026-11-30-geracao-alunos-importados.md): cenários, comandos e limites dos testes.

## Atualizar os PDFs

Edite primeiro `ESPECIFICACAO-LTP3-PROVAAI.md`. Na raiz do repositório, execute o gerador com Python e ReportLab instalados em um ambiente de documentação:

```powershell
python docs/tools/render-specification.py --font-regular C:/Windows/Fonts/times.ttf --font-bold C:/Windows/Fonts/timesbd.ttf --table-font-regular C:/Windows/Fonts/arial.ttf --table-font-bold C:/Windows/Fonts/arialbd.ttf
python docs/tools/resumo-apresentacao.py
python docs/tools/apresentacao-acessivel.py
```

O padrão acadêmico preserva a estética do PDF anterior: Times New Roman, capa institucional com logotipo do IFTO, títulos pretos, tabelas com grade e cabeçalho verde-claro. O logotipo em `assets/ifto-academico.png` foi recuperado do PDF versionado, sem alteração.

Em outro sistema, informe arquivos TrueType regular e negrito da Times New Roman para manter a aparência. O gerador lê a equipe, o professor e a data do Markdown e escreve os dois PDFs com o mesmo conteúdo. Não instala fontes nem altera a aplicação. Confira o texto extraído, os metadados e as páginas renderizadas antes da entrega.

Os geradores das apresentações estão em `docs/tools/` e usam ReportLab, pypdf e pypdfium2. `apresentacao-acessivel.py` reutiliza os estilos do resumo e a base `apresentacao-arquitetura.py`, acrescentando o glossário. Execute a versão acessível para produzir o PDF completo. As prévias de conferência ficam em `provaai-docs-qa/` dentro da pasta temporária do sistema; não são arquivos de entrega. Nos quadros, mantemos Arial incorporada com 11 pontos para legibilidade.
