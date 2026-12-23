// Loads named src modules outside a browser: loadModule('state', 'similar-problems').
const vm = require('node:vm');
const { buildSync } = require('esbuild');
module.exports = (...names) => {
  const contents = names.map((n) => `export * from './src/${n}.js';`).join('\n');
  const result = buildSync({
    stdin: { contents, resolveDir: process.cwd() },
    bundle: true,
    format: 'cjs',
    write: false,
  });
  const window = {},
    storage = { getItem: () => null, setItem() {}, removeItem() {} };
  const scope = {
    window,
    module: { exports: {} },
    location: { host: '' },
    localStorage: storage,
    sessionStorage: storage,
    console,
  };
  vm.runInNewContext(result.outputFiles[0].text, scope);
  return scope.module.exports;
};
