(function(){
'use strict'
const N=1024,FRAMES=9,NAMES=['GLASS','COPPER','REED','VOX','ORGAN','BRASS']
const bell=(h,c,w)=>Math.exp(-.5*((h-c)/w)**2)

function build(){
 const sin=Array.from({length:32},(_,h)=>Float32Array.from({length:N},(_,i)=>Math.sin((h+1)*i*2*Math.PI/N)))
 const banks=[]
 for(let bank=0;bank<NAMES.length;bank++){
  const frames=[]
  for(let f=0;f<FRAMES;f++){
   const t=f/(FRAMES-1),data=new Float32Array(N)
   for(let n=1;n<=32;n++){
    let g
    if(bank===0){
     g=n===1?.55:.35*bell(n,5.5,1.4)+t*(bell(n,3+17*t,.85)+.52*bell(n,6+24*t,1.3))+.12*t*bell(n,27-8*t,1.8)
    }else if(bank===1){
     g=Math.pow(n,-1.15+.62*t)*(n===1?.82:1)*(.72+.28*Math.cos(n*.9+t*2))
     g+=.35*t*bell(n,3+9*t,1.8)
    }else if(bank===2){
     g=(n%2?1:.1+.28*t)*Math.pow(n,-.88+.2*t)*(n===1?.8:1)+.22*bell(n,5+6*t,1.2)
    }else if(bank===3){
     g=(n===1?.6:0)+.75*bell(n,2+6*t,1.05)+.52*bell(n,8+14*t,1.55)+.22*bell(n,19+7*t,2.1)+.1/n
    }else if(bank===4){
     const bars=[1,2,3,4,6,8,10,12,16]
     g=bars.includes(n)?(n===1?.72:.65/(1+.22*n))*(.45+.55*bell(n,2+11*t,3.2)+.35*Math.cos(t*Math.PI*n/4)**2):0
     g+=.22*bell(n,7+5*t,2.2)
    }else{
     g=(n===1?.8:1)/Math.pow(n,.92-.18*t)*(.42+.58*bell(n,3+7*t,2.6))+.25*bell(n,9+4*t,2.4)*t
    }
    if(Math.abs(g)<1e-5)continue
    const row=sin[n-1]
    for(let i=0;i<N;i++)data[i]+=g*row[i]
   }
   let mean=0,peak=1e-6
   for(let i=0;i<N;i++)mean+=data[i]/N
   for(let i=0;i<N;i++){data[i]-=mean;peak=Math.max(peak,Math.abs(data[i]))}
   const out=new Float32Array(N+1)
   for(let i=0;i<N;i++)out[i]=data[i]/peak
   out[N]=out[0]
   frames.push(out)
  }
  banks.push(frames)
 }
 return banks
}

function read(banks,bank,pos,phase,warp){
 let x=phase-Math.floor(phase)
 const f=Math.max(0,Math.min(FRAMES-1.000001,pos*(FRAMES-1)))
 const j=f|0,u=f-j,idx=x*N,i=idx|0,frac=idx-i
 const a=banks[bank][j],b=banks[bank][j+1]
 const s=(a[i]+(a[i+1]-a[i])*frac)*(1-u)+(b[i]+(b[i+1]-b[i])*frac)*u
 if(warp<=.0001)return s
 const y=s*(1+warp*3)
 const m=((y+1)%4+4)%4
 return (m>2?4-m:m)-1
}

window.AmenTables={N,FRAMES,NAMES,build,read}
})()
