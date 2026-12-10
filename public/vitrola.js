// Original record artwork; no third-party artwork or tracking pixels.
export const musicPeriods=[['7day','Últimos 7 dias'],['1month','Último mês'],['3month','Últimos 3 meses'],['6month','Últimos 6 meses'],['12month','Último ano'],['overall','Desde sempre']];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const enc=s=>encodeURIComponent(String(s??''));
function record(s){let n=0;for(const c of s)n=(Math.imul(n,31)+c.codePointAt(0))>>>0;return '<span class="vinyl vinyl-'+(n%8)+'" aria-hidden="true"><i></i></span>'}
function lastLink(t,kind){const path=kind==='artists'?enc(t.name):enc(t.artist)+(kind==='albums'?'/'+enc(t.name):'/_/'+enc(t.name));return '<a href="https://www.last.fm/music/'+esc(path)+'" target="_blank" rel="noopener noreferrer">'+esc(t.name)+'</a>'}
function row(t,kind){return '<li class="music-row">'+record((t.artist||'')+' '+(t.album||t.name))+'<div><strong>'+lastLink(t,kind)+'</strong>'+(t.artist?'<span>'+esc(t.artist)+(t.album?' · '+esc(t.album):'')+'</span>':'')+(t.nowPlaying&&kind==='recent'?'<span class="music-playing">♪ Ouvindo agora</span>':kind==='recent'&&t.playedAt?'<small>'+esc(new Date(t.playedAt*1000).toLocaleString('pt-BR'))+'</small>':kind!=='recent'?(t.plays==null?'':'<small>'+Number(t.plays).toLocaleString('pt-BR')+(Number(t.plays)===1?' reprodução':' reproduções')+'</small>'):'')+'</div></li>'}
export function musicShell(owner,own){return '<section class="panel music-page" id="music-page" data-owner="'+esc(owner)+'"><div class="music-title"><span class="vinyl vinyl-2" aria-hidden="true"><i></i></span><div><h2>Minha Vitrola</h2><p><a href="#profile/'+esc(owner)+'">Voltar ao perfil</a>'+(own?' · <a href="#integrations">Gerenciar integrações</a>':'')+'</p></div></div><p id="music-source">Dados musicais fornecidos pelo Last.fm.</p><div class="music-controls"><button type="button" id="music-refresh">Atualizar músicas</button><span class="muted" id="music-time" role="status">Carregando...</span></div><div id="music-recent" aria-live="polite"></div><h3>Minha biblioteca musical</h3><div class="music-controls"><label>Período<select id="music-period">'+musicPeriods.map(([v,l])=>'<option value="'+v+'" '+(v==='1month'?'selected':'')+'>'+l+'</option>').join('')+'</select></label><label>Categoria<select id="music-kind"><option value="artists">Artistas</option><option value="albums">Álbuns</option><option value="tracks">Músicas</option></select></label></div><div id="music-chart" aria-live="polite"></div>'+(own?'':'<div id="music-affinity" aria-live="polite"></div>')+'<p class="muted">Discos ilustrativos originais do OurPlace, não capas oficiais.</p></section>'}
export function mountMusic(root,api){
 let disposed=false,recentBusy=false,chartSeq=0,timer,chartTimer,affinityTimer,lastAttempt=0;
 const owner=root.dataset.owner,find=id=>root.querySelector('#'+id),active=()=>!disposed&&root.isConnected,visible=()=>active()&&!document.hidden;
 const recent=find('music-recent'),chart=find('music-chart'),time=find('music-time'),refresh=find('music-refresh'),period=find('music-period'),kind=find('music-kind');
 const source=v=>{find('music-source').innerHTML='Dados musicais fornecidos pelo <a href="https://www.last.fm/user/'+esc(enc(v.username))+'" target="_blank" rel="noopener noreferrer">Last.fm · '+esc(v.username)+'</a>.'};
 const stamp=v=>esc(new Date(v.fetchedAt).toLocaleString('pt-BR'))+(v.cached?' · cache':'');
 const errorText=e=>'<p class="muted">'+esc(e.message)+'</p>';
 async function loadRecent(){
 if(!visible()||recentBusy)return;lastAttempt=Date.now();recentBusy=true;refresh.disabled=true;
 try{const v=await api('vitrola/'+owner+'?section=recent');if(!active())return;source(v);const now=v.items.find(t=>t.nowPlaying);recent.innerHTML=(now?'<div class="music-now"><h3>Ouvindo agora</h3><ul>'+row(now,'recent')+'</ul></div>':'<p class="muted">Nenhuma reprodução ativa informada.</p>')+'<h3>Últimas músicas ouvidas</h3>'+(v.items.filter(t=>!t.nowPlaying).length?'<ul class="music-list">'+v.items.filter(t=>!t.nowPlaying).map(t=>row(t,'recent')).join('')+'</ul>':'<p class="muted">Nenhuma música recente disponível.</p>');time.textContent='Última consulta: '+new Date(v.fetchedAt).toLocaleString('pt-BR')+(v.cached?' · cache':'')}
 catch(e){if(active()){recent.innerHTML=errorText(e);time.textContent='Não foi possível atualizar.';if([401,403,404].includes(e.status)){chart.innerHTML='';find('music-source').textContent='Vitrola indisponível.';dispose()}}}
 finally{recentBusy=false;if(active())refresh.disabled=false}
 }
 async function loadChart(){
 if(!visible())return;const seq=++chartSeq,k=kind.value,p=period.value;chart.innerHTML='<p class="muted">Carregando estatísticas...</p>';
 try{const v=await api('vitrola/'+owner+'?section='+enc(k)+'&period='+enc(p));if(!active()||seq!==chartSeq)return;source(v);chart.innerHTML=(v.items.length?'<ol class="music-list">'+v.items.map(t=>row(t,k)).join('')+'</ol>':'<p class="muted">Sem dados para este período.</p>')+'<p class="muted">Consultado em '+stamp(v)+'</p>'}catch(e){if(active()&&seq===chartSeq){chart.innerHTML=errorText(e)+'<button type="button">Tentar novamente</button>';chart.querySelector('button').addEventListener('click',()=>loadChart().then(loadAffinity));if([401,403,404].includes(e.status)){recent.innerHTML='';time.textContent='Vitrola indisponível.';find('music-source').textContent='Vitrola indisponível.';dispose()}}}
 }
 const onChange=()=>{++chartSeq;chart.innerHTML='';clearTimeout(chartTimer);chartTimer=setTimeout(()=>loadChart().then(loadAffinity),250)};
 const onVisible=()=>{if(visible()){if(Date.now()-lastAttempt>=60000)loadRecent();if(!chart.textContent.trim())loadChart()}};
 async function loadAffinity(){const el=find('music-affinity');if(!el||!visible())return;try{const v=await api('musicAffinity/'+owner);if(!active())return;clearTimeout(affinityTimer);if(!v.enabled){el.innerHTML='';return}if(v.expires)affinityTimer=setTimeout(()=>{if(active())el.innerHTML=''},Math.max(0,+new Date(v.expires)-Date.now()));el.innerHTML='<h3>Sintonia</h3><p class="muted">Entre os 15 artistas mais ouvidos de cada Vitrola nos últimos 12 meses.</p>'+(v.available?(v.artists.length?'<ul>'+v.artists.map(n=>'<li>'+lastLink({name:n},'artists')+'</li>').join('')+'</ul>':'<p>Nenhum artista em comum nesta amostra.</p>'):'<p>Comparação indisponível: precisamos de estatísticas válidas das duas Vitrolas.</p>')}catch{if(active())el.innerHTML=''}}
 function dispose(){disposed=true;clearInterval(timer);clearTimeout(chartTimer);clearTimeout(affinityTimer);document.removeEventListener('visibilitychange',onVisible);refresh.disabled=true;kind.disabled=true;period.disabled=true}
 refresh.addEventListener('click',loadRecent);kind.addEventListener('change',onChange);period.addEventListener('change',onChange);document.addEventListener('visibilitychange',onVisible);
 timer=setInterval(()=>{if(!active()){dispose();return}if(Date.now()-lastAttempt>=60000)loadRecent()},60000);loadRecent().then(()=>{if(active())loadChart().then(loadAffinity)});
 return dispose;
}

