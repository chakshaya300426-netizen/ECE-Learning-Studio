/* Accounts, Settings, Help, Questions, About. Everything is stored in this browser only. */
(function(){
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const mem={};
const read=(k,d,s='localStorage')=>{try{return JSON.parse(window[s].getItem(k))??d}catch(e){return mem[k]??d}};
const write=(k,v,s='localStorage')=>{mem[k]=v;try{v===null?window[s].removeItem(k):window[s].setItem(k,JSON.stringify(v))}catch(e){}};
const users=()=>read('wl-users',{});
const current=()=>{const e=read('wl-session',null,'sessionStorage')||read('wl-session',null);return e&&users()[e]?{email:e,...users()[e]}:null};
const signIn=(email,keep)=>{write('wl-session',null);write('wl-session',null,'sessionStorage');if(email)write('wl-session',email,keep?'localStorage':'sessionStorage');chip()};

async function hash(password,salt){
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
 const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:new TextEncoder().encode(salt),iterations:100000},key,256);
 return Array.from(new Uint8Array(bits),b=>b.toString(16).padStart(2,'0')).join('');
}
const newSalt=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');

/* ---------- top bar ---------- */
function chip(){
 const box=$('.topbar .user'),u=current();
 if(!u){box.innerHTML='<button class="btn light small" data-go="login">Log in</button><button class="btn small" data-go="signup">Sign up</button>';return}
 const initials=u.name.split(/\s+/).map(w=>w[0]).join('').slice(0,2).toUpperCase();
 box.innerHTML='<span>'+esc(u.name)+'</span><button class="avatar" data-go="settings" aria-label="Account settings">'+esc(initials)+'</button><button class="btn light small" id="a-out">Log out</button>';
 $('#a-out').onclick=()=>{signIn(null);go('home')};
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b)go(b.dataset.go)});

