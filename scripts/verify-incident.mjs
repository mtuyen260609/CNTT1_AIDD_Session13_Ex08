// Evidence driver: runs the real application in headless Chrome.
// node scripts/verify-incident.mjs replay  (repeat using the recorded Git commits)
// node scripts/verify-incident.mjs setup
// node scripts/verify-incident.mjs before <state.json>
// node scripts/verify-incident.mjs red <state.json>
// node scripts/verify-incident.mjs after <state.json>
import assert from 'node:assert/strict';
import {spawn, spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {EventEmitter, once} from 'node:events';
import {cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {createServer} from 'node:net';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const evidence = join(repo, 'evidence');
mkdirSync(evidence, {recursive: true});
const git = ['-c', 'safe.directory=' + repo.replaceAll(String.fromCharCode(92), '/')];
const delay = (ms) => new Promise((done) => setTimeout(done, ms));
const timestamp = () => new Date().toISOString();
const save = (name, data) => writeFileSync(join(evidence, name), data, 'utf8');
const json = (value) => JSON.stringify(value, null, 2);
const hash = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');

function run(name, command, args, cwd = repo, env = {}) {
  const result = spawnSync(command, args, {
    cwd, env: {...process.env, NO_COLOR: '1', FORCE_COLOR: '0', ...env},
    encoding: 'utf8', windowsHide: true, timeout: 90000,
  });
  const label = command === 'cmd.exe' ? args.at(-1) : [command, ...args].join(' ');
  save(name, [`Recorded: ${timestamp()}`, `Working directory: ${cwd}`,
    `$ ${label}`, result.stdout || '', result.stderr ? `[stderr]\n${result.stderr}` : '',
    `Exit code: ${result.status}`, result.error?.message || '', ''].join('\n'));
  console.log(`${name}: exit ${result.status}`);
  return result;
}

function gitText(...args) {
  const result = spawnSync('git', [...git, ...args], {cwd: repo, encoding: 'utf8', windowsHide: true});
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
}

async function setup() {
  const temp = mkdtempSync(join(tmpdir(), 's13-ex08-'));
  const state = {repo, temp, baseline: gitText('rev-parse', '51b24bd'),
    testCommit: gitText('rev-parse', 'aa18748'), fixCommit: gitText('rev-parse', 'e2d754c'),
    before: join(temp, 'before'), agent: join(temp, 'agent'),
    statePath: join(temp, 'state.json'),
    chrome: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'};
  assert.ok(existsSync(state.chrome), 'Set CHROME_PATH to a Chrome or Edge executable.');
  assert.equal(run('00-build.txt', 'cmd.exe', ['/d', '/c', 'npm run build']).status, 0);
  for (const key of ['before', 'agent']) {
    mkdirSync(state[key]);
    const archive = join(temp, key + '.tar');
    assert.equal(spawnSync('git', [...git, 'archive', '--format=tar', '--output=' + archive, state.baseline], {cwd: repo, windowsHide: true}).status, 0);
    assert.equal(spawnSync('tar', ['-xf', archive, '-C', state[key]], {windowsHide: true}).status, 0);
    cpSync(join(repo, 'dist'), join(state[key], 'dist'), {recursive: true});
  }
  writeFileSync(state.statePath, json(state));
  save('01-setup.json', json({...state, recordedAt: timestamp(),
    note: 'Original commits exported to isolated temporary directories; submitted application and existing database preserved. Frontend source is unchanged across the three original commits; the same built frontend is used in all browser scenarios.'}) + '\n');
  assert.equal(run('02-baseline-test.txt', 'cmd.exe', ['/d', '/c', 'npm test'], state.before).status, 0);
  console.log(json(state));
  return state;
}

async function port() {
  const probe = createServer();
  probe.listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const number = probe.address().port;
  await new Promise((done) => probe.close(done));
  return number;
}

async function waitFor(check, description, timeout = 15000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    try { if (await check()) return; } catch {}
    await delay(75);
  }
  throw new Error('Timed out waiting for ' + description);
}

async function server(cwd, database) {
  const listen = await port();
  const child = spawn(process.execPath, ['server/index.js'], {
    cwd, env: {...process.env, PORT: String(listen), DB_PATH: database},
    stdio: 'ignore', windowsHide: true,
  });
  const url = `http://127.0.0.1:${listen}`;
  const stop = async () => {
    if (child.exitCode === null) {
      const ended = once(child, 'exit'); child.kill(); await ended;
    }
  };
  try { await waitFor(async () => (await fetch(url + '/api/health')).ok, 'API health'); }
  catch (error) { await stop(); throw error; }
  return {url, stop, bookings: async () => (await fetch(url + '/api/bookings')).json()};
}

class CDP extends EventEmitter {
  constructor(socket) {
    super(); this.socket = socket; this.sequence = 0; this.pending = new Map();
    socket.addEventListener('message', ({data}) => {
      const message = JSON.parse(data);
      if (message.id) {
        const item = this.pending.get(message.id); this.pending.delete(message.id);
        if (message.error) item?.reject(new Error(JSON.stringify(message.error)));
        else item?.resolve(message.result);
      } else this.emit(message.method, message.params);
    });
  }
  async call(method, params = {}) {
    const id = ++this.sequence;
    const result = new Promise((resolve, reject) => this.pending.set(id, {resolve, reject}));
    this.socket.send(JSON.stringify({id, method, params}));
    return result;
  }
  async evaluate(expression) {
    const result = await this.call('Runtime.evaluate', {expression, returnByValue: true, awaitPromise: true});
    if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
    return result.result.value;
  }
}

async function browser(state) {
  const profile = mkdtempSync(join(state.temp, 'chrome-'));
  const chrome = spawn(state.chrome, ['--headless=new', '--disable-gpu', '--no-sandbox',
    '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0',
    '--user-data-dir=' + profile, 'about:blank'], {stdio: 'ignore', windowsHide: true});
  await waitFor(() => existsSync(join(profile, 'DevToolsActivePort')), 'headless Chrome');
  const debugPort = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0].trim();
  const target = await (await fetch(`http://127.0.0.1:${debugPort}/json/new?about:blank`, {method: 'PUT'})).json();
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {socket.addEventListener('open', resolve, {once: true}); socket.addEventListener('error', reject, {once: true});});
  const cdp = new CDP(socket);
  await cdp.call('Page.enable'); await cdp.call('Runtime.enable'); await cdp.call('Network.enable');
  await cdp.call('Emulation.setDeviceMetricsOverride', {width: 1280, height: 1000, deviceScaleFactor: 1, mobile: false});
  const requests = []; const byId = new Map(); const exceptions = [];
  cdp.on('Runtime.exceptionThrown', (value) => exceptions.push(value));
  cdp.on('Network.requestWillBeSent', ({requestId, request}) => {
    if (request.method === 'POST' && request.url.endsWith('/api/bookings')) {
      const row = {method: request.method, url: request.url, request: JSON.parse(request.postData)};
      byId.set(requestId, row); requests.push(row);
    }
  });
  cdp.on('Network.responseReceived', ({requestId, response}) => {
    if (byId.has(requestId)) byId.get(requestId).status = response.status;
  });
  cdp.on('Network.loadingFinished', ({requestId}) => {
    const row = byId.get(requestId);
    if (row) cdp.call('Network.getResponseBody', {requestId}).then(({body}) => {row.response = JSON.parse(body);}).catch((error) => {row.captureError = error.message;});
  });
  return {
    cdp, requests, exceptions,
    async navigate(url) {
      requests.length = 0; exceptions.length = 0; byId.clear();
      await cdp.call('Page.navigate', {url});
      await waitFor(() => cdp.evaluate("document.querySelectorAll('.booking-form select option').length === 3"), 'booking form');
    },
    async input(selector, value) {
      await cdp.evaluate(`(() => { const element = document.querySelector(${JSON.stringify(selector)}); if (!element) throw new Error('Missing input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(element, ${JSON.stringify(value)}); element.dispatchEvent(new Event('input', {bubbles: true})); element.dispatchEvent(new Event('change', {bubbles: true})); })()`);
      await delay(80);
    },
    async click(selector) {
      await cdp.evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
      await delay(100);
    },
    async submit() {
      const count = requests.length;
      await this.click('.booking-form button[type="submit"]');
      await waitFor(() => requests.length === count + 1 && requests.at(-1).response, 'booking response');
      await delay(150); return requests.at(-1);
    },
    async screenshot(name) {
      const {data} = await cdp.call('Page.captureScreenshot', {format: 'png', captureBeyondViewport: true});
      writeFileSync(join(evidence, name), Buffer.from(data, 'base64'));
    },
    async stop() {
      socket.close();
      if (chrome.exitCode === null) {const ended = once(chrome, 'exit'); chrome.kill(); await ended;}
    },
  };
}

