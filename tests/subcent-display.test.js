const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1]
  .replace('addLeg();addLeg();calcOptions();calcRisk();calcEarnings();', '');
const fields = {oType:'call',oSpot:'0.001',oK1:'0.001',oP1:'0.00025',oQty:'1',oMult:'1'};
const elements = Object.fromEntries(Object.entries(fields).map(([id,value])=>[id,{value}]));
for (const id of ['oResults','oChart']) {
  elements[id] = {innerHTML:'',attrs:{},setAttribute(k,v){this.attrs[k]=v;},removeAttribute(){}};
}
const context = vm.createContext({TradingCalc:require('../core.js'),document:{
  getElementById:id=>elements[id],querySelectorAll:()=>[]}});
vm.runInContext(script,context);
vm.runInContext('calcOptions()',context);
assert.match(elements.oResults.innerHTML,/0\.00125/);
assert.match(elements.oResults.innerHTML,/\$0\.00025/);
assert.match(elements.oChart.innerHTML,/Stock price: \$0\.0005/);
assert.match(elements.oChart.attrs['aria-label'],/\$0\.0015/);
assert.equal(vm.runInContext('money(0)',context),'$0.00');
assert.equal(vm.runInContext('money(12.5)',context),'$12.50');
assert.equal(vm.runInContext('price(100.00125)',context),'100.00125');
for (const value of [1e-10,-1e-10]) {
  const output = vm.runInContext(`money(${value})`,context);
  assert.match(output,/e-10/i);
  assert.doesNotMatch(output,/\$0\.00$/);
}
console.log('Sub-cent results, breakevens, and chart labels retain nonzero values');
