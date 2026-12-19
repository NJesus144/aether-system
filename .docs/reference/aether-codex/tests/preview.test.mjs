import fs from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
const code = fs
  .readFileSync(new URL('../preview/aether-v8.html', import.meta.url), 'utf8')
  .split('<script>')[1]
  .split('// Filamentos')[0];
const elements = {},
  nop = () => {},
  document = {
    querySelectorAll: () => [],
    body: {},
    addEventListener: nop,
    getElementById(id) {
      return (elements[id] ??= {
        value: '',
        style: {},
        innerHTML: '',
        classList: { toggle: nop, add: nop },
        focus: nop,
        querySelector: () => null,
        querySelectorAll: () => [],
        scrollIntoView: nop,
        insertAdjacentHTML: nop,
        showModal() {
          this.open = true;
        },
        close() {
          this.open = false;
        },
      });
    },
  };
const scrollTo = nop,
  size = nop,
  setInterval = nop,
  setTimeout = nop;
test('Protótipo de referência • cenários, som e abertura', () => {
  eval(code + fs.readFileSync(new URL('./fixtures/scenarios.txt', import.meta.url), 'utf8'));
});
