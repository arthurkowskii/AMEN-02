(function(){
'use strict'
const D=AmenDefs,{clamp,pad2}=D
const $=id=>document.getElementById(id)
const cq=mm=>(mm/3).toFixed(3)+'cqw'
const pad3=n=>String(n).padStart(3,'0')
const signPct=v=>(v>0?'+':v<0?'−':'')+Math.round(Math.abs(v)*100)+'%'

const builtin=AmenPresets
let userPresets=[]
try{
 const raw=JSON.parse(localStorage.getItem('amen02-user-presets')||'[]')
 if(Array.isArray(raw))userPresets=raw.filter(p=>p&&typeof p==='object'&&typeof p.name==='string')
}catch{}
let presets=[...builtin,...userPresets]
const GIVRE=23
let currentPreset=GIVRE,browsePreset=GIVRE
let state=D.buildState(presets[currentPreset])
let modeIndex=0,focusField=1,playMacro=0,playSlot=0,matrixSlot=0
let activeMacro=null,saveFlash=false
let hold=false,sustain=false
let octave=0
let currentFields=[]
let meter={voices:0,peakL:0,peakR:0,cutoff:1000,lfo1:0,lfo2:0,amp:0}
let sample={name:'',data:null,duration:0}
const tables=AmenTables.build()
const audio={ctx:null,node:null,promise:null}
let workletUrl=null,midiAccess=null,midiChannel=''

const downNotes=new Map(),heldNotes=new Map(),sounding=new Set()
const elements={pots:{},macros:{},macroLeds:{},encoders:[],fields:[],modeBtns:[],modeLeds:[],macroRows:[],mxCells:[],playSlots:[]}
let canvas=null,ctx2d=null
const SW=720,SH=376

function setStatus(text){$('status').textContent=text}
function markInteraction(){if(browsePreset!==currentPreset){browsePreset=currentPreset;renderHeader();renderKnobAngles()}}
function presetNumber(i){return pad3(i+1)}

function getWorkletUrl(){
 if(!workletUrl){
  const src='const DEF='+JSON.stringify(D.dsp)+';\n('+AMEN_DSP.toString()+')();'
  workletUrl='data:text/javascript;charset=utf-8,'+encodeURIComponent(src)
 }
 return workletUrl
}
function sendState(){if(audio.node)audio.node.port.postMessage({type:'state',state})}
function syncSounding(){
 if(!audio.node){ensureAudio().catch(()=>{});return}
 const port=audio.node.port
 for(const [note,vel] of heldNotes){
  if(!sounding.has(note)){port.postMessage({type:'noteOn',note,vel});sounding.add(note)}
 }
 for(const note of [...sounding]){
  if(!heldNotes.has(note)){port.postMessage({type:'noteOff',note});sounding.delete(note)}
 }
}
function ensureAudio(){
 if(audio.ctx){
  if(audio.ctx.state!=='running')audio.ctx.resume().catch(()=>{})
  return audio.promise
 }
 try{
  audio.ctx=new AudioContext({latencyHint:'interactive'})
 }catch(err){
  setStatus('Audio indisponible · '+err.message)
  return Promise.reject(err)
 }
 audio.promise=audio.ctx.audioWorklet.addModule(getWorkletUrl()).then(()=>{
  const node=new AudioWorkletNode(audio.ctx,'amen',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2]})
  node.port.onmessage=e=>onMeter(e.data)
  node.onprocessorerror=()=>{setStatus('Erreur du moteur audio · recharge la page');console.error('AMEN audio processor error')}
  node.connect(audio.ctx.destination)
  audio.node=node
  node.port.postMessage({type:'tables',tables})
  if(sample.data)node.port.postMessage({type:'sample',data:sample.data.slice()})
  sendState()
  syncSounding()
 }).catch(err=>{
  setStatus('Audio indisponible · '+(err&&err.message||err))
  throw err
 })
 if(audio.ctx.state!=='running')audio.ctx.resume().catch(()=>{})
 return audio.promise
}
function startAudio(){ensureAudio().catch(()=>{})}

function onMeter(data){
 meter=data
 $('vuL').style.width=Math.round(clamp(data.peakL,0,1)*100)+'%'
 $('vuR').style.width=Math.round(clamp(data.peakR,0,1)*100)+'%'
 $('voices').textContent=data.voices+' voix'
 const txt=data.voices>0?data.voices+' VOIX':'8 VOIX'
 const meta=$('scrMeta');if(meta&&meta.textContent!==txt)meta.textContent=txt
 const kind=D.MODES[modeIndex].kind
 if(kind==='mod'||kind==='filter')renderVisual()
}

function noteOn(id,note,vel=.8){
 note=clamp(Math.round(note),0,127);vel=clamp(vel,.02,1)
 if(hold&&heldNotes.has(note)&&![...downNotes.values()].includes(note)){
  downNotes.delete(id);heldNotes.delete(note);syncSounding();updateKeys();return
 }
 downNotes.set(id,note)
 if(!heldNotes.has(note))heldNotes.set(note,vel)
 syncSounding();updateKeys()
}
function noteOff(id){
 if(!downNotes.has(id))return
 const note=downNotes.get(id)
 downNotes.delete(id)
 if(hold||sustain)return
 if([...downNotes.values()].includes(note))return
 heldNotes.delete(note);syncSounding();updateKeys()
}
function setSustain(on){
 sustain=!!on
 if(sustain)return
 for(const note of [...heldNotes.keys()]){
  if(![...downNotes.values()].includes(note))heldNotes.delete(note)
 }
 syncSounding();updateKeys()
}
function setHold(on){
 hold=!!on
 if(!hold){
  for(const note of [...heldNotes.keys()]){
   if(![...downNotes.values()].includes(note))heldNotes.delete(note)
  }
 }
 syncSounding();updateKeys();renderLeds()
 setStatus(hold?'HOLD actif · les notes restent tenues':'HOLD coupé')
}
function releaseAll(hard){
 downNotes.clear();heldNotes.clear();sounding.clear();hold=false;sustain=false
 if(audio.node)audio.node.port.postMessage({type:hard?'panic':'allOff'})
 updateKeys();renderLeds()
}
function panic(){
 releaseAll(true)
 setStatus('Silence · délais et réverbération vidés')
}
function toggleHold(){setHold(!hold)}

function macroMod(destKey){
 const def=D.destByKey[destKey]
 if(!def)return 0
 let total=0
 for(let m=0;m<4;m++){
  const v=clamp(state.macros[m],0,1),slots=state.macroSlots[m]
  for(const s of slots){
   if(!s||s.dest!==destKey)continue
   let x=v
   if(s.curve===1)x*=x;else if(s.curve===2)x=Math.sqrt(x)
   total+=(x*s.amount+s.offset)*def.range
  }
 }
 return total
}

