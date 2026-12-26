import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {isDeepStrictEqual as same} from 'node:util';
import {parse,parseDocument,stringify} from 'yaml';

import {check,fields,validateBook} from './model.mjs';
export {check,fields,fixed} from './model.mjs';
const selected=new Set(fields.map(f=>f.name));
export function book(source=readFileSync('_data/book.yml','utf8')){
  const doc=parseDocument(source);
  check(!doc.errors.length,'Check the book source.');
  const data=doc.toJS({maxAliasCount:0});
  const values=Object.fromEntries(Object.entries(data).filter(([key])=>selected.has(key)));
  const sha=createHash('sha256').update(source).digest('hex');
  return {source,doc,values,sha};
}

export function revise(row,input){
  const values=validateBook(input,row.values);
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
