(function(){
let parts=[],wires=[],sel=null,first=null,tool='move',counter=0,drag=null;
const catalog=[['R','Resistor','#d8b384'],['V','DC source','#7696ad'],['C','Capacitor','#469aab'],['L','Inductor','#b77b48'],['S','Switch','#75879d'],['G','Ground','#82958e']];
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function art(t){
 let color=catalog.find(a=>a[0]===t)[2],base='<path d="M-48 0H48" stroke="#82949c" stroke-width="5"/>';
 if(t==='R')return base+'<rect x="-29" y="-12" width="58" height="24" rx="10" fill="'+color+'" stroke="#94734d"/><path d="M-17 -11V11" stroke="#a64930" stroke-width="5"/><path d="M-6 -12V12" stroke="#6a4531" stroke-width="5"/><path d="M7 -12V12" stroke="#e59b32" stroke-width="5"/><path d="M21 -10V10" stroke="#b19648" stroke-width="4"/>';
 if(t==='C')return '<path d="M-48 0H-8M8 0H48" stroke="#81929a" stroke-width="4"/><rect x="-12" y="-21" width="24" height="42" rx="5" fill="'+color+'"/><path d="M5 -18V18" stroke="#a8dce1" stroke-width="5"/>';
 if(t==='V')return base+'<circle r="23" fill="'+color+'" stroke="#466578" stroke-width="2"/><path d="M-14 0h10m-5-5v10m15-5h9" stroke="white" stroke-width="3"/>';
 if(t==='L')return base+'<rect x="-27" y="-12" width="54" height="24" rx="6" fill="'+color+'"/><path d="M-20 -11v22m8-22v22m8-22v22m8-22v22m8-22v22m8-22v22" stroke="#e1ad77" stroke-width="4"/>';
 if(t==='S')return base+'<rect x="-25" y="-16" width="50" height="32" rx="6" fill="'+color+'"/><rect x="-16" y="-9" width="30" height="18" rx="4" fill="#354b5d"/><rect x="-12" y="-7" width="13" height="14" rx="3" fill="#dbe7ec"/>';
 return '<path d="M0 -35V0m-20 0h40m-13 7h26m-19 7h12" fill="none" stroke="#4c7168" stroke-width="3"/>';
}
function point(p,n){let x=p.t==='G'?0:n?48:-48,y=p.t==='G'?-35:0;for(let i=0;i<p.rot;i++){[x,y]=[-y,x]}return [p.x+x,p.y+y]}
function add(t,x,y){let p={id:++counter,t,x,y,rot:0};parts.push(p);sel=p.id;tool='move';first=null;paint()}
function endpoint(id,n){let p=parts.find(p=>p.id===id);if(!p)return;let e={id,n};if(!first)first=e;else if(first.id!==id||first.n!==n){wires.push([first,e]);first=null}paint()}
function paint(){
 const svg=document.querySelector('#wb-svg');if(!svg)return;
 let lines=wires.map(([a,b])=>{let p=parts.find(x=>x.id===a.id),q=parts.find(x=>x.id===b.id);if(!p||!q)return '';let [x,y]=point(p,a.n),[u,v]=point(q,b.n);return '<path d="M'+x+' '+y+'H'+((x+u)/2)+'V'+v+'H'+u+'" fill="none" stroke="#238a79" stroke-width="3" stroke-linejoin="round"/>'}).join('');
 svg.innerHTML='<defs><pattern id="wb-grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#d4e1dc" stroke-width="1"/></pattern></defs><rect width="800" height="480" fill="#f1f6f3"/><rect width="800" height="480" fill="url(#wb-grid)"/>'+lines+parts.map(p=>'<g><rect data-part="'+p.id+'" x="'+(p.x-57)+'" y="'+(p.y-57)+'" width="114" height="114" rx="12" fill="'+(sel===p.id?'#d3e9df':'transparent')+'" stroke="'+(sel===p.id?'#25816d':'transparent')+'"/><g data-part="'+p.id+'" transform="translate('+p.x+' '+p.y+') rotate('+p.rot*90+')">'+art(p.t)+'</g><text x="'+p.x+'" y="'+(p.y-62)+'" text-anchor="middle" fill="#244a41" font-size="13">'+p.t+p.id+'</text>'+Array.from({length:p.t==='G'?1:2},(_,n)=>{let [x,y]=point(p,n);return '<circle data-pin="'+p.id+':'+n+'" cx="'+x+'" cy="'+y+'" r="7" fill="'+(first&&first.id===p.id&&first.n===n?'#ef9a52':'white')+'" stroke="#167c72" stroke-width="2"/>'}).join('')+'</g>').join('');
 document.querySelector('#wb-status').textContent=tool==='wire'?(first?'Choose the second terminal.':'Choose two terminals to connect.'):'Drag a component to move it. Select it to rotate or delete.';
 document.querySelector('#wb-rotate').disabled=!sel;document.querySelector('#wb-delete').disabled=!sel;
}
function renderBoard(){
 app.innerHTML=header('Component Workbench','Explore parts and connect a visual layout.')+'<div class="card section"><div class="row-actions" style="flex-wrap:wrap;margin-bottom:14px"><button class="btn light" id="wb-move">Move</button><button class="btn light" id="wb-wire">Connect</button><button class="btn light" id="wb-rotate">Rotate 90°</button><button class="btn light" id="wb-delete">Delete</button><button class="btn light" id="wb-clear">Clear</button></div><div style="display:grid;grid-template-columns:minmax(120px,190px) minmax(0,1fr);gap:14px"><aside><h3>Parts tray</h3><input class="field" id="wb-search" placeholder="Search parts"><div id="wb-parts"></div></aside><div><svg id="wb-svg" viewBox="0 0 800 480" style="width:100%;touch-action:none;border:1px solid #ccddd4;border-radius:10px"></svg><p class="muted" id="wb-status"></p></div></div></div>';
 const tray=document.querySelector('#wb-parts'),svg=document.querySelector('#wb-svg');
 function list(q){tray.innerHTML=catalog.filter(a=>a[1].toLowerCase().includes(q)).map(a=>'<button class="palette-btn" data-type="'+a[0]+'" style="padding:8px"><svg viewBox="-55 -28 110 56" style="width:55px;vertical-align:middle">'+art(a[0])+'</svg> '+a[1]+'</button>').join('');tray.querySelectorAll('button').forEach(b=>b.onclick=()=>add(b.dataset.type,160+(counter%4)*130,120+(Math.floor(counter/4)%3)*120))}
 list('');document.querySelector('#wb-search').oninput=e=>list(e.target.value.toLowerCase());
 document.querySelector('#wb-move').onclick=()=>{tool='move';first=null;paint()};
 document.querySelector('#wb-wire').onclick=()=>{tool='wire';first=null;paint()};
 document.querySelector('#wb-rotate').onclick=()=>{let p=parts.find(p=>p.id===sel);if(p)p.rot=(p.rot+1)%4;paint()};
 document.querySelector('#wb-delete').onclick=()=>{parts=parts.filter(p=>p.id!==sel);wires=wires.filter(w=>w.every(e=>e.id!==sel));sel=null;first=null;paint()};
 document.querySelector('#wb-clear').onclick=()=>{if(confirm('Clear this workspace?')){parts=[];wires=[];sel=null;first=null;paint()}};
 function coord(e){let p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());return [Math.max(60,Math.min(740,Math.round(p.x/10)*10)),Math.max(65,Math.min(420,Math.round(p.y/10)*10))]}
 svg.onpointerdown=e=>{let pin=e.target.dataset.pin,id=Number(e.target.closest('[data-part]')?.dataset.part);if(pin&&tool==='wire'){let [a,n]=pin.split(':').map(Number);endpoint(a,n);return}if(id&&tool==='move'){sel=id;drag=id;svg.setPointerCapture(e.pointerId);paint()}};
 svg.onpointermove=e=>{if(!drag)return;let p=parts.find(p=>p.id===drag);[p.x,p.y]=coord(e);paint()};
 svg.onpointerup=svg.onpointercancel=()=>drag=null;paint();
}
labels.workbench='Component Workbench';let b=document.createElement('button');b.dataset.page='workbench';b.textContent='Component Workbench';document.querySelector('#nav').appendChild(b);
const old=render;window.render=()=>page==='workbench'?window.circuitLab():old();
})();

