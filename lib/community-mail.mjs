export const communityMailDDL="CREATE TABLE IF NOT EXISTS mail_campaigns(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, unique_key text UNIQUE, post_id bigint REFERENCES institution_posts ON DELETE SET NULL, subject text NOT NULL, body text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());\nCREATE TABLE IF NOT EXISTS mail_campaign_deliveries(campaign bigint NOT NULL REFERENCES mail_campaigns ON DELETE CASCADE, recipient bigint NOT NULL REFERENCES users ON DELETE CASCADE, state text NOT NULL DEFAULT 'queued', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), address text, PRIMARY KEY(campaign,recipient));\nCREATE TABLE IF NOT EXISTS member_mail_log(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,recipient bigint NOT NULL REFERENCES users ON DELETE CASCADE,subject text NOT NULL,address text NOT NULL,state text NOT NULL,created_at timestamptz NOT NULL DEFAULT now());\nCREATE INDEX IF NOT EXISTS member_mail_log_created ON member_mail_log(created_at DESC);\nCREATE INDEX IF NOT EXISTS mail_campaign_queue ON mail_campaign_deliveries(state,created_at);";
export const initialTitle="Um espaço construído por todos";
export const initialBody="Olá!\n\nO OurPlace está dando seus primeiros passos, e queremos reforçar uma ideia importante sobre a nossa comunidade: este espaço pertence a todos os seus membros.\n\nQualquer membro pode criar comunidades sobre seus interesses, iniciar conversas, propor enquetes, organizar eventos e convidar pessoas de sua confiança.\n\nOs convites disponíveis em sua conta são seus. Não é necessário solicitar autorização à Administração, e seus convidados não precisam conhecer o fundador ou os demais membros. Basta respeitar as condições de ingresso da plataforma, incluindo a idade mínima de 18 anos.\n\nQueremos que o OurPlace desenvolva sua própria identidade a partir dos interesses, das amizades e das iniciativas de seus membros.\n\nFique à vontade para explorar, experimentar e contribuir da maneira que preferir, sem qualquer obrigação de participação.\n\nAté mais!\n\nAdministração";
export const eligible="mail_release AND banned_at IS NULL AND (jailed_until IS NULL OR jailed_until<=now())";
export const mailProduction=env=>env.OURPLACE_ENV==='production'&&env.NETLIFY_DEV!=='true';
export async function ensureCommunityMail(tx,seed=false){
 return tx(async run=>{
 await run('SELECT pg_advisory_xact_lock(91212,4)');
 for(const sql of communityMailDDL.split(';').map(x=>x.trim()).filter(Boolean))await run(sql);
 if(!seed)return;
 const [existing]=await run("SELECT id FROM mail_campaigns WHERE unique_key='community-autonomy-2026-12-12'");
 if(existing)return;
 const [founder]=await run("SELECT id FROM users WHERE member_number=1 AND role='admin' LIMIT 1");
 if(!founder)return;
 const [post]=await run("INSERT INTO institution_posts(space,author,body) VALUES('gazette',$1,$2) RETURNING id",[founder.id,initialTitle+'\n\n'+initialBody]);
 await enqueueCampaign(run,post.id,'OurPlace — '+initialTitle,initialBody,'community-autonomy-2026-12-12');
 });
}
export async function enqueueCampaign(run,post,subject,body,key=null){
 const [c]=await run("INSERT INTO mail_campaigns(post_id,subject,body,unique_key) VALUES($1,$2,$3,$4) RETURNING id",[post,subject,body,key]);
 await run("INSERT INTO mail_campaign_deliveries(campaign,recipient) SELECT $1,id FROM users WHERE "+eligible,[c.id]);
 return c.id;
}
export async function sendCampaignBatch({run,send,token,unsubscribeUrl,postUrl,limit=2}){
 const rows=await run("SELECT d.campaign,d.recipient,c.subject,c.body,c.post_id FROM mail_campaign_deliveries d JOIN mail_campaigns c ON c.id=d.campaign WHERE d.state='queued' ORDER BY d.created_at,d.campaign,d.recipient LIMIT $1",[limit]);
 for(const r of rows){
 const claimed=await run("UPDATE mail_campaign_deliveries SET state='claimed',updated_at=now() WHERE campaign=$1 AND recipient=$2 AND state='queued' RETURNING recipient",[r.campaign,r.recipient]);if(!claimed.length)continue;
 const finish=(state,address=null)=>run("UPDATE mail_campaign_deliveries SET state=$3,address=$4,updated_at=now() WHERE campaign=$1 AND recipient=$2",[r.campaign,r.recipient,state,address]);
 let address=null;
 try{
 const [u]=await run("UPDATE users SET unsubscribe_key=coalesce(unsubscribe_key,$2) WHERE id=$1 AND "+eligible+" RETURNING email,unsubscribe_key",[r.recipient,token()]);
 if(!u){await finish('skipped');continue}
 address=u.email;
 await send({to:address,subject:r.subject,body:r.body,url:postUrl(r.post_id),unsubscribe:unsubscribeUrl(u.unsubscribe_key)});
 await finish('sent',address);
 }catch{await finish('failed',address)}
 }
 return rows.length;
}