function paramField(key,opts={}){
 const def=D.PARAM_DEFS[key]
 return {
  label:opts.label||def.label||key,
  kind:def.kind,min:def.min,max:def.max,choices:def.choices,
  fmt:v=>def.kind==='choice'?def.choices[clamp(Math.round(v),0,def.choices.length-1)]:def.fmt(v),
  get:()=>state.params[key],
  set:v=>{
   if(def.kind==='choice')state.params[key]=clamp(Math.round(v),0,def.choices.length-1)
   else{
    let x=clamp(v,def.min,def.max)
    if(key==='sample.start')x=clamp(x,0,Math.max(0,state.params['sample.end']-.01))
    if(key==='sample.end')x=clamp(x,Math.min(1,state.params['sample.start']+.01),1)
    state.params[key]=x
   }
  },
  push:()=>{
   if(def.kind==='choice')state.params[key]=(state.params[key]+1)%def.choices.length
   else state.params[key]=def.def
  },
  reset:()=>{state.params[key]=def.def},
  modDest:def.modDest||null,
  dim:opts.dim||null
 }
}
function matrixFields(){
 const cur=()=>state.matrix[matrixSlot]
 const ensure=()=>{
  let c=cur()
  if(!c){c={src:'lfo1',dest:'filter.cutoff',amount:0,offset:0,curve:0,slew:0,on:true};state.matrix[matrixSlot]=c}
  return c
 }
 const voiceDests=D.DEST_DEFS.filter(d=>d.voice)
 return [
  {label:'SLOT',kind:'choice',choices:Array(16).fill(''),fmt:v=>pad2(v+1)+' / 16',get:()=>matrixSlot,set:v=>{matrixSlot=clamp(Math.round(v),0,15)},push:()=>{matrixSlot=(matrixSlot+1)%16}},
  {label:'SOURCE',kind:'choice',choices:D.SOURCES.map(s=>s.short),fmt:v=>cur()?D.sourceByKey[cur().src].short:'—',get:()=>cur()?D.sourceByKey[cur().src].index:0,set:v=>{const c=ensure();c.src=D.SOURCES[clamp(Math.round(v),0,D.SOURCES.length-1)].key},push:()=>{const c=ensure();c.src=D.SOURCES[(D.sourceByKey[c.src].index+1)%D.SOURCES.length].key}},
  {label:'DEST',kind:'choice',choices:voiceDests.map(d=>d.short),fmt:v=>cur()?D.destByKey[cur().dest].short:'—',get:()=>cur()?Math.max(0,voiceDests.findIndex(d=>d.key===cur().dest)):0,set:v=>{const c=ensure();c.dest=voiceDests[clamp(Math.round(v),0,voiceDests.length-1)].key},push:()=>{const c=ensure();const i=Math.max(0,voiceDests.findIndex(d=>d.key===c.dest));c.dest=voiceDests[(i+1)%voiceDests.length].key}},
  {label:'AMOUNT',kind:'float',min:-1,max:1,fmt:v=>cur()?signPct(v):'—',get:()=>cur()?cur().amount:0,set:v=>{if(cur())cur().amount=clamp(v,-1,1)},push:()=>{if(cur())cur().amount=0},reset:()=>{if(cur())cur().amount=0},dim:()=>!cur()},
  {label:'OFFSET',kind:'float',min:-1,max:1,fmt:v=>cur()?signPct(v):'—',get:()=>cur()?cur().offset:0,set:v=>{if(cur())cur().offset=clamp(v,-1,1)},push:()=>{if(cur())cur().offset=0},reset:()=>{if(cur())cur().offset=0},dim:()=>!cur()},
  {label:'CURVE',kind:'choice',choices:D.CURVES,fmt:v=>cur()?D.CURVES[clamp(Math.round(v),0,2)]:'—',get:()=>cur()?cur().curve:0,set:v=>{if(cur())cur().curve=clamp(Math.round(v),0,2)},push:()=>{if(cur())cur().curve=(cur().curve+1)%3},dim:()=>!cur()},
  {label:'SLEW',kind:'float',min:0,max:500,fmt:v=>cur()?Math.round(v)+' ms':'—',get:()=>cur()?cur().slew:0,set:v=>{if(cur())cur().slew=clamp(v,0,500)},push:()=>{if(cur())cur().slew=0},reset:()=>{if(cur())cur().slew=0},dim:()=>!cur()},
  {label:'STATE',kind:'choice',choices:['ON','BYPASS','CLEAR'],fmt:v=>cur()?(cur().on?'ON':'BYPASS'):'—',get:()=>cur()?(cur().on?0:1):0,set:v=>{const c=cur();if(!c)return;const x=clamp(Math.round(v),0,2);if(x===2)state.matrix[matrixSlot]=null;else c.on=x===0},push:()=>{const c=cur();if(c)c.on=!c.on},dim:()=>!cur()}
 ]
}
function playFields(){
 const allDests=D.DEST_DEFS
 const cur=()=>state.macroSlots[playMacro][playSlot]
 const ensure=()=>{
  let s=cur()
  if(!s){s={dest:'filter.cutoff',amount:0,offset:0,curve:0,slew:0};state.macroSlots[playMacro][playSlot]=s}
  return s
 }
 return [
  {label:'MACRO',kind:'choice',choices:['M1','M2','M3','M4'],fmt:v=>'M'+(clamp(Math.round(v),0,3)+1),get:()=>playMacro,set:v=>{playMacro=clamp(Math.round(v),0,3)},push:()=>{playMacro=(playMacro+1)%4}},
  {label:'SLOT',kind:'choice',choices:['1','2','3','4'],fmt:v=>pad2(clamp(Math.round(v),0,3)+1)+' / 04',get:()=>playSlot,set:v=>{playSlot=clamp(Math.round(v),0,3)},push:()=>{playSlot=(playSlot+1)%4}},
  {label:'DEST',kind:'choice',choices:['—',...allDests.map(d=>d.short)],fmt:v=>{const s=cur();return s?D.destByKey[s.dest].short:'—'},get:()=>{const s=cur();return s?1+D.destByKey[s.dest].index:0},set:v=>{const x=clamp(Math.round(v),0,allDests.length);if(x===0)state.macroSlots[playMacro][playSlot]=null;else ensure().dest=allDests[x-1].key},push:()=>{const s=cur();if(!s){ensure();return}const i=D.destByKey[s.dest].index;s.dest=allDests[(i+1)%allDests.length].key}},
  {label:'AMOUNT',kind:'float',min:-1,max:1,fmt:v=>cur()?signPct(v):'—',get:()=>cur()?cur().amount:0,set:v=>{if(cur())cur().amount=clamp(v,-1,1)},push:()=>{if(cur())cur().amount=0},reset:()=>{if(cur())cur().amount=0},dim:()=>!cur()},
  {label:'OFFSET',kind:'float',min:-1,max:1,fmt:v=>cur()?signPct(v):'—',get:()=>cur()?cur().offset:0,set:v=>{if(cur())cur().offset=clamp(v,-1,1)},push:()=>{if(cur())cur().offset=0},reset:()=>{if(cur())cur().offset=0},dim:()=>!cur()},
  {label:'CURVE',kind:'choice',choices:D.CURVES,fmt:v=>cur()?D.CURVES[clamp(Math.round(v),0,2)]:'—',get:()=>cur()?cur().curve:0,set:v=>{if(cur())cur().curve=clamp(Math.round(v),0,2)},push:()=>{if(cur())cur().curve=(cur().curve+1)%3},dim:()=>!cur()},
  {label:'SLEW',kind:'float',min:0,max:500,fmt:v=>cur()?Math.round(v)+' ms':'—',get:()=>cur()?cur().slew:0,set:v=>{if(cur())cur().slew=clamp(v,0,500)},push:()=>{if(cur())cur().slew=0},reset:()=>{if(cur())cur().slew=0},dim:()=>!cur()},
  {label:'NAME',kind:'choice',choices:D.MACRO_NAMES,fmt:v=>state.macroNames[playMacro].toUpperCase(),get:()=>{const i=D.MACRO_NAMES.indexOf(state.macroNames[playMacro]);return i<0?0:i},set:v=>{state.macroNames[playMacro]=D.MACRO_NAMES[clamp(Math.round(v),0,D.MACRO_NAMES.length-1)]},push:()=>{const i=D.MACRO_NAMES.indexOf(state.macroNames[playMacro]);state.macroNames[playMacro]=D.MACRO_NAMES[(i+1)%D.MACRO_NAMES.length]}}
 ]
}
function getFields(){
 const id=D.MODES[modeIndex].id
 if(id==='osc1'||id==='osc2')return ['table','pos','oct','fine','warp','fm','pan','level'].map(k=>paramField(id+'.'+k))
 if(id==='sub')return ['level','knock','decay','drive','oct','wave','track','route'].map(k=>paramField('sub.'+k))
 if(id==='sample'){
  const noise=()=>state.params['sample.source']<.5
  return [
   paramField('sample.source'),paramField('sample.level'),paramField('sample.pitch',{dim:noise}),paramField('sample.start',{dim:noise}),paramField('sample.end',{dim:noise}),paramField('sample.loop',{dim:noise}),paramField('sample.tone'),paramField('sample.reverse',{dim:noise})
  ]
 }
 if(id==='filter')return ['cutoff','res','env','drive','track','type','slope','vel'].map(k=>paramField('filter.'+k))
 if(id==='env')return ['ampA','ampD','ampS','ampR','filtA','filtD','filtS','filtR'].map(k=>paramField('env.'+k))
 if(id==='mod')return ['lfo1.rate','lfo1.wave','lfo1.phase','lfo1.depth','lfo2.rate','lfo2.wave','lfo2.phase','lfo2.depth'].map(k=>paramField(k))
 if(id==='fx')return ['delayTime','feedback','damp','mix','pingpong','revSize','revDamp','revMix'].map(k=>paramField('fx.'+k))
 if(id==='matrix')return matrixFields()
 return playFields()
}

