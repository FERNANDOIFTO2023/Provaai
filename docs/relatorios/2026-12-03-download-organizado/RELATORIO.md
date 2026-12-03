# Download em lote com pastas por aluno e PDFs para impressão

Data: 03/12/2026. Alterações locais, sem staging, commit, push ou deploy.

## Comportamento entregue

Ao selecionar de duas a cem provas aprovadas de uma turma e clicar em **Baixar ZIP**, o navegador entrega um único arquivo `.zip`. Ao extrair, a estrutura fica assim:

```text
Provas da 7º A 03-12-2026/
├── Ana Clara/
│   ├── 001 - Frações - Prova.pdf
│   └── 001 - Frações - Gabarito.pdf
├── Bruno Souza/
│   ├── 002 - Frações - Prova.pdf
│   └── 002 - Frações - Gabarito.pdf
└── Agrupadas/
    ├── Para impressão.pdf
    └── Gabarito.pdf
```

O ZIP de exemplo usa somente alunos fictícios: [baixar exemplo](Exemplo-download-organizado.zip). Os números de cada avaliação identificam sua posição no conjunto; o gabarito consolidado usa os mesmos números.

- **Data:** considera a criação das provas no fuso de Brasília, nunca a data do download ou da última edição. Se houver dias diferentes, a pasta recebe o intervalo, por exemplo `26-11-2026 a 27-11-2026`.
- **Ordem:** alunos em ordem alfabética de português, sem separar maiúsculas/minúsculas ou nomes acentuados. Empates usam código e identificador do vínculo; avaliações do mesmo vínculo seguem criação, título e identificador.
- **Pastas:** cada vínculo de aluno recebe sua pasta. Homônimos recebem sufixos para impedir sobrescrita. O nome `Agrupadas` fica reservado ao material consolidado.
- **Várias provas do mesmo aluno:** ficam na mesma pasta, com numeração individual nos arquivos.
- **Nomes seguros:** caracteres incompatíveis com Windows, barras, controles e nomes reservados são tratados; segmentos extensos são limitados.
- **Uma prova selecionada:** mantém o download individual anterior, sem obrigar o uso de ZIP.
- **Formato Word:** as pastas dos alunos contêm provas e gabaritos DOCX; a pasta `Agrupadas` continua contendo PDFs. A tela informa essa diferença.
- **Falha:** o download só começa quando todos os documentos e os dois PDFs agrupados estão prontos. Não é entregue um ZIP parcial.

## Como foram implementados os agrupados

### PDF para impressão

Reúno as páginas dos PDFs já exportados, na ordem alfabética definida para o pacote. Não recrio os enunciados ou os cabeçalhos para esse arquivo e não consulto IA. A junção conserva tamanho e sequência das páginas, texto, imagens e fórmulas dos documentos recebidos. Cada prova começa em uma página própria; não acrescento folhas em branco para impressão frente e verso.

