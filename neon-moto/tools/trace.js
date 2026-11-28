const {run}=require('./sim.js');
const [w,l,bi]=process.argv.slice(2).map(Number);
const def=NM.LEVELS[w-1][l-1]; const t=NM.buildLevel(def);
const r=run(t,{stats:NM.BIKES[bi||0].stats});
console.log(r); if(r.x){const m=t.marks.filter(m=>m.x<=r.x).slice(-3); console.log('pièces:',m.map(m=>m.tok+'@'+m.x+','+m.y).join('  '));}
// re-run with trace near failure
const b=new NM.Bike(NM.buildLevel(def),NM.BIKES[bi||0].stats); const tr=b.track; b.reset(0,-31,0,0,0,1);
let prevX=0; const rows=[];
for(let i=0;i<240*60;i++){const hold=NM.botInput(b,tr); const res=b.step(NM.PHYS.STEP,hold);
 for(const o of tr.objects){ if(prevX<=o.x&&b.x>o.x&&o.type==='grav') b.gdir=o.g; if(o.type==='portal'&&Math.hypot(b.x-o.x,b.y-o.y)<48){b.x+=o.to.x-o.x;b.y+=o.to.y-o.y;} if(o.type==='boost'&&b.grounded&&b.x>o.x&&b.x<o.x1)b.boost=1;}

 prevX=b.x;
 if(i%12==0) rows.push(`${(i/240).toFixed(2)} x=${b.x|0} y=${b.y|0} a=${b.a.toFixed(2)} v=${b.vx|0},${b.vy|0} av=${b.av.toFixed(1)} R${+b.rear}F${+b.front} hold=${+hold} g=${b.gdir}`);
 if(res||b.y>tr.maxY+1500||b.y<tr.minY-1500){break;}
}
console.log(rows.slice(-25).join('\n'));
