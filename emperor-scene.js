"use strict";
(() => {
  const root = document.querySelector('.page-atmosphere');
  const scene = root?.querySelector('[data-background-scene="emperor"]');
  const stage = scene?.querySelector('[data-emperor-tableau]');
  if (!stage) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const wide = matchMedia('(min-width:1041px)');
  const portrait = stage.querySelector('[data-emperor-portrait]');
  const body = stage.querySelector('[data-emperor-body]');
  const ruler = scene.querySelector('[data-emperor-ruler]');
  const rulerArt = ruler?.querySelector('[data-ruler-art]');
  const rulerImage = ruler?.querySelector('[data-ruler-image]');
  const rulerFloat = ruler?.querySelector('[data-ruler-float]');
  const rulerFire = ruler?.querySelector('[data-ruler-fire]');
  const rulerCtx = rulerFire?.getContext('2d');
  const rulerChannels = ruler?.querySelector('[data-ruler-channels]');
  const channelCtx = rulerChannels?.getContext('2d');
  const nodes = [...stage.querySelectorAll('[data-emperor-flame]')];
  const back = stage.querySelector('[data-emperor-fire-back]');
  const front = stage.querySelector('[data-emperor-fire-front]');
  const backCtx = back.getContext('2d'), frontCtx = front.getContext('2d');
  const plates = new Map();
  const rulerFrames = [];
  let rulerPaints = 0;
  const fusedPaints = Array(22).fill(0);
  let flameProfiles;
  const profiles=()=>flameProfiles||(flameProfiles=window.JiaArtLoops?.emperorProfiles());
  // Rank 1 is the Emperor's own body. Ranks 2–23 bind to the two forged flanks.
  // Hue is only for the connecting current; the native artwork and motion are
  // copied from each distinct live flame, not recolored from one generic fire.
  const fusedColors=['#705396','#ffd7ed','#ffd36b','#8dffb2','#f9ac48',
    '#edbf67','#ff455c','#bd7aff','#9bb5e4','#c7faff','#dbd5ff',
    '#c0ad5e','#ffb8ba','#57ccff','#dfb2ff','#ff7543','#a6d27a',
    '#65f5db','#a9e75b','#f7f6ff','#eeac5c','#e6b459'];
  // Coordinates on the 1024 × 1536 v4 plate. Each path starts a few pixels
  // inside a bevel, follows a cast ridge and feeds one recessed flame.
  // Rows are in flame rank order (2–23), so the atlas, color and gait agree.
  const inlays = [
    [380,909, 'C391 958 430 935 430 957 C432 931 410 936 399 915 Q412 936 423 926 Q425 914 402 898'],
    [306,153, 'C319 189 359 181 378 209 C378 189 353 184 369 163 C356 165 335 154 344 125 Q363 109 356 96'],
    [324,235, 'C381 232 367 271 424 284 Q456 295 466 327 C450 280 424 262 409 222 C429 264 478 249 506 310 C506 268 484 261 507 218'],
    [368,754, 'C380 797 434 767 458 805 Q453 781 471 783 C451 765 433 763 448 744 Q456 736 447 719'],
    [659,585, 'C645 625 601 604 601 620 C605 604 598 590 620 583 Q632 577 634 560'],
    [326,320, 'C337 365 403 337 421 358 C400 324 385 344 372 323 Q365 306 351 301'],
    [343,425, 'C354 453 415 432 433 467 C423 436 378 437 397 412 Q405 404 391 389'],
    [686,326, 'C680 367 639 332 606 358 C628 338 660 352 662 317 Q649 295 670 275'],
    [641,812, 'C633 846 598 834 564 851 C585 817 609 828 601 796 Q597 785 609 771'],
    [712,125, 'C686 89 652 75 621 98 C585 89 608 139 550 130 L516 140 C550 102 490 108 517 67'],
    [649,698, 'C627 724 570 730 532 761 C540 729 565 725 556 705 Q554 690 580 671'],
    [388,1018,'C421 1034 453 993 464 1011 C472 1037 406 1005 408 1051 Q405 1078 442 1083'],
    [361,665, 'C376 703 411 684 433 717 C426 674 388 679 400 655 Q408 643 378 629'],
    [697,209, 'C685 199 661 213 637 212 C636 186 679 167 653 162 Q632 161 658 147 C687 142 673 121 656 110'],
    [356,585, 'C375 630 455 607 473 620 C472 598 424 603 439 566 Q441 556 429 544'],
    [372,819, 'C385 858 431 858 450 858 C432 837 402 834 404 814 Q434 845 420 808 Q425 800 414 794'],
    [623,994, 'C616 963 581 942 561 968 Q507 985 507 1012 C504 978 521 978 505 945'],
    [676,443, 'C669 469 636 454 610 478 Q619 450 643 446 C601 459 629 423 641 425 Q653 419 656 409'],
    [349,500, 'C361 542 400 522 415 532 C403 509 367 524 376 495 Q376 480 361 471'],
    [629,909, 'C613 937 598 920 574 943 Q592 908 606 905 Q577 922 602 889 Q597 883 611 869'],
    [618,1075,'Q609 1089 573 1082 C532 1075 526 1089 506 1101 C505 1062 492 1060 506 1033'],
    [664,519, 'C622 544 575 530 539 540 Q551 513 573 509 C541 522 576 496 564 475']
  ];
  let veins, reliefMask;
  function rulerVeins() {
    if (veins) return veins;
    const measure = document.createElementNS('http://www.w3.org/2000/svg','path');
    veins = inlays.map(([x,y,curve]) => {
      const d = 'M'+x+' '+y+curve;
      measure.setAttribute('d',d);
      return {path:new Path2D(d),length:measure.getTotalLength()};
    });
    return veins;
  }

  // Build once at native resolution. Suppress light in the recessed iron
  // while letting the polished ridges and colored fissures conduct it.
  function rulerMask() {
    if (reliefMask) return reliefMask;
    const mask=document.createElement('canvas');
    mask.width=480;mask.height=1140;
    const c=mask.getContext('2d',{willReadFrequently:true});
    c.drawImage(rulerImage,-270,0);
    try {
      const pixels=c.getImageData(0,0,mask.width,mask.height), rgba=pixels.data;
      for (let i=0;i<rgba.length;i+=4) {
        const hot=Math.max(rgba[i],rgba[i+1],rgba[i+2]);
        rgba[i+3]*=Math.max(0,Math.min(1,(hot-38)/105));
      }
      c.putImageData(pixels,0,0);
    } catch (_) { /* A file:// preview can still use the intact alpha mask. */ }
    reliefMask=mask;
    return mask;
  }
  let raf = 0, clock = 0, last = 0, lastPaint = 0, loading = false;
  let volumeBytes, volumePending, decoder, decoding = false, count = 0, frameIndex = -1, paints = 0;
  const intersections = new Map([[stage,true],...(ruler?[[ruler,true]]:[])]);
  let rulerLoading;
  const metrics = {ticks:0, totalMs:0, maxMs:0};
  function selected() { return root.dataset.backgroundCurrent === 'emperor' && (wide.matches || root.dataset.artScope === 'gallery'); }
  function moving() { return selected() && [...intersections.values()].some(Boolean) && !document.hidden && !reduced.matches && root.dataset.artMotion !== 'still'; }
  const observer = new IntersectionObserver(entries => { entries.forEach(entry=>intersections.set(entry.target,entry.isIntersecting)); wake(); });
  observer.observe(stage);
  if (ruler) observer.observe(ruler);

  function orbit(t) {
    nodes.slice(1).forEach((node, i) => {
      const band = i % 2, index = Math.floor(i / 2);
      const angle = index / 11 * Math.PI * 2 - Math.PI / 2 + band * .27 + t * (band ? -.044 : .035);
      const depth = Math.sin(angle + .45);
      const x = .5 + (band ? .265 : .41) * Math.cos(angle);
      const y = .5 + (band ? .315 : .423) * Math.sin(angle) + .009 * Math.sin(t * .8 + i * 1.7);
      node.style.left = (x * 100) + '%';
      node.style.top = (y * 100) + '%';
      node.style.transform = `translate(-50%,-50%) scale(${.83 + (depth + 1) * .12})`;
      node.style.zIndex = depth > .12 ? '12' : '6';
      node.style.opacity = plates.has(node.dataset.flamePlate) && plates.get(node.dataset.flamePlate).complete ? String(.72 + (depth + 1) * .12) : '0';
    });
    body.style.transform = `translateY(${Math.sin(t * .48) * 4}px)`;
    if (rulerFloat) rulerFloat.style.transform = `translate3d(${Math.sin(t*.27)*3}px,${Math.sin(t*.42+1.3)*9}px,0) rotate(${6+Math.sin(t*.23)*1.4}deg)`;
  }

  function attach() {
    if (!window.JiaArtLoops || !moving()) return;
    nodes.forEach(node => {
      const image = plates.get(node.dataset.flamePlate);
      if (image?.naturalWidth) window.JiaArtLoops.emperorFlame(node, image, Number(node.dataset.emperorFlame));
    });
    if (portrait.complete && portrait.naturalWidth) window.JiaArtLoops.emperor?.(body, portrait);
    // Metal is the intact native PNG. The 22 live fires and forged-channel
    // currents have their own canvases; a second GPU copy of this rigid body
    // adds no necessary motion and can fail during staggered texture uploads.
    window.JiaArtLoops.wake();
  }

  async function loadRuler() {
    if (!rulerImage || rulerImage.naturalWidth || rulerLoading) return;
    rulerLoading = (async()=>{
      rulerImage.src=rulerImage.dataset.rulerImage;
      await rulerImage.decode();
      ruler.dataset.ready='true';
      attach();
    })().catch(()=>{rulerImage.removeAttribute('src');ruler.dataset.ready='error';})
      .finally(()=>{rulerLoading=null;});
  }

  async function loadArt() {
    if (loading) return;
    loading = true;
    try {
      if (!portrait.src) {
        portrait.src = portrait.dataset.emperorPortrait;
        await portrait.decode();
      }
      const urls = [...new Set(nodes.map(node => node.dataset.flamePlate))];
      // Two workers keep the selected character ahead of the four shared atlases.
      async function worker() {
        while (urls.length) {
          const url = urls.shift();
          if (plates.get(url)?.naturalWidth) continue;
          const image = new Image();
          image.src = url;
          try {
            await image.decode();
            plates.set(url, image);
            nodes.filter(node => node.dataset.flamePlate === url).forEach(node => { node.style.backgroundImage = `url("${url}")`; });
            attach();
            orbit(clock);
          } catch (_) { /* Other atlas cells and the intact portrait remain usable. */ }
        }
      }
      await Promise.all([worker(), worker()]);
      stage.dataset.ready = String(plates.size === 4 && portrait.naturalWidth > 0);
      attach();
    } catch (_) { stage.dataset.ready = 'error'; }
    finally { loading = false; }
  }

  async function openVolume() {
    if (decoder || volumePending || !window.ImageDecoder || !moving()) return;
    let candidate;
    volumePending = (async () => {
      if (!volumeBytes) {
        const response = await fetch(stage.dataset.emperorFire, {priority:'low'});
        if (!response.ok) throw Error('Emperor Flame unavailable');
        volumeBytes = await response.arrayBuffer();
      }
      if (!moving()) return;
      candidate = new ImageDecoder({data:volumeBytes.slice(0), type:'image/webp', preferAnimation:true});
      await candidate.tracks.ready;
      if (!moving()) {candidate.close();return;}
      const frames = candidate.tracks.selectedTrack.frameCount;
      if (!frames) throw Error('Emperor Flame has no animation frames');
      // Publish only a ready decoder. A render tick during tracks.ready used
      // to request frame NaN (count was still zero) and disable the body flame.
      decoder = candidate;
      count = frames;
      frameIndex = -1;
      stage.dataset.volume = 'ready';
    })().catch(() => { candidate?.close(); decoder?.close(); decoder = null; stage.dataset.volume = 'fallback'; })
      .finally(() => { volumePending = null; });
  }

  function volumeFrame() {
    if (!decoder || !count || decoding || !backCtx || !frontCtx) return;
    decoding = true;
    const activeDecoder = decoder, next = (frameIndex + 1) % count;
    activeDecoder.decode({frameIndex:next}).then(({image}) => {
      try {
        if (decoder !== activeDecoder || !moving()) return;
        const w = Math.max(1,Math.ceil(stage.clientWidth * devicePixelRatio));
        const h = Math.max(1,Math.ceil(stage.clientHeight * devicePixelRatio));
        for (const canvas of [back,front]) if (canvas.width !== w || canvas.height !== h) {canvas.width=w;canvas.height=h;}
        backCtx.clearRect(0,0,w,h);frontCtx.clearRect(0,0,w,h);
        function emit(ctx,x,y,width,alpha) {
          ctx.globalAlpha=alpha;
          // The source was ray-marched for the approved lotus. Its hot root is
          // anchored here to the torso, open palms and hem, rather than the face.
          const s=w*width;
          ctx.drawImage(image,x*w-s*.45,y*h-s*.48,s,s);
        }
        emit(backCtx,.50,.46,1.12,.55);
        emit(backCtx,.22,.58,.48,.56);
        emit(backCtx,.79,.57,.48,.56);
        emit(backCtx,.50,.90,.86,.48);
        emit(frontCtx,.23,.59,.32,.32);
        emit(frontCtx,.79,.58,.31,.32);
        emit(frontCtx,.49,.91,.62,.23);
        if (rulerCtx && rulerImage.naturalWidth && intersections.get(ruler)) prepareRulerPlume(image);
        backCtx.globalAlpha=frontCtx.globalAlpha=1;
        frameIndex=next;paints++;
      } finally { image.close(); }
    }).catch(() => {
      if (decoder===activeDecoder) {decoder.close();decoder=null;stage.dataset.volume='fallback';}
    }).finally(() => {decoding=false;});
  }

  function prepareRulerPlume(image) {
    const canvas=rulerFrames.length<8?document.createElement('canvas'):rulerFrames.pop();
    if (canvas.width!==214 || canvas.height!==225) {canvas.width=214;canvas.height=225;}
    const c=canvas.getContext('2d',{willReadFrequently:true});
    c.clearRect(0,0,214,225);
    c.drawImage(image,122,0,214,225,0,0,214,225);
    const pixels=c.getImageData(0,0,214,225),rgba=pixels.data;
    // Keep the simulated filament density, but map its cool/pink palette to
    // clear amber heat. A sepia filter made thin flames look like brown vapor.
    for (let i=0;i<rgba.length;i+=4) {
      if (!rgba[i+3]) continue;
      const heat=(rgba[i]*.30+rgba[i+1]*.55+rgba[i+2]*.15)/255;
      const q=Math.max(0,Math.min(1,(heat-.14)/.20));
      rgba[i]=255;rgba[i+1]=94+161*Math.pow(heat,.8);rgba[i+2]=12+220*heat*heat*heat;
      const density=rgba[i+3]/255*q*q*(3-2*q);
      // This window cuts through an animated volume. Feather its sides
      // and root before rotation so adjacent tongues never show a flat cut.
      const x=(i/4)%214, y=Math.floor(i/(4*214));
      const edge=Math.min(1,x/46,(213-x)/46,y/16,(224-y)/34);
      rgba[i+3]=255*(1-Math.pow(1-density,2.05))*edge*edge*(3-2*edge);
    }
    c.putImageData(pixels,0,0);
    // Tint a small shared plume six times, not the full-size target 22 times.
    // Each native fire keeps its own original artwork; these are only the
    // extra finite fluid tongues that support the same hot roots.
    const filters=['none','hue-rotate(95deg)','hue-rotate(155deg)',
      'hue-rotate(235deg)','hue-rotate(310deg)','grayscale(1)'];
    canvas.tints||=[];
    filters.forEach((filter,i)=>{
      const tint=canvas.tints[i]||document.createElement('canvas');
      if(tint.width!==214||tint.height!==225){tint.width=214;tint.height=225;}
      const tc=tint.getContext('2d');tc.clearRect(0,0,214,225);
      tc.filter=filter;tc.drawImage(canvas,0,0);tc.filter='none';
      canvas.tints[i]=tint;
    });
    rulerFrames.unshift(canvas);
  }

  function paintRulerFire() {
    if (!rulerCtx || !channelCtx || ruler.dataset.ready!=='true' || !intersections.get(ruler)) return;
    const nw=rulerImage.naturalWidth, nh=rulerImage.naturalHeight;
    const w=Math.round(rulerArt.clientWidth*devicePixelRatio);
    const h=Math.round(rulerArt.clientHeight*devicePixelRatio);
    if (!w || !h) return;
    // Reproduce object-fit: contain once for the back fire, metal and inlays.
    const scale=Math.min(w/nw,h/nh);
    for (const ctx of [rulerCtx,channelCtx]) {
      if (ctx.canvas.width!==w || ctx.canvas.height!==h) {ctx.canvas.width=w;ctx.canvas.height=h;}
      ctx.clearRect(0,0,w,h);
      ctx.save();
      ctx.setTransform(scale,0,0,scale,(w-nw*scale)/2,(h-nh*scale)/2);
    }
    const paths=rulerVeins();
    channelCtx.lineCap='round';
    channelCtx.lineJoin='round';
    for (let i=0;i<inlays.length;i++) {
      const p=fusedFlame(i,clock),node=nodes[p.rank-1];
      const [x,y]=inlays[i], sign=p.side?1:-1;
      drawFusionChannel(channelCtx,paths[i],p);
      const plate=plates.get(node?.dataset.flamePlate);
      if (!plate?.naturalWidth) continue;
      const live=node.querySelector('.art-loop-canvas');
      const anchor=profiles()?.[p.rank-1]?.anchor||[.5,.25];
      const width=p.width*nw, height=p.height*nh;
      rulerCtx.save();
      rulerCtx.translate(x,y);
      rulerCtx.rotate(sign*(.27+.17*Math.sin(clock*1.8+i*4.2)+.05*Math.cos(i*3+clock*5)));
      // Amber contact heat fills the seam. Keep the individual moving silhouettes
      // behind the full plate, including snow, lightning and opposing currents.
      const fluid=rulerFrames[(i*3)%Math.max(1,rulerFrames.length)];
      if (fluid) {
        rulerCtx.globalAlpha=.83;
        rulerCtx.drawImage(fluid,-68,20-height,136,height);
      }
      rulerCtx.globalAlpha=.59+.25*p.alpha;
      const dx=-anchor[0]*width, dy=-(1-anchor[1])*height;
      if (live&&!live.hidden&&live.width) {
        rulerCtx.drawImage(live,dx,dy,width,height);
      } else {
        const cell=(p.rank-1)%6;
        rulerCtx.drawImage(plate,(cell%3)*512,Math.floor(cell/3)*512,512,512,dx,dy,width,height);
      }
      if (fluid) {
        const tint=[3,4,0,1,0,0,4,3,2,2,3,0,4,2,3,0,1,2,1,5,0,0][i];
        rulerCtx.globalAlpha=p.alpha*(p.rank===2||p.rank===21 ? .28 : .72);
        const reach=p.tongueHeight*nh;
        rulerCtx.drawImage(fluid.tints[tint],-80,12-reach,160,reach);
      }
      rulerCtx.restore();
      drawFlameAccents(rulerCtx,p,clock);
      fusedPaints[i]++;
    }
    // Alpha from the original contour clips every front glint, including the
    // chamfered corners. The PNG itself is never drawn into a mutable layer.
    channelCtx.globalCompositeOperation='destination-in';
    channelCtx.drawImage(rulerMask(),270,0);
    rulerCtx.restore();channelCtx.restore();
    rulerPaints++;
  }

  function fusedFlame(index,t) {
    const [x,y]=inlays[index],rank=index+2,profile=profiles()?.[rank-1];
    const speed=profile?.speed||1;
    const duration=1.25+1.10/speed,life=(t/duration+index*.381966)%1;
    const smooth=v=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v);};
    const breath=Math.sin(t*speed*3.1+index*2.75);
    const height=Math.min(y-14,(rank===9||rank===18?215:178)+24*breath+23*Math.sin(index*1.35));
    return {index,rank,side:x>512?1:0,x:x/1024,y:y/1536,
      width:(160+27*breath+24*Math.cos(index*3.86))/1024,height:height/1536,
      duration,life,alpha:smooth(life/.14)*(1-smooth((life-.64)/.36)),
      tongueHeight:Math.min(y-8,(85+150*smooth(life/.55))*(rank===4?1.25:1))/1536,
      color:fusedColors[index],motion:profile?.motion,paints:fusedPaints[index]};
  }

  function drawFusionChannel(c,{path,length},p) {
    // A dim molten bed and a narrow leading edge travel along the very same
    // relief. The dash gap exceeds the longest path, allowing a clean fade.
    c.save();
    c.strokeStyle=p.color;
    c.globalAlpha=.11;
    c.lineWidth=5;
    c.stroke(path);
    c.lineDashOffset=92-(length+92)*p.life;
    c.setLineDash([92,length+100]);
    c.globalAlpha=.58*p.alpha;
    c.lineWidth=18;
    c.stroke(path);
    c.globalAlpha=.82*p.alpha;
    c.lineWidth=6.5;
    c.stroke(path);
    c.strokeStyle='#fff4d5';
    c.setLineDash([33,length+100]);
    c.lineDashOffset-=59;
    c.globalAlpha=.92*p.alpha;
    c.lineWidth=3;
    c.stroke(path);
    c.restore();
  }

  function drawFlameAccents(c,p,t) {
    const side=p.side?1:-1;
    c.save();
    const age=(t/(.94+.19*(p.index%4))+p.index*.618)%1;
    c.translate(p.x*1024,p.y*1536);
    // A single expelled spark per root, swept outwards as it cools.
    const reach=Math.min(182,p.y*1536-16);
    const drift=side*(age*(77+31*Math.sin(p.rank*8))+9*Math.sin(p.rank+age*7));
    c.globalAlpha=Math.sin(age*Math.PI)*.87;
    c.strokeStyle=p.index%3?p.color:'#ffd063';
    c.lineWidth=2.8;
    c.beginPath();c.moveTo(drift,-age*reach);
    c.lineTo(drift+side*2,-age*reach-5);c.stroke();
    c.translate(side*39,-19);
    c.scale(1024,Math.min(1536,(p.y*1536-24)/.105));
    if(p.rank===11){
      // Local cold plume stays behind the snow, close to its own blade root.
      for(let j=0;j<12;j++){
        const age=(t/(2.2+j*.11)+j*.618)%1;
        const x=(Math.sin(j*13.7)*.066)+Math.sin(t*.65+j)*.010,y=-.105+age*.155;
        const r=.0027+(j%3)*.00065;
        c.globalAlpha=Math.sin(age*Math.PI)*.9;c.strokeStyle='#dcfaff';c.lineWidth=.001;
        c.beginPath();for(let arm=0;arm<3;arm++){const a=arm*Math.PI/3+t*.07;const dx=Math.cos(a)*r,dy=Math.sin(a)*r;c.moveTo(x-dx,y-dy);c.lineTo(x+dx,y+dy);}c.stroke();
      }
    }else if(p.rank===12){
      const flash=Math.pow(Math.max(0,Math.sin(t*9.7)),9);
      c.globalAlpha=.25+.7*flash;c.strokeStyle='#e5deff';c.lineWidth=.002;
      c.beginPath();for(let j=0;j<9;j++){const y=-j*.010,x=Math.sin(j*17+Math.floor(t*12))*.012; j?c.lineTo(x,y):c.moveTo(0,0);}c.stroke();
    }else if(p.rank===2||p.rank===21){
      for(let a=0;a<2;a++){
        c.strokeStyle=p.rank===2?'#524069':a?'#f9fcff':'#251e38';c.globalAlpha=.8;c.lineWidth=.0023;
        c.beginPath();for(let j=0;j<24;j++){const u=j/23,angle=u*5.5+t*(p.rank===2?-1.6:1.1)+a*Math.PI,r=(1-u)*.023,x=Math.cos(angle)*r,y=-u*.084; j?c.lineTo(x,y):c.moveTo(x,y);}c.stroke();
      }
    }else if(p.rank===4||p.rank===5||p.rank===20){
      // Gold filaments rise quickly; life/poison sparks branch more slowly.
      for(let j=0;j<5;j++){
        const age=(t*(p.rank===4?1.7:.55)+j*.27)%1;
        c.globalAlpha=Math.sin(age*Math.PI)*.8;c.strokeStyle=p.color;c.lineWidth=.0013;
        const x=Math.sin(j*3.6+age*4)*.018;
        c.beginPath();c.moveTo(x,-age*.09);c.lineTo(x+Math.sin(j)*.003,-age*.09-.006);c.stroke();
      }
    }
    c.restore();
  }

  function tick(now) {
    raf=0;
    if (!moving()) {last=0;return;}
    if (last) clock+=Math.min(.12,(now-last)/1000);
    last=now;
    if (now-lastPaint>=1000/24-.5) {
      const start=performance.now();
      orbit(clock);volumeFrame();paintRulerFire();
      const spent=performance.now()-start;
      metrics.ticks++;metrics.totalMs+=spent;metrics.maxMs=Math.max(metrics.maxMs,spent);
      lastPaint=now;
    }
    raf=requestAnimationFrame(tick);
  }
  function wake() {
    if (selected()) {void loadArt();void loadRuler();}
    if (moving()) {
      attach();
      if (stage.dataset.volume!=='fallback') void openVolume();
      back.hidden=front.hidden=false;
      if (rulerFire) rulerFire.hidden=false;
      if (rulerChannels) rulerChannels.hidden=false;
      if (!raf) raf=requestAnimationFrame(tick);
    } else {
      cancelAnimationFrame(raf);raf=0;last=0;
      back.hidden=front.hidden=true;
      if (rulerFire) rulerFire.hidden=true;
      if (rulerChannels) rulerChannels.hidden=true;
      if (!selected() && decoder && !decoding) {decoder.close();decoder=null;delete stage.dataset.volume;}
      if (!selected()) rulerFrames.length=0;
      orbit(clock);
    }
  }
  window.JiaEmperorScene={wake,rulerTongues:t=>Array.from({length:22},(_,i)=>fusedFlame(i,t)),inspect:()=>({selected:selected(),running:!!raf,clock,outerFlames:nodes.length-1,bodyIsEmperorFlame:true,
    plates:plates.size,portraitLoaded:!!portrait.naturalWidth,volume:stage.dataset.volume,volumeFrames:count,volumePaints:paints,metrics,
    ranks:nodes.map(node=>Number(node.dataset.emperorFlame)),coreAnchors:['torso','left-palm','right-palm','robe-hem'],
    ruler:{revision:'forged-ruler-v4',loaded:!!rulerImage?.naturalWidth,source:rulerImage?.currentSrc,ready:ruler?.dataset.ready,edgeEmitters:inlays.length,fusedRanks:Array.from({length:22},(_,i)=>i+2),fusion:Array.from({length:22},(_,i)=>fusedFlame(i,clock)),volumeLayer:'22 edge fires with relief-following currents masked by the v4 plate',paints:rulerPaints,phaseFrames:rulerFrames.length,lifetimeSeconds:[1.8,3.1],pose:rulerFloat?.style.transform}})};
  new MutationObserver(wake).observe(root,{attributes:true,attributeFilter:['data-background-current','data-art-motion','data-art-runtime','class']});
  document.addEventListener('visibilitychange',wake);
  reduced.addEventListener('change',wake);wide.addEventListener('change',wake);
  addEventListener('resize',wake,{passive:true});
  orbit(0);wake();
})();
