"use strict";
// Living faceted crystalline flames, continuous precomputed fuel-wake plumes,
// buoyant multi-lotus motion, prismatic crystal sheen, and rising diamond embers.
(() => {
  const root = document.querySelector('.page-atmosphere');
  const config = document.querySelector('#crystal-lotus-sources');
  if (!root || !config) return;
  const sources = JSON.parse(config.textContent);
  const gallery = root.dataset.artScope === 'gallery';
  const reduce = matchMedia('(prefers-reduced-motion:reduce)');
  const wide = matchMedia('(min-width:1041px)');
  const cache = new Map();
  const entries = [...root.querySelectorAll('[data-crystal-art]')].map(host => ({
    host,
    img: host.querySelector('img'),
    canvas: host.querySelector('canvas'),
    key: host.dataset.crystalArt,
    inside: gallery,
    paints: 0,
    token: 0
  }));
  const selected = () => root.dataset.backgroundCurrent === 'crystal-lotus' && (gallery || wide.matches);
  const moving = () => selected() && !document.hidden && !reduce.matches && root.dataset.artMotion !== 'still';
  let raf = 0, clock = 0, last = 0, painted = 0;

  const vertex = 'attribute vec2 position;varying vec2 uv;void main(){uv=position*.5+.5;gl_Position=vec4(position,0.,1.);}';
  const fragment = `precision highp float;
  varying vec2 uv;
  uniform sampler2D picture;
  uniform sampler2D fuelMap;
  uniform float time;
  uniform float sideSign;
  uniform float isPanorama;

  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}
  vec2 hash2(vec2 p){return vec2(hash(p),hash(p+vec2(41.7,19.3)));}
  float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
  }
  float ridge(vec2 p){return 1.-abs(2.*noise(p)-1.);}
  float fbm(vec2 p){
    float v=0.,a=.54;
    for(int i=0;i<3;i++){v+=a*noise(p);p=p*2.04+vec2(13.1,7.4);a*=.48;}
    return v;
  }
  // Elongated diamond-cut Voronoi crystal facets inside the rising flame tongues.
  vec3 voronoiCrystal(vec2 x,float t){
    vec2 n=floor(x),f=fract(x);
    float d1=8.,d2=8.,id=0.;
    for(int j=-1;j<=1;j++){
      for(int i=-1;i<=1;i++){
        vec2 g=vec2(float(i),float(j));
        vec2 o=hash2(n+g);
        o=.5+.32*sin(t*.95+6.2831*o);
        vec2 r=g+o-f;
        float d=mix(dot(r,r),pow(abs(r.x)+abs(r.y),1.82),.48);
        if(d<d1){d2=d1;d1=d;id=hash(n+g+vec2(7.3,2.1));}
        else if(d<d2){d2=d;}
      }
    }
    float edge=1.-smoothstep(.015,.14,d2-d1);
    return vec3(edge,id,sqrt(max(d1,0.)));
  }

  vec4 sampleArt(vec2 p){
    if(min(p.x,p.y)<0.||max(p.x,p.y)>1.)return vec4(0.);
    return texture2D(picture,p);
  }
  vec3 unpremul(vec4 c){return c.a>.002?clamp(c.rgb/c.a,0.,1.):vec3(0.);}

  // Luminous pink-violet lotus heart detector (used only for subtle heart glow & flame root anchor).
  float lotusCoreMask(vec4 c){
    if(c.a<.28)return 0.;
    vec3 s=unpremul(c);
    float mag=smoothstep(.03,.22,s.r-s.g)*smoothstep(.56,.92,s.b);
    float bright=smoothstep(.60,.94,max(s.r,s.b));
    return mag*bright*smoothstep(.28,.82,c.a);
  }

  // Crisp rising 4-point diamond crystal embers & micro-shards.
  float diamondEmbers(vec2 p,float scale,float speed,float seed){
    float ax=isPanorama>.5?1.777:.75;
    vec2 q=vec2(p.x*ax,p.y)*scale;
    q.y-=time*speed;
    q.x+=sin(q.y*1.35+seed+time*1.2)*.26;
    vec2 cell=floor(q),f=fract(q)-.5;
    vec2 rnd=hash2(cell+seed);
    vec2 pos=(rnd-.5)*.54;
    vec2 d=f-pos;
    float diamond=abs(d.x)*1.45+abs(d.y)*.95;
    float star=min(diamond,max(abs(d.x)*.72+abs(d.y)*2.95,abs(d.y)*.72+abs(d.x)*2.95));
    float sz=.055+.060*hash(cell+seed*1.7);
    float glint=1.-smoothstep(sz*.18,sz,star);
    float twinkle=pow(.5+.5*sin(time*(3.2+rnd.x*4.0)+rnd.y*6.2831),1.8);
    float active=step(.64,hash(cell+seed*3.1));
    return glint*twinkle*active;
  }

  void main(){
    float ax=isPanorama>.5?1.777:.75;
    float edgeFade=smoothstep(0.,.035,uv.y)*smoothstep(1.,.945,uv.y)*smoothstep(0.,.028,uv.x)*smoothstep(1.,.972,uv.x);

    // 1. Multi-depth buoyant floating motion across the lotus cluster (petals remain crisp & intact).
    float depthWave=uv.y*5.0+uv.x*2.4*sideSign;
    vec2 floatShift=vec2(
      sin(time*1.02+depthWave)*.0078+sin(time*1.78-uv.y*7.2)*.0022,
      cos(time*1.26+depthWave*.82)*.0096
    );
    vec2 p=uv-floatShift;
    vec4 base=sampleArt(p);

    // 2. Smooth translucent silk-ribbon streaming (preserving crisp foreground crystal petals).
    float sheer=smoothstep(.72,.14,base.a)*step(.01,base.a);
    vec2 flowDir=normalize(vec2(sideSign*(isPanorama>.5?.72:.42),isPanorama>.5?.69:.91));
    float n1=fbm(p*vec2(8.5,10.5)-flowDir*time*1.05);
    float n2=fbm(p*vec2(13.5,15.5)+vec2(time*.40,-time*.85));
    vec2 ribbonShift=vec2(n1-.5,n2-.5)*(.0038+.015*sheer);
    vec4 drifted=sampleArt(p-ribbonShift);
    float ph=fract(time*.42),ph2=fract(ph+.5),bl=abs(ph-.5)*2.;
    vec4 stA=sampleArt(p-flowDir*(ph-.25)*.024*sheer);
    vec4 stB=sampleArt(p-flowDir*(ph2-.25)*.024*sheer);
    vec4 ribbonFlow=mix(stA,stB,bl);
    vec4 body=mix(base,mix(drifted,ribbonFlow,.52),.14+.70*sheer);
    body.a=mix(max(body.a,base.a*.985),body.a,sheer);
    vec3 bodyRgb=unpremul(body);

    // 3. Soft prismatic crystal iridescence & living heart-fire breathing on the petals (zero cracks).
    float coreHere=lotusCoreMask(body);
    if(body.a>.01){
      float lum=dot(bodyRgb,vec3(.299,.587,.114));
      float sweep=.5+.5*sin((p.x*6.8*sideSign-p.y*5.6)+time*2.05+n1*1.8);
      float prismBand=pow(sweep,3.4)*smoothstep(.46,.95,lum);
      vec3 irid=mix(vec3(.74,.44,1.00),vec3(.24,.86,1.00),.5+.5*sin(p.x*11.+p.y*9.-time*1.6));
      bodyRgb=mix(bodyRgb,clamp(bodyRgb*.86+irid*.34,0.,1.),prismBand*.42);
      // Warm living heartbeat inside every lotus heart.
      float heartPulse=.5+.5*sin(time*2.8+p.x*8.5+p.y*6.5);
      vec3 coreGlow=mix(vec3(.92,.30,1.00),vec3(.34,.88,1.00),.28+.34*heartPulse);
      bodyRgb=mix(bodyRgb,clamp(bodyRgb*.84+coreGlow*.42,0.,1.),coreHere*(.32+.30*heartPulse));
      // Traveling ribbon light wave.
      float ribWave=pow(.5+.5*sin(dot(p,flowDir)*25.-time*4.6+n1*2.8),4.0);
      bodyRgb=mix(bodyRgb,clamp(bodyRgb*.88+irid*.36,0.,1.),sheer*ribWave*.55);
    }

    // 4. True Band-Free Sculpted Faceted Crystal Flames (晶体火焰):
    //    Sample the precomputed C-smooth advected fuelMap (zero discrete-step horizontal slices!),
    //    carve tall slender dancing flame tongues, and shade each tongue with elongated crystal facets.
    vec4 w0=texture2D(fuelMap,clamp(p,0.,1.));
    float hEst=w0.b;
    float swayAmp=(isPanorama>.5?.011:.015)*smoothstep(.02,.58,hEst);
    float flameSway=(sin(p.y*13.-time*2.7+p.x*6.5)*.74+sin(p.y*23.-time*4.1-p.x*4.)*.26)*swayAmp;
    vec2 pFuel=clamp(p-vec2(flameSway+sideSign*.0055*hEst,0.),0.,1.);
    vec4 wake=texture2D(fuelMap,pFuel);
    float coreW=wake.r;
    float crownW=wake.g;
    float hNorm=wake.b;
    float emberW=wake.a;

    // Slender, tall, sharp-pointed upward-licking crystal flame tongues (zero rounded purple caps).
    float freqX=isPanorama>.5?22.5:19.5;
    float freqY=isPanorama>.5?4.3:5.2;
    float fx=p.x*ax*freqX+sin(p.y*12.-time*2.3)*.42;
    float fy=p.y*freqY-time*2.45;
    float warp=(fbm(vec2(fx*.62,fy*.80-time*.38))-.5)*1.20;
    float tA=ridge(vec2(fx+warp,fy));
    float tB=ridge(vec2(fx*1.95-warp*.70,fy*1.70-time*1.30));
    float tC=ridge(vec2(fx*3.10+warp*.45,fy*2.40-time*1.95));
    float tongues=pow(clamp(tA*.54+tB*.30+tC*.16,0.,1.),1.58);

    float flameEnv=max(coreW*1.18,crownW*.78);
    // Low baseline (.05) cleanly separates individual sharp crystal flame tongues with open gaps between spires.
    float flameSignal=flameEnv*(.05+1.68*tongues);
    float thr=mix(.24,.50,pow(hNorm,.82));
    float flameMask=smoothstep(thr,thr+.15,flameSignal)*edgeFade;
    float innerCore=smoothstep(thr+.14,thr+.44,flameSignal)*edgeFade;

    // Elongated vertical diamond-cut crystal facets rising INSIDE the open-air flame tongues only.
    vec2 fCoord=vec2(p.x*ax*(isPanorama>.5?28.:24.)+warp*.30,p.y*(isPanorama>.5?8.5:10.5)-time*3.0);
    vec3 vc=voronoiCrystal(fCoord,time*1.15);
    float openAir=1.-smoothstep(.26,.70,body.a);
    float facetBevel=pow(vc.x,2.3)*smoothstep(.18,.72,flameMask)*openAir;
    float facetId=vc.y;

    // Authentic Crystal Fire Lotus palette matching the artwork (orchid-violet root -> sapphire & ice-cyan facets -> glacier diamond tips):
    vec3 cBase=mix(vec3(.76,.30,.98),vec3(.42,.42,1.00),facetId);
    vec3 cMid=mix(vec3(.34,.52,1.00),vec3(.08,.82,1.00),smoothstep(.16,.84,facetId*.58+hNorm*.46));
    vec3 cTip=mix(vec3(.14,.86,1.00),vec3(.56,.58,1.00),smoothstep(.35,.80,facetId));
    vec3 flameRgb=mix(cBase,cMid,smoothstep(.04,.46,hNorm));
    flameRgb=mix(flameRgb,cTip,smoothstep(.42,.88,hNorm));
    // Crisp crystalline facet plane shading + glowing white-cyan inner flame spine & delicate prism bevels.
    flameRgb*=mix(.86,1.18,facetId);
    flameRgb=clamp(flameRgb,0.,1.);
    vec3 hotCoreCol=mix(vec3(.88,.97,1.00),vec3(.96,.90,1.00),smoothstep(.60,.12,hNorm));
    flameRgb=mix(flameRgb,hotCoreCol,clamp(innerCore*.62*(1.-hNorm*.28)+facetBevel*.44,0.,.82));
    // Sleek sapphire-indigo refractive rim along the crystal flame boundary for crisp jewel contrast on white & dark.
    float glassRim=smoothstep(.04,.24,flameMask)*(1.-smoothstep(.28,.64,flameMask));
    flameRgb=mix(flameRgb,vec3(.24,.36,.88),glassRim*.44);

    // Keep crystal flames vivid rising above petals & delicately emerging from lotus hearts without washing out petals.
    float bodyAtten=mix(1.0,.24,smoothstep(.28,.82,body.a)*(1.-coreHere*.75));
    float flameA=clamp(flameMask*bodyAtten*(.74+.22*innerCore),0.,.88);

    // 5. Crisp Rising Diamond Crystal Embers & Shards (晶体火星).
    float sparkGate=smoothstep(.06,.42,emberW)*edgeFade;
    float emb1=diamondEmbers(p,12.5,.38,1.7);
    float emb2=diamondEmbers(p,20.5,.55,9.3);
    float emb=(emb1*.95+emb2*.72)*sparkGate;
    vec3 embCol=mix(vec3(.74,.20,.98),vec3(.08,.78,1.00),step(.5,hash(floor(p*18.+time*.18))));
    embCol=mix(embCol,vec3(.96,.95,1.00),.42);

    // 6. Premultiplied-over compositing: luminous crystal flames + diamond embers over living lotuses.
    vec3 outPremul=bodyRgb*body.a;
    float outA=body.a;
    outPremul=flameRgb*flameA+outPremul*(1.-flameA*.74);
    outA=clamp(flameA+outA*(1.-flameA*.74),0.,1.);
    float embA=clamp(emb*.92,0.,1.);
    outPremul=embCol*embA+outPremul*(1.-embA*.68);
    outA=clamp(embA+outA*(1.-embA*.68),0.,1.);

    vec3 finalRgb=outA>.002?clamp(outPremul/outA,0.,1.):vec3(0.);
    gl_FragColor=vec4(finalRgb,outA);
  }`;

  function smoothstepJS(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  function boxBlur2D(src, w, h, rx, ry) {
    const tmp = new Float32Array(w * h);
    const dst = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        let sum = 0, cnt = 0;
        const x0 = Math.max(0, x - rx), x1 = Math.min(w - 1, x + rx);
        for (let k = x0; k <= x1; k++) { sum += src[row + k]; cnt++; }
        tmp[row + x] = sum / cnt;
      }
    }
    for (let x = 0; x < w; x++) {
      for (let y = 0; y < h; y++) {
        let sum = 0, cnt = 0;
        const y0 = Math.max(0, y - ry), y1 = Math.min(h - 1, y + ry);
        for (let k = y0; k <= y1; k++) { sum += tmp[k * w + x]; cnt++; }
        dst[y * w + x] = sum / cnt;
      }
    }
    return dst;
  }

  // Precompute a C-smooth continuous upward-advected fuel wake map once per loaded artwork.
  // Eliminates discrete multi-tap horizontal slicing while giving every lotus heart & upper
  // petal crown a smooth rising flame envelope and exact normalized flame height.
  function buildFuelMap(img, isPanorama) {
    const w = isPanorama ? 256 : 192;
    const h = isPanorama ? 144 : 256;
    const off = document.createElement('canvas');
    off.width = w; off.height = h;
    const ctx = off.getContext('2d', { willReadFrequently: true });
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const px = ctx.getImageData(0, 0, w, h).data;
    const n = w * h;
    const alpha = new Float32Array(n);
    let core = new Float32Array(n);
    let crown = new Float32Array(n);
    let halo = new Float32Array(n);

    for (let i = 0; i < n; i++) {
      const a = px[i * 4 + 3] / 255;
      alpha[i] = a;
      if (a < 0.08) continue;
      halo[i] = a;
      const r = px[i * 4] / 255, g = px[i * 4 + 1] / 255, b = px[i * 4 + 2] / 255;
      const mag = smoothstepJS(0.03, 0.22, r - g) * smoothstepJS(0.55, 0.90, b);
      const bright = smoothstepJS(0.58, 0.92, Math.max(r, b));
      core[i] = mag * bright * smoothstepJS(0.30, 0.80, a);
    }

    const crownSpan = isPanorama ? 4 : 5;
    for (let y = 0; y < h; y++) {
      const row = y * w;
      const yUp = Math.max(0, y - crownSpan);
      const rowUp = yUp * w;
      for (let x = 0; x < w; x++) {
        const i = row + x;
        const a = alpha[i];
        if (a < 0.30) continue;
        const aUp = alpha[rowUp + x];
        const isTop = smoothstepJS(0.12, 0.58, a - aUp);
        const hi = smoothstepJS(0.50, 0.90, Math.max(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]) / 255);
        crown[i] = isTop * hi * smoothstepJS(0.30, 0.80, a);
      }
    }

    // Smooth emitters horizontally & vertically before advection so flames start organically.
    core = boxBlur2D(boxBlur2D(core, w, h, 2, 2), w, h, 2, 1);
    crown = boxBlur2D(boxBlur2D(crown, w, h, 3, 2), w, h, 2, 1);

    const coreWake = new Float32Array(core);
    const crownWake = new Float32Array(crown);
    const emberWake = new Float32Array(halo);
    const coreAge = new Float32Array(n);
    const crownAge = new Float32Array(n);

    const decayCore = isPanorama ? 0.954 : 0.970;
    const decayCrown = isPanorama ? 0.922 : 0.948;
    const decayEmber = isPanorama ? 0.970 : 0.980;
    const stepCore = 1 / (isPanorama ? 24 : 34);
    const stepCrown = 1 / (isPanorama ? 13 : 19);

    // Canvas y=0 is TOP (uv.y=1), y=h-1 is BOTTOM (uv.y=0), so rising upward sweeps y from h-2 down to 0.
    for (let y = h - 2; y >= 0; y--) {
      const row = y * w;
      const below = (y + 1) * w;
      for (let x = 0; x < w; x++) {
        const xm = x > 0 ? x - 1 : x;
        const xp = x < w - 1 ? x + 1 : x;
        const i = row + x;

        const cwL = coreWake[below + xm], cwC = coreWake[below + x], cwR = coreWake[below + xp];
        const cwPrev = 0.20 * cwL + 0.60 * cwC + 0.20 * cwR;
        const cwAdv = cwPrev * decayCore;
        const cAgePrev = (0.20 * cwL * coreAge[below + xm] + 0.60 * cwC * coreAge[below + x] + 0.20 * cwR * coreAge[below + xp]) / (cwPrev + 1e-5);
        const cAgeAdv = Math.min(1, cAgePrev + stepCore);
        const cs = core[i];
        coreWake[i] = Math.min(1, Math.max(cs, cwAdv));
        coreAge[i] = (cAgeAdv * cwAdv) / (cs * 1.6 + cwAdv + 1e-5);

        const twL = crownWake[below + xm], twC = crownWake[below + x], twR = crownWake[below + xp];
        const twPrev = 0.22 * twL + 0.56 * twC + 0.22 * twR;
        const twAdv = twPrev * decayCrown;
        const tAgePrev = (0.22 * twL * crownAge[below + xm] + 0.56 * twC * crownAge[below + x] + 0.22 * twR * crownAge[below + xp]) / (twPrev + 1e-5);
        const tAgeAdv = Math.min(1, tAgePrev + stepCrown);
        const ts = crown[i];
        crownWake[i] = Math.min(1, Math.max(ts, twAdv));
        crownAge[i] = (tAgeAdv * twAdv) / (ts * 1.6 + twAdv + 1e-5);

        const ewPrev = 0.24 * emberWake[below + xm] + 0.52 * emberWake[below + x] + 0.24 * emberWake[below + xp];
        emberWake[i] = Math.min(1, Math.max(halo[i], ewPrev * decayEmber));
      }
    }

    const out = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      const cw = coreWake[i], tw = crownWake[i];
      const age = (cw * 1.2 * coreAge[i] + tw * 0.8 * crownAge[i]) / (cw * 1.2 + tw * 0.8 + 1e-5);
      out[i * 4] = Math.round(Math.min(1, cw * 1.18) * 255);
      out[i * 4 + 1] = Math.round(Math.min(1, tw * 1.15) * 255);
      out[i * 4 + 2] = Math.round(Math.min(1, Math.max(0, age)) * 255);
      out[i * 4 + 3] = Math.round(Math.min(1, emberWake[i]) * 255);
    }
    return { width: w, height: h, data: out };
  }

  function upload(e) {
    const gl = e.gl;
    const isPano = e.key === 'panorama';
    gl.useProgram(e.program);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, e.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, e.img);

    const fuel = buildFuelMap(e.img, isPano);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, e.fuelTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, fuel.width, fuel.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, fuel.data);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

    gl.uniform1f(gl.getUniformLocation(e.program, 'sideSign'), e.key === 'right' ? -1.0 : 1.0);
    gl.uniform1f(gl.getUniformLocation(e.program, 'isPanorama'), isPano ? 1.0 : 0.0);
  }

  function prepare(e) {
    if (e.failed) return false;
    if (e.gl) return true;
    try {
      const gl = e.canvas.getContext('webgl', { alpha: true, premultipliedAlpha: false, antialias: false, preserveDrawingBuffer: true });
      if (!gl) throw Error('WebGL unavailable');
      const compile = (kind, src) => {
        const s = gl.createShader(kind);
        gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
        return s;
      };
      const program = gl.createProgram();
      gl.attachShader(program, compile(gl.VERTEX_SHADER, vertex));
      gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1]), gl.STATIC_DRAW);
      const pos = gl.getAttribLocation(program, 'position');
      gl.enableVertexAttribArray(pos);
      gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);

      const makeTex = unit => {
        const t = gl.createTexture();
        gl.activeTexture(unit);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return t;
      };
      const texture = makeTex(gl.TEXTURE0);
      const fuelTexture = makeTex(gl.TEXTURE1);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.uniform1i(gl.getUniformLocation(program, 'picture'), 0);
      gl.uniform1i(gl.getUniformLocation(program, 'fuelMap'), 1);
      Object.assign(e, { gl, program, texture, fuelTexture, time: gl.getUniformLocation(program, 'time') });
      upload(e);
      return true;
    } catch (err) {
      e.failed = String(err);
      return false;
    }
  }

  function paint(e, t) {
    if (!prepare(e)) return;
    const box = e.host.getBoundingClientRect();
    if (!box.width || !box.height || !e.img.naturalWidth) return;
    const ratio = e.img.naturalWidth / e.img.naturalHeight;
    const width = Math.min(box.width, box.height * ratio);
    const w = Math.max(1, Math.min(e.img.naturalWidth, Math.ceil(width * Math.min(devicePixelRatio || 1, 2))));
    const h = Math.max(1, Math.ceil(w / ratio));
    if (e.canvas.width !== w || e.canvas.height !== h) { e.canvas.width = w; e.canvas.height = h; }
    e.gl.viewport(0, 0, w, h);
    e.gl.useProgram(e.program);
    e.gl.uniform1f(e.time, t);
    e.gl.drawArrays(e.gl.TRIANGLES, 0, 6);
    e.host.setAttribute('data-flow-active', '');
    e.paints++;
  }

  function loadImage(key) {
    if (!cache.has(key)) {
      const im = new Image();
      im.decoding = 'async';
      im.fetchPriority = 'low';
      im.src = sources[key];
      const promise = im.decode().then(() => im).catch(err => { cache.delete(key); throw err; });
      cache.set(key, promise);
    }
    return cache.get(key);
  }

  async function ensureEntry(e) {
    if (!sources[e.key] || e.loading || e.host.hasAttribute('data-ready')) return;
    const token = ++e.token;
    e.loading = true;
    e.host.removeAttribute('data-error');
    try {
      const im = await loadImage(e.key);
      if (token !== e.token) return;
      e.img.src = im.src;
      await e.img.decode();
      if (token !== e.token) return;
      e.host.setAttribute('data-ready', '');
      if (e.gl) upload(e);
      const note = document.querySelector('#load-note');
      if (note) note.textContent = reduce.matches ? '静态展示 · 系统已开启减少动态' : '';
    } catch (_) {
      if (token === e.token) {
        e.host.setAttribute('data-error', '');
        const note = document.querySelector('#load-note');
        if (note) note.textContent = '图片加载失败，请刷新重试';
      }
    } finally {
      if (token === e.token) { e.loading = false; wake(); }
    }
  }

  const visible = e => e.inside && e.host.hasAttribute('data-ready') && !e.loading;

  function tick(now) {
    raf = 0;
    if (!moving()) { last = 0; return; }
    const dt = last ? Math.min(now - last, 100) / 1000 : 0;
    last = now;
    clock += dt;
    if (now - painted > 1000 / 30) {
      entries.filter(visible).forEach(e => paint(e, clock));
      painted = now;
    }
    raf = requestAnimationFrame(tick);
  }

  function wake() {
    cancelAnimationFrame(raf); raf = 0; last = 0;
    if (selected()) {
      entries.forEach(e => {
        if (!e.inside) {
          const r = e.host.getBoundingClientRect();
          if (r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight) e.inside = true;
        }
        if (e.inside && !e.host.hasAttribute('data-error')) ensureEntry(e);
      });
    }
    if (moving() && entries.some(visible)) raf = requestAnimationFrame(tick);
    else entries.forEach(e => e.host.removeAttribute('data-flow-active'));
  }

  const io = new IntersectionObserver(changes => {
    changes.forEach(c => {
      const e = entries.find(item => item.host === c.target);
      if (e) e.inside = c.isIntersecting;
    });
    wake();
  });
  entries.forEach(e => {
    io.observe(e.host);
    e.canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); e.failed = 'context lost'; e.host.removeAttribute('data-flow-active'); });
    e.canvas.addEventListener('webglcontextrestored', () => { e.gl = null; e.failed = false; wake(); });
  });

  new MutationObserver(wake).observe(root, { attributes: true, attributeFilter: ['data-background-current', 'data-art-motion'] });
  document.addEventListener('visibilitychange', wake);
  window.addEventListener('pagehide', () => { cancelAnimationFrame(raf); raf = 0; });
  window.addEventListener('pageshow', wake);
  reduce.addEventListener('change', wake);
  wide.addEventListener('change', wake);
  window.addEventListener('resize', wake);
  window.JiaCrystalLotus = {
    wake,
    inspect: () => ({
      selected: selected(),
      moving: moving(),
      running: !!raf,
      entries: entries.map(e => ({ key: e.key, ready: e.host.hasAttribute('data-ready'), paints: e.paints, failed: e.failed || false }))
    }),
    renderAt: t => {
      cancelAnimationFrame(raf);
      raf = 0;
      entries.filter(visible).forEach(e => paint(e, t));
    }
  };
  wake();
})();
