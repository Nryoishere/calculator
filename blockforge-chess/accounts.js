import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import { getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail, signOut } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import { showOnboarding, validProfile, getCoach, coachPortrait } from "./onboarding.js";

// Public Firebase web configuration, transcribed from your console.
// If authentication says API key invalid, copy your exact web config here.
const firebaseConfig = {
 apiKey: "AIzaSyDPeoNzN8qARIy0exlZIXbNEnc5e33nngI",
 authDomain: "blockforge-chess.firebaseapp.com",
 projectId: "blockforge-chess",
 storageBucket: "blockforge-chess.firebasestorage.app",
 messagingSenderId: "658728254334",
 appId: "1:658728254334:web:d60384923fb1b67498912f"
};
const OWNER_UID="Wc24llbr72UUL6jkkWtfQHLpEOi2";
const reservedName=n=>/[nN][_-]*[yY][_-]*[rR][_-]*[oO0]/.test(n);
export function getPlayerProfile(){return profile?{...profile,uid:auth.currentUser?.uid,owner:auth.currentUser?.uid===OWNER_UID}:null;}
export function getChessApp(){return app;}
export function getChessAuth(){return auth;}
export async function refreshChessProfile(){
 const uid=auth.currentUser?.uid;if(!uid)throw Error('Sign in first');
 const snap=await getDoc(doc(db,'users',uid));if(auth.currentUser?.uid!==uid)throw Error('Signed out');
 profile=snap.data();const bar=document.querySelector('.bf-account span');
 if(bar&&profile)bar.textContent=profile.username+' · '+getCoach(profile.coach).name;
 return getPlayerProfile();
}
export async function saveLocalUsername(name){
 const uid=auth.currentUser?.uid;if(!uid||!profile)throw Error('Sign in first');
 name=String(name).trim();if(!/^[A-Za-z0-9_-]{3,20}$/.test(name)||uid!==OWNER_UID&&reservedName(name))throw Error('Choose a valid, nonreserved username');
 await setDoc(doc(db,'users',uid),{username:name},{merge:true});
 return refreshChessProfile();
}
export async function savePlayerAvatar(avatar){
 if(!auth.currentUser||!profile)throw Error("Sign in first");
 if(typeof avatar!=="string"||avatar.length>40000||!(/^(preset:[0-9]|preset:10)$/.test(avatar)||/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(avatar)))throw Error("Invalid avatar");
 const uid=auth.currentUser.uid;
 await setDoc(doc(db,"users",uid),{avatar},{merge:true});
 if(auth.currentUser?.uid===uid)profile={...profile,avatar};
}
const app=initializeApp(firebaseConfig), auth=getAuth(app), db=getFirestore(app);
const root=document.getElementById('bf-gate');
if(!root)throw new Error('Missing #bf-gate in chess.html.');
const css=document.createElement('style');
css.textContent=`
#bf-gate{color:#f3f0fb;font:16px/1.5 system-ui,sans-serif;min-height:100dvh;display:grid;place-items:center;padding:28px 16px;box-sizing:border-box;background:radial-gradient(ellipse at 50% 8%,#34204e 0%,#15121c 45%,#0d0c11 85%)}
body.bf-ready #bf-gate{display:none!important}
#bf-gate *{box-sizing:border-box}
#bf-gate .bf-panel{width:min(100%,460px);padding:32px;background:#1d1926;border:1px solid #453653;border-radius:22px;box-shadow:0 26px 90px #0006}
#bf-gate .bf-wide{width:min(100%,850px)}
#bf-gate h1{font-size:clamp(25px,4vw,35px);margin:8px 0;line-height:1.2}
#bf-gate h2{font-size:27px;margin:0 0 5px}
#bf-gate .bf-kicker{font-weight:800;letter-spacing:.12em;color:#bc97ff;font-size:12px}
#bf-gate .bf-muted{color:#b9adca;margin:6px 0 18px}
#bf-gate label{color:#d5cde1;font-size:13px;display:block;margin:15px 0 8px}
#bf-gate input,#bf-gate select{width:100%;border:1px solid #554464;background:#15121d;color:#fff;padding:13px;border-radius:10px;font:inherit;font-size:15px;margin:6px 0 0}
#bf-gate button{font:inherit;border:1px solid #4c3a62;background:#2d253a;color:#fff;cursor:pointer;border-radius:10px;margin:9px 0;padding:12px;display:block;width:100%;font-weight:650}
#bf-gate button:hover{border-color:#ac78ff}
#bf-gate button:focus-visible,#bf-gate input:focus-visible,#bf-gate select:focus-visible{outline:2px solid #c4a0ff;outline-offset:2px}
#bf-gate button:disabled{opacity:.5;cursor:wait}
#bf-gate button.bf-primary{background:#8247d9;border-color:#a270ef}
#bf-gate .bf-link{background:transparent;border:0;color:#c2a0ff;padding:8px}
#bf-gate .bf-switch{display:flex;gap:8px}
#bf-gate .bf-switch [aria-pressed=true]{background:#503578;border-color:#9460d8}
#bf-gate .bf-fields{display:grid;grid-template-columns:1fr 1fr;gap:16px}
#bf-gate .bf-feature{display:grid;grid-template-columns:160px 1fr;gap:20px;align-items:center;margin:24px 0 14px;background:#272035;border:1px solid #5a4174;border-radius:16px;padding:18px}
#bf-gate .bf-feature img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:12px;background:#38294b}
#bf-gate .bf-role{color:#c7a5ff;font-size:13px;font-weight:bold}
#bf-gate .bf-quote{margin:12px 0 0;color:#f0e9fa;font-size:17px}
#bf-gate .bf-coaches{display:grid;grid-template-columns:repeat(5,1fr);gap:8px}
#bf-gate button.bf-coach{padding:7px;display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center;font-size:12px;line-height:1.2;margin:0}
#bf-gate .bf-coach img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:7px;pointer-events:none}
#bf-gate .bf-coach small{color:#c0b1d1;font-size:10px;font-weight:400}
#bf-gate .bf-selected{border:2px solid #b880ff;background:#4c326b;box-shadow:0 0 0 2px #8d48d344}
#bf-gate .bf-error{color:#ffb9c1;font-size:13px;min-height:1em;margin:10px 0;overflow-wrap:anywhere}
#bf-gate .bf-bottom{text-align:center}
.bf-account{margin-left:auto;display:flex;align-items:center;gap:8px;flex-wrap:wrap;font:13px system-ui}
.bf-account img{width:34px;height:34px;border-radius:8px;object-fit:cover}
.bf-account button{width:auto!important;margin:0!important;padding:7px 10px!important}
@media(max-width:620px){#bf-gate .bf-panel{padding:19px}#bf-gate .bf-fields{grid-template-columns:1fr;gap:0}#bf-gate .bf-feature{grid-template-columns:86px 1fr;gap:12px;padding:12px}#bf-gate .bf-feature h2{font-size:22px}#bf-gate .bf-quote{font-size:14px}#bf-gate .bf-coaches{grid-template-columns:repeat(3,1fr)}}
`;
document.head.append(css);
let user=null, profile=null, run=0, gameLoaded=false, mode='login';
const $=id=>root.querySelector('#'+id);
function closeGame(){document.body.classList.remove('bf-ready');root.hidden=false;}
function loading(message){closeGame();root.innerHTML='<section class="bf-panel"><div class="bf-kicker">BLOCKFORGE CHESS</div><h1></h1></section>';root.querySelector('h1').textContent=message;}
function errorMessage(e){
 switch(e?.code){
 case 'auth/invalid-credential':case 'auth/wrong-password':case 'auth/user-not-found':return 'Email or password is incorrect.';
 case 'auth/email-already-in-use':return 'An account already uses that email.';
 case 'auth/weak-password':return 'Choose a password of at least 6 characters.';
 case 'auth/invalid-email':return 'Enter a valid email address.';
 case 'auth/unauthorized-domain':return 'This website is not authorized in Firebase Authentication settings.';
 case 'auth/popup-closed-by-user':return 'Google sign-in was canceled.';
 case 'auth/popup-blocked':return 'Allow popups for this site and try again.';
 case 'auth/invalid-api-key':return 'Firebase configuration needs correction. Copy the web config from your console.';
 case 'auth/network-request-failed':return 'Network unavailable. Try again.';
 case 'auth/too-many-requests':return 'Too many attempts. Try again later.';
 default:return 'Sign-in could not complete. Try again.';
 }
}
function showLogin(){
 closeGame();root.innerHTML=`<section class="bf-panel"><div class="bf-kicker">BLOCKFORGE CHESS</div><h1>Welcome to Blockforge</h1><p class="bf-muted">Sign in to save your coach and player profile.</p>
 <div class="bf-switch"><button id="bf-login-tab" type="button">Log in</button><button id="bf-register-tab" type="button">Sign up</button></div>
 <form id="bf-login-form"><label>Email<input id="bf-email" type="email" autocomplete="email" required></label><label>Password<input id="bf-password" type="password" required></label><p id="bf-error" class="bf-error" role="status"></p><button class="bf-primary" id="bf-submit" type="submit"></button></form>
 <button id="bf-google" type="button">Continue with Google</button><button class="bf-link" id="bf-reset" type="button">Forgot password?</button></section>`;
 function setMode(m){mode=m;$('bf-login-tab').setAttribute('aria-pressed',String(m==='login'));$('bf-register-tab').setAttribute('aria-pressed',String(m==='register'));$('bf-submit').textContent=m==='login'?'Log in':'Create account';$('bf-password').autocomplete=m==='login'?'current-password':'new-password';$('bf-password').minLength=m==='register'?6:1;}
 setMode(mode);$('bf-login-tab').onclick=()=>setMode('login');$('bf-register-tab').onclick=()=>setMode('register');
 const lock=v=>root.querySelectorAll('button').forEach(b=>b.disabled=v);
 async function act(fn){lock(true);$('bf-error').textContent='';try{await fn();}catch(e){if($('bf-error'))$('bf-error').textContent=errorMessage(e);}finally{lock(false);}}
 $('bf-login-form').onsubmit=e=>{e.preventDefault();const email=$('bf-email').value.trim(),password=$('bf-password').value;act(()=>mode==='login'?signInWithEmailAndPassword(auth,email,password):createUserWithEmailAndPassword(auth,email,password));};
 $('bf-google').onclick=()=>act(()=>signInWithPopup(auth,new GoogleAuthProvider()));
 $('bf-reset').onclick=()=>{const email=$('bf-email').value.trim();if(!email||!$('bf-email').checkValidity()){$('bf-error').textContent='Enter your email first.';return;}act(async()=>{try{await sendPasswordResetEmail(auth,email);}catch(e){if(e.code!=='auth/user-not-found')throw e;}if($('bf-error'))$('bf-error').textContent='If an account exists, a reset email will be sent.';});};
}
async function logOut(){try{await signOut(auth);location.reload();}catch{alert('Could not sign out. Try again.');}}
function editProfile(isEdit=false){
 closeGame(); const uid=user.uid;
 showOnboarding(root,profile,async p=>{
 if(auth.currentUser?.uid!==uid)throw Error('Signed out');
 if(uid!==OWNER_UID&&reservedName(p.username)){alert("That founder username is reserved. Choose another name.");throw Error("Reserved name");}
 await setDoc(doc(db,'users',uid),p,{merge:true});
 if(auth.currentUser?.uid!==uid)return;
 profile={...profile,...p};await openGame();
 },isEdit?()=>openGame():null,logOut);
}
async function openGame(){
 if(!auth.currentUser||!validProfile(profile))return;
 if(!gameLoaded){loading('Opening chess…');try{await import('./chess.js');gameLoaded=true;}catch(e){loading('Chess failed to load');const p=document.createElement('p');p.textContent='Check chess.js and engine.js, then refresh.';root.querySelector('section').append(p);console.error(e);return;}}
 if(!auth.currentUser)return;
 let bar=document.querySelector('.bf-account');
 if(!bar){bar=document.createElement('div');bar.className='bf-account';bar.innerHTML='<img alt=""><span></span><button type="button">Change coach</button><button type="button">Sign out</button>';(document.querySelector('header')||document.body).append(bar);}
 bar.querySelector('img').src=coachPortrait(profile.coach);bar.querySelector('img').alt=getCoach(profile.coach).name;
 bar.querySelector('span').textContent=profile.username+' · '+getCoach(profile.coach).name;
 bar.querySelectorAll('button')[0].onclick=()=>editProfile(true);bar.querySelectorAll('button')[1].onclick=logOut;
 root.hidden=true;document.body.classList.add('bf-ready');
}
onAuthStateChanged(auth,async current=>{
 const id=++run;user=current;profile=null;
 if(!current){if(gameLoaded){location.reload();return;}showLogin();return;}
 loading('Loading your profile…');
 try{const snap=await getDoc(doc(db,'users',current.uid));if(id!==run)return;profile=snap.exists()?snap.data():null;if(validProfile(profile)&&(!reservedName(profile.username)||current.uid===OWNER_UID))await openGame();else editProfile();}
 catch(e){if(id!==run)return;loading('Could not load profile');const sec=root.querySelector('section'),p=document.createElement('p');p.textContent=e.code==='permission-denied'?'Check the Firestore rules for users/{userId}.':'Check your connection and try again.';sec.append(p);for(const [label,fn] of [['Retry',()=>location.reload()],['Sign out',logOut]]){const b=document.createElement('button');b.textContent=label;b.onclick=fn;sec.append(b);}}
});
