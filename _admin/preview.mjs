import {createServer} from 'node:http';
import {execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,renameSync,writeFileSync} from 'node:fs';
import {cp,mkdtemp,readFile,realpath,rm,writeFile} from 'node:fs/promises';
import {homedir,tmpdir} from 'node:os';
import {join,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {book,check,fields,fixed,revise} from './book.mjs';

async function render(source){
  const root=await realpath(await mkdtemp(join(tmpdir(),'book-preview-')));
  try{
    for(const path of ['_layouts','_includes/head.html','index.html'])await cp(path,join(root,path),{recursive:true});
    mkdirSync(join(root,'_data'));
    await writeFile(join(root,'_data/book.yml'),source);
    execFileSync('bundle',['exec','jekyll','build','--quiet','--config','_config.yml',
      '--source',root,'--destination',join(root,'_site')],{stdio:'pipe',timeout:30000});
    const html=await readFile(join(root,'_site/index.html'),'utf8');
    return html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<(a|button)\b/gi,'<$1 inert');
  }finally{await rm(root,{recursive:true,force:true});}
}

const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2',
  '.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg'};
const shell='_includes/dust-wave-platform/packages/admin-shell/src/';
function asset(path){
  if(path==='/')return '_admin/index.html';
  if(['/editor.css','/editor.js','/dates.js'].includes(path))return '_admin'+path;
  if(/^\/shell\/(tabs|dirty-controls|unsaved-changes|editor-codec|video-field)(-browser)?\.js$/.test(path))return shell+path.slice(7);
  if(/^\/assets\/(media|css|fonts)\/[a-z0-9_-]+\.(webp|jpg|svg|css|woff2)$/.test(path))return '_site'+path;
}

export async function serve(port=18816,dir=join(homedir(),'.cache/dust-wave/body-and-blood')){
  mkdirSync(dir,{recursive:true,mode:0o700});
  const file=join(dir,'draft.json');
  const nonce=randomUUID();
  let origin;
  const server=createServer(async(req,res)=>{
    const json=(data,code=200)=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(data));};
    res.setHeader('Cache-Control','private, no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'");
    try{
      check('http://'+req.headers.host===origin,'Local access only.',403);
      const path=new URL(req.url,origin).pathname;
      const target=asset(path);
      if(req.method==='GET'&&target){
        const data=await readFile(target).catch(()=>null);
        check(data,'File not found.',404);
        res.setHeader('Content-Type',mime[extname(target)]+'; charset=utf-8');
        return res.end(data);
      }
      const open=req.method==='GET'&&path==='/open';
      check(open||(req.method==='POST'&&['/preview','/save','/discard','/export'].includes(path)),'Unknown action.',404);
      let input;
      if(!open){
        check(req.headers.origin===origin&&req.headers['x-editor-session']===nonce&&req.headers['content-type']==='application/json','Reopen the local editor.',403);
        let raw='';
        req.setEncoding('utf8');
        for await(const chunk of req){raw+=chunk;check(raw.length<=65536,'Draft too large.',413);}
        try{input=JSON.parse(raw);}catch{check(false,'Invalid request.',400);}
      }
      const row=book();
      const saved=existsSync(file)?JSON.parse(readFileSync(file,'utf8')):{revision:null};
      const state=draft=>({nonce,fields,fixed,sha:row.sha,revision:draft.revision,draft:!!draft.values,
        stale:!!draft.values&&draft.sha!==row.sha,values:draft.values??row.values});
      if(open)return json(state(saved));
      check(input?.revision===saved.revision&&input.sha===row.sha&&(!state(saved).stale||path==='/discard'),
        'The book or draft changed. Copy your edits and reload.',409);
      const source=path==='/discard'?row.source:revise(row,input.values);
      if(path==='/preview')return json({html:await render(source)});
      if(path==='/export'){
        check(saved.values&&source===revise(row,saved.values),'Save the draft before exporting.');
        return json({source});
      }
      const next={revision:randomUUID(),sha:row.sha,values:source===row.source?null:book(source).values};
      writeFileSync(file+'.tmp',JSON.stringify(next),{mode:0o600});
      renameSync(file+'.tmp',file);
      json(state(next));
    }catch(e){json({message:e.status?e.message:'Could not render this book draft.'},e.status||500);}
  });
  await new Promise((resolve,reject)=>server.once('error',reject).listen(port,'127.0.0.1',resolve));
  origin='http://127.0.0.1:'+server.address().port;
  return {origin,close:()=>server.close()};
}
if(import.meta.url===pathToFileURL(process.argv[1]).href)console.log('Book editor', (await serve()).origin);
