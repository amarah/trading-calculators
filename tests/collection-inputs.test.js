const assert = require('node:assert/strict');
const { earningsSummary, payoffPriceGrid, findBreakevens } = require('../core.js');

assert.throws(() => earningsSummary({
  spot: 100,
  callPrice: 3,
  putPrice: 2,
  historicalMoves: '5,6,7'
}), /Historical moves must be supplied as a list/);

assert.throws(() => payoffPriceGrid(100, '90,110'), /Strikes must be supplied as a list/);
assert.throws(() => findBreakevens('90,-10;110,10'), /Payoff points must be supplied as a list/);

const sparseStrikes = Array(1);
assert.throws(() => payoffPriceGrid(100, sparseStrikes), /Strike is required/);

const sparsePoints = Array(2);
assert.throws(() => findBreakevens(sparsePoints), /finite price and P&L/);
assert.throws(() => findBreakevens([undefined]), /finite price and P&L/);
assert.throws(() => findBreakevens([[100, Number.NaN]]), /finite price and P&L/);

// Only blank strings are optional. An empty array used to stringify to '' and
// silently disappear, changing the denominator of the historical comparison.
for (const value of [[], [''], {toString: () => ''}, null, undefined, false]) {
  assert.throws(() => earningsSummary({
    spot: 100, callPrice: 3, putPrice: 2, historicalMoves: [5, value]
  }), /Historical move.*number/);
}
assert.throws(() => earningsSummary({
  spot: 100, callPrice: 3, putPrice: 2, historicalMoves: Array(1)
}), /Historical move.*number/);
assert.equal(earningsSummary({
  spot: 100, callPrice: 3, putPrice: 2, historicalMoves: ['', ' ', 0, '5']
}).sampleSize, 2);

console.log('Collection inputs reject malformed and sparse values');
