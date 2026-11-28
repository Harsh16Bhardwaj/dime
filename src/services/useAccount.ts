import {useState,useEffect,useCallback} from 'react';
import {api} from './api';
import type {AccountData} from './api';
import type {EconomyOperation} from '../domain/economy';
export function useAccount(){
 const [data,setData]=useState<AccountData|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const refresh=useCallback(async()=>{try{setData(await api<AccountData>('/me'));setError('');}catch{setData(null);}finally{setLoading(false);}},[]);
 useEffect(()=>{void refresh();window.addEventListener("dime-account-refresh",refresh);return()=>window.removeEventListener("dime-account-refresh",refresh);},[refresh]);
 const login=async(login:string,password:string)=>{const d=await api<AccountData>('/login',{login,password});setData(d);};
 const register=async(username:string,email:string,password:string)=>{const d=await api<AccountData>('/register',{username,email,password});setData(d);};
 const logout=async()=>{await api('/logout',{});setData(null);};
 const act=useCallback(async(_id:string,operation:EconomyOperation,operationId:string=crypto.randomUUID())=>{try{const d=await api<AccountData>('/economy',{operation,operationId});setData(d);return d.profile;}catch(e){setError((e as Error).message);throw e;}},[]);
 return {data,profile:data?.profile??null,stats:data?.stats,loading,error,login,register,logout,refresh,act};
}
