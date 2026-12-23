'use strict';
/* Loads the game's own files in Node with a stub page, so tests and tools always use exactly the rules players use. */
const fs = require('fs'),
  vm = require('vm'),
  path = require('path');
module.exports = function load() {
  const canvas = () => ({
    getContext: () =>
      new Proxy(
        {},
        {
          get: (t, k) => (k === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => ({ addColorStop() {} })),
        },
      ),
    style: {},
    width: 0,
    height: 0,
  });
  const box = {
    console,
    performance,
    setTimeout,
    window: {},
    navigator: {},
    document: { createElement: canvas },
    localStorage: { getItem: () => null, setItem() {} },
  };
  vm.createContext(box);
  const src = ['core', 'kit', 'rules', 'art', 'foam', 'view', 'levels', 'game']
    .map((f) => fs.readFileSync(path.join(__dirname, '../game/js', f + '.js'), 'utf8').replace("'use strict';", ''))
    .join('\n');
  return vm.runInContext(src + '\n;({ game: Games[0], rules: SheenRules, seeded })', box);
};
