// Board markings and local play records. No engine assistance in online games.
export const TITLES={Shadow:'Into the Darkness',Titan:'Giant Slayer',Omega:'Limit Breaker',Nyro:'Beyond the Impossible'};
const OPENINGS=[
 ['e4 e5 Nf3 Nc6 Bb5','Ruy Lopez'],['e4 e5 Nf3 Nc6 Bc4','Italian Game'],['e4 e5 Nf3 Nc6 d4','Scotch Game'],['e4 c5','Sicilian Defense'],['e4 e6','French Defense'],['e4 c6','Caro-Kann Defense'],['e4 d5','Scandinavian Defense'],['d4 d5 c4','Queen’s Gambit'],['d4 Nf6 c4 g6','King’s Indian Defense setup'],['d4 Nf6 c4 e6','Indian Defense'],['d4 f5','Dutch Defense'],['c4','English Opening'],['Nf3','Réti Opening'],['e4 e5','Open Game'],['d4 d5','Closed Game'],['e4','King’s Pawn Opening'],['d4','Queen’s Pawn Opening']];
export function opening(history){const line=history.map(m=>typeof m==='string'?m:m.san).join(' ');return OPENINGS.filter(([p])=>line===p||line.startsWith(p+' ')).sort((a,b)=>b[0].length-a[0].length)[0]?.[1]||'Starting position';}
export function material(history){const w=[],b=[],v={p:1,n:3,b:3,r:5,q:9,k:0};for(const m of history)if(m.captured)(m.color==='w'?w:b).push(m.captured);return {w,b,delta:w.reduce((a,p)=>a+v[p],0)-b.reduce((a,p)=>a+v[p],0)}}
export function records(uid){try{return JSON.parse(localStorage.getItem('bf7-records:'+uid)||'[]').slice(0,500)}catch{return []}}
export function record(uid,entry){if(!uid)return [];const old=records(uid);if(old.some(r=>r.id===entry.id))return old;const list=[entry,...old].slice(0,500);try{localStorage.setItem('bf7-records:'+uid,JSON.stringify(list))}catch{}return list}
export function summaries(rows){let streak=0;for(const r of rows){if(r.result!=='win')break;streak++}return {wins:rows.filter(x=>x.result==='win').length,losses:rows.filter(x=>x.result==='loss').length,draws:rows.filter(x=>x.result==='draw').length,streak,titles:[...new Set(rows.filter(x=>x.result==='win'&&!x.assisted&&TITLES[x.bot]).map(x=>TITLES[x.bot]))]}}
export function dateIndex(length){const d=new Date();return Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000)%length;}
export function attachMarkings(board,selector='.square[data-square]'){
 if(!board||board.dataset.bfMarkings)return;board.dataset.bfMarkings='true';board.style.position='relative';
 let marks=[],drag=null,preview=null;let canvas;
 function sq(e){return document.elementFromPoint(e.clientX,e.clientY)?.closest(selector)?.dataset.square}
 function draw(){
  const rect=board.getBoundingClientRect();if(!rect.width)return;
  if(!canvas?.isConnected){canvas=document.createElement('canvas');canvas.className='bf-markings';canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:18';board.append(canvas)}
  const ratio=Math.min(2,devicePixelRatio||1);canvas.width=Math.round(board.clientWidth*ratio);canvas.height=Math.round(board.clientHeight*ratio);
  const c=canvas.getContext('2d');c.scale(ratio,ratio);
  for(const m of [...marks,...(preview?[preview]:[])]){
   const a=board.querySelector(selector+'[data-square="'+m.from+'"]')?.getBoundingClientRect(),b=board.querySelector(selector+'[data-square="'+m.to+'"]')?.getBoundingClientRect();if(!a||!b)continue;
   const ox=rect.left+board.clientLeft,oy=rect.top+board.clientTop,x=a.left-ox+a.width/2,y=a.top-oy+a.height/2,X=b.left-ox+b.width/2,Y=b.top-oy+b.height/2;
   c.strokeStyle='#f59a32db';c.fillStyle='#f59a3255';c.lineWidth=a.width*.12;
   if(m.from===m.to){c.fillRect(a.left-ox,a.top-oy,a.width,a.height);continue;}
   const t=Math.atan2(Y-y,X-x),l=a.width*.31;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(X-l*.65*Math.cos(t),Y-l*.65*Math.sin(t));c.stroke();c.fillStyle='#f59a32db';c.beginPath();c.moveTo(X,Y);c.lineTo(X-l*Math.cos(t)+l*.65*Math.sin(t),Y-l*Math.sin(t)-l*.65*Math.cos(t));c.lineTo(X-l*Math.cos(t)-l*.65*Math.sin(t),Y-l*Math.sin(t)+l*.65*Math.cos(t));c.closePath();c.fill();
  }
 }
 board.addEventListener('contextmenu',e=>{if(e.target.closest(selector))e.preventDefault()});
 board.addEventListener('pointerdown',e=>{if(e.button===0){marks=[];preview=null;draw();return}if(e.button!==2)return;const from=sq(e);if(!from)return;e.preventDefault();e.stopPropagation();drag=from;preview={from,to:from};board.setPointerCapture?.(e.pointerId);draw()},true);
 board.addEventListener('pointermove',e=>{if(!drag)return;const to=sq(e);if(to){preview={from:drag,to};draw()}});
 board.addEventListener('pointerup',e=>{if(!drag)return;const to=sq(e);if(to){const i=marks.findIndex(m=>m.from===drag&&m.to===to);if(i>=0)marks.splice(i,1);else marks.push({from:drag,to})}drag=null;preview=null;draw()});
 board.addEventListener('pointercancel',()=>{drag=null;preview=null;draw()});
 board.addEventListener('bf-clear-markings',()=>{marks=[];preview=null;drag=null;draw()});
 new ResizeObserver(()=>{if(marks.length)draw()}).observe(board);
 const mo=new MutationObserver(()=>{if(marks.length&&!canvas?.isConnected)draw()});mo.observe(board,{childList:true});
}
