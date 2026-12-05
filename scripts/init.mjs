import pg from 'pg';import {readFile} from 'node:fs/promises';import {hash,password} from '../lib/security.mjs';
const {DATABASE_URL,ADMIN_EMAIL,ADMIN_PASSWORD}=process.env;
if(!DATABASE_URL||!ADMIN_EMAIL||!ADMIN_PASSWORD)throw Error('Configure DATABASE_URL, ADMIN_EMAIL e ADMIN_PASSWORD');
const db=new pg.Client({connectionString:DATABASE_URL});await db.connect();
try{await db.query(await readFile(new URL('../db/schema.sql',import.meta.url),'utf8'));await db.query("INSERT INTO users(email,password,first_name,last_name,role) VALUES($1,$2,'Tiago','Custódio','admin') ON CONFLICT(email) DO NOTHING",[ADMIN_EMAIL.trim().toLowerCase(),hash(password(ADMIN_PASSWORD))]);console.log('Banco inicializado; administrador criado se inexistente.')}finally{await db.end()}
