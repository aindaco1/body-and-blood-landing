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
  const {vars:{SITE_BASE:origin,API_BASE:api}}=JSON.parse(readFileSync('_admin/wrangler.jsonc','utf8'));
  const calls=[];
  await page.route('**/*',async route=>{
    const request=route.request(),url=new URL(request.url()),path=url.pathname;
    if(url.origin===origin&&path.startsWith('/admin/')){
      return route.fulfill({path:'_site'+path+(path.endsWith('/')?'index.html':'')});
    }
    if(url.origin!==api)return route.fulfill({status:204});
    const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'Content-Type,Authorization,x-dustwave-csrf',
      'Access-Control-Allow-Methods':'GET,POST,PUT,DELETE'};
    const reply=json=>route.fulfill({headers,json});
    if(request.method()==='OPTIONS')return route.fulfill({headers,status:204});
    if(request.headers().origin!==origin)return route.fulfill({status:403});
    calls.push(path);
    if(path.endsWith('/exchange')){
      assert.equal(new URL(page.url()).hash,'');
      assert.equal(request.postDataJSON().token,'sample');
      return reply({sessionToken:'tab',csrfToken:'csrf'});
    }
    if(path.endsWith('/start'))return reply({siteKey:'test'});
    assert.equal(request.headers().authorization,'Bearer tab');
    if(request.method()!=='GET')assert.equal(request.headers()['x-dustwave-csrf'],'csrf');
    if(path.endsWith('/session'))return reply({csrfToken:'csrf'});
    if(path.endsWith('/users'))return reply({email:'test@example.test',owner:false,users:[]});
    if(path.endsWith('/logout'))return reply({ok:true});
    if(path.endsWith('/open'))return reply(current);
    if(path.endsWith('/preview'))return reply({book:{...current.values,publisher_url:row.publisher_url},token:'ok'});
    return route.fulfill({status:404});
  });
  const icon=page.locator('head link[rel="icon"][type="image/svg+xml"]');
  await page.goto(origin+'/admin/#magic-link=sample');
  await page.locator('[data-account]').waitFor();
  assert.equal(page.url(),origin+'/admin/');
  assert.equal(await icon.getAttribute('href'),'/assets/media/favicon.svg');
  await page.reload();
  await page.locator('[data-account]').waitFor();
  assert.equal(calls.filter(path=>path.endsWith('/exchange')).length,1);
  assert.ok(calls.includes('/v1/admin/session'));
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
  await page.keyboard.press('Escape');
  await page.click('[data-account]');
  await page.locator('[data-identity]').getByText('test@example.test').waitFor();
  await page.click('[data-logout]');
  await page.locator('[data-sign-in]').waitFor();
  assert.equal(await page.evaluate(()=>sessionStorage.length),0);
  assert.equal(page.url(),origin+'/admin/');
  assert.equal(await icon.getAttribute('href'),'/assets/media/favicon.svg');
  assert.deepEqual(errors,[]);
});