function buildPanel(){
 const panel=$('panel')
 for(const [x,y] of [[5.1,5.1],[294.9,5.1],[5.1,144.9],[294.9,144.9]]){
  const s=document.createElement('div');s.className='screw';s.style.left=cq(x);s.style.top=cq(y);panel.append(s)
 }
 const brand=document.createElement('div');brand.className='brand-mark';brand.textContent='AMEN 02';brand.style.left=cq(43);brand.style.top=cq(15.2);panel.append(brand)
 const mt=document.createElement('div');mt.className='macros-title';mt.textContent='MACROS';mt.style.left=cq(258.5);mt.style.top=cq(15.6);panel.append(mt)

 function addKnob(cls,x,y,d,label,html){
  const k=document.createElement('div')
  k.className='knob '+cls
  Object.assign(k.style,{left:cq(x),top:cq(y),width:cq(d),height:cq(d)})
  k.tabIndex=0;k.setAttribute('role','slider')
  k.innerHTML='<div class="knob-cap"></div><div class="knob-pointer"><i></i></div><span class="knob-label">'+label+'</span>'
  panel.append(k)
  return k
 }
 const potDefs=[
  ['cutoff','filter.cutoff',28.5,31.5,20,'CUTOFF','orange'],
  ['res','filter.res',57.5,31.5,18,'RES',''],
  ['volume','master.volume',28.5,66.5,20,'VOLUME','']
 ]
 for(const [id,key,x,y,d,label,cls] of potDefs){
  const el=addKnob('pot '+cls,x,y,d,label)
  elements.pots[id]=el
  bindValueKnob(el,{
   get:()=>state.params[key],set:v=>{markInteraction();state.params[key]=clamp(v,0,1);changed();setStatus(label+' · '+D.PARAM_DEFS[key].fmt(state.params[key]))},
   def:D.PARAM_DEFS[key].def
  })
 }
 const presetEl=addKnob('pot preset',57.5,66.5,18,'PRESET')
 elements.preset=presetEl
 bindPresetKnob(presetEl)

 for(let i=0;i<8;i++){
  const el=addKnob('enc-knob',45+30*i,101,20,'E'+(i+1))
  el.dataset.enc=i
  elements.encoders.push(el)
  bindFieldControl(el,()=>i)
 }

 const macroPos=[[242.5,31.5],[274.5,31.5],[242.5,66.5],[274.5,66.5]]
 for(let m=0;m<4;m++){
  const [x,y]=macroPos[m]
  const el=addKnob('macro-knob macro',x,y,22,'M'+(m+1))
  elements.macros[m]=el
  bindMacroKnob(el,m)
  const led=document.createElement('i')
  led.className='led amber'
  Object.assign(led.style,{left:cq(x+10.2),top:cq(y-10.2)})
  panel.append(led);elements.macroLeds[m]=led
 }

 const bezel=document.createElement('div')
 bezel.className='screen-bezel'
 Object.assign(bezel.style,{left:cq(89.5),top:cq(7.5),width:cq(121),height:cq(76)})
 bezel.innerHTML=`<div class="screen">
  <div class="scr-head"><span id="scrTitle"></span><span id="scrMeta"></span><span id="scrPreset"></span></div>
  <div class="scr-body">
   <div class="scr-visual">
    <canvas id="scope" width="720" height="376"></canvas>
    <div id="matrixView" hidden><div class="mx-grid" id="mxGrid"></div><div class="mx-detail" id="mxDetail"></div></div>
    <div id="playView" hidden><div class="play-head" id="playHead"></div><div class="play-slots" id="playSlots"></div><div class="play-note" id="playNote"></div></div>
   </div>
   <div class="scr-macros" id="scrMacros"></div>
  </div>
  <div class="scr-fields" id="scrFields"></div>
 </div>`
 panel.append(bezel)
 canvas=$('scope');ctx2d=canvas.getContext('2d')

 const fieldsWrap=document.getElementById('scrFields')
 for(let i=0;i<8;i++){
  const f=document.createElement('div')
  f.className='field';f.tabIndex=0;f.setAttribute('role','slider')
  f.innerHTML='<span class="field-label"></span><span class="field-value"></span><span class="field-e">E'+(i+1)+'</span><span class="field-mod"></span>'
  fieldsWrap.append(f);elements.fields.push(f)
  bindFieldControl(f,()=>i)
 }

 const macrosWrap=document.getElementById('scrMacros')
 for(let m=0;m<4;m++){
  const row=document.createElement('div')
  row.className='macro-row';row.tabIndex=0;row.setAttribute('role','button')
  row.innerHTML='<div class="macro-top"><span class="macro-name"><span class="macro-id">M'+(m+1)+'</span><span class="mname"></span></span><span class="macro-val"></span></div><div class="macro-bar"><div class="macro-fill"></div></div>'
  row.onclick=()=>{startAudio();markInteraction();modeIndex=9;playMacro=m;focusField=0;refreshAll();setStatus('PLAY · édition de M'+(m+1)+' '+state.macroNames[m])}
  row.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();row.click()}}
  macrosWrap.append(row);elements.macroRows.push(row)
 }

 const mxGrid=document.getElementById('mxGrid')
 for(let i=0;i<16;i++){
  const b=document.createElement('button')
  b.className='mx-cell';b.type='button'
  b.innerHTML='<span class="mx-num">'+pad2(i+1)+'</span><span class="mx-route">—</span>'
  b.onclick=()=>{startAudio();markInteraction();matrixSlot=i;focusField=0;refreshAll()}
  mxGrid.append(b);elements.mxCells.push(b)
 }
 const playSlots=document.getElementById('playSlots')
 for(let j=0;j<4;j++){
  const b=document.createElement('button')
  b.className='play-slot';b.type='button'
  b.innerHTML='<span class="ps-num">'+pad2(j+1)+'</span><span class="ps-dest">—</span><span class="ps-amt"></span>'
  b.onclick=()=>{startAudio();markInteraction();playSlot=j;focusField=1;refreshAll()}
  playSlots.append(b);elements.playSlots.push(b)
 }

 const bx=[18.75,42.25,69.75,93.25,116.75,140.25,163.75,187.25,210.75,234.25,257.75,281.25]
 const labels=['HOLD','SAVE',...D.MODES.map(m=>m.button)]
 for(let i=0;i<12;i++){
  const b=document.createElement('button')
  b.className='key-btn';b.type='button';b.textContent=labels[i]
  Object.assign(b.style,{left:cq(bx[i]),top:cq(137)})
  panel.append(b)
  const led=document.createElement('i')
  led.className='led';Object.assign(led.style,{left:cq(bx[i]),top:cq(126.3)})
  panel.append(led)
  if(i===0){b.id='btnHold';b.onclick=()=>{startAudio();toggleHold()};elements.holdBtn=b;elements.holdLed=led}
  else if(i===1){b.id='btnSave';b.onclick=()=>{startAudio();savePreset()};elements.saveBtn=b;elements.saveLed=led}
  else{
   const mi=i-2
   b.dataset.mode=mi
   b.onclick=()=>{startAudio();setMode(mi)}
   elements.modeBtns[mi]=b;elements.modeLeds[mi]=led
  }
 }
 const pa=document.createElement('div');pa.className='mini-title';pa.textContent='PLAY / ASSIGN';pa.style.left=cq(281.25);pa.style.top=cq(119.2);panel.append(pa)
}

