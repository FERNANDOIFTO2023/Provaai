# Páginas de erro 403 e 404

## Alterações

As páginas de endereço bloqueado e não encontrado usam fundo branco, o mascote
original e um único link **Voltar ao início**. Não há marca no canto. O 403 tem
olhos inclinados e um cadeado; o 404 tem olhar de procura, folha e interrogação.
As animações usam CSS e respeitam a preferência de movimento reduzido.

O bloqueio de arquivos ocultos do Nginx permanece ativo. `/.env` e `/.git/config`
retornam 403 com a página personalizada, sem ler ou revelar os arquivos. O
Laravel aplica a mesma recusa quando a solicitação chega ao roteador, incluindo
o servidor local. Endereços inexistentes mantêm o status 404.

O build gera `public/build/errors/403.html` e `404.html` a partir do componente
React, com CSS e silhueta incorporados. O Nginx usa esses arquivos por
redirecionamento interno, preservando o status e enviando `Cache-Control:
no-store`. Essas respostas funcionam sem JavaScript e sem PHP disponível.
O estágio de frontend do Docker já transfere toda a pasta `public/build`.

Os erros HTML emitidos pelo Laravel usam o mesmo componente. Requisições da
API continuam recebendo JSON; avisos de provas, downloads e formulários não
são substituídos por uma tela global. A tela de erro não inicializa o painel
do professor nem carrega seus dados.

## Validação

- TypeScript, 70 testes de frontend e build aprovados. O build mantém o aviso
  de bundle principal acima de 500 kB e a resolução em runtime do SVG público;
  o carregamento desse SVG foi conferido no navegador.
- Suíte completa Laravel aprovada: 118 testes e 1.093 verificações.
- Dez cenários de navegador aprovados: status reais, retorno ao login, botão
  único, fundo branco, larguras de 1440/375/320 pixels, animação, movimento
  reduzido e funcionamento sem JavaScript.
- Cinco cenários Laravel cobrem 403/404 HTML, ausência de detalhes internos,
  caminhos ocultos e codificados, contrato JSON, autenticação e ausência da
  rota de prévia fora do ambiente local.
- Configuração conferida com Nginx 1.30.8 para Windows em porta local isolada.
  Apenas raiz e porta foram adaptadas à máquina. `nginx -t` passou; `/.env`
  e `/.git/config` retornaram 403, `/missing.php` retornou 404 e o acesso direto
  à página interna foi recusado com 404. Todos exibiram o conteúdo correspondente
  e `no-store`. O processo temporário de Nginx foi encerrado após os testes.
- `git diff --check` sem erros de espaços; avisos de conversão LF/CRLF em
  documentos anteriores não impedem a verificação.

O PHP padrão da máquina era 8.2. Os testes usaram PHP 8.3.35 com extensões
habilitadas por configuração temporária e o Python da `.venv` do projeto.
As primeiras execuções identificaram ausência de chave de teste, extensões e
SymPy no Python externo. A configuração foi ajustada sem usar credenciais de
produção. Houve também uma falha de precisão temporal em `ExportTimingTest`
(29,94 ms frente a 30 ms esperados); a lógica de exportação não foi alterada.
Na execução final, esse teste e toda a suíte passaram sem avisos. O arquivo
de ambiente de teste temporário foi removido ao concluir.

## Prévia local e publicação

### Ajuste de altura

Reduzidos o limite da ilustração de 620 para 500 pixels, os títulos e os
espaçamentos. A ilustração também acompanha a altura disponível; em janelas
de até 540 pixels de altura, recebe um tamanho menor. Os números e a
interrogação acompanham a largura da arte. O botão mantém área de toque
de pelo menos 48 pixels. Não há corte de conteúdo nem bloqueio de rolagem:
ampliação de texto continua permitindo acesso ao conteúdo completo.

Após esse ajuste, `npm run typecheck`, os 70 testes de `npm test` e
`npm run build` passaram. `node tests/browser/http-errors.mjs` passou em
18 cenários, verificando as duas páginas em 1440 × 900, 1366 × 768,
1280 × 600, 375 × 667, 320 × 568, 320 × 480 e 667 × 375. Em todas essas
dimensões, a página coube na altura da janela e o botão ficou inteiramente
visível antes de rolar. As capturas de notebook e celular foram conferidas.
Não houve alteração de backend nesta revisão; os 118 testes Laravel acima
referem-se à implementação anterior das mesmas telas.

- `http://127.0.0.1:8000/.env`: bloqueio 403.
- `http://127.0.0.1:8000/pagina-inexistente`: página 404.
- `http://127.0.0.1:8000/`: início do site.

Alterações locais, sem commit, push ou deploy. A versão publicada depende da
reconstrução da imagem da aplicação, que inclui o novo build e o Nginx.
Bloqueios produzidos por serviços externos antes de chegar a esse Nginx
(por exemplo, uma regra própria de firewall do provedor) não são controlados
por essas páginas.

Referência: [diretiva error_page do Nginx](https://nginx.org/en/docs/http/ngx_http_core_module.html#error_page).
