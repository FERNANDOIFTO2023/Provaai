/* Reproduz o ambiente do GitHub sem desabilitar a proteção do Laravel contra HMR em CI. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

test('build das páginas 403/404 funciona em CI e produz HTML independente de JavaScript', async () => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const hotPath = new URL('../public/hot', import.meta.url);
  const readHot = () => readFile(hotPath, 'utf8').catch(error => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  const previousHot = await readHot();
  const env = { ...process.env, CI: 'true', NODE_ENV: 'production' };
  delete env.LARAVEL_BYPASS_ENV_CHECK;
  const result = spawnSync(process.execPath, ['scripts/build-error-pages.mjs'], {
    cwd: root, env, encoding: 'utf8', timeout: 30_000,
  });
  assert.equal(result.status, 0, result.error?.message || result.stderr || result.stdout);
  assert.equal(await readHot(), previousHot, 'O gerador não cria nem altera o apontamento para HMR');
  for (const status of [403, 404]) {
    const html = await readFile(new URL(`../public/build/errors/${status}.html`, import.meta.url), 'utf8');
    assert.match(html, new RegExp(`data-status="${status}"`));
    assert.match(html, /<html lang="pt-BR">/);
    assert.match(html, /<style>/);
    assert.match(html, /data:image\/svg\+xml;base64,/);
    assert.match(html, /href="\/"[^>]*>Voltar ao início<\/a>/);
    assert.doesNotMatch(html, /<script\b|@vite\/client|localhost:5173/);
  }
});
