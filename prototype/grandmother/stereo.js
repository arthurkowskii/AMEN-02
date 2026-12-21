import {sr,tau,clip,sat,seconds,wave} from './oscillator.js'

function patch(cables,p){
 const route={noiseIn:'noiseOut',filter1:'mix',filter2:p.filterMode?'mix':'vcf1',fTrig:'trigger',aTrig:'trigger',delay1:'left',delay2:'right'}
 const buses={multA:[],multB:[]}
 const bus=key=>key.startsWith('mult')?key.slice(0,5):key
 let joined=false
 for(const [a,b] of cables){
  const source=bus(a),dest=bus(b)
  if(buses[dest]){
   if(buses[source])joined=true
   else buses[dest].push(source)
  }else route[dest]=source
 }
 if(joined)buses.multA=buses.multB=[...buses.multA,...buses.multB]
 for(const input of ['arpRate','syncIn','rateIn','auxRate','cut1','envIn','clockIn','runIn','resetIn','delayClock','time1','time2','fb1','mixIn','amp1','amp2'])route[input]??='zero'
 route.cut2??=route.cut1
 route.fb2??=route.fb1
 route.vca1??=p.filterMode===1?'vcf1':'sum'
 route.vca2??=p.filterMode===1?'vcf2':'sum'
 route.cascade=!cables.some(c=>c[0]==='att1')
 for(let i=1;i<=3;i++){
  route['attIn'+i]??='dc'
  route['cv'+i]??='zero'
 }
 route.osc=[]
 for(let i=1;i<=4;i++){
  route['pitch'+i]??=route['pitch'+(i-1)]||'zero'
  const sync=p.sync&&p['sync'+i]&&i>1
  route.osc.push({
   pitch:route['pitch'+i],pwm:route['pwm'+i]||'zero',fm:route['fm'+i]||'zero',
   wave:p['wave'+i],out:'osc'+i,mix:route['mix'+i]||'osc'+i,level:p['vol'+i],sync,
   mod:p.assign===1||p.assign===0&&i%2===1||p.assign===2&&i%2===0,
   freq:440/sr*2**(p['oct'+i]-1+(p['detune'+i]||0)*(sync?24:7)/12)
  })
 }
 for(const id of ['multA','multB']){
  route[id+'1']=buses[id][0]||'zero';route[id+'2']=buses[id][1]||'zero'
 }
 return route
}
class Envelope{
 constructor(){this.value=0;this.gate=false;this.attacking=false}
 configure(a,d,s,r){
  this.a=1-Math.exp(-1.79/(sr*seconds(a)))
  this.d=1-Math.exp(-6/(sr*seconds(d)))
  this.s=s
  this.r=1-Math.exp(-6/(sr*seconds(r)))
 }
 tick(gate,retrigger){
  if(gate&&(!this.gate||retrigger))this.attacking=true
  this.gate=gate
  if(!gate){
   this.value*=1-this.r
   if(this.value<.00005)this.value=0
  }else if(this.attacking){
   this.value+=(1.2-this.value)*this.a
   if(this.value>=1){this.value=1;this.attacking=false}
  }else this.value+=(this.s-this.value)*this.d
  return this.value
 }
}
class Ladder{
 constructor(){this.z=new Float64Array(4)}
 tick(input,freq,res,hp){
  const z=this.z,g=Math.tan(Math.PI*freq/sr),b=1/(1+g),a=hp?b:g*b
  const q=4.55*res
  const feedback=(hp?-b:b)*(z[3]+a*(z[2]+a*(z[1]+a*z[0])))
  let x=sat(clip((input*.23-q*feedback)/(1+q*a*a*a*a),-3,3))
  for(let i=0;i<4;i++){
   const y=(x-z[i])*b
   const v=y*g
   x=hp?y:z[i]+v
   z[i]+=2*v
  }
  return 5*x
 }
}
class Echo{
 constructor(){
  this.buf=new Float32Array(Math.ceil(sr*2)+2)
  this.pos=this.time=this.low=this.dc=0
 }
 run(input,time,feedback,returnSignal){
  const buf=this.buf
  time=sr*clip(time,.005,2)
  if(!this.time)this.time=time
  this.time+=(time-this.time)*.002
  let index=this.pos-this.time
  if(index<0)index+=buf.length
  const i=Math.floor(index),t=index-i
  const y=buf[i]*(1-t)+buf[(i+1)%buf.length]*t
  this.low+=.41*(y-this.low)
  this.dc+=.004*(this.low-this.dc)
  buf[this.pos]=6*sat(clip((input+returnSignal*clip(feedback,0,1.35))/6,-3,3))
  this.pos=(this.pos+1)%buf.length
  return this.low-this.dc
 }
}
class Matriarch extends AudioWorkletProcessor{
 constructor(){
  super()
  this.reset()
  this.port.onmessage=({data})=>this.receive(data)
 }
 reset(){
  this.s={zero:0,dc:8,osc1:0,osc2:0,osc3:0,osc4:0,vcf1:0,vcf2:0,mix:0,multA:0,multB:0,
   fEnd:5,aEnd:5,aEnv:0,fEnv:0,gate:0,key:0,velocity:0,random:0,lfo:0,noiseOut:0,tri:0,square:0,
   att1:0,att2:0,att3:0,clock:0,kbGate:0,kbVel:0,kbCV:0,pressure:0,wheel:0,expression:0,
   wet1:0,wet2:0,main1:0,main2:0,left:0,right:0,sum:0,trigger:0}
  this.filterEnv=new Envelope;this.ampEnv=new Envelope
  this.one=new Ladder;this.two=new Ladder
  this.delay1=new Echo;this.delay2=new Echo
  this.osc=Array.from({length:4},()=>({note:48,pitch:48,phase:0,level:0}))
  this.keys=[];this.sequence=[];this.active=[];this.auto=[];this.slots=[]
  this.mask=1;this.note=48;this.step=-1
  this.gate=this.retrigger=this.edge=this.rewind=this.sync=this.tie=this.delayEdge=false
  this.phase=this.aux=this.stair=this.previous=this.beat=this.frame=this.clock=this.stepCount=0
  this.cut1=this.cut2=this.delayPhase=this.delayTicks=this.delayPeriod=this.repeat=this.minGate=0
  this.dc1=this.dc2=this.amp1=this.amp2=0
 }
 receive(data){
  if(data.reset)this.reset()
  if(data.release){this.allocate([]);this.auto=[];this.minGate=0;this.tie=false}
  if(data.p){
   const previous=this.p
   const p=this.p=data.p
   this.r=patch(data.cables,p)
   this.filterEnv.configure(p.fAttack,p.fDecay,p.fSustain,p.fRelease)
   this.ampEnv.configure(p.attack,p.decay,p.sustain,p.release)
   this.rate=.07*(1300/.07)**p.rate/sr
   this.auxRate=.07*(520/.07)**p.aux/sr
   this.hz=10*2000**p.cutoff
   this.glide=p.glide?1-Math.exp(-1/(sr*2*p.glide**3)):1
   this.baseTime=.035*(780/35)**p.time
   this.division=[.125,.25,1/3,.5,.75,1,1.5,2][Math.round(7*p.time)]
   const s=this.s
   s.pressure=p.pressure*5;s.expression=p.expression*8;s.wheel=p.mod*5
   if(previous?.voices!==p.voices){this.slots=[];this.allocate(this.active)}
  }
  if(data.sequence)this.sequence=data.sequence
  if(data.keys){
   this.keys=data.keys
   const last=this.keys.at(-1),s=this.s
   s.kbGate=last?5:0
   if(last){s.kbCV=(last.n-60)/12;s.kbVel=last.vel*5}
   if(!this.isAuto())this.allocate(this.keys.map(k=>k.n))
   else if(!last){this.allocate([]);this.auto=[];this.tie=false}
  }
  if(data.restart){this.stepCount=0;this.step=-1;this.beat=1;this.tie=false}
 }
 isAuto(){return this.p.play||this.r.runIn!=='zero'}
 allocate(notes,force=false){
  const capacity=1<<this.p.voices,width=4/capacity
  const selected=notes.slice(-capacity)
  const was=this.gate
  this.gate=!!selected.length
  if(!this.gate){
   this.slots=[];this.active=[];this.s.gate=0;return
  }
  const added=notes.some(n=>!this.active.includes(n))
  this.active=notes
  this.note=selected.at(-1)
  if(!was||force||added&&this.p.multi){this.retrigger=true;this.minGate=Math.round(sr*.007)}
  this.slots=this.slots.map(n=>selected.includes(n)?n:null)
  for(const n of selected)if(!this.slots.includes(n)){
   const free=this.slots.indexOf(null)
   if(free<0)this.slots.push(n)
   else this.slots[free]=n
  }
  this.mask=0
  for(let i=0;i<4;i++){
   const n=this.slots[Math.floor(i/width)]
   if(n==null)continue
   this.mask|=1<<i
   this.osc[i].note=n
   if(!was&&this.p.legato)this.osc[i].pitch=n
  }
 }
 advance(){
  const p=this.p,keys=this.keys,seq=this.sequence
  const len=p.mode?seq.length:keys.length*(p.bank+1)
  if(!len||!keys.length){this.allocate([]);this.auto=[];return}
  const span=p.direction===1&&len>1?2*len-2:len
  let i=this.stepCount++%span
  if(i>=len)i=span-i
  if(p.direction===2)i=Math.floor(Math.random()*len)
  this.step=i
  const item=p.mode?seq[i]:keys[i%keys.length]
  if(p.mode){
   const base=seq.find(e=>e.chord.length)?.chord[0]??48
   this.auto=item.chord.map(n=>n+keys.at(-1).n-base)
  }else this.auto=[item.n+12*Math.floor(i/keys.length)]
  this.repeat=item.ratchet||1
  this.part=0
  this.allocate(this.auto,!this.tie)
  this.tie=!!item.tie
  this.s.gate=this.gate?5:0
  if(this.gate){this.s.velocity=item.vel*5;this.s.key=(this.note-60)/12}
 }
 timing(){
  const p=this.p,s=this.s,r=this.r
  const running=r.runIn==='zero'?p.play:s[r.runIn]>3.6
  const edge=s[r.clockIn]>3.6,reset=s[r.resetIn]>2.5
  if(reset){this.stepCount=0;if(!this.rewind)this.beat=1}
  this.rewind=reset
  this.beat+=p.tempo/(30*sr)*(r.arpRate==='zero'?1:2**clip(s[r.arpRate],-4,4))
  if(r.clockIn==='zero'?this.beat>=1:edge&&!this.edge){
   this.beat=0
   this.stair=5*(1-4*Math.abs(this.phase-.5))
   if(running)this.advance()
  }
  this.edge=edge
  s.clock=running&&this.beat<.5?5:0
  if(!running&&this.auto.length){this.auto=[];this.allocate([])}
  if(running&&this.auto.length){
   const t=this.beat*this.repeat
   if(t>=this.part+1&&this.part+1<this.repeat){
    this.part++;this.allocate(this.auto,true);s.gate=5
   }
   if(t-this.part>.68&&(!this.tie||this.part<this.repeat-1)&&this.gate)this.allocate([])
  }
 }
 modulation(noise){
  const s=this.s,p=this.p,r=this.r
  s.noiseOut=noise
  s.multA=.5*(s[r.multA1]+s[r.multA2])*(r.multA2==='zero'?2:1)
  s.multB=.5*(s[r.multB1]+s[r.multB2])*(r.multB2==='zero'?2:1)
  const sync=s[r.syncIn]>2.5
  this.phase+=clip(this.rate*2**clip(s[r.rateIn],-8,8),0,.45)
  if(this.phase>=1||sync&&!this.sync){
   this.phase=sync&&!this.sync?0:this.phase-1
   this.previous=s.random;s.random=noise
  }
  this.sync=sync
  const t=this.phase
  s.lfo=p.lwave===0?5*Math.sin(tau*t):p.lwave===1?5-10*t:p.lwave===2?10*t-5:p.lwave===3?t<.5?5:-5:p.lwave===4?this.stair:clip(this.previous+(s.random-this.previous)*t*t*(3-2*t),-5,5)
  this.aux+=Math.min(620/sr,this.auxRate*2**clip(s[r.auxRate],-8,8))
  if(this.aux>=1)this.aux--
  s.tri=5*(1-4*Math.abs(this.aux-.5));s.square=this.aux<.5?5:-5
  s.att1=clip(s[r.attIn1]*clip(p.atten1+s[r.cv1]/8,-1,1),-8,8)
  s.att2=clip(s[r.attIn2]*clip(p.atten2+s[r.cv2]/8,-1,1)+(r.cascade?s.att1:0),-8,8)
  s.att3=clip(s[r.attIn3]*clip(p.atten3+s[r.cv3]/8,-1,1),-8,8)
  s.trigger=this.gate||this.minGate>0?8:0
  if(this.minGate>0)this.minGate--
  s.fEnv=this.filterEnv.tick(s[r.fTrig]>2.3,this.retrigger&&r.fTrig==='trigger')*8
  s.aEnv=this.ampEnv.tick(s[r.aTrig]>2.3,this.retrigger&&r.aTrig==='trigger')*8
  this.retrigger=false
  s.fEnd=s.fEnv===0?5:0;s.aEnd=s.aEnv===0?5:0
 }
 mixer(mod,ext){
  const p=this.p,s=this.s,r=this.r
  let mix=ext+s[r.noiseIn]*p.noise,reset=-1
  const bend=p.bend*p.range+p.fine
  for(let i=0;i<4;i++){
   const o=this.osc[i],v=r.osc[i]
   o.pitch+=(o.note-o.pitch)*this.glide
   const oct=(o.pitch-69+bend)/12+s[v.pitch]+(v.mod?mod*p.pitchAmt**2:0)
   const d=clip(v.freq*2**clip(oct,-12,9)+s[v.fm]*440/sr,.000001,.45)
   o.phase+=d
   if(v.sync&&reset>=0)o.phase=reset*d
   if(o.phase>=1){o.phase--;reset=o.phase/d}
   else reset=-1
   s[v.out]=5*wave(o.phase,d,v.wave,mod*p.width*.47+s[v.pwm]*.1)
   const active=p.voices===0||this.mask&1<<i
   o.level+=((active?v.level:0)-o.level)*.035
   mix+=s[v.mix]*o.level
  }
  s.mix=5*sat(clip(mix*.245,-3,3))
 }
 filters(mod,noise){
  const p=this.p,s=this.s,r=this.r
  const oct=(this.note-60)*p.track/12+s.fEnv/8*(p.env*5+s[r.envIn])+5*p.cutAmt*mod
  this.cut1=clip(this.hz*2**clip(oct+s[r.cut1]+5*p.spacing,-16,16),8,sr*.4)
  this.cut2=clip(this.hz*2**clip(oct+s[r.cut2],-16,16),8,sr*.4)
  s.vcf1=this.one.tick(s[r.filter1]+noise*1e-8,this.cut1,p.res1,p.filterMode!==1)
  s.vcf2=this.two.tick(s[r.filter2]+noise*1e-8,this.cut2,p.res2,false)
  s.sum=p.filterMode===0?s.vcf2:(s.vcf1+s.vcf2)*.65
  const env=p.vcaMode===1?s.fEnv:s.aEnv
  const left=p.vcaMode===2?(r.amp1==='zero'?8:0):env
  const right=p.vcaMode===2?(r.amp2==='zero'?8:0):s.aEnv
  this.amp1+=(clip((left+s[r.amp1])/8)-this.amp1)*.056
  this.amp2+=(clip((right+s[r.amp2])/8)-this.amp2)*.056
  s.left=s[r.vca1]*this.amp1;s.right=s[r.vca2]*this.amp2
 }
 echo(){
  const p=this.p,s=this.s,r=this.r
  const pulse=s[r.delayClock]>3.6
  this.delayTicks++
  if(pulse&&!this.delayEdge){
   if(this.delayTicks>sr*.01)this.delayPeriod=this.delayTicks/sr
   this.delayTicks=0
  }
  this.delayEdge=pulse
  const period=r.delayClock!=='zero'&&this.delayPeriod?this.delayPeriod:60/(p.tapBpm||p.tempo)
  const time=p.delaySync?period*this.division:this.baseTime
  this.delayPhase+=1/(time*sr)
  if(this.delayPhase>=1)this.delayPhase--
  const t1=time*2**clip(p.spread*1.5+s[r.time1]*.4,-5,5)
  const t2=time*2**clip(s[r.time2]*.4,-5,5)
  const feedback=p.feedback*1.32
  const l=s.wet1,h=s.wet2
  s.wet1=this.delay1.run(p.pong?(s[r.delay1]+s[r.delay2])*.5:s[r.delay1],t1,feedback+s[r.fb1]/5,p.pong?h:l)
  s.wet2=this.delay2.run(p.pong?0:s[r.delay2],t2,feedback+s[r.fb2]/5,p.pong?l:h)
  const mix=clip(p.delayMix+s[r.mixIn]/5)
  s.main1=clip(s.left*(1-mix)+s.wet1*mix,-10,10)
  s.main2=clip(s.right*(1-mix)+s.wet2*mix,-10,10)
 }
 process(inputs,outputs){
  if(!this.p)return true
  const [left,right]=outputs[0],input=inputs[0]?.[0],s=this.s,p=this.p
  for(let i=0;i<left.length;i++){
   const noise=Math.random()*16-8
   this.timing()
   this.modulation(noise)
   const mod=s.lfo*.2*p.mod
   this.mixer(mod,input?input[i]*5:0)
   this.filters(mod,noise)
   this.echo()
   this.dc1+=.001*(s.main1-this.dc1);this.dc2+=.001*(s.main2-this.dc2)
   left[i]=.88*sat(clip((s.main1-this.dc1)*p.volume*.24,-3,3))
   right[i]=.88*sat(clip((s.main2-this.dc2)*p.volume*.24,-3,3))
  }
  if((this.frame+=left.length)>=sr/30){
   this.frame=0
   this.port.postMessage({mask:this.gate||this.amp1>.001||this.amp2>.001?this.mask:0,cut:this.cut1,cut2:this.cut2,
    beat:this.beat,step:this.step,n:this.gate&&this.auto.length?this.auto:null,lfo:s.lfo,aux:s.tri,delay:this.delayPhase<.22})
  }
  return true
 }
}
registerProcessor('matriarch',Matriarch)