function bindValueKnob(el,opt){
 let drag=null
 el.addEventListener('pointerdown',e=>{
  if(e.button!==0)return
  startAudio();markInteraction();el.focus({preventScroll:true})
  el.setPointerCapture(e.pointerId)
  drag={y:e.clientY,val:opt.get(),moved:false}
  el.classList.add('active');e.preventDefault()
 })
 el.addEventListener('pointermove',e=>{
  if(!drag)return
  const dy=drag.y-e.clientY
  if(!drag.moved&&Math.abs(dy)<=2)return
  drag.moved=true
  const span=(opt.max??1)-(opt.min??0)
  const v=drag.val+dy*span/170*(e.shiftKey?.2:1)
  opt.set(clamp(v,opt.min??0,opt.max??1))
 })
 const end=()=>{if(!drag)return;drag=null;el.classList.remove('active')}
 el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end)
 el.addEventListener('wheel',e=>{
  e.preventDefault();startAudio();markInteraction()
  const span=(opt.max??1)-(opt.min??0)
  const v=opt.get()-Math.sign(e.deltaY)*span*.025*(e.shiftKey?.2:1)
  opt.set(clamp(v,opt.min??0,opt.max??1))
 },{passive:false})
 el.addEventListener('dblclick',()=>{if(opt.def!==undefined){markInteraction();opt.set(opt.def)}})
 el.addEventListener('keydown',e=>{
  const span=(opt.max??1)-(opt.min??0)
  if(e.key==='ArrowUp'||e.key==='ArrowRight'){e.preventDefault();startAudio();markInteraction();opt.set(clamp(opt.get()+span*.02,opt.min??0,opt.max??1))}
  else if(e.key==='ArrowDown'||e.key==='ArrowLeft'){e.preventDefault();startAudio();markInteraction();opt.set(clamp(opt.get()-span*.02,opt.min??0,opt.max??1))}
 })
}
function bindMacroKnob(el,m){
 let drag=null
 el.addEventListener('pointerdown',e=>{
  if(e.button!==0)return
  startAudio();markInteraction();el.focus({preventScroll:true});el.setPointerCapture(e.pointerId)
  drag={y:e.clientY,val:state.macros[m],moved:false}
  el.classList.add('active');activeMacro=m;renderMacrosPanel();e.preventDefault()
 })
 el.addEventListener('pointermove',e=>{
  if(!drag)return
  const dy=drag.y-e.clientY
  if(!drag.moved&&Math.abs(dy)<=2)return
  drag.moved=true
  state.macros[m]=clamp(drag.val+dy/170*(e.shiftKey?.2:1),0,1)
  changed();setStatus('M'+(m+1)+' '+state.macroNames[m]+' · '+Math.round(state.macros[m]*100)+'%')
 })
 const end=()=>{
  if(!drag)return
  const moved=drag.moved;drag=null;el.classList.remove('active');activeMacro=null
  if(!moved){modeIndex=9;playMacro=m;focusField=0;refreshAll();setStatus('PLAY · édition de M'+(m+1)+' '+state.macroNames[m])}
  else{renderMacrosPanel();renderKnobAngles()}
 }
 el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end)
 el.addEventListener('wheel',e=>{
  e.preventDefault();startAudio();markInteraction()
  state.macros[m]=clamp(state.macros[m]-Math.sign(e.deltaY)*.025*(e.shiftKey?.2:1),0,1)
  changed();setStatus('M'+(m+1)+' '+state.macroNames[m]+' · '+Math.round(state.macros[m]*100)+'%')
 },{passive:false})
 el.addEventListener('keydown',e=>{
  if(e.key==='ArrowUp'||e.key==='ArrowRight'||e.key==='ArrowDown'||e.key==='ArrowLeft'){
   e.preventDefault();startAudio();markInteraction()
   const d=(e.key==='ArrowUp'||e.key==='ArrowRight')?1:-1
   state.macros[m]=clamp(state.macros[m]+d*.02,0,1);changed()
  }else if(e.key==='Enter'||e.key===' '){e.preventDefault();startAudio();markInteraction();modeIndex=9;playMacro=m;focusField=0;refreshAll()}
 })
}
function bindPresetKnob(el){
 let drag=null
 const wrap=i=>((i%presets.length)+presets.length)%presets.length
 function browse(i){
  const n=wrap(i);if(n===browsePreset)return
  browsePreset=n;renderHeader();renderKnobAngles()
  setStatus('Preset '+presetNumber(n)+' · '+presets[n].name+' — appuie sur PRESET pour charger')
 }
 el.addEventListener('pointerdown',e=>{
  if(e.button!==0)return
  startAudio();el.focus({preventScroll:true});el.setPointerCapture(e.pointerId)
  drag={y:e.clientY,val:browsePreset,moved:false}
  el.classList.add('active');e.preventDefault()
 })
 el.addEventListener('pointermove',e=>{
  if(!drag)return
  const dy=drag.y-e.clientY
  if(!drag.moved&&Math.abs(dy)<=2)return
  drag.moved=true
  browse(drag.val+Math.round(dy/18))
 })
 const end=()=>{
  if(!drag)return
  const moved=drag.moved;drag=null;el.classList.remove('active')
  if(!moved)loadPreset(browsePreset)
 }
 el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end)
 el.addEventListener('wheel',e=>{e.preventDefault();startAudio();browse(browsePreset+(e.deltaY<0?1:-1))},{passive:false})
 el.addEventListener('dblclick',()=>{startAudio();loadPreset(browsePreset)})
 el.addEventListener('keydown',e=>{
  if(e.key==='ArrowUp'||e.key==='ArrowRight'){e.preventDefault();startAudio();browse(browsePreset+1)}
  else if(e.key==='ArrowDown'||e.key==='ArrowLeft'){e.preventDefault();startAudio();browse(browsePreset-1)}
  else if(e.key==='Enter'||e.key===' '){e.preventDefault();startAudio();loadPreset(browsePreset)}
 })
}
function bindFieldControl(el,getIndex){
 let drag=null
 el.addEventListener('pointerdown',e=>{
  if(e.button!==0)return
  startAudio();markInteraction()
  const idx=getIndex();focusField=idx;el.focus({preventScroll:true})
  const f=currentFields[idx]
  el.setPointerCapture(e.pointerId)
  drag={y:e.clientY,val:f.get(),field:f,moved:false,lastStep:0}
  el.classList.add('active');renderFields();e.preventDefault()
 })
 el.addEventListener('pointermove',e=>{
  if(!drag)return
  const dy=drag.y-e.clientY
  if(!drag.moved&&Math.abs(dy)<=2)return
  drag.moved=true
  const f=drag.field
  if(f.kind==='choice'){
   const n=f.choices.length,stepPx=n>20?9:n>8?14:22
   const steps=Math.trunc(dy/stepPx)
   if(steps!==drag.lastStep){
    drag.lastStep=steps
    const next=clamp(drag.val+steps,0,n-1)
    if(next!==f.get()){f.set(next);changed();setStatus(f.label+' · '+f.fmt(f.get()))}
   }
  }else{
   const span=(f.max??1)-(f.min??0)
   f.set(clamp(drag.val+dy*span/170*(e.shiftKey?.2:1),f.min??0,f.max??1))
   changed();setStatus(f.label+' · '+f.fmt(f.get()))
  }
 })
 const end=()=>{
  if(!drag)return
  const d=drag;drag=null;el.classList.remove('active')
  if(!d.moved&&d.field.push){d.field.push();changed();setStatus(d.field.label+' · '+d.field.fmt(d.field.get()))}
 }
 el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end)
 el.addEventListener('wheel',e=>{
  e.preventDefault();startAudio();markInteraction()
  const idx=getIndex();focusField=idx;const f=currentFields[idx]
  if(f.kind==='choice'){
   const n=f.choices.length,cur=f.get(),next=((cur+(e.deltaY<0?1:-1))%n+n)%n
   f.set(next)
  }else{
   const span=(f.max??1)-(f.min??0)
   f.set(clamp(f.get()-Math.sign(e.deltaY)*span*.025*(e.shiftKey?.2:1),f.min??0,f.max??1))
  }
  changed();setStatus(f.label+' · '+f.fmt(f.get()))
 },{passive:false})
 el.addEventListener('keydown',e=>{
  const idx=getIndex(),f=currentFields[idx]
  if(e.key==='ArrowUp'||e.key==='ArrowRight'||e.key==='ArrowDown'||e.key==='ArrowLeft'){
   e.preventDefault();startAudio();markInteraction();focusField=idx
   const dir=(e.key==='ArrowUp'||e.key==='ArrowRight')?1:-1
   if(f.kind==='choice'){const n=f.choices.length;f.set(((f.get()+dir)%n+n)%n)}
   else{const span=(f.max??1)-(f.min??0);f.set(clamp(f.get()+dir*span*.025,f.min??0,f.max??1))}
   changed();setStatus(f.label+' · '+f.fmt(f.get()))
  }else if(e.key==='Enter'||e.key===' '){
   e.preventDefault();startAudio();markInteraction();focusField=idx
   if(f.push)f.push()
   changed();setStatus(f.label+' · '+f.fmt(f.get()))
  }
 })
}
function setMode(i){
 modeIndex=clamp(i,0,9);focusField=0;markInteraction();refreshAll()
 const m=D.MODES[modeIndex]
 const hints={
  osc1:'OSC 1 · E1 table, E2 position, E5 warp, E6 FM',osc2:'OSC 2 · E1 table, E2 position, E5 warp, E6 FM',
  sub:'SUB · E2 knock, E3 decay, E8 route filtre/direct',sample:'SAMPLE · E1 noise ou sample · glisse un WAV sur la façade',
  filter:'FILTER · CUTOFF et RES sont aussi sur les potentiomètres à gauche',env:'ENV · E1–E4 enveloppe AMP, E5–E8 enveloppe FILTER',
  mod:'MOD · E1–E4 LFO 1, E5–E8 LFO 2',matrix:'MATRIX · E1 slot, E2 source, E3 destination, E4 intensité, E8 état',
  fx:'FX · E1 temps, E2 feedback, E4 mix délai, E6–E8 réverbération',play:'PLAY · E1 macro, E2 slot, E3 destination, E4 intensité, E8 nom'
 }
 setStatus(hints[m.id]||m.title)
}
function changed(){sendState();refreshAll()}

