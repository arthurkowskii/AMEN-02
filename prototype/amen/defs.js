(function(){
'use strict'
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const pad2=n=>String(Math.round(Math.abs(n))).padStart(2,'0')
const sgn=(x,d=0)=>(x>0?'+':x<0?'−':'')+Math.abs(x).toFixed(d)
const envTime=x=>.0005*16000**x
const lfoRate=x=>.03*(40/.03)**x
const cutoffHz=x=>20*1000**x
const delaySec=x=>.02*60**x
const subDecaySec=x=>.01*120**x
const sampleToneHz=x=>100*160**x
const fmtHz=x=>x>=1000?(x/1000).toFixed(2)+' kHz':+(x<10?x.toFixed(2):x.toFixed(0))+' Hz'
const fmtTime=x=>x>=1?x.toFixed(2)+' s':Math.round(x*1000)+' ms'
const pct=v=>Math.round(v*100)+'%'
const spct=v=>sgn(v*100)+'%'
const fmtPan=v=>v<-.005?'L'+pad2(v*100):v>.005?'R'+pad2(v*100):'C'
const fmtFine=v=>Math.abs(v)<.5?'00':(v>0?'+':v<0?'−':'')+pad2(v)
const fmtSt=v=>sgn(v)+' st'
const fmtOct=v=>v>0?'+'+v:v<0?'−'+(-v):'0'
const fmtEnv=x=>fmtTime(envTime(x))

const TABLES=['GLASS','COPPER','REED','VOX','ORGAN','BRASS']
const LFO_WAVES=['SIN','TRI','SAW','SQR','S&H']
const CURVES=['LIN','SQR','SQRT']
const MACRO_NAMES=['Matière','Souffle','Espace','Dérive','Chaleur','Métal','Mouvement','Brume','Tension','Éclat','Profondeur','Grésil']

const float=(def,min,max,fmt,extra={})=>({def,kind:'float',min,max,fmt,...extra})
const choice=(def,choices,extra={})=>({def,kind:'choice',choices,...extra})

const PARAM_DEFS={
 'osc1.table':choice(0,TABLES,{label:'TABLE'}),
 'osc1.pos':float(.38,0,1,pct,{label:'POS',modDest:'osc1.pos'}),
 'osc1.oct':choice(2,['−2','−1','0','+1','+2'],{values:[-2,-1,0,1,2],label:'OCT'}),
 'osc1.fine':float(0,-100,100,fmtFine,{label:'FINE'}),
 'osc1.warp':float(.15,0,1,pct,{label:'WARP',modDest:'osc1.warp'}),
 'osc1.fm':float(.1,0,1,pct,{label:'FM',modDest:'osc1.fm'}),
 'osc1.pan':float(0,-1,1,fmtPan,{label:'PAN',modDest:'osc1.pan'}),
 'osc1.level':float(.72,0,1,pct,{label:'LEVEL',modDest:'osc1.level'}),

 'osc2.table':choice(1,TABLES,{label:'TABLE'}),
 'osc2.pos':float(.35,0,1,pct,{label:'POS',modDest:'osc2.pos'}),
 'osc2.oct':choice(2,['−2','−1','0','+1','+2'],{values:[-2,-1,0,1,2],label:'OCT'}),
 'osc2.fine':float(7,-100,100,fmtFine,{label:'FINE'}),
 'osc2.warp':float(.1,0,1,pct,{label:'WARP',modDest:'osc2.warp'}),
 'osc2.fm':float(0,0,1,pct,{label:'FM',modDest:'osc2.fm'}),
 'osc2.pan':float(0,-1,1,fmtPan,{label:'PAN',modDest:'osc2.pan'}),
 'osc2.level':float(.35,0,1,pct,{label:'LEVEL',modDest:'osc2.level'}),

 'sub.level':float(.35,0,1,pct,{label:'LEVEL',modDest:'sub.level'}),
 'sub.knock':float(.35,0,1,pct,{label:'KNOCK',modDest:'sub.knock'}),
 'sub.decay':float(.32,0,1,x=>fmtTime(subDecaySec(x)),{label:'DECAY',modDest:'sub.decay'}),
 'sub.drive':float(.15,0,1,pct,{label:'DRIVE',modDest:'sub.drive'}),
 'sub.oct':choice(1,['−2','−1','0'],{values:[-2,-1,0],label:'OCT'}),
 'sub.wave':choice(0,['SINE','TRI','SQR'],{label:'WAVE'}),
 'sub.track':choice(0,['KEY','FIX'],{label:'TRACK'}),
 'sub.route':choice(0,['FILTER','DIRECT'],{label:'ROUTE'}),

 'sample.source':choice(0,['NOISE','SAMPLE'],{label:'SOURCE'}),
 'sample.level':float(0,0,1,pct,{label:'LEVEL',modDest:'sample.level'}),
 'sample.pitch':float(0,-24,24,fmtSt,{label:'PITCH'}),
 'sample.start':float(0,0,1,pct,{label:'START'}),
 'sample.end':float(1,0,1,pct,{label:'END'}),
 'sample.loop':choice(0,['OFF','ON'],{label:'LOOP'}),
 'sample.tone':float(.75,0,1,x=>fmtHz(sampleToneHz(x)),{label:'TONE',modDest:'sample.tone'}),
 'sample.reverse':choice(0,['OFF','ON'],{label:'REVERSE'}),

 'filter.cutoff':float(.55,0,1,x=>fmtHz(cutoffHz(x)),{label:'CUTOFF',modDest:'filter.cutoff'}),
 'filter.res':float(.22,0,1,pct,{label:'RES',modDest:'filter.res'}),
 'filter.env':float(.45,-1,1,x=>sgn(x*6,1)+' oct',{label:'ENV',modDest:'filter.env'}),
 'filter.drive':float(.15,0,1,pct,{label:'DRIVE',modDest:'filter.drive'}),
 'filter.track':float(.5,0,1,pct,{label:'TRACK'}),
 'filter.type':choice(0,['LP','BP','HP'],{label:'TYPE'}),
 'filter.slope':choice(1,['12 dB','24 dB'],{label:'SLOPE'}),
 'filter.vel':float(.3,0,1,pct,{label:'VEL'}),

 'env.ampA':float(.04,0,1,fmtEnv,{label:'AMP A',modDest:'ampEnv.attack'}),
 'env.ampD':float(.55,0,1,fmtEnv,{label:'AMP D',modDest:'ampEnv.decay'}),
 'env.ampS':float(.75,0,1,pct,{label:'AMP S',modDest:'ampEnv.sustain'}),
 'env.ampR':float(.35,0,1,fmtEnv,{label:'AMP R',modDest:'ampEnv.release'}),
 'env.filtA':float(.08,0,1,fmtEnv,{label:'FILT A',modDest:'filtEnv.attack'}),
 'env.filtD':float(.55,0,1,fmtEnv,{label:'FILT D',modDest:'filtEnv.decay'}),
 'env.filtS':float(.25,0,1,pct,{label:'FILT S',modDest:'filtEnv.sustain'}),
 'env.filtR':float(.4,0,1,fmtEnv,{label:'FILT R',modDest:'filtEnv.release'}),

 'lfo1.rate':float(.3,0,1,x=>fmtHz(lfoRate(x)),{label:'RATE',modDest:'lfo1.rate'}),
 'lfo1.wave':choice(0,LFO_WAVES,{label:'WAVE'}),
 'lfo1.phase':float(0,0,1,x=>Math.round(x*360)+'°',{label:'PHASE'}),
 'lfo1.depth':float(0,0,1,pct,{label:'DEPTH',modDest:'lfo1.depth'}),
 'lfo2.rate':float(.45,0,1,x=>fmtHz(lfoRate(x)),{label:'RATE',modDest:'lfo2.rate'}),
 'lfo2.wave':choice(1,LFO_WAVES,{label:'WAVE'}),
 'lfo2.phase':float(0,0,1,x=>Math.round(x*360)+'°',{label:'PHASE'}),
 'lfo2.depth':float(0,0,1,pct,{label:'DEPTH',modDest:'lfo2.depth'}),

 'fx.delayTime':float(.45,0,1,x=>fmtTime(delaySec(x)),{label:'TIME',modDest:'fx.delayTime'}),
 'fx.feedback':float(.35,0,1,pct,{label:'FEEDBACK',modDest:'fx.feedback'}),
 'fx.damp':float(.4,0,1,pct,{label:'DAMP',modDest:'fx.damp'}),
 'fx.mix':float(.18,0,1,pct,{label:'DLY MIX',modDest:'fx.mix'}),
 'fx.pingpong':choice(0,['OFF','ON'],{label:'PING-PONG'}),
 'fx.revSize':float(.55,0,1,pct,{label:'REV SIZE',modDest:'fx.revSize'}),
 'fx.revDamp':float(.45,0,1,pct,{label:'REV DAMP',modDest:'fx.revDamp'}),
 'fx.revMix':float(.12,0,1,pct,{label:'REV MIX',modDest:'fx.revMix'}),

 'master.volume':float(.68,0,1,pct,{label:'VOLUME'})
}

const SOURCES=[
 {key:'lfo1',label:'LFO 1',short:'LFO1'},
 {key:'lfo2',label:'LFO 2',short:'LFO2'},
 {key:'ampEnv',label:'AMP ENV',short:'AMP ENV'},
 {key:'filtEnv',label:'FILT ENV',short:'FILT ENV'},
 {key:'knock',label:'KNOCK',short:'KNOCK'},
 {key:'vel',label:'VELOCITY',short:'VEL'},
 {key:'key',label:'KEY',short:'KEY'},
 {key:'random',label:'RANDOM',short:'RAND'},
 {key:'osc1',label:'OSC 1',short:'OSC 1'},
 {key:'osc2',label:'OSC 2',short:'OSC 2'},
 {key:'sub',label:'SUB',short:'SUB'},
 {key:'sample',label:'SAMPLE',short:'SAMPLE'}
]

const DEST_DEFS=[
 {key:'osc1.pitch',label:'OSC1 PITCH',short:'O1 PITCH',range:12,voice:true},
 {key:'osc1.pos',label:'OSC1 POS',short:'O1 POS',range:1,voice:true},
 {key:'osc1.warp',label:'OSC1 WARP',short:'O1 WARP',range:1,voice:true},
 {key:'osc1.fm',label:'OSC1 FM',short:'O1 FM',range:1,voice:true},
 {key:'osc1.level',label:'OSC1 LEVEL',short:'O1 LVL',range:1,voice:true},
 {key:'osc1.pan',label:'OSC1 PAN',short:'O1 PAN',range:1,voice:true},
 {key:'osc2.pitch',label:'OSC2 PITCH',short:'O2 PITCH',range:12,voice:true},
 {key:'osc2.pos',label:'OSC2 POS',short:'O2 POS',range:1,voice:true},
 {key:'osc2.warp',label:'OSC2 WARP',short:'O2 WARP',range:1,voice:true},
 {key:'osc2.fm',label:'OSC2 FM',short:'O2 FM',range:1,voice:true},
 {key:'osc2.level',label:'OSC2 LEVEL',short:'O2 LVL',range:1,voice:true},
 {key:'osc2.pan',label:'OSC2 PAN',short:'O2 PAN',range:1,voice:true},
 {key:'sub.pitch',label:'SUB PITCH',short:'SUB PITCH',range:12,voice:true},
 {key:'sub.level',label:'SUB LEVEL',short:'SUB LVL',range:1,voice:true},
 {key:'sub.knock',label:'SUB KNOCK',short:'SUB KNOCK',range:1,voice:true},
 {key:'sub.decay',label:'SUB DECAY',short:'SUB DECAY',range:1,voice:true},
 {key:'sub.drive',label:'SUB DRIVE',short:'SUB DRIVE',range:1,voice:true},
 {key:'sample.level',label:'SAMPLE LEVEL',short:'SMP LEVEL',range:1,voice:true},
 {key:'sample.pitch',label:'SAMPLE PITCH',short:'SMP PITCH',range:12,voice:true},
 {key:'sample.tone',label:'SAMPLE TONE',short:'SMP TONE',range:1,voice:true},
 {key:'filter.cutoff',label:'CUTOFF',short:'CUTOFF',range:4,voice:true},
 {key:'filter.res',label:'RESONANCE',short:'RESO',range:1,voice:true},
 {key:'filter.env',label:'FILTER ENV',short:'FILT ENV',range:1,voice:true},
 {key:'filter.drive',label:'FILTER DRIVE',short:'FILT DRIVE',range:1,voice:true},
 {key:'amp.level',label:'AMP LEVEL',short:'AMP LEVEL',range:1,voice:true},
 {key:'ampEnv.attack',label:'AMP ATTACK',short:'AMP ATK',range:.6,voice:true},
 {key:'ampEnv.decay',label:'AMP DECAY',short:'AMP DEC',range:.6,voice:true},
 {key:'ampEnv.sustain',label:'AMP SUSTAIN',short:'AMP SUS',range:.6,voice:true},
 {key:'ampEnv.release',label:'AMP RELEASE',short:'AMP REL',range:.6,voice:true},
 {key:'filtEnv.attack',label:'FILT ATTACK',short:'FLT ATK',range:.6,voice:true},
 {key:'filtEnv.decay',label:'FILT DECAY',short:'FLT DEC',range:.6,voice:true},
 {key:'filtEnv.sustain',label:'FILT SUSTAIN',short:'FLT SUS',range:.6,voice:true},
 {key:'filtEnv.release',label:'FILT RELEASE',short:'FLT REL',range:.6,voice:true},
 {key:'lfo1.rate',label:'LFO1 RATE',short:'LFO1 RATE',range:1,voice:false},
 {key:'lfo1.depth',label:'LFO1 DEPTH',short:'LFO1 DEPTH',range:1,voice:false},
 {key:'lfo2.rate',label:'LFO2 RATE',short:'LFO2 RATE',range:1,voice:false},
 {key:'lfo2.depth',label:'LFO2 DEPTH',short:'LFO2 DEPTH',range:1,voice:false},
 {key:'fx.delayTime',label:'DELAY TIME',short:'DLY TIME',range:1,voice:false},
 {key:'fx.feedback',label:'DELAY FEEDBACK',short:'DLY FB',range:1,voice:false},
 {key:'fx.damp',label:'DELAY DAMP',short:'DLY DAMP',range:1,voice:false},
 {key:'fx.mix',label:'DELAY MIX',short:'DLY MIX',range:1,voice:false},
 {key:'fx.revSize',label:'REVERB SIZE',short:'REV SIZE',range:1,voice:false},
 {key:'fx.revDamp',label:'REVERB DAMP',short:'REV DAMP',range:1,voice:false},
 {key:'fx.revMix',label:'REVERB MIX',short:'REV MIX',range:1,voice:false}
]
const destByKey=Object.fromEntries(DEST_DEFS.map((d,i)=>[d.key,{...d,index:i}]))
const sourceByKey=Object.fromEntries(SOURCES.map((s,i)=>[s.key,{...s,index:i}]))

const MODES=[
 {id:'osc1',button:'OSC 1',title:'01 OSC 1 / WAVETABLE',kind:'osc'},
 {id:'osc2',button:'OSC 2',title:'02 OSC 2 / WAVETABLE',kind:'osc'},
 {id:'sub',button:'SUB',title:'03 SUB / KNOCK',kind:'sub'},
 {id:'sample',button:'SAMPLE',title:'04 SAMPLE / NOISE',kind:'sample'},
 {id:'filter',button:'FILTER',title:'05 FILTER / SVF 12·24',kind:'filter'},
 {id:'env',button:'ENV',title:'06 ENV / AMP + FILTER',kind:'env'},
 {id:'mod',button:'MOD',title:'07 MOD / LFO',kind:'mod'},
 {id:'matrix',button:'MATRIX',title:'08 MATRIX / 16 CÂBLES',kind:'matrix'},
 {id:'fx',button:'FX',title:'09 FX / DELAY + REVERB',kind:'fx'},
 {id:'play',button:'PLAY',title:'10 PLAY / MACROS',kind:'play'}
]

function defaultMacroSlots(){
 const slot=(dest,amount)=>({dest,amount,offset:0,curve:0,slew:0})
 return [
  [slot('osc1.pos',.4),slot('filter.cutoff',.3),null,null],
  [slot('sample.level',.5),slot('ampEnv.attack',.35),null,null],
  [slot('fx.mix',.5),slot('fx.revMix',.4),null,null],
  [slot('lfo1.depth',.5),slot('lfo1.rate',.3),null,null]
 ]
}
const defaultParams=Object.fromEntries(Object.entries(PARAM_DEFS).map(([k,d])=>[k,d.def]))

function normalizeSlot(s){
 if(!s||!s.dest||!destByKey[s.dest])return null
 return {dest:s.dest,amount:clamp(s.amount??0,-1,1),offset:clamp(s.offset??0,-1,1),curve:clamp(Math.round(s.curve??0),0,2),slew:clamp(s.slew??0,0,500)}
}
function normalizeCable(c){
 if(!c||!c.src||!c.dest||!sourceByKey[c.src]||!destByKey[c.dest]||!destByKey[c.dest].voice)return null
 return {src:c.src,dest:c.dest,amount:clamp(c.amount??0,-1,1),offset:clamp(c.offset??0,-1,1),curve:clamp(Math.round(c.curve??0),0,2),slew:clamp(c.slew??0,0,500),on:c.on!==false}
}
function defaultState(){
 return {
  params:{...defaultParams},
  macros:[.4,.2,.3,.1],
  macroNames:['Matière','Souffle','Espace','Dérive'],
  macroSlots:defaultMacroSlots(),
  matrix:Array(16).fill(null)
 }
}
function buildState(preset){
 const st=defaultState()
 if(preset){
  if(preset.params)Object.assign(st.params,preset.params)
  if(preset.macroValues)st.macros=Array.from({length:4},(_,i)=>clamp(preset.macroValues[i]??st.macros[i],0,1))
  if(preset.macros){
   st.macroNames=Array.from({length:4},(_,i)=>preset.macros[i]?.name||st.macroNames[i])
   st.macroSlots=Array.from({length:4},(_,i)=>Array.from({length:4},(_,j)=>normalizeSlot(preset.macros[i]?.slots?.[j])))
  }
  if(preset.matrix)st.matrix=Array.from({length:16},(_,i)=>normalizeCable(preset.matrix[i]))
 }
 for(const [k,d] of Object.entries(PARAM_DEFS)){
  const v=st.params[k]
  st.params[k]=d.kind==='choice'?clamp(Math.round(v??d.def),0,d.choices.length-1):clamp(v??d.def,d.min,d.max)
 }
 st.macros=st.macros.map(v=>clamp(v,0,1))
 return st
}

const paramKeys=Object.keys(PARAM_DEFS)
const pIdx={},dIdx={},sIdx={}
paramKeys.forEach((k,i)=>pIdx[k.replace(/\./g,'_')]=i)
DEST_DEFS.forEach((d,i)=>dIdx[d.key.replace(/\./g,'_')]=i)
SOURCES.forEach((s,i)=>sIdx[s.key]=i)
const dsp={
 p:pIdx,d:dIdx,s:sIdx,paramKeys,
 paramCount:paramKeys.length,destCount:DEST_DEFS.length,
 destRanges:DEST_DEFS.map(d=>d.range),destVoice:DEST_DEFS.map(d=>!!d.voice),
 destIndexByKey:Object.fromEntries(DEST_DEFS.map((d,i)=>[d.key,i])),
 sourceIndexByKey:Object.fromEntries(SOURCES.map((s,i)=>[s.key,i])),
 tables:TABLES.length,frames:9,tableSize:1024
}

window.AmenDefs={
 clamp,pad2,sgn,envTime,lfoRate,cutoffHz,delaySec,subDecaySec,sampleToneHz,fmtHz,fmtTime,pct,spct,fmtPan,fmtFine,fmtSt,
 TABLES,LFO_WAVES,CURVES,MACRO_NAMES,PARAM_DEFS,SOURCES,DEST_DEFS,destByKey,sourceByKey,MODES,
 defaultParams,defaultState,buildState,normalizeSlot,normalizeCable,dsp
}
})()
