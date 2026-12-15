export const reactions=Object.freeze([
 ['agree','👍','Concordo'],['like','❤️','Gostei'],['laugh','😂','Me fez rir'],['think','🤔','Me fez pensar'],
 ['surprise','😮','Me surpreendeu'],['moved','😢','Me comoveu'],['celebrate','👏','Celebro com você'],['support','🤝','Conte comigo']
]);
const byKind=new Map(reactions.map(r=>[r[0],r]));
const escape=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function reactionView(state,route,id){
 if(!state||!/^\d+$/.test(String(id))||! /^(scraps|topic|events)\/\d+$/.test(route))return '';
 const top=(state.top||[]).slice(0,3).map(k=>byKind.get(k)).filter(Boolean);
 const mine=byKind.get(state.mine);
 const summary=top.length?'<span class="reaction-summary" aria-label="Reações predominantes">'+top.map(r=>'<span title="'+r[2]+'" aria-label="'+r[2]+'">'+r[1]+'</span>').join('')+'</span>':'';
 if(!state.canReact&&!summary)return '';
 return '<div class="qualitative-reactions" data-reaction-route="'+escape(route)+'" data-reaction-id="'+escape(id)+'">'+summary+
 (state.canReact?'<details class="reaction-picker"><summary aria-label="'+(mine?'Alterar reação: '+mine[2]:'Reagir')+'">'+(mine?mine[1]+' '+mine[2]:'☺ Reagir')+'</summary><div class="reaction-options" role="group" aria-label="Escolher reação">'+reactions.map(r=>'<button type="button" data-reaction="'+r[0]+'" aria-pressed="'+(state.mine===r[0])+'" title="'+r[2]+'"><span aria-hidden="true">'+r[1]+'</span> '+r[2]+'</button>').join('')+(mine?'<button type="button" data-reaction="remove">Remover reação</button>':'')+'</div></details>':'')+'</div>';
}
export function mountReactions(root,api,onError){
 root.addEventListener('click',async e=>{
  const b=e.target.closest('button[data-reaction]');
  if(!b)return;
  const box=b.closest('.qualitative-reactions');if(!box||box.dataset.busy)return;
  const route=box.dataset.reactionRoute,id=box.dataset.reactionId;
  const value=b.dataset.reaction==='remove'||b.getAttribute('aria-pressed')==='true'?null:b.dataset.reaction;
  box.dataset.busy='true';box.setAttribute('aria-busy','true');
  for(const button of box.querySelectorAll('button'))button.disabled=true;
  try{const result=await api(route,{action:'react',id,reaction:value});if(box.isConnected){box.outerHTML=reactionView(result.reactions,route,id);const next=Array.from(root.querySelectorAll('.qualitative-reactions')).find(el=>el.dataset.reactionRoute===route&&el.dataset.reactionId===id);next?.querySelector('summary')?.focus()}}
  catch(e){onError(e.message)}
  finally{if(box.isConnected){delete box.dataset.busy;box.removeAttribute('aria-busy');for(const button of box.querySelectorAll('button'))button.disabled=false}}
 });
}
