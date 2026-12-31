(function(){
const parts=['Arduino board','Breadboard','Resistor','LED','DC motor','Sensor module','Jumper wires','Power module'];
let selected=0,zoom=1,angle=0,step=0,checked=new Set(),positions=parts.map((_,i)=>({x:110+(i%4)*155,y:130+Math.floor(i/4)*170})),drag=null;
let wiring=false,first=null,wires=[];
function terminalPos(i,n){
 const a=angle*Math.PI/180,d=n===0?-60:60,p=positions[i];
 return {x:p.x+d*Math.cos(a),y:p.y+d*Math.sin(a)};
}
function connect(i,n){
 if(!first){first={i,n};return}
 if(first.i!==i||first.n!==n){
  if(!wires.some(w=>w.a.i===first.i&&w.a.n===first.n&&w.b.i===i&&w.b.n===n||w.b.i===first.i&&w.b.n===first.n&&w.a.i===i&&w.a.n===n))wires.push({a:first,b:{i,n}});
 }
 first=null;
}
function art(i){
 if(i===2)return '<path d="M-58 0H58" stroke="#aab9bc" stroke-width="5"/><rect x="-30" y="-12" width="60" height="24" rx="9" fill="#d7b586"/><path d="M-19 -10V10M-8 -10V10M6 -10V10M21 -10V10" stroke="#83502d" stroke-width="5"/>';
 if(i===3)return '<path d="M-10 12V38M10 12V31" stroke="#aab9bc" stroke-width="4"/><path d="M-22 12V-9A22 22 0 0 1 22 -9V12Z" fill="#ef5151" stroke="#a42e32" stroke-width="2"/><rect x="-26" y="9" width="52" height="7" rx="3" fill="#bb363a"/>';
 if(i===6)return Array.from({length:6},(_,j)=>'<path d="M-48 '+(-20+j*8)+'Q0 '+(-43+j*8)+' 48 '+(-20+j*8)+'" fill="none" stroke="'+['#e85b52','#e5ae37','#67b76c','#4f91d1','#916ac5','#e0824d'][j]+'" stroke-width="5"/>').join('');
 if(i===4)return '<rect x="-38" y="-22" width="65" height="44" rx="8" fill="#dca52e"/><rect x="20" y="-15" width="28" height="30" rx="8" fill="#a7b5ba"/><path d="M-52 0H-38M48 0H59" stroke="#d0d5d7" stroke-width="7"/>';
 let color=i===0?'#287ba4':i===1?'#e4e2d3':i===5?'#327f72':'#435968';
 let b='<rect x="-51" y="-34" width="102" height="68" rx="7" fill="'+color+'" stroke="#224c47" stroke-width="2"/>';
 if(i===1){for(let x=-40;x<=40;x+=8)for(let y=-23;y<=23;y+=8)b+='<circle cx="'+x+'" cy="'+y+'" r="2" fill="#68716b"/>';return b}
 b+='<rect x="-18" y="-13" width="36" height="26" rx="3" fill="#25333b"/><path d="M-43 -17H-25V10H-18M18 0H37V20" stroke="#a3cba8" fill="none" stroke-width="2"/>';
 for(let x=-42;x<=42;x+=8)b+='<rect x="'+x+'" y="-30" width="4" height="7" fill="#e0b35a"/><rect x="'+x+'" y="23" width="4" height="7" fill="#e0b35a"/>';
 if(i===5)b+='<circle cx="-22" cy="0" r="10" fill="#b8c6cb"/><circle cx="25" cy="0" r="10" fill="#b8c6cb"/>';
 return b;
}
function draw(){
 const board=document.querySelector('#visual-board');if(!board)return;
 board.innerHTML='<defs><pattern id="matgrid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#90b5a0" stroke-width="1"/></pattern></defs><rect width="800" height="440" fill="#376c57"/><rect width="800" height="440" fill="url(#matgrid)"/><g transform="translate(400 220) scale('+zoom+') translate(-400 -220)">'+parts.map((p,i)=>'<g data-part="'+i+'" transform="translate('+positions[i].x+' '+positions[i].y+') rotate('+(angle+(selected===i?0:0))+')"><rect x="-65" y="-48" width="130" height="96" rx="10" fill="'+(selected===i?'#b6e4c9':'#ffffff12')+'" stroke="'+(selected===i?'#f6d16e':'#ffffff38')+'" stroke-width="2"/>'+art(i)+'</g>').join('')+'</g>';
 const layer=board.lastElementChild;
 const ns='http://www.w3.org/2000/svg';
 const wireLayer=document.createElementNS(ns,'g');
 wireLayer.innerHTML=wires.map((w,k)=>{const a=terminalPos(w.a.i,w.a.n),b=terminalPos(w.b.i,w.b.n);return '<path d="M'+a.x+' '+a.y+'H'+((a.x+b.x)/2)+'V'+b.y+'H'+b.x+'" stroke="'+['#ffd56a','#ff8c72','#79d6ff','#d6a5ff'][k%4]+'" stroke-width="5" fill="none" stroke-linejoin="round"/>'}).join('');
 layer.prepend(wireLayer);
 parts.forEach((p,i)=>[0,1].forEach(n=>{
  const q=terminalPos(i,n),c=document.createElementNS(ns,'circle');
  c.setAttribute('cx',q.x);c.setAttribute('cy',q.y);c.setAttribute('r',wiring?10:6);
  c.setAttribute('fill',first&&first.i===i&&first.n===n?'#ffb43f':'#fff4ab');
  c.setAttribute('stroke','#183e34');c.setAttribute('stroke-width','3');
  c.dataset.terminal=i+':'+n;c.setAttribute('role','button');c.setAttribute('aria-label',p+' visual terminal '+(n+1));
  layer.appendChild(c);
 }));
 document.querySelector('#inspect-name').textContent=parts[selected];
 document.querySelector('#part-list').innerHTML=parts.map((p,i)=>'<label class="visual-row"><input type="checkbox" data-check="'+i+'" '+(checked.has(i)?'checked':'')+'><button data-inspect="'+i+'" class="text-btn">'+p+'</button></label>').join('');
 document.querySelector('#checked-count').textContent=checked.size+' / '+parts.length;
 document.querySelectorAll('[data-inspect]').forEach(b=>b.onclick=e=>{e.preventDefault();selected=+b.dataset.inspect;draw()});
 document.querySelectorAll('[data-check]').forEach(b=>b.onchange=()=>{b.checked?checked.add(+b.dataset.check):checked.delete(+b.dataset.check);draw()});
}
window.openVisualWorkbench=function(){
 app.innerHTML=header('Visual Component Workbench','Explore the parts, inspect each component, and prepare for a guided project.')+
 '<div class="visual-shell"><section class="card visual-panel"><div class="section-head"><h3>Parts workbench</h3><span class="pill">Interactive view</span></div><svg id="visual-board" viewBox="0 0 800 440" role="img" aria-label="Movable illustrated electronics parts"></svg><div class="row-actions" style="margin-top:12px"><button class="btn light" id="zin">Zoom +</button><button class="btn light" id="zout">Zoom −</button><button class="btn light" id="rotate">Rotate view</button><button class="btn light" id="reset-view">Reset view</button></div><div class="callout">Inspecting <b id="inspect-name"></b></div><p class="muted">Select a part to inspect it. Drag parts to rearrange the tray.</p></section>'+
 '<aside class="card visual-panel"><div class="tag">GUIDED PROJECT · STEP '+(step+1)+' OF 3</div><h2>'+['Gather the parts','Plan the connections','Complete the project'][step]+'</h2><p>'+['Identify each component on the workbench and check it off.','Plan the controller and component connections using the board documentation.','Complete your project in your course tools and submit your results.'][step]+'</p><div class="section-head"><h3>Bill of materials</h3><span class="pill" id="checked-count"></span></div><div id="part-list"></div><div class="row-actions" style="margin-top:15px"><button class="btn light" id="step-back">Back</button><button class="btn" id="step-next">Next step</button></div></aside></div>';
 const board=document.querySelector('#visual-board');
 const tools=document.createElement('div');tools.className='row-actions';tools.style.marginTop='12px';
 tools.innerHTML='<button class="btn" id="wire-mode">Connect terminals</button><button class="btn light" id="undo-wire">Undo wire</button><span class="muted" id="wire-hint">Select two terminals in connect mode.</span>';
 board.before(tools);
 document.querySelector('#wire-mode').onclick=()=>{wiring=!wiring;first=null;document.querySelector('#wire-mode').textContent=wiring?'Finish connecting':'Connect terminals';document.querySelector('#wire-hint').textContent=wiring?'Click the first terminal, then the second.':'Move parts or select connect mode.';draw()};
 document.querySelector('#undo-wire').onclick=()=>{wires.pop();first=null;draw()};
 board.onpointerdown=e=>{
  const t=e.target.closest('[data-terminal]');
  if(wiring&&t){const [i,n]=t.dataset.terminal.split(':').map(Number);connect(i,n);document.querySelector('#wire-hint').textContent=first?'Choose the second terminal.':'Wire added. Choose another pair.';draw();return}
  if(wiring)return;
  const g=e.target.closest('[data-part]');if(!g)return;selected=+g.dataset.part;drag=selected;board.setPointerCapture(e.pointerId);draw()
 };
 board.onpointermove=e=>{if(drag===null)return;const q=new DOMPoint(e.clientX,e.clientY).matrixTransform(board.getScreenCTM().inverse());positions[drag]={x:Math.max(60,Math.min(740,(q.x-400)/zoom+400)),y:Math.max(50,Math.min(390,(q.y-220)/zoom+220))};draw()};
 board.onpointerup=board.onpointercancel=()=>drag=null;
 document.querySelector('#zin').onclick=()=>{zoom=Math.min(2,zoom+.2);draw()};
 document.querySelector('#zout').onclick=()=>{zoom=Math.max(.6,zoom-.2);draw()};
 document.querySelector('#rotate').onclick=()=>{angle=(angle+90)%360;draw()};
 document.querySelector('#reset-view').onclick=()=>{zoom=1;angle=0;draw()};
 document.querySelector('#step-back').onclick=()=>{step=Math.max(0,step-1);openVisualWorkbench()};
 document.querySelector('#step-next').onclick=()=>{step=(step+1)%3;openVisualWorkbench()};draw();
};
const css=document.createElement('style');css.textContent='.visual-shell{display:grid;grid-template-columns:1.8fr 1fr;gap:16px;align-items:start}.visual-panel{padding:20px}.visual-panel h2{font:700 20px Manrope;margin:10px 0}.visual-panel p{line-height:1.6;color:var(--muted)}#visual-board{width:100%;display:block;border-radius:12px;touch-action:none}#visual-board [data-part]{cursor:grab}.visual-row{display:flex;align-items:center;gap:8px;padding:10px 0;border-top:1px solid var(--line)}@media(max-width:850px){.visual-shell{grid-template-columns:1fr}}';document.head.appendChild(css);
})();
