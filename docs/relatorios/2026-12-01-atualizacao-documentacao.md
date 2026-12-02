# Atualização geral da documentação

Data: 01/12/2026.

## Escopo

Revisados README, índice documental, guia técnico, mapa do código, identidade visual, documentação dos testes e especificação acadêmica. Criado o guia de uso com navegação, busca, estados vazios, níveis pedagógicos, status, preparação e downloads.

As descrições passam a refletir a navegação lateral sem faixa superior, o botão Menu no celular, a busca pelo início do nome e a seleção individual exibida somente após digitar. Incluídos níveis com cor e texto, capas de turmas em 2,5:1, filtros sem ícone de confirmação, indicadores coloridos e seleção separada de mês e ano.

Atualizados os geradores e os quatro PDFs de entrega: especificação acadêmica com seu nome alternativo, resumo técnico e arquitetura/evolução. Mantidos os nomes da equipe, professor e capa institucional. O resumo e a apresentação completa recebem uma página dedicada à interface atual; as evidências de novembro permanecem datadas.

O kit do Figma continua identificado como referência histórica, sem alegação de sincronização nesta revisão. Documentos de segurança, matemática, e-mail e exportação mantêm os contratos de suas áreas; esta alteração visual não muda autenticação, geração, banco ou formatos. Relatórios históricos foram preservados e o histórico geral recebeu a nova revisão.

## Validação

Geração, extração de texto e inspeção visual concluídas. A especificação ficou com 18 páginas; o resumo, com quatro; e a apresentação com glossário, com 14. Conferidas as 36 páginas distintas. Removido um parágrafo introdutório redundante que ficava isolado em uma página da especificação. Não foram observados cortes ou sobreposições nas versões finais.

A comparação por pixels confirmou a capa institucional idêntica à anterior. As duas cópias acadêmicas são binariamente idênticas. Mantidos os 23 requisitos funcionais, os 12 não funcionais e a identificação da equipe. Os 144 links locais passaram; a sintaxe dos geradores Python e `git diff --check` também foram aprovados. Os arquivos temporários de conferência ficaram fora da documentação de entrega.

Comandos de reprodução, a partir da raiz e com ReportLab, pypdf, pypdfium2 e Pillow disponíveis:

```powershell
python docs/tools/render-specification.py --font-regular C:/Windows/Fonts/times.ttf --font-bold C:/Windows/Fonts/timesbd.ttf --table-font-regular C:/Windows/Fonts/arial.ttf --table-font-bold C:/Windows/Fonts/arialbd.ttf
python docs/tools/resumo-apresentacao.py
python docs/tools/apresentacao-acessivel.py
git diff --check
```

Os 70 testes frontend, 31 cenários de navegação, TypeScript e build citados foram executados na etapa funcional anterior de 01/12. Não foram repetidos para esta edição exclusivamente documental. Não houve nova inspeção dos provedores ou da produção.

## Entrega

Sem staging, commit, push ou deploy. A documentação descreve o código local e distingue essa versão das publicações anteriores.
