import { chromium } from 'playwright-core';

const BASE = process.env.BASE || 'http://localhost:5199';
const OUT = process.env.OUT || '.';
const results = [];
const errors = [];
const ok = (name, cond, extra = '') => { results.push({ name, pass: !!cond, extra }); console.log(`${cond ? 'PASS' : 'FAIL'}  ${name} ${extra}`); };

const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('response', (r) => { if (r.status() >= 400) errors.push('HTTP ' + r.status() + ' ' + r.url()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
const path = () => new URL(page.url()).pathname;
const step = async (name, fn) => { try { await fn(); } catch (e) { ok(name, false, e.message.split('\n')[0]); } };
const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png`, fullPage: true });

await page.goto(BASE);
await step('landing', async () => {
  ok('Landing renders hero + how it works', await page.getByText('How it works').isVisible() && await page.getByRole('heading', { level: 1 }).isVisible());
  await shot('01-landing');
  await page.getByRole('link', { name: 'Login', exact: true }).click();
  ok('Landing -> Login', path() === '/login');
});

const login = async (chip) => {
  await page.goto(BASE + '/login');
  await page.getByRole('button', { name: chip }).click();
  await page.getByRole('button', { name: 'Log in' }).click();
};
const logout = async () => { await page.getByRole('button', { name: 'Logout' }).click(); await page.waitForURL('**/login'); };

await step('bad login', async () => {
  await page.getByLabel('Email').fill('x@y.com'); await page.getByLabel('Password').fill('nope');
  await page.getByRole('button', { name: 'Log in' }).click();
  ok('Wrong login shows error', await page.getByRole('alert').isVisible());
});

/* ---------------- DONOR ---------------- */
await step('donor', async () => {
  await login('Donor');
  ok('Donor login redirects to /donor', path() === '/donor');
  await shot('02-donor-dashboard');
  await page.getByRole('link', { name: 'Post Food' }).first().click();
  ok('Post Food opens form', path() === '/donor/post');
  await page.getByRole('button', { name: 'Next' }).click();
  ok('Step 1 validation blocks empty name', await page.getByText('Describe the food').isVisible());
  await page.getByLabel('Food name').fill('Test samosa platters');
  await page.getByRole('button', { name: 'More servings' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  ok('Step 2 validation blocks empty expiry', await page.getByText('Choose when this food expires').isVisible());
  const d = new Date(Date.now() + 26 * 3600000); const pad = (n) => String(n).padStart(2, '0');
  await page.getByLabel('Expiry time').fill(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`);
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  ok('Reached review step', await page.getByText('Review your donation').isVisible());
  await page.getByRole('button', { name: 'Submit donation' }).click();
  ok('Food-safety checkbox required', await page.getByText('confirm the food safety').isVisible());
  await shot('03-donor-review');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Submit donation' }).click();
  await page.waitForURL('**/donor/posted/**');
  ok('Submit shows success screen', await page.getByText('Donation posted!').isVisible());
  await page.getByRole('link', { name: 'My donations' }).first().click();
  ok('Success -> My donations', path() === '/donor/donations');
  ok('New donation listed under Active', await page.getByText('Test samosa platters').isVisible());
  for (const t of ['Completed', 'Expired']) { await page.getByRole('tab', { name: new RegExp(t) }).click(); }
  ok('Tabs switch', true);
  await page.getByRole('tab', { name: /Active/ }).click();
  await page.getByRole('link', { name: 'View details' }).first().click();
  ok('Donation detail + timeline', /\/donor\/donations\//.test(path()) && await page.getByRole('list', { name: 'Donation status' }).isVisible());
  await shot('04-donor-detail');
  await page.getByRole('link', { name: 'Notifications' }).click();
  ok('Bell -> Notifications', path() === '/notifications');
  await page.getByRole('link', { name: /Karachi Bites/ }).first().click();
  ok('Profile icon -> Profile', path() === '/profile');
  await page.getByLabel('Phone').fill('0300 9999999');
  await page.getByRole('button', { name: 'Save changes' }).click();
  ok('Profile saves', await page.getByText('Profile saved.').isVisible());
  await page.goto(BASE + '/receiver');
  await page.waitForURL('**/donor');
  ok('Donor blocked from receiver area', path() === '/donor');
  await logout();
  ok('Logout -> login', path() === '/login');
});

/* ---------------- RECEIVER ---------------- */
await step('receiver', async () => {
  await login('Receiver');
  ok('Receiver login redirects to /receiver', path() === '/receiver');
  await shot('05-receiver-dashboard');
  await page.locator('aside').getByRole('link', { name: 'Browse Donations' }).click();
  ok('Browse opens', path() === '/receiver/browse');
  const total = await page.locator('article').count();
  await page.getByRole('button', { name: 'Bakery' }).click();
  const bakery = await page.locator('article').count();
  ok('Type filter narrows results', bakery < total && bakery > 0, `(${total} -> ${bakery})`);
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await page.getByLabel('Search').fill('zzzzzz');
  ok('Empty state on no match', await page.getByText('No donations match').isVisible());
  await page.getByLabel('Search').fill('biryani');
  await shot('06-browse');
  await page.getByRole('link', { name: 'View details' }).first().click();
  ok('Receiver detail', /\/receiver\/donations\//.test(path()));
  await page.getByRole('link', { name: 'Claim this donation' }).click();
  ok('Claim confirmation', /\/receiver\/claim\//.test(path()));
  await page.getByRole('button', { name: 'Confirm claim' }).click();
  await page.waitForURL('**/receiver/pickups');
  ok('Undo banner appears after claim', await page.getByText(/Undo available/).isVisible());
  await shot('07-pickups-undo');
  await page.getByRole('button', { name: 'Undo' }).click();
  ok('Undo removes claim', await page.getByText('No pickups in progress').isVisible() || (await page.getByText('Chicken biryani trays').count()) === 0);
  // claim again for real
  await page.goto(BASE + '/receiver/browse');
  await page.getByLabel('Search').fill('biryani');
  await page.getByRole('link', { name: 'View details' }).first().click();
  await page.getByRole('link', { name: 'Claim this donation' }).click();
  await page.getByRole('button', { name: 'Confirm claim' }).click();
  await page.waitForURL('**/receiver/pickups');
  await page.waitForTimeout(11500);
  ok('Undo banner expires after 10s', (await page.getByText(/Undo available/).count()) === 0);
  const card = page.locator('.card', { hasText: 'Chicken biryani trays' }).last();
  await card.getByRole('button', { name: 'Mark Picked Up' }).click();
  ok('Mark Picked Up', await card.getByText('Picked Up').first().isVisible());
  await card.getByRole('button', { name: 'Mark Delivered' }).click();
  await page.getByRole('link', { name: 'History' }).click();
  ok('History lists delivered pickup', await page.getByRole('cell', { name: 'Chicken biryani trays' }).isVisible());
  await shot('08-history');
  await logout();
});

/* ---------------- DONOR SEES NOTIFICATION ---------------- */
await step('donor notified', async () => {
  await login('Donor');
  await page.getByRole('link', { name: /Notifications/ }).click();
  ok('Donor notified of delivery', await page.getByText(/biryani.*delivered/i).first().isVisible());
  await logout();
});

/* ---------------- ADMIN ---------------- */
await step('admin', async () => {
  await login('Admin');
  ok('Admin login redirects to /admin', path() === '/admin');
  await shot('09-admin');
  await page.getByRole('link', { name: 'User Verification' }).click();
  await page.getByRole('button', { name: 'Approve' }).first().click();
  ok('Approve moves user out of pending', await page.getByText('Pending (1)').isVisible());
  await page.getByRole('button', { name: 'Reject' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Reject' }).click();
  ok('Reject (confirm modal) clears pending', await page.getByText('Pending (0)').isVisible());
  await page.getByRole('link', { name: 'Donations', exact: true }).click();
  ok('Donations management', path() === '/admin/donations');
  await page.getByRole('button', { name: 'Flag' }).first().click();
  ok('Flag shows badge', await page.locator('.badge.flagged').first().isVisible());
  const rows = await page.locator('tbody tr').count();
  await page.getByRole('button', { name: 'Remove' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
  ok('Remove deletes a row', (await page.locator('tbody tr').count()) === rows - 1);
  await shot('10-admin-donations');
  await logout();
});

/* ---------------- SIGNUP + 404 ---------------- */
await step('signup', async () => {
  await page.goto(BASE + '/signup?role=receiver');
  ok('Signup honours ?role=receiver', await page.getByRole('radio', { name: 'Receiver' }).getAttribute('aria-checked') === 'true');
  await page.getByRole('button', { name: 'Sign up' }).click();
  ok('Signup validation', await page.getByText('Enter a valid email address.').isVisible());
  await page.getByLabel('Name or organization').fill('Test NGO');
  await page.getByLabel('Email').fill('test@ngo.pk');
  await page.getByLabel('Password').fill('secret12');
  await page.getByRole('button', { name: 'Sign up' }).click();
  await page.waitForURL('**/login');
  await page.getByLabel('Email').fill('test@ngo.pk'); await page.getByLabel('Password').fill('secret12');
  await page.getByRole('button', { name: 'Log in' }).click();
  ok('New account can log in as receiver', path() === '/receiver');
  await logout();
  await page.goto(BASE + '/nope');
  ok('404 page', await page.getByText('404: Page not found').isVisible());
  await shot('11-404');
  await page.goto(BASE + '/admin');
  await page.waitForURL('**/login');
  ok('Protected route redirects to login', path() === '/login');
});

ok('No console / page errors', errors.length === 0, errors.join(' | '));
await browser.close();
const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
