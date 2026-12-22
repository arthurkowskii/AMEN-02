function AMEN_DSP(){
'use strict'
const sr=sampleRate, TAU=Math.PI*2
const P=DEF.p, D=DEF.d, S=DEF.s, DR=DEF.destRanges, DV=DEF.destVoice
const VOICES=8
const clamp01=x=>x<0?0:x>1?1:x
const clip=(x,a,b)=>x<a?a:x>b?b:x
const envTime=x=>.0005*16000**x
const lfoRate=x=>.03*(40/.03)**x
const delaySec=x=>.02*60**x
const subDecaySec=x=>.01*120**x
const sampleToneHz=x=>100*160**x
const fold=x=>{const m=((x+1)%4+4)%4;return (m>2?4-m:m)-1}

class Voice{
 constructor(){
  this.active=false;this.gate=false;this.note=60;this.vel=.8;this.age=0
  this.amp={v:0,stage:0};this.fen={v:0,stage:0}
  this.knock=0;this.ph1=0;this.ph2=0;this.phS=0
  this.smpPos=0;this.smpDone=false
  this.o1=0;this.o2=0;this.sub=0;this.sample=0
  this.noiseLp=0;this.smpLp=0
  this.st=new Float64Array(8)
  this.aA=1;this.aD=1;this.aR=1;this.fA=1;this.fD=1;this.fR=1
  this.ampS=0;this.filtS=0;this.knockK=0;this.toneK=1
 }
 reset(){
  this.amp.v=0;this.amp.stage=0;this.fen.v=0;this.fen.stage=0
  this.knock=0;this.ph1=0;this.ph2=0;this.phS=0
  this.smpPos=0;this.smpDone=false
  this.o1=0;this.o2=0;this.sub=0;this.sample=0
  this.noiseLp=0;this.smpLp=0;this.st.fill(0)
 }
}
class Reverb{
 constructor(){
  const sc=sr/44100
  this.cL=[1116,1188,1277,1356].map(n=>new Float32Array(Math.max(2,Math.round(n*sc))))
  this.cR=[1116,1188,1277,1356].map(n=>new Float32Array(Math.max(2,Math.round((n+23)*sc))))
  this.aL=[556,441].map(n=>new Float32Array(Math.max(2,Math.round(n*sc))))
  this.aR=[556,441].map(n=>new Float32Array(Math.max(2,Math.round((n+23)*sc))))
  this.iCL=new Int32Array(4);this.iCR=new Int32Array(4);this.iAL=new Int32Array(2);this.iAR=new Int32Array(2)
  this.fL=new Float64Array(4);this.fR=new Float64Array(4)
  this.outL=0;this.outR=0
 }
 clear(){
  for(const b of this.cL)b.fill(0)
  for(const b of this.cR)b.fill(0)
  for(const b of this.aL)b.fill(0)
  for(const b of this.aR)b.fill(0)
  this.fL.fill(0);this.fR.fill(0)
 }
 process(inL,inR,fb,damp){
  const d1=damp*.4,d2=1-d1
  let oL=0,oR=0
  for(let i=0;i<4;i++){
   const bl=this.cL[i];let il=this.iCL[i];const yL=bl[il]
   this.fL[i]=yL*d2+this.fL[i]*d1
   bl[il]=inL+this.fL[i]*fb
   il++;if(il>=bl.length)il=0;this.iCL[i]=il;oL+=yL
   const br=this.cR[i];let ir=this.iCR[i];const yR=br[ir]
   this.fR[i]=yR*d2+this.fR[i]*d1
   br[ir]=inR+this.fR[i]*fb
   ir++;if(ir>=br.length)ir=0;this.iCR[i]=ir;oR+=yR
  }
  oL*=.25;oR*=.25
  for(let i=0;i<2;i++){
   const bl=this.aL[i];let il=this.iAL[i];const bo=bl[il],inp=oL
   bl[il]=inp+bo*.5;il++;if(il>=bl.length)il=0;this.iAL[i]=il;oL=bo-inp
   const br=this.aR[i];let ir=this.iAR[i];const boR=br[ir],inpR=oR
   br[ir]=inpR+boR*.5;ir++;if(ir>=br.length)ir=0;this.iAR[i]=ir;oR=boR-inpR
  }
  this.outL=oL;this.outR=oR
 }
}
function svf(x,st,o1,o2,a1,a2,a3,k,type){
 const ic1=st[o1],ic2=st[o2],v3=x-ic2
 const v1=a1*ic1+a2*v3,v2=ic2+a2*ic1+a3*v3
 let n1=2*v1-ic1,n2=2*v2-ic2
 if(n1>12)n1=12;else if(n1<-12)n1=-12
 if(n2>12)n2=12;else if(n2<-12)n2=-12
 st[o1]=n1;st[o2]=n2
 return type===0?v2:type===1?v1*k:x-k*v1-v2
}

class AmenProcessor extends AudioWorkletProcessor{
 constructor(){
  super()
  this.tables=null;this.sample=null;this.sampleLen=0
  this.p=new Float64Array(DEF.paramCount)
  this.macrosTarget=[0,0,0,0];this.macrosCur=[0,0,0,0]
  this.macroK=1-Math.exp(-1/(sr*.008))
  this.macroCables=[[],[],[],[]];this.matrixCables=[]
  this.matrixZ=new Float64Array(16);this.macroZ=[new Float64Array(4),new Float64Array(4),new Float64Array(4),new Float64Array(4)]
  this.gmods=new Float64Array(DEF.destCount);this.vmods=new Float64Array(DEF.destCount)
  this.voices=Array.from({length:VOICES},()=>new Voice())
  this.age=0
  this.lfoPhase=[0,0];this.lfoVal=[0,0];this.lfoSH=[0,0];this.random=0
  this.dL=new Float32Array(Math.ceil(sr*1.35)+4);this.dR=new Float32Array(Math.ceil(sr*1.35)+4)
  this.dPos=0;this.dTime=delaySec(.45)*sr;this.dTimeK=1-Math.exp(-1/(sr*.03))
  this.dLpL=0;this.dLpR=0;this.dampHz=3000
  this.reverb=new Reverb()
  this.dcL=0;this.dcR=0;this.lastCutoff=1000
  this.frame=0;this.peakL=0;this.peakR=0;this.meterAmp=0
  this.port.onmessage=e=>this.onMessage(e.data)
 }
 onMessage(m){
  if(m.type==='tables')this.tables=m.tables
  else if(m.type==='sample'){this.sample=m.data;this.sampleLen=m.data?m.data.length:0}
  else if(m.type==='state')this.setState(m.state)
  else if(m.type==='noteOn')this.noteOn(m.note,m.vel)
  else if(m.type==='noteOff')this.noteOff(m.note)
  else if(m.type==='allOff')this.allOff(false)
  else if(m.type==='panic')this.allOff(true)
 }
 setState(st){
  if(!st||!st.params)return
  const keys=DEF.paramKeys,p=this.p,sp=st.params
  for(let i=0;i<keys.length;i++){const v=sp[keys[i]];p[i]=typeof v==='number'?v:0}
  if(st.macros)for(let i=0;i<4;i++)this.macrosTarget[i]=clamp01(st.macros[i]??0)
  const cab=[],mat=st.matrix||[]
  for(let i=0;i<16;i++){
   const c=mat[i];if(!c||!c.on)continue
   const si=DEF.sourceIndexByKey[c.src],di=DEF.destIndexByKey[c.dest]
   if(si===undefined||di===undefined||!DV[di])continue
   const sl=c.slew||0
   cab.push({src:si,dest:di,amount:c.amount||0,offset:c.offset||0,curve:c.curve|0,slewK:sl>0?1-Math.exp(-1/(sr*Math.max(.001,sl/1000))):1,slot:i})
  }
  this.matrixCables=cab
  const mc=[[],[],[],[]],slots=st.macroSlots||[]
  for(let m=0;m<4;m++){
   const arr=slots[m]||[]
   for(let j=0;j<4;j++){
    const c=arr[j];if(!c||!c.dest)continue
    const di=DEF.destIndexByKey[c.dest];if(di===undefined)continue
    const sl=c.slew||0
    mc[m].push({dest:di,amount:c.amount||0,offset:c.offset||0,curve:c.curve|0,slewK:sl>0?1-Math.exp(-1/(sr*Math.max(.001,sl/1000))):1,slot:j})
   }
  }
  this.macroCables=mc
 }
 allOff(hard){
  for(const v of this.voices){v.gate=false;if(hard){v.active=false;v.reset()}}
  if(hard){
   this.dL.fill(0);this.dR.fill(0);this.dLpL=this.dLpR=0;this.dcL=this.dcR=0;this.reverb.clear()
   this.matrixZ.fill(0);for(const z of this.macroZ)z.fill(0)
  }
 }
 noteOn(note,vel){
  let v=null
  for(let i=0;i<VOICES;i++){const x=this.voices[i];if(x.active&&x.gate&&x.note===note){v=x;break}}
  let fresh=false
  if(!v){for(let i=0;i<VOICES;i++){const x=this.voices[i];if(!x.active){v=x;fresh=true;break}}}
  if(!v){
   let best=this.voices[0],score=1e9
   for(let i=0;i<VOICES;i++){
    const x=this.voices[i],sc=x.amp.v+(x.gate?10:0)+(x.active?0:20)
    if(sc<score){score=sc;best=x}
   }
   v=best;fresh=true
  }
  const p=this.p
  v.active=true;v.gate=true;v.note=note;v.vel=clamp01(vel);v.age=++this.age;v.knock=1
  if(fresh){
   v.reset();v.amp.stage=1;v.fen.stage=1
  }else{v.amp.stage=1;v.fen.stage=1}
  const len=this.sampleLen
  if(len){
   const s0=clamp01(p[P.sample_start])*(len-1),s1=Math.max(s0+1,clamp01(p[P.sample_end])*(len-1))
   v.smpPos=p[P.sample_reverse]>=.5?Math.min(len-1,s1):s0;v.smpDone=false
  }
  this.updateEnvCoefs(v,null)
 }
 noteOff(note){
  for(const v of this.voices)if(v.gate&&v.note===note)v.gate=false
 }
 updateEnvCoefs(v,vm){
  const p=this.p,g=this.gmods
  const m=(di)=>g[di]+(vm?vm[di]:0)
  const ampA=clamp01(p[P.env_ampA]+m(D.ampEnv_attack))
  const ampD=clamp01(p[P.env_ampD]+m(D.ampEnv_decay))
  const ampR=clamp01(p[P.env_ampR]+m(D.ampEnv_release))
  const fA=clamp01(p[P.env_filtA]+m(D.filtEnv_attack))
  const fD=clamp01(p[P.env_filtD]+m(D.filtEnv_decay))
  const fR=clamp01(p[P.env_filtR]+m(D.filtEnv_release))
  v.aA=1-Math.exp(-1.79/(sr*envTime(ampA)))
  v.aD=1-Math.exp(-6/(sr*envTime(ampD)))
  v.aR=1-Math.exp(-6/(sr*envTime(ampR)))
  v.fA=1-Math.exp(-1.79/(sr*envTime(fA)))
  v.fD=1-Math.exp(-6/(sr*envTime(fD)))
  v.fR=1-Math.exp(-6/(sr*envTime(fR)))
  v.ampS=clamp01(p[P.env_ampS]+m(D.ampEnv_sustain))
  v.filtS=clamp01(p[P.env_filtS]+m(D.filtEnv_sustain))
  v.knockK=Math.exp(-5/(sr*subDecaySec(clamp01(p[P.sub_decay]+m(D.sub_decay)))))
  v.toneK=1-Math.exp(-TAU*sampleToneHz(clamp01(p[P.sample_tone]+m(D.sample_tone)))/sr)
 }
 tickEnv(env,gate,aK,dK,s,rK){
  if(gate){
   if(env.stage===0||env.stage===3)env.stage=1
   if(env.stage===1){
    env.v+=(1.2-env.v)*aK
    if(env.v>=1){env.v=1;env.stage=2}
   }else env.v+=(s-env.v)*dK
  }else if(env.stage!==0){
   env.stage=3
   env.v*=(1-rK)
   if(env.v<1e-5){env.v=0;env.stage=0}
  }
 }
 tickLFO(idx,p,g){
  const ratePi=idx===0?P.lfo1_rate:P.lfo2_rate
  const wavePi=idx===0?P.lfo1_wave:P.lfo2_wave
  const phasePi=idx===0?P.lfo1_phase:P.lfo2_phase
  const depthPi=idx===0?P.lfo1_depth:P.lfo2_depth
  const depthDi=idx===0?D.lfo1_depth:D.lfo2_depth
  const rateDi=idx===0?D.lfo1_rate:D.lfo2_rate
  let ph=this.lfoPhase[idx]+lfoRate(clamp01(p[ratePi]+g[rateDi]))/sr
  if(ph>=1){
   ph-=Math.floor(ph)
   this.lfoSH[idx]=Math.random()*2-1
   if(idx===0)this.random=this.lfoSH[idx]
  }
  this.lfoPhase[idx]=ph
  const t=(ph+p[phasePi])%1,w=p[wavePi]|0
  let v
  if(w===0)v=Math.sin(TAU*t)
  else if(w===1)v=1-4*Math.abs(t-.5)
  else if(w===2)v=2*t-1
  else if(w===3)v=t<.5?1:-1
  else v=this.lfoSH[idx]
  this.lfoVal[idx]=v*clamp01(p[depthPi]+g[depthDi])
 }
 process(inputs,outputs){
  const out=outputs[0]
  if(!out||!out.length)return true
  const outL=out[0],outR=out.length>1?out[1]:out[0],n=outL.length
  if(!this.tables){outL.fill(0);outR.fill(0);return true}
  const p=this.p,g=this.gmods,vm=this.vmods,tables=this.tables
  const sampleBuf=this.sample,sampleLen=this.sampleLen
  for(let si=0;si<n;si++){
   for(let m=0;m<4;m++)this.macrosCur[m]+=(this.macrosTarget[m]-this.macrosCur[m])*this.macroK
   g.fill(0)
   for(let m=0;m<4;m++){
    const mv=this.macrosCur[m],arr=this.macroCables[m],zarr=this.macroZ[m]
    for(let k=0;k<arr.length;k++){
     const c=arr[k]
     let s=mv
     if(c.curve===1)s=s*s;else if(c.curve===2)s=Math.sqrt(s)
     let t=s*c.amount+c.offset
     if(c.slewK<1){const z=zarr[c.slot],nz=z+(t-z)*c.slewK;zarr[c.slot]=nz;t=nz}else zarr[c.slot]=t
     g[c.dest]+=t*DR[c.dest]
    }
   }
   this.tickLFO(0,p,g);this.tickLFO(1,p,g)
   let dryL=0,dryR=0,activeCount=0,maxAmp=0
   for(let vi=0;vi<VOICES;vi++){
    const v=this.voices[vi]
    if(!v.active)continue
    vm.fill(0)
    const cables=this.matrixCables
    for(let ci=0;ci<cables.length;ci++){
     const c=cables[ci]
     let sval
     switch(c.src){
      case 0:sval=this.lfoVal[0];break
      case 1:sval=this.lfoVal[1];break
      case 2:sval=v.amp.v;break
      case 3:sval=v.fen.v;break
      case 4:sval=v.knock;break
      case 5:sval=v.vel;break
      case 6:sval=clip((v.note-60)/24,-1,1);break
      case 7:sval=this.random;break
      case 8:sval=v.o1;break
      case 9:sval=v.o2;break
      case 10:sval=v.sub;break
      default:sval=v.sample
     }
     if(c.curve===1)sval*=Math.abs(sval);else if(c.curve===2)sval=Math.sign(sval)*Math.sqrt(Math.abs(sval))
     let t=sval*c.amount+c.offset
     if(c.slewK<1){const z=this.matrixZ[c.slot],nz=z+(t-z)*c.slewK;this.matrixZ[c.slot]=nz;t=nz}else this.matrixZ[c.slot]=t
     vm[c.dest]+=t*DR[c.dest]
    }
    if(si===0)this.updateEnvCoefs(v,vm)
    this.tickEnv(v.amp,v.gate,v.aA,v.aD,v.ampS,v.aR)
    this.tickEnv(v.fen,v.gate,v.fA,v.fD,v.filtS,v.fR)
    v.knock*=v.knockK;if(v.knock<1e-6)v.knock=0
    const ampE=v.amp.v,fenE=v.fen.v
    if(ampE>maxAmp)maxAmp=ampE
    const b1=clip(p[P.osc1_table]|0,0,5),b2=clip(p[P.osc2_table]|0,0,5)
    const pos1=clamp01(p[P.osc1_pos]+g[D.osc1_pos]+vm[D.osc1_pos])
    const pos2=clamp01(p[P.osc2_pos]+g[D.osc2_pos]+vm[D.osc2_pos])
    const warp1=clamp01(p[P.osc1_warp]+g[D.osc1_warp]+vm[D.osc1_warp])
    const warp2=clamp01(p[P.osc2_warp]+g[D.osc2_warp]+vm[D.osc2_warp])
    const fm1=clip(p[P.osc1_fm]+g[D.osc1_fm]+vm[D.osc1_fm],-1,1)
    const fm2=clip(p[P.osc2_fm]+g[D.osc2_fm]+vm[D.osc2_fm],-1,1)
    const lev1=clamp01(p[P.osc1_level]+g[D.osc1_level]+vm[D.osc1_level])
    const lev2=clamp01(p[P.osc2_level]+g[D.osc2_level]+vm[D.osc2_level])
    const pan1=clip(p[P.osc1_pan]+g[D.osc1_pan]+vm[D.osc1_pan],-1,1)
    const pan2=clip(p[P.osc2_pan]+g[D.osc2_pan]+vm[D.osc2_pan],-1,1)
    const oct1=((p[P.osc1_oct]|0)-2)*12,oct2=((p[P.osc2_oct]|0)-2)*12
    const semi1=(v.note-69)+oct1+p[P.osc1_fine]/100+g[D.osc1_pitch]+vm[D.osc1_pitch]
    const semi2=(v.note-69)+oct2+p[P.osc2_fine]/100+g[D.osc2_pitch]+vm[D.osc2_pitch]
    let inc1=440*2**(semi1/12)/sr,inc2=440*2**(semi2/12)/sr
    inc1=inc1<0?0:inc1>.45?.45:inc1
    inc2=inc2<0?0:inc2>.45?.45:inc2
    const s1=AmenRead(tables,b1,pos1,v.ph1+fm1*.4*v.o2,warp1)
    const s2=AmenRead(tables,b2,pos2,v.ph2+fm2*.4*v.o1,warp2)
    v.ph1+=inc1;v.ph1-=Math.floor(v.ph1)
    v.ph2+=inc2;v.ph2-=Math.floor(v.ph2)
    v.o1=s1;v.o2=s2
    const p1=(pan1+1)*Math.PI/4,p2=(pan2+1)*Math.PI/4
    const gl1=Math.cos(p1),gr1=Math.sin(p1),gl2=Math.cos(p2),gr2=Math.sin(p2)
    let preL=(s1*lev1*gl1+s2*lev2*gl2)*.55
    let preR=(s1*lev1*gr1+s2*lev2*gr2)*.55
    const subLev=clamp01(p[P.sub_level]+g[D.sub_level]+vm[D.sub_level])
    const subKnock=clamp01(p[P.sub_knock]+g[D.sub_knock]+vm[D.sub_knock])
    const subDrive=clamp01(p[P.sub_drive]+g[D.sub_drive]+vm[D.sub_drive])
    const subOct=[-2,-1,0][clip(p[P.sub_oct]|0,0,2)]
    const subTrack=p[P.sub_track]|0
    const subBase=(subTrack===0?v.note:36)+subOct*12
    const semiS=subBase-69+subKnock*36*v.knock+g[D.sub_pitch]+vm[D.sub_pitch]
    let incS=440*2**(semiS/12)/sr
    incS=incS<0?0:incS>.45?.45:incS
    v.phS+=incS;v.phS-=Math.floor(v.phS)
    const sw=p[P.sub_wave]|0
    let subRaw=sw===0?Math.sin(TAU*v.phS):sw===1?1-4*Math.abs(v.phS-.5):v.phS<.5?1:-1
    if(subDrive>0)subRaw=Math.tanh(subRaw*(1+subDrive*5))
    v.sub=subRaw
    const subOut=subRaw*subLev*.6
    let directL=0,directR=0
    if(p[P.sub_route]|0)directL+=subOut,directR+=subOut
    else preL+=subOut,preR+=subOut
    const smpLev=clamp01(p[P.sample_level]+g[D.sample_level]+vm[D.sample_level])
    let smpRaw=0
    if(p[P.sample_source]>=.5){
     if(sampleBuf&&sampleLen&&!v.smpDone){
      const len=sampleLen
      let st0=clamp01(p[P.sample_start])*(len-1),st1=Math.max(st0+1,clamp01(p[P.sample_end])*(len-1))
      if(st1>len-1)st1=len-1
      const pos=v.smpPos
      if(pos>=0&&pos<=len-1){
       const i0=Math.floor(pos),fr=pos-i0,i1=i0+1<len?i0+1:i0
       smpRaw=sampleBuf[i0]+(sampleBuf[i1]-sampleBuf[i0])*fr
      }
      const rate=2**((v.note-60+p[P.sample_pitch]+g[D.sample_pitch]+vm[D.sample_pitch])/12)
      const rev=p[P.sample_reverse]>=.5
      let np=pos+(rev?-rate:rate)
      if(np>st1||np<st0){
       if(p[P.sample_loop]>=.5){np=rev?st1:st0;if(np===pos)np=rev?st0:st1}
       else{v.smpDone=true;np=pos}
      }
      v.smpPos=np
     }
    }else{
     const nz=Math.random()*2-1
     v.noiseLp+=(nz-v.noiseLp)*v.toneK
     smpRaw=v.noiseLp
    }
    v.smpLp+=(smpRaw-v.smpLp)*v.toneK
    v.sample=v.smpLp
    const smpOut=v.smpLp*smpLev*.8
    preL+=smpOut;preR+=smpOut
    const cut=clamp01(p[P.filter_cutoff])
    const fEnv=clip(p[P.filter_env]+g[D.filter_env]+vm[D.filter_env],-1,1)
    const fRes=clamp01(p[P.filter_res]+g[D.filter_res]+vm[D.filter_res])
    const fDrive=clamp01(p[P.filter_drive]+g[D.filter_drive]+vm[D.filter_drive])
    const oct=4.321928+cut*9.965784+fenE*fEnv*6+((v.note-60)/12)*clamp01(p[P.filter_track])+v.vel*clamp01(p[P.filter_vel])*3+g[D.filter_cutoff]+vm[D.filter_cutoff]
    const fc=2**clip(oct,4.321928,14.1357)
    this.lastCutoff=fc
    const gTan=Math.min(4,Math.tan(Math.PI*Math.min(fc,sr*.45)/sr))
    const k=1/(.5+fRes*9.5),k2=1.41421356
    const a1=1/(1+gTan*(gTan+k)),a2=gTan*a1,a3=gTan*a2
    const b1c=1/(1+gTan*(gTan+k2)),b2c=gTan*b1c,b3c=gTan*b2c
    const dg=1+fDrive*4
    let xL=Math.tanh(preL*dg),xR=Math.tanh(preR*dg)
    const ftype=p[P.filter_type]|0,slope=p[P.filter_slope]|0,st=v.st
    let fl=svf(xL,st,0,1,a1,a2,a3,k,ftype)
    let fr=svf(xR,st,4,5,a1,a2,a3,k,ftype)
    if(slope){fl=svf(fl,st,2,3,b1c,b2c,b3c,k2,ftype);fr=svf(fr,st,6,7,b1c,b2c,b3c,k2,ftype)}
    if(fl>8)fl=8;else if(fl<-8)fl=-8
    if(fr>8)fr=8;else if(fr<-8)fr=-8
    const postL=fl+directL,postR=fr+directR
    const ampMod=clip(1+g[D.amp_level]+vm[D.amp_level],0,2)
    const gain=ampE*v.vel*ampMod*.32
    dryL+=postL*gain;dryR+=postR*gain
    if(v.gate||v.amp.stage!==0)activeCount++
    else v.active=false
   }
   const dT=delaySec(clamp01(p[P.fx_delayTime]+g[D.fx_delayTime]))*sr
   this.dTime+=(dT-this.dTime)*this.dTimeK
   const bufL=this.dL,bufR=this.dR,blen=bufL.length
   let ds=this.dTime;if(ds<2)ds=2;else if(ds>blen-3)ds=blen-3
   let rp=this.dPos-ds;if(rp<0)rp+=blen
   const ri=rp|0,rf=rp-ri,ri1=ri+1>=blen?0:ri+1
   const rL=bufL[ri]+(bufL[ri1]-bufL[ri])*rf
   const rR=bufR[ri]+(bufR[ri1]-bufR[ri])*rf
   const dampP=clamp01(p[P.fx_damp]+g[D.fx_damp])
   const dampHz=12000*Math.pow(.05,dampP)
   const dampK=1-Math.exp(-TAU*dampHz/sr)
   this.dLpL+=(rL-this.dLpL)*dampK;this.dLpR+=(rR-this.dLpR)*dampK
   const fb=clamp01(p[P.fx_feedback]+g[D.fx_feedback])*.92
   const ping=p[P.fx_pingpong]>=.5
   let wL,wR
   if(ping){const s=(dryL+dryR)*.5;wL=s+this.dLpR*fb;wR=this.dLpL*fb}
   else{wL=dryL+this.dLpL*fb;wR=dryR+this.dLpR*fb}
   bufL[this.dPos]=wL;bufR[this.dPos]=wR
   this.dPos++;if(this.dPos>=blen)this.dPos=0
   const dMix=clamp01(p[P.fx_mix]+g[D.fx_mix])
   const aL=dryL+rL*dMix,aR=dryR+rR*dMix
   const rSize=clamp01(p[P.fx_revSize]+g[D.fx_revSize])
   const rFb=.68+rSize*.28
   const rDamp=clamp01(p[P.fx_revDamp]+g[D.fx_revDamp])
   this.reverb.process(aL*.16,aR*.16,rFb,rDamp)
   const rMix=clamp01(p[P.fx_revMix]+g[D.fx_revMix])
   let mL=aL+this.reverb.outL*rMix*.55
   let mR=aR+this.reverb.outR*rMix*.55
   const vol=clamp01(p[P.master_volume])
   const mg=vol*1.75
   let oL=Math.tanh(mL*mg),oR=Math.tanh(mR*mg)
   this.dcL+=(oL-this.dcL)*.0002;this.dcR+=(oR-this.dcR)*.0002
   oL=(oL-this.dcL)*.9;oR=(oR-this.dcR)*.9
   outL[si]=oL;outR[si]=oR
   const aL2=oL<0?-oL:oL,aR2=oR<0?-oR:oR
   if(aL2>this.peakL)this.peakL=aL2
   if(aR2>this.peakR)this.peakR=aR2
   if(maxAmp>this.meterAmp)this.meterAmp=maxAmp
   if(++this.frame>=1024){
    this.port.postMessage({type:'meter',voices:activeCount,peakL:this.peakL,peakR:this.peakR,cutoff:this.lastCutoff,lfo1:this.lfoVal[0],lfo2:this.lfoVal[1],amp:this.meterAmp})
    this.frame=0;this.peakL=0;this.peakR=0;this.meterAmp=0
   }
  }
  return true
 }
}

function AmenRead(tables,bank,pos,phase,warp){
 let x=phase-Math.floor(phase)
 const ff=pos<0?0:pos>1?1:pos
 const f=ff*8
 let j=f|0;if(j>7)j=7
 const u=f-j
 const idx=x*1024,i=idx|0,frac=idx-i
 const a=tables[bank][j],b=tables[bank][j+1]
 let s=(a[i]+(a[i+1]-a[i])*frac)*(1-u)+(b[i]+(b[i+1]-b[i])*frac)*u
 if(warp>.0001)s=fold(s*(1+warp*3))
 return s
}

registerProcessor('amen',AmenProcessor)
}
