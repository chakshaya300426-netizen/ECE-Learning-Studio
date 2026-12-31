/* Learning Studio extensions. All illustrations are original schematic drawings. */
(function(){
const escapeText = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const storage = {
  read(key, fallback){try{return JSON.parse(localStorage.getItem('studio-'+key)) ?? fallback}catch{return fallback}},
  write(key,value){localStorage.setItem('studio-'+key,JSON.stringify(value))}
};
const tools = [
 {name:'Cadence Virtuoso',domain:'VLSI',kind:'chip',desc:'Create and explore custom analog and mixed signal IC schematics and layouts.',url:'https://www.cadence.com/en_US/home/tools/custom-ic-analog-rf-design.html',guide:'Use your institution’s licensed installation and process design kit. Create a schematic in a course library, run the assigned simulation, and save the results.'},
 {name:'Synopsys VCS',domain:'VLSI',kind:'wave',desc:'Compile and simulate hardware description language testbenches.',url:'https://www.synopsys.com/verification/simulation/vcs.html',guide:'Ask your faculty for access to the licensed simulator and course environment. Compile the design and testbench, run the simulation, and inspect the output.'},
 {name:'Siemens Questa',domain:'VLSI',kind:'wave',desc:'Simulate and verify digital hardware designs.',url:'https://eda.sw.siemens.com/en-US/ic/questa/',guide:'Use the course installation or licensed lab environment. Compile your HDL and testbench, run the simulation, and inspect waveforms.'},
 {name:'AMD Vivado',domain:'VLSI',kind:'logic',desc:'Design, simulate, and implement projects for supported AMD FPGAs.',url:'https://www.amd.com/en/products/software/adaptive-socs-and-fpgas/vivado.html',guide:'Install the edition and device support specified by your faculty. Create an RTL project, add a testbench, and run behavioral simulation.'},
 {name:'Keil MDK',domain:'Embedded',kind:'board',desc:'Develop and debug embedded applications for supported Arm microcontrollers.',url:'https://www.keil.com/arm/mdk.asp',guide:'Install the course-approved MDK version and device pack. Create a project for the specified device, build it, and inspect the result in the debugger.'},
 {name:'PlatformIO',domain:'Embedded',kind:'chip',desc:'Build and manage firmware projects for many embedded boards.',url:'https://platformio.org/',guide:'Install PlatformIO in a supported environment, create a project for your board, and build the sample firmware.'},
 {name:'MATLAB & Simulink',domain:'Communication',kind:'plot',desc:'Model signals and communication systems using scripts and block diagrams.',url:'https://www.mathworks.com/products/simulink.html',guide:'Check your university license and required products. Create a script or model, run the simulation, and export labelled plots.'},
 {name:'LTspice',domain:'Foundations',kind:'flow',desc:'Draw and simulate analog circuits and inspect voltage and current plots.',url:'https://www.analog.com/en/resources/design-tools-and-calculators/ltspice-simulator.html',guide:'Install LTspice for your supported operating system. Place components, wire the circuit, add a simulation command, and inspect the results.'},
 {name:'KiCad',domain:'Foundations',kind:'logic',desc:'Create electronic schematics and printed circuit board layouts.',url:'https://www.kicad.org/',guide:'Install KiCad, create a project, and open the schematic editor. Place symbols and connect their pins with wires.'},
 {name:'Proteus',domain:'Embedded',kind:'board',desc:'Explore schematic based embedded designs with supported device models.',url:'https://www.labcenter.com/',guide:'Use your course license and supported device models. Place the required components, connect the circuit, and load the course firmware where supported.'},
 {name:'Icarus Verilog + GTKWave',domain:'VLSI',kind:'wave',desc:'Compile Verilog designs and inspect signal changes in a waveform viewer.',url:'https://steveicarus.github.io/iverilog/',guide:'Install Icarus Verilog and GTKWave for your operating system. Write a small module and testbench, compile the testbench, then open the generated VCD in GTKWave.'},
 {name:'Logisim-evolution',domain:'VLSI',kind:'logic',desc:'Build and explore digital logic using gates, wires, and input switches.',url:'https://github.com/logisim-evolution/logisim-evolution',guide:'Download the release for your system and follow its installation instructions. Create a circuit, place input pins and gates, wire them, and toggle inputs to inspect the output.'},
 {name:'Arduino IDE',domain:'Embedded',kind:'board',desc:'Write sketches, select a board, and work with sensors and serial output.',url:'https://www.arduino.cc/en/software',guide:'Install the IDE, add the appropriate board package, and select the board and port. Start with a simple example. If you do not have a board, ask your faculty for a simulation alternative.'},
 {name:'STM32CubeIDE',domain:'Embedded',kind:'chip',desc:'Develop and inspect microcontroller projects for supported STM32 boards.',url:'https://www.st.com/en/development-tools/stm32cubeide.html',guide:'Install the version specified by your faculty. Create a project for your board, configure the required peripherals, and build the example. Check board and driver requirements before connecting hardware.'},
 {name:'GNU Octave',domain:'Communication',kind:'plot',desc:'Explore signals, equations, and modulation with numerical scripts and plots.',url:'https://octave.org/',guide:'Install GNU Octave for your operating system. Create a script for the signal, plot the time samples, and save the script and a labelled figure for review.'},
 {name:'GNU Radio',domain:'Communication',kind:'flow',desc:'Explore signal processing using connected blocks in a flowgraph.',url:'https://www.gnuradio.org/',guide:'Follow the installation guide for your system. In GNU Radio Companion, connect a signal source to a suitable display block. Use a software-only example unless your faculty specifies hardware.'}
];
function art(kind){
 const base='<svg viewBox="0 0 300 150" role="img" aria-label="Illustrative '+kind+' diagram" xmlns="http://www.w3.org/2000/svg"><rect width="300" height="150" fill="#e8f3f0"/><g stroke="#cfe2dd" stroke-width="1">';
 let grid='';for(let x=0;x<300;x+=15)grid+='<path d="M'+x+' 0V150"/>';for(let y=0;y<150;y+=15)grid+='<path d="M0 '+y+'H300"/>';
 let shapes='';
 if(kind==='wave'||kind==='plot'){
   shapes='<rect x="25" y="20" width="250" height="110" rx="9" fill="#183d44"/><g stroke="#3b6166"><path d="M64 30V120M105 30V120M146 30V120M187 30V120M228 30V120M35 55H265M35 85H265M35 110H265"/></g>';
   shapes+=kind==='wave'?'<path d="M38 61H65V37H106V61H147V37H188V61H229V37H260" fill="none" stroke="#83e0b4" stroke-width="3"/><path d="M38 105H86V80H167V105H208V80H260" fill="none" stroke="#f4b271" stroke-width="3"/>':'<path d="M38 77Q54 33 70 77T102 77T134 77T166 77T198 77T230 77T262 77" fill="none" stroke="#83e0b4" stroke-width="3"/>';
 }else if(kind==='board'||kind==='chip'){
   shapes='<rect x="60" y="20" width="180" height="110" rx="12" fill="#247d70" stroke="#16584f" stroke-width="2"/><g stroke="#8dcab4" stroke-width="2" fill="none"><path d="M80 45H115V65H135M80 105H105V90H135M220 42H190V65H165M220 107H190V87H165"/></g><rect x="119" y="44" width="62" height="62" rx="5" fill="#18383e"/><rect x="129" y="54" width="42" height="42" rx="3" fill="#31545b"/><g fill="#e8bc70">';
   for(let y=33;y<123;y+=12)shapes+='<rect x="64" y="'+y+'" width="9" height="6" rx="2"/><rect x="227" y="'+y+'" width="9" height="6" rx="2"/>';
   shapes+='</g><rect x="82" y="51" width="17" height="24" rx="3" fill="#b9d2cc"/><circle cx="207" cy="77" r="5" fill="#f4b271"/>';
 }else if(kind==='logic'){
   shapes='<g fill="none" stroke="#167c72" stroke-width="3"><path d="M30 48H112M30 94H112M180 72H267"/><path d="M112 38H140A34 34 0 0 1 140 106H112Z" fill="#fff"/></g><g fill="#ef9a52"><circle cx="30" cy="48" r="6"/><circle cx="30" cy="94" r="6"/><circle cx="267" cy="72" r="6"/></g><text x="135" y="77" font-size="18" fill="#167c72">&amp;</text>';
 }else{
   shapes='<g stroke="#167c72" stroke-width="3" fill="none"><path d="M75 75H108M181 75H214"/></g><g fill="#fff" stroke="#167c72" stroke-width="2"><rect x="16" y="49" width="60" height="52" rx="7"/><rect x="108" y="49" width="73" height="52" rx="7"/><rect x="214" y="49" width="70" height="52" rx="7"/></g><g font-size="11" fill="#22564f" text-anchor="middle"><text x="46" y="79">Source</text><text x="144" y="79">Filter</text><text x="249" y="79">Display</text></g>';
 }
 return base+grid+'</g>'+shapes+'</svg>';
}
function installNav(){
 const nav=document.querySelector('#nav');
 for(const [id,title,icon] of [['tools','Tool library','▧'],['skills','Skills check','◎']]){
   const b=document.createElement('button');b.dataset.page=id;b.innerHTML='<span class="ico">'+icon+'</span>'+title;nav.appendChild(b);labels[id]=title;
 }
 const menu=document.createElement('button');menu.className='mobile-menu';menu.textContent='☰';menu.setAttribute('aria-label','Toggle navigation');
 document.querySelector('.topbar .crumb').prepend(menu);menu.onclick=()=>document.body.classList.toggle('mobile-nav-open');
 nav.addEventListener('click',()=>document.body.classList.remove('mobile-nav-open'));
}
installNav();
document.querySelector('.side-bottom').innerHTML='DEMO WORKSPACE<b>ECE Learning Studio</b>Progress saved in this browser';
document.querySelector('.user').innerHTML='<span>Local demo</span><div class="avatar" aria-label="Demo workspace">ECE</div>';
let domainFilter='All',currentTopic='ohm';
const topics=[
 {id:'ohm',domain:'Foundation',title:'Ohm’s law',text:'Voltage, current, and resistance are related by V = I × R. To find current, divide voltage by resistance.',example:'A 9 V source across 1 kΩ produces 9 mA.',q:'A 12 V source is connected to 2 kΩ. What current flows?',options:['3 mA','6 mA','24 mA'],answer:1,why:'I = 12 V / 2,000 Ω = 0.006 A = 6 mA.'},
 {id:'divider',domain:'Foundation',title:'Voltage dividers',text:'Two resistors in series divide the supply voltage. For an unloaded divider, the output across R2 is Vout = Vin × R2 / (R1 + R2).',example:'With 10 V and two equal 1 kΩ resistors, the output is 5 V.',q:'With 12 V, R1 = 2 kΩ and R2 = 1 kΩ, what is Vout across R2?',options:['4 V','6 V','8 V'],answer:0,why:'12 × 1 / (2 + 1) = 4 V.'},
 {id:'logic',domain:'VLSI',title:'Digital logic gates',text:'An AND gate outputs 1 only when all inputs are 1. Boolean expressions describe how digital signals combine.',example:'For a two-input AND gate, 1 AND 0 = 0.',q:'What is the output of 1 AND 1?',options:['0','1','Undefined'],answer:1,why:'Both inputs are 1, so the output is 1.'},
 {id:'rtl',domain:'VLSI',title:'Registers and clock edges',text:'A rising-edge flip-flop captures its input at the rising clock edge. Its output holds the captured value between edges.',example:'If D is 1 at the rising edge, Q becomes 1 after the clock-to-Q delay.',q:'When does a rising-edge D flip-flop sample D?',options:['At the rising edge','At every input change','At the falling edge'],answer:0,why:'A rising-edge flip-flop samples D on the rising clock edge.'},
 {id:'gpio',domain:'Embedded',title:'GPIO fundamentals',text:'GPIO pins can be configured as inputs or outputs. An input reads a logic level, while an output drives a configured level within device limits.',example:'A button can be read using an input pin with an appropriate pull-up or pull-down.',q:'Which configuration is used to read a button?',options:['GPIO input','GPIO output','Clock output'],answer:0,why:'Configure the pin as an input to read its logic level.'},
 {id:'timer',domain:'Embedded',title:'Timers and interrupts',text:'A hardware timer counts clock ticks. It can generate an interrupt when a configured event occurs, allowing software to respond periodically.',example:'A 1 MHz timer counts 1,000 ticks in 1 ms.',q:'How many ticks occur in 1 ms at 1 MHz?',options:['100','1,000','1,000,000'],answer:1,why:'1,000,000 ticks/s × 0.001 s = 1,000 ticks.'},
 {id:'signal',domain:'Communication',title:'Signals and frequency',text:'A sinusoidal signal has amplitude, frequency, and phase. Frequency measures cycles per second in hertz.',example:'A 100 Hz sinusoid completes 100 cycles in one second.',q:'What is the period of a 1 kHz signal?',options:['1 ms','1 s','1 µs'],answer:0,why:'T = 1/f = 1/1,000 s = 1 ms.'},
 {id:'mod',domain:'Communication',title:'Amplitude modulation',text:'Amplitude modulation varies a carrier’s amplitude according to a message signal. The modulation index describes the extent of that variation.',example:'A low frequency message can vary the envelope of a higher frequency carrier.',q:'Which carrier property varies in amplitude modulation?',options:['Amplitude','Only phase','Only frequency'],answer:0,why:'AM varies the carrier amplitude with the message.'}
];
let completed=storage.read('completed',[]);
window.paths=function(){
 let groups=['Foundation','VLSI','Embedded','Communication'];
 app.innerHTML=header('Learning paths','Choose a topic and practice at your own pace.')+'<div class="domain-grid">'+groups.map((d,i)=>{
 let list=topics.filter(t=>t.domain===d),n=list.filter(t=>completed.includes(t.id)).length;
 return '<section class="card domain-card"><div class="d-icon">'+['⚡','▣','⌘','〰'][i]+'</div><h3>'+d+'</h3><p>'+n+' of '+list.length+' starter topics completed</p>'+list.map(t=>'<button class="topic-button" onclick="openTopic(\''+t.id+'\')"><span class="lesson-num">'+(completed.includes(t.id)?'✓':'○')+'</span><span class="path-copy"><strong>'+t.title+'</strong></span><span>→</span></button>').join('')+'</section>';
 }).join('')+'</div>';
};
window.openTopic=function(id){currentTopic=id;go('lesson')};
window.lesson=function(){
 const t=topics.find(x=>x.id===currentTopic)||topics[0];
 app.innerHTML=header(t.title,t.domain+' · Starter topic')+'<div class="lesson-layout"><section class="card lesson-main"><div class="tag">LEARN</div><h2>'+t.title+'</h2><p>'+t.text+'</p><div class="callout"><b>Worked example</b><br>'+t.example+'</div><div class="quiz"><div class="tag">PRACTICE CHECK</div><p><b>'+t.q+'</b></p>'+t.options.map((o,i)=>'<label><input type="radio" name="studio-q" value="'+i+'">'+o+'</label>').join('')+'<div class="row-actions"><button class="btn" onclick="checkTopic()">Check answer</button><button class="btn light" onclick="extraPractice()">Try another example</button></div><div id="topic-feedback" class="feedback" aria-live="polite"></div><button id="complete-topic" class="btn" style="margin-top:12px;display:none" onclick="completeTopic()">Complete topic →</button></div><div id="extra-practice"></div></section><aside class="card side-panel"><h3>Learning tools</h3><p class="muted">Use a practical activity to reinforce this concept.</p><button class="btn light" onclick="go(\''+'tools'+'\')">'+'Explore tool library'+'</button><hr style="border:0;border-top:1px solid var(--line);margin:16px 0"><button class="text-btn" onclick="go(\'paths\')">← All topics</button></aside></div>';
};
const extra={
 ohm:['A 5 V source is connected to 1 kΩ. What current flows?',['5 mA','1 mA','10 mA'],0,'5 / 1,000 A = 5 mA.'],
 divider:['A 9 V divider has R1 = 1 kΩ and R2 = 2 kΩ. What is Vout?',['3 V','6 V','9 V'],1,'9 × 2 / 3 = 6 V.'],
 logic:['What is 1 AND 0?',['1','0','Undefined'],1,'AND requires both inputs to be 1.'],
 rtl:['A rising-edge flip-flop has captured 1. What happens between edges?',['Q holds 1','Q always follows D','Q becomes 0'],0,'The register holds its value until the next active edge, unless reset.'],
 gpio:['Which GPIO configuration drives an LED control signal?',['Input','Output','Analog input'],1,'An output drives a logic level within device limits.'],
 timer:['How many ticks occur in 2 ms at 1 MHz?',['2,000','2','200'],0,'1,000,000 × 0.002 = 2,000 ticks.'],
 signal:['What is the period of a 500 Hz signal?',['2 ms','500 ms','0.5 ms'],0,'1 / 500 s = 0.002 s = 2 ms.'],
 mod:['What carries the message in conventional AM?',['The carrier envelope','Only the DC supply','The sampling clock'],0,'The envelope follows the message under suitable modulation conditions.']
};
window.extraPractice=function(){
 const a=extra[currentTopic];document.querySelector('#extra-practice').innerHTML='<div class="quiz"><div class="tag">ADDITIONAL PRACTICE</div><p><b>'+a[0]+'</b></p>'+a[1].map((s,i)=>'<label><input type="radio" name="extra-q" value="'+i+'">'+s+'</label>').join('')+'<button class="btn light" onclick="checkExtra()">Check example</button><div id="extra-feedback" class="feedback" aria-live="polite"></div></div>';
};
window.checkExtra=function(){
 const a=extra[currentTopic],v=document.querySelector('input[name="extra-q"]:checked'),f=document.querySelector('#extra-feedback');
 f.textContent=!v?'Choose an answer first.':Number(v.value)===a[2]?'Correct. '+a[3]:'Try again. Review the concept and choose another answer.';
};
window.checkTopic=function(){
 const t=topics.find(x=>x.id===currentTopic),v=document.querySelector('input[name="studio-q"]:checked'),f=document.querySelector('#topic-feedback'),b=document.querySelector('#complete-topic');
 if(!v){f.textContent='Choose an answer first.';b.style.display='none';return}
 const correct=Number(v.value)===t.answer;f.textContent=(correct?'Correct. ':'Try again. ')+t.why;f.style.color=correct?'var(--teal)':'#a95e24';b.style.display=correct?'inline-block':'none';
};
window.completeTopic=function(){if(!completed.includes(currentTopic))completed.push(currentTopic);storage.write('completed',completed);go('paths')};
function toolLibrary(){
 let list=tools.filter(t=>domainFilter==='All'||t.domain===domainFilter);
 app.innerHTML=header('Engineering tool library','Explore tools, setup guides, and illustrated examples for each domain.')+
 '<div class="tabs" style="flex-wrap:wrap">'+['All','Foundations','VLSI','Embedded','Communication'].map(d=>'<button class="tab '+(d===domainFilter?'active':'')+'" onclick="filterTools(\''+d+'\')">'+d+'</button>').join('')+'</div>'+
 '<div class="tool-grid">'+list.map(t=>'<section class="card tool-card"><div class="tool-art">'+art(t.kind)+'</div><span class="pill">'+t.domain+'</span><h3>'+t.name+'</h3><p>'+t.desc+'</p><details class="muted"><summary>Setup guide</summary><p>'+t.guide+'</p></details><div class="row-actions" style="margin-top:12px"><a class="btn small" style="text-decoration:none" target="_blank" rel="noopener" href="'+t.url+'">Official site ↗</a></div></section>').join('')+'</div><p class="muted">Images are original illustrations of the tool’s typical work, not screenshots of the software.</p>';
}
window.filterTools=function(d){domainFilter=d;toolLibrary()};
let vin=9,r1=1000,r2=1000;
function circuitDrawing(){
 return '<svg viewBox="0 0 360 230" role="img" aria-label="Two resistors in series across a DC source, output measured across the lower resistor" xmlns="http://www.w3.org/2000/svg"><g stroke="#167c72" stroke-width="3" fill="none" stroke-linejoin="round"><path d="M72 95V27H200V46M200 82V113M200 149V199H72V133"/><path d="M53 105H91M62 122H82M72 95V105M72 122V133"/><rect x="189" y="46" width="22" height="36" rx="2" fill="#cbe9db"/><rect x="189" y="113" width="22" height="36" rx="2" fill="#cbe9db"/><path d="M200 97H278"/><circle cx="200" cy="97" r="4" fill="#167c72"/></g><g fill="#284b49" font-family="sans-serif" font-size="12"><text x="26" y="91">+</text><text x="26" y="136">−</text><text x="15" y="114">'+vin+' V</text><text x="220" y="62">R1: '+r1+' Ω</text><text x="220" y="137">R2: '+r2+' Ω</text><text x="252" y="89" fill="#a05b23">Vout</text><text x="124" y="218">0 V reference</text></g><circle cx="278" cy="97" r="4" fill="#ef9a52"/></svg>';
}
function lab(){
 const current=vin/(r1+r2),out=vin*r2/(r1+r2);
 app.innerHTML=header('Circuit lab','Explore an ideal, unloaded voltage divider by changing its values.')+
 '<div class="lab-layout"><section class="card lesson-main"><div class="tag">INTERACTIVE CIRCUIT</div><h2>Voltage divider</h2><div class="circuit-art" id="circuit-art">'+circuitDrawing()+'</div><div class="formula" id="lab-output">Vout = '+out.toFixed(2)+' V</div><p id="lab-current">Series current = '+(current*1000).toFixed(2)+' mA</p><p class="muted">Model assumes ideal resistors and no load connected to the output.</p></section>'+
 '<aside class="card side-panel"><h3>Component values</h3>'+[['Supply voltage', 'vin',vin,1,24,1,'V'],['Resistor R1','r1',r1,100,10000,100,'Ω'],['Resistor R2','r2',r2,100,10000,100,'Ω']].map(a=>'<div class="control"><label for="'+a[1]+'">'+a[0]+'<span id="val-'+a[1]+'">'+a[2]+' '+a[6]+'</span></label><input type="range" id="'+a[1]+'" min="'+a[3]+'" max="'+a[4]+'" step="'+a[5]+'" value="'+a[2]+'" oninput="updateLab()"></div>').join('')+
 '<div class="callout"><b>Try this</b><br>Set R1 and R2 equal. What fraction of the supply appears at the output?</div><button class="btn light" onclick="resetLab()">Reset values</button></aside></div>';
}
window.updateLab=function(){
 vin=Number(document.querySelector('#vin').value);r1=Number(document.querySelector('#r1').value);r2=Number(document.querySelector('#r2').value);
 document.querySelector('#val-vin').textContent=vin+' V';document.querySelector('#val-r1').textContent=r1+' Ω';document.querySelector('#val-r2').textContent=r2+' Ω';
 document.querySelector('#circuit-art').innerHTML=circuitDrawing();document.querySelector('#lab-output').textContent='Vout = '+(vin*r2/(r1+r2)).toFixed(2)+' V';document.querySelector('#lab-current').textContent='Series current = '+(1000*vin/(r1+r2)).toFixed(2)+' mA';
};
window.resetLab=function(){vin=9;r1=1000;r2=1000;lab()};
function skills(){
 app.innerHTML=header('Starting skills check','Answer these questions to get a suggested starting point. You can choose any path afterward.')+
 '<section class="card lesson-main"><form id="skills-form">'+[topics[0],topics[2],topics[4],topics[6]].map((t,i)=>'<div class="quiz"><div class="tag">'+t.domain+'</div><p><b>'+t.q+'</b></p>'+t.options.map((o,j)=>'<label><input required type="radio" name="s'+i+'" value="'+j+'">'+o+'</label>').join('')+'</div>').join('')+'<button class="btn" style="margin-top:16px">Get recommendation</button></form><div id="skill-result" aria-live="polite"></div></section>';
 document.querySelector('#skills-form').onsubmit=e=>{
   e.preventDefault();const fd=new FormData(e.target),items=[topics[0],topics[2],topics[4],topics[6]],correct=items.filter((t,i)=>Number(fd.get('s'+i))===t.answer).length;
   const rec=correct>=3?'Explore a domain path':'Start with shared foundations';storage.write('skillsCheck',{correct,date:new Date().toISOString()});
   document.querySelector('#skill-result').innerHTML='<div class="callout"><b>'+correct+' of 4 correct</b><br>'+rec+'.<br><button class="btn small" style="margin-top:10px" onclick="go(\'paths\')">Choose a path →</button></div>';
 };
}
// Store actual attachments in IndexedDB, with version metadata in local storage.
function database(){return new Promise((resolve,reject)=>{
 const req=indexedDB.open('wavelength-studio',1);
 req.onupgradeneeded=()=>req.result.createObjectStore('files');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
})}
async function saveFiles(key,files){
 const db=await database();return new Promise((resolve,reject)=>{
 const tx=db.transaction('files','readwrite');tx.objectStore('files').put(files,key);tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>{db.close();reject(tx.error)};
 });
}
async function getFiles(key){
 const db=await database();return new Promise((resolve,reject)=>{
 const tx=db.transaction('files','readonly'),req=tx.objectStore('files').get(key);req.onsuccess=()=>resolve(req.result||[]);req.onerror=()=>reject(req.error);tx.oncomplete=()=>db.close();
 });
}
let record=storage.read('assignment',{versions:[],status:'Not started',feedback:'',score:null});
function persist(){storage.write('assignment',record)}
window.portfolio=function(){
 const learned=topics.filter(t=>completed.includes(t.id));
 app.innerHTML=header('My portfolio','Review your completed topics and practical evidence.')+
 '<section class="card section"><div class="section-head"><h3>Completed topics</h3><span class="pill">'+learned.length+' completed</span></div>'+
 (learned.length?learned.map(t=>'<button class="topic-button" onclick="openTopic(\''+t.id+'\')"><span class="lesson-num">✓</span><span class="path-copy"><strong>'+t.title+'</strong><small>'+t.domain+'</small></span>→</button>').join(''):'<p class="muted">Complete a topic checkpoint to add it here.</p><button class="btn" onclick="go(\'paths\')">Explore paths</button>')+'</section>'+
 '<section class="card section" style="margin-top:16px"><h3>Practical work</h3><p class="muted">'+(record.versions.length?'Voltage divider · '+escapeText(record.status):'No assignments submitted yet.')+'</p>'+
 (record.versions.length?'<button class="btn light" onclick="go(\'assignments\')">View submission and feedback</button>':'<button class="btn light" onclick="go(\'assignments\')">View assignment</button>')+'</section>';
};
window.home=function(){
 const next=topics.find(t=>!completed.includes(t.id))||topics[0];
 const check=storage.read('skillsCheck',null);
 app.innerHTML='<div class="welcome"><div><div class="tag">LEARNING STUDIO</div><h1 style="margin-top:7px">Your ECE dashboard</h1><p>Learn, practice, and build evidence of your skills.</p></div></div>'+
 '<section class="hero"><div class="hero-copy"><div class="tag">RECOMMENDED NEXT TOPIC</div><h2>'+next.title+'</h2><p>'+next.domain+' · Learn the concept and complete a practice check</p><button class="btn" onclick="openTopic(\''+next.id+'\')">Open topic →</button></div><div class="hero-right"><strong>'+completed.length+'/'+topics.length+'</strong><small>topics completed</small></div></section>'+
 '<div class="stats"><div class="card stat"><label>Topics completed</label><strong>'+completed.length+'</strong><small>of '+topics.length+' starter topics</small></div><div class="card stat"><label>Skills check</label><strong>'+(check?check.correct+'/4':'Not taken')+'</strong><small>Starting assessment</small></div><div class="card stat"><label>Assignment</label><strong style="font-size:17px">'+escapeText(record.status)+'</strong><small>Voltage divider</small></div><div class="card stat"><label>Faculty points</label><strong>'+(record.score===null?'—':record.score+'/20')+'</strong><small>Latest assignment</small></div></div>'+
 '<div class="section-head"><h3>Explore your domains</h3><button class="text-btn" onclick="go(\'paths\')">All topics →</button></div>'+
 '<div class="tool-grid">'+[['VLSI','logic','Digital design and RTL'],['Embedded','board','Microcontrollers and code'],['Communication','plot','Signals and modulation']].map(a=>'<section class="card tool-card"><div class="tool-art">'+art(a[1])+'</div><div class="tag">'+a[0]+'</div><h3>'+a[2]+'</h3><p>'+topics.filter(t=>t.domain===a[0]&&completed.includes(t.id)).length+' of 2 starter topics completed</p><button class="btn light small" onclick="openTopic(\''+topics.find(t=>t.domain===a[0]).id+'\')">Explore topics →</button></section>').join('')+'</div>'+
 '<section class="card assign-card"><div><div class="tag">FACULTY ASSIGNMENT</div><h3>Build and analyse a voltage divider</h3><p>'+escapeText(record.status)+' · 20 points</p></div><button class="btn" onclick="go(\'assignments\')">Open assignment →</button></section>'+
 '<div class="row-actions" style="margin-top:18px"><button class="btn light" onclick="go(\'tools\')">Browse tool guides</button><button class="btn light" onclick="go(\'skills\')">Take skills check</button></div>';
};
window.assignments=function(){
 const latest=record.versions[record.versions.length-1];
 app.innerHTML=header('Assignments','Complete practical work and use faculty feedback to improve.')+
 '<section class="card assignment"><div class="tag">FOUNDATION · CIRCUIT FUNDAMENTALS</div><h3>Build and analyse a voltage divider</h3><p>Build a two-resistor divider in a circuit simulator. Calculate the output voltage and compare it with the simulated result.</p><span class="pill">'+escapeText(record.status)+'</span>'+
 '<h3 style="margin-top:20px">Required deliverables</h3><p>Upload your circuit file or a clear screenshot, calculations with units, and a short explanation.</p>'+
 '<details class="muted"><summary>Tool setup guide</summary><p>Use a circuit simulator available through your course. Connect two resistors in series across a DC source, measure the voltage across the lower resistor, and capture the circuit and output.</p></details>'+
 '<h3 style="margin-top:20px">Rubric · 20 points</h3><table class="rubric">'+['Correct circuit and labels','Correct calculations and units','Clear simulation evidence','Explanation of results'].map(s=>'<tr><td>'+s+'</td><td>5 pts</td></tr>').join('')+'</table>'+
 (record.feedback?'<div class="callout"><b>Faculty feedback</b><br>'+escapeText(record.feedback)+(record.score!==null?'<br>Score: '+record.score+'/20':'')+'</div>':'')+
 (record.status==='Revision requested'?'<div class="row-actions"><button class="btn light" onclick="openTopic(\'divider\')">Review voltage dividers</button></div>':'')+
 (record.status!=='Graded'?'<form id="work-form"><div class="drop">Choose your work files (up to 10 MB each)<input id="work-files" type="file" multiple required accept=".pdf,.png,.jpg,.jpeg,.txt,.csv,.zip,.cir,.asc,.v,.sv,.c,.h,.m,.ino,.json"></div><label>Explanation<textarea class="field" id="work-note" required placeholder="Explain your approach and results"></textarea></label><button class="btn">Submit '+(latest?'new version':'assignment')+' →</button><div class="notice" id="work-msg" aria-live="polite"></div></form>':'')+
 (latest?'<h3 style="margin-top:20px">Submission history</h3>'+record.versions.map((v,i)=>'<div class="lesson"><div class="lesson-num">'+(i+1)+'</div><div><strong>Version '+(i+1)+'</strong><small>'+escapeText(new Date(v.date).toLocaleString())+' · '+escapeText(v.names.join(', '))+'</small><button class="file-link" onclick="viewFiles('+i+')">Download attachments</button></div></div>').join(''):'')+'</section>';
 const form=document.querySelector('#work-form');if(!form)return;
 form.onsubmit=async e=>{
  e.preventDefault();const files=Array.from(document.querySelector('#work-files').files),note=document.querySelector('#work-note').value.trim(),msg=document.querySelector('#work-msg');
  if(!files.length||!note||files.some(f=>f.size>10*1024*1024)){msg.textContent='Add files under 10 MB each and an explanation.';return}
  const key=Date.now()+'-'+Math.random().toString(36).slice(2);
  try{await saveFiles(key,files);record.versions.push({key,date:new Date().toISOString(),names:files.map(f=>f.name),note});record.status='Submitted';record.score=null;record.feedback='';persist();go('assignments')}catch{msg.textContent='Unable to save files in this browser. Check available storage and try again.'}
 };
};
window.viewFiles=async function(i){
 try{const files=await getFiles(record.versions[i].key);for(const f of files){const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}}catch{alert('Attachments could not be opened in this browser.')}
};
window.faculty=function(){
 const v=record.versions[record.versions.length-1],ready=!!v;
 app.innerHTML=header('Faculty review','Review the latest submission, give feedback, and award points.')+
 '<section class="card section"><div class="section-head"><h3>Review queue</h3><span class="pill">'+escapeText(record.status)+'</span></div>'+
 (ready?'<p><b>Voltage divider · Student demo</b></p><p class="muted">Latest version '+record.versions.length+' · '+escapeText(new Date(v.date).toLocaleString())+'</p><p>'+escapeText(v.note)+'</p><button class="btn light" onclick="viewFiles('+(record.versions.length-1)+')">Download attachments</button>':'<div class="empty">No submission yet. Submit the voltage divider assignment from the student view to review it here.</div><button class="btn" onclick="go(\'assignments\')">Open assignment</button>')+'</section>'+
 (ready?'<section class="card review" style="margin-top:16px"><h3>Assessment</h3><form id="review-form"><label>Points out of 20<input class="field" id="review-score" type="number" min="0" max="20" step="0.5" value="'+(record.score??'')+'"></label><label>Feedback<textarea class="field" id="review-note" required placeholder="Describe what to improve">'+escapeText(record.feedback)+'</textarea></label><div class="row-actions"><button class="btn" name="action" value="grade">Publish grade</button><button class="btn light" name="action" value="revise">Request revision</button></div><div class="notice" id="review-msg"></div></form></section>':'');
 const form=document.querySelector('#review-form');if(!form)return;
 form.onsubmit=e=>{
  e.preventDefault();const action=e.submitter?.value,raw=document.querySelector('#review-score').value,n=Number(raw),msg=document.querySelector('#review-msg'),note=document.querySelector('#review-note').value.trim();
  if(!note){msg.textContent='Add feedback first.';return}
  if(action==='grade'&&(raw===''||!Number.isFinite(n)||n<0||n>20)){msg.textContent='Enter a score from 0 to 20.';return}
  record.feedback=note;record.score=action==='grade'?n:null;record.status=action==='grade'?'Graded':'Revision requested';
  record.reviews=record.reviews||[];record.reviews.push({date:new Date().toISOString(),version:record.versions.length,status:record.status,score:record.score,feedback:note});persist();faculty();
 };
};
const oldRender=render;
window.render=function(){
 if(page==='tools')return toolLibrary();
 
 if(page==='skills')return skills();
 return oldRender();
};
render();
})();