async function fill(page, kind) {
  const recurring = kind === 'recurring';
  await page.input('input[placeholder="Nhập nội dung cuộc họp"]', recurring ? 'Hà - Họp lặp thứ Hai' : 'Minh - Lịch lẻ 29/03');
  await page.input('input[type="date"]', recurring ? '2027-03-22' : '2027-03-29');
  const checked = await page.cdp.evaluate('document.querySelector(\'input[type="checkbox"]\').checked');
  if (checked !== recurring) await page.click('input[type="checkbox"]');
  if (recurring) await page.input('input[type="number"]', '3');
}

function audit(name, cwd, database, expected) {
  const result = run(name, process.execPath, ['scripts/find-overlaps.js'], cwd, {DB_PATH: database});
  assert.equal(result.status, 0);
  assert.ok(result.stdout.includes(expected + ' overlapping pair(s)'), result.stdout);
}

async function scenario(page, state, {name, cwd, reverse = false, fixed = false}) {
  const database = join(state.temp, name + '.db');
  const app = await server(cwd, database);
  try {
    await page.navigate(app.url);
    await fill(page, reverse ? 'recurring' : 'single');
    const first = await page.submit(); assert.equal(first.status, 201);
    await fill(page, reverse ? 'single' : 'recurring');
    const second = await page.submit();
    const dialog = await page.cdp.evaluate('document.querySelector(\'[role="dialog"]\')?.innerText || null');
    await page.screenshot(name + '.png');
    const beforeConfirmation = await app.bookings();
    if (fixed && !reverse) {
      assert.equal(second.status, 409); assert.equal(second.response.partialConflict, true);
      assert.deepEqual(second.response.conflictDates, ['2027-03-29']);
      assert.deepEqual(second.response.availableDates, ['2027-03-22', '2027-04-05']);
      assert.ok(dialog.includes('29/03/2027')); assert.ok(dialog.includes('2 tuần trống'));
      assert.equal(beforeConfirmation.filter((b) => b.title === 'Hà - Họp lặp thứ Hai').length, 0);
      const count = page.requests.length;
      await page.click('.modal-actions .btn-secondary');
      assert.equal(await page.cdp.evaluate('document.querySelector(\'[role="dialog"]\') === null'), true);
      assert.equal(page.requests.length, count); assert.deepEqual(await app.bookings(), beforeConfirmation);
      await page.screenshot(name + '-cancel.png');
      await page.submit();
      const pending = page.requests.length;
      await page.click('.modal-actions .btn-primary');
      await waitFor(() => page.requests.length === pending + 1 && page.requests.at(-1).response, 'confirmed available weeks');
      assert.equal(page.requests.at(-1).request.skipConflicts, true); assert.equal(page.requests.at(-1).status, 201);
      assert.deepEqual(page.requests.at(-1).response.dates, ['2027-03-22', '2027-04-05']);
      await delay(150); await page.screenshot(name + '-confirmed.png');
    } else { assert.equal(second.status, reverse ? 409 : 201); assert.equal(dialog, null); }
    const finalBookings = await app.bookings();
    assert.equal(page.exceptions.length, 0, json(page.exceptions));
    save(name + '.json', json({recordedAt: timestamp(), application: cwd, database,
      steps: reverse ? ['recurring first: 22/03/2027, 3 weeks, 09:00-10:00', 'single second: 29/03/2027, 09:00-10:00'] : ['single first: 29/03/2027, 09:00-10:00', 'recurring second: 22/03/2027, 3 weeks, 09:00-10:00'],
      room: 'Phòng Sen (id=1)',
      identityNote: 'The original web form has no owner input and submits owner=Nam. Titles label the Minh/Ha scenarios. The independent API regression test uses the exact owners Minh and Hà.',
      requests: page.requests, dialogAfterSecondStep: dialog, beforeConfirmation, finalBookings,
      checks: {noBrowserExceptions: true, ...(fixed && !reverse ? {noInsertBeforeConfirmation: true, cancelSendsNoPost: true, cancelPreservesBookings: true, confirmSkipsOnlyConflictingWeek: true} : {})}}) + '\n');
    audit(name + '-overlaps.txt', cwd, database, !fixed && !reverse ? 1 : 0);
    return database;
  } finally { await app.stop(); }
}

