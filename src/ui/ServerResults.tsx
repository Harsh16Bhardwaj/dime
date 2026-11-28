import {useEffect,useState} from 'react';
import {api} from '../services/api';
import {forgeLevel} from '../domain/economy';
import type {LocalProfile} from '../domain/economy';
import type {MatchResult} from '../engine/contracts';
interface Row{personalResult?:MatchResult|null;reward?:number;id:string;mode:string;players:string;result:string;created:string;}
export function ServerResults({profile}:{profile:LocalProfile}){
 const [rows,setRows]=useState<Row[]>([]),[index,setIndex]=useState(0),[error,setError]=useState(''),[loading,setLoading]=useState(true);
 useEffect(()=>{void api<{matches:Row[]}>('/history').then(d=>setRows(d.matches)).catch(e=>setError((e as Error).message)).finally(()=>setLoading(false));},[profile.id]);
 const row=rows[index],result=row?(row.personalResult??profile.matches[row.id]?.completed??JSON.parse(row.result)) as MatchResult:null,seat=row?(JSON.parse(row.players) as string[]).indexOf(profile.id):0,won=row?.personalResult||row&&profile.matches[row.id]?.completed?result?.winnerId==='player':result?.winnerId===(seat===0?'player':seat===1?'rival':`blade-${seat+1}`),level=forgeLevel(profile);
 return <section className="game-results server-results"><h2>{loading?'LOADING':row?won?'VICTORY':result?.winnerId?'DEFEAT':'DRAW':'RESULTS'}</h2>{row?<><div className="result-selector"><button disabled={index>=rows.length-1} aria-label="Older match" onClick={()=>setIndex(index+1)}>‹</button><h3>{row.mode==='online'?'ONLINE':'OFFLINE'} · {new Date(row.created).toLocaleDateString()}</h3><button disabled={index===0} aria-label="Newer match" onClick={()=>setIndex(index-1)}>›</button></div><div className="result-numbers"><div><strong>+{row.reward??profile.matches[row.id]?.reward??0}</strong><small>CREDITS</small></div><div><strong>{((result?.tick??0)/60).toFixed(0)}s</strong><small>{result?.reason.toUpperCase()}</small></div><div><strong>{level.level}</strong><small>FORGE</small></div></div></>:!loading&&<p>No completed duels.</p>}<a className="game-primary" href="#arena">ARENA</a>{error&&<div className="game-scrim"><section className="game-dialog" role="alertdialog" aria-modal="true" aria-label="Results error"><p>{error}</p><button className="game-primary" onClick={()=>setError('')}>Okay</button></section></div>}</section>;
}