function fieldFraction(f){
 if(f.dim&&f.dim())return 0
 const v=f.get()
 if(f.kind==='choice')return f.choices.length>1?clamp(v/(f.choices.length-1),0,1):0
 return clamp((v-(f.min??0))/((f.max??1)-(f.min??0)),0,1)
}
function setKnobAngle(el,frac){el.style.setProperty('--angle',(-140+280*clamp(frac,0,1)).toFixed(1)+'deg')}
function renderKnobAngles(){
 setKnobAngle(elements.pots.cutoff,state.params['filter.cutoff'])
 setKnobAngle(elements.pots.res,state.params['filter.res'])
 setKnobAngle(elements.pots.volume,state.params['master.volume'])
 setKnobAngle(elements.preset,presets.length>1?browsePreset/(presets.length-1):0)
 for(let i=0;i<8;i++)setKnobAngle(elements.encoders[i],currentFields[i]?fieldFraction(currentFields[i]):0)
 for(let m=0;m<4;m++)setKnobAngle(elements.macros[m],state.macros[m])
 elements.pots.cutoff.setAttribute('aria-label','CUTOFF')
 elements.pots.cutoff.setAttribute('aria-valuetext',D.PARAM_DEFS['filter.cutoff'].fmt(state.params['filter.cutoff']))
 elements.pots.res.setAttribute('aria-valuetext',D.PARAM_DEFS['filter.res'].fmt(state.params['filter.res']))
 elements.pots.volume.setAttribute('aria-valuetext',D.PARAM_DEFS['master.volume'].fmt(state.params['master.volume']))
}
function renderHeader(){
 const mode=D.MODES[modeIndex]
 $('scrTitle').textContent=mode.title
 $('scrMeta').textContent=meter.voices>0?meter.voices+' VOIX':'8 VOIX'
 const el=$('scrPreset')
 if(browsePreset!==currentPreset){
  el.textContent='→ '+presetNumber(browsePreset)+' / '+presets[browsePreset].name.toUpperCase()
  el.classList.add('browsing')
 }else{
  el.textContent=presetNumber(currentPreset)+' / '+presets[currentPreset].name.toUpperCase()
  el.classList.remove('browsing')
 }
}
function modulatedSet(){
 const set=new Set()
 for(let m=0;m<4;m++)for(const s of state.macroSlots[m])if(s&&(Math.abs(s.amount)>1e-4||Math.abs(s.offset)>1e-4))set.add(s.dest)
 for(const c of state.matrix)if(c&&c.on&&(Math.abs(c.amount)>1e-4||Math.abs(c.offset)>1e-4))set.add(c.dest)
 return set
}
function renderFields(){
 const mod=modulatedSet()
 for(let i=0;i<8;i++){
  const f=currentFields[i],cell=elements.fields[i],knob=elements.encoders[i]
  if(!f)continue
  const text=f.fmt(f.get())
  const dim=f.dim?!!f.dim():false
  cell.querySelector('.field-label').textContent=f.label
  const val=cell.querySelector('.field-value')
  val.textContent=text
  val.classList.toggle('small',text.length>7)
  cell.classList.toggle('hot',focusField===i)
  cell.classList.toggle('dim',dim)
  cell.classList.toggle('mod',!dim&&!!f.modDest&&mod.has(f.modDest))
  cell.setAttribute('aria-label','E'+(i+1)+' '+f.label+' · '+text)
  cell.setAttribute('aria-valuetext',text)
  knob.setAttribute('aria-label','E'+(i+1)+' '+f.label)
  knob.setAttribute('aria-valuetext',text)
  knob.title='E'+(i+1)+' · '+f.label+' · '+text
 }
}
function renderMacrosPanel(){
 for(let m=0;m<4;m++){
  const row=elements.macroRows[m]
  row.querySelector('.mname').textContent=state.macroNames[m]
  row.querySelector('.macro-val').textContent=Math.round(state.macros[m]*100)+'%'
  row.querySelector('.macro-fill').style.width=(clamp(state.macros[m],0,1)*100).toFixed(1)+'%'
  const active=(D.MODES[modeIndex].id==='play'&&playMacro===m)||activeMacro===m
  row.classList.toggle('active',active)
  row.setAttribute('aria-label','Macro M'+(m+1)+' '+state.macroNames[m]+' '+Math.round(state.macros[m]*100)+'% · éditer dans PLAY')
 }
}
function renderLeds(){
 for(let i=0;i<10;i++){
  const on=modeIndex===i
  elements.modeBtns[i].classList.toggle('active',on)
  elements.modeLeds[i].classList.toggle('on',on)
 }
 elements.holdBtn.classList.toggle('hold-on',hold)
 elements.holdLed.classList.toggle('on',hold)
 elements.saveLed.classList.toggle('on',saveFlash)
 const $hold2=$('hold2');$hold2.classList.toggle('on',hold);$hold2.setAttribute('aria-pressed',String(hold))
 for(let m=0;m<4;m++){
  const assigned=state.macroSlots[m].some(s=>!!s)
  elements.macroLeds[m].classList.toggle('on',assigned)
  elements.macroLeds[m].style.opacity=assigned?(0.45+0.55*clamp(state.macros[m],0,1)).toFixed(2):''
 }
}
function renderPresetSelect(){
 const sel=$('presetSelect')
 const html=presets.map((p,i)=>'<option value="'+i+'">'+presetNumber(i)+' · '+escapeHtml(p.name)+'</option>').join('')
 if(sel.dataset.count!==String(presets.length)){sel.innerHTML=html;sel.dataset.count=String(presets.length)}
 sel.value=String(currentPreset)
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function refreshAll(){
 currentFields=getFields()
 renderHeader();renderFields();renderMacrosPanel();renderVisual();renderKnobAngles();renderLeds();renderPresetSelect();updateKeys()
}

function renderMatrixView(){
 const c=state.matrix[matrixSlot]
 for(let i=0;i<16;i++){
  const cable=state.matrix[i],cell=elements.mxCells[i]
  cell.classList.toggle('on',!!cable&&cable.on)
  cell.classList.toggle('bypass',!!cable&&!cable.on)
  cell.classList.toggle('selected',i===matrixSlot)
  const route=cell.querySelector('.mx-route')
  route.textContent=cable?D.sourceByKey[cable.src].short+'→'+D.destByKey[cable.dest].short:'—'
 }
 const detail=$('mxDetail')
 if(!c){
  detail.innerHTML='<span>SLOT LIBRE · tourne <b>SOURCE</b> ou <b>DEST</b> pour créer un câble</span>'
 }else{
  const d=D.destByKey[c.dest]
  const pct=clamp(Math.abs(c.amount),0,1)*50
  const left=c.amount<0?50-pct:50
  detail.innerHTML='<span>'+(c.on?'':'<b>BYPASS</b> · ')+escapeHtml(D.sourceByKey[c.src].short)+' → <b>'+escapeHtml(d.label)+'</b> · '+signPct(c.amount)+'</span><span class="mx-meter"><i style="left:'+left.toFixed(1)+'%;width:'+pct.toFixed(1)+'%"></i></span>'
 }
}
function renderPlayView(){
 const head=$('playHead')
 head.innerHTML='<span>M'+(playMacro+1)+' · <b>'+escapeHtml(state.macroNames[playMacro])+'</b></span><span class="play-val">'+Math.round(state.macros[playMacro]*100)+'%</span>'
 for(let j=0;j<4;j++){
  const s=state.macroSlots[playMacro][j],btn=elements.playSlots[j]
  btn.classList.toggle('selected',j===playSlot)
  btn.classList.toggle('empty',!s)
  btn.querySelector('.ps-dest').textContent=s?D.destByKey[s.dest].label:'—'
  btn.querySelector('.ps-amt').textContent=s?signPct(s.amount):'—'
 }
 $('playNote').textContent='Tourne M1–M4 pour jouer · E1–E8 pour éditer · appui sur M = éditer la macro'
}

function renderVisual(){
 const kind=D.MODES[modeIndex].kind
 const scope=$('scope'),mv=$('matrixView'),pv=$('playView')
 if(kind==='matrix'){
  scope.hidden=true;mv.hidden=false;pv.hidden=true;renderMatrixView();return
 }
 if(kind==='play'){
  scope.hidden=true;mv.hidden=true;pv.hidden=false;renderPlayView();return
 }
 scope.hidden=false;mv.hidden=true;pv.hidden=true
 ctx2d.clearRect(0,0,SW,SH)
 if(kind==='osc')drawOscScope()
 else if(kind==='sub')drawSubScope()
 else if(kind==='sample')drawSampleScope()
 else if(kind==='filter')drawFilterScope()
 else if(kind==='env')drawEnvScope()
 else if(kind==='mod')drawModScope()
 else if(kind==='fx')drawFxScope()
}

function gridLines(cols,rows,padX=0,padY=0){
 const x=ctx2d
 x.save();x.strokeStyle='#1f4c46';x.lineWidth=1
 for(let i=0;i<=cols;i++){
  const px=padX+(SW-2*padX)*i/cols
  x.beginPath();x.moveTo(px,padY);x.lineTo(px,SH-padY);x.stroke()
 }
 for(let j=0;j<=rows;j++){
  const py=padY+(SH-2*padY)*j/rows
  x.beginPath();x.moveTo(padX,py);x.lineTo(SW-padX,py);x.stroke()
 }
 x.restore()
}
function strokeGlow(path,color,width,blur){
 const x=ctx2d
 x.save();x.strokeStyle=color;x.lineWidth=width;x.lineJoin='round';x.lineCap='round';x.shadowColor=color;x.shadowBlur=blur;x.beginPath()
 path(x);x.stroke();x.restore()
}
function scopeText(text,x,y,align='left',size=16,color='#8fd9b2'){
 ctx2d.save();ctx2d.fillStyle=color;ctx2d.font='700 '+size+'px Consolas,monospace';ctx2d.textAlign=align;ctx2d.textBaseline='alphabetic';ctx2d.fillText(text,x,y);ctx2d.restore()
}
function drawOscScope(){
 const id=D.MODES[modeIndex].id
 const bank=state.params[id+'.table']|0
 const pos=clamp(state.params[id+'.pos']+macroMod(id+'.pos'),0,1)
 const warp=clamp(state.params[id+'.warp']+macroMod(id+'.warp'),0,1)
 const fm=clamp(state.params[id+'.fm']+macroMod(id+'.fm'),0,1)
 gridLines(12,4,12,14)
 const mid=SH/2,amp=SH*.34
 const trace=w=>x=>{
  for(let i=0;i<=SW;i++){
   const ph=(i/SW*2)%1
   const s=AmenTables.read(tables,bank,pos,ph,w)
   const px=i,py=mid-s*amp
   if(i===0)x.moveTo(px,py);else x.lineTo(px,py)
  }
 }
 if(warp>.001)strokeGlow(trace(0),'#356f61',1.8,0)
 strokeGlow(trace(warp),'#b8ffd0',2.8,10)
 const posBase=state.params[id+'.pos'],warpBase=state.params[id+'.warp'],fmBase=state.params[id+'.fm']
 const pctPair=(base,eff)=>{const b=Math.round(base*100),e=Math.round(eff*100);return b===e?b+'%':b+'→'+e+'%'}
 scopeText('TABLE · '+D.TABLES[bank],20,34,'left',18,'#b8ffd0')
 scopeText('POS '+pctPair(posBase,pos)+'  ·  WARP '+pctPair(warpBase,warp)+'  ·  FM '+pctPair(fmBase,fm),SW-20,SH-18,'right',16,'#7fe0aa')
}
function drawSubScope(){
 const decay=D.subDecaySec(clamp(state.params['sub.decay']+macroMod('sub.decay'),0,1))
 const knock=clamp(state.params['sub.knock']+macroMod('sub.knock'),0,1)
 const drive=clamp(state.params['sub.drive']+macroMod('sub.drive'),0,1)
 const total=Math.max(decay*2.6,.04)
 gridLines(10,4,12,14)
 const x0=42,x1=SW-24,y0=30,y1=SH-46
 const path=x=>{
  for(let i=0;i<=260;i++){
   const t=i/260*total
   const v=Math.exp(-5*t/decay)
   const px=x0+(x1-x0)*i/260,py=y1-(y1-y0)*v
   if(i===0)x.moveTo(px,py);else x.lineTo(px,py)
  }
 }
 strokeGlow(path,'#ffd08a',3,10)
 const x=ctx2d
 x.save();x.strokeStyle='#2f6b5f';x.lineWidth=1;x.setLineDash([4,6]);x.beginPath();x.moveTo(x0,y1);x.lineTo(x1,y1);x.stroke();x.restore()
 const wave=['SINE','TRI','SQR'][state.params['sub.wave']|0]
 scopeText('KNOCK +'+Math.round(knock*36)+' st  ·  '+D.fmtTime(decay),20,32,'left',18,'#b8ffd0')
 scopeText('SUB '+wave+'  ·  DRIVE '+Math.round(drive*100)+'%',SW-20,32,'right',16,'#7fe0aa')
 scopeText('0',x0,SH-10,'center',13,'#5fa88c');scopeText(D.fmtTime(total),x1,SH-10,'right',13,'#5fa88c')
}
function drawSampleScope(){
 const src=state.params['sample.source']|0
 const tone=clamp(state.params['sample.tone']+macroMod('sample.tone'),0,1)
 const level=clamp(state.params['sample.level']+macroMod('sample.level'),0,1)
 gridLines(10,4,12,14)
 if(src===0){
  let seed=1234567
  const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296*2-1}
  const mid=SH/2,amp=SH*.3
  const path=x=>{
   for(let i=0;i<=SW;i++){
    const v=rnd()*level
    const py=mid-v*amp
    if(i===0)x.moveTo(i,py);else x.lineTo(i,py)
   }
  }
  strokeGlow(path,'#b8ffd0',1.4,4)
  scopeText('NOISE  ·  TONE '+D.fmtHz(D.sampleToneHz(tone)),20,32,'left',18,'#b8ffd0')
  scopeText('LEVEL '+Math.round(level*100)+'%  ·  glisse un WAV pour utiliser SAMPLE',SW-20,SH-18,'right',15,'#7fe0aa')
  return
 }
 const data=sample.data
 if(!data||!data.length){
  const x=ctx2d
  x.save();x.strokeStyle='#3d7c6d';x.setLineDash([7,7]);x.lineWidth=1.5;x.strokeRect(18,18,SW-36,SH-36);x.restore()
  scopeText('CHARGE UN SAMPLE · WAV / AIFF / MP3',SW/2,SH/2-8,'center',21,'#b8ffd0')
  scopeText('bouton Sample… en haut ou glisse un fichier sur la façade',SW/2,SH/2+24,'center',15,'#7fe0aa')
  return
 }
 const start=clamp(state.params['sample.start'],0,1),end=clamp(state.params['sample.end'],Math.min(1,start+.01),1)
 const mid=SH/2,amp=SH*.32,len=data.length,cols=SW-40
 const x0=20
 ctx2d.save();ctx2d.fillStyle='#ffd08a12';ctx2d.fillRect(x0+cols*start,12,cols*(end-start),SH-24);ctx2d.restore()
 const x=ctx2d
 x.save();x.strokeStyle='#b8ffd0';x.lineWidth=1.5;x.shadowColor='#7dffb0';x.shadowBlur=6;x.beginPath()
 for(let c=0;c<=cols;c++){
  const frac=start+(end-start)*c/cols
  const i0=Math.floor(frac*(len-1)),i1=Math.min(len-1,Math.floor((start+(end-start)*(c+1)/cols)*(len-1)))
  let mn=1,mx=-1
  for(let k=i0;k<=i1;k+=Math.max(1,Math.floor((i1-i0)/40))){const v=data[k];if(v<mn)mn=v;if(v>mx)mx=v}
  if(mn>mx){mn=mx=0}
  x.moveTo(x0+c,mid-mx*amp*1.5);x.lineTo(x0+c,mid-mn*amp*1.5)
 }
 x.stroke();x.restore()
 x.save();x.strokeStyle='#ffd08a';x.lineWidth=2;x.setLineDash([5,5])
 for(const p of [start,end]){const px=x0+cols*p;x.beginPath();x.moveTo(px,14);x.lineTo(px,SH-14);x.stroke()}
 x.restore()
 const loop=state.params['sample.loop']>=.5,rev=state.params['sample.reverse']>=.5
 scopeText(sample.name+'  ·  '+D.fmtTime(sample.duration),20,32,'left',17,'#b8ffd0')
 scopeText('START '+Math.round(start*100)+'%  ·  END '+Math.round(end*100)+'%  ·  '+(loop?'LOOP':'ONE-SHOT')+(rev?'  ·  REV':''),SW-20,SH-18,'right',15,'#7fe0aa')
}
function drawFilterScope(){
 const cut=clamp(state.params['filter.cutoff'],0,1)
 const fc=clamp(D.cutoffHz(cut)*Math.pow(2,macroMod('filter.cutoff')),20,20000)
 const res=clamp(state.params['filter.res']+macroMod('filter.res'),0,1)
 const type=state.params['filter.type']|0,slope=state.params['filter.slope']|0
 const k=1/(.5+res*9.5),k2=1.41421356
 const stage=(f,kk)=>{
  const om=f/fc,re=1-om*om,im=kk*om,den=Math.sqrt(re*re+im*im)||1e-9
  if(type===0)return 1/den
  if(type===1)return kk*om/den
  return om*om/den
 }
 const minDb=-48,maxDb=24
 const yFor=db=>SH-34-(clamp(db,minDb,maxDb)-minDb)/(maxDb-minDb)*(SH-54)
 const x=ctx2d
 x.save();x.strokeStyle='#1f4c46';x.lineWidth=1
 for(const f of [100,1000,10000]){const px=20+(SW-40)*Math.log(f/20)/Math.log(1000);x.beginPath();x.moveTo(px,14);x.lineTo(px,SH-22);x.stroke()}
 for(const db of [12,0,-12,-24,-36]){const py=yFor(db);x.beginPath();x.moveTo(20,py);x.lineTo(SW-20,py);x.stroke()}
 x.restore()
 const path=xx=>{
  for(let i=0;i<=SW-40;i++){
   const f=20*Math.pow(1000,i/(SW-41))
   let mag=stage(f,k);if(slope)mag*=stage(f,k2)
   const db=20*Math.log10(Math.max(mag,1e-6))
   const px=20+i,py=yFor(db)
   if(i===0)xx.moveTo(px,py);else xx.lineTo(px,py)
  }
 }
 strokeGlow(path,'#b8ffd0',2.8,9)
 const fcx=20+(SW-40)*Math.log(clamp(fc,20,20000)/20)/Math.log(1000)
 ctx2d.save();ctx2d.strokeStyle='#ffd08a';ctx2d.lineWidth=1.6;ctx2d.setLineDash([5,6]);ctx2d.beginPath();ctx2d.moveTo(fcx,16);ctx2d.lineTo(fcx,SH-22);ctx2d.stroke();ctx2d.restore()
 if(meter.voices>0&&meter.cutoff){
  const lx=20+(SW-40)*Math.log(clamp(meter.cutoff,20,20000)/20)/Math.log(1000)
  ctx2d.save();ctx2d.fillStyle='#ffd08a';ctx2d.beginPath();ctx2d.arc(lx,18,5,0,Math.PI*2);ctx2d.fill();ctx2d.restore()
 }
 const names=['LP','BP','HP']
 const baseFc=D.cutoffHz(cut)
 const fcTxt=Math.abs(baseFc-fc)/Math.max(fc,1)>.02?D.fmtHz(baseFc)+'→'+D.fmtHz(fc):D.fmtHz(fc)
 scopeText(names[type]+' '+(slope?'24':'12')+' dB  ·  fc '+fcTxt+'  ·  RES '+Math.round(res*100)+'%',20,30,'left',17,'#b8ffd0')
 if(meter.voices>0&&meter.cutoff)scopeText('LIVE '+D.fmtHz(meter.cutoff),SW-20,SH-18,'right',15,'#ffd08a')
 else scopeText('100 Hz  ·  1 kHz  ·  10 kHz',SW-20,SH-18,'right',14,'#6bb89a')
}
function drawEnvScope(){
 const rows=[
  ['AMP',0,'ampA','ampD','ampS','ampR','ampEnv'],
  ['FILTER',1,'filtA','filtD','filtS','filtR','filtEnv']
 ]
 for(const [name,row,kA,kD,kS,kR,dest] of rows){
  const y0=22+row*178,y1=y0+118,x0=94,x1=SW-22
  const tA=D.envTime(clamp(state.params['env.'+kA]+macroMod(dest+'.attack'),0,1))
  const tD=D.envTime(clamp(state.params['env.'+kD]+macroMod(dest+'.decay'),0,1))
  const tR=D.envTime(clamp(state.params['env.'+kR]+macroMod(dest+'.release'),0,1))
  const sus=clamp(state.params['env.'+kS]+macroMod(dest+'.sustain'),0,1)
  const hold=Math.max(tD*.5,.08),total=tA+tD+hold+tR
  const w=x1-x0,px=t=>x0+w*t/total
  ctx2d.save();ctx2d.strokeStyle='#1f4c46';ctx2d.lineWidth=1
  for(let i=0;i<=4;i++){const yy=y0+(y1-y0)*i/4;ctx2d.beginPath();ctx2d.moveTo(x0,yy);ctx2d.lineTo(x1,yy);ctx2d.stroke()}
  ctx2d.beginPath();ctx2d.moveTo(x0,y1);ctx2d.lineTo(x1,y1);ctx2d.stroke();ctx2d.restore()
  const path=x=>{
   x.moveTo(x0,y1)
   const xa=px(tA),xd=px(tA+tD),xh=px(tA+tD+hold),xr=px(total)
   x.bezierCurveTo(x0+(xa-x0)*.45,y1,x0+(xa-x0)*.8,y0,xa,y0)
   x.bezierCurveTo(xa+(xd-xa)*.25,y0+(y1-y0)*(1-sus)*.2,xd-(xd-xa)*.2,y0+(y1-y0)*(1-sus),xd,y0+(y1-y0)*(1-sus))
   x.lineTo(xh,y0+(y1-y0)*(1-sus))
   x.bezierCurveTo(xh+(xr-xh)*.25,y0+(y1-y0)*(1-sus),xh+(xr-xh)*.45,y1,xr,y1)
  }
  strokeGlow(path,'#b8ffd0',2.8,8)
  scopeText(name,20,y0+22,'left',18,'#ffd08a')
  scopeText('A '+D.fmtTime(tA)+'  D '+D.fmtTime(tD)+'  S '+Math.round(sus*100)+'%  R '+D.fmtTime(tR),x0,row?SH-12:y0-6,'left',14,'#7fe0aa')
 }
}
function lfoShape(w,t,sh1,sh2){
 if(w===0)return Math.sin(t*Math.PI*2)
 if(w===1)return 1-4*Math.abs(t-.5)
 if(w===2)return 2*t-1
 if(w===3)return t<.5?1:-1
 return t<.5?sh1:sh2
}
function drawModScope(){
 for(let n=0;n<2;n++){
  const key='lfo'+(n+1)
  const y0=20+n*180,y1=y0+116,mid=(y0+y1)/2,amp=(y1-y0)*.44
  const rate=D.lfoRate(clamp(state.params[key+'.rate']+macroMod(key+'.rate'),0,1))
  const wave=state.params[key+'.wave']|0
  const phase=state.params[key+'.phase']||0
  const depth=clamp(state.params[key+'.depth']+macroMod(key+'.depth'),0,1)
  gridLines(12,4,18,0)
  ctx2d.save();ctx2d.strokeStyle='#1f4c46';ctx2d.lineWidth=1
  for(let i=0;i<=4;i++){const yy=y0+(y1-y0)*i/4;ctx2d.beginPath();ctx2d.moveTo(18,yy);ctx2d.lineTo(SW-18,yy);ctx2d.stroke()}
  ctx2d.restore()
  const path=x=>{
   for(let i=0;i<=SW-36;i++){
    const t=(((i/(SW-36))*2+phase)%1+1)%1
    const v=lfoShape(wave,t,n===0?.6:-.4,n===0?-.3:.7)*depth
    const px=18+i,py=mid-v*amp
    if(i===0)x.moveTo(px,py);else x.lineTo(px,py)
   }
  }
  strokeGlow(path,'#b8ffd0',2.6,8)
  const live=n===0?meter.lfo1:meter.lfo2
  ctx2d.save();ctx2d.fillStyle='#ffd08a';ctx2d.beginPath();ctx2d.arc(SW-26,mid-clamp(live,-1,1)*amp,6,0,Math.PI*2);ctx2d.fill();ctx2d.restore()
  scopeText('LFO '+(n+1)+'  ·  '+D.fmtHz(rate)+'  ·  '+D.LFO_WAVES[wave]+'  ·  DEPTH '+Math.round(depth*100)+'%',22,y0+20,'left',17,'#b8ffd0')
 }
}
function drawFxScope(){
 const time=D.delaySec(clamp(state.params['fx.delayTime']+macroMod('fx.delayTime'),0,1))
 const fb=clamp(state.params['fx.feedback']+macroMod('fx.feedback'),0,1)*.92
 const mix=clamp(state.params['fx.mix']+macroMod('fx.mix'),0,1)
 const ping=state.params['fx.pingpong']>=.5
 const rSize=clamp(state.params['fx.revSize']+macroMod('fx.revSize'),0,1)
 const rMix=clamp(state.params['fx.revMix']+macroMod('fx.revMix'),0,1)
 gridLines(10,4,12,14)
 const x0=40,x1=SW-30,baseY=170,topY=38
 const total=time*8
 const x=ctx2d
 x.save();x.strokeStyle='#2f6b5f';x.lineWidth=1;x.beginPath();x.moveTo(x0,baseY);x.lineTo(x1,baseY);x.stroke();x.restore()
 for(let n=1;n<=7;n++){
  const px=x0+(x1-x0)*(n*time/total)
  const amp=Math.pow(fb,n-1)*Math.max(.08,mix)*1.15
  const py=baseY-clamp(amp,0,1)*(baseY-topY)
  const col=ping&&n%2===0?'#ffd08a':'#b8ffd0'
  x.save();x.strokeStyle=col;x.lineWidth=2;x.shadowColor=col;x.shadowBlur=6;x.beginPath();x.moveTo(px,baseY);x.lineTo(px,py);x.stroke();x.beginPath();x.arc(px,py,4.5,0,Math.PI*2);x.fillStyle=col;x.fill();x.restore()
 }
 scopeText('DELAY '+D.fmtTime(time)+'  ·  FB '+Math.round(fb*100)+'%  ·  MIX '+Math.round(mix*100)+'%'+(ping?'  ·  PING-PONG':''),20,30,'left',16,'#b8ffd0')
 const ry0=218,ry1=SH-26
 const rpath=xx=>{
  for(let i=0;i<=260;i++){
   const t=i/260
   const v=Math.exp(-t*(3.2-2.2*rSize))*rMix
   const px=x0+(x1-x0)*t,py=ry1-(ry1-ry0)*v
   if(i===0)xx.moveTo(px,py);else xx.lineTo(px,py)
  }
 }
 strokeGlow(rpath,'#ffd08a',2.6,7)
 scopeText('REVERB  ·  SIZE '+Math.round(rSize*100)+'%  ·  MIX '+Math.round(rMix*100)+'%',20,ry0+4,'left',16,'#b8ffd0')
}

