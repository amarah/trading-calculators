(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TradingCalc = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function finiteNumber(value, name) {
    if (value === null || typeof value === 'boolean' ||
        (typeof value !== 'number' && typeof value !== 'string') ||
        (typeof value === 'string' && value.trim() === '')) {
      throw new Error(`${name} is required and must be a number.`);
    }
    const number = Number(value);
    if (!Number.isFinite(number)) throw new Error(`${name} must be a number.`);
    return number;
  }

  function decimalRatio(value) {
    // Use the validated Number's decimal representation, including exponents.
    // Integer ratios keep subtraction/division exact at whole-share boundaries.
    const [mantissa, exponent = '0'] = String(value).split('e');
    const [whole, fractional = ''] = mantissa.split('.');
    const coefficient = BigInt(whole + fractional);
    const power = Number(exponent) - fractional.length;
    return power >= 0
      ? [coefficient * 10n ** BigInt(power), 1n]
      : [coefficient, 10n ** BigInt(-power)];
  }

  function wholeSharesForBudget(account, percent, entry, stop = 0) {
    const [accountN, accountD] = decimalRatio(account);
    const [percentN, percentD] = decimalRatio(percent);
    const [entryN, entryD] = decimalRatio(entry);
    const [stopN, stopD] = decimalRatio(stop);
    const difference = entryN * stopD - stopN * entryD;
    const costN = difference < 0n ? -difference : difference;
    // Inputs are nonnegative and cost is positive after sizePosition validation.
    // BigInt division floors exactly; no epsilon can admit an over-budget share.
    return Number((accountN * percentN * entryD * stopD)
      / (accountD * percentD * 100n * costN));
  }

  function sizePosition({ account, riskPercent, entry, stop, target, maxAllocationPercent = 100 }) {
    account = finiteNumber(account, 'Account value');
    riskPercent = finiteNumber(riskPercent, 'Risk per trade');
    entry = finiteNumber(entry, 'Entry price');
    stop = finiteNumber(stop, 'Stop price');
    target = finiteNumber(target, 'Target price');
    maxAllocationPercent = finiteNumber(maxAllocationPercent, 'Max allocation');
    if (account <= 0 || entry <= 0 || stop < 0 || target < 0) {
      throw new Error('Account value and entry must be positive; stop and target cannot be negative.');
    }
    if (riskPercent <= 0 || riskPercent > 100) {
      throw new Error('Risk per trade must be greater than 0% and no more than 100%.');
    }
    if (maxAllocationPercent <= 0 || maxAllocationPercent > 100) {
      throw new Error('Max allocation must be greater than 0% and no more than 100%.');
    }
    const riskPerShare = Math.abs(entry - stop);
    if (riskPerShare === 0) throw new Error('Entry and stop prices must be different.');
    if ((stop < entry && target <= entry) || (stop > entry && target >= entry)) {
      throw new Error('Target must be above entry for a long trade or below entry for a short trade.');
    }
    const riskBudget = account * riskPercent / 100;
    const allocationBudget = account * maxAllocationPercent / 100;
    const riskShares = wholeSharesForBudget(account, riskPercent, entry, stop);
    const allocationShares = wholeSharesForBudget(account, maxAllocationPercent, entry);
    const shares = Math.max(0, Math.min(riskShares, allocationShares));
    if (![riskShares, allocationShares, shares].every(Number.isSafeInteger)) {
      throw new Error('Inputs produce whole-share counts outside the supported numeric range.');
    }
    const result = {
      direction: stop < entry ? 'Long' : 'Short',
      riskBudget,
      allocationBudget,
      riskShares,
      allocationShares,
      shares,
      capitalUsed: shares * entry,
      actualRisk: shares * riskPerShare,
      targetPnL: shares * Math.abs(target - entry),
      rewardRisk: Math.abs(target - entry) / riskPerShare,
      constraint: allocationShares === riskShares ? 'Both limits'
        : allocationShares < riskShares ? 'Allocation limit' : 'Risk limit'
    };
    if (Object.values(result).some(value =>
      typeof value === 'number' && !Number.isFinite(value))) {
      throw new Error('Inputs produce position values outside the supported numeric range.');
    }
    return result;
  }

  function earningsSummary({ spot, callPrice, putPrice, historicalMoves = [] }) {
    spot = finiteNumber(spot, 'Stock price');
    callPrice = finiteNumber(callPrice, 'Call price');
    putPrice = finiteNumber(putPrice, 'Put price');
    if (spot <= 0 || callPrice < 0 || putPrice < 0) {
      throw new Error('Stock price must be positive; option prices cannot be negative.');
    }
    if (!Array.isArray(historicalMoves)) {
      throw new Error('Historical moves must be supplied as a list.');
    }
    const moves = Array.from(historicalMoves)
      .filter(value => String(value).trim() !== '')
      .map(value => finiteNumber(value, 'Historical move'));
    if (moves.some(value => value < 0)) throw new Error('Historical moves cannot be negative.');
    const straddle = callPrice + putPrice;
    if (!Number.isFinite(straddle)) {
      throw new Error('Combined option premium is outside the supported numeric range.');
    }
    if (straddle >= spot) {
      throw new Error('Combined option premium must be less than the stock price.');
    }
    const impliedMove = straddle / spot;
    if (!moves.length) return { straddle, impliedMove, average: null, sampleStdDev: null, exceedance: null };
    const average = moves.reduce((sum, value) => sum + value, 0) / moves.length;
    const sampleStdDev = moves.length > 1
      ? Math.sqrt(moves.reduce((sum, value) => sum + (value - average) ** 2, 0) / (moves.length - 1)) / 100
      : null;
    // Compare percentage moves with the exact decimal premium sum. Dividing
    // rounded floats can exclude a historical move that equals the cutoff.
    const [spotN, spotD] = decimalRatio(spot);
    const [callN, callD] = decimalRatio(callPrice);
    const [putN, putD] = decimalRatio(putPrice);
    const cutoffN = 100n * (callN * putD + putN * callD) * spotD;
    const cutoffD = callD * putD * spotN;
    const exceedance = moves.filter(value => {
      const [moveN, moveD] = decimalRatio(value);
      return moveN * cutoffD >= cutoffN * moveD;
    }).length / moves.length;
    const result = { straddle, impliedMove, average, sampleStdDev, exceedance };
    if (Object.values(result).some(value =>
      typeof value === 'number' && !Number.isFinite(value))) {
      throw new Error('Inputs produce earnings statistics outside the supported numeric range.');
    }
    return result;
  }

  function optionPayoff({ strategy, stockPrice, longStrike, longPremium,
    shortStrike = 0, shortPremium = 0, contracts = 1, contractMultiplier = 100 }) {
    stockPrice = finiteNumber(stockPrice, 'Stock price');
    longStrike = finiteNumber(longStrike, 'Long strike');
    longPremium = finiteNumber(longPremium, 'Long premium');
    contracts = finiteNumber(contracts, 'Contracts');
    contractMultiplier = finiteNumber(contractMultiplier, 'Contract multiplier');
    if (!['call', 'put', 'bull', 'bear', 'straddle', 'strangle'].includes(strategy)) {
      throw new Error('Strategy is not supported.');
    }
    if (stockPrice < 0 || longStrike <= 0 || longPremium < 0 ||
        contracts <= 0 || !Number.isSafeInteger(contracts) || contractMultiplier <= 0 ||
        !Number.isSafeInteger(contractMultiplier)) {
      throw new Error('Stock price and premiums must be nonnegative; strikes must be positive; contracts and contract multiplier must be positive whole numbers within the supported range.');
    }
    const needsShortStrike = ['bull', 'bear', 'strangle'].includes(strategy);
    const needsShortPremium = ['bull', 'bear', 'straddle', 'strangle'].includes(strategy);
    if (needsShortStrike) {
      shortStrike = finiteNumber(shortStrike, 'Short strike');
      if (shortStrike <= 0) throw new Error('Short strike must be greater than zero.');
    }
    if (needsShortPremium) {
      shortPremium = finiteNumber(shortPremium, 'Second premium');
      if (shortPremium < 0) throw new Error('Second premium cannot be negative.');
    }
    if (strategy === 'bull' && longStrike >= shortStrike) {
      throw new Error('A bull call spread needs the long strike below the short strike.');
    }
    if (strategy === 'bear' && longStrike <= shortStrike) {
      throw new Error('A bear put spread needs the long strike above the short strike.');
    }
    if (strategy === 'strangle' && longStrike >= shortStrike) {
      throw new Error('A strangle needs the put strike below the call strike.');
    }
    const call = strike => Math.max(stockPrice - strike, 0);
    const put = strike => Math.max(strike - stockPrice, 0);
    let perShare;
    if (strategy === 'call') perShare = call(longStrike) - longPremium;
    else if (strategy === 'put') perShare = put(longStrike) - longPremium;
    else if (strategy === 'bull') {
      perShare = call(longStrike) - call(shortStrike) - (longPremium - shortPremium);
    } else if (strategy === 'bear') {
      perShare = put(longStrike) - put(shortStrike) - (longPremium - shortPremium);
    } else if (strategy === 'straddle') {
      perShare = call(longStrike) + put(longStrike) - longPremium - shortPremium;
    } else {
      perShare = call(shortStrike) + put(longStrike) - longPremium - shortPremium;
    }
    const payoff = perShare * contractMultiplier * contracts;
    if (!Number.isFinite(payoff)) {
      throw new Error('Inputs produce a payoff outside the supported numeric range.');
    }
    return payoff;
  }

  function multiLegPayoff({ stockPrice, legs, contracts = 1, contractMultiplier = 100 }) {
    stockPrice = finiteNumber(stockPrice, 'Stock price');
    contracts = finiteNumber(contracts, 'Contracts');
    contractMultiplier = finiteNumber(contractMultiplier, 'Contract multiplier');
    if (stockPrice < 0 || contracts <= 0 || !Number.isSafeInteger(contracts) ||
        contractMultiplier <= 0 || !Number.isSafeInteger(contractMultiplier)) {
      throw new Error('Stock price cannot be negative; contracts and contract multiplier must be positive whole numbers within the supported range.');
    }
    if (!Array.isArray(legs) || !legs.length) throw new Error('Add at least one option leg.');
    const perShare = Array.from(legs).reduce((sum, leg, index) => {
      if (!leg || typeof leg !== 'object' || Array.isArray(leg)) {
        throw new Error(`Leg ${index + 1} must be an option leg.`);
      }
      const side = String(leg.side).toLowerCase();
      const type = String(leg.type).toLowerCase();
      const strike = finiteNumber(leg.strike, `Leg ${index + 1} strike`);
      const premium = finiteNumber(leg.premium, `Leg ${index + 1} premium`);
      if (!['long', 'short'].includes(side) || !['call', 'put'].includes(type)) {
        throw new Error(`Leg ${index + 1} must have a valid side and option type.`);
      }
      if (strike <= 0 || premium < 0) {
        throw new Error(`Leg ${index + 1} needs a positive strike and a nonnegative premium.`);
      }
      const intrinsic = type === 'call'
        ? Math.max(stockPrice - strike, 0) : Math.max(strike - stockPrice, 0);
      return sum + (side === 'long' ? 1 : -1) * (intrinsic - premium);
    }, 0);
    const payoff = perShare * contractMultiplier * contracts;
    if (!Number.isFinite(payoff)) {
      throw new Error('Inputs produce a payoff outside the supported numeric range.');
    }
    return payoff;
  }

  function erf(value) {
    const sign = value < 0 ? -1 : 1;
    const x = Math.abs(value);
    const t = 1 / (1 + 0.3275911 * x);
    return sign * (1 - (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t
      - 0.284496736) * t + 0.254829592) * t) * Math.exp(-x * x));
  }

  function normalCdf(value) {
    return 0.5 * (1 + erf(value / Math.SQRT2));
  }

  function probabilityOfProfit({ direction, spot, breakeven, volatilityPercent,
    days, driftPercent = 0 }) {
    spot = finiteNumber(spot, 'Stock price');
    breakeven = finiteNumber(breakeven, 'Breakeven price');
    const volatility = finiteNumber(volatilityPercent, 'Annualized IV') / 100;
    days = finiteNumber(days, 'Days to expiry');
    const drift = finiteNumber(driftPercent, 'Expected drift') / 100;
    if (!['above', 'below'].includes(direction)) {
      throw new Error('Profit direction must be above or below.');
    }
    if (spot <= 0 || breakeven <= 0 || volatility <= 0 || days <= 0) {
      throw new Error('Prices, annualized IV, and days to expiry must be greater than zero.');
    }
    const years = days / 365;
    const standardDeviation = volatility * Math.sqrt(years);
    if (!Number.isFinite(standardDeviation) || standardDeviation <= 0) {
      throw new Error('Inputs produce a probability outside the supported numeric range.');
    }
    const z = (Math.log(breakeven / spot) - (drift - volatility ** 2 / 2) * years)
      / standardDeviation;
    const probability = direction === 'above' ? 1 - normalCdf(z) : normalCdf(z);
    const result = {
      probability,
      standardDeviation,
      rangeLow: spot * Math.exp((drift - volatility ** 2 / 2) * years - standardDeviation),
      rangeHigh: spot * Math.exp((drift - volatility ** 2 / 2) * years + standardDeviation)
    };
    if (!Number.isFinite(result.probability) || result.probability < 0 ||
        result.probability > 1 || !Number.isFinite(result.rangeLow) ||
        !Number.isFinite(result.rangeHigh) ||
        result.rangeLow <= 0 || result.rangeHigh <= 0) {
      throw new Error('Inputs produce a probability or price range outside the supported numeric range.');
    }
    return result;
  }

  function payoffPriceGrid(spot, strikes = []) {
    spot = finiteNumber(spot, 'Stock price');
    if (spot <= 0) throw new Error('Stock price must be positive.');
    if (!Array.isArray(strikes)) throw new Error('Strikes must be supplied as a list.');
    const normalizedStrikes = Array.from(strikes, value => {
      const strike = finiteNumber(value, 'Strike');
      if (strike <= 0) throw new Error('Strike must be positive.');
      return strike;
    });
    const anchors = [spot, ...normalizedStrikes];
    const anchorLow = Math.min(...anchors);
    const anchorHigh = Math.max(...anchors);
    const padding = Math.max((anchorHigh - anchorLow) * 0.1, spot * 0.05);
    const low = Math.max(0, Math.min(spot * 0.5, anchorLow - padding));
    const high = Math.max(spot * 1.5, anchorHigh + padding);
    if (!Number.isFinite(low) || !Number.isFinite(high) || low === high) {
      throw new Error('Stock price is outside the supported chart range.');
    }
    const prices = Array.from({ length: 121 }, (_, i) => low + (high - low) * i / 120);
    prices.push(...normalizedStrikes);
    // Expiration payoff slopes change at strikes. Keep every kink so narrow
    // profit zones cannot disappear between uniformly spaced samples.
    return [...new Set(prices)].sort((a, b) => a - b);
  }

  function findBreakevens(points) {
    if (!Array.isArray(points)) throw new Error('Payoff points must be supplied as a list.');
    const normalized = Array.from(points, point => {
      if (!Array.isArray(point) || point.length < 2 ||
          !Number.isFinite(point[0]) || !Number.isFinite(point[1])) {
        throw new Error('Payoff points must contain finite price and P&L values.');
      }
      return [point[0], point[1]];
    });
    if (normalized.length < 2) return [];
    for (let index = 1; index < normalized.length; index += 1) {
      if (normalized[index][0] <= normalized[index - 1][0]) {
        throw new Error('Payoff prices must be strictly increasing.');
      }
    }
    const roots = [];
    const isZero = value => Math.abs(value) <= 1e-9;
    const add = value => {
      if (!Number.isFinite(value)) {
        throw new Error('Payoff points produce a breakeven outside the supported numeric range.');
      }
      const previous = roots[roots.length - 1];
      if (previous === undefined || Math.abs(value - previous) > 1e-8 * Math.max(1, Math.abs(value))) {
        roots.push(value);
      }
    };
    for (let index = 0; index < normalized.length; index += 1) {
      const [price, pnl] = normalized[index];
      const previousZero = index > 0 && isZero(normalized[index - 1][1]);
      const nextZero = index + 1 < normalized.length && isZero(normalized[index + 1][1]);
      if (isZero(pnl) && (!previousZero || !nextZero)) add(price);
      if (index > 0) {
        const [previousPrice, previousPnl] = normalized[index - 1];
        if (!isZero(previousPnl) && !isZero(pnl) && Math.sign(previousPnl) !== Math.sign(pnl)) {
          add(previousPrice - previousPnl * (price - previousPrice) / (pnl - previousPnl));
        }
      }
    }
    return roots.sort((left, right) => left - right);
  }

  function optionPrice({ type, spot, strike, years, rate = 0, dividendYield = 0, volatility }) {
    spot = finiteNumber(spot, 'Stock price');
    strike = finiteNumber(strike, 'Strike');
    years = finiteNumber(years, 'Time to expiry');
    rate = finiteNumber(rate, 'Risk-free rate');
    dividendYield = finiteNumber(dividendYield, 'Dividend yield');
    volatility = finiteNumber(volatility, 'Volatility');
    if (!['call', 'put'].includes(type)) throw new Error('Option type must be call or put.');
    if (spot <= 0 || strike <= 0 || years <= 0 || volatility <= 0) {
      throw new Error('Stock price, strike, time, and volatility must be positive.');
    }
    const rootTime = Math.sqrt(years);
    const d1 = (Math.log(spot / strike) + (rate - dividendYield + volatility ** 2 / 2) * years)
      / (volatility * rootTime);
    const d2 = d1 - volatility * rootTime;
    const price = type === 'call'
      ? spot * Math.exp(-dividendYield * years) * normalCdf(d1)
        - strike * Math.exp(-rate * years) * normalCdf(d2)
      : strike * Math.exp(-rate * years) * normalCdf(-d2)
        - spot * Math.exp(-dividendYield * years) * normalCdf(-d1);
    if (!Number.isFinite(price) || price < 0) {
      throw new Error('Inputs produce an option price outside the supported numeric range.');
    }
    return price;
  }

  function optionGreeks({ type, spot, strike, days, ratePercent = 0,
    dividendYieldPercent = 0, volatility }) {
    spot = finiteNumber(spot, 'Stock price');
    strike = finiteNumber(strike, 'Strike');
    days = finiteNumber(days, 'Days to expiry');
    volatility = finiteNumber(volatility, 'Volatility');
    const rate = finiteNumber(ratePercent, 'Risk-free rate') / 100;
    const dividendYield = finiteNumber(dividendYieldPercent, 'Dividend yield') / 100;
    if (!['call', 'put'].includes(type)) throw new Error('Option type must be call or put.');
    if (spot <= 0 || strike <= 0 || days <= 0 || volatility <= 0) {
      throw new Error('Stock price, strike, time, and volatility must be positive.');
    }
    const years = days / 365;
    const rootTime = Math.sqrt(years);
    const d1 = (Math.log(spot / strike) +
      (rate - dividendYield + volatility ** 2 / 2) * years) / (volatility * rootTime);
    const d2 = d1 - volatility * rootTime;
    const density = Math.exp(-(d1 ** 2) / 2) / Math.sqrt(2 * Math.PI);
    const spotDiscount = Math.exp(-dividendYield * years);
    const strikeDiscount = Math.exp(-rate * years);
    const decay = -(spot * spotDiscount * density * volatility) / (2 * rootTime);
    const theta = type === 'call'
      ? decay - rate * strike * strikeDiscount * normalCdf(d2)
        + dividendYield * spot * spotDiscount * normalCdf(d1)
      : decay + rate * strike * strikeDiscount * normalCdf(-d2)
        - dividendYield * spot * spotDiscount * normalCdf(-d1);
    const result = {
      price: optionPrice({ type, spot, strike, years, rate, dividendYield, volatility }),
      delta: type === 'call' ? spotDiscount * normalCdf(d1) : -spotDiscount * normalCdf(-d1),
      gamma: spotDiscount * density / (spot * volatility * rootTime),
      theta,
      vega: spot * spotDiscount * density * rootTime
    };
    if (Object.values(result).some(value => !Number.isFinite(value))) {
      throw new Error('Inputs produce option values outside the supported numeric range.');
    }
    return result;
  }

  function impliedVolatility({ type, spot, strike, days, ratePercent = 0,
    dividendYieldPercent = 0, premium }) {
    spot = finiteNumber(spot, 'Stock price');
    strike = finiteNumber(strike, 'Strike');
    days = finiteNumber(days, 'Days to expiry');
    premium = finiteNumber(premium, 'Option premium');
    const rate = finiteNumber(ratePercent, 'Risk-free rate') / 100;
    const dividendYield = finiteNumber(dividendYieldPercent, 'Dividend yield') / 100;
    if (!['call', 'put'].includes(type)) throw new Error('Option type must be call or put.');
    if (spot <= 0 || strike <= 0 || days <= 0 || premium < 0) {
      throw new Error('Stock price, strike, and time must be positive; premium cannot be negative.');
    }
    const years = days / 365;
    const discountedSpot = spot * Math.exp(-dividendYield * years);
    const discountedStrike = strike * Math.exp(-rate * years);
    if (!Number.isFinite(years) || years <= 0 ||
        !Number.isFinite(discountedSpot) || discountedSpot <= 0 ||
        !Number.isFinite(discountedStrike) || discountedStrike <= 0) {
      throw new Error('Inputs produce option price bounds outside the supported numeric range.');
    }
    const lower = type === 'call'
      ? Math.max(0, discountedSpot - discountedStrike)
      : Math.max(0, discountedStrike - discountedSpot);
    const upper = type === 'call' ? discountedSpot : discountedStrike;
    const tolerance = 1e-8;
    if (premium < lower - tolerance || premium > upper + tolerance) {
      throw new Error(`Premium must be between ${lower.toFixed(2)} and ${upper.toFixed(2)}.`);
    }
    let lowVol = 0.0001;
    let highVol = 5;
    if (premium <= lower) {
      throw new Error('Premium must exceed the discounted intrinsic value to estimate positive implied volatility.');
    }
    const lowPrice = optionPrice({ type, spot, strike, years, rate, dividendYield, volatility: lowVol });
    if (premium < lowPrice) {
      throw new Error('Implied volatility is below the 0.01% search limit.');
    }
    const highPrice = optionPrice({ type, spot, strike, years, rate, dividendYield, volatility: highVol });
    if (premium > highPrice + tolerance) {
      throw new Error('Implied volatility is above the 500% search limit.');
    }
    for (let index = 0; index < 80; index += 1) {
      const volatility = (lowVol + highVol) / 2;
      const price = optionPrice({ type, spot, strike, years, rate, dividendYield, volatility });
      if (price > premium) highVol = volatility;
      else lowVol = volatility;
    }
    return (lowVol + highVol) / 2;
  }

  return { sizePosition, earningsSummary, optionPayoff, multiLegPayoff, payoffPriceGrid,
    probabilityOfProfit, findBreakevens, optionPrice, optionGreeks, impliedVolatility };
});

