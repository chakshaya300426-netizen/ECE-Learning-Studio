/* A small interpreter for a subset of Arduino C. It never uses eval. */
(function(){
const TYPES=new Set('void int float double long short bool boolean char byte String unsigned signed const static volatile uint8_t uint16_t uint32_t int16_t int32_t size_t'.split(' '));
const CLASSES=new Set(['Servo','DHT','LiquidCrystal_I2C','Adafruit_SSD1306']);
const OPS=['<<=','>>=','==','!=','<=','>=','&&','||','++','--','+=','-=','*=','/=','%=','<<','>>','+','-','*','/','%','=','<','>','!','&','|','^','~','?',':',';',',','.','(',')','{','}','[',']'];
function lex(src){
 const defines={},out=[];let line=0,block=false;
 for(let text of src.split('\n')){
  line++;
  if(block){const e=text.indexOf('*/');if(e<0)continue;text=text.slice(e+2);block=false}
  const d=text.match(/^\s*#define\s+(\w+)\s+(.*)$/);
  if(d){defines[d[1]]=scan(d[2].replace(/\/\/.*$/,''),line);continue}
  if(/^\s*#/.test(text))continue;
  for(const t of scan(text,line)){
   if(t.k==='id'&&Object.prototype.hasOwnProperty.call(defines,t.v))out.push(...defines[t.v].map(x=>({...x,line})));else out.push(t);
  }
 }
 function scan(text,line){
  const a=[];let i=0;
  while(i<text.length){
   const rest=text.slice(i);let m;
   if(m=rest.match(/^\s+/)){i+=m[0].length;continue}
   if(rest.startsWith('//'))break;
   if(rest.startsWith('/*')){const e=text.indexOf('*/',i+2);if(e<0){block=true;break}i=e+2;continue}
   if(m=rest.match(/^0x[0-9a-fA-F]+|^\d+(\.\d+)?[fLuU]*/)){a.push({k:'num',v:Number(m[0].replace(/[fLuU]+$/,m[0].startsWith('0x')?'$&':'')),float:/\.|f$/.test(m[0])&&!m[0].startsWith('0x'),line});i+=m[0].length;continue}
   if(m=rest.match(/^[A-Za-z_]\w*/)){a.push({k:'id',v:m[0],line});i+=m[0].length;continue}
   if(m=rest.match(/^"((?:\\.|[^"\\])*)"|^'((?:\\.|[^'\\])*)'/)){a.push({k:'str',v:(m[1]??m[2]).replace(/\\n/g,'\n').replace(/\\t/g,'\t').replace(/\\(.)/g,'$1'),line});i+=m[0].length;continue}
   const op=OPS.find(o=>rest.startsWith(o));
   if(!op)throw Error('Line '+line+': unexpected character "'+rest[0]+'"');
   a.push({k:'op',v:op,line});i+=op.length;
  }
  return a;
 }
 return out;
}
function parse(src){
 const t=lex(src);let i=0;
 const peek=(n=0)=>t[i+n]||{k:'end',v:'',line:t.length?t[t.length-1].line:1};
 const fail=m=>{throw Error('Line '+peek().line+': '+m)};
 const is=v=>peek().k!=='str'&&peek().v===v;
 const eat=v=>{if(is(v)){i++;return true}return false};
 const need=v=>{if(!eat(v))fail('expected "'+v+'" before "'+(peek().v||'end of code')+'"')};
 const name=()=>{if(peek().k!=='id')fail('expected a name');return t[i++].v};
 const isType=()=>peek().k==='id'&&(TYPES.has(peek().v)||CLASSES.has(peek().v));
 const type=()=>{const a=[];while(isType())a.push(t[i++].v);eat('*');eat('&');return a};
 const PREC=[['||'],['&&'],['|'],['^'],['&'],['==','!='],['<','>','<=','>='],['<<','>>'],['+','-'],['*','/','%']];
 function expr(){
  const a=ternary();
  if(peek().k==='op'&&['=','+=','-=','*=','/=','%=','<<=','>>='].includes(peek().v)){
   if(a.n!=='var'&&a.n!=='index')fail('you can only assign to a variable');
   const op=t[i++].v;return {n:'assign',op,a,b:expr(),line:a.line};
  }
  return a;
 }
 function ternary(){const c=binary(0);if(!eat('?'))return c;const a=expr();need(':');return {n:'cond',c,a,b:expr()}}
 function binary(level){
  if(level===PREC.length)return unary();
  let a=binary(level+1);
  while(peek().k==='op'&&PREC[level].includes(peek().v)){const op=t[i++].v;a={n:'bin',op,a,b:binary(level+1),line:a.line}}
  return a;
 }
 function unary(){
  if(peek().k==='op'){
   const v=peek().v;
   if(v==='!'||v==='-'||v==='+'||v==='~'){i++;return {n:'un',op:v,a:unary()}}
   if(v==='++'||v==='--'){i++;return {n:'inc',op:v,pre:true,a:unary()}}
   if(v==='&'){i++;return unary()}
   if(v==='('&&TYPES.has(peek(1).v)){i++;const ty=type();need(')');return {n:'cast',ty,a:unary()}}
  }
  return postfix();
 }
 function args(){const a=[];if(!eat(')')){do a.push(expr());while(eat(','));need(')')}return a}
 function postfix(){
  let a=primary();
  for(;;){
   if(eat('[')){a={n:'index',a,i:expr(),line:a.line};need(']')}
   else if(eat('.')){const m=name();need('(');a={n:'method',obj:a,m,args:args(),line:a.line}}
   else if(eat('(')){if(a.n!=='var')fail('this is not a function');a={n:'call',name:a.name,args:args(),line:a.line}}
   else if(is('++')||is('--'))a={n:'inc',op:t[i++].v,a};
   else return a;
  }
 }
 function primary(){
  const x=peek();
  if(x.k==='num'){i++;return {n:'lit',v:x.v,float:x.float}}
  if(x.k==='str'){i++;return {n:'lit',v:x.v}}
  if(x.k==='id'){i++;if(x.v==='true'||x.v==='false')return {n:'lit',v:x.v==='true'?1:0};return {n:'var',name:x.v,line:x.line}}
  if(eat('(')){const e=expr();need(')');return e}
  fail('unexpected "'+(x.v||'end of code')+'"');
 }
 function init(){if(eat('{')){const a=[];if(!eat('}')){do a.push(expr());while(eat(','));need('}')}return {n:'array',items:a}}return expr()}
 function decl(ty,first){
  const list=[];let id=first;
  do{
   if(id===undefined)id=name();
   const d={name:id,ty,line:peek().line};id=undefined;
   if(eat('[')){d.array=true;if(!is(']'))d.size=expr();need(']')}
   if(eat('('))d.args=args();
   if(eat('='))d.init=init();
   list.push(d);
  }while(eat(','));
  need(';');return {n:'decl',list};
 }
 function statement(){
  const line=peek().line;
  if(eat('{')){const body=[];while(!eat('}')){if(peek().k==='end')fail('missing "}"');body.push(statement())}return {n:'block',body}}
  if(eat(';'))return {n:'block',body:[]};
  if(eat('if')){need('(');const c=expr();need(')');const a=statement();return {n:'if',c,a,b:eat('else')?statement():null,line}}
  if(eat('while')){need('(');const c=expr();need(')');return {n:'for',c,body:statement(),line}}
  if(eat('for')){
   need('(');let start=null;
   if(isType())start=decl(type());else if(!eat(';')){start={n:'expr',e:expr()};need(';')}
   const c=is(';')?null:expr();need(';');const step=is(')')?null:expr();need(')');
   return {n:'for',start,c,step,body:statement(),line};
  }
  if(eat('return')){const e=is(';')?null:expr();need(';');return {n:'return',e}}
  if(eat('break')){need(';');return {n:'break'}}
  if(eat('continue')){need(';');return {n:'continue'}}
  if(isType())return decl(type());
  const e=expr();need(';');return {n:'expr',e,line};
 }
 const globals=[],funcs={};
 while(peek().k!=='end'){
  if(!isType())fail('expected a type such as int or void, found "'+peek().v+'"');
  const ty=type(),id=name();
  if(is('(')&&ty.includes('void')||is('(')&&(peek(1).v===')'||TYPES.has(peek(1).v))){
   need('(');const params=[];
   if(!eat(')')){do{const pt=type();if(pt.join()==='void'&&is(')'))break;params.push({name:name(),ty:pt})}while(eat(','));need(')')}
   if(!is('{'))fail('expected "{"');
   funcs[id]={params,ty,body:statement()};
  }else globals.push(decl(ty,id));
 }
 if(!funcs.setup||!funcs.loop)throw Error('The sketch needs both setup() and loop().');
 return {globals,funcs};
}

/* host supplies call(name,args) and object(class,args). Returns a generator that yields waits in ms. */
function run(program,host){
 const CONST={HIGH:1,LOW:0,INPUT:0,OUTPUT:1,INPUT_PULLUP:2,LED_BUILTIN:host.led,A0:host.analog[0],A1:host.analog[1],A2:host.analog[2],A3:host.analog[3],A4:host.analog[4],A5:host.analog[5],DHT11:11,DHT22:22,WHITE:1,SSD1306_WHITE:1,SSD1306_SWITCHCAPVCC:2,Serial:{serial:true},Wire:{}};
 const globals=new Map();let steps=0,depth=0;
 const fail=(n,m)=>{throw Error((n&&n.line?'Line '+n.line+': ':'')+m)};
 const isInt=ty=>ty&&!ty.some(x=>x==='float'||x==='double'||x==='String');
 const coerce=(ty,v)=>isInt(ty)&&typeof v==='number'?Math.trunc(v):v;
 const find=(s,n)=>{for(let c=s;c;c=c.up)if(c.vars.has(n.name))return c.vars.get(n.name);if(globals.has(n.name))return globals.get(n.name);return null};
 function* ref(n,s){
  if(n.n==='var'){const v=find(s,n);if(!v)fail(n,'"'+n.name+'" is not declared');return {get:()=>v.v,set:x=>v.v=coerce(v.ty,x),float:!isInt(v.ty)}}
  if(n.n==='index'){const arr=yield* ev(n.a,s),k=yield* ev(n.i,s);if(!Array.isArray(arr)||!(k>=0&&k<arr.length))fail(n,'array index '+k+' is out of range');return {get:()=>arr[k],set:x=>arr[k]=x}}
  fail(n,'cannot change this value');
 }
 function isFloat(n,s){
  switch(n.n){
   case 'lit':return !!n.float;
   case 'var':{const v=find(s,n);return !!v&&!!v.ty&&v.ty.some(x=>x==='float'||x==='double')}
   case 'bin':return isFloat(n.a,s)||isFloat(n.b,s);
   case 'un':return isFloat(n.a,s);
   case 'cast':return n.ty.some(x=>x==='float'||x==='double');
   case 'method':return /^read(Temperature|Humidity)$/.test(n.m);
   default:return false;
  }
 }
 function math(op,a,b,float,n){
  switch(op){
   case '+':return a+b;case '-':return a-b;case '*':return a*b;
   case '/':if(!float){if(b===0)fail(n,'division by zero');return Math.trunc(a/b)}return a/b;
   case '%':if(b===0)fail(n,'division by zero');return a%b;
   case '==':return +(a===b);case '!=':return +(a!==b);case '<':return +(a<b);case '>':return +(a>b);case '<=':return +(a<=b);case '>=':return +(a>=b);
   case '&':return a&b;case '|':return a|b;case '^':return a^b;case '<<':return a<<b;case '>>':return a>>b;
  }
 }
 function* list(args,s){const a=[];for(const x of args)a.push(yield* ev(x,s));return a}
 function* ev(n,s){
  switch(n.n){
   case 'lit':return n.v;
   case 'var':{const v=find(s,n);if(v)return v.v;if(Object.prototype.hasOwnProperty.call(CONST,n.name))return CONST[n.name];fail(n,'"'+n.name+'" is not declared')}
   case 'array':return yield* list(n.items,s);
   case 'index':return (yield* ref(n,s)).get();
   case 'bin':{
    const a=yield* ev(n.a,s);
    if(n.op==='&&')return a?+!!(yield* ev(n.b,s)):0;
    if(n.op==='||')return a?1:+!!(yield* ev(n.b,s));
    const b=yield* ev(n.b,s);return math(n.op,a,b,isFloat(n.a,s)||isFloat(n.b,s),n);
   }
   case 'un':{const a=yield* ev(n.a,s);return n.op==='!'?+!a:n.op==='-'?-a:n.op==='~'?~a:a}
   case 'cast':{const a=yield* ev(n.a,s);return coerce(n.ty,a)}
   case 'cond':return (yield* ev(n.c,s))?yield* ev(n.a,s):yield* ev(n.b,s);
   case 'assign':{
    const r=yield* ref(n.a,s),b=yield* ev(n.b,s);
    const v=n.op==='='?b:math(n.op.slice(0,-1),r.get(),b,r.float||isFloat(n.b,s),n);
    r.set(v);return r.get();
   }
   case 'inc':{const r=yield* ref(n.a,s),old=r.get();r.set(old+(n.op==='++'?1:-1));return n.pre?r.get():old}
   case 'call':{
    const a=yield* list(n.args,s);
    if(Object.prototype.hasOwnProperty.call(program.funcs,n.name))return yield* invoke(program.funcs[n.name],a,n);
    if(n.name==='delay'){yield Math.max(0,a[0]);return 0}
    if(n.name==='delayMicroseconds')return 0;
    if(n.name==='F'||n.name==='String')return n.name==='F'?a[0]:String(a[0]??'');
    const r=host.call(n.name,a);if(r===undefined)fail(n,n.name+'() is not supported in this simulator');return r;
   }
   case 'method':{
    const o=yield* ev(n.obj,s),a=yield* list(n.args,s);
    if(o&&o.serial){if(n.m==='print'||n.m==='println'){const x=a[0]??'',text=typeof x==='number'&&(isFloat(n.args[0],s)||!Number.isInteger(x))?x.toFixed(a[1]??2):String(x);host.print(text+(n.m==='println'?'\n':''))}return 0}
    if(!o||!Object.prototype.hasOwnProperty.call(o,n.m))fail(n,'.'+n.m+'() is not supported');
    const r=o[n.m](...a);return r===undefined?0:r;
   }
  }
 }
 function* declare(d,vars,s){
  for(const x of d.list){
   const cls=x.ty.find(c=>CLASSES.has(c));let v=0;
   if(cls)v=host.object(cls,x.args?yield* list(x.args,s):[]);
   else if(x.init)v=yield* ev(x.init,s);
   else if(x.array){const len=x.size?yield* ev(x.size,s):0;if(!(len>=0&&len<=1000))fail(x,'array is too large');v=new Array(len).fill(0)}
   else if(x.ty.includes('String'))v='';
   vars.set(x.name,{v:cls||x.array?v:coerce(x.ty,v),ty:x.ty});
  }
 }
 function* exec(n,s){
  if(++steps%400===0)yield 0;
  switch(n.n){
   case 'block':{const inner={vars:new Map(),up:s};for(const x of n.body){const r=yield* exec(x,inner);if(r)return r}return}
   case 'decl':yield* declare(n,s.vars,s);return;
   case 'expr':yield* ev(n.e,s);return;
   case 'if':if(yield* ev(n.c,s))return yield* exec(n.a,{vars:new Map(),up:s});if(n.b)return yield* exec(n.b,{vars:new Map(),up:s});return;
   case 'for':{
    const inner={vars:new Map(),up:s};if(n.start)yield* exec(n.start,inner);
    while(!n.c||(yield* ev(n.c,inner))){
     const r=yield* exec(n.body,inner);
     if(r&&r.k==='break')break;if(r&&r.k==='return')return r;
     if(n.step)yield* ev(n.step,inner);
     if(++steps%400===0)yield 0;
    }
    return;
   }
   case 'return':return {k:'return',v:n.e?yield* ev(n.e,s):0};
   case 'break':return {k:'break'};
   case 'continue':return {k:'continue'};
  }
 }
 function* invoke(f,args,node){
  if(++depth>60)fail(node,'too many nested function calls');
  const s={vars:new Map(),up:null};f.params.forEach((p,k)=>s.vars.set(p.name,{v:coerce(p.ty,args[k]??0),ty:p.ty}));
  const r=yield* exec(f.body,s);depth--;return r&&r.k==='return'?r.v:0;
 }
 return (function*(){
  for(const g of program.globals)yield* declare(g,globals,{vars:globals,up:null});
  yield* invoke(program.funcs.setup,[]);
  for(;;){yield* invoke(program.funcs.loop,[]);yield 1}
 })();
}
window.wlArduino={parse,run};
})();
