/* Revisão visual local: demonstração, sem autenticação real nem chamadas aos provedores. */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = fileURLToPath(new URL('../../', import.meta.url)), publicDir = resolve(root, 'public');
const artifacts = resolve(root, process.env.STUDIO_SCREENSHOT_DIR || 'docs/relatorios/2026-12-01-studio-revisado');
await mkdir(artifacts, { recursive: true });
const entry = JSON.parse(await readFile(resolve(publicDir, 'build/manifest.json'), 'utf8'))['resources/js/app.tsx'];
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (path === '/') { res.setHeader('Content-Type', 'text/html; charset=utf-8'); return res.end(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${entry.css.map(css => `<link rel="stylesheet" href="/build/${css}">`).join('')}</head><body><div id="app"></div><script type="module" src="/build/${entry.file}"></script></body></html>`); }
    const file = resolve(publicDir, `.${decodeURIComponent(path)}`);
    if (!file.startsWith(publicDir + sep)) { res.writeHead(403); return res.end(); }
    res.setHeader('Content-Type', { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.writeHead(404); res.end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
let browser;
try {
  browser = await chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) });
  for (const width of [1440, 768, 375, 320]) {
    const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
    const page = await context.newPage(), errors = [];
    page.setDefaultTimeout(10000);
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/api/**', route => {
      const path = new URL(route.request().url()).pathname;
      if (path === '/api/auth/session') return route.fulfill({ json: { session: null } });
      if (path === '/api/config') return route.fulfill({ json: { aiConfigured: false } });
      errors.push(`API inesperada: ${path}`); return route.fulfill({ status: 501, json: {} });
    });
    const capture = async name => {
      await page.evaluate(() => scrollTo(0, 0));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} ${width}: sem transbordamento`);
      await page.screenshot({ path: resolve(artifacts, `${name}-${width}.png`), fullPage: true, animations: 'disabled' });
    };
    const navigate = async name => {
      const menu = page.getByRole('button', { name: 'Abrir menu', exact: true });
      if (await menu.isVisible()) await menu.click();
      await page.locator('.sidebar').getByRole('button', { name: name === 'Provas coletivas' ? /^Provas coletivas/ : name, exact: name !== 'Provas coletivas' }).click();
    };
    await page.goto(`http://127.0.0.1:${server.address().port}`);
    await page.getByRole('button', { name: 'Explorar demonstração', exact: true }).waitFor();
    await capture('acesso');
    await page.getByRole('button', { name: 'Explorar demonstração', exact: true }).click();
    await page.locator('.class-card').first().waitFor();
    const covers = await page.locator('.class-card .class-cover').evaluateAll(nodes => nodes.map(el => ({ ratio: el.clientWidth / el.clientHeight, left: getComputedStyle(el).borderBottomLeftRadius, right: getComputedStyle(el).borderBottomRightRadius })));
    assert.ok(covers.every(c => Math.abs(c.ratio - 2.5) < .04 && c.left === '0px' && c.right === '0px'), 'Capas mais altas, com base reta');
    const metrics = page.locator('.classes-overview .stats > div');
    assert.deepEqual(await metrics.evaluateAll(nodes => nodes.map(el => getComputedStyle(el).backgroundColor)), ['rgb(239, 131, 165)', 'rgb(239, 182, 80)', 'rgb(88, 205, 177)', 'rgb(128, 84, 209)']);
    assert.ok(await metrics.evaluateAll(nodes => nodes.every(el => getComputedStyle(el, '::after').animationName === 'none')), 'Movimento reduzido mantém fundos estáticos');
    if (width === 1440) {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.locator('[data-motion="on"]').waitFor();
      const motion = await metrics.first().evaluate(el => {
        const style = getComputedStyle(el, '::after');
        const animation = el.getAnimations({ subtree: true }).find(a => a.animationName === 'metric-background-arrive');
        return { name: style.animationName, duration: style.animationDuration, iterations: style.animationIterationCount, properties: animation?.effect.getKeyframes().flatMap(frame => Object.keys(frame)) };
      });
      assert.equal(motion.name, 'metric-background-arrive');
      assert.equal(motion.duration, '3.8s');
      assert.equal(motion.iterations, '1', 'Não mantém animação em loop');
      assert.ok(motion.properties?.every(key => ['offset', 'computedOffset', 'easing', 'composite', 'transform', 'opacity'].includes(key)), 'Anima apenas transform e opacity');
      await page.waitForFunction(() => !document.getAnimations().some(a => a.animationName === 'metric-background-arrive'));
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.locator('[data-motion="off"]').waitFor();
    }
    assert.deepEqual(await page.locator('.classes-overview .stats small').evaluateAll(nodes => nodes.map(el => getComputedStyle(el).color)), ['rgb(48, 34, 59)', 'rgb(48, 34, 59)', 'rgb(48, 34, 59)', 'rgb(255, 255, 255)']);
    const contrasts = await metrics.evaluateAll(nodes => {
      const luminance = rgb => { const c = rgb.match(/\d+/g).slice(0, 3).map(Number).map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return c[0] * .2126 + c[1] * .7152 + c[2] * .0722; };
      return nodes.map(el => { const bg = luminance(getComputedStyle(el).backgroundColor), fg = luminance(getComputedStyle(el.querySelector('small')).color); return (Math.max(bg, fg) + .05) / (Math.min(bg, fg) + .05); });
    });
    assert.ok(contrasts.every(value => value >= 4.5), `Contrastes do texto: ${contrasts.join(', ')}`);
    assert.equal(await page.getByRole('navigation', { name: 'Localização atual' }).count(), 0, 'Sem hierarquia do painel no cabeçalho');
    const status = page.getByRole('group', { name: 'Status das turmas' }), search = page.getByLabel('Buscar turma');
    if (width === 1440) {
      const a = await status.boundingBox(), b = await search.boundingBox();
      assert.ok(b.x - (a.x + a.width) < 60 && Math.abs((a.y + a.height / 2) - (b.y + b.height / 2)) < 2, 'Filtro junto da busca, alinhado pelo centro');
    }
    await status.getByRole('radio', { name: 'Inativas', exact: true }).check();
    assert.equal(await page.locator('.class-card').count(), 0);
    // Setas e foco continuam funcionando sem depender de um menu nativo do sistema.
    await status.getByRole('radio', { name: 'Inativas', exact: true }).focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(await status.getByRole('radio', { name: 'Todas', exact: true }).isChecked(), true);
    assert.equal(await page.locator('.class-card').count(), 3);
    await search.fill('Matemática');
    assert.ok(await page.locator('.class-card').count() > 0);
    await search.fill(''); await status.getByRole('radio', { name: 'Ativas', exact: true }).check();
    await capture('turmas');
    await page.locator('.classes-overview .stats').screenshot({ path: resolve(artifacts, `indicadores-${width}.png`) });
    await page.locator('.welcome-banner').getByRole('button', { name: 'Criar nova turma', exact: true }).click();
    await page.getByRole('dialog').waitFor();
    await capture('nova-turma');
    await page.keyboard.press('Escape');
    assert.equal(await page.getByRole('dialog').count(), 0, 'Banner abre formulário e Escape fecha');
    await page.locator('.class-card-open').first().click();
    await page.getByRole('button', { name: 'Editar turma', exact: true }).waitFor();
    await capture('turma-detalhe');
    for (const [name, file, view] of [['Alunos','alunos','students'],['Provas coletivas','provas','exams'],['Provas individuais','individuais','recovery'],['Modelos de prova','modelos','templates'],['Compartilhamentos','compartilhamentos','sharing'],['Sobre','sobre','about'],['Área do professor','painel','dashboard']]) {
      await navigate(name);
      await page.locator(`main[data-view="${view}"]`).waitFor();
      if (view === 'students') assert.equal(await page.locator('.student-import-heading').first().evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 255, 255)');
      if (view === 'recovery') {
        const box = await page.locator('.individual-summary').boundingBox(), icon = await page.locator('.individual-summary .summary-icon').first().boundingBox();
        assert.ok(icon.x - box.x >= 20 && icon.y - box.y >= 20, 'Ícone afastado das bordas');
      }
      if (view === 'dashboard') {
        await page.locator('.dashboard-rings').waitFor();
        if (width === 1440) {
          const main = await page.locator('.dashboard-work-column').boundingBox(), side = await page.locator('.dashboard-personal-column').boundingBox();
          assert.ok(side.x >= main.x + main.width, 'Professor e calendário na lateral');
        }
      }
      await capture(file);
    }
    assert.deepEqual(errors, []);
    console.log(`PASS ${width}px: 11 telas, banner funcional, filtros, cores, recuo dos ícones, navegação e responsividade`);
    await context.close();
  }
} finally { await browser?.close(); await new Promise(resolve => server.close(resolve)); }
