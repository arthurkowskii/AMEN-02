import {sr,tau,clip,seconds,wave} from './oscillator.js'

function interpolate(frames,level,k,mix,i,u){
 const a=frames[k][level],b=frames[k+1][level]
 const v=a[i]+(a[i+1]-a[i])*u
 return v+mix*(b[i]+(b[i+1]-b[i])*u-v)
}
function sample(bank,t,d,pos,pwm){
 d=Math.max(.000001,Math.abs(d))
 if(!bank){
  const x=pos*4
  if(x>=3)return wave(t,d,2,pwm-(x-3)*.25)
  const n=Math.floor(x)
  const a=n===0?Math.sin(tau*t):wave(t,d,n-1,pwm)
  return a+(x-n)*(wave(t,d,n,pwm)-a)
 }
 const level=d<.014?5:d<.028?4:d<.056?3:d<.112?2:d<.224?1:0
 const x=pos*8,k=Math.min(7,Math.floor(x)),i=Math.floor(t*1024),u=t*1024-i
 const v=interpolate(bank,level,k,x-k,i,u)
 const fade=(d*(1<<level)-.392)/.056
 if(!level||fade<=0)return v
 return v+(interpolate(bank,level-1,k,x-k,i,u)-v)*fade
}
export class Digital{
 constructor(tables){
  this.tables=tables
  this.sub=this.knock=this.env=this.p1=this.p2=this.pos=0
  this.trace1=new Float32Array(4096)
  this.trace2=new Float32Array(4096)
 }
 configure(p){
  this.base=440/sr*2**(p.oct1-2+p.tune*7/12)
  this.ratio=[.5,1,2,3,4,5,7][p.ratio]*2**(p.detune*(p.sync?24:7)/12)
  this.bank1=this.tables[p.wave1-1]
  this.bank2=this.tables[p.wave2-1]
  this.fall=Math.exp(-5/(sr*.005*200**p.fall))
  this.attack=1-Math.exp(-1.79/(sr*seconds(p.fAttack)))
  this.decay=1-Math.exp(-6/(sr*seconds(p.fDecay)))
  this.release=1-Math.exp(-6/(sr*seconds(p.fRelease)))
 }
 start(){
  this.knock=1
  this.trigger=false
 }
 tick(p,r,s,pitch,mod){
  const gate=s[r.fTrigger]>1.2
  if(gate&&!this.trigger)this.rising=true
  this.trigger=gate
  if(!gate)this.env*=1-this.release
  else if(this.rising){
   this.env+=(1.2-this.env)*this.attack
   if(this.env>=1){this.env=1;this.rising=false}
  }else this.env+=(p.fSustain-this.env)*this.decay
  s[23]=8*this.env
  s[22]=5*this.knock
  const base=this.base*2**pitch
  this.sub+=Math.min(.45,base*.5*2**clip(4*p.knock*this.knock+s[r.subPitch],-12,9))
  if(this.sub>=1)this.sub--
  s[21]=5*Math.sin(tau*this.sub)
  this.knock*=this.fall
  if(this.knock<.00001)this.knock=0
  this.f1=base*2**clip(s[r.pitch1],-12,9)
  this.f2=base*this.ratio*2**clip(s[r.pitch2],-12,9)
  const index=clip(p.index1+p.depth*s[r.depthIn]/5)
  const d1=clip(this.f1*(1+1.6*index*s[r.fm1]),-.45,.45)
  const d2=clip(this.f2*(1+1.6*p.index2*s[r.fm]),-.45,.45)
  this.p1+=d1;this.p2+=d2
  if(this.p1>=1||this.p1<0){
   const offset=this.p1>=1?this.p1-1:this.p1
   if(p.sync)this.p2=offset/d1*d2
   this.p1-=Math.floor(this.p1)
  }
  this.p2-=Math.floor(this.p2)
  this.shape1=clip(p.shape1+s[r.shapeIn1]*.1)
  this.shape2=clip(p.shape2+s[r.shapeIn2]*.1)
  const pwm=mod*p.width*.47
  const a=sample(this.bank1,this.p1,d1,this.shape1,pwm)
  const b=sample(this.bank2,this.p2,d2,this.shape2,pwm+s[r.pwm]*.1)
  s[6]=5*a;s[7]=5*b
  this.trace1[this.pos]=a;this.trace2[this.pos]=b
  this.pos=(this.pos+1)&4095
 }
 meters(data){
  for(let i=1;i<=2;i++){
   const f=this['f'+i],trace=this['trace'+i],period=Math.min(2047,1/f)
   const phase=i===1?this.p1:this.p2
   const start=this.pos-1-period*(phase+1)
   data['trace'+i]=Float32Array.from({length:192},(_,n)=>trace[Math.round(start+n*period/191)&4095])
   data['hz'+i]=f*sr
   data['shape'+i]=this['shape'+i]
  }
 }
}
