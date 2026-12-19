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
  // V5 native pixels (1024 × 1536), in rank order 2–23. Each origin sits
  // 4–7 px inside the alpha silhouette. Follow the raised metal to the spine.
  const inlays = [
    [381,960,'Q398 937 417 925 436 914 438 907 440 901 448 889 457 877 465 877 473 878 505 867'],
    [388,223,'Q387 210 399 196 411 183 416 183 421 183 425 178 430 174 430 166 431 159 437 153 444 147 449 145 454 144 454 150 454 157 456 159 459 162 495 175'],
    [382,153,'Q419 111 436 116 454 121 469 107 484 94 498 108 512 123 511 179'],
    [409,722,'Q428 718 439 706 450 695 458 690 466 685 470 685 474 685 483 674 492 663 500 660 508 657 512 650'],
    [615,448,'Q598 434 597 411 597 389 588 385 579 381 572 383 566 386 560 385 554 384 549 379 545 374 543 364 542 355 538 351 534 347 535 341 537 336 512 324'],
    [408,448,'Q426 433 427 426 428 420 426 416 424 413 429 411 435 410 440 397 446 384 455 385 465 386 470 383 476 380 479 376 482 373 480 363 479 354 480 348 482 343 488 337 495 331 499 331 503 331 512 324'],
    [425,654,'Q428 645 432 645 436 645 448 630 461 616 475 604 490 592 487 581 484 570 487 566 490 563 490 559 490 555 512 544'],
    [605,316,'Q601 281 591 270 581 260 563 260 545 260 538 253 531 247 522 253 513 259 513 290'],
    [636,220,'Q637 210 623 195 609 181 603 178 597 176 595 166 593 156 586 151 580 146 575 144 570 143 570 150 570 158 568 160 566 162 563 162 560 162 556 166 552 170 544 169 537 168 529 175'],
    [642,153,'Q607 112 598 113 590 115 581 112 572 109 567 111 563 114 552 103 541 93 535 93 529 94 520 102 512 111 513 179'],
    [597,654,'Q556 618 553 611 551 605 545 601 539 598 539 584 540 570 537 566 534 563 534 559 534 555 528 549 523 544 513 545'],
    [394,807,'Q400 814 406 812 412 811 429 794 446 777 447 769 448 761 457 745 467 730 473 727 479 724 482 725 486 727 512 701'],
    [609,496,'Q597 453 587 442 578 431 572 432 566 433 567 424 569 415 566 409 563 403 555 395 548 388 533 389 518 391 515 388 512 385 512 376'],
    [629,807,'Q623 815 616 813 610 811 593 794 577 777 576 769 575 762 570 757 565 752 561 742 558 733 554 729 550 725 538 722 527 720 519 713 512 706 512 701'],
    [418,316,'Q431 303 427 291 424 279 437 267 450 255 459 255 468 255 473 257 479 260 486 254 494 248 503 258 512 268 512 290'],
    [616,890,'Q616 881 598 865 581 849 573 839 566 829 562 828 558 827 551 816 544 806 528 799 512 792 511 770'],
    [414,497,'Q426 470 426 464 426 458 430 454 435 450 447 428 460 407 469 398 478 389 489 390 501 392 512 376'],
    [643,960,'Q628 938 622 936 617 934 608 926 600 918 594 916 588 915 577 896 567 877 552 876 538 875 524 865'],
    [430,559,'Q426 496 422 489 419 483 428 462 437 442 441 437 446 432 457 433 469 435 471 437 473 440 500 429'],
    [613,722,'Q607 718 601 719 595 720 582 706 569 692 559 688 550 685 544 677 539 670 531 666 523 662 512 650'],
    [407,890,'Q407 882 432 855 458 829 461 828 465 827 465 824 465 821 472 813 480 805 484 805 488 805 495 800 502 795 506 789 511 784 511 770'],
    [593,559,'Q597 496 601 489 605 483 597 464 589 445 583 438 578 431 567 432 557 434 554 437 552 440 526 430']
  ];
  // The last relief ends above the dark pearl and its orbit.
  const reliefBox = {x:350, y:52, width:324, height:928};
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
    mask.width=reliefBox.width;mask.height=reliefBox.height;
    const c=mask.getContext('2d',{willReadFrequently:true});
    c.drawImage(rulerImage,-reliefBox.x,-reliefBox.y);
    try {
      const pixels=c.getImageData(0,0,mask.width,mask.height), rgba=pixels.data;
      for (let i=0;i<rgba.length;i+=4) {
        const hot=Math.max(rgba[i],rgba[i+1],rgba[i+2]);
        rgba[i+3]*=Math.max(0,Math.min(1,(hot-62)/105));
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
    if (rulerFloat) rulerFloat.style.transform = `translate3d(0,${moving()?Math.sin(t*.53)*4:0}px,0)`;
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
        rulerCtx.globalAlpha=.76;
        rulerCtx.drawImage(fluid,-56,16-height,112,height);
      }
      rulerCtx.globalAlpha=.41+.22*p.alpha;
      const dx=-anchor[0]*width, dy=-(1-anchor[1])*height;
      if (live&&!live.hidden&&live.width) {
        rulerCtx.drawImage(live,dx,dy,width,height);
      } else {
        const cell=(p.rank-1)%6;
        rulerCtx.drawImage(plate,(cell%3)*512,Math.floor(cell/3)*512,512,512,dx,dy,width,height);
      }
      if (fluid) {
        const tint=[3,4,0,1,0,0,4,3,2,2,3,0,4,2,3,0,1,2,1,5,0,0][i];
        rulerCtx.globalAlpha=p.alpha*(p.rank===2||p.rank===21 ? .25 : .52);
        const reach=p.tongueHeight*nh;
        rulerCtx.drawImage(fluid.tints[tint],-62,10-reach,124,reach);
      }
      rulerCtx.restore();
      drawFlameAccents(rulerCtx,p,clock);
      fusedPaints[i]++;
    }
    // Fade the back layer below the last swept wings. This keeps the pearl,
    // engraved grip and open finial clear even when a plume leans inwards.
    const cutoff=rulerCtx.createLinearGradient(0,962,0,994);
    cutoff.addColorStop(0,'#0000');
    cutoff.addColorStop(1,'#000');
    rulerCtx.globalCompositeOperation='destination-out';
    rulerCtx.fillStyle=cutoff;
    rulerCtx.fillRect(0,962,nw,nh-962);
    // The front layer is clipped to the actual relief, including the waist.
    channelCtx.globalCompositeOperation='destination-in';
    channelCtx.drawImage(rulerMask(),reliefBox.x,reliefBox.y);
    rulerCtx.restore();channelCtx.restore();
    rulerPaints++;
  }

  function fusedFlame(index,t) {
    const [x,y]=inlays[index],rank=index+2,profile=profiles()?.[rank-1];
    const speed=profile?.speed||1;
    const duration=1.25+1.10/speed,life=(t/duration+index*.381966)%1;
    const smooth=v=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v);};
    const breath=Math.sin(t*speed*3.1+index*2.75);
    const height=Math.min(y-14,(rank===9||rank===18?186:157)+21*breath+18*Math.sin(index*1.35));
    return {index,rank,side:x>512?1:0,x:x/1024,y:y/1536,
      width:(130+20*breath+17*Math.cos(index*3.86))/1024,height:height/1536,
      duration,life,alpha:smooth(life/.14)*(1-smooth((life-.64)/.36)),
      tongueHeight:Math.min(y-8,(78+129*smooth(life/.55))*(rank===4?1.25:1))/1536,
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
    c.globalAlpha=.40*p.alpha;
    c.lineWidth=13;
    c.stroke(path);
    c.globalAlpha=.82*p.alpha;
    c.lineWidth=4.6;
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
    ruler:{revision:'henggu-ruler-v5',loaded:!!rulerImage?.naturalWidth,source:rulerImage?.currentSrc,ready:ruler?.dataset.ready,edgeEmitters:inlays.length,fusedRanks:Array.from({length:22},(_,i)=>i+2),fusion:Array.from({length:22},(_,i)=>fusedFlame(i,clock)),volumeLayer:'22 edge fires with relief-following currents masked by the v5 plate',paints:rulerPaints,phaseFrames:rulerFrames.length,lifetimeSeconds:[1.8,3.1],pose:rulerFloat?.style.transform}})};
  new MutationObserver(wake).observe(root,{attributes:true,attributeFilter:['data-background-current','data-art-motion','data-art-runtime','class']});
  document.addEventListener('visibilitychange',wake);
  reduced.addEventListener('change',wake);wide.addEventListener('change',wake);
  addEventListener('resize',wake,{passive:true});
  orbit(0);wake();
})();
