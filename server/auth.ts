import {randomBytes,createHash,scrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import type {IncomingMessage,ServerResponse} from 'node:http';
import type {Store} from './store';
const derive=promisify(scrypt);
export async function hashPassword(password:string){if(typeof password!=='string'||password.length<10||password.length>128)throw Error('Password must be 10–128 characters.');const salt=randomBytes(16).toString('hex');const hash=await derive(password,salt,64) as Buffer;return salt+':'+hash.toString('hex');}
export async function verifyPassword(password:string,encoded:string){if(typeof password!=='string'||password.length>128)return false;const [salt,hex]=encoded.split(':');const hash=await derive(password,salt,64) as Buffer;const expected=Buffer.from(hex,'hex');return hash.length===expected.length&&timingSafeEqual(hash,expected);}
export const digest=(token:string)=>createHash('sha256').update(token).digest('hex');
export function sessionToken(req:IncomingMessage){return /(?:^|;\s*)dime_session=([^;]+)/.exec(req.headers.cookie??'')?.[1]??'';}
export async function authenticated(store:Store,req:IncomingMessage){const row=await store.one('SELECT user_id FROM dime.sessions WHERE token=? AND expires>?',digest(sessionToken(req)),Date.now()) as {user_id:string}|undefined;return row?.user_id;}
export async function issueSession(store:Store,id:string,res:ServerResponse){const token=randomBytes(32).toString('hex');await store.run('DELETE FROM dime.sessions WHERE expires<?',Date.now());await store.run('INSERT INTO dime.sessions VALUES(?,?,?)',digest(token),id,Date.now()+30*86400000);res.setHeader('Set-Cookie',`dime_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000${process.env.DIME_SECURE_COOKIE==='true'?'; Secure':''}`);}
export function sameOrigin(req:IncomingMessage){try{const origin=new URL(req.headers.origin??'');return ['http:','https:'].includes(origin.protocol)&&(origin.host===req.headers.host||origin.origin===process.env.DIME_ORIGIN);}catch{return false;}}
