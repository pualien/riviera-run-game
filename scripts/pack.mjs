import { createHash } from 'node:crypto'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const folder = process.argv[2] || 'dist'
const hash = data => createHash('sha256').update(data).digest('hex')
const worker = await readFile(new URL('./worker.js', import.meta.url), 'utf8')
const files = []
for (const path of (await readdir(folder, { recursive: true, withFileTypes: true })).sort((a,b) => a.name.localeCompare(b.name))) {
  if (!path.isFile() || /(\.map|^sw\.js|^pack\.json|\.sculta|\.DS_Store)$/.test(path.name)) continue
  const name = join(path.parentPath, path.name)
  const data = await readFile(name)
  files.push({ url: '/' + name.slice(join(folder, '/').length).replaceAll('\\', '/'), bytes: data.length, hash: hash(data) })
}
files.sort((a,b) => a.url.localeCompare(b.url))
if (!files.some(f => f.url === '/index.html')) throw new Error('Empty application shell')
const pack = { id: hash(JSON.stringify(files) + worker).slice(0,16), bytes: files.reduce((n,f) => n + f.bytes, 0), files }
await writeFile(join(folder, 'pack.json'), JSON.stringify(pack, null, 2))
await writeFile(join(folder, 'sw.js'), 'const pack = ' + JSON.stringify(pack) + '\n' + worker)
console.log('District', pack.id, files.length, 'files,', pack.bytes, 'bytes before compression')
