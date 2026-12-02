/** Gera as respostas do Nginx com o mesmo componente usado pelo Laravel. */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
try {
  const { HttpErrorPage } = await server.ssrLoadModule('/components/http-error-page.tsx');
  const symbol = await readFile('public/bloub/bloub-symbol.svg', 'utf8');
  const css = (await readFile('resources/css/http-errors.css', 'utf8'))
    .replace("url('/bloub/bloub-symbol.svg')", `url("data:image/svg+xml;base64,${Buffer.from(symbol).toString('base64')}")`);
  await mkdir('public/build/errors', { recursive: true });
  for (const status of [403, 404]) {
    const title = status === 403 ? 'Acesso restrito' : 'Página não encontrada';
    const markup = renderToStaticMarkup(createElement(HttpErrorPage, { status }));
    await writeFile(`public/build/errors/${status}.html`, `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>${status} · ${title} | Provaai</title>
<style>body{margin:0}*{box-sizing:border-box}${css}</style></head><body>${markup}</body></html>`);
  }
  console.log('Páginas 403 e 404 geradas com animação CSS, sem dependência de JavaScript ou PHP.');
} finally {
  await server.close();
}
