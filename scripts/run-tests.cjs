/* eslint-disable @typescript-eslint/no-require-imports */// Tiny test runner: runs every src/**/*.test.ts with Node's built-in test tool.
// It turns our TypeScript into JavaScript on the fly, so nothing extra needs installing.
const fs = require("fs")
const path = require("path")
const Module = require("module")
const ts = require("typescript")

const src = path.join(__dirname, "..", "src")
require.extensions[".ts"] = (mod, file) => {
  const out = ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
  mod._compile(out.outputText, file)
}
const resolve = Module._resolveFilename
Module._resolveFilename = function (request, ...rest) {
  if (request.startsWith("@/")) request = path.join(src, request.slice(2))
  return resolve.call(this, request, ...rest)
}

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]))
for (const f of walk(src).filter((f) => f.endsWith(".test.ts"))) require(f)
