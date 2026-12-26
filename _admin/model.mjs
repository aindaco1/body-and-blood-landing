import {dateInput} from './dates.js';
import fields from './fields.json' with {type:'json'};
export {fields};
export const fixed=['authors','praise'];
export function check(ok,message='Check the book fields.',status=422){
  if(!ok)throw Object.assign(new Error(message),{status});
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
  if(f.type==='date')check(dateInput(value),'Choose a valid calendar date.');
  if(f.name==='url'){
    let url,decoded;
    try{url=new URL(value);decoded=decodeURIComponent(url.href);}catch{check(false,'Enter a public HTTPS link.');}
    check(url?.protocol==='https:'&&!url.username&&!url.password&&!/[\s"\\]/.test(value)&&
      !/\.pdf\b/i.test(decoded),'Enter a public HTTPS link.');
  }
  if(f.name==='youtube_id')check(/^[\w-]{11}$/.test(value),'Use the 11-character YouTube ID.');
  return value;
}

export function validateBook(input,base){
  const values=validate({fields},input,'');
  for(const key of fixed)check(JSON.stringify(base[key])===JSON.stringify(values[key]),'Keep the author order and sourced praise unchanged.');
  return values;
}
