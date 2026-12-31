const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const api = require('../core.js');

const input = {spot: 100, callPrice: 3, putPrice: 2};
for (const [historicalMoves, count] of [
  [[], 0], [['', ' '], 0], [[0], 1], [['0', '', 5, 10, ' '], 3],
]) {
  const result = api.earningsSummary({...input, historicalMoves});
  assert.equal(result.sampleSize, count);
  if (!count) assert.equal(result.exceedance, null);
}
assert.throws(() => api.earningsSummary({...input, historicalMoves: [0, 'bad']}),
  /Historical move must be a number/);

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1]
  .replace('addLeg();addLeg();calcOptions();calcRisk();calcEarnings();', '');
const elements = Object.fromEntries(Object.entries({eSpot: '100', eCall: '3', ePut: '2',
  eH1: '0', eH2: '5', eH3: '', eH4: '', eH5: ''}).map(([id, value]) => [id, {value}]));
elements.eResults = {innerHTML: ''};
const context = vm.createContext({TradingCalc: api, document: {
  getElementById: id => elements[id], querySelectorAll: () => [],
}});
vm.runInContext(script, context);
vm.runInContext('calcEarnings()', context);
assert.match(elements.eResults.innerHTML, /Historical observations<\/small><strong>2<\/strong>/);
assert.match(elements.eResults.innerHTML, /Historical moves ≥ implied<\/small><strong>50\.00%/);
elements.eH1.value = elements.eH2.value = '';
vm.runInContext('calcEarnings()', context);
assert.match(elements.eResults.innerHTML, /Historical observations<\/small><strong>0<\/strong>/);
assert.match(elements.eResults.innerHTML, /Avg historical move<\/small><strong>No sample/);
console.log('Earnings sample size excludes blanks, includes zero, and updates on the page');
