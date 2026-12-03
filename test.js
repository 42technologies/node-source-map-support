const assert = require('node:assert/strict');
const test = require('node:test');
const path = require('node:path');
const { install, mapSourcePosition, retrieveSourceMap } = require('./source-map-support');

test('maps a generated position synchronously', () => {
  const source = path.resolve('generated.js');
  install({
    handleUncaughtExceptions: false,
    retrieveSourceMap(file) {
      if (file !== source) return null;
      return {
        url: file,
        map: {
          version: 3,
          sources: ['original.ts'],
          names: [],
          mappings: ';AAQA'
        }
      };
    }
  });

  const original = mapSourcePosition({ source, line: 2, column: 0 });
  assert.equal(original.source, path.resolve('original.ts'));
  assert.equal(original.line, 9);
  assert.equal(original.column, 0);
});

test('ignores the source-map marker in the CoffeeScript compiler', () => {
  const source = path.resolve('node_modules/coffeescript/lib/coffeescript/coffeescript.js');
  install({
    handleUncaughtExceptions: false,
    retrieveFile(file) {
      return file === source ? '//# sourceMappingURL=data:application/json;base64,abc' : null;
    }
  });

  assert.equal(retrieveSourceMap(source), null);
});
