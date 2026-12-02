/** Confere as respostas reais do servidor local e as páginas estáticas do Nginx. */
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.TEST_ORIGIN || 'http://127.0.0.1:8000';
const output = join(tmpdir(), 'provaai-http-errors');
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, channel: process.env.CHROMIUM_CHANNEL || 'chrome' });
let passed = 0;
try {
  for (const [width, height] of [[1440, 900], [1366, 768], [1280, 600], [375, 667], [320, 568], [320, 480], [667, 375]]) {
    const page = await browser.newPage({ viewport: { width, height } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    for (const [path, status] of [['/.env', 403], ['/pagina-inexistente', 404]]) {
      const response = await page.goto(origin + path);
      assert.equal(response.status(), status);
      await page.locator('.http-error-art').waitFor();
      assert.equal(await page.locator('a, button').count(), 1);
      assert.equal(await page.getByRole('link', { name: 'Voltar ao início' }).getAttribute('href'), '/');
      assert.equal(await page.locator('body').innerText().then(text => text.includes('Provaai.')), false);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('main')).backgroundColor), 'rgb(255, 255, 255)');
      assert.ok(await page.evaluate(() => document.getAnimations().length > 0));
      await page.waitForFunction(() => getComputedStyle(document.querySelector('.http-error-content')).opacity === '1');
      assert.equal(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), true, `${status}: rolagem vertical em ${width}x${height}`);
      assert.ok(await page.getByRole('link', { name: 'Voltar ao início' }).evaluate(node => {
        const rect = node.getBoundingClientRect();
        return rect.top >= 0 && rect.bottom <= innerHeight;
      }), 'Botão visível antes de qualquer rolagem');
      await page.screenshot({ path: join(output, `${status}-${width}x${height}.png`), fullPage: true });
      await page.getByRole('link', { name: 'Voltar ao início' }).click();
      await page.getByRole('button', { name: 'Receber código por e-mail' }).waitFor();
      assert.equal(new URL(page.url()).pathname, '/');
      passed++;
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
  const reduced = await browser.newPage({ reducedMotion: 'reduce' });
  await reduced.goto(origin + '/.env');
  await reduced.locator('.http-error-art').waitFor();
  assert.equal(await reduced.evaluate(() => document.getAnimations().length), 0);
  passed++;
  const noJs = await browser.newPage({ javaScriptEnabled: false });
  for (const status of [403, 404]) {
    const html = await readFile(`public/build/errors/${status}.html`, 'utf8');
    assert.ok(!html.includes('<script'));
    await noJs.setContent(html);
    assert.equal(await noJs.locator('a, button').count(), 1);
    assert.equal(await noJs.locator('main').getAttribute('data-status'), String(status));
    assert.ok(await noJs.evaluate(() => document.getAnimations().length > 0));
    assert.ok(await noJs.locator('.http-error-body').evaluate(node => getComputedStyle(node).maskImage.includes('data:image/svg+xml')));
    passed++;
  }
  await noJs.goto(origin + '/.env');
  assert.equal(await noJs.getByRole('link', { name: 'Voltar ao início' }).count(), 1);
  passed++;
  console.log(`${passed} cenários aprovados. Capturas: ${output}`);
} finally {
  await browser.close();
}
