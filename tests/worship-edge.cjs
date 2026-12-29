'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const assets = path.join(__dirname, '../app/src/main/assets');
const m = require(path.join(assets, 'model.js'));
const p = require(path.join(assets, 'prayers.js'));
const adhan = require(path.join(assets, 'adhan.js'));
const asOf = '2027-01-11';
const now = +new Date(asOf + 'T12:00:00');
const copy = x => JSON.parse(JSON.stringify(x));

// Load the same browser scripts as the APK. No account, storage or network access.
const app = vm.createContext({window: {}, document: {addEventListener() {}}, adhan, db: {}, positionFix: null});
for (const name of ['words', 'model', 'prayers', 'catalog', 'reading', 'history', 'moon', 'local', 'alerts']) {
  const source = fs.readFileSync(path.join(assets, name + '.js'), 'utf8');
  vm.runInContext(source, app, {filename: name + '.js'});
}

test('200 days of confirmed misses, partial settlement, restore and undo', () => {
  let db = m.blank();
  for (let n = 1; n <= 200; n++) {
    for (let i = 0; i < 6; i++) m.recordDay(db, m.plus(asOf, -n), i, 'missed', {}, now);
  }
  assert.deepEqual(db.balance, Array(6).fill(200));
  assert.equal(m.sum(db.balance), 1200);
  assert.equal(m.rakats(db.balance), 4000);
  const oldest = m.plus(asOf, -200);
  for (let i = 0; i < 6; i++) {
    m.makeUp(db, i, asOf);
    assert.equal(db.qaza[i].forDay, oldest);
  }
  db = m.validateArchive(copy(db));
  assert.equal(m.sum(db.balance), 1194);
  assert.equal(m.rakats(db.balance), 3980);
  assert.equal(m.pace(db.qaza, {target: 200, start: asOf, end: m.plus(asOf, 4)}, asOf).daily, 36);
  for (const {id} of db.qaza.slice().reverse()) {
    m.reverseMakeUp(db, id, now);
    m.reverseMakeUp(db, id, now);
  }
  assert.deepEqual(m.validateArchive(copy(db)).balance, Array(6).fill(200));
});

test('history counts distinguish confirmed misses inside and outside credited periods', () => {
  const db = m.blank();
  const result = m.estimate({start: '2027-01-01', regular: '2027-01-05'}, asOf);
  const counts = () => m.historyCounts(db, result, asOf, true);
  m.recordDay(db, '2027-01-10', 0, 'missed', {}, now);
  assert.deepEqual(counts(), [5, 4, 4, 4, 4, 4]);
  m.makeUp(db, 0, asOf, '2027-01-10');
  assert.deepEqual(counts(), [4, 4, 4, 4, 4, 4]);
  m.recordDay(db, '2027-01-02', 0, 'offered', {}, now);
  m.recordDay(db, '2027-01-03', 1, 'missed', {}, now);
  m.recordDay(db, asOf, 5, 'missed', {}, now);
  assert.deepEqual(counts(), [3, 4, 4, 4, 4, 5]);
  m.makeUp(db, 1, asOf, '2027-01-03');
  assert.deepEqual(counts(), [3, 3, 4, 4, 4, 5]);
  const ranges = m.estimate({start: '2027-01-01', periods: [
    ['2027-01-07', '2027-01-10'], ['2027-01-05', '2027-01-08']
  ]}, asOf);
  assert.deepEqual(m.historyCounts(m.validateArchive(copy(db)), ranges, asOf, true), counts());
});

test('an imported prayer log cannot turn text or numbers into an offered prayer', () => {
  for (const value of ['false', 'true', 1, 0, [], {}]) {
    const db = m.blank();
    db.logs[asOf] = {0: value};
    assert.throws(() => m.validateArchive(db));
  }
});

