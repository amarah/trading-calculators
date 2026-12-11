const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

for (let index = 1; index <= 5; index += 1) {
  assert.match(html, new RegExp(
    `<label for="eH${index}">Historical move #${index} \\(%\\) \\(optional\\)<\\/label>`,
  ));
}

console.log('Every optional historical move is labeled clearly');
