const assert = require('node:assert/strict');
const {payoffCsv, payoffPriceGrid, optionPayoff} = require('../core.js');

assert.equal(payoffCsv([[0, -1234.56789], [100.125, 0], [200, 9876.54321]]),
  'stock_price_usd,pnl_usd\r\n0,-1234.56789\r\n100.125,0\r\n200,9876.54321\r\n');

// Export every plotted point, including a fractional strike between grid steps.
const points = payoffPriceGrid(100, [100.125]).map(stockPrice => [stockPrice,
  optionPayoff({strategy: 'call', stockPrice, longStrike: 100.125,
    longPremium: 3, contracts: 2, contractMultiplier: 10})]);
const rows = payoffCsv(points).trim().split('\r\n').slice(1)
  .map(row => row.split(',').map(Number));
assert.deepEqual(rows, points);
assert.ok(rows.some(([price, pnl]) => price === 100.125 && pnl === -60));

for (const invalid of [[], null, [[-1, 0]], [[1, Infinity]], [[NaN, 0]],
  [[1, '=1+1']], [['100', 0]], [[1]], Array(1)]) {
  assert.throws(() => payoffCsv(invalid), /payoff|Payoff/);
}
console.log('CSV exports preserve plotted numeric values and reject invalid cells');
