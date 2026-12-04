# Verificação do GitHub Packages e publicação de release

Data: 04/12/2026.

## Packages

Conferimos a listagem autenticada do proprietário, filtrada pelo repositório
Provaai, com todos os tipos e visibilidades: o resultado foi **0 packages**.
Não havia pacote vinculado cuja visibilidade ou permissões precisassem de ajuste.

- `deploy/release.sh` constrói a imagem Docker na VM a partir da revisão Git
  aprovada no GitHub Actions. Não utiliza uma imagem publicada no GitHub Packages.
- `compose.yaml` usa a imagem local e recebe o ambiente de produção em execução.
  Os documentos privados ficam em volume separado.
- `.dockerignore` exclui `.env*`, bancos SQLite, documentos privados, logs,
  dependências locais e outros arquivos de trabalho do contexto de construção.
- `package.json` possui `private: true`, impedindo publicação acidental via npm.
  Essa opção não é uma configuração de visibilidade do GitHub Packages.
- O workflow de validação tem `contents: read`; nenhum dos workflows examinados
  publica pacotes nem solicita `packages: write`. O workflow de integração possui
  permissões de escrita próprias da integração de PRs, sem checkout do código do PR.

Mantivemos o processo existente: não criamos um registro de pacotes desnecessário,
não ampliamos permissões e não alteramos a implantação.

Essa verificação cobre a listagem de pacotes e as configurações versionadas de
construção/publicação. Não equivale a auditoria completa de dependências, imagens
em execução na AWS ou de todo o histórico do repositório.

## Release publicada

- Versão: **v0.1.0**, correspondente à versão registrada em `package.json`.
- Título: **Provaai v0.1.0 — avaliações, turmas e exportação organizada**.
- Commit: `d35035806eb137835171b5399b277ea5e9a3f62c`.
- Estado confirmado: publicada, sem marcação de rascunho ou pré-release.
- URL: https://github.com/FERNANDOIFTO2023/Provaai/releases/tag/v0.1.0

Preenchemos as notas em português com funcionalidades, download organizado em
ZIP, impressão agrupada, prioridade dos conteúdos na geração, navegação,
validações e instruções operacionais. Os links de documentação apontam para a
tag da versão, preservando a referência mesmo após futuras mudanças na main.

A release disponibiliza os arquivos de código-fonte gerados pelo GitHub. Não
anexamos ambientes, bancos, documentos de alunos, credenciais ou binários locais.
Criamos a tag no commit já existente; nenhum novo commit foi criado e a main
permaneceu na mesma revisão.

## Validação

1. Confirmamos pela API pública que a main apontava para o mesmo commit local.
2. Conferimos a execução do GitHub Actions desse SHA:
   https://github.com/FERNANDOIFTO2023/Provaai/actions/runs/47183390422
   Os jobs `validate` e `migration` estavam concluídos com sucesso.
3. Revisamos a prévia formatada antes da publicação.
4. Confirmamos a página publicada e, pela API, `draft: false`,
   `prerelease: false`, a tag e seu SHA, além de zero anexos adicionais.
5. Conferimos novamente a main: permaneceu em `d350358`.
6. Validamos este relatório com `git diff --check` e verificação de espaços.

Não alteramos código executável; não repetimos as suítes da aplicação nesta
tarefa. Os resultados citados são da execução do CI identificada acima.
A publicação da release não comprova a revisão atualmente implantada no servidor.
Este relatório permanece local para revisão, sem staging, commit ou push.
