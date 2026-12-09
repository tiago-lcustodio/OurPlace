import pg from 'pg';import {readFile} from 'node:fs/promises';
if(!process.env.DATABASE_URL)throw Error('Configure DATABASE_URL');
if(process.env.OURPLACE_ENV==='production'&&!process.argv.includes('--allow-production'))throw Error('Migração de produção exige --allow-production');
const db=new pg.Client({connectionString:process.env.DATABASE_URL});await db.connect();
try{await db.query('BEGIN');await db.query(await readFile(new URL('../db/migrations/0100-lastfm-guard.sql',import.meta.url),'utf8'));await db.query('COMMIT');console.log('Migração 0.10.0 concluída.')}catch(e){await db.query('ROLLBACK');throw e}finally{await db.end()}