function loadPreset(index,opts={}){
 index=clamp(index,0,presets.length-1)
 releaseAll(true)
 currentPreset=index;browsePreset=index
 state=D.buildState(presets[index])
 if(opts.initial){modeIndex=0;focusField=1;playMacro=0;playSlot=0;matrixSlot=0}
 changed()
 if(!opts.silent)setStatus('Preset '+presetNumber(index)+' · '+presets[index].name)
}
function rebuildPresets(){
 presets=[...builtin,...userPresets]
 const sel=$('presetSelect')
 sel.dataset.count=''
 renderPresetSelect()
}
function savePreset(){
 const baseName=presets[currentPreset].name
 const data={
  name:baseName,
  params:{...state.params},
  macroValues:[...state.macros],
  macros:state.macroSlots.map((slots,m)=>({name:state.macroNames[m],slots:slots.map(s=>s?{...s}:null)})),
  matrix:state.matrix.map(c=>c?{...c}:null)
 }
 if(currentPreset>=builtin.length){userPresets[currentPreset-builtin.length]=data}
 else{userPresets.push(data);currentPreset=builtin.length+userPresets.length-1}
 try{localStorage.setItem('amen02-user-presets',JSON.stringify(userPresets))}catch{setStatus('Sauvegarde locale indisponible');return}
 browsePreset=currentPreset
 rebuildPresets()
 saveFlash=true;renderLeds()
 setTimeout(()=>{saveFlash=false;renderLeds()},380)
 refreshAll()
 setStatus('Preset sauvegardé · '+presetNumber(currentPreset)+' / '+data.name)
}

