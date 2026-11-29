import {Pool} from 'pg';
import type {PoolClient} from 'pg';
import {AsyncLocalStorage} from 'node:async_hooks';
import type {LocalProfile} from '../src/domain/economy';
export interface UserRow{id:string;username:string;email:string;password:string;created:string;}
export class Store{
 readonly pool:Pool;private context=new AsyncLocalStorage<PoolClient>();
 constructor(url:string){const connection=new URL(url);connection.searchParams.set('sslmode','verify-full');this.pool=new Pool({connectionString:connection.toString(),max:8,connectionTimeoutMillis:10000,idleTimeoutMillis:30000,enableChannelBinding:true});this.pool.on('error',()=>{});}
 async init(){await this.pool.query(`CREATE SCHEMA IF NOT EXISTS dime;
 CREATE TABLE IF NOT EXISTS dime.users(id TEXT PRIMARY KEY,username TEXT NOT NULL,email TEXT NOT NULL,password TEXT NOT NULL,created TEXT NOT NULL);
 CREATE UNIQUE INDEX IF NOT EXISTS users_username_key ON dime.users(lower(username));
 CREATE UNIQUE INDEX IF NOT EXISTS users_email_key ON dime.users(lower(email));
 CREATE TABLE IF NOT EXISTS dime.profiles(user_id TEXT PRIMARY KEY REFERENCES dime.users(id),data TEXT NOT NULL,wins INTEGER NOT NULL DEFAULT 0,losses INTEGER NOT NULL DEFAULT 0,draws INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS dime.sessions(token TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES dime.users(id),expires BIGINT NOT NULL);
 CREATE TABLE IF NOT EXISTS dime.friendships(sender TEXT NOT NULL REFERENCES dime.users(id),recipient TEXT NOT NULL REFERENCES dime.users(id),status TEXT NOT NULL CHECK(status IN ('pending','accepted')),PRIMARY KEY(sender,recipient),CHECK(sender<>recipient));
 CREATE UNIQUE INDEX IF NOT EXISTS friendships_pair_key ON dime.friendships(least(sender,recipient),greatest(sender,recipient));
 CREATE TABLE IF NOT EXISTS dime.matches(id TEXT PRIMARY KEY,mode TEXT NOT NULL,players TEXT NOT NULL,config TEXT NOT NULL,result TEXT,frames TEXT,created TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS dime.telemetry(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES dime.users(id),type TEXT NOT NULL,cohort TEXT NOT NULL,data TEXT NOT NULL,created TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS sessions_user_idx ON dime.sessions(user_id);
 CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON dime.sessions(expires);
 CREATE INDEX IF NOT EXISTS telemetry_user_type_idx ON dime.telemetry(user_id,type);
 CREATE INDEX IF NOT EXISTS matches_players_idx ON dime.matches USING gin ((players::jsonb));
 CREATE TABLE IF NOT EXISTS dime.rt_presence(namespace TEXT NOT NULL,user_id TEXT NOT NULL REFERENCES dime.users(id),connection_id TEXT NOT NULL,heartbeat BIGINT NOT NULL,room_id TEXT,PRIMARY KEY(namespace,user_id));
 CREATE TABLE IF NOT EXISTS dime.rt_commands(id BIGSERIAL PRIMARY KEY,namespace TEXT NOT NULL,user_id TEXT NOT NULL,connection_id TEXT NOT NULL,data JSONB NOT NULL,created BIGINT NOT NULL);
 CREATE TABLE IF NOT EXISTS dime.rt_inputs(namespace TEXT NOT NULL,user_id TEXT NOT NULL,connection_id TEXT NOT NULL,data JSONB NOT NULL,updated BIGINT NOT NULL,PRIMARY KEY(namespace,user_id));
 CREATE TABLE IF NOT EXISTS dime.rt_delivery(id BIGSERIAL PRIMARY KEY,namespace TEXT NOT NULL,connection_id TEXT NOT NULL,message JSONB NOT NULL,created BIGINT NOT NULL);
 CREATE TABLE IF NOT EXISTS dime.rt_host(namespace TEXT PRIMARY KEY,owner TEXT NOT NULL,heartbeat BIGINT NOT NULL);
 CREATE INDEX IF NOT EXISTS rt_delivery_connection_idx ON dime.rt_delivery(namespace,connection_id);
 CREATE TABLE IF NOT EXISTS dime.study_runs(id TEXT PRIMARY KEY,actor TEXT NOT NULL,params JSONB NOT NULL,status TEXT NOT NULL,report JSONB,error TEXT,created BIGINT NOT NULL);
 CREATE TABLE IF NOT EXISTS dime.operator_audit(id TEXT PRIMARY KEY,actor TEXT NOT NULL,request JSONB NOT NULL,before_state JSONB,after_state JSONB,status TEXT NOT NULL,error TEXT,created BIGINT NOT NULL);
 CREATE TABLE IF NOT EXISTS dime.schema_migrations(version INTEGER PRIMARY KEY,applied_at TIMESTAMPTZ NOT NULL DEFAULT now());
 INSERT INTO dime.schema_migrations(version) VALUES(1),(2),(3) ON CONFLICT DO NOTHING;`);}
 async all<T=Record<string,unknown>>(sql:string,...args:unknown[]):Promise<T[]>{let n=0;const statement=sql.replace(/\?/g,()=>'$'+(++n));const result=await (this.context.getStore()??this.pool).query(statement,args);return result.rows as T[];}
 async one<T=Record<string,unknown>>(sql:string,...args:unknown[]):Promise<T|undefined>{return (await this.all<T>(sql,...args))[0];}
 async run(sql:string,...args:unknown[]){let n=0;const result=await (this.context.getStore()??this.pool).query(sql.replace(/\?/g,()=>'$'+(++n)),args);return {changes:result.rowCount??0};}
 async transaction<T>(fn:()=>Promise<T>):Promise<T>{const connection=await this.pool.connect();try{await connection.query('BEGIN');const result=await this.context.run(connection,fn);await connection.query('COMMIT');return result;}catch(error){await connection.query('ROLLBACK');throw error;}finally{connection.release();}}
 user(id:string){return this.one<UserRow>('SELECT * FROM dime.users WHERE id=?',id);}
 async profile(id:string,lock=false){const row=await this.one<{data:string}>('SELECT data FROM dime.profiles WHERE user_id=?'+(lock?' FOR UPDATE':''),id);if(!row)throw Error('Account not found.');return JSON.parse(row.data) as LocalProfile;}
 async save(p:LocalProfile){await this.run('UPDATE dime.profiles SET data=? WHERE user_id=?',JSON.stringify(p),p.id);}
 stats(id:string){return this.one<{wins:number;losses:number;draws:number}>('SELECT wins,losses,draws FROM dime.profiles WHERE user_id=?',id);}
 async event(id:string,type:string,data:unknown,key:string){const p=await this.profile(id);await this.run('INSERT INTO dime.telemetry VALUES(?,?,?,?,?,?) ON CONFLICT DO NOTHING',id+':'+key,id,type,JSON.stringify(p.marketCohort??{}),JSON.stringify(data),new Date().toISOString());}
 close(){return this.pool.end();}
}
