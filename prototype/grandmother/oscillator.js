export const sr=sampleRate, tau=2*Math.PI
export const clip=(x,l=0,h=1)=>Math.max(l,Math.min(x,h))
export const sat=x=>x*(27+x*x)/(27+9*x*x)
export const seconds=x=>.002*5000**x
function blep(t,d){
 if(t<d){t/=d;return 2*t-t*t-1}
 if(t>1-d){t=(t-1)/d;return t*t+2*t+1}
 return 0
}
export function wave(t,d,shape,pwm){
 if(!shape)return 1-4*Math.abs(t-.5)
 const edge=blep(t,d)
 if(shape===1)return 2*t-1-edge
 const w=clip((shape===2?.5:.25)+pwm,.025,.975)
 return (t<w?1:-1)+edge-blep(t<w?t-w+1:t-w,d)
}
