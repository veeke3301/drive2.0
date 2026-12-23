import {build} from 'esbuild'
import {readFileSync as read, writeFileSync as write, mkdirSync} from 'node:fs'
const entry=process.argv[2]||'src/main.js'
const bundle=await build({entryPoints:[entry],bundle:true,format:'iife',minify:true,write:false,loader:{'.ogg':'dataurl','.hdr':'dataurl','.webp':'dataurl','.woff2':'dataurl'},target:'es2022',outdir:'dist'})
mkdirSync('dist',{recursive:true})
const html=read('index.html','utf-8').replace('/*STYLE*/',()=>bundle.outputFiles.find(x=>x.path.endsWith('.css'))?.text||'')
.replace('/*GAME*/',()=>bundle.outputFiles.find(x=>x.path.endsWith('.js')).text.replace(/<\/script/gi,'<\\/script'))
write('dist/Drive2.html',html.replace('</body>',()=>'<template id="credits">'+read('NOTICE.txt','utf8').replaceAll('&','&amp;').replaceAll('<','&lt;')+'</template></body>'))
