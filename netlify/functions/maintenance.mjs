import pg from 'pg';
export const config={schedule:'15 6 * * *'};
export default async function maintenance(){
 if(process.env.CONTEXT!=='production'||process.env.NETLIFY_DEV==='true'||!process.env.DATABASE_URL)return;
 const db=new pg.Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:5000});
 await db.connect();
 try{await db.query('BEGIN');for(const table of ['sessions','tokens','attempts'])await db.query('DELETE FROM '+table+' WHERE expires<=now()');await db.query("DELETE FROM operational_counts WHERE day<current_date-89");await db.query('COMMIT')}catch(e){await db.query('ROLLBACK');throw e}finally{await db.end()}
}
