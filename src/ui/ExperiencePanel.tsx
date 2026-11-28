import {useState} from 'react';
import type {useExperience} from '../services/useExperience';
import {purchaseMetrics} from '../domain/experiments';
import {setPreviewAds} from '../services/flags';
export function ExperiencePanel({experience}:{experience:ReturnType<typeof useExperience>}){
 const [page,setPage]=useState(0),s=experience.state;if(!s)return <p>{experience.error||'Loading configuration…'}</p>;
 const metrics=purchaseMetrics(s),events=[...s.events].reverse(),pages=Math.max(1,Math.ceil(events.length/4));
 return <div className="experience-panel"><p className="provider-badge">{experience.provider==='flagsmith'?s.assignment.source==='flagsmith'?'LIVE · Connected to Flagsmith':'LIVE · Saved local assignment retained':experience.provider==='fallback'?'SAFE FALLBACK · Flagsmith unavailable':'LOCAL PREVIEW · Flagsmith not connected'}</p>
 <div className="experience-values"><span>Onboarding<strong>{s.assignment.focus}</strong></span><span>Ad placement<strong>{s.assignment.adPolicy}</strong></span><span>Progress<strong>{s.completed.length} matches</strong></span></div>
 {experience.provider==='preview'&&<label className="preview-switch">Mock ads<input type="checkbox" aria-label="Enable mock ads" checked={experience.adsEnabled} onChange={e=>setPreviewAds(e.target.checked)}/></label>}
 <p>First subsequent purchase: {String(metrics.firstSubsequentSlot??'—')} · Purchased slots: {metrics.distinctSlots}</p>
 <div className="experience-event-list">{events.slice(Math.min(page,pages-1)*4,Math.min(page,pages-1)*4+4).map(e=><div key={e.id}><strong>{e.type}</strong><small>{e.data.phase?String(e.data.phase):e.data.matchId?String(e.data.matchId).slice(0,8):e.data.variant?String(e.data.variant):new Date(e.at).toLocaleTimeString()}</small></div>)}</div>
 <div className="event-pages"><button aria-label="Newer events" disabled={page<=0} onClick={()=>setPage(page-1)}>‹</button><span>{Math.min(page,pages-1)+1} / {pages} · {events.length} events</span><button aria-label="Older events" disabled={page>=pages-1} onClick={()=>setPage(page+1)}>›</button></div></div>;
}
