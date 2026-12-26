import {mountPasswordlessEntry,mountAdminAccount} from '../_includes/dust-wave-platform/packages/admin-shell/src/passwordless-entry.js';
const form=document.querySelector('[data-sign-in]');
if(form)mountPasswordlessEntry(form,{origin:'https://body-and-blood-admin.jogo.workers.dev',action:'book_admin',home:'/admin/'});
const account=document.querySelector('[data-account]');
if(account)mountAdminAccount(account,{csrfToken:document.querySelector('meta[name=csrf]').content,
  login:'https://bodyandbloodbook.com/admin/',directory:'/v1/admin/users'});
