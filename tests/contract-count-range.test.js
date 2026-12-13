const assert = require('node:assert/strict');
const { optionPayoff, multiLegPayoff } = require('../core.js');

const option = {
  strategy: 'call', stockPrice: 110, longStrike: 100, longPremium: 3,
};
const legs = [{side: 'long', type: 'call', strike: 100, premium: 3}];
const unsafeInteger = Number.MAX_SAFE_INTEGER + 1;

for (const field of ['contracts', 'contractMultiplier']) {
  assert.throws(
    () => optionPayoff({...option, [field]: unsafeInteger}),
    /positive whole numbers within the supported range/,
  );
  assert.throws(
    () => multiLegPayoff({stockPrice: 110, legs, [field]: unsafeInteger}),
    /positive whole numbers within the supported range/,
  );
}

assert.equal(optionPayoff({...option, contracts: 2, contractMultiplier: 150}), 2100);
assert.equal(multiLegPayoff({stockPrice: 110, legs, contracts: 2,
  contractMultiplier: 150}), 2100);

console.log('Payoff functions reject imprecise contract counts');
