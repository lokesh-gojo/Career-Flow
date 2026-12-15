const { chromium } = require('playwright');
const BASE = 'http://localhost:3100';
const SHOTS = '/tmp/claude-0/s/509181367884/scratchpad/shots';
const results = [];
const check = (name, ok, extra = '') => { results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`); };

async function candidateFlow(browser, name, email) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${BASE}/apply`, { waitUntil: 'networkidle' });
  await page.fill('#apply-full-name', name);
  await page.fill('#apply-email', email);
  await page.fill('#apply-github-url', 'https://github.com/' + name.split(' ')[0].toLowerCase());
  await page.fill('#apply-motivation', 'I built an idempotent ledger with PostgreSQL advisory locks and wrote the tests.');
  await page.getByRole('checkbox').first().click();
  await page.getByRole('button', { name: /Submit Application/ }).click();
  await page.waitForURL('**/task', { timeout: 15000 });
  await page.getByRole('button', { name: /Mark Ready/ }).click();
  await page.waitForURL('**/submit');
  await page.fill('#submit-github-url', 'https://github.com/' + name.split(' ')[0].toLowerCase() + '/ledger');
  await page.getByRole('button', { name: 'Load sample demo video' }).click();
  await page.locator('form button[type=submit]').last().click();
  await page.getByRole('link', { name: /Proceed to Step 4/ }).waitFor({ timeout: 20000 });
  const simulatedOnSubmit = await page.getByText('Simulated (demo)').count();
  await page.screenshot({ path: `${SHOTS}/submit-${name.split(' ')[0]}.png`, fullPage: true });
  await page.getByRole('link', { name: /Proceed to Step 4/ }).click();
  await page.waitForURL('**/interview');
  for (let i = 0; i < 3; i++) {
    await page.getByRole('button', { name: /Text Fallback/ }).click();
    await page.getByPlaceholder(/Write your clear technical explanation/).fill(`Answer ${i + 1}: I wrapped the ledger insert and the audit event in one transaction so either both commit or both roll back.`);
    await page.getByRole('button', { name: 'Save Text Answer' }).click();
    if (i < 2) await page.getByRole('button', { name: /Next Question/ }).click();
  }
  await page.getByRole('button', { name: /Complete Step 4/ }).click();
  await page.waitForURL('**/candidate/dashboard');
  await page.getByText(name).first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${SHOTS}/dashboard-${name.split(' ')[0]}.png`, fullPage: false });
  const progress = await page.evaluate(() => fetch('/api/progress').then((r) => r.json()));
  return { ctx, page, progress, errors, simulatedOnSubmit };
}

(async () => {
  const browser = await chromium.launch();
  const a = await candidateFlow(browser, 'Priya Nair', 'priya@example.dev');
  const b = await candidateFlow(browser, 'Kabir Shah', 'kabir@example.dev');
  check('candidate A completes all 4 steps', a.progress.step4_completed === true, a.progress.applicant_id);
  check('candidate B completes all 4 steps', b.progress.step4_completed === true, b.progress.applicant_id);
  check('A and B get different applicant ids', a.progress.applicant_id !== b.progress.applicant_id);
  check('A still sees own name after B applied', (await a.page.evaluate(() => fetch('/api/progress').then((r) => r.json()))).applicant_profile.full_name === 'Priya Nair');
  check('submit page shows Simulated labels', a.simulatedOnSubmit > 0, `${a.simulatedOnSubmit} labels`);
  const aDash = await a.page.content();
  check("A's dashboard does not show B's name", !aDash.includes('Kabir Shah'));
  const aAll = await a.page.evaluate(() => fetch('/api/candidates').then((r) => r.status));
  check('candidate cannot list all candidates', aAll === 401, `status ${aAll}`);
  check('no page errors in candidate flows', a.errors.length + b.errors.length === 0, [...a.errors, ...b.errors].join(' | '));

  // Recruiter
  const rctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const r = await rctx.newPage();
  const rErrors = [];
  r.on('pageerror', (e) => rErrors.push(e.message));
  await r.goto(`${BASE}/recruiter/dashboard`, { waitUntil: 'networkidle' });
  check('recruiter page redirects to login', r.url().includes('/recruiter/login'), r.url());
  await r.screenshot({ path: `${SHOTS}/login.png` });
  await r.fill('#recruiter-password', 'wrong');
  await r.getByRole('button', { name: 'Sign in' }).click();
  await r.locator('#recruiter-login-error').waitFor();
  check('wrong password shows an error', (await r.locator('#recruiter-login-error').textContent()).includes('Incorrect'));
  await r.fill('#recruiter-password', 'recruiter-demo');
  await r.getByRole('button', { name: 'Sign in' }).click();
  await r.waitForURL('**/recruiter/dashboard');
  await r.getByText('Priya Nair').first().waitFor({ timeout: 15000 });
  check('recruiter sees new applicants', (await r.getByText('Kabir Shah').count()) > 0);
  await r.screenshot({ path: `${SHOTS}/recruiter-dashboard.png`, fullPage: true });

  // Blind mode: watch network payload
  const blindResp = r.waitForResponse((res) => res.url().includes('/api/candidates?blind=true'));
  await r.getByRole('switch').first().click();
  const payload = await (await blindResp).text();
  check('blind toggle refetches redacted data', !payload.includes('Priya Nair') && !payload.includes('Aarav Deshmukh') && !payload.includes('@example.dev'));
  await r.waitForTimeout(500);
  check('blind dashboard hides names on screen', (await r.getByText('Priya Nair').count()) === 0);
  await r.screenshot({ path: `${SHOTS}/recruiter-blind.png`, fullPage: false });

  await r.goto(`${BASE}/recruiter/candidates/${a.progress.applicant_id}`);
  await r.getByText(/60-Second Cited Recruiter Brief/).waitFor({ timeout: 15000 });
  check('candidate review page shows demo notice', (await r.getByText(/generated for the demo/).count()) > 0);
  await r.screenshot({ path: `${SHOTS}/recruiter-candidate.png`, fullPage: false });

  await r.goto(`${BASE}/recruiter/fairness`);
  await r.getByText(/Continuous Adverse Impact Monitor/).waitFor({ timeout: 15000 });
  check('fairness page labels sample data', (await r.getByText('Simulated (demo)').count()) >= 2);

  await r.goto(`${BASE}/recruiter/rubric-builder`);
  await r.waitForTimeout(1500);
  check('rubric builder loads', (await r.getByText(/Rubric/).count()) > 0);

  await r.getByRole('button', { name: /Sign out/ }).first().click();
  await r.waitForURL('**/recruiter/login');
  const after = await r.evaluate(() => fetch('/api/candidates').then((x) => x.status));
  check('sign out revokes API access', after === 401, `status ${after}`);
  check('no page errors in recruiter flow', rErrors.length === 0, rErrors.join(' | '));

  // Mobile smoke
  const m = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mp = await m.newPage();
  for (const path of ['/', '/apply', '/recruiter/login', '/candidate/dashboard']) {
    await mp.goto(BASE + path);
    await mp.waitForTimeout(400);
    const overflow = await mp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    check(`mobile ${path} has no sideways scroll`, !overflow);
  }
  await mp.goto(BASE + '/candidate/dashboard');
  await mp.waitForTimeout(800);
  await mp.screenshot({ path: `${SHOTS}/mobile-dashboard.png` });
  await browser.close();
  console.log(results.join('\n'));
  console.log(`\n${results.filter((x) => x.startsWith('PASS')).length}/${results.length} passed`);
})().catch((e) => { console.log(results.join('\n')); console.error('SCRIPT ERROR', e); process.exit(1); });
