import {syncVideoField} from '/shell/video-field.js';
import {dateInput,dateLabel} from './dates.js';
import {mountAccessibleTabs} from '/shell/tabs.js';
import {mountUnsavedChangesGuard} from '/shell/unsaved-changes.js';
import {setDirtyButtonState} from '/shell/dirty-controls.js';
import {escapeEditorAttribute as escape} from '/shell/editor-codec.js';

const hosted=location.hostname!=='127.0.0.1';
const request=hosted?(await import('/admin/dashboard.js')).dashboard.fetch:fetch;
const $=s=>document.querySelector(s);
const tabs={
  intro:['Introduction','About the book','about','The first paragraph appears in larger type. Each paragraph is plain text.'],
  details:['Book details','Book details','book-title','The artwork, hero title, publisher, ISBN and footer are managed in the source. Author order is fixed.'],
  praise:['Praise','Endorsements','praise-title','The three published endorsements and their credits are read-only.'],
  excerpt:['Excerpt','Featured excerpt','read','Use the public CrimeReads article link.'],
  reading:['Reading','Related essays','read','Keep the essays in series order.'],
  podcasts:['Listening','Podcasts & audio','read','Put the newest item first. Leave unverified dates and durations blank.'],
  film:['Film','Book trailer','film','Keep the billing order and all sound attributions. Paste the YouTube link or enter the video ID.'],
  retailers:['Retailers','Purchase links','buy','Use a secure link to each store’s book page.']
};
const labels={'intro.eyebrow':'Section label','intro.title':'Heading','intro.paragraphs':'Paragraph','description':'Search & social description'};
const esc=x=>escape(String(x??''));
let row,values,active='intro',busy=false;
const locate=path=>path.split('.').reduce((obj,key)=>obj?.[key],values);
const dirty=()=>!!row&&JSON.stringify(values)!==JSON.stringify(row.values);
const groups=new Map();
const guard=mountUnsavedChangesGuard({hasUnsavedChanges:dirty});
function state(){
  if(!row)return;
  $('#state').textContent=row.locked?(row.state==='queued'?'Queued for publication':'Deploying · reload to check'):row.state==='rejected'?'Review and save again':row.stale?'Source changed':dirty()?'Unsaved edits':row.draft?(hosted?'Draft saved':'Local draft'):'Up to date';
  setDirtyButtonState($('#save'),dirty()||row.state==='rejected','Save draft','Save draft',{forceDisabled:busy||row.stale||row.locked});
  $('#undo').disabled=!dirty()||busy;
  $('#discard').hidden=!row.draft;
  $('#export').hidden=hosted||!row.draft||dirty()||row.stale;
  $('#preview').disabled=row.stale||busy||row.locked;
  $('#work').inert=busy||!!row.locked;
}
async function action(op,done,token){
  if(busy)return;
  if(['save','preview','export'].includes(op)){
    const invalid=$('#panels input:invalid');
    if(invalid){
      $('#'+invalid.closest('[role=tabpanel]').getAttribute('aria-labelledby')).click();
      if(invalid.closest('details'))invalid.closest('details').open=true;
      invalid.reportValidity();return;
    }
  }
  busy=true;state();$('#error').textContent='';
  try{
    const res=await request((hosted?'/api/book/':'/')+op,op==='open'?{}:{method:'POST',
      headers:{'Content-Type':'application/json',...(hosted?{}:{'X-Editor-Session':row.nonce})},
      body:JSON.stringify({sha:row.sha,revision:row.revision,values,token})});
    const result=await res.json();
    if(!res.ok)throw Error(result.message);
    await done(result);
  }catch(e){$('#error').textContent=e.message;$('#error').scrollIntoView({block:'center'});}
  finally{busy=false;state();}
}

