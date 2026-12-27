import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from '@playwright/test';
import {parse} from 'yaml';
import {book,revise} from './book.mjs';
import {dateInput,dateLabel} from './dates.js';
import {serve} from './preview.mjs';

const row=book();
test('date controls preserve calendar labels without timezone shifts',()=>{
  for(const value of [row.values.excerpt.date,...row.values.podcasts.map(item=>item.date).filter(Boolean),'February 29, 2028'])
    assert.equal(dateLabel(dateInput(value)),value);
  assert.equal(dateInput('February 29, 2027'),'');
  assert.equal(dateLabel('2026-02-31'),'');
  assert.equal(dateLabel(''),'');
});
test('unchanged YAML is byte stable, including the ISBN, quotations and optional fields',()=>{
  assert.equal(revise(row,row.values),row.source);
  const data=structuredClone(row.values);
  data.intro.title='Book title: a check';
  data.podcasts.reverse();
  data.podcasts[0].duration='';
  const next=revise(row,data);
  const source=parse(row.source),result=parse(next);
  assert.equal(result.intro.title,data.intro.title);
  assert.equal(typeof result.isbn,'string');
  for(const k of Object.keys(source))if(!['intro','podcasts'].includes(k))assert.deepEqual(result[k],source[k]);
  assert.deepEqual(result.podcasts,source.podcasts.reverse());
  assert.ok(next.includes(row.source.split('praise:')[1].split('podcasts:')[0]));
});

test('protected facts, quotes, unsafe links, markup and malformed IDs are rejected',()=>{
  for(const mutate of [
    v=>v.praise.reverse(),v=>v.praise[0].quote='Partial',v=>v.authors.pop(),v=>v.isbn='123',
    v=>v.podcasts[0].url='https://user@host.invalid',v=>v.excerpt.url='https://example.test/test.%70df',
    v=>v.reading[0].url='http://example.test',v=>v.reading[0].url='https://example.test/%',v=>v.film.youtube_id='abc',
    v=>v.intro.title='<b>hi</b>',v=>v.intro.paragraphs.push('{{site}}'),v=>v.retailers=[]
  ]){
    const data=structuredClone(row.values);
    mutate(data);
    assert.throws(()=>revise(row,data),{status:422});
  }
});

test('local review isolates drafts and rejects stale or foreign writes',async t=>{
  const {origin}=await local(t);
  for(const path of ['/_data/book.yml','/.git/config','/book.mjs','/draft.json','/assets/media/private.jpg']){
    assert.equal((await fetch(origin+path)).status,404);
  }
  const {nonce,sha,revision,values}=await (await fetch(origin+'/open')).json();
  values.intro.title='New introduction';
  const send=(site,token)=>fetch(origin+'/save',{method:'POST',headers:{origin:site,
    'X-Editor-Session':token,'Content-Type':'application/json'},body:JSON.stringify({sha,revision,values})});
  assert.equal((await send('https://other.invalid',nonce)).status,403);
  assert.equal((await send(origin,'bad')).status,403);
  assert.equal((await send(origin,nonce)).status,200);
  assert.equal((await send(origin,nonce)).status,409);
  assert.equal(book().source,row.source);
});

async function local(t){
  const dir=await mkdtemp(join(tmpdir(),'book-test-'));
  const service=await serve(0,dir);
  t.after(async()=>{service.close();await rm(dir,{recursive:true,force:true});});
  return service;
}

test('all eight sections fit, save, reload, render through Jekyll and export without publishing',async t=>{
  const {origin}=await local(t);
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage();
  page.setDefaultTimeout(10000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(!r.url().startsWith(origin+'/'))errors.push(r.url());});
  await page.goto(origin);
  await page.waitForSelector('#work');
  assert.equal(await page.locator('[role=tab]').count(),8);
  for(const width of [320,390,768,1200]){
    await page.setViewportSize({width,height:840});
    for(const tab of await page.locator('[role=tab]').all()){
      await tab.click();
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
  }
  await page.click('#tab-film');
  const video=page.locator('[data-key="film.youtube_id"]');
  await video.fill('https://youtube.com.example/watch?v=Ab-cd_12345');
  assert.equal(await video.evaluate(el=>el.validity.valid),false);
  assert.equal(await page.isVisible('[data-video-preview]'),false);
  await video.fill('https://www.youtube.com/watch?v=Ab-cd_12345&t=42');
  assert.equal(await video.inputValue(),'Ab-cd_12345');
  assert.equal(await page.getAttribute('[data-video-preview]','href'),'https://www.youtube.com/watch?v=Ab-cd_12345');
  await page.click('#tab-excerpt');
  const date=page.locator('[data-key="excerpt.date"]');
  assert.equal(await date.getAttribute('type'),'date');
  assert.equal(await date.inputValue(),dateInput(row.values.excerpt.date));
  await date.fill('2028-02-29');
  await page.click('#tab-podcasts');
  assert.equal(await page.locator('#panel-podcasts input[type="date"]').count(),row.values.podcasts.length);
  await page.click('#tab-praise');
  assert.ok(await page.locator('[data-key="praise.0.quote"]').evaluate(el=>el.readOnly));
  await page.click('#tab-intro');
  const title=page.locator('[data-key="intro.title"]');
  await title.fill('Temporary introduction');
  assert.equal(await page.textContent('#card h3'),'Temporary introduction');
  await page.click('#save');
  await page.waitForSelector('#discard');
  await page.reload();
  await page.locator('#discard').waitFor();
  assert.equal(await title.inputValue(),'Temporary introduction');
  await page.click('#preview');
  const frame=page.frameLocator('iframe');
  assert.equal(await frame.locator('#about-title').textContent(),'Temporary introduction');
  assert.equal(await frame.locator('script,iframe,object,embed,form').count(),0);
  await page.click('[data-width="390px"]');
  assert.equal(await page.locator('iframe').evaluate(el=>el.offsetWidth),390);
  await page.click('#close');
  const download=page.waitForEvent('download');
  await page.click('#export');
  const source=await readFile(await (await download).path(),'utf8');
  assert.equal(parse(source).film.youtube_id,'Ab-cd_12345');
  assert.equal(parse(source).excerpt.date,'February 29, 2028');
  assert.equal(parse(source).intro.title,'Temporary introduction');
  assert.deepEqual(parse(source).praise,row.values.praise);
  page.once('dialog',dialog=>dialog.accept());
  await page.click('#discard');
  await page.waitForSelector('#discard',{state:'hidden'});
  assert.equal(await title.inputValue(),row.values.intro.title);
  assert.equal(book().source,row.source);
  assert.deepEqual(errors,[]);
});
