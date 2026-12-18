import {Chess} from "https://cdn.jsdelivr.net/npm/chess.js@1.4.0/dist/esm/chess.js";
import {getFunctions,httpsCallable} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-functions.js";
import {getFirestore,collection,doc,onSnapshot,query,orderBy,limit} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import {getChessApp,getPlayerProfile,refreshChessProfile} from './accounts.js';
import {attachMarkings,opening,material} from './features.js';
import {getBotMove} from './engine.js';
let cleanup=[],gameCleanup=null,queueTimer=null,session=0;
const E=(tag,text='',cls='')=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
function B(text,fn){const e=E('button',text);e.type='button';e.onclick=fn;return e}
function add(p,...elements){p.append(...elements);return p}
function fld(p,label,type='text',value=''){const l=E('label',label),i=E('input');i.type=type;i.value=value;l.append(i);p.append(l);return i}
function choose(p,label,values,initial){const l=E('label',label),s=E('select');for(const v of values){const o=E('option',String(v));o.value=v;s.append(o)}s.value=initial;l.append(s);p.append(l);return s}
const db=()=>getFirestore(getChessApp()),call=async(action,extra={})=>(await httpsCallable(getFunctions(getChessApp(),'us-central1'),'bfAction')({action,...extra})).data;
export async function onlineRename(username){return call('rename',{username})}
export function onlineCleanup(){session++;for(const fn of cleanup.splice(0))fn();gameCleanup?.();gameCleanup=null;clearInterval(queueTimer);queueTimer=null;}
function watch(r,fn,err){const stop=onSnapshot(r,fn,e=>{if(err)err.textContent=e.message});cleanup.push(stop);return stop}
const icon={w:{p:'♙',n:'♘',b:'♗',r:'♖',q:'♕',k:'♔'},b:{p:'♟',n:'♞',b:'♝',r:'♜',q:'♛',k:'♚'}};
function graph(p,history){
 if(history.length<2){p.append(E('p','Play more ranked games to see your rating graph.'));return}
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 420 110');svg.style.cssText='width:100%;max-height:170px;background:#15111e;border-radius:8px';
 const min=Math.min(...history.map(x=>x.rating))-15,max=Math.max(...history.map(x=>x.rating))+15;
 const line=document.createElementNS(svg.namespaceURI,'polyline');line.setAttribute('fill','none');line.setAttribute('stroke','#b87cff');line.setAttribute('stroke-width','3');line.setAttribute('points',history.map((x,i)=>[12+i*396/(history.length-1),98-(x.rating-min)/(max-min)*84].join(',')).join(' '));svg.append(line);p.append(svg,E('p','Starting '+history[0].rating+' · Latest '+history.at(-1).rating));
}
function controls(parent){return {base:choose(parent,'Base time (seconds)',[60,180,300,600,900,1800],300),inc:choose(parent,'Increment (seconds)',[0,1,2,3,5,10,15],0)}}
const timeValue=c=>({base:Number(c.base.value),inc:Number(c.inc.value)});
function card(p,title){const c=E('section','','bf-card');c.append(E('h2',title));p.append(c);return c}
function message(err){return err?.message||'Request failed.'}
export function onlinePage(pane){
 onlineCleanup();const token=session,uid=getPlayerProfile()?.uid;if(!uid)return;
 pane.append(E('h1','Online chess'),E('p','Public ranked is engine-free. Private invitations are unrated.'));
 const status=E('p','','bf-notice');pane.append(status);
 const lobby=E('div'),live=E('div');pane.append(lobby,live);
 let currentGame=null,me=null,players=new Map(),queued=null;
 const execute=async(fn)=>{try{status.textContent='Working…';const val=await fn();if(token===session)status.textContent='';return val}catch(e){if(token===session)status.textContent=message(e);return null}};
 const register=card(lobby,'Online account');
 const launch=B('Register / confirm username',async()=>{await execute(async()=>{await onlineRename(getPlayerProfile().username);await refreshChessProfile()})});register.append(launch);
 const announcement=E('p');lobby.append(announcement);
 watch(doc(db(),'onlineSettings','main'),snap=>{const s=snap.data();announcement.textContent=s?.maintenance?'Online play is undergoing maintenance.':s?.announcement||''},status);
 const profile=card(lobby,'Ranked rating'),rank=card(lobby,'Find a ranked match'),rc=controls(rank),queueStatus=E('p');
 async function join(){const t=timeValue(rc);const result=await execute(()=>call('queue',t));if(result?.id){open(result.id);return}if(result?.queued){queued=t;queueStatus.textContent='Searching for an opponent…';if(!queueTimer)queueTimer=setInterval(async()=>{if(!queued)return;try{const r=await call('queue',queued);if(r.id){clearInterval(queueTimer);queueTimer=null;queued=null;open(r.id)}}catch(e){clearInterval(queueTimer);queueTimer=null;queued=null;queueStatus.textContent=message(e)}},8000)}}
 rank.append(B('Find ranked match',join),B('Cancel search',async()=>{clearInterval(queueTimer);queueTimer=null;if(queued)await execute(()=>call('cancelQueue',queued));queued=null;queueStatus.textContent='Search canceled';}),queueStatus);
 const contacts=card(lobby,'Friends & invitations'),target=fld(contacts,'Exact username'),ic=controls(contacts),friendList=E('div'),invites=E('div');
 async function targetAction(action){await execute(async()=>{const p=await call('lookup',{username:target.value.trim()});await call(action,{target:p.uid,...timeValue(ic)});status.textContent='Request sent to '+p.username});}
 contacts.append(B('Add friend',()=>targetAction('friend')),B('Invite to an unrated match',()=>targetAction('invite')),friendList,invites);
 const leaderboard=card(lobby,'Ranked leaderboard'),games=card(lobby,'Public matches');
 const gameView=card(live,'Match');live.hidden=true;
 function renderFriends(){friendList.replaceChildren(E('h3','Friends'));for(const id of me?.friends||[]){const row=E('div',(players.get(id)?.username||'Player')+' ');row.append(B('Invite',()=>execute(()=>call('invite',{target:id,...timeValue(ic)}))));friendList.append(row)}}
 watch(doc(db(),'onlinePlayers',uid),snap=>{me=snap.data();register.hidden=!!me;
  profile.replaceChildren(E('h2','Ranked rating'));
  if(me){profile.append(E('h2',String(me.rating)),E('p',me.wins+' wins · '+me.losses+' losses · '+me.draws+' draws · '+me.streak+' win streak'));graph(profile,me.history||[]);if(me.active&&!currentGame){queued=null;clearInterval(queueTimer);queueTimer=null;open(me.active)}}else profile.append(E('p','Register your username first.'));
  renderFriends()
 },status);
 watch(collection(db(),'onlineInbox',uid,'items'),snap=>{invites.replaceChildren(E('h3','Incoming requests'));for(const row of snap.docs){const x=row.data(),line=E('div',x.name+' · '+(x.type==='friend'?'Friend request':'Match invitation')+' ');line.append(B('Accept',async()=>{const r=await execute(()=>call('respond',{id:row.id,accept:true}));if(r?.id)open(r.id)}),B('Decline',()=>execute(()=>call('respond',{id:row.id,accept:false}))));invites.append(line)}},status);
 watch(query(collection(db(),'onlineLeaderboard'),orderBy('rating','desc'),limit(100)),snap=>{players=new Map(snap.docs.map(x=>[x.id,x.data()]));leaderboard.replaceChildren(E('h2','Ranked leaderboard'));for(const [index,row] of snap.docs.entries()){const x=row.data();leaderboard.append(E('p',(index+1)+'. '+x.username+' · '+x.rating+' Elo'))}renderFriends()},status);
 watch(query(collection(db(),'onlineGames'),orderBy('created','desc'),limit(20)),snap=>{games.replaceChildren(E('h2','Public matches'));for(const row of snap.docs){const g=row.data();const line=E('div',(players.get(g.white)?.username||'White')+' vs '+(players.get(g.black)?.username||'Black')+' · '+(g.ranked?'Ranked':'Unrated')+' · '+g.status+' ');line.append(B(g.status==='finished'?'Review':'Watch',()=>open(row.id)));games.append(line)}},status);
 function open(id){
  if(token!==session)return;currentGame=id;gameCleanup?.();live.hidden=false;lobby.hidden=true;
  gameView.replaceChildren(E('h2','Match'));const back=B('Back to lobby',()=>{gameCleanup?.();gameCleanup=null;currentGame=null;live.hidden=true;lobby.hidden=false;});
  const label=E('p'),clocks=E('h2'),info=E('p'),board=E('div'),feedback=E('p'),buttons=E('div'),history=E('p');
  board.style.cssText='display:grid;grid-template-columns:repeat(8,1fr);max-width:600px;aspect-ratio:1;position:relative;touch-action:manipulation';
  add(gameView,back,label,clocks,info,board,feedback,buttons,history);attachMarkings(board,'[data-square]');
  let game=null,selected=null,premove=null,busy=false,reviewIndex=null,lastTimeout=0,reviewToken=0;
  const side=()=>game?.white===uid?'w':game?.black===uid?'b':null;
  const time=t=>Math.floor(Math.max(0,t)/60000)+':'+String(Math.floor(Math.max(0,t)/1000)%60).padStart(2,'0');
  function tick(){if(!game)return;const g=game,now=Date.now(),elapsed=g.status==='active'?Math.max(0,now-g.turnAt):0,w=g.wms-(g.turn==='w'?elapsed:0),b=g.bms-(g.turn==='b'?elapsed:0);
   clocks.textContent='White '+time(w)+' · Black '+time(b);
   if(side()&&g.status==='active'&&Math.min(w,b)<=0&&now-lastTimeout>2500){lastTimeout=now;call('timeout',{id}).catch(()=>{})}}
  function replay(){const chess=new Chess(),moves=reviewIndex===null?game.moves:game.moves.slice(0,reviewIndex);for(const m of moves)chess.move(m);return chess}
  function draw(){
   if(!game)return;const c=replay(),color=side(),reverse=color==='b',file='abcdefgh';
   board.replaceChildren();
   for(let r=0;r<8;r++)for(let col=0;col<8;col++){
    const sq=file[reverse?7-col:col]+(reverse?r+1:8-r),piece=c.get(sq),b=E('button',piece?icon[piece.color][piece.type]:'');b.dataset.square=sq;b.type='button';b.setAttribute('aria-label',sq);
    b.style.cssText='border:0;border-radius:0;padding:0;aspect-ratio:1;line-height:1;font-size:clamp(20px,6vw,53px);font-family:serif;color:'+(piece?.color==='w'?'#fff':'#14141b')+';text-shadow:0 0 2px #555;background:'+((r+col)%2?'#71508c':'#d8c9e6')+';'+(selected===sq||premove?.to===sq?'box-shadow:inset 0 0 0 4px #ffc36b;':'');
    b.onclick=()=>click(sq,c);board.append(b);
   }
   const moves=c.history({verbose:true}),m=material(moves);info.textContent=opening(moves)+' · '+(m.delta?'Material '+(m.delta>0?'White +':'Black +')+Math.abs(m.delta):'Material equal');history.textContent=moves.map((m,i)=>(i%2?'':(Math.floor(i/2)+1)+'. ')+m.san).join(' ');
   label.textContent=(game.ranked?'Ranked':'Unrated')+' · '+(game.status==='active'?(side()?game.turn===side()?'Your turn':'Opponent’s turn':'Spectating'):'Result: '+(game.result==='draw'?'Draw':game.result==='w'?'White wins':'Black wins')+' — '+game.reason);
   tick()
  }
  async function send(from,to){
   if(busy)return;busy=true;feedback.textContent='';
   try{const c=replay();const p=c.get(from),prom=p?.type==='p'&&(to[1]==='1'||to[1]==='8');let promotion='q';if(prom){const choice=prompt('Promote to q, r, b or n','q');if(choice===null)return;promotion=/^[qrbn]$/i.test(choice)?choice.toLowerCase():'q'}await call('move',{id,from,to,promotion})}catch(e){feedback.textContent=message(e)}finally{busy=false}
  }
  function click(sq,c){
   if(game.status!=='active'||!side()||busy)return;
   const p=c.get(sq);if(p?.color===side()){selected=sq;premove=null;draw();return;}
   if(!selected)return;const from=selected;selected=null;
   if(game.turn!==side()){premove={from,to:sq};feedback.textContent='Premove queued; it runs only if legal.';draw();return;}
   draw();send(from,sq)
  }
  const timer=setInterval(tick,250),stop=onSnapshot(doc(db(),'onlineGames',id),snap=>{
   const g=snap.data();if(!g){feedback.textContent='Game not found';return}
   const changed=g.fen!==game?.fen;game=g;if(changed)selected=null;
   buttons.replaceChildren();
   if(g.status==='active'&&side()){buttons.append(B('Cancel premove',()=>{premove=null;selected=null;feedback.textContent='';draw()}),B('Resign',()=>{if(confirm('Resign this match?'))call('resign',{id}).catch(e=>feedback.textContent=message(e))}));}
   if(g.status==='finished'){
    if(reviewIndex===null)reviewIndex=g.moves.length;
    buttons.append(B('Previous move',()=>{reviewToken++;feedback.textContent='';reviewIndex=Math.max(0,reviewIndex-1);draw()}),B('Next move',()=>{reviewToken++;feedback.textContent='';reviewIndex=Math.min(g.moves.length,reviewIndex+1);draw()}),B('Analyze reviewed position',async()=>{const ver=++reviewToken,c=replay();if(c.isGameOver()){feedback.textContent='Final position.';return}feedback.textContent='Analyzing…';try{const m=await getBotMove(c.fen(),{skill:20,depth:16,movetime:1000});if(ver!==reviewToken||game.status!=='finished')return;feedback.textContent='Engine suggestion: '+c.move(m).san}catch(e){if(ver===reviewToken)feedback.textContent=message(e)}}));
    if(getPlayerProfile()?.owner)buttons.append(B('Fair-play review (sample)',async()=>{const ver=++reviewToken,copy=[...g.moves],c=new Chess(),counts={w:[0,0],b:[0,0]};feedback.textContent='Reviewing completed game…';
      try{for(let i=0;i<Math.min(copy.length,60);i++){if(ver!==reviewToken||game.status!=='finished')return;const m=copy[i],side=c.turn(),best=await getBotMove(c.fen(),{skill:20,depth:12,movetime:500});if(ver!==reviewToken)return;counts[side][1]++;if(best.from===m.from&&best.to===m.to&&(!m.promotion||best.promotion===m.promotion))counts[side][0]++;c.move(m);feedback.textContent='Reviewing '+(i+1)+' / '+Math.min(copy.length,60);}const fmt=s=>counts[s][1]?Math.round(100*counts[s][0]/counts[s][1])+'% ('+counts[s][1]+' moves)':'—';feedback.textContent='Engine first-choice agreement: White '+fmt('w')+' · Black '+fmt('b')+'. A short sample and shallow analysis cannot prove cheating.';}catch(e){if(ver===reviewToken)feedback.textContent=message(e);}
    }));
   }
   draw();
   if(g.status==='active'&&g.turn===side()&&premove){const m=premove;premove=null;const c=replay();if(c.moves({verbose:true}).some(x=>x.from===m.from&&x.to===m.to))setTimeout(()=>{if(game?.status==='active'&&game.turn===side()&&!busy)send(m.from,m.to)},300);else feedback.textContent='Premove canceled: no longer legal.';}
  },e=>feedback.textContent=message(e));
  gameCleanup=()=>{reviewToken++;stop();clearInterval(timer)};
 }
}
export function onlineAdmin(pane){
 if(!getPlayerProfile()?.owner)return;
 const c=card(pane,'Online moderation'),status=E('p'),target=fld(c,'Exact username'),days=fld(c,'Suspension days','number','1'),rating=fld(c,'Corrected rating','number','800');
 async function cmd(command){try{const u=await call('lookup',{username:target.value.trim()});if(!confirm(command+' '+u.username+'?'))return;await call('admin',{command,target:u.uid,days:Number(days.value),rating:Number(rating.value)});status.textContent='Saved.'}catch(e){status.textContent=message(e)}}
 add(c,B('Suspend',()=>cmd('ban')),B('Restore access',()=>cmd('unban')),B('Correct rating',()=>cmd('rating')),status);
 const settings=card(pane,'Online service controls'),announcement=fld(settings,'Announcement'),maintenance=fld(settings,'Maintenance mode','checkbox'),ranked=fld(settings,'Enable ranked','checkbox');ranked.checked=true;
 watch(doc(db(),'onlineSettings','main'),snap=>{const s=snap.data();announcement.value=s?.announcement||'';maintenance.checked=!!s?.maintenance;ranked.checked=s?.rankedEnabled!==false},status);
 settings.append(B('Save service settings',async()=>{try{await call('admin',{command:'settings',announcement:announcement.value,maintenance:maintenance.checked,rankedEnabled:ranked.checked});status.textContent='Saved.'}catch(e){status.textContent=message(e)}}));
 const audit=card(pane,'Recent administrative actions');
 watch(query(collection(db(),'onlineAudit'),orderBy('at','desc'),limit(20)),snap=>{audit.replaceChildren(E('h2','Recent administrative actions'));for(const r of snap.docs){const x=r.data();audit.append(E('p',new Date(x.at).toLocaleString()+' · '+x.cmd+' · '+x.target))}},status);
}
