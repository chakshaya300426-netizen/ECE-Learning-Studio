(function(){
const catalog=[
 ['Arduino UNO','controller',['5V','GND','D2','D3','D4','A0','A1'],0],
 ['ESP32','controller',['3V3','GND','GPIO2','GPIO4','GPIO18','GPIO21','GPIO22'],0],
 ['DHT22','temperature',['VCC','GND','DATA'],26],
 ['HC-SR04','distance',['VCC','GND','TRIG','ECHO'],42],
 ['BMP280','pressure',['VCC','GND','SDA','SCL'],1013],
 ['MPU6050','motion',['VCC','GND','SDA','SCL'],0.2],
 ['LDR module','light',['VCC','GND','AO'],450],
 ['Soil moisture module','moisture',['VCC','GND','AO'],38],
 ['PIR sensor','motion',['VCC','GND','OUT'],1],
 ['MQ-2 module','gas',['VCC','GND','AO'],320],
 ['Servo motor','actuator',['VCC','GND','SIGNAL'],90],
 ['LED module','output',['VCC','GND','IN'],1],
 ['DS18B20','temperature',['VCC','GND','DATA'],24],
 ['LM35','temperature',['VCC','GND','OUT'],28],
 ['BME280','environment',['VCC','GND','SDA','SCL'],48],
 ['BME680','environment',['VCC','GND','SDA','SCL'],42],
 ['SHT31','humidity',['VCC','GND','SDA','SCL'],55],
 ['BH1750','light',['VCC','GND','SDA','SCL'],320],
 ['APDS9960','proximity',['VCC','GND','SDA','SCL'],80],
 ['VL53L0X','distance',['VCC','GND','SDA','SCL'],250],
 ['IR obstacle sensor','proximity',['VCC','GND','OUT'],1],
 ['IR flame module','flame',['VCC','GND','AO','DO'],610],
 ['MQ-135 module','gas',['VCC','GND','AO','DO'],280],
 ['MQ-7 module','gas',['VCC','GND','AO','DO'],210],
 ['Rain sensor module','rain',['VCC','GND','AO','DO'],460],
 ['Water level module','level',['VCC','GND','OUT'],62],
 ['Turbidity module','water',['VCC','GND','AO'],2.1],
 ['TDS module','water',['VCC','GND','AO'],340],
 ['pH module','water',['VCC','GND','AO'],7.1],
 ['BH1750 light sensor','light',['VCC','GND','SDA','SCL'],320],
 ['ADXL345','motion',['VCC','GND','SDA','SCL'],0.98],
 ['MPU9250','motion',['VCC','GND','SDA','SCL'],0.12],
 ['BNO055','orientation',['VCC','GND','SDA','SCL'],90],
 ['HMC5883L','magnetic',['VCC','GND','SDA','SCL'],42],
 ['BMP180','pressure',['VCC','GND','SDA','SCL'],1011],
 ['MAX30102','pulse',['VCC','GND','SDA','SCL'],72],
 ['Pulse sensor','pulse',['VCC','GND','OUT'],75],
 ['Sound sensor module','sound',['VCC','GND','AO','DO'],390],
 ['HX711 load cell module','weight',['VCC','GND','DATA','CLK'],125],
 ['GPS NEO-6M module','location',['VCC','GND','TX','RX'],12],
 ['Hall sensor module','magnetic',['VCC','GND','OUT'],1],
 ['Rain drop module','rain',['VCC','GND','AO','DO'],510],
 ['Water flow sensor module','flow',['VCC','GND','OUT'],2.4]
];
let parts=[{id:1,idx:0,x:130,y:180}],wires=[],next=2,selected=1,pending=null,running=false,values={},embedded=false,drag=null,zoom=1;
const get=id=>parts.find(p=>p.id===id),desc=p=>catalog[p.idx],pins=p=>desc(p)[2];
function rawpos(p,n){return [p.x+60,p.y-((pins(p).length-1)*9)+n*18]}
function pos(p,n){let [x,y]=rawpos(p,n);x-=p.x;y-=p.y;for(let i=0;i<(p.rot||0);i++){[x,y]=[-y,x]}return [p.x+x,p.y+y]}
function add(idx){let p={id:next++,idx,x:330+(parts.length%3)*125,y:85+(Math.floor(parts.length/3)%3)*110};parts.push(p);selected=p.id;running=false;paint()}
function moduleArt(p){
 const kind=desc(p)[1];
 if(kind==='distance')return '<g fill="#bdcbd1" stroke="#687f88" stroke-width="2"><circle cx="-24" r="15"/><circle cx="18" r="15"/></g><g fill="#536c77"><circle cx="-24" r="8"/><circle cx="18" r="8"/></g>';
 if(kind==='temperature'||kind==='humidity')return '<rect x="-25" y="-24" width="43" height="48" rx="4" fill="#61b5ca"/>'+Array.from({length:5},(_,i)=>'<path d="M-18 '+(-16+i*8)+'h29" stroke="#337e94" stroke-width="3"/>').join('');
 if(kind==='controller')return '<rect x="-50" y="-15" width="18" height="30" rx="2" fill="#bbc9cc"/><rect x="-23" y="-13" width="43" height="26" rx="3" fill="#26343c"/>'+Array.from({length:9},(_,i)=>'<rect x="'+(-34+i*9)+'" y="-28" width="5" height="6" fill="#e3c06c"/><rect x="'+(-34+i*9)+'" y="22" width="5" height="6" fill="#e3c06c"/>').join('');
 return '<rect x="-22" y="-16" width="37" height="32" rx="3" fill="#283c45"/><circle cx="-40" cy="-21" r="4" fill="#d5bd7a"/><circle cx="-40" cy="21" r="4" fill="#d5bd7a"/><path d="M-30 -10h8m-8 20h8m37-20h17m-17 20h17" stroke="#d3ba71" stroke-width="3"/>';
}
function paint(){
 const svg=document.querySelector('#iot-svg');if(!svg)return;
 let lines=wires.map(([a,b])=>{let p=get(a.id),q=get(b.id);if(!p||!q)return '';let [x,y]=pos(p,a.n),[u,v]=pos(q,b.n);return '<path d="M'+x+' '+y+' C'+(x+35)+' '+y+' '+(u+35)+' '+v+' '+u+' '+v+'" fill="none" stroke="'+(['#f3bd54','#ef7866','#77c5df','#87d3a0'][a.n%4])+'" stroke-width="3"/>'}).join('');
 svg.innerHTML='<defs><pattern id="ig" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#bed6c9"/></pattern></defs><rect width="800" height="400" fill="#e5f1e9"/><rect width="800" height="400" fill="url(#ig)"/><g transform="translate(400 200) scale('+zoom+') translate(-400 -200)">'+lines+parts.map(p=>{
 let d=desc(p),color=p.idx<2?'#287e82':['#437fa2','#548e79','#7866a3'][p.idx%3];
 return '<g data-iot="'+p.id+'" transform="rotate('+(p.rot||0)*90+' '+p.x+' '+p.y+')" style="cursor:grab"><rect x="'+(p.x-55)+'" y="'+(p.y-34)+'" width="110" height="68" rx="8" fill="'+color+'" stroke="'+(selected===p.id?'#e9a63e':'#32615b')+'" stroke-width="3"/><g transform="translate('+p.x+' '+p.y+')">'+moduleArt(p)+'</g>'+'<text x="'+p.x+'" y="'+(p.y-42)+'" text-anchor="middle" font-size="13" fill="#25463b">'+d[0]+'</text>'+pins(p).map((pin,n)=>{let [x,y]=rawpos(p,n);return '<circle data-pin="'+p.id+':'+n+'" cx="'+x+'" cy="'+y+'" r="6" fill="'+(pending&&pending.id===p.id&&pending.n===n?'#ffb34e':'#e6d28a')+'" stroke="#36594d"/><text x="'+(x+8)+'" y="'+(y+4)+'" font-size="9" fill="#25463b">'+pin+'</text>'}).join('')+'</g>'
 }).join('')+'</g>';
 const p=get(selected);document.querySelector('#iot-inspect').textContent=p?desc(p)[0]:'Select a component';
 document.querySelector('#iot-pins').textContent=p?pins(p).join(' · '):'';
 document.querySelector('#iot-status').textContent=pending?'Choose the other pin.':'Select two pin dots to connect. Drag a board to move it.';
 const list=document.querySelector('#iot-readings');
 if(!running){list.textContent='Connect a sensor to the controller, then choose Run simulation.';return}
 list.innerHTML=parts.filter(p=>p.idx>=2).map(p=>{
  const d=desc(p),connected=n=>wires.some(w=>{
   const here=w.find(e=>e.id===p.id&&e.n===n),other=w.find(e=>e.id!==p.id);
   if(!here||!other)return false;
   const board=get(other.id);if(!board||board.idx>=2)return false;
   const target=pins(board)[other.n],pin=pins(p)[n];
   if(pin==='GND')return target==='GND';
   if(pin==='VCC')return target==='5V'||target==='3V3';
   if(pin==='SDA')return target===(board.idx===0?'A4':'GPIO21');
   if(pin==='SCL')return target===(board.idx===0?'A5':'GPIO22');
   return target!=='GND'&&target!=='5V'&&target!=='3V3';
  });
  const power=connected(0)&&connected(1),required=pins(p).includes('SCL')?[2,3]:[2],signal=required.every(connected);
  return '<p><b>'+d[0]+'</b> · '+(power&&signal?'Simulated value '+(values[p.id]??d[3]):'Connect power, ground and signal to controller')+'</p>'
 }).join('')||'Add a sensor first.';
}
function show(){
 app.innerHTML=header('Component Workbench','Build an embedded layout using selected boards and sensors.')+'<div class="tabs"><button class="tab" id="iot-electronics">Electronics</button><button class="tab active">Embedded/IoT</button></div>'+
 '<div class="iot-workspace"><details class="card section iot-picker"><summary>Add component</summary><h3>Component library</h3><input class="field" id="iot-search" placeholder="Search sensors or boards"><div id="iot-catalog"></div></details><section class="card section"><div class="section-head"><h3>Embedded workspace</h3><button class="btn light" id="iot-zoom">Zoom</button></div><svg id="iot-svg" viewBox="0 0 800 400" style="width:100%;touch-action:none;border-radius:9px"></svg><p class="muted" id="iot-status"></p><h3 id="iot-inspect"></h3><p id="iot-pins" class="muted"></p><div class="row-actions"><button class="btn light" id="iot-move">Move / select</button><button class="btn light" id="iot-connect">Connect</button><button class="btn light" id="iot-rotate">Rotate 90°</button><button class="btn light" id="iot-remove">Delete</button><button class="btn light" id="iot-clear">Clear</button><button class="btn" id="iot-run">Run simulation</button><button class="btn light" id="iot-stop">Stop</button></div><div class="callout" id="iot-readings"></div><p class="muted">Educational readings are synthetic. Check board voltage and pin compatibility in datasheets before wiring real hardware.</p></section></div>';
 document.querySelector('#iot-electronics').onclick=()=>{embedded=false;window.render()};
 const list=document.querySelector('#iot-catalog');
 function search(q){list.innerHTML=catalog.map((d,i)=>({d,i})).filter(({d})=>d[0].toLowerCase().includes(q)).map(({d,i})=>'<button class="palette-btn" data-add="'+i+'">+ '+d[0]+'</button>').join('')||'No matches';list.querySelectorAll('button').forEach(b=>b.onclick=()=>{add(+b.dataset.add);document.querySelector('.iot-picker').open=false})}
 let connectMode=false;
 document.querySelector('#iot-move').onclick=()=>{connectMode=false;pending=null;paint()};
 document.querySelector('#iot-connect').onclick=()=>{connectMode=true;pending=null;paint();document.querySelector('#iot-status').textContent='Click two pins to connect.'};
 document.querySelector('#iot-rotate').onclick=()=>{const p=get(selected);if(p){p.rot=((p.rot||0)+1)%4;paint()}};
 document.querySelector('#iot-clear').onclick=()=>{if(confirm('Clear all components and connections?')){parts=[];wires=[];selected=null;pending=null;running=false;paint()}};
 const style=document.createElement('style');style.textContent='.iot-workspace{display:grid;gap:14px}.iot-picker summary{cursor:pointer;font-weight:700;color:var(--teal)}#iot-catalog{max-height:260px;overflow:auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:5px}.iot-picker:not([open]){padding:12px 18px}';document.head.appendChild(style);
 search('');document.querySelector('#iot-search').oninput=e=>search(e.target.value.toLowerCase());
 document.querySelector('#iot-remove').onclick=()=>{if(!get(selected))return;parts=parts.filter(p=>p.id!==selected);wires=wires.filter(w=>w.every(e=>e.id!==selected));selected=parts[0]?.id??null;pending=null;running=false;paint()};
 document.querySelector('#iot-run').onclick=()=>{running=true;paint()};document.querySelector('#iot-stop').onclick=()=>{running=false;paint()};
 document.querySelector('#iot-zoom').onclick=()=>{zoom=zoom>=1.6?1:zoom+.2;paint()};
 const svg=document.querySelector('#iot-svg');
 function coord(e){let p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());return [400+(p.x-400)/zoom,200+(p.y-200)/zoom]}
 svg.onpointerdown=e=>{if(e.target.dataset.pin&&connectMode){let [id,n]=e.target.dataset.pin.split(':').map(Number),pin={id,n};if(!pending)pending=pin;else{if(pending.id!==id&&!wires.some(w=>w.some(a=>a.id===id&&a.n===n)&&w.some(a=>a.id===pending.id&&a.n===pending.n)))wires.push([pending,pin]);pending=null;running=false}paint();return}let g=e.target.closest('[data-iot]');if(g){selected=+g.dataset.iot;drag=selected;svg.setPointerCapture(e.pointerId);paint()}};
 svg.onpointermove=e=>{if(drag===null)return;let p=get(drag),[x,y]=coord(e);p.x=Math.max(60,Math.min(720,x));p.y=Math.max(45,Math.min(350,y));paint()};
 svg.onpointerup=svg.onpointercancel=()=>drag=null;paint();
}
const old=render;
window.render=function(){if(page==='workbench'&&embedded)return show();return old()};
document.addEventListener('click',e=>{if(e.target.closest('[data-page="workbench"]'))embedded=false},true);
const observer=new MutationObserver(()=>{const board=document.querySelector('#wb-svg')||document.querySelector('#visual-board');if(!board||document.querySelector('#iot-tab'))return;const b=document.createElement('button');b.id='iot-tab';b.className='tab';b.textContent='Embedded/IoT';board.closest('.card').before(b);b.onclick=()=>{embedded=true;show()}});
observer.observe(app,{childList:true,subtree:true});
})();