function caption(value,index){
  return esc(value?.name||value?.title||value?.role||'Entry '+(index+1));
}
function field(f,path){
  const value=locate(path);
  const label=esc(labels[path]||f.label);
  const locked=row.fixed.includes(path.split('.')[0]);
  if(f.list){
    groups.set(path,f);
    const controls=i=>locked?'':`<div class="row"><button aria-label="Move up · ${label} ${i+1}" data-move="${i}" data-list="${path}" ${i?'':'disabled'}>↑ Move up</button>
      <button aria-label="Remove · ${label} ${i+1}" data-remove="${i}" data-list="${path}" ${value.length===1?'disabled':''}>Remove</button></div>`;
    const items=value.map((v,i)=>{
      const item=field({...f,list:false,label:label+' '+(i+1)},path+'.'+i);
      if(!f.fields)return `<div class="entry">${item}${controls(i)}</div>`;
      return `<details data-entry="${path}.${i}" ${i===0?'open':''}><summary>${caption(v,i)}</summary>
        <div class="group">${item}${controls(i)}</div></details>`;
    }).join('');
    const title=path.includes('film.')||path==='authors'?`<p class="listtitle">${label}</p>`:'';
    return title+items+(locked?'':`<button class="add" data-add="${path}">＋ Add ${path==='intro.paragraphs'?'paragraph':'entry'}</button>`);
  }
  if(f.fields)return f.fields.map(child=>field(child,path+'.'+child.name)).join('');
  const attr=`data-key="${path}" ${locked?'readonly':''}`;
  if(f.name==='youtube_id')return `<div class="video-field">
    <label class="field"><span>YouTube link or ID</span>
    <input type="text" ${attr} value="${esc(value)}" spellcheck="false" autocapitalize="off" required></label>
    <a data-video-preview hidden target="_blank" rel="noopener noreferrer">Preview trailer on YouTube ↗</a></div>`;
  if(f.name==='duration')return `<label class="field"><span>Duration (minutes:seconds or hours:minutes:seconds)</span>
    <input type="text" ${attr} placeholder="4:12" value="${esc(value)}"></label>`;
  const control=f.type==='text'?`<textarea rows="2" ${attr}>${esc(value)}</textarea>`:
    `<input type="${f.type==='date'?'date':f.name==='url'?'url':'text'}" ${attr} value="${esc(f.type==='date'?dateInput(value):value)}">`;
  return `<label class="field"><span>${label==='Url'?'URL':label}</span>${control}</label>`;
}
function draw(key){
  const form=$('#panel-'+key);
  const fields=row.fields.filter(f=>key==='details'?!Object.hasOwn(tabs,f.name):f.name===key);
  form.innerHTML=`<h2>${tabs[key][1]}</h2>`+fields.map(f=>field(f,f.name)).join('');
  if(key==='film'){
    const video=$('[data-key="film.youtube_id"]');
    video.oninput=()=>syncVideoField(video,$('[data-video-preview]'),'youtube','Use a YouTube link or an 11-character ID.');
    video.oninput();
  }
}
function card(){
  const cover='<img class="cover" src="/assets/media/book-cover.webp" alt="Body and Blood cover">';
  const kicker=t=>`<span class="kicker">${esc(t)}</span>`;
  const heading=t=>`<h3>${esc(t)}</h3>`;
  const copy=t=>`<p>${esc(t)}</p>`;
  const index=Number($('#panel-'+active+' details[open]')?.dataset.entry.split('.').at(-1)||0);
  const v=values[active],item=Array.isArray(v)?v[index]||v[0]:v;
  let html='';
  switch(active){
    case 'intro':html=cover+kicker(v.eyebrow)+heading(v.title)+v.paragraphs.map((p,i)=>i?copy(p):`<p class="lead">${esc(p)}</p>`).join('');break;
    case 'details':html=cover+kicker(values.publication_label)+heading(values.title)+copy(values.subtitle)+copy(values.authors.map(a=>a.name).join(' · '))+copy(values.description);break;
    case 'praise':html=kicker('Early praise')+`<div class="mark">“</div><p class="quote">${esc(item.quote)}</p>`+copy(item.name)+`<p class="credit">Author of <i>${esc(item.credit.replace(/^Author of /,''))}</i></p>`;break;
    case 'excerpt':html=kicker(v.publication)+heading(v.title)+copy(v.subtitle)+copy(v.description)+copy(v.date);break;
    case 'reading':html=kicker(item.label)+heading(item.title)+copy(item.author);break;
    case 'podcasts':html=kicker(item.label)+heading(item.title)+copy([item.date,item.duration].filter(Boolean).join(' · '))+copy(item.description)+copy(item.link_label+' ↗');break;
    case 'film':html='<img src="/assets/media/film-still.webp" alt="">'+kicker('The film')+heading(v.title)+copy(v.production.map(a=>a.name).join(' · '));break;
    case 'retailers':html=kicker(values.publication_label)+heading('Get your copy.')+v.map(link=>copy(link.name+' ↗  ·  '+link.detail)).join('');break;
  }
  $('#card').innerHTML=html;
  $('#note').textContent=tabs[active][3];
}
function open(result){
  row=result;values=structuredClone(row.values);groups.clear();
  for(const key in tabs)draw(key);
  $('#work').hidden=false;
  card();state();
}
$('[role=tablist]').innerHTML=Object.entries(tabs).map(([id,[label]])=>
  `<button id="tab-${id}" role="tab" data-tab="${id}" aria-controls="panel-${id}">${label}</button>`).join('');
