/* Painel real em navegador isolado; API simulada. Agregação e isolamento são testados no Laravel. */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, extname, sep } from 'node:path';
import { demoDashboard, dashboardToday, shiftMonth, formatDay } from '../../lib/teacher-dashboard.ts';
import { demoData } from '../../lib/model.ts';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = fileURLToPath(new URL('../../', import.meta.url));
const publicDir = resolve(root, 'public');
const artifacts = resolve(root, process.env.DASHBOARD_SCREENSHOT_DIR || 'docs/relatorios/2026-11-27-area-professor');
await mkdir(artifacts, { recursive: true });
const entry = JSON.parse(await readFile(resolve(publicDir, 'build/manifest.json'), 'utf8'))['resources/js/app.tsx'];
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (path === '/') {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.end(`<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">${entry.css.map(css => `<link rel="stylesheet" href="/build/${css}">`).join('')}</head><body><div id="app"></div><script type="module" src="/build/${entry.file}"></script></body></html>`);
    }
    const file = resolve(publicDir, `.${decodeURIComponent(path)}`);
    if (!file.startsWith(publicDir + sep)) { res.writeHead(403); return res.end(); }
    res.setHeader('Content-Type', { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.writeHead(404); res.end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
// As chamadas são simuladas; os testes PHP conferem agregação, autorização e telemetria reais.
let browser;
try {
  browser = await chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) });
  for (const width of [1440, 768, 375, 320]) {
    const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: width === 1440 ? 'no-preference' : 'reduce' });
    await context.addInitScript(() => localStorage.setItem('provaai:activity:v1:visual:fixture', JSON.stringify({ lastActivity: Date.now(), ended: false })));
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const errors = [], data = demoData(), requests = [];
    let fail = false, empty = false, partial = false;
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/api/**', async route => {
      const url = new URL(route.request().url()), path = url.pathname;
      const fulfill = json => route.fulfill({ json });
      if (path === '/api/auth/session') return fulfill({ session: { user: { id: 'visual', email: 'professor@example.test', user_metadata: {} }, access_token: `fixture.${Buffer.from(JSON.stringify({ sub: 'visual', session_id: 'fixture' })).toString('base64url')}.fixture` } });
      if (path === '/api/config') return fulfill({ aiConfigured: true });
      if (path === '/api/exam-batch') return fulfill({ batch: null });
      if (path === '/api/teacher/dashboard') {
        requests.push(url.search);
        await new Promise(resolve => setTimeout(resolve, 120));
        if (fail) return route.fulfill({ status: typeof fail === 'number' ? fail : 500, json: {} });
        const result = demoDashboard(url.searchParams.get('month'), url.searchParams.get('period'));
        if (partial) Object.assign(result.usage, { unmeasured_requests: 2, input_measured_requests: 0, input_tokens: 0 });
        if (empty) {
          for (const key of Object.keys(result.summary)) result.summary[key] = 0;
          for (const key of Object.keys(result.usage)) if (typeof result.usage[key] === 'number') result.usage[key] = 0;
          Object.assign(result.usage, { first_recorded_at: null, average_seconds: null, stages: {}, providers: {} });
          result.classes = [];
          result.daily = result.daily.map(day => ({ ...day, exams: 0, regular: 0, recovery: 0, tokens: 0 }));
        }
        return fulfill(result);
      }
      if (path.startsWith('/api/data/')) {
        const rows = { sala_classes: data.classes, sala_students: data.students, sala_exams: [...data.exams, { ...data.exams[0], id: 'approved', status: 'approved' }, { ...data.exams[0], id: 'empty', content: { ...data.exams[0].content, questions: [] } }], sala_templates: [], sala_recovery_students: [], sala_copy_invitations: [], sala_exam_batches: null, sala_teacher_template_defaults: null };
        if (path.split('/').pop() in rows) return fulfill({ data: rows[path.split('/').pop()] });
      }
      errors.push(`Requisição inesperada: ${path}`);
      return route.fulfill({ status: 500, json: {} });
    });
    await page.goto(`http://127.0.0.1:${server.address().port}`);
    await page.getByRole('button', { name: `Abrir turma ${data.classes[0].name}`, exact: true }).waitFor();
    const menu = page.getByRole('button', { name: 'Abrir menu', exact: true });
    assert.equal(await page.getByRole('navigation', { name: 'Telas do professor' }).count(), 0, 'Sem navegação superior duplicada');
    if (await menu.isVisible()) {
      await menu.click();
      await page.getByRole('button', { name: 'Fechar menu principal', exact: true }).waitFor();
      await page.screenshot({ path: resolve(artifacts, `menu-${width}.png`), animations: 'disabled' });
      await page.keyboard.press('Shift+Tab');
      assert.equal(await page.locator('.sidebar .profile').evaluate(e => e === document.activeElement), true, 'Foco permanece no menu');
      await page.keyboard.press('Escape');
      assert.equal(await menu.getAttribute('aria-expanded'), 'false');
      assert.equal(await menu.evaluate(e => e === document.activeElement), true, 'Escape devolve o foco');
      await menu.click();
    }
    for (const name of ['Organização', 'Avaliações', 'Colaboração']) await page.locator('.sidebar').getByText(name, { exact: true }).waitFor();
    // Uma janela baixa deixa o gráfico fora da tela na abertura: o preenchimento deve esperar a rolagem.
    if (width === 1440) await page.setViewportSize({ width, height: 450 });
    await page.getByRole('button', { name: 'Área do professor', exact: true }).click();
    const panel = page.locator('.teacher-dashboard');
    await panel.getByRole('region', { name: 'Calendário de provas' }).waitFor();
    const overview = panel.getByRole('region', { name: 'Panorama das provas' });
    await overview.waitFor();
    assert.equal(await overview.locator('svg circle').count(), 6, 'Três anéis e suas trilhas');
    const arcs = overview.locator('g circle:nth-child(2)');
    if (width === 1440) {
      await page.waitForTimeout(1000);
      assert.equal(await arcs.first().evaluate(e => parseFloat(getComputedStyle(e).strokeDashoffset)), 100, 'Fora da tela, o anel ainda não começou');
      await overview.locator('.dashboard-rings').scrollIntoViewIfNeeded();
      await page.waitForFunction(() => parseFloat(getComputedStyle(document.querySelector('.dashboard-rings g circle:nth-child(2)')).strokeDashoffset) < 99);
      await page.waitForTimeout(800);
      const intermediate = await arcs.first().evaluate(e => parseFloat(getComputedStyle(e).strokeDashoffset));
      const expectedOffset = 100 - demoDashboard(dashboardToday().slice(0, 7), 'month').summary.approved / demoDashboard(dashboardToday().slice(0, 7), 'month').summary.exams * 100;
      assert.ok(intermediate > expectedOffset + 1, 'O preenchimento lento ainda está em andamento');
      await page.waitForFunction(expected => Math.abs(parseFloat(getComputedStyle(document.querySelector('.dashboard-rings g circle:nth-child(2)')).strokeDashoffset) - expected) < .1, expectedOffset);
      await page.waitForTimeout(1800);
      const finished = await arcs.first().evaluate(e => parseFloat(getComputedStyle(e).strokeDashoffset));
      await page.evaluate(() => scrollTo(0, 0));
      await overview.locator('.dashboard-rings').scrollIntoViewIfNeeded();
      assert.equal(await arcs.first().evaluate(e => parseFloat(getComputedStyle(e).strokeDashoffset)), finished, 'Reentrar na tela não reinicia os anéis');
      await page.setViewportSize({ width, height: 1000 });
      await page.evaluate(() => scrollTo(0, 0));
    } else {
      assert.ok(await arcs.first().evaluate(e => parseFloat(getComputedStyle(e).strokeDashoffset)) < 100, 'Movimento reduzido apresenta o valor sem esperar a rolagem');
    }
    const snapshot = demoDashboard(dashboardToday().slice(0, 7), 'month');
    const personal = panel.getByRole('region', { name: 'Seu espaço de professor', exact: true });
    assert.equal(await personal.locator('.dashboard-personal-identity strong').innerText(), 'Meu espaço');
    assert.deepEqual(await personal.locator('dd').allTextContents(), [String(snapshot.active_classes), String(snapshot.active_students)]);
    assert.deepEqual(await panel.locator('.dashboard-stats article').evaluateAll(nodes => nodes.map(el => getComputedStyle(el).backgroundColor)), ['rgb(173, 56, 99)', 'rgb(149, 88, 14)', 'rgb(89, 64, 155)']);
    const art = personal.locator('.dashboard-personal-art');
    assert.equal(await art.getAttribute('aria-hidden'), 'true');
    assert.ok(await art.locator('img').evaluate(el => el.complete && el.naturalWidth > 0), 'Mascote carregado');
    const artBox = await art.boundingBox(), identityBox = await personal.locator('.dashboard-personal-identity').boundingBox();
    assert.ok(identityBox.y >= artBox.y + artBox.height - 1, 'Identificação abaixo da ilustração');
    await personal.screenshot({ path: resolve(artifacts, `cartao-professor-${width}.png`), animations: 'disabled' });
    assert.equal(await overview.locator('.dashboard-overview-values > strong').innerText(), snapshot.summary.exams.toLocaleString('pt-BR'));
    assert.match(await overview.locator('.dashboard-approval-rate').innerText(), new RegExp(`${Math.round(snapshot.summary.approved / snapshot.summary.exams * 100)}%`));
    assert.equal(await panel.locator('.dashboard-next li').count(), 1, 'Só rascunhos com questões entram na fila');
    assert.match(await panel.locator('.dashboard-next').innerText(), /todas as datas/);
    for (const [index, selector] of [[1, '.is-collective'], [2, '.is-individual']]) {
      const ring = await overview.locator('g').nth(index).locator('circle').nth(1).evaluate(e => getComputedStyle(e).stroke);
      const bar = await panel.locator('.dashboard-legend ' + selector).evaluate(e => getComputedStyle(e).backgroundColor);
      assert.equal(ring, bar, 'O tipo mantém a mesma cor no anel e nas barras');
    }
    await panel.getByRole('button', { name: /^Revisar Frações no cotidiano/ }).click();
    await page.getByRole('dialog').waitFor();
    await page.getByRole('dialog').getByRole('button', { name: 'Fechar', exact: true }).click();
    assert.equal(await page.getByRole('dialog').count(), 0, 'Revisão fecha sem sair do painel');
    assert.equal(await page.locator('input[type=file]').count(), 0, 'Não oferece envio de foto');
    assert.match(requests[0], /period=month/);
    await page.waitForFunction(() => getComputedStyle(document.querySelector('.dashboard-bar-stack')).transform === 'none');
    await page.screenshot({ path: resolve(artifacts, `visao-geral-${width}.png`), animations: 'disabled' });
    const picker = panel.getByRole('group', { name: 'Mês de referência', exact: true });
    const monthSelect = picker.getByLabel('Mês', { exact: true }), yearSelect = picker.getByLabel('Ano', { exact: true });
    const currentMonth = dashboardToday().slice(0, 7);
    const periodBox = await panel.getByLabel('Período', { exact: true }).boundingBox();
    const monthBox = await monthSelect.boundingBox(), yearBox = await yearSelect.boundingBox();
    assert.equal(monthBox.y, yearBox.y, 'Mês e ano na mesma linha');
    assert.equal(monthBox.height, periodBox.height, 'Campos com altura uniforme');
    if (width === 1440) assert.equal(periodBox.y, monthBox.y, 'Período, mês e ano alinhados no desktop');
    const rangeBox = await panel.locator('.dashboard-filter-range').boundingBox();
    const shortcutsBox = await picker.locator('.dashboard-month-shortcuts').boundingBox();
    assert.ok(rangeBox.y >= shortcutsBox.y + shortcutsBox.height, 'Intervalo de datas abaixo dos controles');
    assert.equal(await monthSelect.locator('option').count(), 12, 'Meses por extenso, sem calendário nativo');
    assert.equal(await picker.getByRole('button', { name: 'Mês atual', exact: true }).isDisabled(), true);
    assert.equal(await picker.getByRole('button', { name: 'Referência: próximo mês', exact: true }).isDisabled(), true);
    assert.deepEqual(await monthSelect.locator('option:disabled').evaluateAll(options => options.map(o => o.value)), Array.from({ length: 12 - Number(currentMonth.slice(5)) }, (_, i) => String(Number(currentMonth.slice(5)) + i + 1).padStart(2, '0')));
    await monthSelect.focus();
    assert.equal(await monthSelect.evaluate(e => getComputedStyle(e).outlineStyle), 'solid');
    await page.keyboard.press('Tab');
    assert.equal(await yearSelect.evaluate(e => e === document.activeElement), true, 'Tab passa diretamente do mês para o ano');
    await yearSelect.selectOption('2000');
    await monthSelect.selectOption('01');
    await panel.locator('.dashboard-day').first().waitFor();
    assert.equal(await picker.getByRole('button', { name: 'Referência: mês anterior', exact: true }).isDisabled(), true, 'Limite inferior preservado');
    assert.match(requests.at(-1), /month=2000-01/);
    await yearSelect.selectOption('2024');
    await monthSelect.selectOption('12');
    await picker.getByRole('button', { name: 'Referência: próximo mês', exact: true }).click();
    await panel.locator('.dashboard-day').first().waitFor();
    assert.equal(await monthSelect.inputValue(), '01');
    assert.equal(await yearSelect.inputValue(), '2025', 'Seta atravessa dezembro/janeiro');
    assert.match(requests.at(-1), /month=2025-01/);
    await monthSelect.selectOption('12');
    await yearSelect.selectOption(currentMonth.slice(0, 4));
    await panel.locator('.dashboard-day').first().waitFor();
    assert.equal(await monthSelect.inputValue(), currentMonth.slice(5), 'Voltar ao ano atual limita o mês ao disponível');
    await picker.getByRole('button', { name: 'Referência: mês anterior', exact: true }).click();
    await picker.getByRole('button', { name: 'Mês atual', exact: true }).click();
    await panel.locator('.dashboard-day').first().waitFor();
    assert.equal(await monthSelect.inputValue(), currentMonth.slice(5));
    assert.match(requests.at(-1), new RegExp(`month=${currentMonth}`));
    await picker.screenshot({ path: resolve(artifacts, `seletor-${width}.png`) });
    await panel.locator('.dashboard-filters').screenshot({ path: resolve(artifacts, `filtros-${width}.png`) });
    const previous = shiftMonth(dashboardToday().slice(0, 7), -1);
    await panel.getByRole('button', { name: 'Mês anterior', exact: true }).click();
    await panel.getByRole('status').waitFor();
    await panel.locator('.dashboard-day').first().waitFor();
    assert.equal(`${await yearSelect.inputValue()}-${await monthSelect.inputValue()}`, previous, 'Calendário mantém mês e ano sincronizados');
    // Se dia 1 for domingo a demonstração registra zero; selecione pela data, independentemente do dia da semana.
    const firstDay = panel.locator('.dashboard-day').first();
    await firstDay.focus();
    await page.keyboard.press('Enter');
    assert.equal(await firstDay.getAttribute('aria-pressed'), 'true');
    assert.equal(await firstDay.evaluate(e => getComputedStyle(e).outlineStyle), 'solid');
    assert.match(await panel.locator('.dashboard-day-detail').innerText(), /01 de/);
    const light = await panel.locator('.dashboard-day.level-1').first().evaluate(e => getComputedStyle(e).backgroundColor);
    const dark = await panel.locator('.dashboard-day.level-4').first().evaluate(e => getComputedStyle(e).backgroundColor);
    assert.notEqual(light, dark, 'Intensidade visual varia com a quantidade');
    await panel.getByText('Ver valores do gráfico', { exact: true }).click();
    assert.equal(await panel.getByRole('table').isVisible(), true);
    await panel.getByText('Ver valores do gráfico', { exact: true }).click();
    await panel.getByLabel('Período', { exact: true }).selectOption('year');
    await panel.locator('.dashboard-chart-column').nth(11).waitFor();
    assert.equal(await panel.locator('.dashboard-chart-column').count(), 12);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}px: gráfico anual sem rolagem horizontal`);
    await panel.getByLabel('Período', { exact: true }).selectOption('quarter');
    await page.waitForFunction(() => document.querySelectorAll('.dashboard-chart-column').length === 3);
    await panel.getByLabel('Período', { exact: true }).selectOption('month');
    await panel.locator('.dashboard-chart-column').nth(3).waitFor();
    await page.waitForFunction(() => [...document.querySelectorAll('.dashboard-bar-stack')].every(e => getComputedStyle(e).transform === 'none'));
    const previousData = demoDashboard(previous, 'month');
    await page.waitForFunction(expected => Math.abs(parseFloat(getComputedStyle(document.querySelector('.dashboard-rings g circle:nth-child(2)')).strokeDashoffset) - expected) < .1, 100 - previousData.summary.approved / previousData.summary.exams * 100);
    await panel.screenshot({ path: resolve(artifacts, `painel-${width}.png`), animations: 'disabled' });
    await panel.locator('.dashboard-stats').screenshot({ path: resolve(artifacts, `indicadores-painel-${width}.png`), animations: 'disabled' });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}px: painel sem rolagem horizontal`);
    partial = true;
    await panel.getByRole('button', { name: 'Atualizar dados', exact: true }).click();
    await panel.getByText(/2 chamadas sem contagem informada/).waitFor();
    assert.equal(await panel.locator('.dashboard-token-breakdown > div').first().locator('dd').innerText(), '—');
    await panel.locator('.dashboard-measurement-note').screenshot({ path: resolve(artifacts, `medicao-parcial-${width}.png`) });
    fail = 403;
    await panel.getByRole('button', { name: 'Atualizar dados', exact: true }).click();
    await panel.getByRole('alert').waitFor();
    assert.equal(await panel.locator('.dashboard-rings').count(), 0, '403 não mantém métricas anteriores');
    fail = false; partial = false;
    await panel.getByRole('button', { name: 'Tentar novamente', exact: true }).click();
    await panel.locator('.dashboard-rings').waitFor();
    fail = true;
    await panel.getByRole('button', { name: 'Atualizar dados', exact: true }).click();
    await panel.getByRole('alert').waitFor();
    assert.equal(await panel.locator('.dashboard-stats').count(), 0, 'Falha não apresenta números antigos');
    assert.equal(await panel.locator('.dashboard-rings').count(), 0, 'Falha também retira os gráficos circulares antigos');
    fail = false; empty = true;
    await panel.getByRole('button', { name: 'Tentar novamente', exact: true }).click();
    await panel.getByText('Nenhuma prova com questões neste período.', { exact: false }).waitFor();
    assert.equal(await panel.locator('.dashboard-stats article').nth(1).locator('strong').innerText(), '—');
    assert.equal(await panel.locator('.dashboard-approval-rate').innerText(), 'Sem provas no período');
    assert.equal(await panel.locator('.dashboard-overview-values > strong').innerText(), '0');
    assert.ok(await panel.locator('.dashboard-rings circle:nth-child(2)').evaluateAll(nodes => nodes.every(node => getComputedStyle(node).opacity === '0')), 'Sem arcos fictícios no estado vazio');
    assert.match(await panel.locator('.dashboard-measurement-note').innerText(), /não foi registrado/);
    await panel.getByRole('button', { name: 'Ir para minhas turmas', exact: true }).click();
    await page.getByRole('button', { name: `Abrir turma ${data.classes[0].name}`, exact: true }).waitFor();
    await page.goBack();
    await panel.getByRole('heading', { name: 'Área do professor.', exact: true }).waitFor();
    await page.goForward();
    await page.getByRole('button', { name: `Abrir turma ${data.classes[0].name}`, exact: true }).waitFor();
    assert.deepEqual(errors, []);
    console.log(`PASS ${width}px: calendário, cores, teclado, períodos, tabela, erro/repetição, vazio, navegação e responsividade`);
    await context.close();
  }
  // Data controlada fora de dezembro: exercita de fato o bloqueio dos meses futuros.
  const futureContext = await browser.newContext({ viewport: { width: 375, height: 1000 }, reducedMotion: 'reduce' });
  const futurePage = await futureContext.newPage();
  await futurePage.clock.setFixedTime(new Date('2026-06-15T15:00:00Z'));
  await futurePage.route('**/api/**', route => route.fulfill({ json: route.request().url().endsWith('/api/config') ? { aiConfigured: false } : { session: null } }));
  await futurePage.goto(`http://127.0.0.1:${server.address().port}`);
  await futurePage.getByRole('button', { name: 'Explorar demonstração', exact: true }).click();
  await futurePage.getByRole('button', { name: 'Abrir menu', exact: true }).click();
  await futurePage.getByRole('button', { name: 'Área do professor', exact: true }).click();
  const futurePicker = futurePage.getByRole('group', { name: 'Mês de referência', exact: true });
  await futurePicker.getByLabel('Ano', { exact: true }).selectOption('2025');
  await futurePicker.getByLabel('Mês', { exact: true }).selectOption('12');
  await futurePicker.getByLabel('Ano', { exact: true }).selectOption('2026');
  assert.equal(await futurePicker.getByLabel('Mês', { exact: true }).inputValue(), '06', 'Dezembro anterior vira junho ao selecionar o ano atual');
  assert.equal(await futurePicker.locator('#dashboard-month option:disabled').count(), 6, 'Julho a dezembro indisponíveis em junho');
  assert.equal(await futurePicker.getByRole('button', { name: 'Referência: próximo mês', exact: true }).isDisabled(), true);
  await futureContext.close();
  console.log('PASS data controlada: bloqueio de meses futuros e ajuste automático do ano');
} finally { await browser?.close(); await new Promise(resolve => server.close(resolve)); }
