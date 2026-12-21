import {sr,tau,clip,sat,seconds,wave} from './oscillator.js'
import {Digital} from './digital.js'
const outputs=['zero','gate','key','velocity','lfo','random','osc1','osc2','mix','hp','att','filter','positive','negative','clock','main','wet','mult','dc','noise','amp','sub','knockEnv','filterEnv']
function wiring(cables){
 const route={mix1:6,mix2:7,mix3:19,filterIn:8,trigger:1,vca:11,tank:20,attIn:18,fTrigger:1,depthIn:0,fm1:0,shapeIn1:0,shapeIn2:0,subPitch:0}
 const sources=[]
 for(const [src,dest] of cables){
  if(dest.startsWith('mult'))sources.push(outputs.indexOf(src))
  else route[dest]=src.startsWith('mult')?17:outputs.indexOf(src)
 }
 for(const input of ['rateIn','syncIn','pitch1','pitch2','pwm','fm','hpIn','envIn','cutIn','ampIn','clockIn','runIn','resetIn'])route[input]??=0
 route.a=sources[0]||0
 route.b=sources[1]||0
 return route
}
class Spring{
 constructor(){
  this.lines=[.0297,.0371,.0411,.0437].map(t=>new Float32Array(Math.round(t*sr)))
  this.pos=new Uint32Array(4)
  this.states=new Float64Array(4)
  this.dispersion=new Float64Array(36)
  this.low=0
 }
 run(input){
  this.low+=.022*(input-this.low)
  let x=input-this.low
  for(let i=0;i<this.dispersion.length;i++){
   const y=this.dispersion[i]-.69*x
   this.dispersion[i]=x+.69*y
   x=y
  }
  let out=0
  for(let i=0;i<4;i++){
   const line=this.lines[i],n=this.pos[i]
   const y=this.states[i]+=.45*(line[n]-this.states[i])
   line[n]=clip(x+y*(.87-i*.016),-8,8)
   this.pos[i]=n+1===line.length?0:n+1
   out+=y
  }
  return out*.31
 }
}
class Voice{
 constructor(){
  this.s=new Float64Array(outputs.length)
  this.s[18]=8
  this.note=this.pitch=48
  this.age=this.p1=this.p2=this.hp=this.env=this.stage=this.kb=this.phase=this.lastSync=0
  this.z1=this.z2=this.z3=this.z4=this.cut=this.fade=this.minimum=0
  this.gate=this.triggered=this.started=false
  this.s[5]=Math.random()*10-5
 }
 on(note,vel,age,legato,accent){
  this.note=note;this.age=age;this.gate=this.started=true
  this.minimum=Math.round(sr*.009)
  this.s[3]=vel*5;this.accent=accent
  if(!legato){
   this.triggered=false
   if(this.digital)this.digital.start()
  }
 }
 tick(p,r,k,clock,noise,external,phase,random){
  const s=this.s
  this.pitch+=(this.note-this.pitch)*k.glide
  const gate=this.gate||this.minimum>0
  if(this.minimum>0)this.minimum--
  s[1]=gate?8:0
  s[2]=(this.pitch-60)/12
  if(this.accent)s[3]*=k.accent
  s[14]=clock;s[19]=noise
  s[17]=(s[r.a]+s[r.b])*(r.b?.5:1)
  s[10]=clip(s[r.attIn]*p.atten,-10,10)
  const sync=s[r.syncIn]>1.2
  if(r.rateIn||r.syncIn){
   this.phase+=clip(k.rate*2**clip(s[r.rateIn],-8,8),0,.45)
   if(this.phase>=1||sync&&!this.lastSync){
    this.phase=sync&&!this.lastSync?0:this.phase-1
    s[5]=noise
   }
  }else{this.phase=phase;s[5]=random}
  this.lastSync=sync
  const t=this.phase
  s[4]=5*(p.lwave===0?Math.sin(tau*t):p.lwave===1?1-2*t:p.lwave===2?2*t-1:t<.5?1:-1)
  const mod=s[4]*p.mod*.2
  const trig=s[r.trigger]>1.2
  if(trig&&!this.triggered)this.stage=1
  if(!trig)this.stage=0
  this.triggered=trig
  if(this.stage===1){
   this.env+=(1.2-this.env)*k.attack
   if(this.env>=1){this.stage=2;this.env=1}
  }else this.env+=this.stage?(p.sustain-this.env)*k.decay:-this.env*k.release
  this.kb+=gate?(1-this.kb)*k.fast:-this.kb*k.release
  s[12]=this.env*8;s[13]=-s[12]
  const pitch=(this.pitch-69+p.bend*p.range+p.fine)/12+mod*p.pitchAmt**2
  if(this.digital)this.digital.tick(p,r,s,pitch,mod)
  else{
   const d1=clip(k.f1*2**clip(pitch+s[r.pitch1],-12,9),.000001,.45)
   const d2=clip(k.f2*2**clip(pitch+s[r.pitch2],-12,9)+s[r.fm]*440/sr,.000001,.45)
   this.p1+=d1;this.p2+=d2
   if(this.p1>=1){
    this.p1--
    if(p.sync)this.p2=this.p1/d1*d2
   }
   if(this.p2>=1)this.p2--
   s[6]=5*wave(this.p1,d1,p.wave1,mod*p.width*.47+s[r.pwm]*.1)
   s[7]=5*wave(this.p2,d2,p.wave2,mod*p.width*.47)
  }
  const sum=s[r.mix1]*p.vol1+s[r.mix2]*p.vol2+s[r.mix3]*p.noise+external+(this.digital?s[21]*p.subLevel:0)
  s[8]=5*sat(clip(sum*.26,-3,3))
  this.hp+=(s[r.hpIn]-this.hp)*k.hp
  s[9]=clip(s[r.hpIn]-this.hp,-10,10)
  const oct=(this.pitch-60)*k.track+(this.digital?s[23]/8:this.env)*(p.env*5+s[r.envIn])+mod*p.cutAmt*5+s[r.cutIn]
  this.cut=clip(k.hz*2**clip(oct,-16,16),8,sr*.4)
  const g=Math.tan(Math.PI*this.cut/sr),a=g/(1+g),b=1-a,a2=a*a
  const fb=b*(this.z4+a*(this.z3+a*(this.z2+a*this.z1)))
  const x=sat(clip((s[r.filterIn]*.22+noise*1e-8-k.q*fb)/(1+k.q*a2*a2),-3,3))
  const y1=b*this.z1+a*x,y2=b*this.z2+a*y1,y3=b*this.z3+a*y2,y4=b*this.z4+a*y3
  this.z1=2*y1-this.z1;this.z2=2*y2-this.z2;this.z3=2*y3-this.z3;this.z4=2*y4-this.z4
  s[11]=5*y4
  const amp=p.vcaMode===0?this.env:p.vcaMode===1?this.kb:r.ampIn?0:1
  this.fade+=(clip(amp+s[r.ampIn]/8,0,1.5)-this.fade)*k.fast
  s[20]=clip(this.fade*s[r.vca],-12,12)
 }
}
class Grandmother extends AudioWorkletProcessor{
 constructor(){
  super()
  this.reset()
  this.port.onmessage=({data})=>{
   if(data.tables)this.tables=data.tables
   if(data.reset)this.reset()
   if(data.p){
    const p=this.p=data.p
    this.r=wiring(data.cables)
    if(p.digital)for(const voice of this.voices){
     voice.digital??=new Digital(this.tables)
     voice.digital.configure(p)
    }
    this.k={
     glide:p.glide?1-Math.exp(-1/(sr*2*p.glide**3)):1,
     f1:440/sr*2**(p.oct1-2),f2:440/sr*2**(p.oct2-1+p.detune*(p.sync?24:7)/12),
     rate:.07*(1300/.07)**p.rate/sr,hp:1-Math.exp(-tau*20*1000**p.high/sr),
     hz:10*2000**p.cutoff,q:p.res*4.55,track:[.5,0,1][p.track]/12,
     accent:1-55/sr,fast:1-Math.exp(-2500/sr),
     attack:1-Math.exp(-1.79/(sr*seconds(p.attack))),decay:1-Math.exp(-6/(sr*seconds(p.decay))),
     release:1-Math.exp(-6/(sr*seconds(p.release)))
    }
    if(!this.voices[0].started&&p.vcaMode===2)this.voices[0].started=true
   }
   if(data.sequence)this.sequence=data.sequence
   if(data.keys){
    this.keys=data.keys
    if(!this.keys.length&&this.auto){this.auto.gate=false;this.auto=null}
   }
   if(data.restart){this.position=0;this.step=-1;this.beat=1;this.tie=false}
   if(data.off!==undefined)for(const v of this.voices)if(v.note===data.off)v.gate=false
   if(data.on!==undefined)this.note(data.on,data.vel)
   if(data.release){for(const v of this.voices){v.gate=false;v.minimum=0}this.auto=null;this.tie=false}
  }
 }
 reset(){
  this.voices=Array.from({length:8},()=>new Voice)
  this.spring=new Spring
  this.keys=[];this.sequence=[];this.auto=this.last=null
  this.age=this.phase=this.dc=this.frame=this.position=this.wet=this.main=this.beat=0
  this.step=-1;this.tie=this.edge=this.rewind=false;this.random=0
 }
 note(n,vel,legato=false,accent=false){
  const voices=this.voices
  let voice=legato?this.auto:null
  if(!voice)voice=voices.find(v=>v.started&&v.note===n)
  if(!voice)voice=voices.find(v=>!v.started)
  if(!voice)voice=voices.reduce((a,b)=>a.gate!==b.gate?(a.gate?b:a):a.age<b.age?a:b)
  if(!legato)voice.pitch=this.last&&(!this.p.legato||this.last.gate)?this.last.pitch:n
  voice.on(n,vel,++this.age,legato,accent)
  this.last=voice
  return voice
 }
 advance(){
  const p=this.p,keys=this.keys
  const len=p.mode?this.sequence.length:keys.length*(p.bank+1)
  if(!len||!keys.length)return
  const span=p.direction===1&&len>1?2*len-2:len
  let i=this.position++%span
  if(i>=len)i=span-i
  if(p.direction===2)i=Math.floor(Math.random()*len)
  this.step=i
  const item=p.mode?this.sequence[i]:keys[i%keys.length]
  const joined=this.tie&&this.auto?.gate
  if(this.auto&&!joined)this.auto.gate=false
  if(item.n==null){if(this.auto)this.auto.gate=false;this.tie=false;return}
  let n=item.n
  if(p.mode)n+=keys[keys.length-1].n-(this.sequence.find(e=>e.n!=null)?.n??n)
  else n+=12*Math.floor(i/keys.length)
  this.auto=this.note(n,p.mode?+!!item.accent:item.vel,joined,!!p.mode)
  this.tie=!!item.tie
 }
 process(inputs,outputs){
  const p=this.p,r=this.r,k=this.k,out=outputs[0][0],input=inputs[0]?.[0]
  if(!p)return true
  let count=0
  for(let i=0;i<out.length;i++){
   const noise=Math.random()*10-5
   this.phase+=k.rate
   if(this.phase>=1){this.phase--;this.random=noise}
   const monitor=this.last||this.voices[0],s=monitor.s
   const enabled=r.runIn?s[r.runIn]>2.5:p.play
   const edge=s[r.clockIn]>2.5,rewind=s[r.resetIn]>2.5
   if(rewind&&!this.rewind){this.position=0;this.beat=1}
   this.rewind=rewind
   this.beat+=p.tempo/(30*sr)
   if(r.clockIn?edge&&!this.edge:this.beat>=1){
    this.beat=0
    if(enabled)this.advance()
   }
   this.edge=edge
   if(this.auto&&(!enabled||!this.tie&&this.beat>.67))this.auto.gate=false
   let dry=0,send=0
   count=0
   for(let j=0;j<8;j++){
    const v=this.voices[j]
    if(!v.started&&!(j===0&&(this.age===0||input)))continue
    if(!v.gate&&!v.minimum&&v.fade<.00001&&v.env<.00001&&v.kb<.00001&&p.vcaMode!==2&&r.trigger===1&&!r.ampIn&&v!==monitor&&r.tank===20){
     v.started=false;continue
    }
    v.s[15]=this.main;v.s[16]=this.wet
    v.tick(p,r,k,this.beat<.5?5:0,noise,j===0&&input?input[i]*5:0,this.phase,this.random)
    if(v.gate||v.fade>.0001)count++
    dry+=v.s[20]
    send+=v.s[r.tank]
   }
   this.wet=this.spring.run(send)
   this.main=clip(dry*(1-p.reverb)+this.wet*p.reverb,-10,10)
   this.dc+=.001*(this.main-this.dc)
   out[i]=.88*sat(clip((this.main-this.dc)*p.volume*.19,-3,3))
  }
  if((this.frame+=out.length)>sr/30){
   const v=this.last||this.voices[0]
    const data={count,cut:v.cut,lfo:v.s[4],beat:this.beat,step:this.step,n:this.auto?.gate?this.auto.note:null,env:v.env}
    if(v.digital&&count)v.digital.meters(data)
    this.port.postMessage(data)
   this.frame=0
  }
  return true
 }
}
registerProcessor('grandmother',Grandmother)
