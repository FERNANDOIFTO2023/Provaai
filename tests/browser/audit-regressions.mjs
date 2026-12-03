/* Regressões da auditoria: exercita o build real com falhas controladas na API.
 * Não acessa contas, provedores ou dados reais. Execute depois de npm run build,
 * com PLAYWRIGHT_MODULE e CHROME_PATH se o navegador não estiver instalado no projeto. */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { demoData } from '../../lib/model.ts';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = process.cwd(), publicDir = resolve(root, 'public');
const output = resolve(root, process.env.AUDIT_REGRESSION_DIR || 'tmp/audit-regressions');
await mkdir(output, { recursive: true });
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
const pageErrors = [];
async function fixture(options = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
  await context.addInitScript(() => localStorage.setItem('provaai:activity:v1:visual:fixture', JSON.stringify({ lastActivity: Date.now(), ended: false })));
  const page = await context.newPage(); page.setDefaultTimeout(12000);
  page.on('pageerror', error => pageErrors.push(error.message));
  const data = demoData(); if (options.inactive) data.classes[0].archived_at = new Date().toISOString();
  const state = { batch: null, batchReads: 0, examReads: 0, failExams: false, logout: 0, failLogout: true, signedOut: false, requests: [] };
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname;
    const body = route.request().postDataJSON();
    state.requests.push({ path, op: body?.op });
    const json = value => route.fulfill({ json: value });
    if (path === '/api/auth/session') return json({ session: state.signedOut ? null : { user: { id: 'visual', email: 'auditoria@example.test', user_metadata: {} }, access_token: `fixture.${Buffer.from(JSON.stringify({ sub: 'visual', session_id: 'fixture' })).toString('base64url')}.fixture` } });
    if (path === '/api/auth/logout') {
      state.logout++;
      if (state.failLogout) return route.fulfill({ status: 503, json: { error: 'Falha simulada no logout' } });
      state.signedOut = true; return json({ success: true });
    }
    if (path === '/api/config') return json({ aiConfigured: true });
    if (path === '/api/exam-batch') return route.fulfill({ status: 202, body: '' });
    if (path.includes('/materials')) return json({ materials: [], allow_external_research: false });
    if (path.startsWith('/api/data/')) {
      const table = path.split('/').pop();
      if (table === 'sala_exam_batches') { state.batchReads++; return json({ data: state.batch }); }
      if (table === 'sala_teacher_template_defaults') return json({ data: null });
      if (table === 'sala_students' && body.op === 'update') return options.inactive
        ? route.fulfill({ status: 409, json: { error: 'Reative a turma primeiro.' } }) : json({ data: body.values });
      if (table === 'sala_recovery_students' && body.op === 'upsert') return options.inactive
        ? route.fulfill({ status: 404, json: { error: 'Recurso não encontrado.' } }) : json({ data: body.values });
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
const navigate = (page, name) => page.locator('.sidebar').getByRole('button', { name: new RegExp(`^${name}(?:\\s*\\d+)?$`) }).click();
const focus = page => page.evaluate(() => window.dispatchEvent(new Event('focus')));
try {
  {
    const { page, context, state } = await fixture();
    await page.getByRole('button', { name: 'Sair da conta', exact: true }).click();
    await page.getByText('Falha simulada no logout', { exact: true }).waitFor();
    assert.equal(await page.locator('.class-card').count() > 0, true);
    assert.equal(await page.getByRole('button', { name: 'Receber código por e-mail', exact: true }).count(), 0);
    assert.equal(state.logout, 1);
    await page.screenshot({ path: resolve(output, 'logout-erro-visivel.png') });
    state.failLogout = false;
    await page.getByRole('button', { name: 'Sair da conta', exact: true }).click();
    await page.getByRole('button', { name: 'Receber código por e-mail', exact: true }).waitFor();
    assert.equal(state.logout, 2);
    assert.equal(state.signedOut, true);
    results.push('A-01: logout 503 mantém a conta e exibe erro; nova tentativa bem-sucedida encerra a sessão.');
    await context.close();
  }
  {
    const { page, context, state } = await fixture();
    const logoutResponse = page.waitForResponse(response => response.url().endsWith('/api/auth/logout'));
    await page.evaluate(() => {
      localStorage.setItem('provaai:activity:v1:visual:fixture', JSON.stringify({ lastActivity: Date.now() - 31 * 60 * 1000, ended: false }));
      window.dispatchEvent(new Event('focus'));
    });
    await page.getByRole('button', { name: 'Receber código por e-mail', exact: true }).waitFor();
    await page.getByText('Sua sessão foi encerrada por inatividade. Entre novamente com seu e-mail.', { exact: true }).waitFor();
    assert.equal((await logoutResponse).status(), 503);
    assert.ok(state.logout > 0, 'O logout de expiração foi solicitado');
    assert.equal(await page.locator('.class-card').count(), 0);
    results.push('A-01: expiração por inatividade mantém a tela bloqueada mesmo se o logout retornar 503.');
    await context.close();
  }
  {
    const { page, context, state } = await fixture({ inactive: true });
    await page.getByRole('group', { name: 'Status das turmas' }).getByRole('radio', { name: 'Inativas', exact: true }).check();
    await page.getByRole('button', { name: 'Abrir turma 7º ano A', exact: true }).click();
    assert.equal(await page.getByRole('button', { name: 'Editar Ana Clara Martins', exact: true }).isEnabled(), false);
    assert.equal(await page.getByRole('button', { name: 'Adicionar Ana Clara Martins a Provas individuais', exact: true }).isEnabled(), false);
    await page.getByText('Reative a turma para editar alunos ou adicioná-los a Provas individuais. O histórico e o compartilhamento continuam disponíveis.', { exact: true }).waitFor();
    await page.screenshot({ path: resolve(output, 'turma-inativa-acoes.png') });
    await navigate(page, 'Alunos');
    const card = page.locator('.directory-card').filter({ has: page.getByRole('heading', { name: 'Ana Clara Martins', exact: true }) });
    assert.equal(await card.getByRole('button', { name: 'Editar perfil', exact: true }).isEnabled(), false);
    assert.equal(await card.getByRole('button', { name: 'Inativar aluno', exact: true }).isEnabled(), false);
    assert.equal(await card.getByRole('button', { name: 'Compartilhar cópia', exact: true }).isEnabled(), true);
    await navigate(page, 'Provas individuais');
    await page.getByLabel('Buscar aluno para prova individual', { exact: true }).fill('Ana');
    assert.equal(await page.getByRole('button', { name: 'Adicionar Ana Clara Martins a Provas individuais', exact: true }).isEnabled(), false);
    await page.getByText('Reative a turma para adicionar este aluno.', { exact: true }).waitFor();
    assert.equal(state.requests.filter(req => ['update', 'upsert'].includes(req.op)).length, 0);
    results.push('TA-01: turma inativa bloqueia edição/inativação/inclusão individual nas três telas, explica o motivo e mantém compartilhamento. Nenhuma mutação enviada.');
    await context.close();
  }
  {
    const { page, context, state } = await fixture();
    await page.getByRole('button', { name: 'Abrir turma 7º ano A', exact: true }).click();
    const search = page.getByLabel('Buscar aluno', { exact: true });
    await search.fill('zzzzinexistente');
    await page.getByRole('heading', { name: 'Nenhum aluno encontrado', exact: true }).waitFor();
    assert.equal(await page.locator('tbody tr').count(), 0);
    await page.screenshot({ path: resolve(output, 'busca-sem-resultados.png') });
    await search.fill('Ana');
    assert.equal(await page.locator('tbody tr').count(), 1);
    await search.fill('');
    assert.ok(await page.locator('tbody tr').count() > 0);
    await page.getByRole('button', { name: 'Alunos retirados (0)', exact: true }).click();
    await page.getByRole('heading', { name: 'Nenhum aluno retirado', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Ver alunos ativos', exact: true }).click();
    await page.getByRole('button', { name: 'Editar Ana Clara Martins', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: /Salvar/ }).click();
    await page.getByText('Perfil do aluno salvo.', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Adicionar Ana Clara Martins a Provas individuais', exact: true }).click();
    await page.getByRole('button', { name: 'Preparar prova individual de Ana Clara Martins', exact: true }).waitFor();
    assert.equal(state.requests.filter(req => req.path.endsWith('sala_students') && req.op === 'update').length, 1);
    assert.equal(state.requests.filter(req => req.path.endsWith('sala_recovery_students') && req.op === 'upsert').length, 1);
    results.push('TA-01/TA-02: busca vazia informa resultado; limpar busca e alternar retirados recupera lista; turma ativa permite salvar perfil e adicionar a provas individuais.');
    await context.close();
  }
  {
    const { page, context, state, data } = await fixture();
    state.batch = { batch_id: 'batch-fixture', title: 'Auditoria', exam_ids: [data.exams[0].id], completed: 0, failed: 0, last_error: null, lease_until: new Date(Date.now() + 600000).toISOString(), stage: 'generating' };
    await focus(page);
    await page.getByText('Gerando as questões', { exact: true }).waitFor();
    await page.waitForTimeout(500);
    state.batch = { ...state.batch, completed: 1, stage: null };
    data.exams[0].title = 'Prova sincronizada após recuperação';
    state.failExams = true;
    await Promise.all([
      page.waitForResponse(response => response.url().endsWith('/api/data/sala_exams') && response.status() === 503),
      focus(page),
    ]);
    await page.getByText('Não foi possível atualizar a geração. Tentando novamente…', { exact: true }).waitFor();
    assert.equal(await page.getByText('Geração concluída. As provas estão prontas para revisão.', { exact: true }).count(), 0);
    await page.screenshot({ path: resolve(output, 'sincronizacao-pendente.png') });
    const readsAfterFailure = state.examReads;
    // Sem cliques: a consulta periódica precisa repetir a carga mesmo com o lote inalterado.
    await page.getByText('Geração concluída. As provas estão prontas para revisão.', { exact: true }).waitFor({ timeout: 18000 });
    assert.ok(state.examReads > readsAfterFailure);
    assert.equal(await page.getByText('Não foi possível atualizar a geração. Tentando novamente…', { exact: true }).count(), 0);
    const readsAfterSuccess = state.examReads;
    await focus(page); await page.waitForTimeout(500);
    assert.equal(state.examReads, readsAfterSuccess, 'Lote já sincronizado não recarrega provas desnecessariamente');
    assert.equal(state.requests.filter(req => req.path === '/api/exam-batch').length, 0, 'Sincronização não inicia geração duplicada');
    await navigate(page, 'Provas coletivas');
    await page.locator('.exam-class-card').filter({ has: page.getByRole('heading', { name: data.classes[0].name, exact: true }) })
      .getByRole('button', { name: 'Abrir provas', exact: true }).click();
    await page.locator('.exam-day-folder').first().locator('summary').click();
    await page.getByRole('heading', { name: 'Prova sincronizada após recuperação', exact: true }).waitFor();
    results.push('A-EX-01: falha 503 exibe pendência; próximo poll recupera a lista, anuncia conclusão e não dispara nova geração.');
    await context.close();
  }
  {
    const { page, context, state, data } = await fixture();
    state.batch = { batch_id: 'batch-primeira-consulta', title: 'Auditoria', exam_ids: [data.exams[0].id], completed: 0, failed: 0, last_error: null, lease_until: new Date(Date.now() + 600000).toISOString(), stage: 'generating' };
    state.failExams = true;
    await focus(page);
    await page.getByText('Não foi possível atualizar a geração. Tentando novamente…', { exact: true }).waitFor();
    const readsAfterFailure = state.examReads;
    // O lote pode terminar enquanto a primeira atualização ainda não foi confirmada.
    state.batch = { ...state.batch, completed: 1, stage: null };
    await focus(page);
    await page.getByText('Geração concluída. As provas estão prontas para revisão.', { exact: true }).waitFor();
    assert.ok(state.examReads > readsAfterFailure);
    assert.equal(await page.getByText('Não foi possível atualizar a geração. Tentando novamente…', { exact: true }).count(), 0);
    results.push('A-EX-01: primeira sincronização com falha também é recuperada quando o lote termina antes da próxima consulta.');
    await context.close();
  }
  assert.deepEqual(pageErrors, [], 'Sem exceções JavaScript no navegador');
} finally {
  await writeFile(resolve(output, 'resultados.json'), JSON.stringify({ results, pageErrors }, null, 2));
  console.log(JSON.stringify({ results, pageErrors }, null, 2));
  await browser.close(); await new Promise(done => server.close(done));
}
