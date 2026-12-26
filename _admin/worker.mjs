import {account,cleanSessions,privatePage,sessions} from './auth.mjs';
import {publications,website} from './website.mjs';
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
export default {
  async scheduled(event,env){await cleanSessions(env);},
  async fetch(request,env,ctx){
    try{
      const url=new URL(request.url);
      const path=url.pathname;
      if(url.origin!==env.API_BASE)return json({},403);
      if(path.startsWith('/v1/admin/'))return await account(request,env,ctx);
      if(!['GET','POST','HEAD'].includes(request.method))return json({},405);
      if(path==='/api/publications'){
        if(request.method==='HEAD'||request.headers.has('Origin'))return json({},403);
        return json(await publications(request,env));
      }
      if(request.method==='GET'&&['/enter/','/entry/account.js','/entry/login.css','/entry/account.css'].includes(path)){
        if(path==='/enter/')url.pathname='/entry/enter.html';
        return privatePage(await env.ASSETS.fetch(new Request(url)));
      }
      const user=await sessions(env).authorize(request);
      if(!user)return request.method==='GET'&&request.headers.get('Accept')?.includes('text/html')?
        Response.redirect(env.SITE_BASE+'/admin/',302):json({message:'Sign in again to continue.'},401);
      if(path.startsWith('/api/book/'))return json(await website(request,env,user.email));
      if(request.method==='POST')return json({},405);
      if(path==='/admin/')url.pathname='/book.html';
      return await privatePage(await env.ASSETS.fetch(new Request(url)),user);
    }catch(error){
      return json({message:error.status?error.message:'Could not load the dashboard.'},error.status||503);
    }
  }
};
