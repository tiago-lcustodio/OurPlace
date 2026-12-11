// Civil days in São Paulo, not elapsed 24-hour intervals or server-local dates.
export function birthdayWindow(now=new Date()){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'numeric',day:'numeric'}).formatToParts(now);
 const value=k=>Number(parts.find(p=>p.type===k).value);
 const start=Date.UTC(value('year'),value('month')-1,value('day'));
 const fmt=new Intl.DateTimeFormat('pt-BR',{day:'numeric',month:'long',timeZone:'UTC'});
 return Array.from({length:31},(_,daysUntil)=>{const date=new Date(start+daysUntil*86400000);return {key:fmt.format(date).toLowerCase(),date:date.toISOString().slice(0,10),daysUntil}});
}