/* ---------- forms ---------- */
const field=(id,label,type,auto,value='')=>'<label>'+label+'<input class="field" id="'+id+'" type="'+type+'" autocomplete="'+auto+'" value="'+esc(value)+'"></label>';
const msg=(text,ok)=>{const m=$('#a-msg');if(m){m.textContent=text;m.className=ok?'a-ok':'a-err'}};
const onEnter=(form,fn)=>{const f=$(form);f.onkeydown=e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'){e.preventDefault();fn()}};f.querySelector('[data-submit]').onclick=fn};
const note='<p class="muted a-note">Accounts are saved only in this browser. This is a demo login, so don’t reuse a real password.</p>';
const validEmail=e=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

function login(){
 app.innerHTML=header('Log in','Welcome back.')+'<section class="card section a-box" id="a-form">'+field('a-email','Email','email','username')+field('a-pass','Password','password','current-password')+'<label class="a-check"><input type="checkbox" id="a-keep" checked> Keep me logged in</label><p id="a-msg" role="alert"></p><button class="btn" data-submit>Log in</button><p><button class="text-btn" data-go="forgot">Forgot password?</button> · <button class="text-btn" data-go="signup">Create an account</button></p>'+note+'</section>';
 onEnter('#a-form',async()=>{
  const email=$('#a-email').value.trim().toLowerCase(),u=users()[email];
  if(!u||await hash($('#a-pass').value,u.salt)!==u.hash)return msg('Email or password is wrong.');
  signIn(email,$('#a-keep').checked);go('home');
 });
}
function signup(){
 app.innerHTML=header('Sign up','Create your learning account.')+'<section class="card section a-box" id="a-form">'+field('a-name','Full name','text','name')+field('a-email','Email','email','email')+field('a-pass','Password (8 characters or more)','password','new-password')+field('a-pass2','Confirm password','password','new-password')+'<p id="a-msg" role="alert"></p><button class="btn" data-submit>Create account</button><p>Already registered? <button class="text-btn" data-go="login">Log in</button></p>'+note+'</section>';
 onEnter('#a-form',async()=>{
  const name=$('#a-name').value.trim(),email=$('#a-email').value.trim().toLowerCase(),pass=$('#a-pass').value,all=users();
  if(!name)return msg('Enter your name.');
  if(!validEmail(email))return msg('Enter a valid email address.');
  if(all[email])return msg('That email already has an account. Log in instead.');
  if(pass.length<8)return msg('Use at least 8 characters.');
  if(pass!==$('#a-pass2').value)return msg('The passwords don’t match.');
  const salt=newSalt();all[email]={name,salt,hash:await hash(pass,salt)};write('wl-users',all);signIn(email,true);go('home');
 });
}
function forgot(){
 app.innerHTML=header('Forgot password','This site has no email server, so it can’t send a reset link.')+'<section class="card section a-box" id="a-form"><p>You can remove the account from this browser and sign up again.</p>'+field('a-email','Email','email','username')+'<p id="a-msg" role="alert"></p><button class="btn orange" data-submit>Remove this account</button></section>';
 let armed='';
 onEnter('#a-form',()=>{
  const email=$('#a-email').value.trim().toLowerCase(),all=users();
  if(!all[email])return msg('No account with that email in this browser.');
  if(armed!==email){armed=email;return msg('Click again to remove '+email+'.')}
  delete all[email];write('wl-users',all);if(!current())signIn(null);go('signup');
 });
}
function settings(){
 const u=current(),dark=document.documentElement.dataset.theme==='dark',calm=read('wl-calm',false);
 app.innerHTML=header('Settings','Appearance, account and data.')+
 '<section class="card section a-box"><h3>Appearance</h3><div class="row-actions"><button class="btn'+(dark?' light':'')+'" id="s-light">☀ Light</button><button class="btn'+(dark?'':' light')+'" id="s-dark">☾ Dark</button></div><label class="a-check"><input type="checkbox" id="s-calm"'+(calm?' checked':'')+'> Reduce animations</label></section>'+
 (u?'<section class="card section a-box" id="a-profile"><h3>Profile</h3><p class="muted">'+esc(u.email)+'</p>'+field('s-name','Name','text','name',u.name)+'<button class="btn" data-submit>Save name</button></section><section class="card section a-box" id="a-password"><h3>Change password</h3>'+field('s-old','Current password','password','current-password')+field('s-new','New password','password','new-password')+'<button class="btn" data-submit>Change password</button></section>':'<section class="card section a-box"><h3>Account</h3><p>Log in to edit your profile.</p><button class="btn" data-go="login">Log in</button></section>')+
 '<section class="card section a-box"><h3>Data</h3><div class="row-actions"><button class="btn orange" id="s-reset">Reset learning progress</button>'+(u?'<button class="btn orange" id="s-delete">Delete account</button>':'')+'</div></section><p id="a-msg" role="alert"></p>';
 const theme=m=>{$('.cl-settings [data-th="'+m+'"]')?.click();settings()};
 $('#s-light').onclick=()=>theme('light');$('#s-dark').onclick=()=>theme('dark');
 $('#s-calm').onchange=e=>{write('wl-calm',e.target.checked);calmMode()};
 const twice=(id,fn)=>{const b=$(id);if(!b)return;b.onclick=()=>{if(b.dataset.armed)return fn();b.dataset.armed=1;b.textContent='Click again to confirm'}};
 twice('#s-reset',()=>{try{['wl-submitted','wl-graded','wl-score','wl-feedback','wl-lesson'].forEach(k=>localStorage.removeItem(k))}catch(e){}submitted=false;graded=false;score='';feedback='';done=false;msg('Learning progress reset.',true)});
 twice('#s-delete',()=>{const all=users();delete all[u.email];write('wl-users',all);signIn(null);go('home')});
 if(!u)return;
 onEnter('#a-profile',()=>{const name=$('#s-name').value.trim(),all=users();if(!name)return msg('Enter your name.');all[u.email].name=name;write('wl-users',all);chip();msg('Name saved.',true)});
 onEnter('#a-password',async()=>{
  const all=users(),me=all[u.email];
  if(await hash($('#s-old').value,me.salt)!==me.hash)return msg('Current password is wrong.');
  if($('#s-new').value.length<8)return msg('Use at least 8 characters.');
  me.salt=newSalt();me.hash=await hash($('#s-new').value,me.salt);write('wl-users',all);$('#s-old').value=$('#s-new').value='';msg('Password changed.',true);
 });
}
const faq=(list)=>list.map(([q,a])=>'<details class="card a-faq"><summary>'+q+'</summary><p>'+a+'</p></details>').join('');
function help(){
 app.innerHTML=header('Help','How to use each part of the studio.')+faq([
  ['Getting started','Use the menu on the left. Learning paths lists topics, Continue learning opens your lesson, and Assignments shows your work.'],
  ['Electronics workbench','Open Component Workbench. Pick a part, then click two dots to place it. Use Select to flip switches and change values.'],
  ['VLSI workbench','Open the VLSI tab. Choose an example or New circuit. Click a component to add it, drag to move it, and click two square pins to wire them. Red means 1 and blue means 0.'],
  ['Embedded/IoT workbench','Open the Embedded/IoT tab. Choose an example or add parts, click a part pin and then a board pin, and press Run. The sketch runs a subset of Arduino C.'],
  ['Dark and light mode','Use the buttons at the bottom of the menu or on the Settings page.'],
  ['My progress disappeared','Progress and accounts are stored in this browser. Clearing site data, using a private window or switching devices starts fresh.']
 ])+'<p>Still stuck? <button class="text-btn" data-go="questions">Write down a question</button></p>';
}
function questions(){
 const mine=read('wl-questions',[]);
 app.innerHTML=header('Questions','Common questions, and your own list to ask your faculty.')+faq([
  ['Do I need an account?','No. Every page works without one. An account shows your name on the site.'],
  ['Is my data sent anywhere?','Accounts and questions are stored in this browser. The site has no server that receives them.'],
  ['Why is a wire red or blue?','In the VLSI view, red carries logic 1 and blue carries logic 0.'],
  ['Can this replace Vivado or LTspice?','No. It is a learning simulator with ideal parts. Check real designs in your course tools.']
 ])+'<section class="card section a-box" id="a-ask" style="margin-top:16px"><h3>My questions</h3><p class="muted">Saved here for you. They are not sent to anyone.</p><label>Question<input class="field" id="q-text" maxlength="300"></label><button class="btn" data-submit>Save question</button><ul>'+mine.map((q,i)=>'<li>'+esc(q)+' <button class="text-btn" data-del="'+i+'">Remove</button></li>').join('')+'</ul></section>';
 onEnter('#a-ask',()=>{const t=$('#q-text').value.trim();if(!t)return;write('wl-questions',[...mine,t]);questions()});
 document.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{mine.splice(+b.dataset.del,1);write('wl-questions',mine);questions()});
}
function about(){
 app.innerHTML=header('About and privacy','Wavelength is a learning studio for ECE students.')+'<section class="card section a-box"><h3>About</h3><p>Lessons, assignments, a portfolio and live workbenches for electronics, embedded/IoT and VLSI.</p><h3>Privacy</h3><p>Your account, progress and questions stay in this browser’s storage. Fonts load from Google Fonts. The site is hosted by its publisher, which may keep standard access logs.</p><h3>Terms</h3><p>For learning only. Simulations use ideal parts, so check values against datasheets before building hardware.</p></section>';
}

const PAGES={login:['Log in',login],signup:['Sign up',signup],forgot:['Forgot password',forgot],settings:['Settings',settings],help:['Help',help],questions:['Questions',questions],about:['About',about]};
for(const [k,[n]] of Object.entries(PAGES))labels[k]=n;
for(const [k,icon] of [['settings','⚙'],['help','?'],['questions','✉']]){const b=document.createElement('button');b.dataset.page=k;b.innerHTML='<span class="ico">'+icon+'</span>'+labels[k];$('#nav').appendChild(b)}
const prev=window.render;window.render=function(){return PAGES[page]?PAGES[page][1]():prev()};
const foot=document.createElement('footer');foot.className='a-foot';foot.innerHTML='<span>© 2027 Wavelength</span><button class="text-btn" data-go="settings">Settings</button><button class="text-btn" data-go="help">Help</button><button class="text-btn" data-go="questions">Questions</button><button class="text-btn" data-go="about">About and privacy</button>';
$('.main').appendChild(foot);
const calmMode=()=>document.documentElement.classList.toggle('calm',!!read('wl-calm',false));
calmMode();chip();
})();
