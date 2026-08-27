// Smoke test — hits a RUNNING server (default http://localhost:3001).
// Road to 616 has no accounts: the surface is health + the hardened feedback
// desk. Run after any server change:  npm run smoke
const BASE = (process.env.API_BASE || 'http://localhost:3001') + '/api';
let pass = 0, fail = 0;
const check = (name, cond, detail = '') => {
  if (cond) { pass++; console.log('  PASS', name); }
  else { fail++; console.log('  FAIL', name, detail); }
};
const j = async (res) => ({ status: res.status, body: await res.json().catch(() => null) });
const post = (p, body) => fetch(BASE + p, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

(async () => {
  console.log('HEALTH:');
  let r = await j(await fetch(BASE + '/health'));
  check('health ok', r.status === 200 && r.body?.data?.status === 'ok');

  console.log('FEEDBACK DESK:');
  r = await j(await fetch(BASE + '/feedback/token'));
  const token = r.body?.data?.t;
  check('time-trap token issued', r.status === 200 && typeof token === 'string' && token.includes('.'));

  console.log('  (waiting 3.2s to pass the time-trap...)');
  await new Promise((res) => setTimeout(res, 3200));
  r = await j(await post('/feedback', { category: 'data', message: 'Smoke test: FF#1 date check', issue_ref: 'Fantastic Four #1', t: token }));
  check('valid feedback accepted (flat success)', r.status === 200 && r.body?.data?.received === true);

  r = await j(await post('/feedback', { category: 'data', message: 'no token bot' }));
  check('missing token still flat success (silent drop)', r.status === 200 && r.body?.data?.received === true);

  r = await j(await post('/feedback', { category: 'data', message: 'bot', website: 'http://spam', t: token }));
  check('honeypot returns same flat success', r.status === 200 && r.body?.data?.received === true);

  r = await j(await post('/feedback', { category: 'nonsense', message: 'x', t: token }));
  check('bad category still flat success (silent drop)', r.status === 200 && r.body?.data?.received === true);

  r = await j(await post('/feedback', { category: 'data', message: 'y'.repeat(2000), t: token }));
  check('overlong message still flat success (silent drop)', r.status === 200 && r.body?.data?.received === true);

  console.log('NOT-FOUND:');
  r = await j(await fetch(BASE + '/nope'));
  check('unknown route 404s', r.status === 404);

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail > 0 ? 1 : 0);
})();
