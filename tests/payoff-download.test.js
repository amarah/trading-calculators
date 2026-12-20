const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const api = require('../core.js');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1]
  .replace('addLeg();addLeg();calcOptions();calcRisk();calcEarnings();', '');
const values = {oType: 'call', oSpot: '100', oK1: '100.125', oP1: '3',
  oQty: '2', oMult: '10', lSpot: '100', lQty: '3', lMult: '100'};
const elements = Object.fromEntries(Object.entries(values).map(([id, value]) => [id, {value}]));
for (const id of ['oResults', 'lResults', 'oChart', 'lChart']) {
  elements[id] = {innerHTML: '', setAttribute() {}, removeAttribute() {}};
}
const handlers = {};
for (const id of ['oExport', 'lExport']) {
  const button = html.match(new RegExp(`<button id="${id}"[^>]*>`))[0];
  assert.match(button, / disabled/);
  handlers[id] = button.match(/onclick="([^"]+)"/)[1];
  elements[id] = {disabled: true};
}
const rows = [];
function newRow() {
  const fields = {'.ls': 'Long', '.lt': 'Put', '.lk': '95', '.lp': '2'};
  return {
    querySelector: selector => ({value: fields[selector]}),
    remove() { rows.splice(rows.indexOf(this), 1); },
  };
}
rows.push(newRow());
elements.legRows = {appendChild(row) { rows.push(row); }};
const listeners = {};
const blobs = new Map();
const downloads = [];
const timers = [];
const revoked = [];
const attached = new Set();
let urlCount = 0;
const context = vm.createContext({
  TradingCalc: api, Blob,
  URL: {
    createObjectURL(blob) {
      const url = `blob:test-${++urlCount}`;
      blobs.set(url, blob);
      return url;
    },
    revokeObjectURL(url) { revoked.push(url); },
  },
  setTimeout(callback) { timers.push(callback); },
  document: {
    getElementById: id => elements[id],
    querySelectorAll: selector => selector === '.legs' ? rows : [],
    addEventListener(type, listener) { listeners[type] = listener; },
    body: {appendChild(link) { attached.add(link); }},
    createElement(tag) {
      if (tag === 'div') return newRow();
      assert.equal(tag, 'a');
      return {
        click() {
          assert.ok(attached.has(this));
          downloads.push({url: this.href, filename: this.download});
        },
        remove() { attached.delete(this); },
      };
    },
  },
});
const run = code => vm.runInContext(code, context, {timeout: 1000});
run(script);

function edit(panel, type = 'input') {
  listeners[type]({target: {
    matches: selector => selector === 'input,select',
    closest: () => ({id: panel}),
  }});
}

async function main() {
  run(handlers.oExport);
  assert.equal(downloads.length, 0, 'no download before calculation');
  run('calcOptions();calcLegs()');
  assert.equal(elements.oExport.disabled, false);
  assert.equal(elements.lExport.disabled, false);
  run(handlers.oExport);
  run(handlers.lExport);
  assert.deepEqual(downloads.map(item => item.filename),
    ['options-payoff.csv', 'multi-leg-payoff.csv']);
  const optionBlob = blobs.get(downloads[0].url);
  assert.equal(optionBlob.type, 'text/csv;charset=utf-8');
  const optionCsv = await optionBlob.text();
  const expected = api.payoffPriceGrid(100, [100.125]).map(stockPrice => [stockPrice,
    api.optionPayoff({strategy: 'call', stockPrice, longStrike: 100.125,
      longPremium: 3, contracts: 2, contractMultiplier: 10})]);
  assert.equal(optionCsv, api.payoffCsv(expected));
  assert.match(optionCsv, /\r\n100\.125,-60\r\n/);
  const legCsv = await blobs.get(downloads[1].url).text();
  assert.match(legCsv, /\r\n50,12900\r\n/);
  assert.match(legCsv, /\r\n95,-600\r\n/);
  assert.equal(attached.size, 0);
  assert.deepEqual(revoked, [], 'URL must remain available when the link is clicked');
  timers.splice(0).forEach(callback => callback());
  assert.deepEqual(revoked, downloads.map(item => item.url));

  edit('options');
  assert.equal(elements.oExport.disabled, true);
  assert.equal(elements.lExport.disabled, false, 'other calculator stays available');
  run(handlers.oExport);
  assert.equal(downloads.length, 2, 'cleared result cannot be downloaded programmatically');

  elements.oP1.value = '4';
  run('calcOptions()');
  run(handlers.oExport);
  assert.match(await blobs.get(downloads[2].url).text(), /\r\n100\.125,-80\r\n/);
  elements.oSpot.value = '';
  run('calcOptions()');
  assert.equal(elements.oExport.disabled, true, 'invalid recalculation clears export');
  run(handlers.oExport);
  assert.equal(downloads.length, 3);

  edit('legs', 'change');
  assert.equal(elements.lExport.disabled, true);
  run('calcLegs();addLeg()');
  assert.equal(elements.lExport.disabled, true, 'adding a leg clears export');
  run('calcLegs()');
  context.removeButton = {parentElement: rows[0]};
  run('removeLeg(removeButton)');
  assert.equal(elements.lExport.disabled, true, 'removing a leg clears export');
  run(handlers.lExport);
  assert.equal(downloads.length, 3);
  run('calcLegs()');
  elements.lSpot.value = '';
  run('calcLegs()');
  assert.equal(elements.lExport.disabled, true, 'invalid builder recalculation clears export');
  timers.splice(0).forEach(callback => callback());
  assert.equal(revoked.length, downloads.length);
  console.log('Downloads match calculated payoffs and cannot export stale or invalid results');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
