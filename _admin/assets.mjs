import {cp,readFile,writeFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {book} from './book.mjs';
import {loginAssets} from './login-build.mjs';
const out='_site/admin';
const read=path=>readFile(path,'utf8');
const {sha,values,doc}=book();
const pageFor=await loginAssets('_site');
await writeFile('_site/assets/book.json',JSON.stringify({sha,values,publisher_url:doc.get('publisher_url')}));
await cp('_admin/editor.css',out+'/editor.css');
const shell=(await read('_admin/index.html')).replace('<span class="local">Local review</span>',
  '<button class="local" data-account>Account</button>').replaceAll('="/editor.', '="/admin/editor.');
await pageFor('',shell);
await build({stdin:{contents:(await read('_admin/editor.js')).replaceAll("from '/shell/","from './_includes/dust-wave-platform/packages/admin-shell/src/").replace("from './dates.js'","from './_admin/dates.js'"),resolveDir:process.cwd()},
  bundle:true,platform:'browser',external:['/admin/liquid.js','/admin/dashboard.js'],outfile:out+'/editor.js',format:'esm'});
await build({entryPoints:['_admin/liquid.js'],bundle:true,platform:'browser',outfile:out+'/liquid.js',format:'esm'});
const layout=(await read('_layouts/default.html')).replace(/^---[\s\S]*?---/,'')
  .replace('{% include head.html %}','<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/assets/css/main.css">')
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
const page=(await read('index.html')).replace(/^---[\s\S]*?---/,'');
await writeFile(out+'/template.json',JSON.stringify(layout.replace('{{ content }}',()=>page)));
