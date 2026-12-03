# Revisão editorial dos arquivos do projeto

Data: 03/12/2026.

## Alterações

- Removi referências a ferramentas de assistência, métodos internos de trabalho e caminhos específicos da estação de desenvolvimento dos relatórios e documentos publicados.
- Preservei as descrições técnicas dos provedores usados pelo sistema, as funcionalidades da aplicação, os nomes da equipe e do professor e os créditos e licenças dos recursos incorporados.
- Consolidei em `CONTRIBUTING.md` as regras de preparação, testes, relatório e autorização explícita para commits e publicação por automação. O arquivo de instruções internas foi retirado da árvore publicada, com cópia local fora do versionamento.
- Substituí nomes históricos de branches de trabalho por descrições de sua função nos relatos da migração. Não renomeei branches reais nem alterei configurações de implantação.
- Troquei o caminho absoluto de importação em `docs/motion/capture.mjs` pelo pacote Playwright ou pela localização indicada em `PLAYWRIGHT_MODULE`, como nos demais scripts de navegador.
- Regenerei o PDF da auditoria com o mesmo gerador e a mesma apresentação. O documento continua com 40 páginas e 16 tabelas; somente o texto da página 2 mudou.
- Retirei da árvore publicada um verificador temporário de documentação, preservando-o localmente. Ele continha referências de ferramentas e expectativas antigas sobre a especificação acadêmica. As suítes em `tests/` foram preservadas.

## Validação

| Verificação | Resultado |
| --- | --- |
| Busca textual nos arquivos versionados existentes | Nenhuma menção às ferramentas de assistência removidas; preservados o endereço da documentação oficial de pesquisa externa e o nome de uma dependência de terceiro no lockfile |
| Leitura de texto e metadados dos PDFs versionados | Nove PDFs conferidos, sem as referências removidas |
| Comparação do PDF da auditoria com a versão anterior | Mesmas 40 páginas; diferença textual somente na página 2 |
| Inspeção visual da página alterada | Texto e tabela legíveis, sem cortes ou sobreposição |
| `node --check docs/motion/capture.mjs` | Sintaxe aprovada |
| Importação configurável do Playwright, abertura do Chrome e leitura de página local | Aprovadas, sem acessar produção nem substituir capturas do projeto |
| Links relativos nos documentos alterados | Destinos locais conferidos |
| `git diff --check` | Aprovado |

O verificador temporário antigo foi executado durante a conferência e recusou uma quantidade de requisitos fixada em uma versão anterior da especificação. Essa falha não foi apresentada como aprovação: as verificações pertinentes a esta revisão foram executadas separadamente, incluindo links, conteúdo e metadados dos PDFs, comparação de páginas e sintaxe do script auxiliar.

## Escopo e limites

Não alterei telas, rotas, serviços, banco, dependências ou integrações da aplicação. Por isso, não repeti as suítes completas do frontend e Laravel nesta revisão editorial. A única alteração executável é a resolução da biblioteca no script auxiliar de captura, validada em navegador local.

As mudanças atingem os arquivos atuais; não reescrevem commits anteriores nem removem referências do histórico Git já publicado. Os links oficiais de documentação técnica, os identificadores de dependências no lockfile e os créditos de terceiros foram preservados quando necessários para a funcionalidade, instalação ou atribuição.

Não fiz staging, commit, push ou deploy. A revisão fica local para conferência e decisão de publicação pelo responsável.
