import type {RenderSession} from '../engine/session';
import type {ControlInput,MatchConfig,MatchSnapshot,GameEvent} from '../engine/contracts';
export class RemoteSession implements RenderSession{
 engine:{config:MatchConfig};current:MatchSnapshot;previous:MatchSnapshot;events:GameEvent[]=[];paused=false;pauseReason='';alpha=1;launchProgress=0;
 presentation={fps:0,meanFrameMs:0,p95FrameMs:0,dpr:1,calls:0,triangles:0,geometries:0,textures:0};
 private inputAge=0;private sinceSnapshot=0;private seq=0;private pendingDash=false;private pendingPower=false;private published=-1;
 constructor(readonly id:string,readonly seat:number,config:MatchConfig,snapshot:MatchSnapshot,private send:(data:unknown)=>void){this.engine={config:{...config,builds:seat===1?[config.builds[1],config.builds[0]]:config.builds}};this.current=this.map(snapshot);this.previous=this.current;}
 private alias(id:string|undefined|null){return this.seat===1?id==='player'?'rival':id==='rival'?'player':id:id;}
 private map(snapshot:MatchSnapshot):MatchSnapshot{const clone=structuredClone(snapshot);clone.blades=clone.blades.map(b=>({...b,id:this.alias(b.id)!})).sort((a,b)=>a.id==='player'?-1:b.id==='player'?1:0);if(clone.result)clone.result.winnerId=this.alias(clone.result.winnerId)??null;return clone;}
 update(snapshot:MatchSnapshot,events:GameEvent[]=[]){this.previous=this.current;this.current=this.map(snapshot);this.sinceSnapshot=0;this.events.push(...events.map(e=>({...e,participantId:this.alias(e.participantId)??undefined,otherId:this.alias(e.otherId)??undefined})));this.events=this.events.slice(-500);}
 advance(dt:number,input:ControlInput,onHud:(s:MatchSnapshot)=>void){this.launchProgress=this.current.tick>0?1:Math.min(1,this.launchProgress+dt/3);if(this.current.tick===0&&this.launchProgress<1)onHud({...this.current});this.sinceSnapshot+=dt;this.alpha=Math.min(1,this.sinceSnapshot/(4/60));this.inputAge+=dt;this.pendingDash||=!!input.dash;this.pendingPower||=input.discharge;
  if(this.inputAge>=1/30&&!this.current.result){this.inputAge=0;this.send({type:'input',matchId:this.id,seq:++this.seq,input:{...input,dash:this.pendingDash,discharge:input.discharge||this.pendingPower}});this.pendingDash=false;this.pendingPower=false;}
  if(this.published!==this.current.tick||this.current.result){this.published=this.current.tick;onHud(this.current);}
 }
}
export interface Invite{token:string;from:string;arena:string;}
export class OnlineClient{
 socket:WebSocket|null=null;session:RemoteSession|null=null;connected=false;waiting=false;error='';invite:Invite|null=null;finished=false;
 private listeners=new Set<()=>void>();private stopped=false;private retry:ReturnType<typeof setTimeout>|undefined;
 subscribe(fn:()=>void){this.listeners.add(fn);return()=>{this.listeners.delete(fn);};}
 private notify(){for(const fn of this.listeners)fn();}
 connect(){this.stopped=false;const ws=new WebSocket(`${location.protocol==='https:'?'wss':'ws'}://${location.host}/ws`);this.socket=ws;
  ws.onopen=()=>{if(this.socket!==ws)return;this.connected=true;this.error='';this.notify();};
  ws.onmessage=e=>{if(this.socket!==ws)return;const m=JSON.parse(e.data);if(m.type==='match'){this.session=new RemoteSession(m.id,m.seat,m.config,m.snapshot,d=>this.send(d));this.waiting=false;this.finished=false;this.notify();}
   if(m.type==='snapshot'&&this.session&&this.session.id===m.id)this.session.update(m.snapshot,m.events);
   if(m.type==='finished'&&this.session&&this.session.id===m.id){this.session.update(m.snapshot);this.finished=true;this.notify();window.dispatchEvent(new Event('dime-account-refresh'));}
   if(m.type==='waiting'){this.waiting=true;this.notify();}if(m.type==='idle'){this.session=null;this.waiting=false;this.finished=false;this.notify();}
   if(m.type==='error'||m.type==='notice'){this.error=m.message;this.notify();}if(m.type==='invite'){this.invite=m;this.notify();}
  };
  ws.onclose=e=>{if(this.socket!==ws)return;this.connected=false;this.notify();if(!this.stopped&&![4001,4002].includes(e.code))this.retry=setTimeout(()=>this.connect(),2000);};ws.onerror=()=>{};
 }
 send(data:unknown){if(this.socket?.readyState===1)this.socket.send(JSON.stringify(data));else{this.error='Connecting to match server…';this.notify();}}
 dismiss(){this.error='';this.invite=null;this.notify();}
 leave(){this.send({type:'leave'});this.session=null;this.waiting=false;this.finished=false;this.notify();}
 close(){this.stopped=true;clearTimeout(this.retry);const socket=this.socket;this.socket=null;this.connected=false;socket?.close();this.listeners.clear();}
}
