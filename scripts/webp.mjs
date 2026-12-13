import {execFileSync} from 'node:child_process'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

// Use a file for the intermediate PNG. Piping large PNGs to cwebp over
// execFileSync's stdin can stall on macOS.
export function encodeWebp(out,args,bytes){
  const dir=bytes&&mkdtempSync(join(tmpdir(),'ferry-texture-'))
  try{
    if(dir){
      const path=join(dir,'image.png')
      writeFileSync(path,bytes)
      args=[...args,path]
    }
    execFileSync('cwebp',['-quiet',...args,'-o',out])
  }finally{
    if(dir)rmSync(dir,{recursive:true,force:true})
  }
}