test('import rejects a contradictory prayer link or a reversed challenge', () => {
  const db = m.blank();
  m.recordDay(db, asOf, 0, 'missed', {}, now);
  m.makeUp(db, 0, asOf);
  const disputed = copy(db);
  disputed.balance[0] = 1;
  Object.assign(disputed.reviews[asOf + '|0'], {state:'missed', remindAt:now});
  assert.throws(() => m.validateArchive(disputed));
  db.goal = {target:20, start:asOf, end:m.plus(asOf, -1)};
  assert.throws(() => m.validateArchive(db));
});

test('overnight prayer status stays with the due date, rakats with the date offered', () => {
  const due = '2026-12-31', date = '2027-01-01';
  const db = m.blank();
  const later = {date, kind: 'within', reason: 'travel', time: '00:10'};
  m.recordLater(db, due, 5, {}, later, now);
  m.recordLater(db, due, 0, {}, {...later, kind: 'after'}, now);
  m.recordLater(db, due, 0, {}, {...later, kind: 'after', time: '00:15'}, now);
  assert.equal(db.qaza.length, 1);
  const {records} = app.historyData(m.validateArchive(copy(db)));
  assert.deepEqual(copy(records.get(due)), [[0, 1, 1, 0, 0], [0, 0, 0, 0], 0]);
  assert.deepEqual(copy(records.get(date)), [[0, 0, 0, 0, 0], [3, 0, 0, 2], 1]);
  m.reverseMakeUp(db, db.qaza[0].id, now);
  assert.equal(m.reviewState(db, due, 0), 'missed');
  assert.deepEqual(db.balance, [1, 0, 0, 0, 0, 0]);
  m.recordDay(db, due, 0, 'later', {}, now, 5);
  assert.equal(m.rakats(db.balance), 0);
  assert.deepEqual(m.reminderPlan(db, now, {}, {}), [now + 300000]);
  m.recordDay(db, due, 0, 'offered', {}, now);
  assert.deepEqual(m.reminderPlan(db, now, {}, {}), []);
});

test('Suhoor, Iftar and all six caution alerts follow the selected city across DST', () => {
  const leads = [30, 15, 5], solar = [2, 3, 4, 5, 6, 7];
  const alerts = {suhoor: leads, iftar: leads, solar};
  for (const [mode, day] of [
    ['Dhaka', '2027-01-01'], ['Kolkata', '2027-01-01'], ['New York', '2027-03-14'],
    ['London', '2027-10-31'], ['Sydney', '2027-04-04'], ['Dhaka', '2027-01-01']
  ]) {
    const setting = {mode, asr: 'hanafi', method: 'Karachi'};
    const place = p.placeFor(setting);
    const schedule = p.prayerDay(setting, place, day, adhan);
    const at = +schedule.values[0] - 31 * 60000;
    const queue = copy(app.timeQueue(alerts, place, setting, undefined, at, 1));
    const today = queue.filter(([t]) => p.zoneDate(place.zone, t) === day);
    assert.equal(today.length, 12, mode);
    for (const [code, index] of [[0, 0], [1, 4]]) {
      const end = +schedule.values[index];
      const rows = today.filter(r => r[1] === code);
      assert.deepEqual(rows.map(r => (end - r[0]) / 60000), leads);
      assert.deepEqual(rows.map(r => r[3]), [rows[1][0], rows[2][0], end]);
    }
    const caution = p.dayWindows(schedule).avoid.flatMap(w => [w.from, w.to]);
    assert.deepEqual(today.filter(r => r[1] >= 2).map(r => r[0]), caution);
    const after = app.timeQueue(alerts, place, setting, undefined, +schedule.sunset, 1);
    assert(after.every(r => r[0] > +schedule.sunset));
  }
  assert.equal(app.timeQueue(alerts, null, null, undefined, now).length, 0);
});

test('same instant on opposite sides of the Pacific date line uses the correct local day', () => {
  const instant = new Date('2026-12-31T20:00:00Z');
  const setting = {mode: 'custom', asr: 'hanafi', method: 'Karachi'};
  for (const [lat, lon, zone, expected] of [
    [-13.8333, -171.7667, 'Pacific/Apia', '2027-01-01'],
    [1.8721, -157.4278, 'Pacific/Kiritimati', '2027-01-01'],
    [-14.28, -170.7, 'Pacific/Pago_Pago', '2026-12-31']
  ]) {
    const schedule = p.timesFor(setting, {lat, lon, zone}, instant, adhan);
    assert.equal(schedule.local, expected);
    assert(schedule.values.every(t => p.zoneDate(zone, t) === expected));
    assert(schedule.values.every((t, i, a) => i === 0 || t > a[i - 1]));
    assert.equal(schedule.next, 'Dhuhr');
  }
});

