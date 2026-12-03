// 先启动静态服务，再运行 node scripts/validate-http.cjs [http://127.0.0.1:8000]。
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const base=process.argv[2]||'http://127.0.0.1:8000';
const registry=JSON.parse(fs.readFileSync(path.join(__dirname,'../plans/registry.json'),'utf8'));
const revalidates=(res,label)=>assert.match(res.headers.get('cache-control')||'',/\bno-cache\b/,label+' must revalidate browser cache');
(async()=>{
  const home=await fetch(base+'/');
  assert.equal(home.status,200);
  revalidates(home,'homepage');
  assert.ok((await home.text()).includes('/js/bootstrap.js'));
  // Exercise the same conditional request a browser makes on a later visit.
  const unchanged=await fetch(base+'/',{headers:{'If-Modified-Since':home.headers.get('last-modified')}});
  assert.ok([200,304].includes(unchanged.status));
  revalidates(unchanged,'conditional homepage');
  await unchanged.arrayBuffer();
  for (const p of registry) {
    const route=await fetch(base+'/'+p.slug);
    assert.equal(route.status,200,p.slug+' direct path');
    revalidates(route,p.slug+' entry');
    assert.ok(route.url.endsWith('/'+p.slug+'/'),p.slug+' canonical directory URL');
    assert.ok((await route.text()).includes('/js/bootstrap.js'));
    for (const suffix of ['/'+p.slug+'/','/'+p.slug+'/index.html',p.file,p.preview,p.source]) {
      const res=await fetch(base+suffix);
      assert.equal(res.status,200,suffix);
      if(suffix===p.file) assert.equal((await res.json()).plan.slug,p.slug);
      else await res.arrayBuffer();
    }
    console.log(p.slug+'：直接访问、刷新入口、配置、预览和原图可访问。');
  }
  for(const file of ['/editor.html','/js/app.js','/js/view3d.js','/css/app.css']){
    const res=await fetch(base+file);assert.equal(res.status,200,file);await res.arrayBuffer();
    revalidates(res,file);
  }
  assert.equal((await fetch(base+'/no-such-floor-plan')).status,404);
  console.log('通过：全部面积路径及资源、首页和公共资源缓存验证头，未知路径返回 404。');
})().catch(err=>{console.error(err);process.exitCode=1;});
