const assert = require('node:assert/strict');
const { optionRiskProfile } = require('../core.js');

assert.deepEqual(optionRiskProfile({
  strategy: 'call', longStrike: 100, longPremium: 3
}), {maximumPnl: Infinity, maximumLoss: 300, netPremium: 300});

assert.deepEqual(optionRiskProfile({
  strategy: 'put', longStrike: 100, longPremium: 3
}), {maximumPnl: 9700, maximumLoss: 300, netPremium: 300});

assert.deepEqual(optionRiskProfile({
  strategy: 'bull', longStrike: 100, longPremium: 6,
  shortStrike: 110, shortPremium: 2
}), {maximumPnl: 600, maximumLoss: 400, netPremium: 400});

assert.deepEqual(optionRiskProfile({
  strategy: 'bear', longStrike: 100, longPremium: 6,
  shortStrike: 90, shortPremium: 2
}), {maximumPnl: 600, maximumLoss: 400, netPremium: 400});

assert.deepEqual(optionRiskProfile({
  strategy: 'straddle', longStrike: 100, longPremium: 4, shortPremium: 3
}), {maximumPnl: Infinity, maximumLoss: 700, netPremium: 700});

assert.deepEqual(optionRiskProfile({
  strategy: 'strangle', longStrike: 90, longPremium: 2,
  shortStrike: 110, shortPremium: 3
}), {maximumPnl: Infinity, maximumLoss: 500, netPremium: 500});

assert.deepEqual(optionRiskProfile({
  strategy: 'bull', longStrike: 100, longPremium: 2,
  shortStrike: 110, shortPremium: 3
}), {maximumPnl: 1100, maximumLoss: 0, netPremium: -100});

console.log('Option strategy limits and net premiums are exact');
