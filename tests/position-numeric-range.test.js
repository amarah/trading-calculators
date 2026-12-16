const assert = require('node:assert/strict');
const { sizePosition } = require('../core.js');

assert.throws(() => sizePosition({
  account: Number.MAX_VALUE,
  riskPercent: 100,
  entry: 1,
  stop: 0,
  target: Number.MAX_VALUE
}), /outside the supported numeric range/);

assert.throws(() => sizePosition({
  account: Number.MAX_SAFE_INTEGER,
  riskPercent: 100,
  entry: 1,
  stop: 0.5,
  target: 2
}), /whole-share counts outside the supported numeric range/);

console.log('Position sizing numeric overflow and imprecise share counts are rejected');
