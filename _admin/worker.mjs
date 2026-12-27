import {serveStaticAdmin} from '../_includes/dust-wave-platform/packages/worker-core/src/passwordless.js';
import {account,cleanSessions,sessions} from './auth.mjs';
import {publications,website} from './website.mjs';
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
export default {
  async scheduled(event,env){await cleanSessions(env);},
  async fetch(request,env,ctx){
    try{
      const url=new URL(request.url);
      const path=url.pathname;
      if(url.origin!==env.API_BASE)return json({},403);
      if(path==='/api/publications'){
        if(!['GET','POST'].includes(request.method)||request.headers.has('Origin'))return json({},403);
        return json(await publications(request,env));
      }
      if(request.method==='GET'&&['/enter/','/admin/','/admin'].includes(path))
        return Response.redirect(env.SITE_BASE+'/admin/',302);
      if(!path.startsWith('/v1/admin/')&&!path.startsWith('/api/book/'))return json({},404);
      return serveStaticAdmin(request,{origin:env.API_BASE,site:env.SITE_BASE},async()=>{
        try{
          if(path.startsWith('/v1/admin/'))return await account(request,env,ctx);
          const user=await sessions(env).authorize(request);
          if(!user)return json({message:'Sign in again to continue.'},401);
          return json(await website(request,env,user.email));
        }catch(error){return json({message:error.status?error.message:'Could not load the dashboard.'},error.status||503);}
      });
    }catch(error){
      return json({message:error.status?error.message:'Could not load the dashboard.'},error.status||503);
    }
  }
};
