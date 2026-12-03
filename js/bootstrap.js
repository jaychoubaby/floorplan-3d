// 目录式静态路由：/102 和 /102/ 均可由普通静态服务器打开。
(async () => {
  const read = async url => {
    const res = await fetch(url, {cache:'no-cache'});
    if (!res.ok) throw new Error('资源加载失败：'+url+' ('+res.status+')');
    return res;
  };
  const script = (src,type) => new Promise((resolve,reject) => {
    const el=document.createElement('script');
    if (type) el.type=type;
    el.src=src;
    el.onload=resolve;
    el.onerror=()=>reject(new Error('脚本加载失败：'+src));
    document.body.appendChild(el);
  });
  try {
    const registry=await (await read('/plans/registry.json')).json();
    const route=location.pathname.replace(/\/index\.html$/,'').replace(/^\/|\/$/g,'');
    if (!route) {
      document.documentElement.classList.add('gallery-page');
      document.body.className='gallery-page';
      document.title='白沙嘉序 · 户型选择';
      const main=document.createElement('main');
      main.className='gallery';
      main.innerHTML='<div class="gallery-heading"><span class="eyebrow">白沙嘉序 · FLOOR PLANS</span><h1>选一个户型，开始布置。</h1><p>按建筑面积选择，点开后可查看平面、3D 和原始尺寸图。</p></div>';
      const grid=document.createElement('div');
      grid.className='plan-grid';
      for (const p of registry) {
        const a=document.createElement('a');
        a.href='/'+p.slug+'/';
        a.className='plan-card';
        const img=document.createElement('img');
        img.src=p.preview;
        img.alt=p.name+'平面预览';
        img.width=420;img.height=350;
        const info=document.createElement('div');
        info.className='plan-card-info';
        const title=document.createElement('h2');
        title.textContent=p.area+'㎡'+(p.slug.includes('-')?' · '+p.variant:'');
        const subtitle=document.createElement('p');
        subtitle.textContent=(p.variant?p.variant+' · ':'')+p.shape;
        const size=document.createElement('span');
        size.textContent=(p.width/1000)+' × '+(p.depth/1000)+' m';
        info.append(title,subtitle,size);
        const arrow=document.createElement('b');
        arrow.className='card-arrow';arrow.textContent='进入 →';
        info.appendChild(arrow);
        a.append(img,info);grid.appendChild(a);
      }
      main.appendChild(grid);
      const note=document.createElement('p');
      note.className='gallery-note';
      note.textContent='两套 126㎡ 为不同户型，请按缩略图选择。布置按户型保存在自己的浏览器，导出 JSON 可备份或换设备使用。';
      main.appendChild(note);
      document.body.replaceChildren(main);
      return;
    }
    const selected=registry.find(p=>p.slug===route);
    if (!selected) {
      document.title='户型不存在';
      document.body.innerHTML='<main class="loading"><h1>没有找到这个户型</h1><a href="/">返回户型列表</a></main>';
      return;
    }
    const [data,editor]=await Promise.all([
      read(selected.file).then(r=>r.json()),
      read('/editor.html').then(r=>r.text())
    ]);
    if (data.plan.slug!==selected.slug) throw new Error('户型配置与路径不一致');
    window.FLOORPLAN=data;
    document.body.innerHTML=editor;
    await script('/js/app.js');
    // CDN 不可达时 2D 仍可正常编辑；3D 按钮保留明确的加载失败提示。
    script('/js/view3d.js','module').catch(err=>{ console.error(err); });
  } catch (err) {
    document.title='户型加载失败';
    const box=document.createElement('main');
    box.className='loading';
    const title=document.createElement('h1');title.textContent='户型加载失败';
    const detail=document.createElement('p');
    detail.textContent=location.protocol==='file:'
      ? '请在项目目录执行 python3 scripts/serve.py，再通过 http://127.0.0.1:8000/ 访问。'
      : err.message;
    const link=document.createElement('a');link.href='/';link.textContent='返回户型列表';
    box.append(title,detail,link);document.body.replaceChildren(box);
    console.error(err);
  }
})();
