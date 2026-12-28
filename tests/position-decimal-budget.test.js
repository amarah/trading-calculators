const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const api = require('../core.js');

const base = {account: 1000000, riskPercent: 0.01, maxAllocationPercent: 100,
  entry: 100.2, stop: 100.1, target: 101};
for (const inputs of [base, {...base, entry: 100.1, stop: 100.2, target: 99}]) {
  const result = api.sizePosition(inputs);
  assert.equal(result.riskShares, 1000, 'A $100 budget at $0.10 risk permits 1,000 shares');
  assert.equal(result.shares, 1000);
  assert.equal(result.constraint, 'Risk limit');
}

const cents = {account: 0.3, riskPercent: 100, entry: 0.1, stop: 0, target: 0.2};
const exact = api.sizePosition(cents);
assert.equal(exact.riskShares, 3);
assert.equal(exact.allocationShares, 3);
assert.equal(exact.shares, 3);
assert.equal(exact.constraint, 'Both limits');
assert.equal(api.sizePosition({...cents, account: 1, maxAllocationPercent: 30}).shares, 3);
assert.equal(api.sizePosition({...cents, account: 1, riskPercent: 30}).shares, 3);

// A real shortfall, even a small one, must not round up to the next share.
assert.equal(api.sizePosition({...cents, account: 0.2999999999999999}).shares, 2);
assert.equal(api.sizePosition({...base, account: 999999.99}).shares, 999);
assert.equal(api.sizePosition({...cents, account: 0.09}).shares, 0);

// Canonical number strings may contain scientific notation or sub-cent prices.
assert.equal(api.sizePosition({account: '1e-6', riskPercent: '100',
  entry: '1e-8', stop: '0', target: '2e-8'}).shares, 100);
assert.equal(api.sizePosition({account: 1, riskPercent: 10,
  entry: 0.004, stop: 0.003, target: 0.005}).shares, 100);

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1]
  .replace('addLeg();addLeg();calcOptions();calcRisk();calcEarnings();', '');
const elements = Object.fromEntries(Object.entries({rAcct: '1000000', rPct: '0.01',
  rAlloc: '100', rEntry: '100.2', rStop: '100.1', rTarget: '101'})
  .map(([id, value]) => [id, {value}]));
elements.rResults = {innerHTML: ''};
const context = vm.createContext({TradingCalc: api, document: {
  getElementById: id => elements[id], querySelectorAll: () => [],
}});
vm.runInContext(script, context);
vm.runInContext('calcRisk()', context);
assert.ok(elements.rResults.innerHTML.includes(
  `Shares</small><strong>${(1000).toLocaleString()}</strong>`));

console.log('Whole-share limits honor decimal budgets without rounding up shortfalls');
