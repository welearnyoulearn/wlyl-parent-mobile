const fs = require('node:fs')
const path = require('node:path')
const Module = require('node:module')
const babel = require('@babel/core')
let network
module.exports = function compile(relative, overrides = {}) {
  const filename = path.resolve(__dirname, '..', relative)
  const { code } = babel.transformSync(fs.readFileSync(filename, 'utf8'), {
    filename, configFile: false, babelrc: false,
    presets: [['@babel/preset-typescript', { allExtensions: true }]],
    plugins: ['@babel/plugin-transform-modules-commonjs'],
  })
  const mod = new Module(filename, module)
  mod.filename = filename
  mod.paths = Module._nodeModulePaths(path.dirname(filename))
  mod.require = name => {
    if (Object.hasOwn(overrides, name)) return overrides[name]
    // The network module has no dependencies of its own, so tests always use the real one.
    if (name === './network' || name === '@/lib/network') return network ??= compile('src/lib/network.ts')
    return require(name)
  }
  mod._compile(code, filename)
  return mod.exports
}
