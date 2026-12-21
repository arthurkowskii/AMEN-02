function matriarchSettings(settings,patches){
 document.documentElement.classList.add('mat')
 document.title='Matriarch · AMEN 02 / Paraphonie'
 const css=document.createElement('link')
 css.rel='stylesheet';css.href='matriarch.css';document.head.append(css)
 $('plate').querySelector('strong').innerHTML='MATRI<span>ARCH</span>'
 $('plate').querySelector('small').innerHTML='PARAPHONIC<br>STEREO SYNTHESIZER'
 $('plate').lastElementChild.id='voices'
 Object.assign(settings,{
  voices:2,multi:false,pattern:0,assign:1,oct1:1,oct2:1,oct3:1,oct4:1,wave1:1,wave2:1,wave3:1,wave4:1,
  detune2:.008,detune3:-.008,detune4:.004,sync2:true,sync3:false,sync4:true,vol1:.62,vol2:.62,vol3:.62,vol4:.62,
  atten1:0,atten2:0,atten3:0,aux:.28,filterMode:1,track:.36,res1:.24,res2:.24,spacing:-.1,
  fAttack:.16,fDecay:.68,fSustain:.35,fRelease:.6,attack:.21,sustain:.72,release:.66,cutoff:.54,
  time:.61,spread:.24,feedback:.32,delayMix:.23,delaySync:false,pong:false,tapBpm:0,pressure:0,expression:0
 })
 patches.splice(0,patches.length,
  ['Init · Matriarch',{},[]],
  ['Quatre horizons',{attack:.67,release:.84,spacing:.26,wave2:3,wave4:2,width:.48,spread:.46,pong:true,delayMix:.42,atten3:.21},[['tri','attIn3'],['att3','cut2']]],
  ['Duo synchronisé',{voices:1,sync:true,detune2:.66,detune4:.43,pitchAmt:.54,assign:2,cutoff:.64,multi:true},[]],
  ['Quatre en un',{voices:0,oct1:0,oct4:2,wave1:2,wave3:0,cutoff:.36,env:.75,res1:.44,res2:.35,delayMix:.08,fSustain:.1},[]],
  ['Fenêtre stéréo',{spacing:0,cutoff:.57,res1:.5,res2:.5,rate:.19,atten1:.47,atten2:-.47,env:.13},[['lfo','multA1'],['multA2','attIn1'],['multA3','attIn2'],['att1','cut1'],['att2','cut2']]],
  ['Anneaux',{voices:0,vol1:.8,vol2:0,vol3:0,vol4:0,wave1:0,wave2:0,detune2:.62,cutoff:.78,delayMix:.37},[['osc1','attIn1'],['osc2','cv1'],['att1','mix1']]],
  ['Passe-bande',{filterMode:0,spacing:-.58,noise:.15,res1:.62,res2:.54,env:.28,cutoff:.62},[]],
  ['Séquence à quatre',{mode:1,play:true,hold:true,tempo:102,delaySync:true,time:.51,pong:true,delayMix:.31,cutoff:.48,env:.54,multi:true},[]]
 )
}
function matriarchSequences(){
 const slots=Array.from({length:12},()=>[])
 slots[0]=[[48,55,60,63],[48,55],[],[51,58,65],[46,53,60,62],[],[43,50,58],[46,53]].map((chord,i)=>({chord,vel:.8,ratchet:i===3?2:1}))
 return slots
}
function recordMatriarch(n,vel){
 const seq=sequence(),index=p.play&&step>=0?step:seq.length-1
 const prev=seq[index]
 if(down.size&&recording&&prev?.chord.length&&p.voices){
  if(prev.chord.length<1<<p.voices&&!prev.chord.includes(n))prev.chord.push(n)
 }else{
  if(p.play&&step>=0&&prev)seq[index]={chord:[n],vel}
  else{
   if(!recording)seq.length=0
   if(seq.length>=256)return status('Séquence complète · 256 pas')
   if(down.size&&!p.voices&&seq.length)seq.at(-1).tie=true
   seq.push({chord:[n],vel})
  }
  recording=true
 }
 store();stepLights(seq[p.play?step:seq.length-1])
}
function stepLights(item){
 press($('rest'),item&&!item.chord.length)
 press($('tie'),item?.tie)
 press($('ratchet'),item?.ratchet>1)
}
function editStep(id){
 if(p.mode!==2)return status('Passe MODE sur REC pour écrire les pas')
 const seq=sequence()
 if(id==='rest'){
  if(p.play&&step>=0&&seq[step])seq[step]={chord:[]}
  else{
   if(!recording)seq.length=0
   if(seq.length>=256)return status('Séquence complète · 256 pas')
   seq.push({chord:[]});recording=true
  }
 }
 const item=seq[p.play?step:seq.length-1]
 if(!item||!item.chord.length&&id!=='rest')return status('Joue une note ou un accord')
 if(id==='tie')item.tie=!item.tie
 if(id==='ratchet'){
  item.ratchet=(item.ratchet||1)%8+1
  status('RATCHET · '+item.ratchet+' frappes')
 }
 store();stepLights(item)
}
function refreshMatriarch(){
 for(const key of ['sync2','sync3','sync4','multi','pong','delaySync'])press($(key),p[key])
 $('voices').textContent=['MONO','DUO','4 NOTES'][p.voices]
 if(!p.play&&p.mode!==2)stepLights()
}
function matriarchMeters(d){
 $('actual').textContent='1 · '+hz(d.cut)+'   2 · '+hz(d.cut2)
 $('auxLed').classList.toggle('lit',d.aux>0)
 $('delayLed').classList.toggle('lit',d.delay)
 if(p.play&&p.mode)stepLights(sequence()[d.step])
}
function buildMatriarch(){
 const counts=[0,0,0]
 let x=0
 function add(name,w,group,color=''){
  const el=moduleAt(name,x,w,color,0,625)
  el.style.setProperty('--shift',unit(counts[group]-x))
  el.style.setProperty('--row',unit(group*635))
  counts[group]+=w
  x+=w
  return el
 }
 function button(parent,key,x,y,label,color){
  const el=cap(parent,key,x,y,label,color||'#ff6948')
  el.onclick=()=>{p[key]=!p[key];refresh()}
  return el
 }
 function portsAt(parent,items,name){
  for(const [key,x,y,label,out] of items)jack(parent,key,x,y,label,out?'out':'in',name)
 }
 function led(parent,id,x,y){position(create(parent,'div','led'),x,y).id=id}
 function utils(el,side){
  line(el,34,54,64,1);line(el,34,114,64,1);line(el,34,54,1,60);line(el,98,54,1,60)
  for(let i=0;i<4;i++)jack(el,'mult'+side+(i+1),34+i%2*64,i<2?54:114,'','mult')
  position(create(el,'div','mini','MULT '+side),66,142)
  for(const i of side==='A'?[1,2]:[3]){
   const y=i===2?444:201,name='ATT '+i
   dial(el,'atten'+i,66,y,'ATTENUATOR '+i,{min:-1})
   portsAt(el,[['attIn'+i,34,y+84,'INPUT'],['att'+i,98,y+84,'OUTPUT',1],['cv'+i,66,y+139,'CV IN']],name)
  }
 }
 Object.assign(formats,{
  spacing:x=>signed(+(x*5).toFixed(2))+' oct',aux:x=>hz(.07*(520/.07)**x),
  fAttack:formats.attack,fDecay:formats.decay,fRelease:formats.release,
  time:x=>p.delaySync?['1/32','1/16','1/8 T','1/8','1/8 ·','1/4','1/4 ·','1/2'][Math.round(7*x)]:duration(.035*(780/35)**x)
 })
 paths.Stairs='M0 11H4V6H8V1H12V6H16'
 paths.Random='M0 9Q3 -6 6 6T11 5T16 9'
 const arp=add('ARP / SEQ',240,0,'yellow')
 portsAt(arp,[['arpRate',35,54,'RATE / DIV IN'],['key',198,54,'CV OUT',1],['velocity',84,114,'VEL OUT',1],['gate',149,114,'GATE OUT',1]])
 dial(arp,'tempo',116,206,'RATE / DIV',{min:20,max:280});led(arp,'beatLed',162,182)
 toggle(arp,'mode',58,303,'MODE',['ARP','SEQ','REC'])
 toggle(arp,'direction',58,388,'DIRECTION',['ORD','FW/BW','RND'])
 toggle(arp,'bank',58,473,'OCT / BANK',['1','2','3'])
 dial(arp,'pattern',174,375,'SEQUENCE',{choices:['1','2','3','4']})
 for(const [i,id] of ['rest','tie','ratchet'].entries())cap(arp,id,43+i*73,556,id.toUpperCase(),['#5cc3ff','#98ff84','#ffce46'][i]).onclick=()=>editStep(id)
 const lfo=add('MODULATION',270,0)
 portsAt(lfo,[['rateIn',83,54,'RATE IN'],['noiseOut',180,54,'NOISE OUT',1],['syncIn',35,114,'SYNC IN'],['random',131,114,'S/H OUT',1],['lfo',227,114,'WAVE OUT',1]])
 dial(lfo,'rate',131,206,'RATE');led(lfo,'lfoLed',177,182)
 dial(lfo,'lwave',65,360,'WAVEFORM',{choices:[...modShapes,'Stairs','Random']})
 dial(lfo,'pitchAmt',197,360,'PITCH AMT',{inv:true})
 toggle(lfo,'assign',131,452,'PITCH MOD ASSIGN',['1 & 3','ALL','2 & 4'])
 dial(lfo,'cutAmt',65,556,'CUTOFF AMT',{inv:true});dial(lfo,'width',197,556,'PULSE WIDTH AMT')
 utils(add('UTILITIES',140,0),'A')
 const osc=add('OSCILLATORS',530,1,'blue')
 const mixer=add('MIXER',260,1)
 jack(mixer,'noiseIn',30,79,'NOISE IN');jack(mixer,'mix',223,79,'OUTPUT','out')
 dial(mixer,'noise',126,206,'NOISE')
 for(let i=1;i<=4;i++){
  const x=65+131*(i-1),name='OSC '+i
  if(i>1)line(osc,x-66,37,1,567)
  position(create(osc,'div','mini',i),x,39)
  portsAt(osc,[['pitch'+i,x-31,54,'PITCH IN'],['osc'+i,x+31,54,'WAVE OUT',1],['pwm'+i,x-31,114,'PWM IN'],['fm'+i,x+31,114,'LIN FM IN']],name)
  dial(osc,'oct'+i,x,206,'OCTAVE',{name,choices:['16′','8′','4′','2′']})
  dial(osc,'wave'+i,x,556,'WAVEFORM',{name,choices:shapes})
  if(i===1)button(osc,'sync',x,363,'SYNC ENABLE')
  else{
   formats['detune'+i]=v=>signed(+(v*(p.sync&&p['sync'+i]?24:7)).toFixed(2))+' st'
   dial(osc,'detune'+i,x,363,'FREQUENCY',{name,min:-1})
   button(osc,'sync'+i,x,459,`${i-1} → ${i}`).classList.add('tiny')
  }
  jack(mixer,'mix'+i,i%2?94:158,i<=2?54:114,`OSC ${i} IN`)
  dial(mixer,'vol'+i,i%2?62:190,i<=2?363:556,'OSCILLATOR '+i,{inv:true})
 }
 const filter=add('FILTERS',390,2,'green')
 portsAt(filter,[['filter1',42,54,'VCF 1 IN'],['filter2',142,54,'VCF 2 IN'],['vcf1',242,54,'VCF 1 OUT',1],['vcf2',342,54,'VCF 2 OUT',1],['cut1',92,114,'CUTOFF 1 IN'],['cut2',192,114,'CUTOFF 2 IN'],['envIn',292,114,'ENV AMT IN']])
 dial(filter,'cutoff',192,214,'CUTOFF')
 dial(filter,'res1',67,288,'RESONANCE 1');dial(filter,'res2',317,288,'RESONANCE 2')
 toggle(filter,'filterMode',192,363,'FILTER MODE',['SERIES','STEREO','PARALLEL'])
 dial(filter,'spacing',67,450,'SPACING',{min:-1});dial(filter,'env',317,450,'ENVELOPE AMT',{min:-1})
 dial(filter,'track',192,556,'KB TRACKING')
 const u=add('UTILITIES',140,1)
 utils(u,'B');dial(u,'aux',66,444,'LFO RATE');led(u,'auxLed',113,425)
 portsAt(u,[['auxRate',34,528,'RATE IN'],['tri',98,528,'TRI OUT',1],['square',66,583,'SQUARE OUT',1]],'AUX LFO')
 const eg=add('ENVELOPE GENERATORS',510,2)
 line(eg,251,35,1,568)
 for(const amp of [false,true]){
  const x=amp?314:62,name=amp?'AMPLITUDE':'FILTER EG'
  position(create(eg,'div','mini',name),x+63,48)
  portsAt(eg,[[amp?'aTrig':'fTrig',x,61,'TRIGGER IN'],[amp?'aEnv':'fEnv',x+126,61,'ENV OUT',1],[amp?'aEnd':'fEnd',x+63,114,'ENV END OUT',1]],name)
  dial(eg,amp?'attack':'fAttack',x,206,'ATTACK',{name})
  dial(eg,amp?'decay':'fDecay',x,374,'DECAY',{name})
  dial(eg,amp?'release':'fRelease',x,556,'RELEASE',{name})
  dial(eg,amp?'sustain':'fSustain',x+126,360,'SUSTAIN',{name,type:'fader'})
 }
 const delay=add('STEREO DELAY',260,0,'red')
 portsAt(delay,[['delay1',94,54,'INPUT 1'],['delay2',158,54,'INPUT 2'],['fb1',30,84,'FB CV IN'],['mixIn',222,84,'MIX IN'],['time1',94,114,'TIME 1 IN'],['time2',158,114,'TIME 2 IN']])
 dial(delay,'time',126,206,'TIME');led(delay,'delayLed',174,184)
 dial(delay,'spread',62,328,'SPACING',{min:-1});dial(delay,'feedback',190,328,'FEEDBACK')
 dial(delay,'delayMix',126,450,'MIX')
 button(delay,'pong',181,556,'PING PONG','#54d9fb')
 const sync=button(delay,'delaySync',71,556,'SYNC / TAP','#ffcd57')
 let times=[]
 sync.onclick=()=>{
  const now=performance.now()
  times=times.filter(t=>now-t<3000).slice(-3);times.push(now)
  if(times.length>=3){
   p.tapBpm=clip(Math.round(60000*(times.length-1)/(now-times[0])),20,280);p.delaySync=true
   status('Delay · '+p.tapBpm+' BPM')
  }else{p.delaySync=!p.delaySync;p.tapBpm=0}
  refresh()
 }
 const out=add('OUTPUT',140,2)
 portsAt(out,[['vca1',34,54,'VCA 1 IN'],['vca2',98,54,'VCA 2 IN'],['amp1',34,114,'VCA 1 CV IN'],['amp2',98,114,'VCA 2 CV IN']])
 dial(out,'volume',66,206,'MAIN VOLUME')
 toggle(out,'vcaMode',66,328,'VCA MODE',['ENV','SPLIT','DRONE'])
 position(create(out,'div','mini','PARAPHONY'),66,393)
 toggle(out,'voices',66,448,'VOICE MODE',['1','2','4'])
 button(out,'multi',66,556,'MULTI TRIG')
 dial(rear,'fine',69,48,'FINE TUNE',{min:-1})
 const rearPorts={main1:'EURO L',main2:'EURO R',wet1:'DELAY L',wet2:'DELAY R',delayClock:'SYNC IN',fb2:'FB 2 CV IN',expression:'EXP CV OUT',kbVel:'KB VEL OUT',pressure:'KB AT OUT',wheel:'MOD WHL OUT',kbCV:'KB CV OUT',kbGate:'KB GATE OUT',clockIn:'CLOCK IN',runIn:'ON / OFF IN',resetIn:'RESET IN',clock:'CLOCK OUT'}
 Object.entries(rearPorts).forEach(([key,label],i)=>jack(rear,key,190+i%8*166,i<8?34:103,label,label.endsWith(' IN')?'in':'out'))
 position(create(rear,'button','','Entrée audio'),1467,70).id='input'
}