export function homeMusicShell(){return '<section class="panel" id="music-home"><div class="music-title weekly-title"><span class="vinyl vinyl-2" aria-hidden="true"><i></i></span><div><h3>Vitrolas da semana</h3><p class="muted">Os últimos sete dias em música.</p></div></div><p>Descubra o que anda tocando nas vitrolas dos membros.</p><label>Mostrar <select id="music-scope"><option value="all">Todos</option><option value="friends">Meus amigos</option></select></label><h4>Vitrolas disponíveis</h4><div id="music-home-links" aria-live="polite"></div><h4>O que andam ouvindo?</h4><p>Até cinco artistas por pessoa nos últimos sete dias, com número de reproduções. Consulta somente mediante solicitação.</p><button type="button" id="music-reveal" disabled>Revelar o que estão ouvindo</button><p id="music-reveal-status" class="muted" role="status"></p><div id="music-home-items" aria-live="polite"></div><p class="muted">Discos ilustrativos originais do OurPlace, não capas oficiais. Dados musicais fornecidos pelo <a href="https://www.last.fm/" target="_blank" rel="noopener noreferrer">Last.fm</a>. <a href="#integrations">Gerenciar compartilhamento</a>.</p></section>'}
export function weeklyCard(r){return '<article class="weekly-card"><h4><a href="#vitrola/'+esc(r.id)+'">'+esc(r.name)+'</a></h4><p class="muted">Mais ouvidos na semana</p>'+(r.artists.length?'<ol class="music-list weekly-ranking">'+r.artists.map(t=>row(t,'artists')).join('')+'</ol>':'<p class="muted">Sem artistas neste período.</p>')+'<p class="muted weekly-time">Consultado em '+esc(new Date(r.fetchedAt).toLocaleString('pt-BR'))+'</p></article>'}
export function weeklyCarousel(rows){return '<div class="weekly-carousel" role="region" aria-label="Rankings musicais dos membros" tabindex="0">'+rows.map(weeklyCard).join('')+'</div><p class="muted weekly-carousel-hint" hidden>Deslize para o lado para ver outras Vitrolas.</p>'}
export function weeklyButtonState({loading=false,busy=false,failed=false,available=0,cooldownUntil=0,now=Date.now()}={}){
 const seconds=Math.max(0,Math.ceil((cooldownUntil-now)/1000));
 if(loading)return {disabled:true,label:'Carregando Vitrolas...',message:'Consultando membros disponíveis.'};
 if(failed)return {disabled:false,label:'Tentar carregar Vitrolas novamente',message:'Não foi possível atualizar a lista.'};
 if(busy)return {disabled:true,label:'Consultando Last.fm...',message:'Aguarde a consulta em andamento.'};
 if(!available)return {disabled:true,label:'Nenhuma Vitrola autorizada',message:'Nenhum membro autorizou o compartilhamento neste filtro.'};
 if(seconds)return {disabled:true,label:'Nova consulta em '+seconds+' s',message:'Intervalo de segurança entre revelações.'};
 return {disabled:false,label:'Revelar o que estão ouvindo',message:''};
}
export function mountHomeMusic(root,api){
 let stopped=false,sequence=0,busy=false,loading=true,failed=false,available=0,cooldownUntil=0,timer;
 const scope=root.querySelector('#music-scope'),links=root.querySelector('#music-home-links'),items=root.querySelector('#music-home-items'),button=root.querySelector('#music-reveal'),status=root.querySelector('#music-reveal-status'),active=()=>!stopped&&root.isConnected;
 function update(){
 clearTimeout(timer);if(!active())return;
 const state=weeklyButtonState({loading,busy,failed,available,cooldownUntil});
 button.disabled=state.disabled;button.textContent=state.label;
 if(status&&status.textContent!==state.message)status.textContent=state.message;
 if(cooldownUntil>Date.now())timer=setTimeout(update,Math.min(1000,Math.max(1,cooldownUntil-Date.now())));
 }
 const updateHint=()=>{const track=items.querySelector('.weekly-carousel'),hint=items.querySelector('.weekly-carousel-hint');if(track&&hint)hint.hidden=track.scrollWidth<=track.clientWidth+2};
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(updateHint):null;observer?.observe(items);
 function syncCooldown(seconds){if(Number.isFinite(seconds))cooldownUntil=Date.now()+Math.max(0,Math.min(60,seconds))*1000}
 async function list(){
 const seq=++sequence;loading=true;failed=false;available=0;items.textContent='';links.textContent='Carregando vitrolas...';update();
 try{const v=await api('musicHome?scope='+enc(scope.value));if(!active()||seq!==sequence)return;if(!v.enabled){root.hidden=true;return}
 links.innerHTML=v.vitrolas.length?'<ul class="weekly-links music-list">'+v.vitrolas.map(r=>'<li class="music-row">'+record(r.name)+'<div><strong><a href="#vitrola/'+esc(r.id)+'">Vitrola de '+esc(r.name)+'</a></strong></div></li>').join('')+'</ul>':'<p class="muted">Nenhuma Vitrola disponível neste filtro.</p>';
 available=Number(v.revealCount)||0;if(!busy)syncCooldown(v.cooldownSeconds);
 }catch(e){if(active()&&seq===sequence){failed=true;links.textContent=e.message}}
 finally{if(active()&&seq===sequence){loading=false;update()}}
 }
 async function reveal(){
 if(!active()||loading)return;if(failed){await list();return}
 if(busy||!available||Date.now()<cooldownUntil)return;
 busy=true;syncCooldown(60);update();const seq=sequence;items.textContent='Consultando Last.fm...';
 try{const v=await api('musicHome',{scope:scope.value});if(!active())return;syncCooldown(v.cooldownSeconds);if(seq!==sequence)return;if(!v.enabled){root.hidden=true;return}
 items.innerHTML=(v.items.length?weeklyCarousel(v.items):'<p class="muted">Nenhum ranking disponível.</p>')+(v.partial?'<p class="muted">Consulta parcial: alguns resultados não puderam ser obtidos. Tente novamente após o intervalo.</p>':'');updateHint();
 }catch(e){if(active()){syncCooldown(e.cooldownSeconds);if(seq===sequence)items.textContent=e.message}}
 finally{busy=false;update()}
 }
 function dispose(){stopped=true;sequence++;observer?.disconnect();clearTimeout(timer);scope.removeEventListener('change',list);button.removeEventListener('click',reveal)}
 scope.addEventListener('change',list);button.addEventListener('click',reveal);list();return dispose;
}
