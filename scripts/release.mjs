import {createHash} from 'node:crypto'
import {readFile,mkdir,copyFile,writeFile,stat} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
const {version}=JSON.parse(await readFile('package.json','utf8'))
// Study builds are content-addressed to keep the M3 release intact.
const study=['intersection','harbor'].find(name=>process.argv.includes('--'+name))
const name=study??{'0.1.2':'m1-pp','0.2.0':'m2','0.3.0':'m3','0.8.0':'m8','0.9.0':'m9'}[version]
if(!name)throw Error('Unknown release')
const dir='docs/'+name
await Promise.all([mkdir(dir,{recursive:true}),mkdir('releases',{recursive:true})])
const hash=data=>createHash('sha256').update(data).digest('hex')
const pack=JSON.parse(await readFile('dist/pack.json','utf8'))
const zip='releases/last-ferry-'+name+'-'+(study?pack.id.slice(0,8):version)+'.zip'
execFileSync('zip',['-q','-r','-FS','../'+zip,'.'],{cwd:'dist'})
execFileSync('unzip',['-tq',zip])
for(const item of pack.files){
  const bytes=execFileSync('unzip',['-p',zip,item.url.slice(1)],{maxBuffer:12e6})
  if(bytes.length!==item.bytes||hash(bytes)!==item.hash)throw Error(item.url)
}
await copyFile('dist/pack.json',dir+'/pack.json')
const report={version,id:pack.id,zip,bytes:(await stat(zip)).size,sha256:hash(await readFile(zip)),verified:pack.files.length}
await writeFile(dir+'/release.json',JSON.stringify(report,null,2))
console.log(report)
