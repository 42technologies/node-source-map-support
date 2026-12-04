const { SourceMapConsumer } = require('source-map-sync');
const { parseSourceMapInput } = require('source-map-sync/lib/util');

let backend;

function loadBackend() {
  if (typeof WebAssembly === 'undefined' || typeof FinalizationRegistry === 'undefined') return null;
  try {
    const bytes = require('fs').readFileSync(require.resolve('source-map-wasm/lib/mappings.wasm'));
    const binary = new WebAssembly.Module(bytes);
    const env = {};
    for (const { name } of WebAssembly.Module.imports(binary)) env[name] = function () {};
    let position;
    env.mapping_callback = (generatedLine, generatedColumn, hasLastColumn, lastColumn, hasOriginal,
      source, line, column, hasName, name) => {
      position = { generatedLine, source: hasOriginal ? source : null, line, column, name: hasName ? name : null };
    };

    const wasm = new WebAssembly.Instance(binary, { env }).exports;
    const allocated = new FinalizationRegistry(pointer => wasm.free_mappings(pointer));
    return {
      parse(mappings, consumer) {
        const bytes = Buffer.from(mappings);
        const buffer = wasm.allocate_mappings(bytes.length) >>> 0;
        new Uint8Array(wasm.memory.buffer, buffer, bytes.length).set(bytes);

        const pointer = wasm.parse_mappings(buffer);
        if (pointer) allocated.register(consumer, pointer);
        return pointer;
      },
      lookup(pointer, line, column, bias) {
        position = null;
        wasm.original_location_for(pointer, line, column, bias);
        return position;
      }
    };
  } catch {
    return null;
  }
}

function fitsUint32(value) {
  return Number.isInteger(value) && value >= 0 && value <= 0xffffffff;
}

module.exports = function createSourceMapConsumer(input) {
  const map = typeof input === 'string' ? parseSourceMapInput(input) : input;
  const consumer = new SourceMapConsumer(map);
  if (map.sections != null || typeof map.mappings !== 'string') return consumer;

  if (backend === undefined) backend = loadBackend();
  if (!backend) return consumer;

  const pointer = backend.parse(map.mappings, consumer);
  if (!pointer) return consumer;

  const sources = consumer.sources;
  const names = (map.names || []).map(String);
  const originalPositionFor = consumer.originalPositionFor;
  consumer.originalPositionFor = function (position) {
    const line = position.line - 1;
    const column = position.column;
    const bias = position.bias === undefined ? SourceMapConsumer.GREATEST_LOWER_BOUND : position.bias;
    if (!Number.isInteger(position.line) || !fitsUint32(line) || !fitsUint32(column) ||
        (bias !== SourceMapConsumer.GREATEST_LOWER_BOUND && bias !== SourceMapConsumer.LEAST_UPPER_BOUND)) {
      return originalPositionFor.call(this, position);
    }

    const mapping = backend.lookup(pointer, line, column, bias);
    if (!mapping || mapping.generatedLine !== line || mapping.source === null) {
      return { source: null, line: null, column: null, name: null };
    }
    if (mapping.source >= sources.length || (mapping.name !== null && mapping.name >= names.length)) {
      return originalPositionFor.call(this, position);
    }
    return {
      source: sources[mapping.source],
      line: mapping.line + 1,
      column: mapping.column,
      name: mapping.name === null ? null : names[mapping.name]
    };
  };
  return consumer;
};
