// Optional browser regression suite. Playwright runs outside the app dependency tree.
const assert = require('node:assert/strict');
const { createReadStream, existsSync } = require('node:fs');
const { createServer } = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');
const stages = require('./stages.cjs');

// Serve an Expo static web export with the isolation headers required by SQLite WASM.
function serve(root) {
  assert.ok(existsSync(path.join(root, 'index.html')), 'Pass the directory of a web export.');
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css' };
  return createServer((req, res) => {
    const route = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    let file = path.resolve(root, route === '/' ? 'index.html' : '.' + route);
    if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
    if (!path.extname(file)) file += '.html';
    if (!existsSync(file)) return res.writeHead(404).end();
    res.writeHead(200, {
      'Cross-Origin-Embedder-Policy': 'credentialless',
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Content-Type': types[path.extname(file)] || 'application/octet-stream',
    });
    createReadStream(file).pipe(res);
  });
}

async function visits(page) {
  const btn = (name) => page.getByRole('button', { name, exact: true });
  const tap = (name) => btn(name).tap();
  const tab = (name) => page.getByRole('tab', { name, exact: true }).tap();
  const heading = (name) => page.getByRole('heading', { name, exact: true }).waitFor();
  const notes = page.getByRole('textbox', { name: 'Sermon notes (optional)' });
  const exact = '  Synthetic visit A   \n preserve spacing  ';
  const firstView = async (locator) => {
    await locator.waitFor();
    const rect = await locator.boundingBox();
    assert.ok(rect.y >= 0 && rect.y + rect.height <= (await page.getByRole('tablist').boundingBox()).y);
    return rect.y;
  };

  await page.clock.setFixedTime(new Date('2026-10-11T15:00:00Z'));
  await tab('Church');
  await tap('Church Journal');
  await page.getByText('No Church sessions saved yet.').waitFor();
  await tap('Back to Church');
  const open = await firstView(btn('Open Sermon'));
  await btn('Open Sermon').evaluate((node) => { node.click(); node.click(); });
  await heading('Sermon');
  await page.getByText(/Record in the iOS or Android app/).waitFor();
  assert.equal(await btn('Start Recording').count(), 0);
  const id = new URL(page.url()).searchParams.get('sessionId');
  assert.ok(id);
  await notes.fill(exact);
  await tab('Journal');
  await page.getByText(/Find sermon notes and audio in Church/).waitFor();
  await tab('Church');
  assert.equal(await notes.inputValue(), exact);
  await tap('Leave for later');
  await heading('Church Mode');

  await page.clock.setFixedTime(new Date('2026-12-13T16:00:00Z'));
  await page.reload();
  await btn(/Resume Church Mode.*October.*Sermon/).waitFor();
  await tap('Open Sermon in a new session');
  await heading('Sermon');
  assert.notEqual(new URL(page.url()).searchParams.get('sessionId'), id);
  assert.equal(await notes.inputValue(), '');
  await tap('Choose a stage');
  await tap('Fellowship');
  const exit = await firstView(page.getByText(/It was good talking/));
  await tap('Choose a stage');
  await tap('Decompress');
  await heading('Decompress');
  const close = await firstView(btn('Save and close'));
  await tap('Save and close');
  await btn(/Open saved record.*December/).waitFor();
  await tap('Back to Church');
  await tap(/Resume Church Mode.*October.*Sermon/);
  assert.equal(await notes.inputValue(), exact);
  await tap('Save and close');
  await btn(/Open saved record.*October/).waitFor();
  assert.equal(await btn(/Open .*2026/).count(), 2);
  await tap(/Open saved record/);
  await heading('Sermon Notes');
  assert.equal(new URL(page.url()).searchParams.get('sessionId'), id);
  assert.equal(await page.getByText(/Synthetic visit A/).textContent(), exact);
  await tap('Edit Church session');
  assert.equal(await notes.inputValue(), exact);
  await tap('Save Changes');
  await heading('Sermon Notes');
  await tap('Back to Church Journal');
  await tap('Back to Church');
  await tap('Begin Church Mode');
  for (const stage of ['Arrive', 'Worship', 'Sermon', 'Fellowship', 'Decompress']) {
    await tap('Continue to ' + stage);
    await heading(stage);
  }
  await tap('Save and close');
  await btn(/Open saved record/).waitFor();
  assert.equal(await btn(/Open .*2026/).count(), 3);
  assert.equal(await page.getByText(/Synthetic visit A/).count(), 0);
  await tab('History');
  await page.getByText('No saved practices yet.').waitFor();
  await tab('Settings');
  await heading('Delete one recording');
  console.log('Initial y positions', { open, exit, close });
}

async function run(directory, scenarios) {
  const server = serve(path.resolve(directory));
  const browser = await chromium.launch({ executablePath: process.env.EDGE || undefined });
  try {
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    for (const [width, height] of [[375, 667], [430, 932]]) {
      for (const scenario of scenarios) {
        const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true, locale: 'en-US' });
        const errors = [];
        page.on('pageerror', (error) => errors.push(error.message));
        page.on('console', (event) => { if (['error', 'warning'].includes(event.type())) errors.push(event.text()); });
        page.setDefaultTimeout(8000);
        await page.goto('http://127.0.0.1:' + server.address().port + '/');
        await scenario(page, width);
        assert.deepEqual(errors, []);
        await page.close();
        console.log(width, height, scenario.name, 'passed');
      }
    }
  } finally {
    await browser.close();
    server.close();
  }
}

module.exports = run;
if (require.main === module) {
  run(process.argv[2] || 'dist', [visits, stages]).catch((error) => { console.error(error); process.exitCode = 1; });
}
