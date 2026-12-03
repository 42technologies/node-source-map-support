const CoffeeScript = require('coffeescript');

module.exports = {
  process(source, filename) {
    const { js, v3SourceMap } = CoffeeScript.compile(source, { bare: true, filename, sourceMap: true });
    return { code: js, map: v3SourceMap };
  }
};
