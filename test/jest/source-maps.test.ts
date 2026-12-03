const { describe, expect, test } = require('@jest/globals');

const typeScriptError: Error = require('./typescript-frame.ts');
const coffeeScriptError: Error = require('./coffee-frame.coffee');

describe('Jest source maps', () => {
  test('reports the original TypeScript position', () => {
    expect(typeScriptError.stack?.split('\n')[1]).toMatch(/typescript-frame\.ts:6:18\)?$/);
  });

  test('reports the original CoffeeScript position', () => {
    expect(coffeeScriptError.stack?.split('\n')[1]).toMatch(/coffee-frame\.coffee:3:18\)?$/);
  });
});
