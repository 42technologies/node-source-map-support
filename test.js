const assert = require('node:assert/strict');
const test = require('node:test');
const path = require('node:path');
const { install, mapSourcePosition, retrieveSourceMap } = require('./source-map-support');

test('maps a generated position synchronously with WebAssembly', t => {
  const instantiate = t.mock.method(WebAssembly, 'Instance');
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
          sourceRoot: '../sources',
          names: ['originalFunction'],
          mappings: ';AAQAA,C'
        }
      };
    }
  });

  const original = mapSourcePosition({ source, line: 2, column: 0 });
  assert.deepEqual(original, { source: path.resolve('../sources/original.ts'), line: 9, column: 0, name: 'originalFunction' });
  const generated = { source, line: 2, column: 1 };
  assert.deepEqual(mapSourcePosition(generated), generated);
  assert.equal(instantiate.mock.callCount(), 1);
});

test('maps a generated position in an indexed source map', () => {
  const source = path.resolve('indexed.js');
  install({
    handleUncaughtExceptions: false,
    retrieveSourceMap(file) {
      if (file !== source) return null;
      return {
        url: file,
        map: {
          version: 3,
          sections: [{
            offset: { line: 1, column: 0 },
            map: { version: 3, sources: ['original.ts'], names: [], mappings: 'AAQA' }
          }]
        }
      };
    }
  });

  assert.deepEqual(mapSourcePosition({ source, line: 2, column: 1 }), {
    source: path.resolve('original.ts'), line: 9, column: 0, name: null
  });
});

const map = JSON.stringify({ version: 3, sources: [], names: [], mappings: '' });
const mapURL = 'data:application/json;base64,' + Buffer.from(map).toString('base64');
const template = 'const marker = `//# sourceMappingURL=data:application/json;base64,${encoded}`;';

const directive = '//# sourceMappingURL=' + mapURL;
const directiveCases = [
  ['reads a trailing directive before a sourceURL comment',
    template + '\n' + directive + '\n//# sourceURL=generated.js\n', map],
  ['stops scanning at code that contains a directive template',
    directive + '\n' + template, null],
  ['ignores a directive inside a multiline template',
    'const marker = `\n' + directive + '\n//`;', null],
  ['ignores a directive inside a block comment',
    '/*\n' + directive + '\n// */', null],
  ['skips a trailing block directive',
    'const value = 1;\n/*# sourceMappingURL=' + mapURL + ' */', null]
];

for (const [index, [name, contents, expected]] of directiveCases.entries()) {
  test(name, () => {
    const source = path.resolve('source-map-directives-' + index + '.js');
    install({
      handleUncaughtExceptions: false,
      retrieveFile(file) {
        return file === source ? contents : null;
      }
    });

    assert.equal(retrieveSourceMap(source)?.map ?? null, expected);
  });
}
