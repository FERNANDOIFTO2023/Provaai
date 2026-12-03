/* Auditoria: confirma comportamentos problemáticos, sem alterar dados ou servidores reais.
 * Um cenário confirmado aqui é um achado, NÃO uma aprovação funcional do produto.
 * Executar a partir da raiz com PLAYWRIGHT_MODULE e CHROME_PATH. */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { demoData } from '../../../../lib/model.ts';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = process.cwd(), publicDir = resolve(root, 'public');
const output = resolve(root, 'docs/relatorios/2026-12-02-auditoria-rotas/evidencias');
const entry = JSON.parse(await readFile(resolve(publicDir, 'build/manifest.json'), 'utf8'))['resources/js/app.tsx'];
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (path === '/') {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.end(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">${entry.css.map(css => `<link rel="stylesheet" href="/build/${css}">`).join('')}</head><body><div id="app"></div><script type="module" src="/build/${entry.file}"></script></body></html>`);
    }
    const file = resolve(publicDir, `.${decodeURIComponent(path)}`);
    if (!file.startsWith(publicDir + sep)) { res.writeHead(403); return res.end(); }
    res.setHeader('Content-Type', { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.writeHead(404); res.end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH });
const results = [];
async function fixture(options = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
  await context.addInitScript(() => localStorage.setItem('provaai:activity:v1:visual:fixture', JSON.stringify({ lastActivity: Date.now(), ended: false })));
  const page = await context.newPage(); page.setDefaultTimeout(12000);
  const data = demoData(); if (options.inactive) data.classes[0].archived_at = new Date().toISOString();
  const state = { batch: null, batchReads: 0, examReads: 0, failExams: false, logout: 0, requests: [] };
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname;
    const body = route.request().postDataJSON();
    state.requests.push({ path, op: body?.op });
    const json = value => route.fulfill({ json: value });
    if (path === '/api/auth/session') return json({ session: { user: { id: 'visual', email: 'auditoria@example.test', user_metadata: {} }, access_token: `fixture.${Buffer.from(JSON.stringify({ sub: 'visual', session_id: 'fixture' })).toString('base64url')}.fixture` } });
    if (path === '/api/auth/logout') { state.logout++; return route.fulfill({ status: 503, json: { error: 'Falha simulada no logout' } }); }
    if (path === '/api/config') return json({ aiConfigured: true });
    if (path === '/api/exam-batch') return route.fulfill({ status: 202, body: '' });
    if (path.includes('/materials')) return json({ materials: [], allow_external_research: false });
    if (path.startsWith('/api/data/')) {
      const table = path.split('/').pop();
      if (table === 'sala_exam_batches') { state.batchReads++; return json({ data: state.batch }); }
      if (table === 'sala_teacher_template_defaults') return json({ data: null });
      if (table === 'sala_students' && body.op === 'update') return route.fulfill({ status: 409, json: { error: 'Reative a turma primeiro.' } });
      if (table === 'sala_recovery_students' && body.op === 'upsert') return route.fulfill({ status: 404, json: { error: 'Recurso não encontrado.' } });
      if (table === 'sala_exams') {
        state.examReads++;
        if (state.failExams) { state.failExams = false; return route.fulfill({ status: 503, json: { error: 'Falha simulada ao recarregar provas' } }); }
      }
      const rows = { sala_classes: data.classes, sala_students: data.students, sala_exams: data.exams, sala_templates: [], sala_recovery_students: [], sala_copy_invitations: [] };
      if (table in rows && body.op === 'select') return json({ data: rows[table] });
    }
    throw new Error(`Requisição não prevista: ${path}`);
  });
  await page.goto(origin); await page.locator('.class-card').first().waitFor();
  return { page, context, data, state };
}
try {
  {
    const { page, context, state } = await fixture();
    await page.getByRole('button', { name: 'Sair da conta', exact: true }).click();
    await page.getByRole('button', { name: 'Receber código por e-mail', exact: true }).waitFor();
    assert.equal(state.logout, 1);
    const session = await page.evaluate(() => fetch('/api/auth/session').then(r => r.json()));
    assert.equal(session.session.user.id, 'visual');
    const errorVisible = (await page.locator('body').innerText()).includes('Falha simulada no logout');
    assert.equal(errorVisible, false);
    results.push({ id: 'A-01', confirmed: true, observation: 'Logout 503 retorna ao login sem aviso, embora sessão consultada continue ativa.' });
    await page.screenshot({ path: resolve(output, 'logout-503.png') });
    await context.close();
  }
  {
    const { page, context } = await fixture({ inactive: true });
    await page.getByRole('group', { name: 'Status das turmas' }).getByRole('radio', { name: 'Inativas', exact: true }).check();
    await page.getByRole('button', { name: 'Abrir turma 7º ano A', exact: true }).click();
    const edit = page.getByRole('button', { name: 'Editar Ana Clara Martins', exact: true });
    assert.equal(await edit.isEnabled(), true);
    assert.equal(await page.getByRole('button', { name: 'Adicionar Ana Clara Martins a Provas individuais', exact: true }).isEnabled(), true);
    await edit.click();
    await page.getByRole('dialog').getByRole('button', { name: /Salvar/ }).click();
    await page.getByText('Reative a turma primeiro.', { exact: true }).waitFor();
    results.push({ id: 'TA-01', confirmed: true, observation: 'Turma inativa permite abrir edição e salvar; API simulada 409 mostra recusa. Prova individual também está habilitada.' });
    await page.screenshot({ path: resolve(output, 'turma-inativa-edicao.png') });
    await page.keyboard.press('Escape');
    await page.getByLabel('Buscar aluno', { exact: true }).fill('zzzzinexistente');
    assert.equal(await page.locator('tbody tr').count(), 0);
    const text = await page.locator('main').innerText();
    assert.equal(/nenhum aluno encontrado/i.test(text), false);
    results.push({ id: 'TA-02', confirmed: true, observation: 'Busca sem correspondência na turma deixa tabela vazia sem aviso de nenhum resultado.' });
    await context.close();
  }
  {
    const { page, context, state, data } = await fixture();
    state.batch = { batch_id: 'batch-fixture', title: 'Auditoria', exam_ids: [data.exams[0].id], completed: 0, failed: 0, last_error: null, lease_until: new Date(Date.now() + 600000).toISOString(), stage: 'generating' };
    const trigger = () => page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await trigger();
    await page.getByText('Gerando as questões', { exact: true }).waitFor();
    await page.waitForFunction(() => document.querySelector('.generation-notice'));
    await page.waitForTimeout(500);
    state.batch = { ...state.batch, completed: 1, stage: null };
    state.failExams = true;
    await Promise.all([
      page.waitForResponse(response => response.url().endsWith('/api/data/sala_exams') && response.status() === 503),
      trigger(),
    ]);
    await page.getByText('Geração concluída. As provas estão prontas para revisão.', { exact: true }).waitFor();
    await page.waitForTimeout(300);
    const readsAfterFailure = state.examReads;
    const pollsAfterFailure = state.batchReads;
    await trigger(); await page.waitForTimeout(700);
    assert.ok(state.batchReads > pollsAfterFailure);
    assert.equal(state.examReads, readsAfterFailure, 'A falha é reproduzida: recarga não é repetida');
    assert.equal(await page.getByText('Não foi possível atualizar a geração. Tentando novamente…', { exact: true }).count(), 0);
    results.push({ id: 'A-EX-01', confirmed: true, observation: 'Após falha 503 ao recarregar provas concluídas, tela anuncia conclusão sem aviso de sincronização e próximo poll não repete sala_exams.', examReadsAfterFailure: readsAfterFailure, examReadsAfterNextPoll: state.examReads });
    await context.close();
  }
} finally {
  await writeFile(resolve(output, 'diagnosticos.json'), JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
  await browser.close(); await new Promise(done => server.close(done));
}
