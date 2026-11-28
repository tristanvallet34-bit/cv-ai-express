// Charge les scripts du jeu dans Node et simule un niveau avec le pilote automatique
const fs=require('fs'),path=require('path'),vm=require('vm');
globalThis.NM={};
for(const f of ['util','track','physics','levels']){const p=path.join(__dirname,'..','js',f+'.js'); if(fs.existsSync(p)) vm.runInThisContext(fs.readFileSync(p,'utf8'),{filename:p});}
function run(track,{maxT=120,stats,log}={}){
  const b=new NM.Bike(track,stats); b.reset(0,-31,0,0,0,1);
  const h=NM.PHYS.STEP; let t=0, prevX=b.x, maxV=0, events=[];
  const objs=track.objects;
  while(t<maxT){
    const hold=NM.botInput(b,track);
    const r=b.step(h,hold); t+=h;
    if(r==='crash') return {ok:false,why:'crash',x:b.x|0,y:b.y|0,t:t.toFixed(1)};
    for(const o of objs){ if(prevX<=o.x && b.x>o.x){
      if(o.type==='grav'){ b.gdir=o.g; }
      if(o.type==='finish') return {ok:true,t:t.toFixed(1),maxV:maxV|0,events:events.length};
    }
      if(o.type==='portal' && Math.hypot(b.x-o.x,b.y-o.y)<48){ b.x+=o.to.x-o.x; b.y+=o.to.y-o.y; }
      if(o.type==='boost' && b.grounded && b.x>o.x && b.x<o.x1){ b.boost=1; }
    }
    
    prevX=b.x; maxV=Math.max(maxV,b.speed);
    if(b.y>track.maxY+1500||b.y<track.minY-1500) return {ok:false,why:'fall',x:b.x|0,t:t.toFixed(1)};
    if(log && Math.round(t/h)%120===0) console.log(t.toFixed(1),b.x|0,b.y|0,b.a.toFixed(2),b.speed|0,b.rear,b.front);
  }
  return {ok:false,why:'timeout',x:b.x|0,y:b.y|0};
}
module.exports={run};
if(require.main===module){
  const def={track:process.argv[2]||'F600 J150,60,240,40 F400 O110 F600 E',hints:[]};
  console.log(run(NM.buildLevel(def),{log:true}));
}
