/** Shared keyboard boundary for all game overlays, including nested component details. */
export function installModalKeyboard(){
  let current:HTMLElement|null=null,returnTo:HTMLElement|null=null;
  const controls=()=>current?[...current.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),[tabindex="0"]')].filter(el=>el.getClientRects().length>0):[];
  const sync=()=>{
    const next=[...document.querySelectorAll<HTMLElement>('[role="dialog"],[role="alertdialog"]')].at(-1)??null;
    if(current===next)return;
    if(next){if(!current)returnTo=document.activeElement as HTMLElement;window.dispatchEvent(new Event('blur'));current=next;next.tabIndex=-1;(controls()[0]??next).focus();}
    else{current=null;if(returnTo?.isConnected)returnTo.focus();returnTo=null;}
  };
  const key=(e:KeyboardEvent)=>{
    if(!current)return;
    if(e.key==='Escape'){const close=current.querySelector<HTMLElement>('[aria-label^="Close"],[data-dialog-close]');if(close){e.preventDefault();e.stopPropagation();close.click();}}
    if(e.key==='Tab'){const list=controls(),index=list.indexOf(document.activeElement as HTMLElement);if(!list.length){e.preventDefault();current.focus();}else if(index<0||e.shiftKey&&index===0||!e.shiftKey&&index===list.length-1){e.preventDefault();list[e.shiftKey?list.length-1:0].focus();}}
  };
  const observer=new MutationObserver(sync);observer.observe(document.body,{childList:true,subtree:true});document.addEventListener('keydown',key,true);sync();
  return()=>{observer.disconnect();document.removeEventListener('keydown',key,true);};
}
