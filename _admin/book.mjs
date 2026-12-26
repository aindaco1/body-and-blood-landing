import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {isDeepStrictEqual as same} from 'node:util';
import {parse,parseDocument,stringify} from 'yaml';

// Reuse the existing file schema throughout the side-by-side review.
export const fields=parse(readFileSync('.pages.yml','utf8')).content.find(f=>f.path==='_data/book.yml').fields;
const selected=new Set(fields.map(f=>f.name));
export const fixed=['authors','praise'];
export function check(ok,message='Check the book fields.',status=422){
  if(!ok)throw Object.assign(new Error(message),{status});
}
export function book(source=readFileSync('_data/book.yml','utf8')){
  const doc=parseDocument(source);
  check(!doc.errors.length,'Check the book source.');
  const data=doc.toJS({maxAliasCount:0});
  const values=Object.fromEntries(Object.entries(data).filter(([key])=>selected.has(key)));
  const sha=createHash('sha256').update(source).digest('hex');
  return {source,doc,values,sha};
}

function validate(f,value,path){
  const error='Check '+(f.label||'book fields')+'.';
  if(f.list){
    check(Array.isArray(value)&&value.length>=1&&value.length<=80,error);
    return value.map((item,n)=>validate({...f,list:false},item,path+'.'+n));
  }
  if(f.fields){
    check(value&&typeof value==='object'&&!Array.isArray(value),error);
    check(Object.keys(value).every(k=>f.fields.some(child=>child.name===k)),error);
    const next={};
    for(const child of f.fields){
      const key=child.name;
      if(/^podcasts\.\d+$/.test(path)&&['date','duration'].includes(key)&&!value[key])continue;
      next[key]=validate(child,value[key],path?path+'.'+key:key);
    }
    return next;
  }
  check(typeof value==='string'&&value.trim()&&value.length<=3000,error);
  check(!/[<>\x00-\x1f]|\{[{%#]|\]\(|\*\*|\.pdf\b/i.test(value),'Use one paragraph of plain text per field.');
  if(f.name==='url'){
    let url,decoded;
    try{url=new URL(value);decoded=decodeURIComponent(url.href);}catch{check(false,'Enter a public HTTPS link.');}
    check(url?.protocol==='https:'&&!url.username&&!url.password&&!/[\s"\\]/.test(value)&&
      !/\.pdf\b/i.test(decoded),'Enter a public HTTPS link.');
  }
  if(f.name==='youtube_id')check(/^[\w-]{11}$/.test(value),'Use the 11-character YouTube ID.');
  return value;
}

export function revise(row,input){
  const values=validate({fields},input,'');
  for(const key of fixed)check(same(row.values[key],values[key]),'Keep the author order and sourced praise unchanged.');
  if(same(row.values,values))return row.source;
  // Preserve untouched blocks, source-owned metadata, quoting and future keys.
  const changes=[];
  for(const [key,value] of Object.entries(values)){
    if(same(row.values[key],value))continue;
    const [start,end]=row.doc.get(key,true).range;
    const indent=start-row.source.lastIndexOf('\n',start)-1;
    let text=stringify(value,{lineWidth:0,defaultStringType:'QUOTE_DOUBLE',defaultKeyType:'PLAIN'})
      .trimEnd().replaceAll('\n','\n'+' '.repeat(indent));
    if(row.source[end-1]==='\n')text+='\n';
    changes.push({start,end,text});
  }
  let source=row.source;
  for(const {start,end,text} of changes.sort((a,b)=>b.start-a.start))source=source.slice(0,start)+text+source.slice(end);
  check(same(parse(source),{...row.doc.toJS(),...values}),'This change needs a source review.');
  return source;
}
