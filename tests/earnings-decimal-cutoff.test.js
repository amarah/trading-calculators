const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const api = require('../core.js');

const inputs = {spot: 100, callPrice: 0.1, putPrice: 0.2};
assert.equal(api.earningsSummary({...inputs, historicalMoves: [0.3]}).exceedance, 1,
  'A historical move equal to the decimal implied move must be included');
assert.equal(api.earningsSummary({...inputs,
  historicalMoves: [0.29999999999999993, 0.3, 0.30000000000000004]}).exceedance, 2 / 3,
  'A tolerance must not count a genuinely smaller historical move');

for (const parameters of [
  {spot: 250, callPrice: 1.1, putPrice: 2.2, historicalMoves: [1.32]},
  {spot: 1e-12, callPrice: 1e-15, putPrice: 2e-15, historicalMoves: [0.3]},
  {spot: 100, callPrice: 0, putPrice: 0, historicalMoves: [0]},
  {spot: '100', callPrice: '0.1', putPrice: '0.2', historicalMoves: ['0.3']},
]) {
  assert.equal(api.earningsSummary(parameters).exceedance, 1);
}
assert.equal(api.earningsSummary({...inputs, historicalMoves: []}).exceedance, null);

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1]
  .replace('addLeg();addLeg();calcOptions();calcRisk();calcEarnings();', '');
const elements = Object.fromEntries(Object.entries({eSpot: '100', eCall: '0.1',
  ePut: '0.2', eH1: '0.3', eH2: '', eH3: '', eH4: '', eH5: ''})
  .map(([id, value]) => [id, {value}]));
elements.eResults = {innerHTML: ''};
const context = vm.createContext({TradingCalc: api, document: {
  getElementById: id => elements[id], querySelectorAll: () => [],
}});
vm.runInContext(script, context);
vm.runInContext('calcEarnings()', context);
assert.match(elements.eResults.innerHTML,
  /Historical moves ≥ implied<\/small><strong>100\.00%<\/strong>/);
console.log('Earnings comparison includes exact decimal ties without widening the cutoff');
