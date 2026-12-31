const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1]
  .replace('addLeg();addLeg();calcOptions();calcRisk();calcEarnings();', '');
const rows = [];
let focused = null;
const elements = {
  legRows: {appendChild(row) { rows.push(row); }},
  lResults: {innerHTML: 'Old result'},
  lChart: {innerHTML: '<svg></svg>', removeAttribute() {}},
};
const context = vm.createContext({document: {
  getElementById: id => elements[id],
  querySelectorAll: () => [],
  createElement() {
    const row = {querySelector(selector) {
      assert.equal(selector, '.ls');
      return {focus() {
        assert.ok(rows.includes(row), 'append the row before focusing it');
        assert.equal(elements.lResults.innerHTML, '');
        focused = row;
      }};
    }};
    return row;
  },
}});
vm.runInContext(script, context);

// Initial page setup must not steal focus from the active calculator.
vm.runInContext('addLeg(); addLeg();', context);
assert.equal(focused, null);
assert.equal(rows.length, 2);

// Exercise the actual Add leg button handler, not just the helper.
const handler = html.match(/<button\b[^>]*id="addLegButton"[^>]*onclick="([^"]+)"/)[1];
vm.runInContext(handler, context);
assert.equal(rows.length, 3);
assert.equal(focused, rows[2]);
assert.match(rows[2].innerHTML, /aria-label="Leg 3: Position"/);
assert.equal(elements.lChart.innerHTML, '');
const ids = new Set();
for (const row of rows) {
  const labels = [...row.innerHTML.matchAll(/<label for="([^"]+)">([^<]+)<\/label>/g)];
  assert.deepEqual(labels.map(match => match[2]), ['Position', 'Option type', 'Strike', 'Premium']);
  for (const [, id, label] of labels) {
    assert.ok(!ids.has(id), 'each leg needs distinct label targets');
    ids.add(id);
    assert.match(row.innerHTML, new RegExp('<(?:select|input)[^>]*id="' + id + '"'));
    assert.match(row.innerHTML, new RegExp('aria-label="Leg [0-9]+: ' + label + '"'));
  }
}
console.log('Adding a leg focuses its first control without affecting initial page focus');
