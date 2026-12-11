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

export function homeMusicShell(){return '<section class="panel" id="music-home"><div class="music-title neighborhood-title"><span class="vinyl vinyl-2" aria-hidden="true"><i></i></span><div><h3>Vitrolas da vizinhança</h3><p class="muted">O que anda tocando por aqui.</p></div></div><div class="neighborhood-tabs" role="group" aria-label="Filtrar Vitrolas"><button type="button" data-scope="all" aria-pressed="true">Todos</button><button type="button" data-scope="friends" aria-pressed="false">Meus amigos</button></div><p id="music-home-status" class="muted" role="status"></p><div id="music-home-links" aria-live="polite"></div><p class="muted neighborhood-foot">Dados musicais: <a href="https://www.last.fm/" target="_blank" rel="noopener noreferrer">Last.fm</a> · <a href="#integrations">Gerenciar compartilhamento</a></p></section>'}
export function neighborhoodTrackLabel(track,fetchedAt,now=Date.now()){
 if(!track)return 'Sem faixa recente nos últimos sete dias.';
 if(track.nowPlaying)return 'Em reprodução na consulta · '+new Date(fetchedAt).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
 if(!track.playedAt)return 'Última faixa informada';
 const minutes=Math.max(0,Math.floor((now-track.playedAt*1000)/60000));
 return minutes<1?'Ouviu há instantes':minutes<60?'Ouviu há '+minutes+' min':minutes<1440?'Ouviu há '+Math.floor(minutes/60)+' h':'Ouviu há '+Math.floor(minutes/1440)+' d';
}
export function neighborhoodRow(r,result,loading=false){
 const t=result?.track;return '<li class="music-row neighborhood-row">'+record(r.name)+'<div><strong><a href="#vitrola/'+esc(r.id)+'">'+esc(r.name)+'</a></strong>'+(t?'<span>'+esc(t.artist)+' — '+esc(t.name)+'</span><small class="'+(t.nowPlaying?'music-playing':'muted')+'">'+esc(neighborhoodTrackLabel(t,result.fetchedAt))+'</small>':result?'<small class="muted">'+esc(neighborhoodTrackLabel(null))+'</small>':loading&&r.shared?'<small class="muted">Consultando…</small>':'')+'</div></li>';
}
export const tuningPhrases=['Sintonizando as Vitrolas...','Preparando a trilha sonora da vizinhança...','Colocando os discos para girar...','Descobrindo o que anda tocando...','Ajustando as agulhas...'];
export function tuningPhrase(random=Math.random){return tuningPhrases[Math.min(tuningPhrases.length-1,Math.max(0,Math.floor(random()*tuningPhrases.length)))]}
export function mountHomeMusic(root,api){
 let stopped=false,sequence=0,scope='all',rows=[],directory=[],ready=false,visible=false,attempted=false,busy=false,timer,observer,results=new Map(),cooldownUntil=0,waitStarted=0;
 const links=root.querySelector('#music-home-links'),status=root.querySelector('#music-home-status'),tabs=[...root.querySelectorAll('[data-scope]')],active=()=>!stopped&&root.isConnected;
 const phrase=tuningPhrase();
 function filtered(){return directory.filter(r=>scope==='all'||r.friend===true)}
 function matches(r,x){return !!r?.shared&&!!r.revision&&r.revision===x?.revision}
 function reconcile(){const allowed=new Map(directory.map(r=>[String(r.id),r]));for(const [key,x] of results)if(!matches(allowed.get(key),x))results.delete(key)}
 function render(){if(!active()||!ready)return;rows=filtered();links.innerHTML=rows.length?'<ul class="music-list neighborhood-list">'+rows.map(r=>neighborhoodRow(r,matches(r,results.get(String(r.id)))?results.get(String(r.id)):undefined,busy)).join('')+'</ul>':'<p class="muted">Nenhuma Vitrola disponível neste filtro.</p>'}
 function show(message='',loading=false){if(!active())return;if(status.textContent!==message)status.textContent=message;root.classList?.toggle('neighborhood-tuning',loading)}
 function cancel(){clearTimeout(timer);timer=undefined;waitStarted=0}
 function canWait(){return active()&&ready&&visible&&!document.hidden&&!attempted&&rows.some(r=>r.shared)}
 function schedule(){
 if(!active())return;
 if(busy)return;
 if(!canWait()){cancel();if(status.textContent===phrase||status.textContent==='Aguardando o intervalo de segurança…')show();return}
 if(timer!==undefined)return;
 waitStarted=Date.now();
 const delay=Math.max(2000,cooldownUntil-waitStarted);
 show(delay>2000?'Aguardando o intervalo de segurança…':phrase,true);
 timer=setTimeout(()=>{timer=undefined;if(!canWait()){cancel();show();return}load()},delay);
 }
 async function load(){
 if(!canWait())return;attempted=true;busy=true;const selected=scope;show(phrase,true);render();
 try{const data=await api('musicHome',{scope:selected,mode:'recent-visible-v1'});if(!active())return;if(!data.enabled){directory=[];results.clear();root.hidden=true;return}for(const x of data.items||[])if(matches(directory.find(r=>String(r.id)===String(x.id)),x))results.set(String(x.id),x);if(ready)show(data.partial?'Algumas Vitrolas não puderam ser consultadas.':'')}
 catch(e){if(active()&&ready)show(e.status===429?'Intervalo de segurança entre consultas.':'Músicas temporariamente indisponíveis.')}
 finally{busy=false;if(active()){root.classList?.remove('neighborhood-tuning');render()}}
 }
 async function list(){
 const seq=++sequence;ready=false;cancel();rows=[];show();links.textContent='Carregando Vitrolas…';
 try{const data=await api('musicHome?scope=all');if(!active()||seq!==sequence)return;if(!data.enabled){directory=[];results.clear();root.hidden=true;return}
 directory=data.vitrolas||[];reconcile();rows=filtered();
 cooldownUntil=Date.now()+Math.max(0,Math.min(60,Number(data.cooldownSeconds)||0))*1000;ready=true;render();
 if(busy)show(phrase,true);
 else if(!rows.some(r=>r.shared)&&rows.length)show('Nenhuma Vitrola autorizou faixas recentes neste filtro.');
 else if(typeof IntersectionObserver!=='function')show('Prévia automática indisponível neste navegador.');
 schedule();
 }catch{if(active()&&seq===sequence){directory=[];results.clear();links.textContent='Não foi possível carregar as Vitrolas.';show()}}
 }
 function change(e){const next=e.currentTarget.dataset.scope;if(next===scope)return;scope=next;for(const tab of tabs)tab.setAttribute('aria-pressed',String(tab.dataset.scope===scope));list()}
 const onVisibility=()=>schedule();
 // Observe the panel itself: its heading can scroll off screen while the rows remain visible.
 // A single timer is preserved across repeated observer callbacks while visibility is continuous.
 if(typeof IntersectionObserver==='function'){observer=new IntersectionObserver(entries=>{const e=entries[entries.length-1];visible=!!e?.isIntersecting&&e.intersectionRatio>0;schedule()},{threshold:[0,0.01]});observer.observe(root)}
 document.addEventListener('visibilitychange',onVisibility);for(const tab of tabs)tab.addEventListener('click',change);list();
 return ()=>{stopped=true;sequence++;cancel();root.classList?.remove('neighborhood-tuning');observer?.disconnect();document.removeEventListener('visibilitychange',onVisibility);for(const tab of tabs)tab.removeEventListener('click',change);results.clear()};
}