test('all 6,236 ayahs, surah repeats, Hadith repeats and a new round survive restore', () => {
  const canRead = vm.runInContext('canRead', app);
  const reading = {positions: {}, recent: [], stars: [{k: 'q1', n: 1}], finished: {}};
  for (let chapter = 1; chapter <= 114; chapter++) {
    const k = 'q' + chapter;
    for (let n = 1; canRead(k, n); n++) app.markPassage(reading, k, n);
  }
  assert.deepEqual(copy(app.quranStatus(reading)), {done: 6236, next: '', rounds: 1});
  reading.repeats = {q1: []};
  for (const n of [2, 2, 1, 3, 4, 5, 6, 7]) app.markPassage(reading, 'q1', n);
  assert.equal(reading.surahReads.q1, 1);
  assert.equal(reading.extraReads['q1|2'].count, 2);
  for (let i = 0; i < 6; i++) {
    const k = 'e' + i;
    app.markPassage(reading, k, 1);
    app.markPassage(reading, k, 1);
    assert.equal(reading.extraReads[k + '|1'].count, 1);
  }
  const db = m.validateArchive(copy({...m.blank(), reading}));
  app.checkReading(db);
  Object.assign(app, {db, modal: (_title, _message, _action, accept) => accept(), commit: change => change()});
  app.repeatReading('newRound');
  app.checkReading(copy(db));
  assert.deepEqual(copy(app.quranStatus(db.reading)), {done: 0, next: 'q1|1', rounds: 1});
  assert.deepEqual(db.reading.stars, reading.stars);
  assert.equal(db.reading.extraReads['q1|2'].count, 2);
  for (let i = 0; i < 6; i++) assert.deepEqual(db.reading.finished['e' + i], [1]);
  db.reading.finished.q1 = [1, 1];
  assert.throws(() => app.checkReading(db));
});

// With Playwright installed, use --ui to also run the rendered form on a mobile viewport.
if (process.argv.includes('--ui')) test('recalculating history in the Qaza form after making up a credited miss', async () => {
  const {chromium} = require('playwright');
  const {pathToFileURL} = require('node:url');
  const browser = await chromium.launch({executablePath: process.env.CHROME_PATH, headless: true});
  try {
    const page = await browser.newPage({viewport: {width: 360, height: 760}, isMobile: true,
      hasTouch: true, timezoneId: 'Asia/Dhaka', reducedMotion: 'reduce'});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(6000);
    await page.clock.setFixedTime(new Date(asOf + 'T06:00:00Z'));
    const entry = process.env.STANDALONE ? path.join(__dirname, '../releases/Daylight-preview.html') : path.join(assets, 'index.html');
    await page.goto(pathToFileURL(entry).href);
    const press = (name, value) => page.locator('dialog[open] [data-act="' + name + '"]' +
      (value === undefined ? '' : '[data-value="' + value + '"]')).first().click();
    const estimate = async () => {
      await page.evaluate(() => estimateForm());
      await press('entryMode', 'history');
      await page.selectOption('[name=basis]', 'date');
      await page.fill('[name=start]', '2027-01-01');
      await page.selectOption('[name=credit]', 'since');
      await page.fill('[name=regular]', '2027-01-05');
      await press('calculate');
      return page.inputValue('#qp0');
    };
    await page.evaluate(() => commit(() => recordDay(db, '2027-01-10', 0, 'missed', {}, Date.now())));
    assert.equal(await estimate(), '5');
    await press('close');
    await page.evaluate(() => commit(() => makeUp(db, 0, today(), '2027-01-10')));
    await page.reload();
    assert.equal(await estimate(), '4');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
