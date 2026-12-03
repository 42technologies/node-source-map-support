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

const map = JSON.stringify({ version: 3, sources: [], names: [], mappings: '' });
const mapURL = 'data:application/json;base64,' + Buffer.from(map).toString('base64');
const template = 'const marker = `//# sourceMappingURL=data:application/json;base64,${encoded}`;';

const directiveCases = [
  ['ignores a source-map marker in a template', template, null],
  ['reads a line comment after a template', template + '\n//# sourceMappingURL=' + mapURL, map],
  ['uses the last real directive when a template follows a block comment',
    '//# sourceMappingURL=missing.js.map\n/*# sourceMappingURL=' + mapURL + ' */\n' + template, map],
  ['ignores invalid JavaScript without masking its syntax error', 'const = ;\n//# sourceMappingURL=' + mapURL, null]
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
