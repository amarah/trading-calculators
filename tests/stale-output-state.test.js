const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1]
  .replace('addLeg();addLeg();calcOptions();calcRisk();calcEarnings();', '');
const elements = {
  rResults: {innerHTML: 'Old sizing result'},
  oResults: {innerHTML: 'Old option result'},
  oChart: {innerHTML: '<svg></svg>', removeAttribute() {}},
  lResults: {innerHTML: 'Old strategy result'},
  lChart: {innerHTML: '<svg></svg>', removeAttribute() {}},
  legRows: {appendChild() {}},
};
const listeners = {};
const document = {
  getElementById: id => elements[id],
  querySelectorAll: () => [],
  createElement: () => ({className: '', innerHTML: ''}),
  addEventListener: (type, listener) => { listeners[type] = listener; },
};
const context = vm.createContext({document});
vm.runInContext(script, context);

listeners.input({
  target: {
    matches: selector => selector === 'input,select',
    closest: selector => selector === 'section' ? {id: 'risk'} : null,
  },
});
assert.equal(elements.rResults.innerHTML, '');

listeners.change({
  target: {
    matches: selector => selector === 'input,select',
    closest: selector => selector === 'section' ? {id: 'options'} : null,
  },
});
assert.equal(elements.oResults.innerHTML, '');
assert.equal(elements.oChart.innerHTML, '');

vm.runInContext('addLeg()', context);
assert.equal(elements.lResults.innerHTML, '');
assert.equal(elements.lChart.innerHTML, '');

elements.lResults.innerHTML = 'Recalculated strategy';
elements.lChart.innerHTML = '<svg></svg>';
let removed = false;
context.button = {parentElement: {remove() { removed = true; }}};
vm.runInContext('removeLeg(button)', context);
assert.equal(removed, true);
assert.equal(elements.lResults.innerHTML, '');
assert.equal(elements.lChart.innerHTML, '');

console.log('Editing calculator inputs clears stale results');
