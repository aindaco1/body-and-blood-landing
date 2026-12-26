import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {chromium} from '@playwright/test';
import {book,revise} from './book.mjs';
import {acceptsJob,edit,release} from './website.mjs';

test('a saved book preview alone can be approved, committed once and reconciled',async t=>{
  const claims={repository_id:'1439486465',workflow_ref:'aindaco1/body-and-blood-landing/.github/workflows/content.yml@refs/heads/main',event_name:'schedule',ref:'refs/heads/main'};
  assert.ok(acceptsJob(claims));
  for(const k of Object.keys(claims))assert.ok(!acceptsJob({...claims,[k]:'pull_request'}));
  const mf=new Miniflare(convertV4MiniflareOptions({host:'127.0.0.1',port:0,workers:[{
    name:'book-test',modules:true,script:'export default {fetch(){return new Response()}}',
    compatibilityDate:'2026-08-28',d1Databases:['BOOK']
  }]}));
  t.after(()=>mf.dispose());
  const db=await mf.getD1Database('BOOK');
  await db.batch(readFileSync('_admin/website.sql','utf8').split(';').filter(s=>s.trim()).map(s=>db.prepare(s)));
  const row=book();
  const input={sha:row.sha,revision:null,values:structuredClone(row.values)};
  input.values.excerpt.date='February 29, 2028';
  const run=(op,data,who='first')=>edit(db,row,who,op,data);
  assert.equal((await run('preview',input)).token,null);
  const {revision}=await run('save',input);
  await assert.rejects(run('save',input),{status:409});
  input.revision=revision;
  const preview=await run('preview',input);
  assert.equal(preview.book.excerpt.date,input.values.excerpt.date);
  const approve={...input,token:preview.token};
  await assert.rejects(run('publish',approve,'other'),{status:409});
  await run('publish',approve);
  await assert.rejects(run('publish',approve),{status:409});
  assert.deepEqual(await release(db),input);
  const next=book(revise(row,input.values));
  await release(db,{revision,commit:'f'.repeat(40),digest:next.sha});
  assert.equal(await release(db),null);
  assert.equal((await edit(db,next,'first','open')).draft,false);
});

test('hosted book preview renders all sections from the current templates',async t=>{
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage();
  page.setDefaultTimeout(8000);
  const row=JSON.parse(readFileSync('_site/assets/book.json','utf8'));
  const current=await edit({prepare:()=>({first:()=>null})},row,'owner','open');
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.route('**/*',async route=>{
    const {pathname}=new URL(route.request().url());
    if(pathname==='/admin/')return route.fulfill({contentType:'text/html',body:readFileSync('.wrangler/book-assets/book.html','utf8').replace('</head>','<meta name="csrf" content="test"></head>')});
    if(pathname.endsWith('/open'))return route.fulfill({json:current});
    if(pathname.endsWith('/preview'))return route.fulfill({json:{book:{...current.values,publisher_url:row.publisher_url},token:'ok'}});
    return route.fulfill({path:'.wrangler/book-assets'+pathname});
  });
  await page.goto('https://admin.example.test/admin/');
  await page.click('#tab-excerpt');
  await page.click('#preview');
  await page.locator('dialog[open]').waitFor();
  const frame=page.frameLocator('iframe');
  await frame.locator('#about-title').waitFor();
  assert.equal(await frame.locator('#about-title').textContent(),current.values.intro.title);
  assert.equal(await frame.locator('.praise-card').count(),current.values.praise.length);
  assert.equal(await frame.locator('.podcast-card').count(),current.values.podcasts.length);
  assert.equal(await frame.locator('script,iframe,form').count(),0);
  assert.ok(await page.isVisible('#publish'));
  assert.deepEqual(errors,[]);
});
