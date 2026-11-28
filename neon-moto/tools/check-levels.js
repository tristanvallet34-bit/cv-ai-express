// Vérifie que chaque niveau peut être terminé par le pilote automatique, avec chaque moto
const {run}=require('./sim.js');
let bad=0;
NM.LEVELS.forEach((lv,w)=>lv.forEach((def,l)=>{
  const res=NM.BIKES.map(b=>run(NM.buildLevel(def),{stats:b.stats}));
  const t=NM.buildLevel(def);
  const ok=res.every(r=>r.ok); if(!ok) bad++;
  console.log(`${w+1}-${l+1} ${def.name.padEnd(18)} len=${(t.finishX|0).toString().padStart(6)} jumps=${t.stats.jumps} loops=${t.stats.loops} gems=${t.stats.gems} ${ok?'OK  t='+res[0].t:'ÉCHEC '+JSON.stringify(res.map((r,i)=>r.ok?'ok':NM.BIKES[i].name+':'+r.why+'@'+r.x))}`);
}));
process.exit(bad?1:0);
