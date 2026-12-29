const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1]
  .replace('addLeg();addLeg();calcOptions();calcRisk();calcEarnings();', '');
const chart = {innerHTML: '', attrs: {},
  setAttribute(name, value) { this.attrs[name] = value; },
  removeAttribute(name) { delete this.attrs[name]; }};
const context = vm.createContext({document: {
  getElementById: () => chart, querySelectorAll: () => [],
}});
vm.runInContext(script, context);

for (const [points, low, high, pnl] of [
  [[[50, -300], [100, -300], [150, 4700]], '$50.00', '$150.00', '-$300.00 to $4,700.00'],
  [[[10, 25], [200, 75]], '$10.00', '$200.00', '$25.00 to $75.00'],
  [[[90, -75], [110, -25]], '$90.00', '$110.00', '-$75.00 to -$25.00'],
  [[[90, 0], [110, 0]], '$90.00', '$110.00', '$0.00 to $0.00'],
]) {
  vm.runInContext(`drawChart(${JSON.stringify(points)}, 'oChart')`, context);
  assert.ok(chart.innerHTML.includes(`P&amp;L range: ${pnl}</div>`));
  assert.ok(chart.innerHTML.includes(`<span>Stock price: ${low}</span><span>${high}</span>`));
  // Keep values outside the SVG so mobile scaling cannot shrink the text.
  assert.ok(chart.innerHTML.indexOf('P&amp;L range:') < chart.innerHTML.indexOf('<svg'));
  assert.ok(chart.innerHTML.indexOf('Stock price:') > chart.innerHTML.indexOf('</svg>'));
  assert.ok(chart.attrs['aria-label'].includes(`P&L ranges from ${pnl}.`));
  assert.doesNotMatch(chart.innerHTML, /NaN|Infinity/);
}
vm.runInContext("clearChart('oChart')", context);
assert.equal(chart.innerHTML, '', 'Clearing stale results also clears range labels');
assert.equal(chart.attrs['aria-label'], undefined);
assert.match(html, /\.chart-scale\{[^}]*font-size:12px/);
assert.match(html, /\.chart-prices\{[^}]*justify-content:space-between/);
console.log('Chart ranges remain visible, match plotted values, and clear with stale results');
