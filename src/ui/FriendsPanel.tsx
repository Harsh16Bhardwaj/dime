import {useState,useEffect,useCallback} from 'react';
import {api} from '../services/api';
import type {OnlineClient} from '../services/online';
import type {ArenaId} from '../engine/arenas';
interface Friend{id:string;username:string;status:string;incoming:boolean;online:boolean;playing:boolean;}
export function FriendsPanel({client,arena,onClose}:{client:OnlineClient;arena:ArenaId;onClose:()=>void}){
 const [friends,setFriends]=useState<Friend[]>([]),[name,setName]=useState(''),[error,setError]=useState(''),[page,setPage]=useState(0);
 const refresh=useCallback(async()=>{try{setFriends((await api<{friends:Friend[]}>('/friends')).friends);}catch(e){setError((e as Error).message);}},[]);
 useEffect(()=>{void refresh();const timer=setInterval(()=>void refresh(),4000);return()=>clearInterval(timer);},[refresh]);
 const act=async(path:string,data:unknown)=>{try{await api(path,data);await refresh();setError('');}catch(e){setError((e as Error).message);}};
 return <aside className="friends-panel" role="dialog" aria-label="Friends"><header><h2>FRIENDS</h2><button aria-label="Close friends" onClick={onClose}>×</button></header><form onSubmit={e=>{e.preventDefault();void act('/friends',{username:name});setName('');}}><input aria-label="Friend username" placeholder="USERNAME" value={name} maxLength={20} onChange={e=>setName(e.target.value)}/><button disabled={!name.trim()}>ADD</button></form>
 <div className="friend-list">{friends.slice(page*5,page*5+5).map(f=><article key={f.id}><strong>{f.username}</strong><span>{f.status==='pending'?'PENDING':f.playing?'IN MATCH':f.online?'ONLINE':'OFFLINE'}</span><div>{f.status==='pending'&&f.incoming?<button onClick={()=>void act('/friends/accept',{id:f.id})}>ACCEPT</button>:f.status==='accepted'?<button disabled={!f.online||f.playing||!!client.session} onClick={()=>client.send({type:'invite',to:f.id,arena})}>INVITE</button>:null}<button aria-label={`Remove ${f.username}`} onClick={()=>void act('/friends/remove',{id:f.id})}>×</button></div></article>)}{!friends.length&&<strong>NO FRIENDS YET</strong>}</div>
 <footer><button disabled={page===0} onClick={()=>setPage(p=>p-1)}>‹</button><span>{page+1}</span><button disabled={(page+1)*5>=friends.length} onClick={()=>setPage(p=>p+1)}>›</button></footer>{error&&<p role="alert">{error}</p>}</aside>;
}
