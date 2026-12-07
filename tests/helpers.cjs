const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

if (!require.extensions['.ts']) {
  require.extensions['.ts'] = function loadTs(module, filename) {
    const source = fs.readFileSync(filename, 'utf8')
    const output = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
        moduleResolution: ts.ModuleResolutionKind.NodeJs,
      },
      fileName: filename,
    }).outputText
    const load = module.require.bind(module)
    module.require = (id) => load(id.startsWith('@/') ? path.resolve(__dirname, '..', id.slice(2)) : id)
    module._compile(output, filename)
  }
}
