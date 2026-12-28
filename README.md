# Trading Calculators

A small collection of browser-based tools for practical trading analysis. No backend, API keys, or market-data connection required.

## Included

- **Options Payoff Calculator:** estimates expiration P&L and breakevens for long calls, long puts, vertical spreads, straddles, and strangles. The contract multiplier is configurable for adjusted contracts.
- **Position Sizing & Risk Calculator:** sizes a trade from the account risk limit and stop distance, then caps shares at the chosen account-allocation limit. It reports which limit controls the result.
- **Earnings Move Calculator:** estimates the move implied by an ATM straddle. Historical moves are optional; when supplied, the calculator compares the implied move with the sample.
- **Greeks & IV Calculator:** solves implied volatility and reports Black-Scholes price, delta, gamma, theta, and vega.
- **Probability of Profit Calculator:** estimates the chance of finishing above or below one breakeven under a lognormal model.
- **Multi-Leg Builder:** combines custom long and short call or put legs and charts expiration P&L, with a configurable contract multiplier.

## Run locally

Open `index.html` in a browser. Everything runs on the client.

Press Enter in a numeric input to calculate the current tool. Dropdowns keep
their native keyboard controls; use the Calculate button after selecting an
option. Enter does not trigger a calculation while composing text.

See the [worked examples](docs/worked-examples.md) for inputs and expected
results for all six tools, including premium units and how to read the outputs.

## Tests

The calculations and page input handlers have dependency-free Node tests:

```bash
node --test tests/*.test.js
```

## Limits

Position sizing infers a long trade when the stop is below entry and a short
trade when it is above entry, and shows that direction in the results. The
allocation limit caps position notional, not broker buying power. Short-sale
margin, borrow availability, and borrow fees are not modeled. Actual stop risk
assumes execution at the entered stop price; gaps and slippage can increase it.

Whole-share budget limits use exact decimal ratios after numeric input parsing.
For example, a $100 risk budget and prices of $100.20 and $100.10 permit 1,000
shares, without losing a share to floating-point subtraction. A budget below
that boundary still rounds down. Monetary outputs remain JavaScript numbers
rounded for display; input precision is limited to representable numbers.

Payoff charts start with a range around 50% to 150% of the reference price,
then expand when needed to include every option strike with padding. This
preserves tight spreads, deep strikes, and narrow profit zones when calculating
plotted extrema and breakevens. Results still exclude prices outside the
displayed range, and breakevens are rounded for display.

The probability calculator's one-standard-deviation price range uses the same
drift and volatility as its probability estimate. It spans approximately the
16th through 84th percentiles of the modeled terminal price, not a symmetric
band around today's price. Expected drift is an annualized percentage, matching
the annualized IV input, and is scaled to the selected days to expiry.

The earnings comparison includes historical moves equal to the implied move.
It compares the decimal representations of the validated numeric inputs, so
adding premiums such as 0.10 and 0.20 does not accidentally exclude a 0.30%
historical move when the stock price is 100. Inputs still have JavaScript's
numeric precision limit; displayed monetary values are rounded separately.

The IV solver searches annualized volatility from 0.01% through 500%. Premiums
at or below discounted intrinsic value, or below the price at the minimum
volatility, produce an input error instead of a misleading floor estimate.
The page does not display Greeks for those quotes.

Results omit commissions, taxes, slippage, liquidity, assignment risk, discrete dividends, and model error unless a calculator says otherwise. The position-sizing tool assumes whole shares and does not model margin. Probability estimates are model outputs, not forecasts.

