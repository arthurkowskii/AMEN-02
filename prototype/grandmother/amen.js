let amenTables
const banks=['Classic','Reed','Glass','Vox']
function amenSettings(settings,patches){
 document.documentElement.classList.add('amen')
 document.title='AMEN 02 · Polyphonic'
 const css=document.createElement('link')
 css.rel='stylesheet';css.href='amen.css';document.head.append(css)
 $('plate').querySelector('strong').innerHTML='AMEN <span>02</span>'
 $('plate').querySelector('small').innerHTML='WAVETABLE<br>LINEAR FM'
 amenTables=makeTables()
 Object.assign(settings,{
  digital:true,wave1:0,wave2:0,shape1:.46,shape2:.25,tune:0,ratio:1,detune:.006,
  index1:0,index2:0,depth:.5,subLevel:.48,knock:.22,fall:.45,vol1:.65,vol2:.24,
  attack:.04,decay:.68,sustain:.78,release:.42,cutoff:.41,env:.48,res:.22,reverb:.03,
  fAttack:.03,fDecay:.61,fSustain:.19,fRelease:.5
 })
 const strike={shape1:.2,shape2:0,ratio:4,detune:0,vol2:0,depth:.83,fall:.57,cutoff:.53,env:.65}
 patches.splice(0,patches.length,
  ['Basse chaude',{},[]],
  ['Impact · Knock FM',strike,[['osc2','fm1'],['knockEnv','depthIn']]],
  ['Métal · FM tenue',{...strike,index1:.55,ratio:3,detune:.29,subLevel:0,reverb:.18},[['osc2','fm1']]],
  ['Voyelles · LFO',{wave1:3,shape1:.5,vol2:0,rate:.21,env:.16,cutoff:.72,reverb:.17},[['lfo','shapeIn1']]],
  ['Verre · Knock',{wave1:2,shape1:.02,vol2:0,fall:.81,knock:0,subLevel:0,cutoff:.73,reverb:.32},[['knockEnv','shapeIn1']]],
  ['Anches · Duo',{wave1:1,wave2:1,shape1:.19,shape2:.46,detune:-.014,vol2:.52,attack:.51,release:.72,subLevel:.1,reverb:.23,cutoff:.62},[['filterEnv','shapeIn1']]],
  ['SUB · Chute',{vol1:0,vol2:0,subLevel:.91,knock:.76,fall:.52,sustain:0,decay:.83,cutoff:.63,reverb:0},[]],
  ['FM · Sens Moog',{vol1:0,vol2:.72,shape1:0,shape2:.06,index2:.36,ratio:0,detune:0,subLevel:0,cutoff:.72},[['osc1','fm']]]
 )
}
function makeTables(){
 const size=1024
 const sine=Array.from({length:32},(_,h)=>Float32Array.from({length:size},(_,i)=>Math.sin((h+1)*i*2*Math.PI/size)))
 return [1,2,3].map(bank=>Array.from({length:9},(_,frame)=>{
  const t=frame/8,levels=[],data=new Float32Array(size+1)
  let peak=0
  for(let n=1;n<=32;n++){
   const bell=(center,width)=>Math.exp(-.5*((n-center)/width)**2)
   const gain=bank===1?(n%2?1:.12*t)*t**((n-1)/5)/n**.68:
    bank===2?(n===1?1:t*(bell(3+17*t,.8)+.52*bell(6+24*t,1.3))):
    (n===1?.63:bell(2+6*t,1.25)+.6*bell(19-9*t,1.7)+.21*bell(23,2))
   for(let i=0;i<size;i++)data[i]+=gain*sine[n-1][i]
   if((n&(n-1))===0){
    data[size]=data[0]
    for(let i=0;i<size;i++)peak=Math.max(peak,Math.abs(data[i]))
    levels.push(data.slice())
   }
  }
  return levels.map(level=>level.map(v=>v/peak))
 }))
}
function buildAmen(){
 const panel=$('panel')
 for(const section of panel.children)section.classList.add('lower')
 const filterEnv=moduleAt('FILTER ENV',910,260)
 filterEnv.classList.add('lower')
 panel.querySelector('[data-name="ENVELOPE"] h2').textContent='AMP ENV'
 panel.querySelector('[data-name="ENVELOPE"]').dataset.name='AMP ENV'
 formats.fAttack=formats.attack;formats.fDecay=formats.decay;formats.fRelease=formats.release
 formats.fall=x=>duration(.005*200**x)
 formats.knock=x=>'+'+Math.round(x*48)+' st'
 formats.tune=x=>signed(+(x*7).toFixed(2))+' st'
 jack(filterEnv,'fTrigger',62,80,'TRIGGER IN')
 jack(filterEnv,'filterEnv',190,80,'ENV OUT','out')
 dial(filterEnv,'fAttack',62,194,'ATTACK')
 dial(filterEnv,'fDecay',62,312,'DECAY')
 dial(filterEnv,'fRelease',62,430,'RELEASE')
 dial(filterEnv,'fSustain',190,316,'SUSTAIN',{type:'fader'})
 for(let i=1;i<=2;i++){
  const osc=moduleAt('OSC '+i,(i-1)*390,390,'source',0,338)
  jack(osc,'pitch'+i,38,57,'PITCH IN')
  jack(osc,'shapeIn'+i,115,57,'SHAPE IN')
  jack(osc,i===1?'fm1':'fm',192,57,'FM IN')
  jack(osc,i===1?'depthIn':'pwm',269,57,i===1?'FM AMT IN':'PWM IN')
  jack(osc,'osc'+i,346,57,'WAVE OUT','out')
  dial(osc,'wave'+i,63,149,'BANK',{choices:banks})
  dial(osc,'shape'+i,192,149,'SHAPE')
  dial(osc,'index'+i,321,149,'FM AMT')
  if(i===1){
   dial(osc,'oct1',63,269,'OCTAVE',{choices:['32′','16′','8′','4′']})
   dial(osc,'tune',192,269,'TUNE',{min:-1})
   dial(osc,'depth',321,269,'FM CV',{min:-1})
  }else{
   dial(osc,'ratio',63,269,'RATIO',{choices:['½','1','2','3','4','5','7']})
   dial(osc,'detune',192,269,'DETUNE',{min:-1})
   cap(osc,'sync',321,269,'SYNC 1 → 2','#ff8045').onclick=()=>{p.sync=!p.sync;refresh()}
  }
 }
 const sub=moduleAt('SUB  /  KNOCK',780,390,'source knock',0,338)
 jack(sub,'subPitch',62,57,'PITCH IN')
 jack(sub,'sub',191,57,'SUB OUT','out')
 jack(sub,'knockEnv',320,57,'KNOCK OUT','out')
 dial(sub,'subLevel',62,149,'SUB LEVEL')
 dial(sub,'knock',191,149,'KNOCK')
 dial(sub,'fall',320,149,'DECAY')
 const graph=position(create(sub,'div','display curve'),191,274)
 graph.innerHTML='<svg viewBox="0 0 320 66"><path id="curve"/></svg><b id="fallTime"></b>'
 const scope=moduleAt('OSCILLOSCOPE',1170,390,'source monitor',0,338)
 for(let i=1;i<=2;i++){
  const el=position(create(scope,'div','display trace'),191,102+(i-1)*146)
  el.innerHTML=`<div><b id="bank${i}"></b><span id="freq${i}"></span></div><svg viewBox="0 0 320 76"><path id="trace${i}"/></svg>`
 }
}
function trace(id,count,value){
 let path=''
 for(let i=0;i<count;i++)path+=(i?'L':'M')+(320*i/(count-1)).toFixed(1)+' '+value(i).toFixed(1)
 $(id).setAttribute('d',path)
}
function amenDisplay(){
 const time=.005*200**p.fall
 const windowSize=time<=.05?.05:time<=.25?.25:1
 $('fallTime').textContent='KNOCK   /   '+duration(windowSize/10)+' / DIV'
 trace('curve',120,i=>62-56*Math.exp(-5*i/119*windowSize/time))
 for(let i=1;i<=2;i++){
  const bank=p['wave'+i],pos=p['shape'+i]
  const names=['Sine','Tri','Saw','Square','Pulse']
  const x=pos*4,j=Math.floor(x)
  const name=bank?banks[bank]:names[j]+(x>j?' › '+names[j+1]:'')
  $('bank'+i).textContent=`0${i} / ${name}`
  $('freq'+i).textContent=Math.round(pos*100)+' %'
  trace('trace'+i,256,n=>{
   const t=n/255
   if(bank){
    const table=amenTables[bank-1],k=Math.min(7,Math.floor(pos*8)),a=Math.round(t*1024)
    return 38-33*(table[k][5][a]*(1-(pos*8-k))+table[k+1][5][a]*(pos*8-k))
   }
   const waves=[Math.sin(2*Math.PI*t),1-4*Math.abs(t-.5),2*t-1,t<.5?1:-1]
   return 38-33*(j>=3?(t<.5-(x-3)*.25?1:-1):waves[j]+(waves[j+1]-waves[j])*(x-j))
  })
 }
}
function amenMeters(data){
 if(!data.count)return
 for(let i=1;i<=2;i++){
  $('freq'+i).textContent=hz(data['hz'+i])+'  /  '+Math.round(data['shape'+i]*100)+' %'
  const samples=data['trace'+i]
  trace('trace'+i,samples.length,n=>38-33*samples[n])
 }
}