$('#panels').innerHTML=Object.keys(tabs).map(id=>`<div id="panel-${id}" role="tabpanel" aria-labelledby="tab-${id}"></div>`).join('');
mountAccessibleTabs($('#work'),{onSelect:(key,tab)=>{
  active=key;
  if(row){card();tab.scrollIntoView({block:'nearest',inline:'nearest'});}
}});
$('#panels').addEventListener('toggle',e=>{
  if(!e.target.matches('details[open]'))return;
  for(const el of e.target.parentElement.querySelectorAll(':scope > details[open]'))if(el!==e.target)el.open=false;
  card();
},true);
$('#panels').oninput=({target})=>{
  if(target.readOnly||!target.dataset.key)return;
  const keys=target.dataset.key.split('.'),last=keys.pop();
  (keys.length?locate(keys.join('.')):values)[last]=target.type==='date'?dateLabel(target.value):target.value;
  const details=target.closest('details');
  if(details)details.querySelector('summary').innerHTML=caption(locate(details.dataset.entry),0);
  state();card();
};
$('#panels').onclick=e=>{
  const {add,move,remove,list}=e.target.dataset;
  if(!add&&!list)return;
  const path=add||list,items=locate(path),f=groups.get(path);
  let index;
  if(add){
    index=items.length;
    items.push(f.fields?Object.fromEntries(f.fields.map(child=>[child.name,''])):'');
  }else if(move!==undefined){
    index=Number(move)-1;
    [items[index],items[index+1]]=[items[index+1],items[index]];
  }else{
    if(!confirm('Remove this entry from the draft?'))return;
    items.splice(Number(remove),1);
    index=Math.min(Number(remove),items.length-1);
  }
  draw(active);
  const el=$('[data-key^="'+path+'.'+index+'."]')||$('[data-key="'+path+'.'+index+'"]');
  if(el?.closest('details'))el.closest('details').open=true;
  el?.focus();state();card();
};
$('#save').onclick=()=>action('save',open);
$('#undo').onclick=()=>{if(guard.confirmTransition('Undo unsaved edits?'))open(row);};
$('#discard').onclick=()=>{if(confirm('Discard the saved draft and unsaved changes?'))action('discard',open);};
$('#export').onclick=()=>action('export',({source})=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([source],{type:'application/yaml'}));a.download='book.yml';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),5000);
});
$('#preview').onclick=()=>action('preview',async({html,book,token})=>{
  if(hosted)html=await (await import('/admin/liquid.js')).render(book);
  $('#publish').hidden=!token;
  $('#publish').onclick=()=>{
    if(!confirm('Publish this saved draft to bodyandbloodbook.com?'))return;
    $('dialog').close();action('publish',open,token);
  };
  const frame=$('iframe');
  frame.onload=()=>{
    const doc=frame.contentDocument;
    const selector={reading:'.essay',podcasts:'.podcast-card',praise:'.praise-card',excerpt:'.excerpt-feature'}[active];
    const index=Number($('#panel-'+active+' details[open]')?.dataset.entry.split('.').at(-1)||0);
    const target=(selector&&doc.querySelectorAll(selector)[index])||doc.getElementById(tabs[active][2]);
    target?.scrollIntoView({block:target.offsetHeight>frame.clientHeight?'start':'center'});
  };
  frame.srcdoc=html;$('dialog').showModal();
});
for(const button of document.querySelectorAll('[data-width]'))button.onclick=()=>$('iframe').style.width=button.dataset.width;
$('#close').onclick=()=>$('dialog').close();
action('open',open);
