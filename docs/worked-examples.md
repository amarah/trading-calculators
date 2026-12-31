# Worked examples

Open `index.html`, select the named tab, replace its inputs with the values
below, and press Calculate. These are synthetic examples for checking the
tools, not trade recommendations. Results are rounded as on the page; currency
punctuation can vary with your browser's locale.

Enter percentages as percentage numbers: `20` means 20%, not `0.20`.
Prices and option premiums are per share. A premium of `3` with one contract
and a multiplier of `100` costs $300, not $3. Use the same currency for all
monetary inputs; the page formats results as USD and does not convert currencies.
Days to expiry use calendar days on a 365-day year.

## Options Payoff: long call

| Input | Value |
| --- | --- |
| Strategy | Long Call |
| Stock price | 100 |
| Strike | 100 |
| Premium | 3 |
| Contracts | 1 |
| Contract multiplier | 100 |

Expected results: highest plotted P&L **$4,700**, lowest plotted P&L **-$300**,
and approximate plotted breakeven **103.00**. The chart covers stock prices
from $50 to $150 in this example.

At expiration, P&L is `(max(stock price - 100, 0) - 3) * 100`. A finish at
$100 loses the $300 premium; $103 breaks even; $150 earns $4,700. The highest
plotted value is not a maximum possible profit: this call keeps gaining above
the chart's upper boundary. These are expiration outcomes, not current option
values before expiration.

## Position Risk: a long trade, then a short trade

| Input | Value |
| --- | --- |
| Account value | 10000 |
| Risk per trade (%) | 1 |
| Max account allocation (%) | 50 |
| Entry price | 100 |
| Stop price | 95 |
| Target price | 110 |

Expected results: direction **Long**, risk budget **$100**, **20 shares**,
capital used **$2,000**, actual stop risk **$100**, target P&L **$200**,
reward/risk **2.00×**, and binding limit **Risk limit**.

The $5 stop distance permits `floor(100 / 5) = 20` shares. The allocation cap
permits `floor(5000 / 100) = 50` shares, so the smaller count wins. Reducing
allocation to `10` limits the trade to **10 shares**, **$50** stop risk, and
**$100** target P&L, with **Allocation limit** as the binding limit.

Restore allocation to `50`, then set stop to `105` and target to `90`.
Direction becomes **Short**; the other displayed results match the original
long example. The stop determines direction, so a short target must be below
entry. The allocation cap measures position notional, not margin availability.
Neither a stop fill at its exact price nor the ability to borrow shares is
guaranteed by these calculations.

## Earnings Move: optional historical observations

| Input | Value |
| --- | --- |
| Stock price | 100 |
| ATM call price | 3 |
| ATM put price | 2 |
| Historical move #1 (%) | 0 |
| Historical move #2 (%) | 4 |
| Historical move #3 (%) | 8 |
| Historical moves #4 and #5 | Clear both fields |

Expected results: straddle premium **$5**, implied move **5.00%**, implied
range **$95 to $105**, average historical move **4.00%**, historical sample
sigma **4.00%**, and historical moves at least as large as implied **33.33%**.
The **Historical observations** result shows **3**, the denominator behind
that comparison. A 100% result based on one observation is not a large sample.

The implied move is `(3 + 2) / 100`. Historical inputs are absolute percentage
moves: enter `8` for either an 8% rise or an 8% fall. Zero is an observation;
a blank field is not. Only one of the three observations reaches the 5%
threshold. The sample sigma describes dispersion of those absolute moves,
not annualized IV. The implied range is a premium-based range, not a confidence
interval, and the historical fraction is not a forecast probability.

Clear all five historical fields to calculate without a sample. The premium,
implied move, and implied range stay available; historical statistics show
`No sample` or `N/A`, and the observation count becomes **0**.

## Greeks & IV: units of sensitivity

| Input | Value |
| --- | --- |
| Option type | Call |
| Stock price | 100 |
| Strike | 100 |
| Option premium | 7.97 |
| Days to expiry | 365 |
| Risk-free rate (%) | 0 |
| Dividend yield (%) | 0 |

Expected results: IV **20.01%**, model price **$7.97**, delta **0.5399**,
gamma **0.019836**, theta/day **-$0.01**, and vega/1 vol point **$0.40**.

The solver finds IV from the premium, so the fitted model price matches that
input; this is not an independent fair-value estimate. Greeks are per share.
Delta estimates the option-price change for a small $1 stock-price increase;
gamma estimates the change in delta per $1. Theta/day measures passage of one
calendar day, with other inputs held fixed. Vega measures a one-percentage-point
IV increase, such as 20% to 21%, not a 1% relative increase.

For one 100-share contract, multiply unrounded sensitivities by 100. In this
example, unrounded theta/day is about -$0.010881 per share, or **-$1.09 per
contract**, and vega is about $0.396950 per share, or **$39.70 per contract**.
Multiplying the rounded display can lose precision. These are local model
sensitivities, not exact repricing for a large move.

## Probability of Profit: one terminal threshold

| Input | Value |
| --- | --- |
| Current stock price | 100 |
| Breakeven price | 100 |
| Annualized IV (%) | 20 |
| Days to expiry | 365 |
| Annualized expected drift (%) | 0 |
| Profit direction | Profit if stock finishes above breakeven |

Expected results: estimated POP **46.02%**, estimated loss probability
**53.98%**, 1-sigma move **20.00%**, and approximate 1-sigma range
**$80.25 to $119.72**. Choosing the below-breakeven direction swaps the two
probabilities without changing the range.

Zero drift does not make the above/below probabilities equal in a lognormal
model. Here the median terminal price is `100 * exp(-0.20² / 2)`, below $100.
The range spans roughly the 16th through 84th percentiles of terminal prices,
not $100 plus or minus 20%. This tool models finishing above or below one
threshold, not touching it along the way. It does not combine profit regions
for strategies with multiple breakevens, and it is not a forecast.

## Multi-Leg Builder: a call debit spread

Set reference stock price to `100`, contracts per leg to `1`, and contract
multiplier to `100`. Edit the two starting rows as follows:

| Leg | Position | Option type | Strike | Premium |
| --- | --- | --- | --- | --- |
| 1 | Long | Call | 100 | 5 |
| 2 | Short | Call | 110 | 2 |

Enter the short premium as positive `2`; selecting Short applies its sign.
Expected results: highest plotted P&L **$700**, lowest plotted P&L **-$300**,
and approximate plotted breakeven **103.00**.

The net debit is `(5 - 2) * 100 = $300`. Below $100 both calls expire worthless;
above $110 the $10 strike difference caps the spread's value at $1,000, leaving
$700 after the debit. For this particular spread, the chart includes both
flat tails, so its plotted extrema also equal the strategy's expiration limits.
Do not assume that for other structures.

Contracts per leg applies equally to every row. Setting it to `2` doubles the
plotted P&L to **$1,400** and **-$600** while leaving breakeven at **103.00**.
This field does not create a 1-by-2 ratio between legs.

All examples omit fees, taxes, slippage, assignment, and other real-world costs.
See the [full limitations](../README.md#limits) before interpreting results.
