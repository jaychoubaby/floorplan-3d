// 无依赖：校验照片尺寸、分区覆盖、洞口和漫游通路。运行 node scripts/validate-plan.cjs。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root=path.join(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const app=read('js/app.js');
const between=(a,b)=>app.slice(app.indexOf(a),app.indexOf(b,app.indexOf(a)));
for (const file of ['js/bootstrap.js','js/app.js','js/view3d.js']) new vm.Script(read(file).replace(/^import .*;$/gm,''),{filename:file});
const registry=JSON.parse(read('plans/registry.json'));
assert.equal(registry.length,7);
assert.equal(new Set(registry.map(p=>p.slug)).size,7);
const storage=new Map(),stores=[];
const sourceChecks={
  '102':{size:[11200,10350],rooms:[['master',3600,4500],['secondary',3050,3300],['gbath',1800,3300],['kitchen',2450,3000]]},
  '105':{size:[11200,11100],rooms:[['master',3600,4500],['secondary',3050,3100],['kitchen',1900,3100]]},
  '121':{size:[12600,12900],rooms:[['master',4050,4650],['secondary',3200,3600],['secondary2',3100,3250],['kitchen',2500,2450]]},
  '122':{size:[12600,12600],rooms:[['master',4050,4600],['secondary',3200,3600],['secondary2',3100,3250],['kitchen',2450,2450]]},
  '126':{size:[12600,12950],rooms:[['master',4050,4600],['secondary',3200,3650],['kitchen',2400,2400]]},
  '126-jia-di':{size:[12700,13650],rooms:[['master',4100,4650],['secondary',3150,3650],['secondary2',3650,3200],['kitchen',2500,3200]]},
  '138':{size:[13000,13400],rooms:[['secondary',3250,4950],['secondary2',2850,3200],['kitchen',2400,3200],['mbath',1750,3200],['hall',2450,1250]]}
};
for (const item of registry) {
const data=JSON.parse(read('plans/'+item.slug+'.json'));
const context=vm.createContext({data,localStorage:{getItem:k=>storage.get(k)??null}});
vm.runInContext('const {plan:PLAN,walls:WALLS,windows:WINS,doors:DOORS,slides:SLIDES,rooms:ROOMS,dimensions:DIMENSIONS}=data;'
  +between('const MATS =','// 家具库：')
  +between('function defaultFurniture()','const PX_MM =')
  +'\nthis.result={PLAN,WALLS,WINS,DOORS,SLIDES,ROOMS,DIMENSIONS,MATS,STORE,defaultState,fixState,load};',context);
const {PLAN,WALLS,WINS,DOORS,SLIDES,ROOMS,DIMENSIONS,MATS,STORE,defaultState,fixState,load}=context.result;
const area = p => Math.abs(p.reduce((s, [x,y], i) => {
  const q = p[(i+1)%p.length]; return s+x*q[1]-q[0]*y;
}, 0))/2/1e6;
const inside = ([x,y], p) => {
  let hit = false;
  for (let i=0,j=p.length-1; i<p.length; j=i++) {
    const a=p[i], b=p[j];
    if ((a[1]>y)!==(b[1]>y) && x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]) hit=!hit;
  }
  return hit;
};
const span = (p, axis) => Math.max(...p.map(v=>v[axis]))-Math.min(...p.map(v=>v[axis]));
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-8, `${a} != ${b}`);
const source=sourceChecks[PLAN.slug];
assert.deepEqual([PLAN.width,PLAN.depth],source.size);
assert.equal(span(PLAN.boundary,0),PLAN.width);
assert.equal(span(PLAN.boundary,1),PLAN.depth);
assert.equal(PLAN.slug,item.slug);
assert.equal(PLAN.id,'baisha-'+item.slug);
near(ROOMS.reduce((a,r)=>a+area(r.poly),0),area(PLAN.boundary));
const indoor=ROOMS.filter(r=>r.counted!==false).reduce((a,r)=>a+area(r.poly),0);
assert.ok(Math.abs(indoor-PLAN.sourceArea)<.1,PLAN.slug+' indoor area agrees with source annotation');
assert.equal(new Set(ROOMS.map(r=>r.id)).size,ROOMS.length);
for (const [id,w,d] of source.rooms) {
  const r=ROOMS.find(r=>r.id===id);
  assert.equal(span(r.poly,0),w,PLAN.slug+' '+id+' width');
  assert.equal(span(r.poly,1),d,PLAN.slug+' '+id+' depth');
}
if (PLAN.slug==='102') near(area(PLAN.boundary),102.615);
for (const r of ROOMS) {
  assert.ok(MATS[r.mat],r.id+' material');
  assert.ok(inside(r.at,r.poly),r.id+' label inside room');
  assert.ok(Number.isFinite(r.sourceArea) && r.sourceArea>0,r.id+' original area annotation');
  if(PLAN.slug==='102') assert.ok(Math.abs(area(r.poly)-r.sourceArea)<.06,r.id+' source area');
}
// 所有边均平行坐标轴，在每个边界分割的小矩形中取点，可精确排查分区空洞/重叠。
const polys=[PLAN.boundary,...ROOMS.map(r=>r.poly)];
const axes=[0,1].map(axis=>[...new Set(polys.flatMap(p=>p.map(v=>v[axis])))].sort((a,b)=>a-b));
for (let i=1;i<axes[0].length;i++) for (let j=1;j<axes[1].length;j++) {
  const p=[(axes[0][i-1]+axes[0][i])/2,(axes[1][j-1]+axes[1][j])/2];
  assert.equal(ROOMS.filter(r=>inside(p,r.poly)).length,inside(p,PLAN.boundary)?1:0,'zone coverage at '+p);
}
const overlaps = (a,b) => Math.min(a[2],b[2])>Math.max(a[0],b[0]) && Math.min(a[3],b[3])>Math.max(a[1],b[1]);
const openings=[...WINS,...DOORS.map(d=>d.rect),...SLIDES.map(d=>d.rect)];
for (const r of [...WALLS,...openings]) {
  assert.ok(r.slice(0,4).every(Number.isFinite));
  assert.ok(r[2]>r[0] && r[3]>r[1],'positive rectangle '+r.slice(0,4));
  assert.ok(r[0]>=0 && r[1]>=0 && r[2]<=PLAN.width && r[3]<=PLAN.depth,'within dimensions');
}
for (const r of openings) for (const w of WALLS) assert.ok(!overlaps(r,w),'wall blocks opening '+r.slice(0,4));
for (const d of DOORS) {
  assert.equal(Math.max(d.rect[2]-d.rect[0],d.rect[3]-d.rect[1]),d.len,d.name+' width');
  assert.equal(Math.hypot(...d.c),1);
  assert.equal(Math.hypot(...d.o),1);
  near(d.c[0]*d.o[0]+d.c[1]*d.o[1],0);
  const closed=[d.h[0]+d.c[0]*d.len,d.h[1]+d.c[1]*d.len];
  for (const p of [d.h,closed]) assert.ok(p[0]>=d.rect[0] && p[0]<=d.rect[2] && p[1]>=d.rect[1] && p[1]<=d.rect[3],d.name+' hinge/leaf within opening');
}
for (const w of WINS) assert.ok(w[4].sill>=0 && w[4].sill<w[4].head && w[4].head<PLAN.height);
for (const d of DIMENSIONS) {
  const expected=PLAN.slug==='121' && d===DIMENSIONS[0]?10550:d.horiz?PLAN.width:PLAN.depth;
  assert.equal(d.segs.reduce((a,b)=>a+b,0),expected,PLAN.slug+' dimension chain');
}
// 按漫游的 220mm 身体半径检查连通性，门按开启状态；窗口不可通行。
const colliders=[...WALLS,...WINS];
const blocked=([x,y])=>colliders.some(r=>x>r[0]-220 && x<r[2]+220 && y>r[1]-220 && y<r[3]+220);
const allowed=p=>inside(p,PLAN.boundary);
const queue=[Array.from(PLAN.entry.at)], seen=new Set([queue[0].join(',')]);
assert.ok(!blocked(queue[0]),'walk start is clear');
for (let i=0;i<queue.length;i++) {
  const [x,y]=queue[i];
  for (const p of [[x-50,y],[x+50,y],[x,y-50],[x,y+50]]) {
    const key=p.join(',');
    if (!seen.has(key) && allowed(p) && !blocked(p)) {seen.add(key);queue.push(p);}
  }
}
for (const r of ROOMS) assert.ok(seen.has(r.at.map(v=>Math.round(v/50)*50).join(',')),r.id+' reachable from entry');
if(PLAN.slug==='102') for (const p of [[4600,8000],[5000,8000],[1400,2400],[1400,2500]]) assert.ok(!blocked(p),'open zoning '+p);
const initial=defaultState();
assert.equal(initial.planId,PLAN.id);
assert.equal(initial.furniture.length,0);
assert.ok(STORE.includes(PLAN.id));
const roundtrip=fixState(JSON.parse(JSON.stringify(initial)));
assert.equal(JSON.stringify(roundtrip),JSON.stringify(initial));
const protectedWall='w'+WALLS.findIndex(w=>w[4]==='e'||w[4]==='b');
const repaired=fixState({...JSON.parse(JSON.stringify(initial)),rooms:{legacy:{mat:'bad'},master:{mat:'bad',name:'我的主卧'}},demolished:['w999',protectedWall],measures:null});
assert.equal(Object.keys(repaired.rooms).length,ROOMS.length);
assert.equal(repaired.rooms.master.mat,'wood');
assert.equal(repaired.rooms.master.name,'我的主卧');
assert.equal(repaired.demolished.length,0);
assert.equal(repaired.measures.length,0);
assert.equal(load(),null);
storage.set(STORE,JSON.stringify(initial));
assert.equal(JSON.stringify(load()),JSON.stringify(initial));
storage.set(STORE,JSON.stringify({...initial,planId:'wrong-floor-plan'}));
assert.equal(load(),null,'wrong plan rejected');
storage.set(STORE,JSON.stringify({...initial,rooms:{...initial.rooms,master:{name:'私人主卧-'+PLAN.slug,mat:'wood'}}}));
assert.equal(load().rooms.master.name,'私人主卧-'+PLAN.slug);
stores.push(STORE);
assert.ok(fs.existsSync(path.join(root,item.slug,'index.html')));
assert.ok(fs.existsSync(path.join(root,item.source)));
assert.ok(fs.existsSync(path.join(root,item.preview)));
console.log(PLAN.slug+'：'+PLAN.width+'×'+PLAN.depth+'，'+ROOMS.length+' 分区覆盖 '+area(PLAN.boundary).toFixed(3)+'㎡，'+openings.length+' 个洞口，全部房间可达，存档通过。');
}
assert.equal(new Set(stores).size,7,'storage keys are independent');
for(const item of registry) assert.equal(JSON.parse(storage.get('huxing-design-baisha-'+item.slug+'-v1')).rooms.master.name,'私人主卧-'+item.slug);
console.log('通过：七套尺寸、分区无重叠/空洞、门窗留洞、漫游连通、静态入口、原图/预览和户型独立存档。');
