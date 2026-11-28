import {useMemo,useEffect,useState} from 'react';
import {OnlineClient} from './online';
export function useOnline(id?:string){const client=useMemo(()=>id?new OnlineClient():null,[id]);const [,setVersion]=useState(0);useEffect(()=>{if(!client)return;const off=client.subscribe(()=>setVersion(v=>v+1));client.connect();return()=>{off();client.close();};},[client]);return client;}