async function loadSampleFile(file){
 if(!file)return
 try{
  await ensureAudio()
  const buf=await audio.ctx.decodeAudioData(await file.arrayBuffer())
  const ch=buf.numberOfChannels,len=buf.length,mono=new Float32Array(len)
  for(let c=0;c<ch;c++){const d=buf.getChannelData(c);for(let i=0;i<len;i++)mono[i]+=d[i]/ch}
  sample={name:file.name,data:mono,duration:buf.duration}
  if(audio.node)audio.node.port.postMessage({type:'sample',data:mono.slice()})
  state.params['sample.source']=1
  if(state.params['sample.level']<.02)state.params['sample.level']=.65
  modeIndex=3;focusField=0
  changed()
  setStatus('Sample chargé · '+file.name+' · '+D.fmtTime(buf.duration)+' · mode SAMPLE')
 }catch(err){
  setStatus('Sample illisible · '+(err&&err.message||err))
 }
}

function bindTopbar(){
 const sel=$('presetSelect')
 sel.onchange=()=>{startAudio();loadPreset(Number(sel.value))}
 const ch=$('midiChannel')
 for(let i=1;i<=16;i++){const o=document.createElement('option');o.value=String(i);o.textContent='Canal '+i;ch.append(o)}
 ch.onchange=()=>{releaseAll(false);midiChannel=ch.value;setStatus(midiChannel?'MIDI · canal '+midiChannel:'MIDI · tous canaux')}
 $('midiBtn').onclick=toggleMidi
 $('sampleBtn').onclick=()=>{startAudio();$('sampleFile').click()}
 $('sampleFile').onchange=e=>{const f=e.target.files[0];if(f)loadSampleFile(f);e.target.value=''}
 $('panicBtn').onclick=panic
 const panel=$('panel')
 panel.addEventListener('dragover',e=>{e.preventDefault()})
 panel.addEventListener('drop',e=>{e.preventDefault();const f=e.dataTransfer.files&&e.dataTransfer.files[0];if(f)loadSampleFile(f)})
}

