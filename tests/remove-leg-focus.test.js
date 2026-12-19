const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1]
  .replace('addLeg();addLeg();calcOptions();calcRisk();calcEarnings();', '');

for (const scenario of ['next', 'previous', 'only']) {
  let focused;
  let removed = false;
  const control = name => ({focus() {
    assert.equal(removed, true, 'focus should move after removal');
    focused = name;
  }});
  const row = name => ({querySelector: () => control(name)});
  const elements = {
    addLegButton: control('add'),
    lResults: {innerHTML: 'Old calculation'},
    lChart: {innerHTML: '<svg></svg>', removeAttribute() {}},
  };
  const context = vm.createContext({document: {
    getElementById: id => elements[id],
    querySelectorAll: () => [],
  }});
  vm.runInContext(script, context);
  context.button = {parentElement: {
    nextElementSibling: scenario === 'next' ? row('next') : null,
    previousElementSibling: scenario !== 'only' ? row('previous') : null,
    remove() { removed = true; },
  }};

  vm.runInContext('removeLeg(button)', context);

  assert.equal(removed, true);
  assert.equal(focused, scenario === 'only' ? 'add' : scenario);
  assert.equal(elements.lResults.innerHTML, '');
  assert.equal(elements.lChart.innerHTML, '');
}

assert.match(html, /<button\b[^>]*id="addLegButton"[^>]*onclick="addLeg\(true\)"/);
console.log('Removing a leg keeps keyboard focus in the builder');
