(function(){
const gates=['INPUT','AND','OR','NOT','NAND','NOR','XOR','XNOR','OUTPUT'];
let nodes=[],links=[],id=0,selected=null,mode='move',pending=null,drag=null,trace=[];
const make=(type,x,y)=>({id:++id,type,x,y,value:0,rot:0});
function demo(){nodes=[];links=[];id=0;let a=make('INPUT',110,110),b=make('INPUT',110,270),g=make('AND',350,190),o=make('OUTPUT',600,190);nodes=[a,b,g,o];links=[[a.id,g.id,0],[b.id,g.id,1],[g.id,o.id,0]];selected=null;trace=[]}
demo();
const get=n=>nodes.find(p=>p.id===n);
const inputs=t=>t==='INPUT'?0:['NOT','OUTPUT'].includes(t)?1:2;
function pin(p,n){return [p.x+(n===-1?40:-40),p.y+(n===-1?0:inputs(p.type)===1?0:n===0?-13:13)]}
function evaluate(p,seen=new Set()){
 if(seen.has(p.id))throw Error('Feedback loop detected. Use an acyclic combinational circuit.');
 if(p.type==='INPUT')return p.value;
 let next=new Set(seen);next.add(p.id);
 let v=Array.from({length:inputs(p.type)},(_,n)=>{let l=links.find(l=>l[1]===p.id&&l[2]===n);if(!l)throw Error('Connect all gate inputs first.');return evaluate(get(l[0]),next)});
 let [a,b]=v;
 switch(p.type){case 'AND':return a&b;case 'OR':return a|b;case 'NOT':return 1-a;case 'NAND':return 1-(a&b);case 'NOR':return 1-(a|b);case 'XOR':return a^b;case 'XNOR':return 1-(a^b);default:return a}
}
function run(){
 let ins=nodes.filter(p=>p.type==='INPUT');
 if(ins.length>6){status('Use at most 6 inputs for the truth table.');return}
 try{
  trace=[];for(let i=0;i<2**ins.length;i++){ins.forEach((p,j)=>p.value=(i>>(ins.length-1-j))&1);trace.push(nodes.map(p=>evaluate(p)))}
  draw();graph();status('Truth table and timing diagram generated.');
 }catch(e){trace=[];graph();status(e.message)}
}
function status(s){let el=document.querySelector('#v-status');if(el)el.textContent=s}
function buildCircuit(kind){
 nodes=[];links=[];id=0;selected=null;trace=[];
 const add=(t,x,y)=>{let p=make(t,x,y);nodes.push(p);return p.id};
 const wire=(a,b,n)=>links.push([a,b,n]);
 if(kind==='ripple'){
  const a0=add('INPUT',65,65),b0=add('INPUT',65,135),a1=add('INPUT',65,215),b1=add('INPUT',65,295);
  function half(a,b,x,y){
   const sum=add('XOR',x,y),carry=add('AND',x,y+65);
   wire(a,sum,0);wire(b,sum,1);wire(a,carry,0);wire(b,carry,1);return [sum,carry];
  }
  const [s0,c0]=half(a0,b0,235,65),[t,c1]=half(a1,b1,235,230);
  const sum=add('XOR',440,195),carry=add('AND',440,290),out=add('OR',590,300);
  wire(t,sum,0);wire(c0,sum,1);wire(t,carry,0);wire(c0,carry,1);wire(c1,out,0);wire(carry,out,1);
  wire(s0,add('OUTPUT',680,65),0);wire(sum,add('OUTPUT',680,195),0);wire(out,add('OUTPUT',680,310),0);
  draw();graph();status('Two-bit adder loaded. Run analysis to inspect sum and carry.');return;
 }
 const a=add('INPUT',70,95),b=add('INPUT',70,260);
 if(kind==='half'){
  const x=add('XOR',290,95),c=add('AND',290,260);
  wire(a,x,0);wire(b,x,1);wire(a,c,0);wire(b,c,1);
  wire(x,add('OUTPUT',560,95),0);wire(c,add('OUTPUT',560,260),0);
 }else if(kind==='full'){
  const c=add('INPUT',70,185),x=add('XOR',245,85),y=add('XOR',465,85),u=add('AND',245,245),v=add('AND',465,245),o=add('OR',620,285);
  wire(a,x,0);wire(b,x,1);wire(x,y,0);wire(c,y,1);
  wire(a,u,0);wire(b,u,1);wire(x,v,0);wire(c,v,1);
  wire(u,o,0);wire(v,o,1);wire(y,add('OUTPUT',690,85),0);wire(o,add('OUTPUT',705,340),0);
 }else if(kind==='mux'){
  const sel=add('INPUT',70,185),inv=add('NOT',230,290),u=add('AND',400,90),v=add('AND',400,260),o=add('OR',570,175);
  wire(sel,inv,0);wire(a,u,0);wire(inv,u,1);wire(b,v,0);wire(sel,v,1);wire(u,o,0);wire(v,o,1);wire(o,add('OUTPUT',690,175),0);
 }else if(kind==='decoder'){
  const na=add('NOT',220,75),nb=add('NOT',220,320);
  wire(a,na,0);wire(b,nb,0);
  [[na,nb],[na,b],[a,nb],[a,b]].forEach(([u,v],i)=>{
   let g=add('AND',450,55+i*90),o=add('OUTPUT',660,55+i*90);wire(u,g,0);wire(v,g,1);wire(g,o,0);
  });
 }
 draw();graph();status('Example loaded. Run graph analysis to inspect all input combinations.');
}
function draw(){
 const svg=document.querySelector('#v-svg');if(!svg)return;
 let wires=links.map(([a,b,n])=>{let p=get(a),q=get(b);if(!p||!q)return '';let [x,y]=pin(p,-1),[u,v]=pin(q,n);return '<path d="M'+x+' '+y+'H'+((x+u)/2)+'V'+v+'H'+u+'" fill="none" stroke="#168477" stroke-width="3"/>'}).join('');
 svg.innerHTML='<defs><pattern id="vg" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#c9ddd3"/></pattern></defs><rect width="760" height="380" fill="#eff6f1"/><rect width="760" height="380" fill="url(#vg)"/>'+wires+nodes.map(p=>{
 let ps=Array.from({length:inputs(p.type)},(_,n)=>[n,...pin(p,n)]);if(p.type!=='OUTPUT')ps.push([-1,...pin(p,-1)]);
 return '<g data-node="'+p.id+'" style="cursor:grab"><rect x="'+(p.x-40)+'" y="'+(p.y-28)+'" width="80" height="56" rx="'+(p.type==='INPUT'||p.type==='OUTPUT'?20:9)+'" fill="'+(selected===p.id?'#d1e9dd':'white')+'" stroke="#267968" stroke-width="2"/><text x="'+p.x+'" y="'+(p.y-3)+'" text-anchor="middle" fill="#214c42" font-size="13" font-weight="bold">'+p.type+'</text><text x="'+p.x+'" y="'+(p.y+16)+'" text-anchor="middle" font-size="11" fill="#467368">#'+p.id+(p.type==='INPUT'?' = '+p.value:'')+'</text>'+ps.map(([n,x,y])=>'<circle data-pin="'+p.id+':'+n+'" cx="'+x+'" cy="'+y+'" r="6" fill="'+(pending===p.id&&n===-1?'#ef9a52':'#fff')+'" stroke="#168477" stroke-width="2"/>').join('')+'</g>'
 }).join('');
}
function graph(){
 const el=document.querySelector('#v-graph');if(!el)return;
 if(!trace.length){el.textContent='Run analysis to generate waveforms.';return}
 let w=650,step=540/trace.length,rows=nodes.length,h=rows*44+30;
 el.innerHTML='<svg viewBox="0 0 '+w+' '+h+'" style="width:100%" role="img" aria-label="Logic timing waveforms">'+nodes.map((p,j)=>{
 let y=20+j*44,d='M85 '+(y+(trace[0][j]?0:22));
 trace.forEach((v,i)=>{let yy=y+(v[j]?0:22);d+='L'+(85+i*step)+' '+yy+'H'+(85+(i+1)*step)});
 return '<text x="4" y="'+(y+14)+'" font-size="11" fill="#294a42">'+p.type+' #'+p.id+'</text><path d="'+d+'" stroke="#168477" stroke-width="2.5" fill="none"/>'
 }).join('')+'</svg><p class="muted">Each interval represents one input combination, in binary order.</p>';
}
function show(){
 app.innerHTML=header('Component Workbench','Design combinational logic and inspect its truth table and waveforms.')+'<div class="tabs"><button class="tab" id="v-electronics">Electronics</button><button class="tab" id="v-iot">Embedded/IoT</button><button class="tab active">VLSI</button></div>'+
 '<div class="card section"><div class="row-actions" style="flex-wrap:wrap;margin-bottom:12px"><select class="field" id="v-gate" style="width:140px;margin:0">'+gates.map(g=>'<option>'+g+'</option>').join('')+'</select><button class="btn" id="v-add">Add gate</button><button class="btn light" id="v-move">Move</button><button class="btn light" id="v-connect">Connect</button><button class="btn light" id="v-delete">Delete</button><button class="btn light" id="v-clear">Clear</button><button class="btn light" id="v-demo">Example</button></div><svg id="v-svg" viewBox="0 0 760 380" style="width:100%;touch-action:none;border-radius:9px"></svg><p class="muted" id="v-status"></p><button class="btn" id="v-run">Run graph analysis</button></div>'+
 '<section class="card section" style="margin-top:16px"><h3>Timing waveform</h3><div id="v-graph"></div></section>';
 document.querySelector('#v-electronics').onclick=()=>{document.querySelector('[data-page="workbench"]').click()};
 document.querySelector('#v-iot').onclick=()=>{document.querySelector('[data-page="workbench"]').click();setTimeout(()=>document.querySelector('#iot-tab')?.click(),0)};
 document.querySelector('#v-add').onclick=()=>{nodes.push(make(document.querySelector('#v-gate').value,100+(nodes.length%5)*120,70+(Math.floor(nodes.length/5)%4)*80));trace=[];draw();graph()};
 document.querySelector('#v-move').onclick=()=>{mode='move';pending=null;status('Drag gates to move them.')};
 document.querySelector('#v-connect').onclick=()=>{mode='connect';pending=null;status('Click an output pin, then an input pin.')};
 document.querySelector('#v-delete').onclick=()=>{nodes=nodes.filter(p=>p.id!==selected);links=links.filter(l=>l[0]!==selected&&l[1]!==selected);selected=null;trace=[];draw();graph()};
 document.querySelector('#v-clear').onclick=()=>{if(confirm('Clear logic design?')){nodes=[];links=[];trace=[];selected=null;draw();graph()}};
 document.querySelector('#v-demo').onclick=()=>{demo();draw();graph()};
 document.querySelector('#v-run').onclick=run;
 const library=document.createElement('div');library.className='card section';library.style.marginTop='14px';
 library.innerHTML='<h3>Combinational circuits</h3><p class="muted">Load a gate-level building block and inspect its connections.</p><div class="row-actions" style="flex-wrap:wrap">'+[['half','Half adder'],['full','Full adder'],['mux','2:1 multiplexer'],['decoder','2:4 decoder']].map(([k,t])=>'<button class="btn light" data-circuit="'+k+'">'+t+'</button>').join('')+'</div>';
 library.querySelector('.row-actions').insertAdjacentHTML('beforeend','<button class="btn light" data-circuit="ripple">2-bit ripple adder</button>');
 document.querySelector('#v-svg').closest('.card').before(library);
 library.querySelectorAll('[data-circuit]').forEach(b=>b.onclick=()=>{if(nodes.length&& !confirm('Replace the current circuit with this example?'))return;buildCircuit(b.dataset.circuit)});
 const svg=document.querySelector('#v-svg');
 function coord(e){let p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());return [Math.max(45,Math.min(715,p.x)),Math.max(30,Math.min(350,p.y))]}
 svg.onpointerdown=e=>{
  if(e.target.dataset.pin&&mode==='connect'){let [n,k]=e.target.dataset.pin.split(':').map(Number);if(k===-1){pending=n;status('Choose destination input.')}else if(pending!==null&&pending!==n){links=links.filter(l=>!(l[1]===n&&l[2]===k));links.push([pending,n,k]);pending=null;trace=[];graph();status('Connected.')}draw();return}
  let g=e.target.closest('[data-node]');if(!g)return;selected=+g.dataset.node;let p=get(selected);if(mode==='move'){drag=selected;svg.setPointerCapture(e.pointerId);draw()}else if(p.type==='INPUT'){p.value=1-p.value;draw()}
 };
 svg.onpointermove=e=>{if(drag===null)return;let p=get(drag);[p.x,p.y]=coord(e);draw()};
 svg.onpointerup=svg.onpointercancel=()=>drag=null;
 draw();graph();status('Move gates or connect output and input pins.');
}
const previous=render;
window.render=function(){if(page==='vlsi')return show();return previous()};
labels.vlsi='VLSI';

const observer=new MutationObserver(()=>{
 const board=document.querySelector('#wb-svg')||document.querySelector('#iot-svg')||document.querySelector('#visual-board');
 if(!board||document.querySelector('#vlsi-tab'))return;
 const tab=document.createElement('button');tab.id='vlsi-tab';tab.className='tab';tab.textContent='VLSI';board.closest('.card')?.before(tab);tab.onclick=()=>go('vlsi');
});
observer.observe(app,{childList:true,subtree:true});
})();
