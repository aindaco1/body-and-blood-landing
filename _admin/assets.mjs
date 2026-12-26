import {cp,mkdir,readFile,writeFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {book} from './book.mjs';
import {loginAssets} from './login-build.mjs';
const out='.wrangler/book-assets';
const read=path=>readFile(path,'utf8');
const {sha,values,doc}=book();
await mkdir(out,{recursive:true});
await loginAssets('_site',false);
await loginAssets(out,true);
await writeFile('_site/assets/book.json',JSON.stringify({sha,values,publisher_url:doc.get('publisher_url')}));
for(const file of ['editor.css','dates.js'])await cp('_admin/'+file,out+'/'+file);
for(const folder of ['css','fonts','media'])await cp('_site/assets/'+folder,out+'/assets/'+folder,{recursive:true});
const shell=(await read('_admin/index.html')).replace('<span class="local">Local review</span>',
  '<button class="local" data-account>Account</button>').replace('src="/editor.js"','src="/editor.js"');
await writeFile(out+'/book.html',shell);
await build({stdin:{contents:(await read('_admin/editor.js')).replaceAll("from '/shell/","from './_includes/dust-wave-platform/packages/admin-shell/src/").replace("from './dates.js'","from './_admin/dates.js'"),resolveDir:process.cwd()},
  bundle:true,platform:'browser',external:['/liquid.js'],outfile:out+'/editor.js',format:'esm'});
await build({entryPoints:['_admin/liquid.js'],bundle:true,platform:'browser',outfile:out+'/liquid.js',format:'esm'});
const layout=(await read('_layouts/default.html')).replace(/^---[\s\S]*?---/,'')
  .replace('{% include head.html %}','<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/assets/css/main.css">')
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
const page=(await read('index.html')).replace(/^---[\s\S]*?---/,'');
await writeFile(out+'/template.json',JSON.stringify(layout.replace('{{ content }}',()=>page)));
