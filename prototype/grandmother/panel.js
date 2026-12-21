const $=id=>document.getElementById(id)
const mat=new URLSearchParams(location.search).has('matriarch')
const amen=!mat&&new URLSearchParams(location.search).has('amen')
const memoryKey=mat?'matriarch':amen?'amen-poly':'gm'
const lights=mat?4:8
$('other').textContent=mat||amen?'Grandmother ↗':'Matriarch ↗'
$('other').onclick=()=>window.open(mat||amen?'./':'?matriarch','_blank','noopener')
const clip=(x,l=0,h=1)=>Math.max(l,Math.min(x,h))
const unit=x=>x/15.6+'cqw'
const signed=x=>(x>0?'+':'')+x
const hz=x=>x>=1000?(x/1000).toFixed(2)+' kHz':+(x<10?x.toFixed(2):x.toFixed(0))+' Hz'
const duration=x=>x>=1?x.toFixed(2)+' s':Math.round(x*1000)+' ms'
const press=(el,on)=>el.setAttribute('aria-pressed',String(!!on))
const status=text=>$('status').textContent=text
const initial={
 tempo:116,mode:0,direction:0,bank:0,rate:.27,pitchAmt:0,cutAmt:0,width:0,lwave:0,
 oct1:2,oct2:1,wave1:1,wave2:2,detune:.012,sync:false,vol1:.7,vol2:.41,noise:0,
 high:.34,atten:.36,cutoff:.54,env:.48,res:.24,track:0,attack:.16,decay:.64,sustain:.57,release:.53,
 volume:.33,vcaMode:0,reverb:.12,glide:0,legato:false,bend:0,mod:.6,fine:0,range:2,play:false,hold:false
}
const presets=[
 ['Init · Duo',{},[]],
 ['Balayage LFO',{rate:.2,cutoff:.6,res:.52,env:0,sustain:.88},[['lfo','cutIn']]],
 ['Basse de velours',{oct1:1,wave2:0,cutoff:.36,env:.69,res:.32,decay:.67,sustain:.28,reverb:.04},[]],
 ['Cordes lentes',{wave1:2,wave2:3,attack:.72,release:.85,detune:-.019,width:.58,cutoff:.62,reverb:.4},[]],
 ['Pluie de verre',{cutoff:.47,res:.77,env:.18,attack:.03,sustain:.31,rate:.43,reverb:.45,atten:.46},[['random','attIn'],['att','cutIn']]],
 ['FM linéaire',{wave1:0,oct1:3,vol1:0,vol2:.78,wave2:0,cutoff:.82,atten:.18,sustain:.19,release:.73},[['osc1','attIn'],['att','fm']]],
 ['Sync acide',{sync:true,vol1:.2,vol2:.73,detune:.26,env:.45,res:.62,atten:.33,sustain:.25},[['positive','attIn'],['att','pitch2']]],
 ['Passe-bande',{high:.5,cutoff:.67,noise:.23,env:.35,reverb:.27},[['filter','hpIn'],['hp','vca']]],
 ['Accents',{mode:1,play:true,hold:true,env:.28,cutoff:.44,res:.52,sustain:.34,release:.46},[['velocity','cutIn']]]
]
if(mat)matriarchSettings(initial,presets)
if(amen)amenSettings(initial,presets)
const p={...initial},controls={},ports={},down=new Map(),held=new Map()
let cables=[],octave=0,latched=false,recording=false,step=-1,sustain=false
let ctx,node,loading,stream,midi,selected,drag,autoNote,lastTap=0,taps=[],pendingAudio=[]
let sequences=[[48,48,55,null,60,55,51,58].map((n,i)=>({n,accent:i===0||i===4})),[],[]]
if(mat)sequences=matriarchSequences()
try{
 sequences=JSON.parse(localStorage.getItem(memoryKey+'-sequences'))||sequences
 const memory=JSON.parse(localStorage.getItem(memoryKey+'-patch'))
 if(memory)presets.push(memory)
}catch{}
const memoryName='Ma mémoire'
const sequence=()=>sequences[mat?p.bank*4+p.pattern:p.bank]
function send(data){
 if(node)node.port.postMessage(data)
 else if(ctx)pendingAudio.push(structuredClone(data))
}
const state=()=>({p,cables,sequence:sequence(),keys:[...held.values()]})
function sound(){
 if(!ctx){
  ctx=new AudioContext({latencyHint:'interactive'})
  send(state())
  loading=ctx.audioWorklet.addModule(mat?'stereo.js':'engine.js').then(()=>{
    node=new AudioWorkletNode(ctx,mat?'matriarch':'grandmother',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[mat?2:1]})
    if(amen)node.port.postMessage({tables:amenTables})
   node.onprocessorerror=()=>status('Erreur du moteur audio · Recharge la page')
   node.port.onmessage=({data})=>{
    if(ctx.state!=='running')return
    for(let i=0;i<lights;i++)$('lights').children[i].classList.toggle('on',mat?!!(data.mask&1<<i):i<data.count)
    $('lfoLed').classList.toggle('lit',data.lfo>0)
    $('beatLed').classList.toggle('lit',data.beat<.21)
    if(mat)matriarchMeters(data)
    else $('actual').textContent=data.cut?' → '+hz(data.cut):''
    if(amen)amenMeters(data)
    if(step!==data.step){step=data.step;showSeq()}
    if(autoNote!==data.n){autoNote=data.n;highlight()}
   }
   node.connect(ctx.destination)
   for(const event of pendingAudio)send(event)
   pendingAudio=[]
  }).catch(e=>{status('Audio indisponible · '+e.message);console.error(e)})
 }
 if(ctx.state!=='running')ctx.resume()
 return loading
}
function automatic(){return p.play||cables.some(c=>c[1]==='runIn')}
function showSeq(){
 $('seqInfo').textContent=p.mode?'SEQ '+(p.bank+1)+(mat?'.'+(p.pattern+1):'')+' · '+(p.mode===2?'REC ':'')+(p.play&&step>=0?step+1+' / ':'')+sequence().length+' pas':p.play?'ARP · '+held.size+' notes':''
}
function updateKeys(restart=false){
 send({keys:[...held.values()],restart})
 showSeq();highlight()
}
function release(){
 down.clear();held.clear();autoNote=null
 send({release:true,keys:[]});highlight();showSeq()
}
function store(){
 try{localStorage.setItem(memoryKey+'-sequences',JSON.stringify(sequences))}catch{status('Sauvegarde locale indisponible')}
 send({sequence:sequence()});showSeq()
}
function record(item){
 const seq=sequence()
 if(p.play&&step>=0&&step<seq.length)seq[step]=item
 else{
  if(!recording){seq.length=0;recording=true}
  if(seq.length>=256)return status('Séquence complète · 256 pas')
  if(down.size&&seq.length&&item.n!=null)seq.at(-1).tie=true
  seq.push(item)
 }
 store()
}
function noteOn(id,n,vel=.8){
 if(down.has(id))return
 sound()
 if(p.mode===2){
  if(mat)recordMatriarch(n,vel)
  else record({n})
 }
 const restart=!down.size&&(!held.size||p.hold)
 if(automatic()&&p.hold&&!down.size&&p.mode!==2)held.clear()
 if(latched&&held.has(n)){
  held.delete(n);send({off:n});updateKeys();return
 }
 down.set(id,n);held.set(n,{n,vel})
 if(!automatic())send({on:n,vel})
 updateKeys(restart)
}
function noteOff(id){
 if(!down.has(id))return
 const n=down.get(id)
 down.delete(id)
 if([...down.values()].includes(n)||latched||sustain||automatic()&&p.hold)return
 held.delete(n)
 if(!automatic())send({off:n})
 updateKeys()
}
function clearHeld(){
 if(latched||sustain||automatic()&&p.hold)return
 for(const n of held.keys())if(![...down.values()].includes(n)){
  held.delete(n);if(!automatic())send({off:n})
 }
 updateKeys()
}
function stop(){
 release();p.hold=p.play=sustain=latched=false;p.bend=0
 if(p.vcaMode===2)p.vcaMode=0
 if(stream)disconnectInput()
 send({reset:true})
 ctx?.suspend().then(()=>{
  $('actual').textContent=''
  for(const light of document.querySelectorAll('#lights i,.led'))light.classList.remove('on','lit')
 })
 cancelPatch();refresh();status('Silence · Joue une touche pour reprendre')
}
function position(el,x,y){
 el.style.left=unit(x);el.style.top=unit(y);el.classList.add('at')
 return el
}
function create(parent,tag,cls,html=''){
 const el=document.createElement(tag)
 el.className=cls;el.innerHTML=html;parent.append(el);return el
}
function moduleAt(name,x,w,color='',y=0,h=500){
 const el=create($('panel'),'section','module '+color,`<h2>${name}</h2>`)
 Object.assign(el.style,{left:unit(x+3),width:unit(w-6),top:unit(y),height:unit(h)})
 el.dataset.name=name
 return el
}
function line(parent,x,y,w,h){
 const el=create(parent,'div','line')
 Object.assign(el.style,{left:unit(x),top:unit(y),width:unit(w),height:unit(h)})
}
function jack(parent,key,x,y,label,kind='in',name=parent.dataset.name){
 const el=position(create(parent,'button','jack '+kind,`<i></i><span>${label}</span>`),x,y)
 const full=name+' · '+(label||key.toUpperCase())
 el.dataset.port=key;el.title=full;el.setAttribute('aria-label',full)
 ports[key]={el,kind,full}
 el.onpointerdown=e=>beginPatch(e,key)
 el.oncontextmenu=e=>{e.preventDefault();removePatch(key)}
 el.onclick=e=>{if(!e.detail)pick(key)}
 el.onpointerenter=()=>{if(!selected)status(description(key))}
}
const formats={
 tempo:x=>x+' BPM',rate:x=>hz(.07*(1300/.07)**x),cutoff:x=>hz(10*2000**x),high:x=>hz(20*1000**x),
 detune:x=>signed(+(x*(p.sync?24:7)).toFixed(2))+' st',fine:x=>signed(Math.round(x*100))+' ct',
 bend:x=>signed(+(x*p.range).toFixed(1))+' st',glide:x=>duration(2*x**3),
 attack:x=>duration(.002*5000**x),decay:x=>duration(.002*5000**x),release:x=>duration(.002*5000**x)
}
const shapes=['Triangle','Saw','Square','Pulse'],modShapes=['Sine','Saw','Ramp','Square']
const paths={Triangle:'M1 11 8 1 15 11',Saw:'M1 11V1L15 11',Ramp:'M1 11 15 1V11',Sine:'M0 6 Q4 -4 8 6 T16 6',Square:'M1 11V1H8V11H15V1',Pulse:'M1 11V1H5V11H14V1'}
function dial(parent,key,x,y,label,options={}){
 const {type='pot',choices,min=0,max=choices?choices.length-1:1,inv=false}=options
 const ticks=key==='cutoff'?50:10
 const scale=choices?choices.map(c=>paths[c]?`<svg viewBox="0 0 16 12"><path d="${paths[c]}"/></svg>`:`<span>${c}</span>`).join(''):''
 const markings=choices?`<span class="scale">${scale}</span>`:type==='pot'?`<span class="ticks">${Array.from({length:ticks+1},(_,i)=>`<b style="transform:rotate(${i*280/ticks-140}deg)"></b>`).join('')}</span>`:''
 const el=position(create(parent,'div',type+(choices?' selector':'')+(key==='cutoff'?' big':''),
  `${markings}<i></i><span class="label ${inv?'inverse':''}">${label}</span><span class="val"><span></span>${key==='cutoff'?'<span id="actual"></span>':''}</span>`),x,y)
 el.tabIndex=0;el.setAttribute('role','slider')
 const name=(options.name||parent.dataset.name||'')+' · '+label
 el.setAttribute('aria-label',name);el.setAttribute('aria-valuemin',min);el.setAttribute('aria-valuemax',max)
 const step=choices||key==='tempo'?1:(max-min)/100
 const format=v=>choices?choices[v]:formats[key]?formats[key](v):Math.round(v*100)+' %'
 const show=()=>{
  const v=p[key],f=(v-min)/(max-min)
  el.style.setProperty('--angle',((f-.5)*(choices?104:280))+'deg')
  if(type!=='pot')el.querySelector('i').style.top=(type==='wheel'?90-80*f:100-100*f)+'%'
  el.querySelector('.val span').textContent=format(v)
  el.setAttribute('aria-valuenow',v);el.setAttribute('aria-valuetext',format(v))
 }
 controls[key]=show
 function set(v){
  v=clip(v,min,max)
  p[key]=choices||key==='tempo'?Math.round(v):+v.toFixed(4)
  if(key==='tempo')taps=[]
  if(key==='pattern'){recording=false;showSeq();send({sequence:sequence(),restart:true})}
   show();send({p,cables})
   if(amen)amenDisplay()
  status(name+' · '+format(p[key])+(key.endsWith('Amt')||key==='width'?' · MOD '+Math.round(p.mod*100)+' %':''))
 }
 el.onpointerdown=e=>{
  if(e.button)return
  el.setPointerCapture(e.pointerId)
  const start=e.clientY,old=p[key],box=el.getBoundingClientRect()
  let moved=false
  const move=ev=>{
   const delta=start-ev.clientY
   if(type==='fader')set((box.bottom-ev.clientY)/box.height)
   else if(Math.abs(delta)>2||moved){
    moved=true
    set(old+delta*(max-min)/(type==='wheel'?box.height:choices?90:165)*(ev.shiftKey?.1:1))
   }
  }
  move(e);el.onpointermove=move
  el.onlostpointercapture=()=>{
   el.onpointermove=null
   if(key==='bend')set(0)
   if(choices&&!moved)set((p[key]+1)%choices.length)
  }
 }
 el.onwheel=e=>{e.preventDefault();set(p[key]-Math.sign(e.deltaY)*step*(e.shiftKey&&step<1?.1:1))}
 el.ondblclick=()=>set(initial[key])
 el.onkeydown=e=>{
  if(e.key.startsWith('Arrow')){e.preventDefault();set(p[key]+(/Up|Right/.test(e.key)?step:-step))}
 }
}
function changeSwitch(key,v){
 if(v===p[key])return
 if(key==='mode'||key==='bank'){
  recording=false
  if(key==='mode'&&v===2&&p.mode===0)p.play=false
  if(!(p.play&&key==='mode'&&p.mode&&v))release()
 }
 p[key]=v
 if(key==='vcaMode'&&v===2)sound()
 refresh()
 if(key==='mode'&&v===2)status(p.play?'REC · Modifie le pas en cours':'REC · La première note remplace la séquence')
}
function toggle(parent,key,x,y,label,values){
 const el=position(create(parent,'div','switch',`<i></i><span class="label">${label}</span>`),x,y)
 const items=values.map((text,i)=>{
  const button=create(el,'button','',text)
  button.setAttribute('aria-label',label+' · '+text)
  button.onclick=()=>changeSwitch(key,i);return button
 })
 el.onclick=e=>{if(e.target.tagName!=='BUTTON')changeSwitch(key,(p[key]+1)%3)}
 el.onwheel=e=>{e.preventDefault();changeSwitch(key,clip(p[key]-Math.sign(e.deltaY),0,2))}
 controls[key]=()=>{
  el.style.setProperty('--angle',(p[key]-1)*54+'deg')
  items.forEach((b,i)=>press(b,p[key]===i))
 }
}
function cap(parent,id,x,y,label,color){
 const el=position(create(parent,'button','cap',`<span class="label">${label}</span>`),x,y)
 el.id=id;el.style.setProperty('--light',color)
 return el
}
const rear=$('rear'),left=$('left')
rear.dataset.name='REAR';left.dataset.name='CLAVIER'
if(mat)buildMatriarch()
else{
const arp=moduleAt('ARP / SEQ',0,130,'yellow'),lfo=moduleAt('MODULATION',130,260)
const osc=amen?null:moduleAt('OSCILLATORS',390,260,'blue'),mixer=moduleAt('MIXER',amen?390:650,130)
const util=moduleAt('UTILITIES',780,130),filter=moduleAt('FILTER',amen?520:910,260,'green')
const env=moduleAt('ENVELOPE',1170,260),out=moduleAt('OUTPUT',1430,130,'',0,348)
const spring=moduleAt('SPRING REVERB',1430,130,'red',356,144)
jack(arp,'gate',61,54,'GATE OUT','out')
jack(arp,'key',30,108,'KB OUT','out')
jack(arp,'velocity',92,108,'KB VEL OUT','out')
dial(arp,'tempo',61,194,'RATE',{min:20,max:280})
position(create(arp,'div','led'),104,165).id='beatLed'
toggle(arp,'mode',61,286,'MODE',['ARP','SEQ','REC'])
toggle(arp,'direction',61,365,'DIRECTION',['ORDR','FWD/BWD','RNDM'])
toggle(arp,'bank',61,444,'OCT / SEQ',['1','2','3'])
jack(lfo,'rateIn',31,54,'RATE IN')
jack(lfo,'syncIn',94,108,'SYNC IN')
jack(lfo,'random',158,108,'S/H OUT','out')
jack(lfo,'lfo',221,54,'WAVE OUT','out')
dial(lfo,'rate',126,194,'RATE')
position(create(lfo,'div','led'),173,165).id='lfoLed'
dial(lfo,'pitchAmt',62,312,'PITCH AMT',{inv:true})
dial(lfo,'cutAmt',190,312,'CUTOFF AMT',{inv:true})
dial(lfo,'width',62,430,'PULSE WIDTH AMT')
dial(lfo,'lwave',190,430,'WAVEFORM',{choices:modShapes})
if(amen)buildAmen()
else{
line(osc,126,37,1,320);line(osc,95,312,51,1)
for(const i of [1,2]){
 const x=i===1?62:190,name='OSC '+i
 position(create(osc,'div','',String(i)),x+(i===1?-45:45),22)
 jack(osc,'osc'+i,x,54,'WAVE OUT','out',name)
 jack(osc,'pitch'+i,x-31,108,'PITCH IN','in',name)
 jack(osc,i===1?'pwm':'fm',x+31,108,i===1?'PWM IN':'LIN FM IN','in',name)
 dial(osc,'oct'+i,x,194,'OCTAVE',{name,choices:i===1?['32′','16′','8′','4′']:['16′','8′','4′','2′']})
 dial(osc,'wave'+i,x,430,'WAVEFORM',{name,choices:shapes})
}
cap(osc,'sync',62,312,'SYNC','#ff6844').onclick=()=>{p.sync=!p.sync;refresh()}
dial(osc,'detune',190,312,'FREQUENCY',{min:-1})
}
jack(mixer,'mix1',30,54,'OSC 1 IN');jack(mixer,'mix2',92,54,'OSC 2 IN')
jack(mixer,'mix3',30,108,'NOISE IN');jack(mixer,'mix',92,108,'OUTPUT','out')
dial(mixer,'vol1',61,194,'OSCILLATOR 1',{inv:true})
dial(mixer,'vol2',61,312,'OSCILLATOR 2',{inv:true})
dial(mixer,'noise',61,430,'NOISE')
line(util,30,54,62,1);line(util,30,108,62,1);line(util,30,54,1,54);line(util,92,54,1,54)
for(let i=0;i<4;i++)jack(util,'mult'+i,30+i%2*62,i<2?54:108,'','mult')
position(create(util,'div','','MULT'),61,137).style.fontSize=unit(13)
dial(util,'high',61,194,'HIGH PASS')
jack(util,'hpIn',30,272,'INPUT','in','HIGH PASS');jack(util,'hp',92,272,'OUTPUT','out','HIGH PASS')
dial(util,'atten',61,361,'ATTENUATOR',{min:-1})
jack(util,'attIn',30,447,'INPUT','in','ATTENUATOR');jack(util,'att',92,447,'OUTPUT','out','ATTENUATOR')
jack(filter,'filterIn',31,54,'INPUT');jack(filter,'filter',221,54,'OUTPUT','out')
jack(filter,'envIn',94,108,'ENV AMT IN');jack(filter,'cutIn',158,108,'CUTOFF IN')
dial(filter,'cutoff',126,202,'CUTOFF')
toggle(filter,'track',126,317,'KBD TRACK',['1:2','OFF','1:1'])
dial(filter,'env',62,430,'ENVELOPE AMT',{min:-1})
dial(filter,'res',190,430,'RESONANCE')
jack(env,'trigger',126,54,'TRIGGER IN')
jack(env,'positive',62,108,'+ ENV OUT','out');jack(env,'negative',190,108,'− ENV OUT','out')
dial(env,'attack',62,194,'ATTACK')
dial(env,'decay',62,312,'DECAY')
dial(env,'release',62,430,'RELEASE')
dial(env,'sustain',190,316,'SUSTAIN',{type:'fader'})
jack(out,'ampIn',61,54,'VCA AMT IN');jack(out,'vca',30,108,'VCA IN');jack(out,'tank',92,108,'REVERB IN')
dial(out,'volume',61,194,'VOLUME')
toggle(out,'vcaMode',61,293,'VCA MODE',['ENV','KB RLS','DRONE'])
dial(spring,'reverb',61,76,'MIX')
dial(rear,'fine',80,41,'FINE TUNE',{min:-1})
for(const [i,key,label] of [[0,'clockIn','CLOCK IN'],[1,'runIn','ON / OFF IN'],[2,'resetIn','RESET IN'],[3,'clock','CLOCK OUT'],[4,'main','EURORACK OUT'],[5,'wet','REVERB OUT']]){
 jack(rear,key,265+i*165,36,label,i<3?'in':'out')
}
position(create(rear,'button','','Entrée audio'),1365,43).id='input'
}
dial(left,'glide',35,51,'GLIDE')
for(const [i,key,color] of [[0,'play','#85ff84'],[1,'hold','#ffe47b'],[2,'tap','#ff6456']]){
 const btn=cap(left,key,94+i*55,51,key.toUpperCase(),color)
 btn.style.width=btn.style.height=unit(46)
 btn.onclick=()=>transport(key)
}
dial(left,'bend',79,185,'PITCH',{min:-1,type:'wheel'})
dial(left,'mod',159,185,'MOD',{type:'wheel'})
for(let i=0;i<lights;i++)create($('lights'),'i','')
const colors=['#ff7041','#54d9fb','#ffda4a','#c197ff','#6be985','#ff639e']
const cableOf=key=>cables.find(c=>c.includes(key))
const description=key=>{
 const c=cableOf(key)
 return c?ports[c[0]].full+' → '+ports[c[1]].full:ports[key].full
}
function pair(a,b){
 if(!a||!b||a===b)return null
 const x=ports[a].kind,y=ports[b].kind
 if(mat&&x==='mult'&&y==='mult'&&a[4]!==b[4])return a[4]==='A'?[a,b]:[b,a]
 if(x===y)return null
 const result=x==='out'||y==='in'?[a,b]:[b,a]
 if(ports[result[1]].kind==='mult'){
  const others=cables.filter(c=>!c.includes(a)&&!c.includes(b)&&ports[c[1]].kind==='mult'&&(!mat||c[1][4]===result[1][4]))
  const audio=mat?['osc1','osc2','osc3','osc4','vcf1','vcf2','main1','main2','wet1','wet2']:['osc1','osc2','sub','filter','hp','main','wet']
  if(others.length>1||others.length&&![result[0],others[0][0]].every(id=>audio.includes(id)))return null
 }
 return result
}
function wire(a,b,color){
 const drop=clip(Math.abs(b.x-a.x)*.18,30,amen&&Math.abs(a.y-b.y)<1?62:160)
 const d=`M${a.x} ${a.y} C${a.x} ${a.y+drop},${b.x} ${b.y+drop},${b.x} ${b.y}`
 return `<g fill="none" stroke-linecap="round"><path d="${d}" stroke="#171515" stroke-width="9"/><path d="${d}" stroke="${color}" stroke-width="7"/><path d="${d}" stroke="#fff6" stroke-width="1.8" transform="translate(0 -1.5)"/>${[a,b].map(v=>`<circle cx="${v.x}" cy="${v.y}" r="9" stroke="#181716" stroke-width="2" fill="${color}"/><circle cx="${v.x-1}" cy="${v.y-2}" r="5" fill="#ffffff38"/>`).join('')}</g>`
}
function paint(pointer){
 const svg=$('wires'),rect=$('instrument').getBoundingClientRect(),scale=1560/$('panel').getBoundingClientRect().width
 svg.setAttribute('viewBox',`0 0 ${scale*rect.width} ${scale*rect.height}`)
 function point(key){
  const box=ports[key].el.getBoundingClientRect()
  return {x:(box.left+box.width/2-rect.left)*scale,y:(box.top+box.height/2-rect.top)*scale}
 }
 let html=''
 for(const [a,b,color] of cables){
  if(drag?.moving&&[a,b].includes(drag.key))continue
  const from=point(a),to=point(b)
  if(from.x>0&&to.x>0)html+=wire(from,to,color)
 }
 if(pointer&&drag)html+=wire(point(drag.anchor),{x:(pointer.clientX-rect.left)*scale,y:(pointer.clientY-rect.top)*scale},drag.color)
 svg.innerHTML=html
}
function renderJacks(){
 for(const [key,{el}] of Object.entries(ports)){
  const c=cableOf(key)
  el.classList.toggle('plug',!!c)
  el.classList.toggle('selected',selected===key)
  el.classList.toggle('match',!!pair(selected,key))
  el.classList.remove('drop')
  el.style.setProperty('--wire',c?.[2]||'transparent')
  el.title=description(key)
 }
 paint()
}
function cancelPatch(){
 selected=drag=null;renderJacks()
}
function patchChanged(){
 cancelPatch()
 if(!automatic()&&node&&held.size&&usingClockGate){
  send({release:true})
  for(const {n,vel} of held.values())send({on:n,vel})
 }
 if(!usingClockGate&&cables.some(c=>c[1]==='runIn'))send({release:true})
 usingClockGate=cables.some(c=>c[1]==='runIn')
 send(state())
}
let usingClockGate=false
function removePatch(key){
 const old=cableOf(key)
 if(old){status('Débranché · '+description(key));cables=cables.filter(c=>c!==old)}
 patchChanged()
}
function connect(a,b,color){
 const route=pair(a,b)
 if(!route){cancelPatch();status('Relie une sortie à une entrée · MULT pour distribuer');return}
 cables=cables.filter(c=>!c.includes(a)&&!c.includes(b))
 cables.push([...route,color||colors[cables.length%colors.length]])
 patchChanged();status(description(a))
}
function pick(key){
 if(selected===key){cancelPatch();status('Sélection annulée');return}
 if(selected)return connect(selected,key)
 selected=key;renderJacks()
 status(ports[key].full+' · Choisis la seconde prise')
}
function beginPatch(e,key){
 if(e.button||drag)return
 const el=ports[key].el,c=cableOf(key)
 const anchor=c?c[0]===key?c[1]:c[0]:key
 drag={key,anchor,color:c?.[2]||colors[cables.length%colors.length],moving:false}
 el.setPointerCapture(e.pointerId)
 function target(ev){
  return document.elementFromPoint(ev.clientX,ev.clientY)?.closest('[data-port]')?.dataset.port
 }
 el.onpointermove=ev=>{
  if(!drag||!drag.moving&&Math.hypot(ev.clientX-e.clientX,ev.clientY-e.clientY)<4)return
  if(!drag.moving){drag.moving=true;selected=anchor;renderJacks()}
  const dest=target(ev)
  for(const [id,{el}] of Object.entries(ports))el.classList.toggle('drop',id===dest&&!!pair(anchor,id))
  status(ports[anchor].full+' ↔ '+(dest?ports[dest].full:'…'))
  paint(ev)
 }
 el.onpointercancel=cancelPatch
 el.onpointerup=ev=>{
  el.onpointermove=null
  if(!drag)return
  const dest=target(ev),{moving,color}=drag
  drag=null
  if(!moving)return pick(key)
  if(dest===key)return cancelPatch()
  if(dest)return connect(anchor,dest,color)
  if(c)removePatch(key)
  else{cancelPatch();status('Câble annulé')}
 }
}
new ResizeObserver(()=>paint()).observe($('instrument'))
$('rearToggle').onclick=()=>{
 $('settings').hidden=rear.hidden=!rear.hidden;press($('rearToggle'),!rear.hidden);paint()
}
$('dim').onclick=()=>press($('dim'),$('wires').classList.toggle('dim'))
$('unplug').onclick=()=>{cables=[];patchChanged();status('Câblage interne rétabli')}
$('panic').onclick=stop
function refresh(){
 Object.values(controls).forEach(show=>show())
 for(const id of ['sync','play','hold'])press($(id),p[id])
 press($('latch'),latched)
 $('legato').checked=p.legato
 $('range').value=p.range
 if(mat)refreshMatriarch()
 else for(const [i,id] of ['play','hold','tap'].entries())$(id).querySelector('span').textContent=p.mode===2?['TIE','REST','ACCENT'][i]:id.toUpperCase()
 if(amen)amenDisplay()
 showSeq();send(state())
}
function transport(key){
 sound()
 if(p.mode===2&&!mat){
  if(key==='hold')return record({n:null})
  const item=p.play?sequence()[step]:sequence().at(-1)
  if(!item||item.n==null)return status('Joue une note avant de la modifier')
  const flag=key==='tap'?'accent':'tie'
  item[flag]=!item[flag];store();status(flag.toUpperCase()+(item[flag]?' · ON':' · OFF'));return
 }
 if(key==='tap'){
  const now=performance.now()
  if(now-lastTap>3100)taps=[]
  taps.push(now);lastTap=now
  if(taps.length>5)taps.shift()
  if(taps.length>=3)p.tempo=clip(Math.round(60000*(taps.length-1)/(now-taps[0])),20,280)
  press($('tap'),true);setTimeout(()=>press($('tap'),false),130)
 }else if(key==='play'){
  p.play=!p.play
  send({release:true,restart:true})
  if(!p.play){
   clearHeld()
   for(const {n,vel} of held.values())send({on:n,vel})
  }
  status(p.play?'Joue une note · HOLD pour boucler':'Lecture arrêtée')
 }else{p.hold=!p.hold;clearHeld()}
 refresh()
}
const map='qzsedftgyhujkolpm',keyNodes=[]
function makeKeys(){
 $('keys').replaceChildren();keyNodes.length=0
 let white=0
 for(let i=0;i<(mat?49:32);i++){
  const n=(mat?36:41)+i+octave*12,black=[1,3,6,8,10].includes(n%12)
  const label=['Do','Do ♯','Ré','Ré ♯','Mi','Fa','Fa ♯','Sol','Sol ♯','La','La ♯','Si'][n%12]+(Math.floor(n/12)-1)
  const el=create($('keys'),'button','key'+(black?' black':''),`<span>${map[i-(mat?12:7)]?.toUpperCase()||''}</span>`)
  el.setAttribute('aria-label',label);el.dataset.note=n
  if(black)el.style.left=white*100/(mat?29:19)+'%'
  else white++
  el.onpointerdown=e=>{
   if(e.button)return
   const id='pointer'+e.pointerId
   el.setPointerCapture(e.pointerId)
   const play=(key,ev)=>{
    const box=key.getBoundingClientRect()
    noteOn(id,+key.dataset.note,clip((ev.clientY-box.top)/box.height,.2,1))
   }
   play(el,e)
   el.onpointermove=ev=>{
    const key=document.elementFromPoint(ev.clientX,ev.clientY)?.closest('.key')
    if(key&&+key.dataset.note!==down.get(id)&&!latched){noteOff(id);play(key,ev)}
   }
   el.onlostpointercapture=()=>{el.onpointermove=null;noteOff(id)}
  }
  el.onclick=e=>{if(!e.detail){noteOn('assist',n);setTimeout(()=>noteOff('assist'),250)}}
  keyNodes.push(el)
 }
 $('oct').textContent='Oct. '+(octave?signed(octave):'0')
}
function highlight(){
 for(const el of keyNodes){
  const n=+el.dataset.note
  el.classList.toggle('down',held.has(n));el.classList.toggle('sounding',Array.isArray(autoNote)?autoNote.includes(n):autoNote===n)
 }
}
function transpose(to){release();octave=clip(to,-2,2);makeKeys()}
$('lower').onclick=()=>transpose(octave-1)
$('higher').onclick=()=>transpose(octave+1)
$('latch').onclick=()=>{latched=!latched;clearHeld();refresh()}
window.addEventListener('keydown',e=>{
 if(e.key==='Escape'){
  if(selected||drag){cancelPatch();status('Câble annulé')}
  else stop()
  return
 }
 if(e.ctrlKey||e.altKey||e.metaKey||e.repeat)return
 const i=map.indexOf(e.key.toLowerCase())
 if(i>=0){e.preventDefault();noteOn(e.code,48+octave*12+i)}
 if(e.key==='-'||e.key==='+')transpose(octave+(e.key==='-'?-1:1))
})
window.addEventListener('keyup',e=>noteOff(e.code))
window.addEventListener('blur',()=>{
 for(const id of down.keys())if(!id.startsWith('midi'))noteOff(id)
})
function load(i){
 const [name,settings,patch]=presets[i]
 release()
 sustain=latched=recording=false;step=-1
 Object.assign(p,initial,settings,{volume:p.volume,bend:0})
 cables=patch.map(([a,b],n)=>[a,b,colors[n%colors.length]])
 usingClockGate=cables.some(c=>c[1]==='runIn')
 $('preset').selectedIndex=i
 $('actual').textContent=''
 cancelPatch()
 send({reset:true});refresh()
 status(i?name+' · '+(p.play?'Joue une note pour démarrer':cables.length+' câble(s)'):'Joue avec Q Z S E D F T G Y H U J K ou le clavier ci-dessous')
}
for(const [i,[name]] of presets.entries())$('preset').add(new Option(String(i).padStart(2,'0')+' · '+name,i))
$('preset').onchange=()=>load($('preset').selectedIndex)
$('init').onclick=()=>load(0)
$('save').onclick=()=>{
 const item=[memoryName,{...p},structuredClone(cables)]
 try{localStorage.setItem(memoryKey+'-patch',JSON.stringify(item))}catch{return status('Sauvegarde locale indisponible')}
 if(presets.at(-1)[0]!==memoryName){
  presets.push(item);$('preset').add(new Option(memoryName,presets.length-1))
 }else presets[presets.length-1]=item
 $('preset').selectedIndex=presets.length-1
 status('Réglages et câbles mémorisés dans ce navigateur')
}
function disconnectInput(){
 stream?.getTracks().forEach(t=>t.stop());stream=null
 press($('input'),false)
}
$('input').onclick=async()=>{
 if(stream)return disconnectInput()
 if(!confirm('Activer l’entrée audio du navigateur ? Utilise un casque pour éviter le larsen.'))return
 try{
  await sound()
  stream=await navigator.mediaDevices.getUserMedia({audio:{autoGainControl:false,noiseSuppression:false,echoCancellation:false}})
  ctx.createMediaStreamSource(stream).connect(node)
  press($('input'),true);status('Entrée active · DRONE pour ouvrir le VCA')
 }catch{disconnectInput();status('Entrée audio indisponible')}
}
let midiTicks=0,lastClock=0
function midiMessage({data:[cmd,a,b],target,timeStamp}){
 if(cmd===248){
  if(midiTicks++%24===0){
   const bpm=Math.round(60000/(timeStamp-lastClock))
   if(lastClock&&bpm>=20&&bpm<=280){p.tempo=bpm;controls.tempo();send({p,cables})}
   lastClock=timeStamp
  }
  return
 }
 if(cmd===250||cmd===251||cmd===252){
  if(p.mode!==2&&p.play!==(cmd!==252))transport('play')
  if(cmd===250)send({restart:true})
  return
 }
 if($('channel').value&&+$('channel').value!==(cmd&15)+1)return
 const type=cmd>>4,id='midi'+target.id+':'+(cmd&15)+':'+a
 if(type===9&&b)return noteOn(id,a,b/127)
 if(type===8||type===9)return noteOff(id)
 if(mat&&type===13)p.pressure=a/127
 else if(type===14)p.bend=clip(((b<<7)+a-8192)/8192,-1,1)
 else if(type===11){
  const f=b/127
  if(a===120||a===123)return stop()
  if(a===64){sustain=b>=64;clearHeld();return}
  if(a===69||a===73){
   const key=a===69?'hold':'play'
   if(p[key]!==!!(b>=64)&&p.mode!==2)transport(key)
   return
  }
  if(a===(mat?105:89))return transpose(Math.min(4,Math.floor(b/26))-2)
  if(a>=91&&a<=93)return changeSwitch(['mode','direction','bank'][a-91],Math.floor(f*2.99))
  if(mat&&a===94)return changeSwitch('voices',Math.floor(f*2.99))
  if(mat&&a>=74&&a<=77)p['oct'+(a-73)]=Math.floor(b/32)
  else if(mat&&a>=80&&a<=83)p[['sync','sync2','sync3','sync4'][a-80]]=b>=64
  else if(mat&&a>=87&&a<=89)p[['legato','pong','delaySync'][a-87]]=b>=64
  else if(mat&&a===95)p.multi=b>=64
  else if(mat&&a===11)p.expression=f
  else if(mat&&a===12)p.time=f
  else if(mat&&a===13)p.spread=clip((b-64)/63,-1,1)
  else if(mat&&a>=16&&a<=18)p['detune'+(a-14)]=clip((b-64)/63,-1,1)
  else if(a===77)p.sync=b>=64
  else if(a===94)p.legato=b>=64
  else if(a===107||a===108)p.range=Math.round(f*24)
  else if(amen&&a===75)p.ratio=Math.floor(b*7/128)
  else if(a===74||a===75)p[a===74?'oct1':'oct2']=Math.floor(b/32)
  else if(a===8)p.tempo=20+Math.round(260*f)
  else if(a===12)p.detune=clip((b-64)/63,-1,1)
  else{
   const key=({1:'mod',3:'rate',5:'glide',7:'volume',71:'res',72:'release'})[a]
   if(!key)return
   p[key]=f
  }
 }else return
 refresh()
}
function bindMidi(){
 for(const input of midi.inputs.values())input.onmidimessage=midiMessage
 status('MIDI · '+midi.inputs.size+' entrée(s)')
}
for(let i=1;i<=16;i++)$('channel').add(new Option(i,i))
$('channel').onchange=()=>{sustain=false;release()}
$('range').onchange=()=>{p.range=clip(Math.round(+$('range').value),0,24);refresh()}
$('legato').onchange=()=>{p.legato=$('legato').checked;refresh()}
$('midi').onclick=async()=>{
 if(midi){
  midi.onstatechange=null
  for(const input of midi.inputs.values())input.onmidimessage=null
  midi=null;release();press($('midi'),false);status('MIDI déconnecté');return
 }
 try{
  sound();midi=await navigator.requestMIDIAccess()
  midi.onstatechange=bindMidi;bindMidi();press($('midi'),true)
 }catch{status('MIDI indisponible · Essaie Chrome ou Edge sur localhost')}
}
makeKeys()
const startPatch=Number(new URLSearchParams(location.search).get('patch'))
load(presets[startPatch]?startPatch:0)
