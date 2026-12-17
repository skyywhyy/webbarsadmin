const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const ts = require('typescript')
const code = ts.transpileModule(fs.readFileSync('src/shared/api/client.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
let respond
const exportsObject = {}
vm.runInNewContext(code, { exports: exportsObject, Headers, FormData, Response, sessionStorage: { getItem: () => null, removeItem() {} }, window: { location: { assign() {} } }, fetch: (...args) => respond(...args) })
const { request } = exportsObject
async function run() {
  respond = async () => new Response(JSON.stringify({ detail: 'Not Found' }), { status: 404, headers: { 'content-type': 'application/json' } })
  await assert.rejects(request('/employees?page=1'), error => error.message === 'HTTP 404 · /api/employees · Not Found')
  respond = async () => new Response('<html>error</html>', { status: 502, headers: { 'content-type': 'text/html' } })
  await assert.rejects(request('/rag/jobs'), error => error.message === 'HTTP 502 · /api/rag/jobs')
  respond = async () => { throw new TypeError('Failed to fetch') }
  await assert.rejects(request('/analytics/requests'), error => error.status === 0 && error.message.includes('Нет соединения'))
  respond = async () => new Response('invalid', { status: 200 })
  await assert.rejects(request('/employees'), error => error.message.includes('Некорректный JSON'))
  console.log('PASS: HTTP details, HTML fallback, network failure, invalid JSON')
}
run().catch(error => { console.error(error); process.exitCode = 1 })
