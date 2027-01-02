/* VLSI logic simulator: toggle switches, clock, gates, flip-flop, counter, seven-segment. */
(function(){
const GATES=['AND','OR','NOT','NAND','NOR','XOR','XNOR'];
const NAMES={SW:'Switch',CLK:'Clock',LED:'LED',DFF:'D flip-flop',CNT:'4-bit counter',DEC:'7-seg decoder',SEG:'7-segment'};
const SEGS=['a','b','c','d','e','f','g'];
const IN={SW:[],CLK:[],LED:[''],NOT:[''],DFF:['D','clk'],CNT:['clk','rst'],DEC:['A','B','C','D'],SEG:SEGS};
const OUT={LED:[],SEG:[],DFF:['Q','Q̅'],CNT:['A','B','C','D'],DEC:SEGS};
const ins=t=>IN[t]||['',''], outs=t=>OUT[t]||[''];
const HEX=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg','abcefg','cdefg','adef','bcdeg','adefg','aefg'];
const SPEEDS=[1,2,4,8];
let parts=[],links=[],nid=0,sel=null,pending=null,running=true,speed=1,timer=null,clockAt=0,hist={},view={x:0,y:0,w:800,h:500},drag=null;

const get=i=>parts.find(p=>p.id===i);
const add=(type,x,y)=>{const p={id:++nid,type,x,y,on:0,state:0,last:0,in:[],out:[]};parts.push(p);return p};
const wire=(a,ao,b,bi)=>{links=links.filter(l=>!(l[2]===b.id&&l[3]===bi));links.push([a.id,ao,b.id,bi])};

function compute(p){
 const v=p.in,a=v[0]||0,b=v[1]||0;
 switch(p.type){
  case 'SW':case 'CLK':return [p.on];
  case 'AND':return [a&b];case 'OR':return [a|b];case 'NOT':return [1-a];
  case 'NAND':return [1-(a&b)];case 'NOR':return [1-(a|b)];case 'XOR':return [a^b];case 'XNOR':return [1-(a^b)];
  case 'DFF':return [p.state,1-p.state];
  case 'CNT':if(b)p.state=0;return [0,1,2,3].map(k=>(p.state>>k)&1);
  case 'DEC':{const n=a+2*b+4*(v[2]||0)+8*(v[3]||0);return SEGS.map(s=>HEX[n].includes(s)?1:0)}
  default:return [];
 }
}
function settle(){
 for(let pass=0;pass<40;pass++){
  let changed=false;
  for(const p of parts){
   p.in=ins(p.type).map((_,i)=>{const l=links.find(l=>l[2]===p.id&&l[3]===i);return l?(get(l[0]).out[l[1]]||0):0});
   const o=compute(p);
   if(o.join()!==p.out.join()){p.out=o;changed=true}
  }
  if(!changed)return true;
 }
 return false;
}
function evaluate(){
 let ok=settle();
 const edges=[];
 for(const p of parts)if(p.type==='DFF'||p.type==='CNT'){
  const clk=p.in[p.type==='DFF'?1:0]||0;
  if(clk&&!p.last)edges.push([p,p.type==='DFF'?(p.in[0]||0):(p.state+1)%16]);
  p.last=clk;
 }
 if(edges.length){edges.forEach(([p,s])=>p.state=s);ok=settle()}
 return ok;
}
function reset(){parts.forEach(p=>{p.state=0;p.last=0;p.out=[];if(p.type==='CLK')p.on=0});hist={};evaluate()}

/* ---------- examples ---------- */
function counterExample(decade){
 const clk=add('CLK',80,150),r=add('SW',80,300),c=add('CNT',250,180),d=add('DEC',450,180),s=add('SEG',640,180);
 wire(clk,0,c,0);
 for(let i=0;i<4;i++){wire(c,i,d,i);const l=add('LED',420,330+i*50);wire(c,i,l,0)}
 for(let i=0;i<7;i++)wire(d,i,s,i);
 if(decade){const g=add('AND',150,390),o=add('OR',150,300);wire(c,1,g,0);wire(c,3,g,1);wire(r,0,o,0);wire(g,0,o,1);wire(o,0,c,1)}
 else wire(r,0,c,1);
}
function gatesExample(kind){
 const a=add('SW',80,100),b=add('SW',80,300);
 const led=(g,x,y)=>wire(g,0,add('LED',x,y),0);
 if(kind==='half'){
  const x=add('XOR',320,130),c=add('AND',320,270);wire(a,0,x,0);wire(b,0,x,1);wire(a,0,c,0);wire(b,0,c,1);led(x,520,130);led(c,520,270);
 }else if(kind==='full'){
  const ci=add('SW',80,200),x=add('XOR',250,120),y=add('XOR',440,120),u=add('AND',250,300),v=add('AND',440,250),o=add('OR',580,300);
  wire(a,0,x,0);wire(b,0,x,1);wire(x,0,y,0);wire(ci,0,y,1);wire(a,0,u,0);wire(b,0,u,1);wire(x,0,v,0);wire(ci,0,v,1);wire(u,0,o,0);wire(v,0,o,1);led(y,700,120);led(o,700,300);
 }else if(kind==='mux'){
  const s=add('SW',80,200),n=add('NOT',220,200),u=add('AND',380,120),v=add('AND',380,300),o=add('OR',540,210);
  wire(s,0,n,0);wire(a,0,u,0);wire(n,0,u,1);wire(b,0,v,0);wire(s,0,v,1);wire(u,0,o,0);wire(v,0,o,1);led(o,690,210);
 }else{
  const na=add('NOT',220,70),nb=add('NOT',220,370);wire(a,0,na,0);wire(b,0,nb,0);
  [[na,nb],[na,b],[a,nb],[a,b]].forEach(([u,v],i)=>{const g=add('AND',450,60+i*100);wire(u,0,g,0);wire(v,0,g,1);led(g,640,60+i*100)});
 }
}
function ripple(){
 const a0=add('SW',70,60),b0=add('SW',70,130),a1=add('SW',70,260),b1=add('SW',70,330);
 const g=(t,x,y,p,q)=>{const n=add(t,x,y);wire(p,0,n,0);wire(q,0,n,1);return n};
 const s0=g('XOR',240,60,a0,b0),c0=g('AND',240,150,a0,b0),t=g('XOR',240,260,a1,b1),c1=g('AND',240,360,a1,b1);
 const s1=g('XOR',430,220,t,c0),c=g('AND',430,300,t,c0),co=g('OR',580,340,c1,c);
 [[s0,700,60],[s1,700,220],[co,700,340]].forEach(([n,x,y])=>wire(n,0,add('LED',x,y),0));
}
function divider(){
 const clk=add('CLK',80,180),f=add('DFF',270,180),f2=add('DFF',480,180);
 wire(f,1,f,0);wire(clk,0,f,1);wire(f2,1,f2,0);wire(f,1,f2,1);
 wire(f,0,add('LED',370,340),0);wire(f2,0,add('LED',620,180),0);
}
const EXAMPLES={counter:['Counter with 7-segment display',()=>counterExample(false)],decade:['Decade counter 0–9',()=>counterExample(true)],divider:['D flip-flop divider',divider],half:['Half adder',()=>gatesExample('half')],full:['Full adder',()=>gatesExample('full')],ripple:['2-bit ripple adder',ripple],mux:['2:1 multiplexer',()=>gatesExample('mux')],decoder:['2:4 decoder',()=>gatesExample('decoder')]};
let example='counter';
function load(k){parts=[];links=[];nid=0;sel=pending=null;hist={};example=k;if(EXAMPLES[k])EXAMPLES[k][1]();reset()}
load('counter');

/* ---------- drawing ---------- */
const size=p=>p.type==='DEC'||p.type==='SEG'?[70,176]:p.type==='CNT'?[76,108]:p.type==='DFF'?[70,76]:[56,48];
function pinPos(p,side,i){
 const n=(side==='in'?ins(p.type):outs(p.type)).length,gap=p.type==='DEC'||p.type==='SEG'?22:p.type==='CNT'?22:p.type==='DFF'?30:24;
 return [p.x+(side==='in'?-1:1)*(size(p)[0]/2+14),p.y+(i-(n-1)/2)*gap];
}
const col=v=>v?'#ff5c5c':'#6f7bff';
const S='fill="#0b0b0d" stroke="#b9bec6" stroke-width="2"';
function body(p){
 const t=p.type,[w,h]=size(p);
 if(t==='SW')return '<circle r="17" fill="'+(p.on?'#5a1f1f':'#1c2050')+'" stroke="'+col(p.on)+'" stroke-width="2.5"/><text y="6" class="vl-val">'+p.on+'</text>';
 if(t==='CLK')return '<rect x="-28" y="-20" width="56" height="40" rx="5" '+S+'/><path d="M-18 8H-9V-8H0V8H9V-8H18" fill="none" stroke="'+col(p.on)+'" stroke-width="2.5"/>';
 if(t==='LED'){const on=p.in[0];return (on?'<circle r="27" fill="#ff3b3b" opacity=".35"/>':'')+'<circle r="15" fill="'+(on?'#ff4d4d':'#2a1215')+'" stroke="#b9bec6" stroke-width="2"/>'}
 if(GATES.includes(t)){
  const d=t==='NOT'?'M-24-20L18 0L-24 20Z':t.includes('AND')?'M-26-23H0A23 23 0 0 1 0 23H-26Z':'M-28-23Q2-23 27 0Q2 23-28 23Q-14 0-28-23Z';
  const bubble=t==='NOT'?23:t==='NAND'?28:t==='NOR'||t==='XNOR'?32:null;
  return '<path d="'+d+'" '+S+'/>'+(t.startsWith('X')?'<path d="M-35-23Q-21 0-35 23" fill="none" stroke="#b9bec6" stroke-width="2"/>':'')+(bubble!==null?'<circle cx="'+bubble+'" r="4.5" '+S+'/>':'');
 }
 let g='<rect x="'+(-w/2)+'" y="'+(-h/2)+'" width="'+w+'" height="'+h+'" rx="4" '+S+'/>';
 if(t==='SEG'){
  const on=k=>'stroke="'+(p.in[SEGS.indexOf(k)]?'#25e6ff':'#1d2a30')+'" stroke-width="7" stroke-linecap="round"';
  const seg={a:'M-10-40H18',b:'M21-35L18-6',c:'M17 6L14 35',d:'M-17 40H11',e:'M-21 6L-24 35',f:'M-17-35L-20-6',g:'M-14 0H14'};
  g+=SEGS.map(k=>'<path d="'+seg[k]+'" fill="none" '+on(k)+'/>').join('');
 }else{
  g+='<text y="'+(t==='DEC'?4:t==='CNT'?4:4)+'" class="vl-name">'+(t==='CNT'?'counter':t==='DEC'?'BCD→7':'D FF')+'</text>';
  if(t==='CNT')g+='<text y="24" class="vl-val">'+p.state+'</text>';
 }
 ins(t).forEach((l,i)=>{const y=pinPos(p,'in',i)[1]-p.y;g+='<text x="'+(-w/2+5)+'" y="'+(y+4)+'" class="vl-pin">'+l+'</text>'});
 if(t!=='SEG')outs(t).forEach((l,i)=>{const y=pinPos(p,'out',i)[1]-p.y;g+='<text x="'+(w/2-5)+'" y="'+(y+4)+'" class="vl-pin" text-anchor="end">'+l+'</text>'});
 return g;
}
function route(l,n){
 const a=get(l[0]),b=get(l[2]),[x,y]=pinPos(a,'out',l[1]),[u,v]=pinPos(b,'in',l[3]),off=(n%5)*5;
 if(u>x+12){const m=Math.max(x+6,Math.min(u-6,(x+u)/2+off-10));return 'M'+x+' '+y+'H'+m+'V'+v+'H'+u}
 const low=Math.max(a.y+size(a)[1]/2,b.y+size(b)[1]/2)+16+off;
 return 'M'+x+' '+y+'H'+(x+8+off)+'V'+low+'H'+(u-8-off)+'V'+v+'H'+u;
}
function draw(){
 const svg=document.querySelector('#v-svg');if(!svg)return;
 svg.setAttribute('viewBox',[view.x,view.y,view.w,view.h].join(' '));
 const wires=links.map((l,n)=>{const v=get(l[0]).out[l[1]]||0,d=route(l,n);return '<path d="'+d+'" fill="none" stroke="'+col(v)+'" stroke-width="2.2"/>'+(v&&running?'<path class="vl-flow" d="'+d+'"/>':'')}).join('');
 const pin=(p,side,i)=>{const [x,y]=pinPos(p,side,i),v=(side==='in'?p.in[i]:p.out[i])||0,ex=p.x+(side==='in'?-1:1)*(p.type==='LED'||p.type==='SW'?15:size(p)[0]/2-(GATES.includes(p.type)?6:0)),key=p.id+':'+side+':'+i;
  return '<path d="M'+x+' '+y+'H'+ex+'" stroke="'+col(v)+'" stroke-width="2.2"/><rect x="'+(x-4)+'" y="'+(y-4)+'" width="8" height="8" fill="'+(pending===key?'#ffd23f':col(v))+'"/><circle data-pin="'+key+'" cx="'+x+'" cy="'+y+'" r="10" fill="transparent"/>'};
 svg.querySelector('#v-layer').innerHTML=wires+parts.map(p=>'<g data-id="'+p.id+'">'+ins(p.type).map((_,i)=>pin(p,'in',i)).join('')+outs(p.type).map((_,i)=>pin(p,'out',i)).join('')+'<g transform="translate('+p.x+' '+p.y+')">'+(sel===p.id?'<rect x="'+(-size(p)[0]/2-6)+'" y="'+(-size(p)[1]/2-6)+'" width="'+(size(p)[0]+12)+'" height="'+(size(p)[1]+12)+'" fill="none" stroke="#ffd23f" stroke-dasharray="5 4"/>':'')+'<rect x="'+(-size(p)[0]/2)+'" y="'+(-size(p)[1]/2)+'" width="'+size(p)[0]+'" height="'+size(p)[1]+'" fill="transparent"/>'+body(p)+'</g></g>').join('');
}
const label=p=>(NAMES[p.type]||p.type)+' '+p.id;
function live(){
 const el=document.querySelector('#v-live');if(!el)return;
 const sw=parts.filter(p=>p.type==='SW'),led=parts.filter(p=>p.type==='LED'),seq=parts.some(p=>['CLK','DFF','CNT'].includes(p.type));
 const c=parts.find(p=>p.type==='CNT');
 let h='<p><b>Now:</b> '+([...sw.map(p=>label(p)+' = '+p.on),...led.map(p=>label(p)+' = '+(p.in[0]||0)),c?'Count = '+c.state:''].filter(Boolean).join(', ')||'Add a switch and an LED to see values.')+'</p>';
 if(!seq&&sw.length&&led.length&&sw.length<=5){
  const keep=sw.map(p=>p.on);let rows='';
  for(let i=0;i<2**sw.length;i++){
   sw.forEach((p,j)=>p.on=(i>>(sw.length-1-j))&1);settle();
   rows+='<tr'+(sw.every((p,j)=>p.on===keep[j])?' class="v-now"':'')+'>'+[...sw.map(p=>p.on),...led.map(p=>p.in[0]||0)].map(v=>'<td>'+v+'</td>').join('')+'</tr>';
  }
  sw.forEach((p,j)=>p.on=keep[j]);settle();
  h+='<div class="vl-scroll"><table class="table"><tr>'+[...sw,...led].map(p=>'<th>'+label(p)+'</th>').join('')+'</tr>'+rows+'</table></div>';
 }
 el.innerHTML=h;
}
function status(s){const el=document.querySelector('#v-status');if(el)el.textContent=s}
function refresh(){if(!evaluate())status('This loop never settles, so its values keep changing.');draw();live()}
function fit(){
 const svg=document.querySelector('#v-svg');if(!svg)return;
 const xs=parts.flatMap(p=>[p.x-size(p)[0]/2-40,p.x+size(p)[0]/2+40]),ys=parts.flatMap(p=>[p.y-size(p)[1]/2-40,p.y+size(p)[1]/2+40]);
 if(!parts.length){view={x:0,y:0,w:800,h:500};return}
 const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(500,Math.max(...xs)-x),h=Math.max(320,Math.max(...ys)-y);
 view={x:x-(w-(Math.max(...xs)-x))/2,y:y-(h-(Math.max(...ys)-y))/2,w,h};
}
function zoom(f){const w=Math.max(300,Math.min(2400,view.w*f)),k=w/view.w;view={x:view.x+view.w*(1-k)/2,y:view.y+view.h*(1-k)/2,w,h:view.h*k};draw()}
function tick(){
 const el=document.querySelector('#v-svg');if(!el){clearInterval(timer);timer=null;return}
 if(running&&!drag){
  clockAt+=.05*SPEEDS[speed]*2;
  if(clockAt>=1){clockAt=0;const clocks=parts.filter(p=>p.type==='CLK');if(clocks.length){clocks.forEach(p=>p.on=1-p.on);refresh()}}
  const list=parts.filter(p=>p.type==='SW'||p.type==='CLK'||p.type==='LED').slice(0,7);
  window.wlScope?.(document.querySelector('#v-wave'),list.map(p=>{const d=hist[p.id]||(hist[p.id]=[]);d.push(p.type==='LED'?(p.in[0]||0):p.on);if(d.length>200)d.shift();return {name:label(p),data:d}}),.05,true);
 }
}
function icon(t){
 const p={id:0,type:t,x:0,y:0,on:0,state:0,in:t==='SEG'?[1,1,0,1,1,0,1]:[],out:[]};
 const box=t==='SEG'||t==='DEC'?'-40 -92 80 184':t==='CNT'?'-42 -58 84 116':t==='DFF'?'-40 -42 80 84':'-38 -28 76 56';
 return '<svg viewBox="'+box+'">'+body(p)+'</svg>';
}
function show(){
 const types=['SW','CLK','LED',...GATES,'DFF','CNT','DEC','SEG'];
 app.innerHTML=header('Component Workbench','Build digital logic and watch the signals move. Red is 1 and blue is 0.')+
 '<div class="tabs"><button class="tab" id="v-electronics">Electronics</button><button class="tab" id="v-iot">Embedded/IoT</button><button class="tab active">VLSI</button></div>'+
 '<section class="vl"><div class="vl-top"><button id="v-new">⊕ New circuit</button><select id="v-example" aria-label="Examples">'+(EXAMPLES[example]?'':'<option value="">My circuit</option>')+Object.entries(EXAMPLES).map(([k,[n]])=>'<option value="'+k+'"'+(k===example?' selected':'')+'>'+n+'</option>').join('')+'</select><button id="v-delete">🗑 Delete selected</button><button id="v-save">Save</button><button id="v-load">Load saved</button><span class="vl-zoom"><button id="v-out" aria-label="Zoom out">−</button><button id="v-fit">Fit</button><button id="v-in" aria-label="Zoom in">+</button></span></div>'+
 '<div class="vl-parts"><b>Components</b>'+types.map(t=>'<button data-add="'+t+'" title="'+(NAMES[t]||t)+'" aria-label="Add '+(NAMES[t]||t)+'">'+icon(t)+'<small>'+(NAMES[t]||t)+'</small></button>').join('')+'</div>'+
 '<svg id="v-svg" preserveAspectRatio="xMidYMid meet"><defs><pattern id="v-grid" width="20" height="20" patternUnits="userSpaceOnUse"><rect x="8" y="8" width="3" height="3" fill="#26262b"/></pattern></defs><rect id="v-bg" x="-4000" y="-4000" width="9000" height="9000" fill="url(#v-grid)"/><g id="v-layer"></g></svg>'+
 '<div class="vl-bottom"><b>Simulation</b><button id="v-play" aria-label="Pause or play">'+(running?'⏸':'▶')+'</button><button id="v-reset" aria-label="Restart">⏮</button><button id="v-speed">🕘 '+SPEEDS[speed]+' Hz</button><span id="v-status" aria-live="polite"></span></div></section>'+
 '<section class="card section" style="margin-top:16px"><h3>Timing waveform</h3><div id="v-wave"></div></section><section class="card section" style="margin-top:16px"><h3>Live data</h3><div id="v-live"></div></section>';
 const $=s=>document.querySelector(s),svg=$('#v-svg');
 $('#v-electronics').onclick=()=>$('#nav [data-page="workbench"]').click();
 $('#v-iot').onclick=()=>{$('#nav [data-page="workbench"]').click();setTimeout(()=>$('#iot-tab')?.click(),0)};
 $('#v-new').onclick=()=>{load('');show();status('Add parts, then click two square pins to wire them.')};
 $('#v-example').onchange=e=>{load(e.target.value);show()};
 $('#v-delete').onclick=()=>{if(sel===null)return status('Click a part first.');parts=parts.filter(p=>p.id!==sel);links=links.filter(l=>l[0]!==sel&&l[2]!==sel);sel=pending=null;refresh()};
 $('#v-save').onclick=async()=>{if(!window.wlApi?.state?.user)return status('Log in to save VLSI circuits to the backend.');try{await window.wlApi.put('/api/projects/vlsi/default',{data:{parts:parts.map(p=>({id:p.id,type:p.type,x:p.x,y:p.y,on:p.on,state:p.state})),links,nid}});status('VLSI circuit saved to server.')}catch(e){status(e.message)}};
 $('#v-load').onclick=async()=>{if(!window.wlApi?.state?.user)return status('Log in to load saved VLSI circuits.');try{const res=await window.wlApi.get('/api/projects?kind=vlsi');const proj=res.projects?.[0];if(!proj)return status('No saved VLSI circuit yet.');parts=(proj.data.parts||[]).map(p=>({...p,last:0,in:[],out:[]}));links=proj.data.links||[];nid=proj.data.nid||parts.reduce((m,p)=>Math.max(m,p.id),0);sel=pending=null;hist={};example='';fit();refresh();status('Loaded saved VLSI circuit.')}catch(e){status(e.message)}};
 $('#v-in').onclick=()=>zoom(.8);$('#v-out').onclick=()=>zoom(1.25);$('#v-fit').onclick=()=>{fit();draw()};
 $('#v-play').onclick=e=>{running=!running;e.target.textContent=running?'⏸':'▶';draw()};
 $('#v-reset').onclick=()=>{reset();draw();live()};
 $('#v-speed').onclick=e=>{speed=(speed+1)%SPEEDS.length;e.target.textContent='🕘 '+SPEEDS[speed]+' Hz'};
 document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{const n=parts.length%5;const p=add(b.dataset.add,view.x+view.w/2+n*30-60,view.y+view.h/2+n*30-60);sel=p.id;refresh();status(label(p)+' added. Drag it into place.')});
 const at=e=>{const q=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());return [q.x,q.y]};
 svg.onpointerdown=e=>{
  const key=e.target.dataset.pin;
  if(key){
   if(!pending){pending=key;status('Now click the pin to join it to.')}
   else{
    let [a,b]=[pending.split(':'),key.split(':')];if(a[1]==='in')[a,b]=[b,a];pending=null;
    if(a[1]==='out'&&b[1]==='in'){wire(get(+a[0]),+a[2],get(+b[0]),+b[2]);status('Connected.');refresh()}
    else{const i=a[1]==='in'?[a,b]:[];links=links.filter(l=>!i.some(k=>l[2]===+k[0]&&l[3]===+k[2]));status('Join an output pin (right side) to an input pin (left side).');refresh()}
   }
   draw();return;
  }
  const g=e.target.closest('[data-id]');svg.setPointerCapture(e.pointerId);
  if(g){const p=get(+g.dataset.id),[x,y]=at(e);sel=p.id;drag={p,dx:p.x-x,dy:p.y-y,sx:e.clientX,sy:e.clientY,moved:false}}
  else{sel=pending=null;drag={pan:true,sx:e.clientX,sy:e.clientY,v:{...view},k:1/svg.getScreenCTM().a}}
  draw();
 };
 svg.onpointermove=e=>{
  if(!drag)return;
  if(Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)>4)drag.moved=true;
  if(!drag.moved)return;
  if(drag.pan){view.x=drag.v.x-(e.clientX-drag.sx)*drag.k;view.y=drag.v.y-(e.clientY-drag.sy)*drag.k}
  else{const [x,y]=at(e);drag.p.x=Math.round((x+drag.dx)/10)*10;drag.p.y=Math.round((y+drag.dy)/10)*10}
  draw();
 };
 svg.onpointerup=()=>{if(drag&&drag.p&&!drag.moved&&drag.p.type==='SW'){drag.p.on=1-drag.p.on;refresh()}drag=null};
 svg.onpointercancel=()=>drag=null;
 fit();refresh();status('Click a switch to flip it. Drag parts to move them.');
 clearInterval(timer);timer=setInterval(tick,50);
}
const previous=render;
window.render=function(){if(page==='vlsi')return show();return previous()};
labels.vlsi='VLSI';
new MutationObserver(()=>{
 const iot=document.querySelector('#iot-tab');
 if(document.querySelector('#cl-svg')&&iot&&!document.querySelector('#el-tab')){const t=document.createElement('button');t.id='el-tab';t.className='tab active';t.textContent='Electronics';iot.before(t)}
 const board=document.querySelector('#cl-svg')||document.querySelector('#iot-svg')||document.querySelector('#visual-board');
 if(!board||document.querySelector('#vlsi-tab'))return;
 const tab=document.createElement('button');tab.id='vlsi-tab';tab.className='tab';tab.textContent='VLSI';board.closest('.card')?.before(tab);tab.onclick=()=>go('vlsi');
}).observe(app,{childList:true,subtree:true});
})();