async function before(state) {
  const page = await browser(state);
  try {
    state.legacyDatabase = await scenario(page, state, {name: '03-before-single-first', cwd: state.before});
    await scenario(page, state, {name: '04-before-recurring-first', cwd: state.before, reverse: true});
    writeFileSync(state.statePath, json(state));
  } finally { await page.stop(); }
}

async function red(state) {
  const result = run('05-red-test.txt', 'cmd.exe', ['/d', '/c', 'npm test'], state.agent);
  assert.equal(result.status, 1);
  assert.ok(result.stdout.includes('rejects weekly recurring booking with partialConflict'));
  assert.ok(result.stdout.includes('201 !== 409'));
}

async function after(state) {
  assert.equal(run('06-agent-green-test.txt', 'cmd.exe', ['/d', '/c', 'npm test'], state.agent).status, 0);
  const normalize = (data) => data.toString('utf8').replaceAll('\r\n', '\n');
  const tracked = gitText('ls-tree', '-r', '--name-only', state.fixCommit).split('\n');
  for (const name of tracked) assert.equal(normalize(readFileSync(join(state.agent, name))), normalize(readFileSync(join(repo, name))), name + ' differs from submitted original fix');
  save('07-integrity.txt', 'PASS: agent test and fix reproduce the submitted e2d754c source after CRLF/LF normalization.\nPASS: every file tracked by the original fix commit matches the delegated workspace.\n');
  const oldHash = hash(state.legacyDatabase);
  const original = await server(state.before, state.legacyDatabase);
  const oldRows = await original.bookings(); await original.stop();
  const corrected = await server(repo, state.legacyDatabase);
  const newRows = await corrected.bookings(); await corrected.stop();
  assert.deepEqual(newRows, oldRows); assert.equal(hash(state.legacyDatabase), oldHash);
  audit('08-legacy-overlaps-after-fix.txt', repo, state.legacyDatabase, 1);
  save('08-legacy-preservation.json', json({recordedAt: timestamp(), database: state.legacyDatabase,
    beforeHash: oldHash, afterHash: hash(state.legacyDatabase), rowsUnchanged: true, bookings: newRows,
    conclusion: 'Deploying the corrected server preserves all bookings, including the pre-existing overlapping pair; a manual agreed resolution is still required.'}) + '\n');
  const page = await browser(state);
  try {
    await scenario(page, state, {name: '09-after-single-first', cwd: repo, fixed: true});
    await scenario(page, state, {name: '10-after-recurring-first', cwd: repo, reverse: true, fixed: true});
  } finally { await page.stop(); }
  assert.equal(run('11-final-test.txt', 'cmd.exe', ['/d', '/c', 'npm test']).status, 0);
  assert.equal(run('12-test-commit.txt', 'git', [...git, 'show', '--format=fuller', state.testCommit]).status, 0);
  assert.equal(run('13-fix-commit.txt', 'git', [...git, 'show', '--format=fuller', state.fixCommit]).status, 0);
}

const action = process.argv[2];
if (action === 'setup') await setup();
else if (action === 'replay') {
  const state = await setup();
  await before(state);
  for (const [commit, file, phase] of [
    [state.testCommit, 'tests/booking.api.test.js', red],
    [state.fixCommit, 'server/index.js', after],
  ]) {
    const result = spawnSync('git', [...git, 'show', commit + ':' + file], {cwd: repo, windowsHide: true});
    assert.equal(result.status, 0);
    writeFileSync(join(state.agent, file), result.stdout);
    await phase(state);
  }
}
else { const state = JSON.parse(readFileSync(process.argv[3], 'utf8')); await ({before, red, after}[action])(state); }