async function toggleMidi(){
 if(midiAccess){
  midiAccess.onstatechange=null
  for(const inp of midiAccess.inputs.values())inp.onmidimessage=null
  midiAccess=null;releaseAll(false)
  $('midiBtn').setAttribute('aria-pressed','false');setStatus('MIDI déconnecté');return
 }
 if(!navigator.requestMIDIAccess){setStatus('MIDI indisponible · essaie Chrome ou Edge');return}
 try{
  startAudio()
  midiAccess=await navigator.requestMIDIAccess()
  midiAccess.onstatechange=bindMidi
  bindMidi();$('midiBtn').setAttribute('aria-pressed','true')
 }catch(err){setStatus('MIDI refusé ou indisponible')}
}
function bindMidi(){
 if(!midiAccess)return
 let count=0
 for(const inp of midiAccess.inputs.values()){inp.onmidimessage=onMidiMessage;count++}
 setStatus('MIDI · '+count+' entrée(s)'+(midiChannel?' · canal '+midiChannel:''))
}
function onMidiMessage(ev){
 const d=ev.data
 if(!d||d.length<2)return
 const status=d[0],type=status&0xf0,ch=(status&0x0f)+1,a=d[1],b=d[2]??0
 if(type===0xf0)return
 if(midiChannel&&Number(midiChannel)!==ch)return
 const id='midi:'+(ev.target&&ev.target.id||'')+':'+ch+':'+a
 if(type===0x90&&b>0)noteOn(id,a,b/127)
 else if(type===0x80||(type===0x90&&b===0))noteOff(id)
 else if(type===0xb0){
  if(a===64)setSustain(b>=64)
  else if(a===120||a===123)panic()
 }
}

function makeKeys(){
 const wrap=$('keys');wrap.innerHTML=''
 const base=48+octave*12
 const whites=[],notes=[]
 for(let i=0;i<=24;i++){
  const n=base+i,black=[1,3,6,8,10].includes(n%12)
  notes.push({n,black})
  if(!black)whites.push(n)
 }
 const letters='qzsedftgyhujk'
 for(const {n,black} of notes){
  const b=document.createElement('button')
  b.type='button';b.className='key '+(black?'black':'white');b.dataset.note=String(n)
  const label=['Do','Do♯','Ré','Mi♭','Mi','Fa','Fa♯','Sol','Sol♯','La','Si♭','Si'][n%12]+(Math.floor(n/12)-1)
  b.setAttribute('aria-label',label)
  if(black){
   const whiteBefore=whites.filter(w=>w<n).length
   const w=100/whites.length
   b.style.left=(whiteBefore*w-w*.31)+'%';b.style.width=(w*.62)+'%'
  }else{
   b.style.left=(whites.indexOf(n)*100/whites.length)+'%';b.style.width=(100/whites.length)+'%'
  }
  const idx=n-base
  const span=document.createElement('span')
  span.textContent=idx>=0&&idx<letters.length?letters[idx].toUpperCase():''
  b.append(span)
  b.addEventListener('pointerdown',e=>{
   if(e.button!==0)return
   const id='ptr'+e.pointerId
   b.setPointerCapture(e.pointerId)
   const play=(el,ev)=>{
    const r=el.getBoundingClientRect()
    noteOn(id,Number(el.dataset.note),clamp((ev.clientY-r.top)/r.height,.25,1))
   }
   play(b,e)
   b.onpointermove=ev=>{
    const el=document.elementFromPoint(ev.clientX,ev.clientY)
    const key=el&&el.closest&&el.closest('.key')
    if(key&&Number(key.dataset.note)!==downNotes.get(id)){noteOff(id);play(key,ev)}
   }
   b.onpointerup=()=>{b.onpointermove=null;noteOff(id)}
   b.onlostpointercapture=()=>{b.onpointermove=null;noteOff(id)}
   e.preventDefault()
  })
  wrap.append(b)
 }
 $('octLabel').textContent='Oct. '+(octave>0?'+':'')+octave
 updateKeys()
}
function updateKeys(){
 for(const el of document.querySelectorAll('#keys .key')){
  const n=Number(el.dataset.note)
  el.classList.toggle('down',heldNotes.has(n)&&([...downNotes.values()].includes(n)||hold))
  el.classList.toggle('sounding',heldNotes.has(n))
 }
 const hb=$('hold2');hb.classList.toggle('on',hold);hb.setAttribute('aria-pressed',String(hold))
 if(elements.holdBtn){elements.holdBtn.classList.toggle('hold-on',hold);elements.holdLed.classList.toggle('on',hold)}
}
function transpose(delta){
 const next=clamp(octave+delta,-2,2)
 if(next===octave)return
 releaseAll(false)
 octave=next;makeKeys()
 setStatus('Octave · '+(octave>0?'+':'')+octave)
}
function baseNote(){return 48+octave*12}

function bindKeyboard(){
 const map='qzsedftgyhujk'
 window.addEventListener('keydown',e=>{
  const tag=(e.target&&e.target.tagName||'').toLowerCase()
  if(tag==='input'||tag==='select'||tag==='textarea')return
  if(e.key==='Escape'){e.preventDefault();panic();return}
  if(e.ctrlKey||e.altKey||e.metaKey)return
  const t=e.target
  const onControl=t&&t.closest&&t.closest('.knob,.field,.macro-row')
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   if(onControl)return
   e.preventDefault();transpose(e.key==='ArrowLeft'?-1:1);return
  }
  if(e.key===' '){
   if(tag==='button'||onControl)return
   e.preventDefault();if(!e.repeat)toggleHold();return
  }
  if(e.repeat)return
  const i=map.indexOf(e.key.toLowerCase())
  if(i>=0){e.preventDefault();noteOn(e.code,baseNote()+i,.8)}
 })
 window.addEventListener('keyup',e=>{
  if(downNotes.has(e.code))noteOff(e.code)
 })
 window.addEventListener('blur',()=>{
  for(const id of [...downNotes.keys()])if(!id.startsWith('midi'))noteOff(id)
 })
 $('octDown').onclick=()=>transpose(-1)
 $('octUp').onclick=()=>transpose(1)
 $('hold2').onclick=()=>{startAudio();toggleHold()}
}

function init(){
 buildPanel()
 bindTopbar()
 bindKeyboard()
 makeKeys()
 loadPreset(GIVRE,{initial:true,silent:true})
 setStatus('Givre · joue avec Q Z S E D F T G Y H U J K ou le clavier ci-dessous')
}
init()
})()
