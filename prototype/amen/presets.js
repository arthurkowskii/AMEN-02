(function(){
'use strict'
const a=(dest,amount,offset=0,curve=0,slew=0)=>({dest,amount,offset,curve,slew})
const c=(src,dest,amount,offset=0,curve=0,slew=0,on=true)=>({src,dest,amount,offset,curve,slew,on})
const M=(name,...slots)=>({name,slots:[...slots,...Array(Math.max(0,4-slots.length)).fill(null)]})
const P=(name,params,macroValues,macros,matrix=[])=>({name,params,macroValues,macros,matrix})

const presets=[
P('Init',{},
 [.4,.2,.3,.1],
 [M('Matière',a('osc1.pos',.4),a('filter.cutoff',.3)),
  M('Souffle',a('sample.level',.5),a('ampEnv.attack',.35)),
  M('Espace',a('fx.mix',.5),a('fx.revMix',.4)),
  M('Dérive',a('lfo1.depth',.5),a('lfo1.rate',.3))],
 []),

P('Basse chaude',{
 'osc1.table':1,'osc1.pos':.2,'osc1.oct':1,'osc1.fine':0,'osc1.warp':.12,'osc1.fm':.05,'osc1.level':.78,
 'osc2.table':1,'osc2.pos':.55,'osc2.oct':1,'osc2.fine':-8,'osc2.level':.3,
 'sub.level':.55,'sub.knock':.4,'sub.decay':.28,'sub.drive':.25,
 'filter.cutoff':.38,'filter.res':.22,'filter.env':.55,'filter.drive':.25,'filter.track':.4,
 'env.ampA':.01,'env.ampD':.45,'env.ampS':.65,'env.ampR':.22,'env.filtA':.01,'env.filtD':.4,'env.filtS':.15,'env.filtR':.3,
 'fx.delayTime':.35,'fx.feedback':.25,'fx.mix':.08,'fx.revMix':.06,
 'lfo1.rate':.25,'lfo1.depth':.1
},[.4,.25,.2,.15],
 [M('Chaleur',a('filter.cutoff',.3),a('filter.drive',.35),a('osc1.warp',.2)),
  M('Sub',a('sub.level',.5),a('sub.knock',.35)),
  M('Espace',a('fx.mix',.45),a('fx.revMix',.3)),
  M('Mouvement',a('lfo1.depth',.4),a('lfo1.rate',.25))],
 [c('lfo1','osc1.pos',.08),c('vel','filter.cutoff',.2),c('knock','osc1.fm',.3)]),

P('Basse élastique',{
 'osc1.table':2,'osc1.pos':.1,'osc1.oct':1,'osc1.warp':.2,'osc1.fm':.15,'osc1.level':.78,
 'osc2.table':0,'osc2.pos':.3,'osc2.oct':1,'osc2.fine':12,'osc2.level':.15,
 'sub.level':.4,'sub.knock':.65,'sub.decay':.18,'sub.drive':.3,
 'filter.cutoff':.32,'filter.res':.48,'filter.env':.75,'filter.drive':.3,'filter.track':.5,
 'env.ampA':.005,'env.ampD':.3,'env.ampS':.25,'env.ampR':.18,'env.filtA':.005,'env.filtD':.32,'env.filtS':.05,'env.filtR':.2,
 'fx.delayTime':.4,'fx.mix':.12,'fx.revMix':.05
},[.35,.3,.15,.1],
 [M('Matière',a('osc1.warp',.4),a('osc1.fm',.3)),
  M('Knock',a('sub.knock',.4),a('filter.env',.25)),
  M('Espace',a('fx.mix',.4),a('fx.revMix',.25)),
  M('Dérive',a('lfo1.depth',.3),a('lfo1.rate',.2))],
 [c('filtEnv','osc1.fm',.35),c('vel','filter.env',.2),c('knock','osc1.fm',.2)]),

P('Basse faille',{
 'osc1.table':1,'osc1.pos':.45,'osc1.oct':1,'osc1.fine':-17,'osc1.warp':.25,'osc1.fm':.1,'osc1.level':.55,
 'osc2.table':1,'osc2.pos':.7,'osc2.oct':1,'osc2.fine':17,'osc2.level':.5,
 'sub.level':.45,'sub.knock':.25,'sub.decay':.35,'sub.drive':.35,
 'filter.cutoff':.42,'filter.res':.35,'filter.env':.35,'filter.drive':.4,'filter.track':.45,
 'env.ampA':.01,'env.ampD':.5,'env.ampS':.7,'env.ampR':.28,'env.filtA':.02,'env.filtD':.5,'env.filtS':.2,'env.filtR':.3,
 'lfo1.rate':.2,'lfo1.depth':.35,'fx.delayTime':.42,'fx.feedback':.3,'fx.mix':.12,'fx.revMix':.1
},[.45,.25,.25,.2],
 [M('Faille',a('osc1.pos',.35),a('osc2.pos',-.35),a('osc1.warp',.25)),
  M('Sub',a('sub.level',.4),a('sub.knock',.3)),
  M('Espace',a('fx.mix',.45),a('fx.revMix',.3)),
  M('Dérive',a('lfo1.depth',.45),a('lfo1.rate',.3))],
 [c('lfo1','filter.cutoff',.12),c('lfo1','osc1.pan',.25),c('vel','filter.cutoff',.15)]),

P('Lead cuivres',{
 'osc1.table':5,'osc1.pos':.6,'osc1.oct':2,'osc1.warp':.2,'osc1.fm':.1,'osc1.level':.7,
 'osc2.table':2,'osc2.pos':.3,'osc2.oct':2,'osc2.fine':8,'osc2.level':.35,
 'sub.level':.2,'sub.knock':.15,'sub.decay':.3,
 'filter.cutoff':.5,'filter.res':.25,'filter.env':.55,'filter.drive':.2,'filter.track':.7,
 'env.ampA':.06,'env.ampD':.5,'env.ampS':.8,'env.ampR':.4,'env.filtA':.1,'env.filtD':.5,'env.filtS':.3,'env.filtR':.4,
 'lfo2.rate':.38,'lfo2.depth':.3,'fx.delayTime':.45,'fx.feedback':.32,'fx.mix':.18,'fx.revMix':.18
},[.45,.2,.3,.25],
 [M('Cuivre',a('osc1.pos',.35),a('osc1.warp',.3),a('filter.cutoff',.2)),
  M('Souffle',a('sample.level',.4),a('ampEnv.attack',.2)),
  M('Espace',a('fx.mix',.45),a('fx.revMix',.35)),
  M('Vibrato',a('lfo2.depth',.4),a('lfo2.rate',.2))],
 [c('lfo2','osc1.pitch',.05),c('lfo2','osc2.pitch',.05),c('vel','filter.cutoff',.2)]),

P('Lead roseau',{
 'osc1.table':2,'osc1.pos':.25,'osc1.oct':2,'osc1.warp':.35,'osc1.fm':.2,'osc1.level':.72,
 'osc2.table':3,'osc2.pos':.55,'osc2.oct':2,'osc2.fine':-7,'osc2.level':.25,
 'sub.level':.15,'sub.knock':.2,'sub.decay':.3,
 'filter.cutoff':.55,'filter.res':.3,'filter.env':.4,'filter.drive':.12,'filter.track':.65,
 'env.ampA':.04,'env.ampD':.5,'env.ampS':.8,'env.ampR':.35,'env.filtA':.06,'env.filtD':.5,'env.filtS':.25,'env.filtR':.35,
 'lfo1.rate':.42,'lfo1.depth':.35,'fx.delayTime':.5,'fx.feedback':.38,'fx.mix':.22,'fx.revMix':.18,'fx.pingpong':1
},[.5,.25,.35,.3],
 [M('Roseau',a('osc1.warp',.35),a('osc1.fm',.25),a('filter.cutoff',.2)),
  M('Souffle',a('sample.level',.45),a('ampEnv.attack',.25)),
  M('Espace',a('fx.mix',.45),a('fx.revMix',.35)),
  M('Vibrato',a('lfo1.depth',.45),a('lfo1.rate',.2))],
 [c('lfo1','osc1.pitch',.05),c('lfo1','osc2.pitch',.05),c('filtEnv','osc1.pos',.15)]),

P('Clavier tirettes',{
 'osc1.table':4,'osc1.pos':.55,'osc1.oct':2,'osc1.warp':.05,'osc1.fm':.05,'osc1.level':.72,
 'osc2.table':4,'osc2.pos':.2,'osc2.oct':2,'osc2.fine':-6,'osc2.level':.4,
 'sub.level':.15,'sub.knock':.1,
 'filter.cutoff':.68,'filter.res':.1,'filter.env':.1,'filter.drive':.08,'filter.track':.8,
 'env.ampA':.01,'env.ampD':.35,'env.ampS':.9,'env.ampR':.25,'env.filtA':.05,'env.filtD':.4,'env.filtS':.4,'env.filtR':.3,
 'lfo1.rate':.18,'lfo1.depth':.2,'fx.delayTime':.55,'fx.feedback':.25,'fx.mix':.12,'fx.pingpong':1,'fx.revMix':.2
},[.4,.15,.35,.2],
 [M('Tirettes',a('osc1.pos',.35),a('osc2.pos',-.35),a('osc1.warp',.25)),
  M('Souffle',a('sample.level',.35),a('ampEnv.attack',.15)),
  M('Espace',a('fx.mix',.4),a('fx.revMix',.35)),
  M('Mouvement',a('lfo1.depth',.4),a('lfo1.rate',.2))],
 [c('lfo1','osc1.pos',.06),c('lfo1','osc2.pos',.06)]),

P('Clavier tines FM',{
 'osc1.table':0,'osc1.pos':.18,'osc1.oct':2,'osc1.warp':.1,'osc1.fm':.55,'osc1.level':.75,
 'osc2.table':0,'osc2.pos':.65,'osc2.oct':2,'osc2.fine':14,'osc2.level':.2,'osc2.fm':.1,
 'sub.level':.12,'sub.knock':.2,
 'filter.cutoff':.62,'filter.res':.12,'filter.env':.35,'filter.drive':.05,'filter.track':.7,
 'env.ampA':.002,'env.ampD':.55,'env.ampS':.15,'env.ampR':.4,'env.filtA':.002,'env.filtD':.45,'env.filtS':.1,'env.filtR':.35,
 'fx.delayTime':.48,'fx.feedback':.3,'fx.mix':.2,'fx.revMix':.2
},[.45,.2,.3,.15],
 [M('Métal',a('osc1.fm',.45),a('osc1.pos',.25)),
  M('Souffle',a('sample.level',.4),a('ampEnv.attack',.15)),
  M('Espace',a('fx.mix',.45),a('fx.revMix',.35)),
  M('Dérive',a('lfo1.depth',.3),a('lfo1.rate',.2))],
 [c('knock','osc1.fm',.3),c('vel','filter.cutoff',.25)]),

P('Nappe verre',{
 'osc1.table':0,'osc1.pos':.55,'osc1.oct':2,'osc1.warp':.25,'osc1.fm':.18,'osc1.pan':-.15,'osc1.level':.65,
 'osc2.table':3,'osc2.pos':.35,'osc2.oct':2,'osc2.fine':8,'osc2.pan':.2,'osc2.level':.45,
 'sub.level':.15,'sub.knock':.1,
 'filter.cutoff':.52,'filter.res':.2,'filter.env':.35,'filter.drive':.1,'filter.track':.5,
 'env.ampA':.55,'env.ampD':.6,'env.ampS':.85,'env.ampR':.7,'env.filtA':.45,'env.filtD':.6,'env.filtS':.35,'env.filtR':.65,
 'lfo1.rate':.16,'lfo1.depth':.3,'fx.delayTime':.55,'fx.feedback':.4,'fx.mix':.2,'fx.pingpong':1,'fx.revSize':.65,'fx.revMix':.35
},[.45,.25,.4,.35],
 [M('Verre',a('osc1.pos',.4),a('osc1.warp',.3),a('osc2.pos',-.3)),
  M('Souffle',a('sample.level',.45),a('ampEnv.attack',.2)),
  M('Espace',a('fx.mix',.45),a('fx.revMix',.4)),
  M('Dérive',a('lfo1.depth',.5),a('lfo1.rate',.25))],
 [c('lfo1','osc1.pos',.12),c('lfo1','filter.cutoff',.1),c('lfo1','osc2.pos',-.1)]),

P('Nappe vox',{
 'osc1.table':3,'osc1.pos':.4,'osc1.oct':2,'osc1.warp':.15,'osc1.fm':.08,'osc1.level':.7,
 'osc2.table':3,'osc2.pos':.7,'osc2.oct':2,'osc2.fine':-9,'osc2.level':.4,
 'sub.level':.2,'sub.knock':.1,
 'filter.cutoff':.58,'filter.res':.22,'filter.env':.25,'filter.track':.5,
 'env.ampA':.45,'env.ampD':.55,'env.ampS':.85,'env.ampR':.65,'env.filtA':.35,'env.filtD':.55,'env.filtS':.3,'env.filtR':.55,
 'lfo1.rate':.2,'lfo1.depth':.35,'lfo2.rate':.3,'lfo2.depth':.25,'fx.delayTime':.5,'fx.mix':.15,'fx.revMix':.4
},[.45,.3,.4,.35],
 [M('Voyelles',a('osc1.pos',.4),a('osc2.pos',-.4),a('osc1.warp',.25)),
  M('Souffle',a('sample.level',.4),a('ampEnv.attack',.2)),
  M('Espace',a('fx.mix',.35),a('fx.revMix',.45)),
  M('Dérive',a('lfo1.depth',.5),a('lfo2.depth',.4),a('lfo1.rate',.25))],
 [c('lfo1','osc1.pos',.14),c('lfo1','osc2.pos',-.14),c('lfo2','osc1.pan',.2),c('lfo2','osc2.pan',-.2)]),

P('Cordes lentes',{
 'osc1.table':1,'osc1.pos':.45,'osc1.oct':2,'osc1.fine':-7,'osc1.warp':.15,'osc1.level':.65,
 'osc2.table':2,'osc2.pos':.4,'osc2.oct':2,'osc2.fine':7,'osc2.level':.55,
 'sub.level':.18,'sub.knock':.1,
 'filter.cutoff':.5,'filter.res':.18,'filter.env':.3,'filter.drive':.12,'filter.track':.6,
 'env.ampA':.35,'env.ampD':.55,'env.ampS':.85,'env.ampR':.6,'env.filtA':.3,'env.filtD':.55,'env.filtS':.3,'env.filtR':.55,
 'lfo1.rate':.15,'lfo1.depth':.25,'lfo2.rate':.2,'lfo2.depth':.2,'fx.delayTime':.5,'fx.mix':.15,'fx.revMix':.32
},[.45,.3,.35,.3],
 [M('Cordes',a('osc1.pos',.35),a('osc2.pos',-.35),a('filter.cutoff',.2)),
  M('Souffle',a('sample.level',.4),a('ampEnv.attack',.2)),
  M('Espace',a('fx.mix',.4),a('fx.revMix',.4)),
  M('Dérive',a('lfo1.depth',.45),a('lfo2.depth',.35),a('lfo1.rate',.2))],
 [c('lfo1','osc1.pos',.08),c('lfo2','osc2.pos',-.08),c('lfo1','osc1.pan',.12)]),

P('Pincé Koto',{
 'osc1.table':2,'osc1.pos':.3,'osc1.oct':2,'osc1.warp':.4,'osc1.fm':.25,'osc1.level':.75,
 'osc2.table':0,'osc2.pos':.5,'osc2.oct':2,'osc2.fine':12,'osc2.level':.2,
 'sub.level':.2,'sub.knock':.3,'sub.decay':.2,
 'filter.cutoff':.48,'filter.res':.3,'filter.env':.55,'filter.drive':.15,'filter.track':.7,
 'env.ampA':.002,'env.ampD':.45,'env.ampS':.1,'env.ampR':.3,'env.filtA':.002,'env.filtD':.4,'env.filtS':.05,'env.filtR':.3,
 'fx.delayTime':.48,'fx.feedback':.42,'fx.mix':.28,'fx.pingpong':1,'fx.revMix':.15
},[.5,.2,.4,.25],
 [M('Koto',a('osc1.warp',.35),a('osc1.pos',.3),a('filter.cutoff',.2)),
  M('Souffle',a('sample.level',.4),a('ampEnv.attack',.15)),
  M('Espace',a('fx.mix',.45),a('fx.revMix',.3)),
  M('Dérive',a('lfo1.depth',.3),a('lfo1.rate',.2))],
 [c('knock','osc1.fm',.35),c('filtEnv','osc1.pos',.25),c('vel','filter.cutoff',.25)]),

P('Percu membrane',{
 'osc1.table':0,'osc1.pos':.1,'osc1.oct':2,'osc1.warp':.1,'osc1.fm':.1,'osc1.level':.25,
 'osc2.table':1,'osc2.pos':.2,'osc2.oct':2,'osc2.level':.15,
 'sub.level':.9,'sub.knock':.85,'sub.decay':.22,'sub.drive':.3,'sub.oct':1,
 'sample.source':0,'sample.level':.15,'sample.tone':.5,
 'filter.cutoff':.42,'filter.res':.2,'filter.env':.35,'filter.drive':.25,'filter.track':.2,
 'env.ampA':.001,'env.ampD':.25,'env.ampS':.0,'env.ampR':.2,'env.filtA':.001,'env.filtD':.22,'env.filtS':0,'env.filtR':.2,
 'fx.delayTime':.35,'fx.mix':.05,'fx.revMix':.08
},[.5,.3,.15,.1],
 [M('Membrane',a('sub.knock',.35),a('sub.decay',.25),a('osc1.fm',.3)),
  M('Souffle',a('sample.level',.6),a('sample.tone',.3)),
  M('Espace',a('fx.mix',.35),a('fx.revMix',.3)),
  M('Dérive',a('lfo1.depth',.25),a('lfo1.rate',.2))],
 [c('knock','osc1.fm',.4),c('knock','filter.cutoff',.15),c('vel','amp.level',.2)]),

P('Percu bronze',{
 'osc1.table':0,'osc1.pos':.6,'osc1.oct':3,'osc1.warp':.2,'osc1.fm':.5,'osc1.level':.6,
 'osc2.table':0,'osc2.pos':.25,'osc2.oct':3,'osc2.fine':23,'osc2.level':.35,
 'sub.level':.2,'sub.knock':.5,'sub.decay':.15,
 'filter.cutoff':.5,'filter.res':.25,'filter.env':.3,'filter.drive':.1,'filter.track':.5,
 'env.ampA':.001,'env.ampD':.7,'env.ampS':.05,'env.ampR':.6,'env.filtA':.001,'env.filtD':.6,'env.filtS':.05,'env.filtR':.5,
 'lfo1.rate':.35,'lfo1.depth':.2,'fx.delayTime':.5,'fx.feedback':.4,'fx.mix':.22,'fx.revMix':.25
},[.5,.25,.4,.2],
 [M('Bronze',a('osc1.fm',.4),a('osc1.pos',.25),a('osc1.warp',.25)),
  M('Souffle',a('sample.level',.4),a('ampEnv.decay',.2)),
  M('Espace',a('fx.mix',.45),a('fx.revMix',.4)),
  M('Dérive',a('lfo1.depth',.35),a('lfo1.rate',.2))],
 [c('knock','osc1.fm',.5),c('lfo1','osc2.pos',.1),c('vel','filter.cutoff',.2)]),

P('Rythme relais',{
 'osc1.table':3,'osc1.pos':.5,'osc1.oct':2,'osc1.warp':.2,'osc1.fm':.15,'osc1.level':.6,
 'osc2.table':2,'osc2.pos':.35,'osc2.oct':2,'osc2.level':.3,
 'sub.level':.2,'sub.knock':.2,
 'filter.cutoff':.45,'filter.res':.35,'filter.env':.4,'filter.drive':.15,'filter.track':.5,
 'env.ampA':.01,'env.ampD':.45,'env.ampS':.6,'env.ampR':.35,'env.filtA':.04,'env.filtD':.45,'env.filtS':.2,'env.filtR':.35,
 'lfo1.rate':.5,'lfo1.wave':3,'lfo1.depth':.8,'fx.delayTime':.5,'fx.feedback':.4,'fx.mix':.28,'fx.pingpong':1,'fx.revMix':.15
},[.4,.2,.35,.45],
 [M('Relais',a('osc1.pos',.3),a('filter.cutoff',.25),a('osc1.warp',.25)),
  M('Souffle',a('sample.level',.4),a('ampEnv.attack',.15)),
  M('Espace',a('fx.mix',.45),a('fx.revMix',.3)),
  M('Pulsation',a('lfo1.depth',.3),a('lfo1.rate',.25))],
 [c('lfo1','amp.level',.45),c('lfo1','filter.cutoff',.12),c('lfo1','osc1.pos',.1)]),

P('Drone marée',{
 'osc1.table':3,'osc1.pos':.3,'osc1.oct':2,'osc1.warp':.25,'osc1.fm':.1,'osc1.level':.6,
 'osc2.table':0,'osc2.pos':.5,'osc2.oct':2,'osc2.fine':-8,'osc2.level':.4,
 'sub.level':.25,'sub.knock':.15,
 'filter.cutoff':.5,'filter.res':.25,'filter.env':.2,'filter.drive':.1,'filter.track':.5,
 'env.ampA':.7,'env.ampD':.6,'env.ampS':.9,'env.ampR':.8,'env.filtA':.6,'env.filtD':.6,'env.filtS':.4,'env.filtR':.7,
 'lfo1.rate':.1,'lfo1.depth':.5,'lfo2.rate':.14,'lfo2.depth':.4,'fx.delayTime':.6,'fx.feedback':.5,'fx.mix':.3,'fx.pingpong':1,'fx.revSize':.7,'fx.revMix':.45
},[.5,.35,.45,.5],
 [M('Marée',a('osc1.pos',.35),a('osc2.pos',-.35),a('osc1.warp',.25)),
  M('Souffle',a('sample.level',.45),a('ampEnv.attack',.2)),
  M('Espace',a('fx.mix',.45),a('fx.revMix',.45)),
  M('Dérive',a('lfo1.depth',.4),a('lfo2.depth',.4),a('lfo1.rate',.2))],
 [c('lfo1','osc1.pos',.2),c('lfo1','osc1.warp',.15),c('lfo2','osc2.pos',.2),c('lfo2','filter.cutoff',.15),c('lfo1','filter.cutoff',.1)]),

P('Sonar',{
 'osc1.table':0,'osc1.pos':.05,'osc1.oct':2,'osc1.warp':.05,'osc1.fm':.05,'osc1.level':.7,
 'osc2.table':0,'osc2.pos':.3,'osc2.oct':2,'osc2.level':.15,
 'sub.level':.25,'sub.knock':.3,'sub.decay':.4,
 'filter.cutoff':.62,'filter.res':.15,'filter.env':.2,'filter.track':.5,
 'env.ampA':.005,'env.ampD':.5,'env.ampS':.25,'env.ampR':.6,'env.filtA':.005,'env.filtD':.5,'env.filtS':.2,'env.filtR':.5,
 'lfo1.rate':.4,'lfo1.depth':.3,'fx.delayTime':.65,'fx.feedback':.62,'fx.mix':.42,'fx.pingpong':1,'fx.revMix':.28
},[.45,.25,.5,.3],
 [M('Sonar',a('osc1.fm',.35),a('osc1.pos',.3),a('filter.cutoff',.15)),
  M('Souffle',a('sample.level',.4),a('ampEnv.attack',.15)),
  M('Espace',a('fx.mix',.4),a('fx.revMix',.35)),
  M('Dérive',a('lfo1.depth',.4),a('lfo1.rate',.2))],
 [c('filtEnv','osc1.pitch',.15),c('lfo1','osc1.pitch',.04)]),

P('Fracture',{
 'osc1.table':1,'osc1.pos':.7,'osc1.oct':2,'osc1.warp':.5,'osc1.fm':.35,'osc1.level':.6,
 'osc2.table':2,'osc2.pos':.5,'osc2.oct':2,'osc2.fine':31,'osc2.level':.35,
 'sub.level':.2,'sub.knock':.4,'sub.decay':.25,
 'filter.cutoff':.5,'filter.res':.35,'filter.env':.3,'filter.drive':.2,'filter.track':.5,
 'env.ampA':.01,'env.ampD':.5,'env.ampS':.5,'env.ampR':.4,'env.filtA':.02,'env.filtD':.5,'env.filtS':.2,'env.filtR':.4,
 'lfo1.rate':.45,'lfo1.wave':4,'lfo1.depth':.5,'fx.delayTime':.45,'fx.feedback':.35,'fx.mix':.2,'fx.revMix':.2
},[.45,.3,.3,.4],
 [M('Fracture',a('osc1.warp',.4),a('osc1.fm',.35),a('filter.cutoff',.2)),
  M('Souffle',a('sample.level',.4),a('ampEnv.attack',.15)),
  M('Espace',a('fx.mix',.4),a('fx.revMix',.35)),
  M('Dérive',a('lfo1.depth',.4),a('lfo1.rate',.3))],
 [c('osc2','filter.cutoff',.12),c('osc1','filter.cutoff',.08),c('lfo1','osc2.fm',.3),c('filtEnv','osc1.warp',.25)]),

P('Souffle',{
 'osc1.table':3,'osc1.pos':.3,'osc1.oct':2,'osc1.warp':.15,'osc1.fm':.08,'osc1.level':.25,
 'osc2.level':0,
 'sub.level':.1,'sub.knock':.1,
 'sample.source':0,'sample.level':.65,'sample.tone':.55,
 'filter.cutoff':.5,'filter.res':.35,'filter.env':.2,'filter.type':1,'filter.slope':0,'filter.track':.5,
 'env.ampA':.35,'env.ampD':.5,'env.ampS':.8,'env.ampR':.6,'env.filtA':.3,'env.filtD':.5,'env.filtS':.3,'env.filtR':.5,
 'lfo1.rate':.18,'lfo1.depth':.3,'fx.delayTime':.55,'fx.feedback':.35,'fx.mix':.15,'fx.revMix':.4
},[.45,.5,.35,.3],
 [M('Souffle',a('sample.level',.35),a('sample.tone',.3),a('filter.cutoff',.2)),
  M('Voyelles',a('osc1.pos',.35),a('osc1.level',.35)),
  M('Espace',a('fx.mix',.4),a('fx.revMix',.4)),
  M('Dérive',a('lfo1.depth',.4),a('lfo1.rate',.25))],
 [c('lfo1','sample.level',.15),c('lfo1','filter.cutoff',.12),c('filtEnv','sample.tone',.15)]),

P('Verre brisé',{
 'osc1.table':0,'osc1.pos':.75,'osc1.oct':3,'osc1.warp':.35,'osc1.fm':.45,'osc1.level':.6,
 'osc2.table':0,'osc2.pos':.4,'osc2.oct':2,'osc2.fine':19,'osc2.level':.3,
 'sub.level':.15,'sub.knock':.3,
 'filter.cutoff':.55,'filter.res':.3,'filter.env':.3,'filter.track':.5,
 'env.ampA':.001,'env.ampD':.35,'env.ampS':.15,'env.ampR':.5,'env.filtA':.001,'env.filtD':.35,'env.filtS':.1,'env.filtR':.45,
 'lfo1.rate':.5,'lfo1.wave':4,'lfo1.depth':.6,'fx.delayTime':.45,'fx.feedback':.45,'fx.mix':.25,'fx.pingpong':1,'fx.revMix':.25
},[.5,.25,.4,.4],
 [M('Verre',a('osc1.pos',.3),a('osc1.fm',.35),a('osc1.warp',.3)),
  M('Souffle',a('sample.level',.4),a('ampEnv.decay',.15)),
  M('Espace',a('fx.mix',.45),a('fx.revMix',.35)),
  M('Dérive',a('lfo1.depth',.4),a('lfo1.rate',.25))],
 [c('lfo1','osc1.pitch',.04),c('lfo1','osc2.pos',.2),c('lfo1','filter.cutoff',.1),c('knock','osc1.fm',.4)]),

P('Chœur vox',{
 'osc1.table':3,'osc1.pos':.5,'osc1.oct':2,'osc1.fine':-5,'osc1.warp':.15,'osc1.fm':.08,'osc1.pan':-.25,'osc1.level':.6,
 'osc2.table':3,'osc2.pos':.65,'osc2.oct':2,'osc2.fine':6,'osc2.pan':.25,'osc2.level':.6,
 'sub.level':.15,'sub.knock':.1,
 'filter.cutoff':.6,'filter.res':.2,'filter.env':.2,'filter.drive':.05,'filter.track':.6,
 'env.ampA':.3,'env.ampD':.55,'env.ampS':.85,'env.ampR':.6,'env.filtA':.25,'env.filtD':.55,'env.filtS':.3,'env.filtR':.55,
 'lfo1.rate':.22,'lfo1.depth':.25,'lfo2.rate':.27,'lfo2.wave':0,'lfo2.depth':.25,'fx.delayTime':.55,'fx.feedback':.35,'fx.mix':.16,'fx.pingpong':1,'fx.revMix':.4
},[.45,.3,.4,.35],
 [M('Chœur',a('osc1.pos',.35),a('osc2.pos',-.35),a('osc1.pan',.25)),
  M('Souffle',a('sample.level',.4),a('ampEnv.attack',.2)),
  M('Espace',a('fx.mix',.35),a('fx.revMix',.45)),
  M('Dérive',a('lfo1.depth',.4),a('lfo2.depth',.4),a('lfo1.rate',.2))],
 [c('lfo1','osc1.pos',.1),c('lfo2','osc2.pos',.1),c('lfo2','osc1.pan',.1)]),

P('Métal frappé',{
 'osc1.table':0,'osc1.pos':.55,'osc1.oct':2,'osc1.warp':.25,'osc1.fm':.65,'osc1.level':.55,
 'osc2.table':1,'osc2.pos':.4,'osc2.oct':2,'osc2.fine':27,'osc2.level':.35,
 'sub.level':.5,'sub.knock':.7,'sub.decay':.2,'sub.drive':.35,
 'filter.cutoff':.45,'filter.res':.28,'filter.env':.4,'filter.drive':.2,'filter.track':.5,
 'env.ampA':.001,'env.ampD':.5,'env.ampS':.05,'env.ampR':.45,'env.filtA':.001,'env.filtD':.45,'env.filtS':.05,'env.filtR':.4,
 'fx.delayTime':.42,'fx.feedback':.32,'fx.mix':.2,'fx.revMix':.2
},[.5,.25,.35,.25],
 [M('Métal',a('osc1.fm',.45),a('osc1.pos',.25),a('osc1.warp',.25)),
  M('Souffle',a('sample.level',.45),a('ampEnv.decay',.2)),
  M('Espace',a('fx.mix',.4),a('fx.revMix',.35)),
  M('Dérive',a('lfo1.depth',.3),a('lfo1.rate',.2))],
 [c('knock','osc1.fm',.5),c('knock','osc2.fm',.25),c('knock','filter.cutoff',.12),c('vel','filter.cutoff',.2)]),

P('Dérive lente',{
 'osc1.table':3,'osc1.pos':.2,'osc1.oct':2,'osc1.warp':.2,'osc1.fm':.12,'osc1.pan':-.15,'osc1.level':.55,
 'osc2.table':1,'osc2.pos':.6,'osc2.oct':2,'osc2.fine':-12,'osc2.pan':.2,'osc2.level':.4,
 'sub.level':.25,'sub.knock':.15,
 'filter.cutoff':.48,'filter.res':.3,'filter.env':.25,'filter.drive':.15,'filter.track':.5,
 'env.ampA':.6,'env.ampD':.6,'env.ampS':.88,'env.ampR':.8,'env.filtA':.5,'env.filtD':.6,'env.filtS':.35,'env.filtR':.7,
 'lfo1.rate':.08,'lfo1.depth':.6,'lfo2.rate':.11,'lfo2.wave':1,'lfo2.depth':.5,'fx.delayTime':.62,'fx.feedback':.52,'fx.mix':.3,'fx.pingpong':1,'fx.revSize':.72,'fx.revMix':.5
},[.55,.35,.45,.5],
 [M('Dérive',a('osc1.pos',.35),a('osc1.warp',.3),a('osc2.pos',-.3)),
  M('Souffle',a('sample.level',.45),a('ampEnv.attack',.2)),
  M('Espace',a('fx.mix',.45),a('fx.revMix',.45)),
  M('Marée',a('lfo1.depth',.35),a('lfo2.depth',.35),a('lfo1.rate',.25))],
 [c('lfo1','osc1.pos',.18),c('lfo1','filter.cutoff',.14),c('lfo2','osc2.pitch',.03),c('lfo2','osc2.pos',.16),c('lfo1','osc1.warp',.12)]),

P('Givre',{
 'osc1.table':0,'osc1.pos':.38,'osc1.oct':1,'osc1.fine':7,'osc1.warp':.22,'osc1.fm':.12,'osc1.pan':-.08,'osc1.level':.74,
 'osc2.table':2,'osc2.pos':.3,'osc2.oct':2,'osc2.fine':-9,'osc2.warp':.1,'osc2.fm':.05,'osc2.pan':.25,'osc2.level':.22,
 'sub.level':.25,'sub.knock':.25,'sub.decay':.3,'sub.drive':.1,
 'sample.source':0,'sample.level':.18,'sample.tone':.6,
 'filter.cutoff':.58,'filter.res':.25,'filter.env':.4,'filter.drive':.12,'filter.track':.6,'filter.type':0,'filter.slope':1,'filter.vel':.35,
 'env.ampA':.5,'env.ampD':.68,'env.ampS':.72,'env.ampR':.72,'env.filtA':.55,'env.filtD':.68,'env.filtS':.3,'env.filtR':.7,
 'lfo1.rate':.22,'lfo1.wave':0,'lfo1.depth':.35,'lfo2.rate':.4,'lfo2.wave':1,'lfo2.depth':.15,
 'fx.delayTime':.5,'fx.feedback':.38,'fx.damp':.45,'fx.mix':.22,'fx.pingpong':1,'fx.revSize':.65,'fx.revDamp':.5,'fx.revMix':.2
},[.38,.20,.25,.10],
 [M('Matière',a('osc1.pos',.45),a('osc1.warp',.5),a('filter.cutoff',.18)),
  M('Souffle',a('sample.level',.6),a('ampEnv.attack',.25),a('filter.env',.2)),
  M('Espace',a('fx.mix',.55),a('fx.revMix',.45),a('fx.feedback',.25)),
  M('Dérive',a('lfo1.depth',.5),a('lfo1.rate',.2),a('osc1.pitch',.08))],
 [c('lfo1','filter.cutoff',.12),c('knock','osc1.fm',.25),c('filtEnv','osc1.pos',.12)])
]

window.AmenPresets=presets
})()