Usei `pdf-lib` 1.17.1 com importação dinâmica, carregada quando o pacote é montado. A [documentação de cópia de páginas](https://pdf-lib.js.org/docs/api/classes/pdfdocument#copypages) descreve a operação utilizada. O arquivo de dependências e o lockfile foram atualizados; não foi contratado serviço externo.

### Gabarito consolidado

O arquivo é compacto: nome e código do aluno, número da avaliação no pacote, título, matéria e respostas numeradas. Para questões objetivas, inclui a letra quando a resposta corresponde a uma alternativa. Para discursivas, preserva a resposta aprovada. Os enunciados completos não são repetidos.

No acesso autenticado, o servidor monta um DOCX simples com as respostas aprovadas e o converte em PDF usando o conversor existente. As fórmulas seguem o processamento já usado pelo projeto, com equações nativas do Word antes da conversão. A ordem recebida é a mesma usada no PDF para impressão.

## Backend e segurança

Acrescentei `POST /api/export/answer-summary` ao grupo autenticado existente, mantendo a proteção de sessão e CSRF. A rota:

1. Aceita uma lista de identificadores distintos, com limite de cem.
2. Busca somente provas pertencentes à conta autenticada.
3. Recusa qualquer prova não aprovada, identificador alheio, inexistente ou combinação de turmas diferentes.
4. Lê as respostas do banco; não aceita conteúdo de respostas enviado pelo navegador.
5. Devolve PDF privado, com tamanho informado para conferir a transferência.

O resumo usa o cache privado de documentos existente. Sua chave considera conta, turma, ordem das provas, perfil e conteúdo, evitando reutilizar respostas de outro lote ou de outro professor. Uma seleção idêntica pode reaproveitar o resumo já convertido. Isso não reutiliza questões para gerar novas provas: organiza apenas provas já existentes e aprovadas.

As rotas individuais de prova, gabarito e progresso continuam disponíveis. Não alterei geração, revisão, aprovação, autenticação, esquema do banco ou migrações.

## Desempenho e limites

O PDF de cada prova é obtido uma vez por pacote e reutilizado na junção. O gabarito consolidado exige uma única conversão para todo o conjunto e pode aproveitar cache nas próximas solicitações. As exportações individuais continuam usando os arquivos preparados/cacheados pelo servidor.

O pacote tem mais conteúdo que o download antigo: inclui gabaritos individuais e dois documentos agrupados. Se os arquivos ainda não estiverem preparados, haverá trabalho adicional de conversão. Não há promessa de tempo instantâneo. A tela informa as etapas e só indica conclusão depois de criar o ZIP completo.

A junção e o ZIP são montados na memória do navegador, sem envio a outro serviço. O limite é de cem provas de uma turma por download. A biblioteca de junção fica em um arquivo JavaScript separado, cerca de 204 kB comprimidos no build observado; não integra o carregamento inicial das telas.

Na demonstração, permanece a limitação anterior de PDF com fórmulas: esse processamento requer a conta autenticada. Consequentemente, um ZIP Word de demonstração com fórmulas também pode solicitar o acesso à conta, pois agora inclui PDFs agrupados. Downloads individuais Word continuam disponíveis.

## Arquivos alterados

| Arquivo | Responsabilidade |
| --- | --- |
| `lib/exam-package.ts` | Ordem, nomes, pastas e junção de páginas PDF |
| `lib/answer-summary.ts` | Conteúdo simplificado do gabarito e suporte a fórmulas |
| `lib/export.ts` | Montagem completa do ZIP, progresso e entrega somente após sucesso |
| `lib/download-file.ts` | Solicitação autenticada do gabarito consolidado |
| `components/teacher-workspace.tsx` | Nome da turma e integração do novo download |
| `components/exam-library.tsx` | Explicação da estrutura do ZIP e dos formatos |
| `routes/web.php` | Nova rota autenticada de resumo |
| `app/Http/Controllers/DocumentsController.php` | Validação de acesso, aprovação, turma e lista de identificadores |
| `app/Services/DocumentService.php` | Conversão e cache privado do resumo |
| `scripts/render-document.mjs` | Operação de conversão do gabarito consolidado |
| `package.json` e `package-lock.json` | Dependência de junção PDF fixada em 1.17.1 |
| `tests/exam-package.test.ts` e `tests/download-progress.test.ts` | Conteúdo do ZIP, nomes, ordem, páginas, fórmulas e falhas |
| `tests/Feature/AnswerSummaryTest.php` | Autorização, conteúdo confiável, conversão real, cache e falhas |
| `tests/browser/workspace-navigation.mjs` | Download de ZIP PDF/DOCX em desktop e celular, além da navegação existente |

## Testes e evidências

| Comando/verificação | Resultado |
| --- | --- |
| `npm run typecheck` | Aprovado. [Log](logs/typecheck.log) |
| `npm test` | 75 testes aprovados, zero falhas. [Log](logs/frontend.log) |
| `npm run build` | Aprovado, incluindo páginas estáticas 403/404. [Log](logs/build.log) |
| `php artisan test --no-ansi` | 122 testes aprovados, 1.115 verificações. [Log](logs/laravel.log) |
| `php artisan test --no-ansi --filter=AnswerSummaryTest` | Revalidação final: 4 testes e 22 verificações aprovados. [Log](logs/gabarito.log) |
| `node tests/browser/workspace-navigation.mjs` | 33 cenários aprovados, zero falhas. [Log](logs/navegacao.log) |
| ZIP de exemplo com conversão real | Seis PDFs íntegros; impressão com duas páginas, gabarito consolidado com uma. [Verificação](verificacao-exemplo.json) |
| `git diff --check` | Sem erros de whitespace |

Os testes de navegador usam o build real e respostas controladas da API. Conferem ZIP PDF e Word em 1440 e 375 pixels, apenas provas aprovadas selecionadas, chamadas de exportação, ordem enviada ao gabarito, arquivos internos e nome do download. A suíte também preserva os testes de retorno, formulários, revisão, aprovação e download individual.

Os testes de backend usam SQLite em memória, sessão/cache de teste, e-mail de teste e provedores externos simulados. O conversor real foi exercitado no resumo matemático e na suíte de documentos. Nenhuma chamada real aos provedores de IA foi necessária.

No exemplo, inspecionei visualmente as duas páginas de impressão e a página do gabarito: nomes e frações estão legíveis, sem cortes; a sequência é Ana Clara, depois Bruno Souza. Também extraí o texto dos seis PDFs e confirmei ausência de comandos LaTeX crus, presença das respostas no gabarito e ausência do texto das respostas discursivas no PDF das provas.

Durante o desenvolvimento, o primeiro teste de fórmula usou um delimitador não aceito pelo projeto. Corrigi a amostra para o formato suportado e a detecção de fórmulas para operar sobre os textos originais, sem serialização JSON que escapasse as barras. A execução final das suítes passou integralmente.

## Entrega e publicação

Tudo permanece local para revisão. Há mudanças de frontend e backend: uma publicação futura precisa instalar as dependências do lockfile, gerar o build e atualizar também o Laravel, para disponibilizar a nova rota de gabarito. Não basta publicar apenas a interface. Esta mudança não exige migração do banco nem nova chave de API.

Permanecem avisos de build sobre arquivos JavaScript acima de 500 kB e resolução do SVG público em tempo de execução, além dos avisos de fonte/indexação dos testes PDF. Eles não impediram os testes. Não fiz validação em AWS/Vercel nem alterei a produção nesta tarefa.
