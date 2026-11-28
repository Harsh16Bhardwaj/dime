import {useEffect,useRef,useState} from 'react';
export function MockAd({onClose}:{onClose:(reason:'dismissed'|'cancelled'|'abandoned')=>void}){
 const [remaining,setRemaining]=useState(5),callback=useRef(onClose);callback.current=onClose;
 useEffect(()=>{let n=5;const timer=window.setInterval(()=>{n--;setRemaining(n);if(n<=0){clearInterval(timer);callback.current('dismissed');}},1000);
 const hidden=()=>{if(document.hidden)callback.current('abandoned');};document.addEventListener('visibilitychange',hidden);
 return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',hidden);};},[]);
 return <div className="game-scrim ad-scrim"><section className="game-dialog mock-ad" role="dialog" aria-modal="true" aria-label="Mock advertisement"><button className="dialog-close" aria-label="Close advertisement" onClick={()=>onClose('dismissed')}>×</button><small>DEMO AD · NO AD NETWORK</small><div className="ad-emblem">D</div><h2>DIME</h2><p>Mock sponsor placement</p><button className="game-primary" onClick={()=>onClose('dismissed')}>Continue · {Math.max(0,remaining)}s</button></section></div>;
}
