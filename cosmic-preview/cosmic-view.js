/*
 * Cosmic View v0.1
 * An optional, independent projection of the canonical portfolio graph.
 * Intentionally does not own facts, graph routes, the standard renderer or UI state.
 * No third-party runtime or external asset is required for the initial experiment.
 */
(() => {
  'use strict';
  if (window.ProfileCosmicView) return;
  const data = window.SITE_DATA;
  const host = document.querySelector('.site-header .header-actions');
  if (!data?.graph?.nodes?.length || !host) return;

  const sectionIds = ['work', 'knowledge', 'experience', 'education', 'about'];
  const colors = {
    work: '#f2c67f', knowledge: '#74cefa', experience: '#fc9eaa',
    education: '#a9a4ff', about: '#8ee8c2', root: '#d5f8ff'
  };
  const graphNodes = new Map(data.graph.nodes.map(n => [n.id, n]));
  const projects = new Map(data.work.projects.map(p => [p.id, p]));
  const childMap = new Map();
  data.graph.nodes.forEach(n => (n.parentIds || []).forEach(parent => {
    if (!childMap.has(parent)) childMap.set(parent, []);
    childMap.get(parent).push(n);
  }));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
  const hash = str => {
    let h = 2166136261;
    for (const char of String(str)) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
    return h >>> 0;
  };
  const fract = x => x - Math.floor(x);
  const noise = (seed, i) => fract(Math.sin(seed * 1.171 + i * 78.233) * 43758.5453);
  const route = () => (location.hash || '#overview').replace(/^#\/?/, '').replace(/\/+$/, '') || 'overview';
  const currentSection = r => {
    const section = r.split('/')[0];
    return sectionIds.includes(section) ? section : 'overview';
  };
  const isDescendant = (node, ancestor) => {
    const visited = new Set();
    const test = n => {
      if (!n || visited.has(n.id)) return false;
      visited.add(n.id);
      if (n.id === ancestor) return true;
      return (n.parentIds || []).some(id => test(graphNodes.get(id)));
    };
    return test(node);
  };
  const nodeRoute = n => n.route || (n.id.startsWith('project-') ? 'work/project/' + n.id.slice(8) : 'overview');
  const nodeBranch = n => sectionIds.find(id => isDescendant(n, id)) || 'root';

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'cosmic-global-toggle';
  button.setAttribute('aria-controls', 'cosmic-stage');
  button.title = 'Switch between the standard portfolio and the experimental Cosmic View';
  host.insertBefore(button, host.querySelector('.theme-toggle') || host.firstChild);

  const stage = document.createElement('section');
  stage.id = 'cosmic-stage';
  stage.className = 'cosmic-stage';
  stage.setAttribute('aria-label', 'Cosmic portfolio exploration');
  stage.hidden = true;
  const canvas = document.createElement('canvas');
  canvas.className = 'cosmic-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const objects = document.createElement('div');
  objects.className = 'cosmic-objects';
  const header = document.createElement('div');
  header.className = 'cosmic-stage-header';
  const kicker = document.createElement('div');
  kicker.className = 'cosmic-kicker';
  kicker.textContent = 'COSMIC VIEW / EXPERIMENTAL';
  const sceneName = document.createElement('h2');
  sceneName.className = 'cosmic-scene-title';
  const nav = document.createElement('nav');
  nav.className = 'cosmic-section-nav';
  nav.setAttribute('aria-label', 'Cosmic sections');
  [['overview','Home'],['atlas','Atlas'],['work','Work'],['knowledge','Knowledge'],
   ['experience','Experience'],['education','Education'],['about','About']].forEach(([r, label]) => {
    const item = document.createElement('a');
    item.href = '#' + r;
    item.dataset.cosmicRoute = r;
    item.textContent = label;
    nav.append(item);
  });
  header.append(kicker, sceneName, nav);

  const panel = document.createElement('aside');
  panel.className = 'cosmic-detail';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'Selected cosmic object');
  const hint = document.createElement('p');
  hint.className = 'cosmic-hint';
  hint.textContent = 'Select a celestial object to explore. Scroll to zoom, drag to pan.';
  const controls = document.createElement('div');
  controls.className = 'cosmic-camera-controls';
  const reset = document.createElement('button');
  reset.type = 'button'; reset.textContent = 'Recenter';
  reset.addEventListener('click', () => setScene(route(), true));
  controls.append(reset);
  stage.append(canvas, objects, header, panel, hint, controls);
  document.body.append(stage);
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) { button.remove(); stage.remove(); return; }

  const camera = { x: 0, y: 0, zoom: 1, targetX: 0, targetY: 0, targetZoom: 1 };
  let active = false, view = null, selectedId = null, frame = 0, previousT = 0;
  let width = 0, height = 0, dpr = 1, pointer = null;
  let focusedButton = null;
  const screen = p => ({
    x: width * 0.5 + (p.x - camera.x) * camera.zoom,
    y: height * 0.53 + (p.y - camera.y) * camera.zoom
  });
  const screenScale = () => Math.max(0.55, Math.min(width / 1300, height / 850) * 1.15);
  const objectFromNode = (n, x, y, overrides = {}) => ({
    id: n.id, label: n.label, route: nodeRoute(n), summary: n.summary || '',
    branch: nodeBranch(n), kind: 'star', x, y,
    radius: n.type === 'section' ? 16 : 6.7,
    ...overrides
  });
  const projectObject = (p, x, y) => ({
    id: 'project-' + p.id, label: p.graphLabel || p.title,
    route: 'work/project/' + p.id, branch: 'work',
    summary: p.description || '', kind: 'project', x, y,
    radius: p.featuredRank ? 9 : 7, projectId: p.id
  });
  const globalCoordinates = () => {
    const point = new Map([[data.graph.rootId, {x: 0, y: 0}]]);
    const angles = [-2.55, -1.22, 0.12, 1.28, 2.6];
    sectionIds.forEach((id, i) => point.set(id, {
      x: 390 * Math.cos(angles[i]),
      y: 295 * Math.sin(angles[i])
    }));
    const expand = (parentId, depth) => {
      const parent = point.get(parentId);
      if (!parent) return;
      const children = (childMap.get(parentId) || []).filter(n => !point.has(n.id));
      const outward = Math.atan2(parent.y, parent.x);
      children.forEach((n, i) => {
        const spread = children.length === 1 ? 0 : (i / (children.length - 1) - 0.5) * Math.PI * 1.45;
        const angle = outward + spread + (noise(hash(n.id), 3) - 0.5) * .19;
        const r = depth === 1 ? 158 : depth === 2 ? 67 : depth === 3 ? 33 : 16;
        const pos = {
          x: parent.x + Math.cos(angle) * r,
          y: parent.y + Math.sin(angle) * r
        };
        point.set(n.id, pos);
        expand(n.id, depth + 1);
      });
    };
    sectionIds.forEach(id => expand(id, 1));
    return point;
  };
  const geo = globalCoordinates();

  const treeScene = (r, kind) => {
    const branch = kind === 'atlas' || kind === 'overview' ? null : currentSection(r);
    const origin = branch ? (geo.get(branch) || {x:0,y:0}) : {x:0,y:0};
    const multiplier = branch ? 1.7 : 1;
    const visible = data.graph.nodes.filter(n => {
      if (kind === 'overview') return n.id === data.graph.rootId || sectionIds.includes(n.id);
      if (kind === 'atlas') return true;
      return isDescendant(n, branch);
    });
    const entries = visible.map(n => {
      const pos = geo.get(n.id) || origin;
      return objectFromNode(n, (pos.x - origin.x) * multiplier, (pos.y - origin.y) * multiplier,
        { radius: n.id === data.graph.rootId ? 20 : n.id === branch ? 22 : undefined });
    });
    // Avoid overriding the node's default radius with an undefined value.
    entries.forEach(e => { if (!Number.isFinite(e.radius)) e.radius = 6.7; });
    const present = new Set(entries.map(n => n.id));
    const links = [];
    visible.forEach(n => (n.parentIds || []).forEach(id => {
      if (present.has(id)) links.push({a:id,b:n.id,kind:'hierarchy'});
    }));
    if (kind !== 'overview') data.graph.edges.forEach(e => {
      if (present.has(e.source) && present.has(e.target))
        links.push({a:e.source,b:e.target,kind:'relation'});
    });
    const selectedNode = visible.find(n => n.route === r) || visible.find(n => n.id === r);
    const focused = selectedNode && branch && selectedNode.id !== branch
      ? entries.find(e => e.id === selectedNode.id) : null;
    const target = focused || {x:0,y:0};
    return {kind, title:kind === 'overview' ? 'The central system' :
      kind === 'atlas' ? 'The galaxy' : branch[0].toUpperCase() + branch.slice(1) + ' / stellar network',
      entries, links, target, zoom:focused ? 1.42 * screenScale() : screenScale()};
  };
  const workScene = r => {
    const anchors = [
      ['logic', {x:-270,y:-145}], ['computing-data',{x:240,y:-120}],
      ['research',{x:-110,y:205}], ['education',{x:270,y:165}]
    ];
    const centers = new Map(anchors);
    const entries = data.work.projects.map((p, i) => {
      const groups = p.lattice || [];
      const mid = groups.reduce((acc, key) => {
        const a = centers.get(key) || {x:0,y:0};
        acc.x += a.x; acc.y += a.y;
        return acc;
      }, {x:0,y:0});
      const seed = hash(p.id);
      const count = Math.max(1, groups.length);
      const angle = i * 2.39996;
      return projectObject(p, mid.x/count + Math.cos(angle)*85 + (noise(seed,1)-.5)*32,
        mid.y/count + Math.sin(angle)*85 + (noise(seed,2)-.5)*32);
    });
    const present = new Set(entries.map(e=>e.projectId));
    const links = (data.work.relationships || []).filter(e=>present.has(e.source)&&present.has(e.target))
      .map(e=>({a:'project-'+e.source,b:'project-'+e.target,kind:'relation'}));
    const id = (r.match(/^work\/project\/([^/]+)/) || [])[1];
    const selected = entries.find(e=>e.projectId===id);
    return {kind:'work',title:'Work / project constellations',entries,links,
      target:selected||{x:0,y:0},zoom:selected ? 1.55*screenScale() : screenScale()};
  };
  const monthValue = str => {
    const match = String(str || '').match(/^(\d{4})(?:-(\d{2}))?$/);
    return match ? +match[1]*12 + (match[2] ? +match[2]-1 : 5) : null;
  };
  const temporalScene = (r, branch) => {
    const now = new Date();
    const present = now.getFullYear()*12 + now.getMonth();
    const first = (branch==='experience' ? 2019 : 2021)*12;
    const ids = branch==='experience' ? data.semantics?.experience?.entityIds || [] :
      [...(data.semantics?.education?.programmeIds || []),
       ...data.graph.nodes.filter(n=>n.type==='credential' && n.awardDate).map(n=>n.id)];
    const nodes = ids.map(id=>graphNodes.get(id))
      .filter(n=>n && (n.startDate || n.awardDate));
    const xAt = v => -500 + clamp((v-first)/Math.max(1,present-first),0,1)*1010;
    const entries = nodes.map((n,i)=>{
      const start = monthValue(n.startDate || n.awardDate) ?? present;
      const end = n.ongoing ? present : monthValue(n.endDate || n.awardDate) ?? start;
      const y = (i-(nodes.length-1)/2)*91;
      return objectFromNode(n,xAt(end),y,{
        kind:'comet',radius:n.ongoing?11:8,
        startX:xAt(start), endX:xAt(end), startDate:n.startDate||n.awardDate,
        endDate:n.ongoing?'Present':n.endDate||n.awardDate,
        ongoing:!!n.ongoing
      });
    });
    const target = entries.find(e=>e.route===r) || {x:0,y:0};
    return {kind:'temporal',branch,title:branch==='education'?'Education / orbital chronology':'Experience / orbital chronology',
      entries,links:[],target,zoom:entries.some(e=>e.route===r)?1.38*screenScale():screenScale(),
      first,present,xAt};
  };
  const makeScene = r => {
    if (r==='overview') return treeScene(r,'overview');
    if (r==='atlas') return treeScene(r,'atlas');
    if (r==='work' || r.startsWith('work/')) return workScene(r);
    const branch = currentSection(r);
    if (branch==='experience'||branch==='education') return temporalScene(r,branch);
    if (branch==='knowledge'||branch==='about') return treeScene(r,'branch');
    return treeScene('overview','overview');
  };
  const entryMap = () => new Map((view?.entries||[]).map(entry=>[entry.id,entry]));
  const safeUrl = href => {
    try {
      const url = new URL(href,location.href);
      return ['https:','http:'].includes(url.protocol) ? url.href : null;
    } catch (_) { return null; }
  };
  const text = (tag,value,className) => {
    const el = document.createElement(tag);
    el.textContent = value || '';
    if(className) el.className=className;
    return el;
  };
  const openDetail = entry => {
    panel.replaceChildren();
    panel.hidden = false;
    const close = text('button','×','cosmic-detail-close');
    close.type='button';close.setAttribute('aria-label','Close object details');
    close.addEventListener('click',()=>{panel.hidden=true;selectedId=null;refreshSelection();});
    panel.append(close,text('span',entry.kind==='comet'?'TEMPORAL OBJECT':entry.kind==='project'?'PROJECT':'PROFILE ENTITY','cosmic-detail-kicker'));
    panel.append(text('h3',entry.label));
    if(entry.kind==='comet') panel.append(text('p',(entry.startDate||'?')+' → '+(entry.endDate||'?'),'cosmic-detail-time'));
    const project = entry.projectId ? projects.get(entry.projectId) : null;
    if(project?.caseStudy){
      const caseStudy=project.caseStudy;
      for(const [key,heading] of [['oneLine','Overview'],['role','My role'],['method','Method'],['result','Result']]){
        if(caseStudy[key]) {
          panel.append(text('h4',heading));
          panel.append(text('p',caseStudy[key]));
        }
      }
    } else if(entry.summary) panel.append(text('p',entry.summary));
    const navLinks = document.createElement('div');
    navLinks.className='cosmic-detail-links';
    if(project) (project.links||[]).forEach(l=>{
      const url=safeUrl(l.href);
      if(!url) return;
      const a=text('a',l.label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';navLinks.append(a);
    });
    const standard=text('button','Inspect in standard view');
    standard.type='button';
    standard.addEventListener('click',()=>{setMode('standard');location.hash='#'+entry.route;});
    navLinks.append(standard);
    panel.append(navLinks);
  };
  const refreshSelection = () => objects.querySelectorAll('.cosmic-object').forEach(el=>
    el.classList.toggle('is-selected',el.dataset.cosmicId===selectedId));
  const syncButtons = () => {
    objects.replaceChildren();
    if(!view) return;
    view.entries.forEach(entry=>{
      const el=document.createElement('button');
      el.className='cosmic-object cosmic-object--'+entry.kind;
      el.type='button';el.dataset.cosmicId=entry.id;
      el.setAttribute('aria-label','Explore '+entry.label);
      const core=document.createElement('span');core.className='cosmic-object-core';
      const label=text('span',entry.label,'cosmic-object-label');
      el.append(core,label);
      el.addEventListener('click',()=>{
        selectedId=entry.id;
        if(location.hash!=='#'+entry.route) location.hash='#'+entry.route;
        else {
          camera.targetX=entry.x;camera.targetY=entry.y;camera.targetZoom=clamp(1.45*screenScale(),.35,2.7);
          openDetail(entry);refreshSelection();
        }
      });
      objects.append(el);
    });
    refreshSelection();
  };
  const setScene = (r,recenter=false) => {
    const previousKind=view?.kind;
    view=makeScene(r);
    sceneName.textContent=view.title;
    const chosen=view.entries.find(entry=>entry.route===r);
    selectedId = recenter ? null : chosen?.id || null;
    if(recenter){camera.targetX=0;camera.targetY=0;camera.targetZoom=screenScale();}
    else {
      camera.targetX=view.target.x;camera.targetY=view.target.y;camera.targetZoom=view.zoom;
    }
    if(reduced.matches || previousKind!==view.kind){
      camera.x=camera.targetX;camera.y=camera.targetY;
      camera.zoom=reduced.matches?camera.targetZoom:Math.max(.35,camera.targetZoom*.86);
    }
    syncButtons();
    if(chosen && r!=='overview' && r!=='atlas' && !sectionIds.includes(r)) openDetail(chosen);
    else panel.hidden=true;
    nav.querySelectorAll('a').forEach(a=>{
      const current=a.dataset.cosmicRoute===r || (a.dataset.cosmicRoute===currentSection(r) && !['atlas','overview'].includes(r));
      if(current)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
    });
  };

  const colorFor = entry => colors[entry.branch] || colors.root;
  const glow = (x,y,r,color,strength=1) => {
    const gradient=ctx.createRadialGradient(x,y,0,x,y,r);
    gradient.addColorStop(0,color);
    gradient.addColorStop(.16,color+'88');
    gradient.addColorStop(1,'#00000000');
    ctx.globalAlpha=strength;
    ctx.fillStyle=gradient;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
  };
  const paintBackground = t => {
    ctx.fillStyle='#02050e';ctx.fillRect(0,0,width,height);
    const mist=ctx.createRadialGradient(width*.51,height*.43,15,width*.51,height*.43,width*.75);
    mist.addColorStop(0,'#0c233c');
    mist.addColorStop(.5,'#071124');
    mist.addColorStop(1,'#02050e');
    ctx.fillStyle=mist;ctx.fillRect(0,0,width,height);
    // A stable, decorative depth field, never mistaken for semantic nodes.
    for(let i=0;i<240;i++){
      const x=noise(923,i*3)*width,y=noise(1591,i*3+1)*height;
      const size=.35+noise(331,i*3+2)*1.25;
      const twinkle=reduced.matches?1:.75+.25*Math.sin(t*.0004+i);
      ctx.globalAlpha=(.15+noise(911,i)*.5)*twinkle;
      ctx.fillStyle=i%7===0?'#98d8fa':'#d3e7fa';
      ctx.fillRect(x,y,size,size);
    }
    ctx.globalAlpha=1;
  };
  const blackHole = (p,scale,t) => {
    const outer=54*scale;
    glow(p.x,p.y,outer*2.2,'#477eb6',.17);
    ctx.save();
    ctx.translate(p.x,p.y);
    ctx.rotate(reduced.matches?-.22:-.22+Math.sin(t*.00017)*.03);
    ctx.scale(1,.37);
    for(let i=0;i<5;i++){
      ctx.beginPath();ctx.ellipse(0,0,outer*(1+i*.18),outer*(1+i*.18),0,0,Math.PI*2);
      ctx.strokeStyle=i<2?'rgba(222,196,135,.33)':'rgba(106,175,233,.19)';
      ctx.lineWidth=i===0?5:2.3;
      ctx.stroke();
    }
    ctx.restore();
    glow(p.x,p.y,outer*.75,'#02020b',1);
    ctx.beginPath();ctx.arc(p.x,p.y,outer*.62,0,Math.PI*2);
    ctx.fillStyle='#000107';ctx.fill();
    ctx.strokeStyle='rgba(168,228,255,.53)';ctx.lineWidth=1.1;ctx.stroke();
  };
  const paintTrails = () => {
    if(view.kind!=='temporal')return;
    const firstYear=Math.floor(view.first/12);
    const lastYear=Math.ceil(view.present/12);
    for(let year=firstYear;year<=lastYear;year++){
      const s=screen({x:view.xAt(year*12),y:0});
      ctx.beginPath();ctx.moveTo(s.x,110);ctx.lineTo(s.x,height-60);
      ctx.strokeStyle='rgba(133,180,218,.075)';ctx.lineWidth=1;ctx.stroke();
      if(year%2===0||year===lastYear){
        ctx.fillStyle='rgba(180,210,239,.52)';ctx.font='11px ui-monospace,monospace';
        ctx.fillText(String(year),s.x+4,height-35);
      }
    }
    view.entries.forEach(e=>{
      const a=screen({x:e.startX,y:e.y}),b=screen({x:e.endX,y:e.y});
      const grad=ctx.createLinearGradient(a.x,a.y,b.x+1,b.y);
      grad.addColorStop(0,'rgba(112,190,241,.035)');
      grad.addColorStop(1,e.ongoing?'rgba(161,221,255,.8)':'rgba(174,197,239,.52)');
      ctx.save();
      ctx.shadowColor=colorFor(e);ctx.shadowBlur=16;
      ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.quadraticCurveTo((a.x+b.x)/2,a.y-5,b.x,b.y);
      ctx.lineWidth=3;ctx.strokeStyle=grad;ctx.stroke();ctx.restore();
      ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);
      ctx.lineWidth=.7;ctx.strokeStyle='rgba(184,218,255,.35)';ctx.stroke();
    });
  };
  const paintObjects = (t) => {
    const map=entryMap();
    if(view.kind==='overview'){
      const center=screen({x:0,y:0});
      ctx.beginPath();ctx.ellipse(center.x,center.y,390*camera.zoom,295*camera.zoom,0,0,Math.PI*2);
      ctx.strokeStyle='rgba(118,173,218,.16)';ctx.lineWidth=1.1;ctx.stroke();
    }
    if(view.kind==='atlas'||view.kind==='branch'||view.kind==='work'){
      if(view.kind==='atlas'){
        sectionIds.forEach(id=>{
          const e=map.get(id);if(!e)return;
          const pos=screen(e);
          glow(pos.x,pos.y,140*camera.zoom,colorFor(e),.045);
        });
      }
      view.links.forEach(link=>{
        const a=map.get(link.a),b=map.get(link.b);
        if(!a||!b)return;
        const p=screen(a),q=screen(b);
        ctx.beginPath();ctx.moveTo(p.x,p.y);
        ctx.quadraticCurveTo((p.x+q.x)/2+(q.y-p.y)*.08,(p.y+q.y)/2-(q.x-p.x)*.08,q.x,q.y);
        const focus=selectedId&&(link.a===selectedId||link.b===selectedId);
        ctx.lineWidth=focus?1.6:.65;
        ctx.strokeStyle=focus?'rgba(173,229,255,.8)':link.kind==='relation'?'rgba(140,185,255,.19)':'rgba(154,208,236,.14)';
        ctx.stroke();
      });
    }
    paintTrails();
    if(view.kind==='overview'||view.kind==='atlas') blackHole(screen({x:0,y:0}),camera.zoom,t);
    if(view.kind==='temporal'){
      // A near-straight, magnified orbital horizon, rather than a literal chart axis.
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(width*.5,height*2.6,width*1.35,height*2.4,0,Math.PI*1.17,Math.PI*1.84);
      ctx.strokeStyle='rgba(121,175,221,.10)';ctx.lineWidth=2;ctx.stroke();
      ctx.restore();
    }
    view.entries.forEach(e=>{
      const p=screen(e),r=clamp(e.radius*camera.zoom,2,27);
      const color=colorFor(e);
      if(e.id===data.graph.rootId && (view.kind==='overview'||view.kind==='atlas')) return;
      if(p.x< -100||p.x>width+100||p.y< -100||p.y>height+100)return;
      glow(p.x,p.y,r*4,color,.24);
      ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);
      ctx.fillStyle=color;ctx.shadowColor=color;ctx.shadowBlur=14;ctx.fill();
      ctx.shadowBlur=0;
      if(selectedId===e.id){
        ctx.beginPath();ctx.arc(p.x,p.y,r+9,0,Math.PI*2);
        ctx.strokeStyle='rgba(223,245,255,.7)';ctx.lineWidth=1;ctx.stroke();
      }
    });
  };
  const resize = () => {
    width=stage.clientWidth; height=stage.clientHeight;
    dpr=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.max(1,Math.round(width*dpr));
    canvas.height=Math.max(1,Math.round(height*dpr));
    canvas.style.width=width+'px';canvas.style.height=height+'px';
    ctx.setTransform(dpr,0,0,dpr,0,0);
  };
  const draw = t => {
    if(!active){frame=0;return;}
    if(!width||!height)resize();
    const dt=clamp(t-(previousT||t),0,100);previousT=t;
    const easing=reduced.matches?1:1-Math.exp(-dt/310);
    camera.x+=(camera.targetX-camera.x)*easing;
    camera.y+=(camera.targetY-camera.y)*easing;
    camera.zoom+=(camera.targetZoom-camera.zoom)*easing;
    paintBackground(t);
    if(view)paintObjects(t);
    const buttons=[...objects.children];
    view?.entries.forEach((e,i)=>{
      const el=buttons[i];if(!el)return;
      const p=screen(e),within=p.x>-80&&p.x<width+80&&p.y>-80&&p.y<height+80;
      el.style.left=p.x+'px';el.style.top=p.y+'px';
      el.style.opacity=within?'1':'0';
      el.style.pointerEvents=within?'auto':'none';
      el.style.setProperty('--cosmic-accent',colorFor(e));
      el.classList.toggle('is-compact',camera.zoom<.8 || (view.kind==='atlas' && e.radius<14));
      el.tabIndex=within?0:-1;
    });
    frame=requestAnimationFrame(draw);
  };
  const setMode = next => {
    const value=next==='cosmic'?'cosmic':'standard';
    active=value==='cosmic';
    document.body.dataset.cosmic=active?'on':'off';
    stage.hidden=!active;
    button.textContent=active?'Standard view':'Cosmic view';
    button.setAttribute('aria-pressed',String(active));
    button.setAttribute('aria-label',active?'Switch to standard view':'Switch to Cosmic View');
    try{localStorage.setItem('portfolio:view-mode:v1',value);}catch(_){}
    if(active){
      resize();setScene(route());
      if(!frame){previousT=0;frame=requestAnimationFrame(draw);}
    } else {
      cancelAnimationFrame(frame);frame=0;previousT=0;
      panel.hidden=true;
    }
    dispatchEvent(new CustomEvent('profile:cosmic-view-changed',{detail:{mode:value}}));
  };
  button.addEventListener('click',()=>setMode(active?'standard':'cosmic'));
  window.addEventListener('hashchange',()=>{if(active)setScene(route());});
  window.addEventListener('resize',()=>{if(active){resize();setScene(route());}});
  stage.addEventListener('wheel',event=>{
    if(event.target.closest('.cosmic-detail, .cosmic-section-nav'))return;
    event.preventDefault();
    const change=event.deltaY<0?1.12:1/1.12;
    camera.targetZoom=clamp(camera.targetZoom*change,.32,2.8);
  },{passive:false});
  stage.addEventListener('pointerdown',event=>{
    if(event.target.closest('button,a,.cosmic-detail'))return;
    pointer={x:event.clientX,y:event.clientY,startX:camera.targetX,startY:camera.targetY};
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointermove',event=>{
    if(!pointer)return;
    camera.targetX=pointer.startX-(event.clientX-pointer.x)/Math.max(.2,camera.targetZoom);
    camera.targetY=pointer.startY-(event.clientY-pointer.y)/Math.max(.2,camera.targetZoom);
  });
  const endPointer=()=>{pointer=null;};
  stage.addEventListener('pointerup',endPointer);
  stage.addEventListener('pointercancel',endPointer);
  stage.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!panel.hidden){panel.hidden=true;selectedId=null;refreshSelection();event.stopPropagation();}
  });
  window.ProfileCosmicView=Object.freeze({
    setMode,snapshot:()=>({
      mode:active?'cosmic':'standard',route:route(),scene:view?.kind||null,
      selectedId,objectCount:view?.entries.length||0,
      camera:{x:camera.x,y:camera.y,zoom:camera.zoom}
    })
  });
  let saved='standard';
  try{saved=localStorage.getItem('portfolio:view-mode:v1')||'standard';}catch(_){}
  setMode(saved);
})();
