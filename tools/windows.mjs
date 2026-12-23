import {copyFileSync,mkdirSync,renameSync,rmSync,writeFileSync,readFileSync,existsSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
const name='electron-v42.11.18-win32-x64.zip',zip='dist/'+name
const root='dist/Drive2',app=root+'/resources/app/'
if(!existsSync(zip))execFileSync('curl',['-fLsS','--retry','2','-o',zip,'https://github.com/electron/electron/releases/download/v42.11.18/'+name])
if(createHash('sha256').update(readFileSync(zip)).digest('hex')!=='95db2e9cdbe61d292f28ba42e863518b605115a79e6aebb3c21d5a99b28f35ba')throw Error('Electron checksum mismatch')
rmSync(root,{recursive:true,force:true})
mkdirSync(root,{recursive:true})
if(process.platform==='win32')execFileSync('tar',['-xf',zip,'-C',root])
else execFileSync('unzip',['-q',zip,'-d',root])
renameSync(root+'/electron.exe',root+'/Drive2.exe')
rmSync(root+'/resources/default_app.asar',{force:true})
mkdirSync(app,{recursive:true})
for(const file of ['desktop.cjs','preload.cjs','dist/Drive2.html','NOTICE.txt'])copyFileSync(file,app+file.split('/').pop())
writeFileSync(app+'package.json',JSON.stringify({name:'drive2',productName:'DRIVE 2.0',version:'0.1.0',main:'desktop.cjs'}))
copyFileSync('README.md',root+'/README.md')
