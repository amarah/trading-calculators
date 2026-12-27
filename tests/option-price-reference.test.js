const assert = require('node:assert/strict');
const {optionPrice, impliedVolatility} = require('../core.js');

// Reference premiums use Python's math.erf normal CDF, independently of the
// approximation in core.js. Cover both sides, dividends, and negative rates.
const cases = [
  {spot: 100, strike: 100, years: 1, rate: 0, dividendYield: 0,
    volatility: 0.2, call: 7.965567455405804, put: 7.965567455405804},
  {spot: 80, strike: 100, years: 0.5, rate: 0.04, dividendYield: 0.02,
    volatility: 0.3, call: 1.5376684554817555, put: 20.353549086223836},
  {spot: 120, strike: 100, years: 2, rate: -0.01, dividendYield: 0.03,
    volatility: 0.4, call: 29.819797062257663, put: 18.828187034823387},
];

for (const inputs of cases) {
  for (const type of ['call', 'put']) {
    const price = optionPrice({...inputs, type});
    // Allow the normal-CDF approximation error, not cent-sized price errors.
    assert.ok(Math.abs(price - inputs[type]) < 2e-5,
      `${type} reference price at spot ${inputs.spot}: ${price}`);
    const iv = impliedVolatility({type, spot: inputs.spot, strike: inputs.strike,
      days: inputs.years * 365, ratePercent: inputs.rate * 100,
      dividendYieldPercent: inputs.dividendYield * 100, premium: inputs[type]});
    assert.ok(Math.abs(iv - inputs.volatility) < 2e-6,
      `${type} reference IV at spot ${inputs.spot}: ${iv}`);
  }
  const parity = inputs.spot * Math.exp(-inputs.dividendYield * inputs.years)
    - inputs.strike * Math.exp(-inputs.rate * inputs.years);
  assert.ok(Math.abs(optionPrice({...inputs, type: 'call'})
    - optionPrice({...inputs, type: 'put'}) - parity) < 1e-10,
  `Discounted put-call parity at spot ${inputs.spot}`);
}

console.log('Prices and implied volatilities match independent reference premiums');
