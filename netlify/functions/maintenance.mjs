import pg from 'pg';
import {maintainFrequency} from '../../lib/frequency.mjs';
import {collectQuotaHistory} from '../../lib/quota.mjs';
export const config={schedule:'15 6 * * *'};
export default async function maintenance(){
 if(process.env.OURPLACE_ENV!=='production'||process.env.NETLIFY_DEV==='true'||!process.env.DATABASE_URL)return;
 const db=new pg.Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:5000});
 await db.connect();
 try{await db.query('BEGIN');for(const table of ['sessions','tokens','attempts'])await db.query('DELETE FROM '+table+' WHERE expires<=now()');await db.query('DELETE FROM lastfm_cache WHERE expires<=now()');await db.query("DELETE FROM lastfm_metrics WHERE day<(now() AT TIME ZONE 'UTC')::date-89");await db.query("DELETE FROM operational_counts WHERE day<current_date-89");await db.query("INSERT INTO operational_counts(kind,count) VALUES('maintenance_success',1) ON CONFLICT(day,kind) DO UPDATE SET count=operational_counts.count+1");await db.query("DO $$ BEGIN IF to_regclass('member_mail_log') IS NOT NULL THEN DELETE FROM member_mail_log WHERE created_at<now()-interval '90 days'; END IF; IF to_regclass('mail_campaign_deliveries') IS NOT NULL THEN UPDATE mail_campaign_deliveries SET address=NULL WHERE updated_at<now()-interval '90 days' AND address IS NOT NULL; END IF; END $$");await maintainFrequency((sql,args)=>db.query(sql,args).then(r=>r.rows));await db.query('COMMIT');try{await collectQuotaHistory((sql,args)=>db.query(sql,args).then(r=>r.rows),process.env)}catch{console.error('Quota history collection failed')}}catch(e){await db.query('ROLLBACK');throw e}finally{await db.end()}
}
