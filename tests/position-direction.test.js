const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const api = require('../core.js');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1]
  .replace('addLeg();addLeg();calcOptions();calcRisk();calcEarnings();', '');
const elements = Object.fromEntries(Object.entries({
  rAcct: '10000', rPct: '5', rAlloc: '50', rEntry: '100',
  rStop: '95', rTarget: '110',
}).map(([id, value]) => [id, {value}]));
elements.rResults = {innerHTML: ''};
const context = vm.createContext({TradingCalc: api, document: {
  getElementById: id => elements[id], querySelectorAll: () => [],
}});
vm.runInContext(script, context);

for (const [stop, target, direction] of [[95, 110, 'Long'], [105, 90, 'Short']]) {
  const result = api.sizePosition({account: 10000, riskPercent: 5,
    maxAllocationPercent: 50, entry: 100, stop, target});
  assert.equal(result.direction, direction);
  assert.equal(result.constraint, 'Allocation limit');
  assert.equal(result.shares, 50);
  assert.equal(result.actualRisk, 250);
  assert.equal(result.targetPnL, 500);
  elements.rStop.value = String(stop);
  elements.rTarget.value = String(target);
  vm.runInContext('calcRisk()', context);
  assert.match(elements.rResults.innerHTML, new RegExp(`Trade direction</small><strong>${direction}`));
  assert.match(elements.rResults.innerHTML, /Allocation limit/);
  assert.doesNotMatch(elements.rResults.innerHTML, /Buying power/);
}

console.log('Position results identify long and short trades without claiming broker buying power');
