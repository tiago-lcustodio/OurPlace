import pg from 'pg';
import nodemailer from 'nodemailer';
import {randomBytes} from 'node:crypto';
import {release} from '../../lib/release.mjs';
export const config={schedule:'0 * * * *'};
let finished=false;
export default async function releaseMail(){
 if(finished)return;
 if(process.env.RELEASE_EMAILS_ENABLED!=='true'||process.env.CONTEXT!=='production'||process.env.NETLIFY_DEV==='true'||!process.env.DATABASE_URL||!process.env.APP_URL)return;
 const db=new pg.Pool({connectionString:process.env.DATABASE_URL,max:1,connectionTimeoutMillis:5000});
 const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const port=Number(process.env.SMTP_PORT||587);
 const smtp=nodemailer.createTransport({host:process.env.SMTP_HOST,port,secure:port===465,requireTLS:port!==465,auth:{user:process.env.SMTP_USER,pass:process.env.SMTP_PASS},connectionTimeout:4000,greetingTimeout:4000,socketTimeout:5000});
 try{
 await db.query('INSERT INTO release_announcements(version,title,body) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[release.version,release.title,release.body]);
 const {rows}=await db.query("SELECT u.id,u.email FROM users u JOIN release_announcements a ON a.version=$1 WHERE u.mail_release AND u.created_at<=a.published_at AND NOT EXISTS(SELECT 1 FROM release_deliveries d WHERE d.version=$1 AND d.recipient=u.id) ORDER BY u.id LIMIT 2",[release.version]);
 if(!rows.length){finished=true;return}
 for(const u of rows){const claim=await db.query("INSERT INTO release_deliveries(version,recipient) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING recipient",[release.version,u.id]);if(!claim.rowCount)continue;try{
 const p=(await db.query('UPDATE users SET unsubscribe_key=coalesce(unsubscribe_key,$2) WHERE id=$1 AND mail_release RETURNING email,unsubscribe_key',[u.id,randomBytes(32).toString('hex')])).rows[0];if(!p){await db.query("UPDATE release_deliveries SET state='skipped' WHERE version=$1 AND recipient=$2",[release.version,u.id]);continue}
 const unsubscribe=new URL('/#unsubscribe/'+p.unsubscribe_key,process.env.APP_URL).href,url=new URL('/#institution/gazette',process.env.APP_URL).href;
 await smtp.sendMail({from:process.env.MAIL_FROM,to:p.email,subject:release.title,text:release.body+'\n'+url+'\nDesativar notificações: '+unsubscribe,html:'<h1 style="color:#5388bd">Our<span style="color:#db77a6">Place</span></h1><h2>'+esc(release.title)+'</h2><p>'+esc(release.body)+'</p><p><a href="'+esc(url)+'">Diário Oficial</a></p><p><a href="'+esc(unsubscribe)+'">Desativar notificações</a></p>'});
 await db.query("UPDATE release_deliveries SET state='sent' WHERE version=$1 AND recipient=$2",[release.version,u.id]);
 }catch(e){console.error('Release delivery failed',e.code||e.name);await db.query("UPDATE release_deliveries SET state='failed' WHERE version=$1 AND recipient=$2",[release.version,u.id])}}
 }finally{await db.end();smtp.close()}
}
