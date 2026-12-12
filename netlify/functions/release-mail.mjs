import pg from 'pg';
import nodemailer from 'nodemailer';
import {randomBytes} from 'node:crypto';
import {ensureCommunityMail,sendCampaignBatch} from '../../lib/community-mail.mjs';
import {release,releases,releaseTitle,releaseBody,emailBody} from '../../lib/release.mjs';
export const config={schedule:'0 * * * *'};
export default async function releaseMail(){
 if(process.env.OURPLACE_ENV!=='production'||process.env.NETLIFY_DEV==='true'||!process.env.DATABASE_URL)return;
 const db=new pg.Pool({connectionString:process.env.DATABASE_URL,max:1,connectionTimeoutMillis:5000});
 const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let smtp;
 const port=Number(process.env.SMTP_PORT||587);
 const makeSmtp=()=>nodemailer.createTransport({host:process.env.SMTP_HOST,port,secure:port===465,requireTLS:port!==465,auth:{user:process.env.SMTP_USER,pass:process.env.SMTP_PASS},connectionTimeout:4000,greetingTimeout:4000,socketTimeout:5000});
 try{
 // Backfill editorial aliases without changing the original delivery ledger.
 for(const r of releases){
  await db.query('INSERT INTO release_announcements(version,title,body,published_at) VALUES($1,$2,$3,coalesce($4::timestamptz,now())) ON CONFLICT DO NOTHING',[r.version,releaseTitle(r),releaseBody(r),r.day||null]);
 }
 const run=(sql,args=[])=>db.query(sql,args).then(r=>r.rows);
 await ensureCommunityMail(async fn=>{const c=await db.connect();try{await c.query('BEGIN');const result=await fn((s,p=[])=>c.query(s,p).then(r=>r.rows));await c.query('COMMIT');return result}catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}},true);
 if(process.env.RELEASE_EMAILS_ENABLED!=='true'||!process.env.APP_URL||!process.env.SMTP_HOST||!process.env.MAIL_FROM)return;
 smtp=makeSmtp();
 const campaignCount=await sendCampaignBatch({run,token:()=>randomBytes(32).toString('hex'),unsubscribeUrl:k=>new URL('/#unsubscribe/'+k,process.env.APP_URL).href,postUrl:id=>new URL('/#institution/gazette'+(id?'/p'+id:''),process.env.APP_URL).href,send:async m=>{await smtp.sendMail({from:process.env.MAIL_FROM,to:m.to,subject:m.subject,text:m.body+'\n'+m.url+'\nDesativar notificações: '+m.unsubscribe,html:'<h1>OurPlace</h1><h2>'+esc(m.subject)+'</h2><p>'+esc(m.body).replace(/\n/g,'<br>')+'</p><p><a href="'+esc(m.url)+'">Diário Oficial</a></p><p><a href="'+esc(m.unsubscribe)+'">Desativar notificações</a></p>'})}});
 if(campaignCount)return;
 // Continue pending batches even when a subsequent minor version is deployed.
 const major=releases.filter(x=>x.kind==='major'&&!x.historical).at(-1);
 if(!major)return;
 const announcement={version:major.version,title:releaseTitle(major),body:emailBody(major)};
 const {rows}=await db.query("SELECT u.id,u.email FROM users u JOIN release_announcements a ON a.version=$1 WHERE u.mail_release AND u.banned_at IS NULL AND (u.jailed_until IS NULL OR u.jailed_until<=now()) AND u.created_at<=a.published_at AND NOT EXISTS(SELECT 1 FROM release_deliveries d WHERE d.version=$1 AND d.recipient=u.id) ORDER BY u.id LIMIT 2",[announcement.version]);
 if(!rows.length)return;
 for(const u of rows){const claim=await db.query("INSERT INTO release_deliveries(version,recipient) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING recipient",[announcement.version,u.id]);if(!claim.rowCount)continue;try{
 const p=(await db.query('UPDATE users SET unsubscribe_key=coalesce(unsubscribe_key,$2) WHERE id=$1 AND mail_release AND banned_at IS NULL AND (jailed_until IS NULL OR jailed_until<=now()) RETURNING email,unsubscribe_key',[u.id,randomBytes(32).toString('hex')])).rows[0];if(!p){await db.query("UPDATE release_deliveries SET state='skipped' WHERE version=$1 AND recipient=$2",[announcement.version,u.id]);continue}
 const unsubscribe=new URL('/#unsubscribe/'+p.unsubscribe_key,process.env.APP_URL).href,url=new URL('/#institution/gazette',process.env.APP_URL).href;
 await smtp.sendMail({from:process.env.MAIL_FROM,to:p.email,subject:announcement.title,text:announcement.body+'\n'+url+'\nDesativar notificações: '+unsubscribe,html:'<h1 style="color:#5388bd">Our<span style="color:#db77a6">Place</span></h1><h2>'+esc(announcement.title)+'</h2><p>'+esc(announcement.body).replace(/\n/g,'<br>')+'</p><p><a href="'+esc(url)+'">Diário Oficial</a></p><p><a href="'+esc(unsubscribe)+'">Desativar notificações</a></p>'});
 await db.query("UPDATE release_deliveries SET state='sent' WHERE version=$1 AND recipient=$2",[announcement.version,u.id]);try{await run("INSERT INTO member_mail_log(recipient,subject,address,state) VALUES($1,$2,$3,'sent')",[u.id,announcement.title,p.email])}catch{console.error('Release mail log unavailable')}
 }catch(e){console.error('Release delivery failed',e.code||e.name);await db.query("UPDATE release_deliveries SET state='failed' WHERE version=$1 AND recipient=$2",[announcement.version,u.id])}}
 }finally{await db.end();smtp?.close()}
}
