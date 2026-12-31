'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const wait = n => new Promise(resolve => setTimeout(resolve, reduce.matches ? 0 : n));
  const form = $('date-form');
  const fields = [$('day'), $('month'), $('year')];
  const views = [$('gate'), $('dedication'), $('reading')];
  let busy = false;
  let mode = 'gate';
  let note = null;
  let generation = 0;
  const svgNS = 'http://www.w3.org/2000/svg';
  function shape(type, parent) {
    const svg = document.createElementNS(svgNS,'svg');
    const use = document.createElementNS(svgNS,'use');
    use.setAttribute('href','#' + type);
    svg.append(use);
    parent.append(svg);
    return svg;
  }
  function sky() {
    const portrait = matchMedia('(max-aspect-ratio:6/5)').matches;
    const points = portrait ?
      [[8,31,12,-26],[90,24,13,27],[92,64,11,15],[7,73,15,-14],[33,85,8,18],[70,12,13,18]] :
      [[25,15,18,-16],[30,25,11,20],[8,73,11,-11],[24,68,25,13],[32,80,13,-30],[66,13,15,-15],[77,22,26,14],[71,39,12,-20],[76,65,14,-23],[66,83,19,12],[27,47,10,-4]];
    $('drifting').replaceChildren();
    points.forEach(([x,y,size,rotation],i) => {
      const gold = i%3===1;
      const icon = shape(gold?'spark':'heart',$('drifting'));
      icon.style.cssText = '--c:'+(gold?'#fff7cc':i%2?'#f46983':'#dc2e58')+';--o:'+(gold?'.85':'.37')+';--w:'+size+'px;--t:'+(4+i%5*.8)+'s;--d:-'+(i*.83)+'s;--r:'+rotation+'deg;left:'+x+'%;top:'+y+'%';
    });
  }
  sky();
  matchMedia('(max-aspect-ratio:6/5)').addEventListener('change',sky);
  function burst(from,n=21) {
    if (reduce.matches) return;
    const {x,y,width,height} = from.getBoundingClientRect();
    for (let i=0;i<n;i++) {
      const color = ['#e64b68','#fb92a5','#ffcf73','#c81840','#ff7590'][i%5];
      const r = (Math.random()*.75+.45)*Math.min(195,innerWidth*.37);
      const a = i*2*Math.PI/n;
      const icon = shape((i%5===2)?'spark':'heart',$('bursts'));
      icon.classList.add('petal');
      icon.style.cssText='left:'+(x+width/2)+'px;top:'+(y+height/2)+'px;--c:'+color+';--t:'+(1+Math.random()*.65)+'s;--w:'+(8+Math.random()*16)+'px;--x:'+Math.cos(a)*r+'px;--y:'+(Math.sin(a)*r-60)+'px;--r:'+(Math.random()*130-65)+'deg';
      icon.addEventListener('animationend',()=>icon.remove(),{once:true});
    }
  }

  // Music always follows the visitor's explicit choice.
  const media=$('sound'), music=$('music');
  let preference = null;
  let noticeTimer;
  media.volume=.54;
  function announce(text) {
    $('notice').textContent=text;
    $('notice').hidden=false;
    clearTimeout(noticeTimer);
    noticeTimer=setTimeout(()=>$('notice').hidden=true,4200);
  }
  function showMusic() {
    const on=!media.paused;
    music.setAttribute('aria-pressed',String(on));
    music.setAttribute('aria-label',on?'Musiqani to‘xtatish':'Musiqani yoqish');
    music.title=music.getAttribute('aria-label');
  }
  async function play() {
    try {await media.play();}
    catch (error) {
      if (error.name!=='AbortError') announce('Kuyni eshitish uchun «Musiqa» tugmasini bosing.');
    } finally {showMusic();}
  }
  media.addEventListener('playing',showMusic);
  media.addEventListener('pause',showMusic);
  showMusic();
  music.addEventListener('click',()=>{
    if(media.paused) {
      preference=true;
      play();
    } else {
      preference=false;
      media.pause();
    }
  });

  // The invitation never sends a date anywhere or writes it to device storage.
  const decode = s => Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  async function openWith(date) {
    const enc = new TextEncoder();
    const material = await crypto.subtle.importKey('raw',enc.encode(date),'PBKDF2',false,['deriveKey']);
    const key = await crypto.subtle.deriveKey({
      name:'PBKDF2',salt:decode(envelopeData.salt),hash:'SHA-256',iterations:envelopeData.rounds
    },material,{name:'AES-GCM',length:256},false,['decrypt']);
    const body = await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(envelopeData.iv)},key,decode(envelopeData.data));
    return JSON.parse(new TextDecoder().decode(body));
  }
  function resetError(){
    form.classList.remove('wrong');
    $('date-error').textContent='';
    fields.forEach(f=>f.removeAttribute('aria-invalid'));
  }
  function error(text,focus) {
    resetError();
    void form.offsetWidth;
    form.classList.add('wrong');
    $('date-error').textContent=text;
    for (const f of fields) if(!focus||focus===f)f.setAttribute('aria-invalid','true');
    if(focus) {focus.focus();focus.select();}
  }
  function numeric(s) {
    return s.replace(/[\u0660-\u0669\u06f0-\u06f9\uff10-\uff19]/g,c=>String(c.charCodeAt(0)&15)).replace(/[^0-9]/g,'');
  }
  function focusField(i){fields[i].focus();fields[i].select();}
  function fillDate(raw){
    const pieces=raw.trim().split(/[^0-9]+/);
    if(pieces.length===3 && pieces[0].length===4) pieces.reverse();
    const value=pieces.length===3 ? pieces.map((v,i)=>v.padStart(i===2?4:2,'0')).join('') : numeric(raw);
    if(value.length!==8)return false;
    fields[0].value=value.slice(0,2); fields[1].value=value.slice(2,4); fields[2].value=value.slice(4);
    resetError(); focusField(2);return true;
  }
  fields.forEach((field,i) => {
    field.addEventListener('focus',()=>field.select());
    field.addEventListener('paste',e=>{
      const s=e.clipboardData?.getData('text/plain')||'';
      if(fillDate(s))e.preventDefault();
    });
    field.addEventListener('input',e=>{
      resetError();
      field.value=numeric(field.value).slice(0,field.maxLength);
      if(i<2 && e.inputType!=='deleteContentBackward'){
        if(field.value.length===1&&Number(field.value)>(i===0?3:1))field.value=field.value.padStart(2,'0');
        if(field.value.length===2)focusField(i+1);
      }
    });
    field.addEventListener('blur',()=>{if(i<2&&field.value.length===1)field.value='0'+field.value;});
    field.addEventListener('keydown',e=>{
      if(e.key==='Backspace' && !field.value && i>0){e.preventDefault();focusField(i-1);}
      if((['/','.','-',' '].includes(e.key)||e.key==='Enter') && i<2 && fields.slice(i+1).some(f=>!f.value)){
        e.preventDefault();focusField(i+1);
      }
    });
  });
  function setWords(element,text) {
    const first = text.search(/[❤😊]/u);
    if(first<0){element.textContent=text;return;}
    const tail = document.createElement('span');
    tail.className='emoji';
    tail.textContent=text.slice(first).replaceAll(' ','');
    element.replaceChildren(text.slice(0,first).trimEnd(),'\u00a0',tail);
  }
  function view(id,focus) {
    mode=id;
    views.forEach(v=>v.hidden=v.id!==id);
    $('relock').hidden=id==='gate';
    window.scrollTo({top:0,left:0,behavior:'instant'});
    if (focus) $(focus).focus({preventScroll:true});
  }
  function clearForm(){
    form.reset();
    fields.forEach(f=>{f.value='';f.readOnly=false;});
    $('unlock').disabled=false;
    form.removeAttribute('aria-busy');
  }
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    if(busy || mode!=='gate')return;
    resetError();
    const missing=fields.find((f,i)=>!f.value || (i===2 && f.value.length!==4));
    if(missing){error('Kun, oy va yilni to‘liq kiriting.',missing);return;}
    const [d,m,y]=fields.map(f=>Number(f.value));
    const test=new Date(y,m-1,d);
    if(y<1000||m<1||m>12||test.getMonth()!==m-1||test.getDate()!==d) {
      error('Sanani tekshirib, qayta kiriting.',fields[y<1000?2:(m<1||m>12?1:0)]);return;
    }
    if(!window.crypto?.subtle || typeof envelopeData==='undefined') {
      error('Havolani Chrome yoki Safari brauzerida oching.');return;
    }
    const epoch=generation;
    busy=true;
    $('unlock').disabled=true;
    form.setAttribute('aria-busy','true');
    const date=fields.map((f,i)=>f.value.padStart(i===2?4:2,'0')).join('');
    fields.forEach(f=>{f.blur();f.readOnly=true;});
    if(preference===null && media.paused){
      // Prime the audio element during the tap for mobile playback.
      media.play().catch(()=>{}); media.pause();
    }
    try {
      const content=await openWith(date);
      if(epoch!==generation)return;
      note=content;
      $('recipient').textContent=note.r;
      setWords($('intro'),note.tagline);
      if(preference!==false && media.paused)play();
      $('gate').classList.add('leaving');
      burst(document.querySelector('.charm'));
      await wait(560);
      if(epoch!==generation)return;
      view('dedication','recipient');
      $('gate').classList.remove('leaving');
      clearForm();
    } catch(e) {
      if(epoch!==generation)return;
      fields.forEach(f=>f.readOnly=false);
      error('Sana mos kelmadi. Yana bir bor urinib ko‘ring.');
      focusField(0);
    } finally {
      $('unlock').disabled=false;
      form.removeAttribute('aria-busy');
      busy=false;
    }
  });

  $('mail').addEventListener('click',async()=>{
    if(busy || mode!=='dedication'||!note)return;
    busy=true;
    const epoch=generation;
    $('mail').disabled=true;
    $('dedication').classList.add('opening-mail');
    burst(document.querySelector('.seal'),13);
    await wait(1850);
    if(epoch!==generation || !note)return;
    $('sender').textContent=note.a;
    setWords($('message'),note.body);
    setWords($('secret'),note.hidden);
    view('reading','message');
    newFoil();
    $('dedication').classList.remove('opening-mail');
    $('mail').disabled=false;
    busy=false;
  });
  function closeLetter(){
    if(mode!=='reading')return;
    stopFoil();
    $('sender').replaceChildren();
    $('secret').replaceChildren();
    $('message').replaceChildren();
    $('status').textContent='';
    view('dedication','mail');
  }
  function lock(){
    generation++;
    note=null;
    busy=false;
    stopFoil();
    $('gate').classList.remove('leaving');
    $('dedication').classList.remove('opening-mail');
    $('mail').disabled=false;
    for(const id of ['sender','secret','message','intro','recipient','status'])$(id).replaceChildren();
    $('bursts').replaceChildren();
    clearForm();
    resetError();
    media.pause();
    media.currentTime=0;
    if(preference!==false)preference=null;
    view('gate','heading');
  }
  $('close').addEventListener('click',closeLetter);
  $('relock').addEventListener('click',lock);
  window.addEventListener('pagehide',lock);
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape')return;
    if(mode==='reading')closeLetter();
    else if(mode==='dedication')lock();
  });
  clearForm();


  // Strokes use relative coordinates to preserve the rubbed area on rotation.
  const canvas=$('scratch');
  const foil=canvas.parentElement;
  const box=foil.parentElement;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  let finished=false,strokes=[],drawing=null,frame=0,check=0,active=null;
  let width=0,height=0;
  const paperHeart=new Path2D('M0 5C-11 -2 -5 -8 0 -4C5 -8 11 -2 0 5Z');
  const star=new Path2D('M0 -8Q1 -1 6 0Q1 1 0 8Q-1 1 -6 0Q-1 -1 0 -8Z');
  function rub(from,to){
    const w=width,h=height;
    const radius=Math.max(16,Math.min(h*.25,28));
    ctx.globalCompositeOperation='destination-out';
    ctx.lineWidth=radius*2;ctx.lineCap='round';ctx.lineJoin='round';
    ctx.beginPath();ctx.moveTo(from[0]*w,from[1]*h);
    ctx.lineTo(to[0]*w+.01,to[1]*h+.01);
    ctx.strokeStyle='#000';ctx.stroke();
  }
  function drawFoil(){
    if(finished||mode!=='reading')return;
    width=canvas.offsetWidth;
    height=canvas.offsetHeight;
    if(!width||!height)return;
    const ratio=Math.min(2.5,window.devicePixelRatio||1);
    canvas.width=Math.round(width*ratio);
    canvas.height=Math.round(height*ratio);
    ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
    const g=ctx.createLinearGradient(0,0,width,height*1.4);
    ['#d88986','#f7c6ae','#ffe2c4','#eda098','#f5b7a9','#ffdfc4','#e8998a','#ffdcc5','#dd847c'].forEach((c,i)=>g.addColorStop(i/8,c));
    ctx.fillStyle=g;
    ctx.fillRect(0,0,width,height);
    let rng=1295;
    const rand=()=>{rng=(rng*16807)%2147483647;return rng/2147483647;};
    for(let i=0;i<width*height*.68;i++){
      const r=.3+rand()*1.2;
      ctx.fillStyle=rand()<.48?'rgba(255,255,238,.34)':'rgba(146,56,44,.12)';
      ctx.fillRect(rand()*width,rand()*height,r,.35+rand()*.9);
    }
    for(let j=0;j<height/26+1;j++){
      for(let i=0;i<width/31+1;i++){
        const x=i*31+(j%2)*15+7,y=j*26+6;
        ctx.save();ctx.translate(x,y);
        ctx.fillStyle='rgba(255,255,244,.37)';
        ctx.rotate(-.21);
        ctx.fill(paperHeart);ctx.restore();
      }
    }
    ctx.save();
    const size=Math.min(width/12,height/3.4,25);
    const veil=ctx.createRadialGradient(width/2,height/2,1,width/2,height/2,width*.38);
    veil.addColorStop(0,'rgba(255,222,206,.98)');veil.addColorStop(1,'rgba(255,226,216,0)');
    ctx.fillStyle=veil;ctx.fillRect(0,0,width,height);
    ctx.fillStyle='#7c2336';ctx.textBaseline='middle';ctx.textAlign='center';
    ctx.font='italic '+size+'px Lora, Georgia, serif';
    ctx.shadowColor='#fff2cc';ctx.shadowOffsetY=1;
    ctx.fillText('Sirli xabar',width/2,height/2+1);
    const extent=ctx.measureText('Sirli xabar').width/2+19;
    for (const side of [-1,1]){
      ctx.save();ctx.translate(width/2+extent*side,height/2);
      ctx.fillStyle='#a44749';ctx.fill(star);ctx.restore();
    }
    ctx.restore();
    for(const line of strokes)for(let j=0;j<line.length;j++)rub(line[Math.max(j-1,0)],line[j]);
    foil.classList.add('painted');
  }
  function resizeFoil(){
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(drawFoil);
  }
  const observer=new ResizeObserver(resizeFoil);
  function newFoil(){
    stopFoil();
    $('how').removeAttribute('aria-hidden');
    $('how').textContent='Sirni bilish uchun ustini ishqalang';
    canvas.setAttribute('tabindex','0');
    canvas.removeAttribute('aria-hidden');
    drawFoil();
    observer.observe(foil);
    document.fonts.ready.then(resizeFoil);
  }
  function stopFoil(){
    observer.disconnect();cancelAnimationFrame(frame);cancelAnimationFrame(check);
    check=0;drawing=null;active=null;strokes=[];finished=false;
    box.classList.remove('done');foil.classList.remove('painted');
    $('secret').setAttribute('aria-hidden','true');
  }
  function reveal(){
    if(finished || mode!=='reading'||!note)return;
    finished=true;active=null;drawing=null;
    observer.disconnect();
    box.classList.add('done');
    $('how').setAttribute('aria-hidden','true');
    $('secret').setAttribute('aria-hidden','false');
    $('status').textContent=note.hidden;
    if(document.activeElement===canvas)canvas.blur();
    canvas.tabIndex=-1;
    canvas.setAttribute('aria-hidden','true');
    burst(canvas,27);
  }
  function coverage(){
    check=0;
    if(finished||mode!=='reading')return;
    const img=ctx.getImageData(0,0,canvas.width,canvas.height);
    let holes=0,total=0;
    const stride=Math.max(3,Math.floor(img.width/95));
    for(let y=0;y<img.height;y+=stride){
      for(let x=0;x<img.width;x+=stride){
        total++;if(img.data[(y*img.width+x)*4+3]<100)holes++;
      }
    }
    if(holes/total>.43)reveal();
    else if(holes/total>.1)$('how').textContent='Yana ozgina…';
  }
  function mark(e){
    const rect=canvas.getBoundingClientRect();
    const p=[(e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height];
    const last=drawing.at(-1);
    if(last && Math.hypot((last[0]-p[0])*width,(last[1]-p[1])*height)<1.2)return;
    rub(last||p,p);
    drawing.push(p);
    if(!check)check=requestAnimationFrame(coverage);
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||active!==null||finished||mode!=='reading')return;
    e.preventDefault();
    active=e.pointerId;canvas.setPointerCapture(active);
    drawing=[];strokes.push(drawing);mark(e);
  });
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerId===active && drawing && !finished)mark(e);
  });
  function pointerEnd(e){
    if(e.pointerId!==active)return;
    if(e.type==='pointerup'&&drawing&&!finished)mark(e);
    drawing=null;active=null;
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,pointerEnd);
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('keydown',e=>{
    if(e.key==='Enter'||e.key===' '){e.preventDefault();reveal();}
  });
  canvas.addEventListener('click',e=>{if(e.detail===0)reveal();});
})();

