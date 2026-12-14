import { chromium } from 'playwright-core';
const BASE = process.env.BASE || 'http://localhost:5198';
const results = []; const errors = [];
const ok = (n, c, x = '') => { results.push(c); console.log(`${c ? 'PASS' : 'FAIL'}  ${n} ${x}`); };
const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('dialog', async (d) => { errors.push('DIALOG fired: ' + d.message()); await d.dismiss(); });
const path = () => new URL(page.url()).pathname;
const login = async (chip) => { await page.goto(BASE + '/login'); await page.getByRole('button', { name: chip }).click(); await page.getByRole('button', { name: 'Log in' }).click(); };
const logout = async () => { await page.locator('aside').getByRole('button', { name: 'Logout' }).click(); await page.waitForURL('**/login'); };
const t = async (name, fn) => { try { await fn(); } catch (e) { ok(name, false, e.message.split('\n')[0]); } };

await t('csp', async () => {
  await page.goto(BASE);
  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
  ok('CSP meta present in production build', /script-src 'self'/.test(csp) && /object-src 'none'/.test(csp));
  ok('App renders under CSP', await page.getByText('How it works').isVisible());
  const inline = await page.evaluate(() => [...document.scripts].filter((s) => !s.src && s.textContent.trim()).length);
  ok('No inline scripts in page', inline === 0);
});

await t('lockout', async () => {
  await page.goto(BASE + '/login');
  for (let i = 0; i < 5; i++) { await page.getByLabel('Email').fill('donor@foodbridge.pk'); await page.getByLabel('Password').fill('wrong' + i); await page.getByRole('button', { name: 'Log in' }).click(); }
  await page.getByLabel('Email').fill('donor@foodbridge.pk'); await page.getByLabel('Password').fill('donor123');
  await page.getByRole('button', { name: 'Log in' }).click();
  ok('#9 Login locked after 5 failures (even with right password)', await page.getByText(/Too many attempts/).isVisible() && path() === '/login');
  await page.getByLabel('Email').fill('nobody@x.com'); await page.getByLabel('Password').fill('zzzzzzzz1');
  await page.getByRole('button', { name: 'Log in' }).click();
  ok('#9 Unknown email gives same generic message (no enumeration)', await page.getByText('Incorrect email or password.').isVisible());
});

await t('signup', async () => {
  await page.goto(BASE + '/signup');
  await page.getByLabel('Name or organization').fill('<script>alert(1)</script>');
  await page.getByLabel('Email').fill('xss@test.pk');
  await page.getByLabel('Password').fill('alllettersx');
  await page.getByRole('button', { name: 'Sign up' }).click();
  ok('#9 Weak password rejected', await page.getByText(/letter and one number/).isVisible());
  ok('#8 Signup UI offers no admin role', (await page.getByRole('radio').count()) === 2);
  ok('#25 maxLength on inputs', (await page.getByLabel('Email').getAttribute('maxlength')) === '120');
  await page.getByLabel('Password').fill('goodpass1');
  await page.getByRole('button', { name: 'Sign up' }).click();
  await page.waitForURL('**/login');
});

await t('xss', async () => {
  // the script-named account above, now verified by admin page rendering
  await login('Admin');
  await page.getByRole('link', { name: 'User Verification' }).click();
  ok('#11 <script> name rendered as inert text', await page.getByText('<script>alert(1)</script>').first().isVisible());
  await logout();
  await login('Donor');
  await page.goto(BASE + '/donor/post');
  await page.getByLabel('Food name').fill('<img src=x onerror="window.__xss=1">');
  await page.getByRole('button', { name: 'Next' }).click();
  const d = new Date(Date.now() + 26 * 3600000); const p = (n) => String(n).padStart(2, '0');
  await page.getByLabel('Expiry time').fill(`${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`);
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Submit donation' }).click();
  await page.waitForURL('**/donor/posted/**');
  await page.goto(BASE + '/donor/donations');
  await page.waitForTimeout(500);
  ok('#11 Stored XSS in food name shown as text', await page.getByText('<img src=x onerror="window.__xss=1">').first().isVisible());
  ok('#11 No script executed', (await page.evaluate(() => window.__xss)) === undefined);
});

await t('access', async () => {
  // donor session still active
  for (const u of ['/admin', '/admin/users', '/admin/donations', '/receiver', '/receiver/pickups', '/receiver/claim/d1']) {
    await page.goto(BASE + u); await page.waitForURL('**/donor');
    ok(`#1 Donor blocked from ${u}`, path() === '/donor');
  }
  await logout();
  for (const u of ['/donor', '/admin', '/profile', '/receiver/browse']) {
    await page.goto(BASE + u); await page.waitForURL('**/login');
    ok(`#1 Logged-out blocked from ${u}`, path() === '/login');
  }
  await login('Receiver');
  for (const u of ['/donor/post', '/admin', '/donor/donations/d1']) {
    await page.goto(BASE + u); await page.waitForURL('**/receiver');
    ok(`#1 Receiver blocked from ${u}`, path() === '/receiver');
  }
  await logout();
});

await t('idor', async () => {
  await login('Donor');
  await page.goto(BASE + '/donor/donations/d6'); // belongs to another donor (Sunrise Hostel)
  ok('#2 Donor cannot open another donor\'s donation by URL', await page.getByText('Donation not found').isVisible());
  await logout();
});

await t('flagged', async () => {
  await login('Admin');
  await page.getByRole('link', { name: 'Donations', exact: true }).click();
  await page.locator('tr', { hasText: 'Chicken biryani trays' }).getByRole('button', { name: 'Flag' }).click();
  await logout();
  await login('Receiver');
  await page.goto(BASE + '/receiver/claim/d1');
  ok('#1 Flagged donation cannot be claimed via direct URL', await page.getByText('This donation is no longer available').isVisible());
  await page.goto(BASE + '/receiver/browse');
  ok('Flagged donation hidden from browse', (await page.getByText('Chicken biryani trays').count()) === 0);
  await logout();
});

await t('profile', async () => {
  await login('Donor');
  await page.goto(BASE + '/profile');
  await page.getByLabel('Phone').fill('0'.repeat(60));
  ok('#25 Phone capped by maxLength', (await page.getByLabel('Phone').inputValue()).length === 20);
  ok('#8 Profile form has no role/verified field', (await page.getByLabel(/role|verified/i).count()) === 0);
  await logout();
});

await t('storage', async () => {
  await page.goto(BASE);
  const keys = await page.evaluate(() => Object.keys(localStorage));
  const data = await page.evaluate(() => JSON.stringify(localStorage));
  ok('#3/#13 No tokens/API keys stored client-side', !/api[_-]?key|token|bearer/i.test(data), `(keys: ${keys.join(',')})`);
});

ok('No console errors / CSP violations / dialogs', errors.length === 0, errors.join(' | '));
await browser.close();
const f = results.filter((r) => !r).length;
console.log(`\n${results.length - f}/${results.length} passed`);
process.exit(f ? 1 : 0);
