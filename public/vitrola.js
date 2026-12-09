// Original record artwork; no third-party artwork or tracking pixels.
export const musicPeriods=[['7day','Últimos 7 dias'],['1month','Último mês'],['3month','Últimos 3 meses'],['6month','Últimos 6 meses'],['12month','Último ano'],['overall','Desde sempre']];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const enc=s=>encodeURIComponent(String(s??''));
function record(s){let n=0;for(const c of s)n=(Math.imul(n,31)+c.codePointAt(0))>>>0;return '<span class="vinyl vinyl-'+(n%8)+'" aria-hidden="true"><i></i></span>'}
function lastLink(t,kind){const path=kind==='artists'?enc(t.name):enc(t.artist)+(kind==='albums'?'/'+enc(t.name):'/_/'+enc(t.name));return '<a href="https://www.last.fm/music/'+esc(path)+'" target="_blank" rel="noopener noreferrer">'+esc(t.name)+'</a>'}
function row(t,kind){return '<li class="music-row">'+record(t.artist+' '+(t.album||t.name))+'<div><strong>'+lastLink(t,kind)+'</strong>'+(t.artist?'<span>'+esc(t.artist)+(t.album?' · '+esc(t.album):'')+'</span>':'')+(t.nowPlaying&&kind==='recent'?'<span class="music-playing">♪ Ouvindo agora</span>':kind==='recent'&&t.playedAt?'<small>'+esc(new Date(t.playedAt*1000).toLocaleString('pt-BR'))+'</small>':kind!=='recent'?'<small>'+Number(t.plays||0).toLocaleString('pt-BR')+' reproduções</small>':'')+'</div></li>'}
export function musicShell(owner,own){return '<section class="panel music-page" id="music-page" data-owner="'+esc(owner)+'"><div class="music-title"><span class="vinyl vinyl-2" aria-hidden="true"><i></i></span><div><h2>Minha Vitrola</h2><p><a href="#profile/'+esc(owner)+'">Voltar ao perfil</a>'+(own?' · <a href="#integrations">Gerenciar integrações</a>':'')+'</p></div></div><p id="music-source">Dados musicais fornecidos pelo Last.fm.</p><div class="music-controls"><button type="button" id="music-refresh">Atualizar músicas</button><span class="muted" id="music-time" role="status">Carregando...</span></div><div id="music-recent" aria-live="polite"></div><h3>Minha biblioteca musical</h3><div class="music-controls"><label>Período<select id="music-period">'+musicPeriods.map(([v,l])=>'<option value="'+v+'" '+(v==='1month'?'selected':'')+'>'+l+'</option>').join('')+'</select></label><label>Categoria<select id="music-kind"><option value="artists">Artistas</option><option value="albums">Álbuns</option><option value="tracks">Músicas</option></select></label></div><div id="music-chart" aria-live="polite"></div><p class="muted">Discos ilustrativos originais do OurPlace, não capas oficiais.</p></section>'}
export function mountMusic(root,api){
 let disposed=false,recentBusy=false,chartSeq=0,timer,chartTimer,lastAttempt=0;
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
 try{const v=await api('vitrola/'+owner+'?section='+enc(k)+'&period='+enc(p));if(!active()||seq!==chartSeq)return;source(v);chart.innerHTML=(v.items.length?'<ol class="music-list">'+v.items.map(t=>row(t,k)).join('')+'</ol>':'<p class="muted">Sem dados para este período.</p>')+'<p class="muted">Consultado em '+stamp(v)+'</p>'}catch(e){if(active()&&seq===chartSeq){chart.innerHTML=errorText(e);if([401,403,404].includes(e.status)){recent.innerHTML='';time.textContent='Vitrola indisponível.';find('music-source').textContent='Vitrola indisponível.';dispose()}}}
 }
 const onChange=()=>{++chartSeq;chart.innerHTML='';clearTimeout(chartTimer);chartTimer=setTimeout(loadChart,250)};
 const onVisible=()=>{if(visible()){if(Date.now()-lastAttempt>=60000)loadRecent();if(!chart.textContent.trim())loadChart()}};
 function dispose(){disposed=true;clearInterval(timer);clearTimeout(chartTimer);document.removeEventListener('visibilitychange',onVisible);refresh.disabled=true;kind.disabled=true;period.disabled=true}
 refresh.addEventListener('click',loadRecent);kind.addEventListener('change',onChange);period.addEventListener('change',onChange);document.addEventListener('visibilitychange',onVisible);
 timer=setInterval(()=>{if(!active()){dispose();return}if(Date.now()-lastAttempt>=60000)loadRecent()},60000);loadRecent();loadChart();
 return dispose;
}
