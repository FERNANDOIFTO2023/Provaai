# Correção da geração de páginas de erro no CI

Data: 02/12/2026. Base conferida após o pull do usuário: `6f128f6` — Visual 3.0.

## Causa confirmada

Consultei o [workflow que falhou](https://github.com/FERNANDOIFTO2023/Provaai/actions/runs/46863331338) e o log do job `validate` (`143398079515`). Typecheck, testes JavaScript e testes de matemática passaram. A compilação Vite também terminou, mas a segunda parte de `npm run build`, `node scripts/build-error-pages.mjs`, falhou. O passo seguinte de testes Laravel foi ignorado pelo GitHub por causa dessa falha. O job `migration` passou.

O gerador chamava `createServer` do Vite sem configuração isolada. Isso carregava `vite.config.ts` e o plugin Laravel, cuja proteção impede iniciar o servidor de desenvolvimento com `CI=true`. O erro era: `You should not run the Vite HMR server in CI environments`.

Reproduzi localmente essa mesma exceção com `CI=true`. Por isso um build comum local podia passar, enquanto o GitHub Actions falhava. O aviso de tamanho do bundle e o aviso sobre versões antigas das actions não causaram essa interrupção.

## Correção

Em `scripts/build-error-pages.mjs`, isolei a transformação TSX com `configFile: false`, `envDir: false` e somente o plugin React. O gerador usa modo middleware, HMR desativado e observação de arquivos desativada. Continua produzindo as páginas estáticas 403 e 404 a partir do mesmo componente React e CSS.

Não desativei a proteção do Laravel por variável de bypass. Não alterei workflows, dependências, layout das páginas ou código PHP.

Adicionei `tests/build-error-pages.test.mjs`. O teste executa o script real em um processo com `CI=true` e `NODE_ENV=production`, sem `LARAVEL_BYPASS_ENV_CHECK`. Confere ambos os HTMLs, CSS e SVG incorporados, link de retorno, ausência de scripts de desenvolvimento e preservação do arquivo `public/hot`. Os arquivos gerados ficam em `public/build`, já ignorado pelo Git.

## Validação

| Verificação | Resultado |
| --- | --- |
| `node --test tests/build-error-pages.test.mjs` antes da correção | Falhou com a mesma exceção do GitHub, confirmando a reprodução. |
| Mesmo teste após a correção | Aprovado. |
| `npm run typecheck` com `CI=true` | Aprovado. |
| `npm test` com `CI=true` | 71 testes aprovados, nenhuma falha. |
| `npm run build` com `CI=true` | Aprovado, incluindo a geração de 403.html e 404.html. |
| `php artisan test --filter=HttpErrorPagesTest` | 5 testes aprovados, 35 verificações. |
| `git diff --check` | Aprovado. |

Usei Node 24.22.3 e PHP 8.3 do ambiente local. Uma execução intermediária avisou que `envFile` estava obsoleto; substituí por `envDir: false` e repeti typecheck, suíte JavaScript e build sobre a versão final.

## Avisos, limites e entrega

- Permanecem os avisos existentes de bundle acima de 500 kB, resolução do SVG público em runtime e fontes/indexação de PDF nos testes. Não impedem o build.
- A reprodução e os testes finais ocorreram em Windows com `CI=true`. Não executei uma nova rodada remota do GitHub nem declarei o check remoto aprovado.
- A suíte Laravel executada foi a específica das páginas HTTP. Não alterei PHP ou o verificador matemático; não repeti suas suítes completas.
- O status vermelho no GitHub pertence ao commit já publicado. A correção precisa ser revisada e posteriormente enviada pelo usuário para que um novo workflow a valide.
- Alterações somente locais: script, teste de regressão e este relatório. Sem staging, commit, push ou deploy.
