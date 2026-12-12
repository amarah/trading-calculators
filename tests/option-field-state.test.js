const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1]
  .replace('addLeg();addLeg();calcOptions();calcRisk();calcEarnings();', '');

const fields = {};
const labels = {};
for (const id of ['oK1', 'oP1', 'oK2', 'oP2']) {
  const field = {hidden: false};
  fields[id] = {disabled: false, closest: selector => selector === '.field' ? field : null};
  fields[id].field = field;
  labels[id] = {textContent: ''};
}
fields.oType = {value: 'call'};
for (const [id, value] of Object.entries({oSpot: '124', oQty: '1', oMult: '100'})) {
  fields[id] = {value};
}
fields.oResults = {innerHTML: ''};
fields.oChart = {
  innerHTML: '',
  removeAttribute: () => {},
};
const document = {
  getElementById: id => fields[id],
  querySelectorAll: () => [],
  querySelector: selector => labels[selector.match(/for="([^"]+)"/)?.[1]],
};
const context = vm.createContext({document});
vm.runInContext(script, context);

function select(strategy) {
  fields.oType.value = strategy;
  vm.runInContext('syncOptionFields()', context);
  return ['oK1', 'oP1', 'oK2', 'oP2'].map(id => ({
    label: labels[id].textContent,
    hidden: fields[id].field.hidden,
    disabled: fields[id].disabled,
  }));
}

assert.deepEqual(select('call'), [
  {label: 'Strike', hidden: false, disabled: false},
  {label: 'Premium', hidden: false, disabled: false},
  {label: '', hidden: true, disabled: true},
  {label: '', hidden: true, disabled: true},
]);
assert.deepEqual(select('straddle'), [
  {label: 'Strike', hidden: false, disabled: false},
  {label: 'Call premium', hidden: false, disabled: false},
  {label: '', hidden: true, disabled: true},
  {label: 'Put premium', hidden: false, disabled: false},
]);
assert.deepEqual(select('strangle'), [
  {label: 'Put strike', hidden: false, disabled: false},
  {label: 'Put premium', hidden: false, disabled: false},
  {label: 'Call strike', hidden: false, disabled: false},
  {label: 'Call premium', hidden: false, disabled: false},
]);
assert.deepEqual(select('bull').map(field => field.label), [
  'Long call strike', 'Long call premium', 'Short call strike', 'Short call premium'
]);
assert.deepEqual(select('bear').map(field => field.label), [
  'Long put strike', 'Long put premium', 'Short put strike', 'Short put premium'
]);

fields.oResults.innerHTML = 'Old call result';
fields.oChart.innerHTML = '<svg>Old call chart</svg>';
select('put');
assert.equal(fields.oResults.innerHTML, '');
assert.equal(fields.oChart.innerHTML, '');

fields.oType.value = 'strangle';
fields.oK1.value = '120';
fields.oP1.value = '2';
fields.oK2.value = '';
fields.oP2.value = '3';
vm.runInContext('calcOptions()', context);
assert.match(fields.oResults.innerHTML, /Call strike is required\./);

console.log('Option fields match the selected strategy');
