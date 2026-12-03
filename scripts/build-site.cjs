// 重新生成轻量路由入口与首页预览。无需 npm 安装，部署时直接复制项目文件。
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const registry=JSON.parse(read('plans/registry.json'));
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const palette={wood:'#c5d5df',tile800:'#efe4c6',tile600:'#e5c7b1',antislip:'#c7dcd2'};
const points=p=>p.map(v=>v.join(',')).join(' ');
fs.mkdirSync(path.join(root,'docs/previews'),{recursive:true});
for (const p of registry) {
  const d=JSON.parse(read('plans/'+p.slug+'.json')),P=d.plan;
  fs.mkdirSync(path.join(root,p.slug),{recursive:true});
  fs.writeFileSync(path.join(root,p.slug,'index.html'),read('index.html').replace('<title>白沙嘉序 · 户型选择</title>','<title>'+escape(P.name)+' · 装修设计</title>'));
  const rect=(r,attrs)=>'<rect x="'+r[0]+'" y="'+r[1]+'" width="'+(r[2]-r[0])+'" height="'+(r[3]-r[1])+'" '+attrs+'/>';
  const parts=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="-400 -400 '+(P.width+800)+' '+(P.depth+800)+'" role="img" aria-label="'+escape(P.name)+'"><rect x="-400" y="-400" width="'+(P.width+800)+'" height="'+(P.depth+800)+'" fill="#faf7f1"/>'];
  for (const r of d.rooms) parts.push('<polygon points="'+points(r.poly)+'" fill="'+palette[r.mat]+'" stroke="#fff" stroke-width="20"/>');
  for (const w of d.walls) parts.push(rect(w,'fill="'+(w[4]==='n'?'#80786d':'#393630')+'"'));
  for (const w of d.windows) parts.push(rect(w,'fill="#d6ebf1" stroke="#63828c" stroke-width="22"'));
  for (const s of d.slides) parts.push(rect(s.rect,'fill="#edf2ef" stroke="#63828c" stroke-width="20"'));
  for (const door of d.doors) {
    const [x,y]=door.h,L=door.len;
    parts.push('<path d="M'+x+' '+y+'l'+door.o[0]*L+' '+door.o[1]*L+'" fill="none" stroke="'+(door.entry?'#b5653a':'#8a8174')+'" stroke-width="45"/>');
  }
  for (const r of d.rooms) parts.push('<text x="'+r.at[0]+'" y="'+r.at[1]+'" font-family="sans-serif" font-size="230" fill="#393630" text-anchor="middle">'+escape(r.name)+'</text>');
  parts.push('</svg>');
  fs.writeFileSync(path.join(root,'docs/previews',p.slug+'.svg'),parts.join('\n')+'\n');
}
console.log('已生成 '+registry.length+' 个静态面积路径和预览。');
