const assert = require('node:assert/strict');
const {optionPrice, optionGreeks} = require('../core.js');

function close(actual, expected, tolerance, label) {
  assert.ok(Math.abs(actual - expected) <= tolerance,
    `${label}: analytic ${actual}, finite difference ${expected}`);
}

// Check derivatives of prices, not another copy of the Greeks formulas.
// Nonzero dividends and rates expose missing discount and carry terms.
for (const type of ['call', 'put']) {
  for (const spot of [80, 100, 120]) {
    const inputs = {type, spot, strike: 100, days: 180, ratePercent: 4,
      dividendYieldPercent: 2, volatility: 0.3};
    const years = inputs.days / 365;
    const price = changes => optionPrice({type, spot, strike: inputs.strike,
      years, rate: 0.04, dividendYield: 0.02, volatility: 0.3, ...changes});
    const greeks = optionGreeks(inputs);
    const ds = 0.01, dv = 0.0001, dt = 0.0001;
    const base = price({});
    const upper = price({spot: spot + ds}), lower = price({spot: spot - ds});
    close(greeks.delta, (upper - lower) / (2 * ds), 2e-5, `${type}/${spot} delta`);
    close(greeks.gamma, (upper - 2 * base + lower) / ds ** 2, 2e-5, `${type}/${spot} gamma`);
    close(greeks.vega, (price({volatility: 0.3 + dv}) - price({volatility: 0.3 - dv}))
      / (2 * dv), 2e-3, `${type}/${spot} vega`);
    // Theta measures elapsed time, the negative derivative of time remaining.
    close(greeks.theta, (price({years: years - dt}) - price({years: years + dt}))
      / (2 * dt), 2e-3, `${type}/${spot} theta`);
  }
}

console.log('Call and put Greeks agree with price sensitivities across moneyness');
