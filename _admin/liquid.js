import {Liquid} from 'liquidjs';
export async function render(book){
  const template=await (await fetch('/admin/template.json')).json();
  return new Liquid({ownPropertyOnly:true}).parseAndRenderSync(template,{site:{data:{book},lang:'en'}})
    .replace(/<(a|button)\b/gi,'<$1 inert');
}
