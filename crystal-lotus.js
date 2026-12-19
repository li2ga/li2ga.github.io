"use strict";
// True 3D WebGL Crystal Fire Lotus Sea engine inspired by the Double Emperors anime scene:
// - Multi-tiered 3D sculpted translucent crystal-quartz lotuses with per-petal back-to-front depth sorting
// - Continuous 3D diagonal galaxy-river orbital revolution (near-fast / far-slow parallax) + individual 3D axis spin
// - Sweeping pink-white / orchid vortex light belt wrapping the grand central lotus + deep cyan lower energy currents
// - Long, whipping, swept violet-indigo crystal flame tendrils rising diagonally along the vortex shear
// - Directional streaming crystal stardust & flame sparks, dual-tuned for dark (#090c18) and white (#ffffff) backdrops.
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

  // -------------------- 3D Math Helpers --------------------
  function perspective(fovRad, aspect, near, far) {
    const f = 1 / Math.tan(fovRad * 0.5), nf = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0
    ]);
  }
  function lookAt(eye, target, up) {
    let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
    let zl = Math.hypot(zx, zy, zz) || 1; zx /= zl; zy /= zl; zz /= zl;
    let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
    let xl = Math.hypot(xx, xy, xz) || 1; xx /= xl; xy /= xl; xz /= xl;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return new Float32Array([
      xx, yx, zx, 0,
      xy, yy, zy, 0,
      xz, yz, zz, 0,
      -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
      -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
      -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
      1
    ]);
  }
  function mulMat4(a, b) {
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
      }
    }
    return out;
  }
  function modelMatrix(px, py, pz, scale, spinY, tiltX, tiltZ) {
    const cy = Math.cos(spinY), sy = Math.sin(spinY);
    const cx = Math.cos(tiltX), sx = Math.sin(tiltX);
    const cz = Math.cos(tiltZ), sz = Math.sin(tiltZ);
    // R = Rz * Rx * Ry
    const r00 = cz * cy - sz * sx * sy, r01 = -sz * cx, r02 = cz * sy + sz * sx * cy;
    const r10 = sz * cy + cz * sx * sy, r11 = cz * cx,  r12 = sz * sy - cz * sx * cy;
    const r20 = -cx * sy,               r21 = sx,       r22 = cx * cy;
    return new Float32Array([
      r00 * scale, r10 * scale, r20 * scale, 0,
      r01 * scale, r11 * scale, r21 * scale, 0,
      r02 * scale, r12 * scale, r22 * scale, 0,
      px, py, pz, 1
    ]);
  }
  function smoothstep(e0, e1, x) {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  }

  // -------------------- 3D Crystal Lotus Mesh Builder --------------------
  // Builds 4 concentric tiers of curved double-arched pointed crystal petals (38 petals total).
  // Vertex layout: pos(3), normal(3), uv(2: u in [-1,1], v in [0,1]), meta(2: tierNorm, petalAzimuth).
  function buildLotusGeometry() {
    const tiers = [
      { count: 6,  r0: 0.06, len: 0.56, wid: 0.25, pitch: 1.14, curl: 0.20, phase: 0.00, tierN: 0.00 },
      { count: 8,  r0: 0.13, len: 0.78, wid: 0.31, pitch: 0.76, curl: 0.23, phase: 0.39, tierN: 0.33 },
      { count: 11, r0: 0.20, len: 1.00, wid: 0.36, pitch: 0.42, curl: 0.21, phase: 0.15, tierN: 0.67 },
      { count: 13, r0: 0.25, len: 1.14, wid: 0.37, pitch: 0.10, curl: 0.15, phase: 0.43, tierN: 1.00 }
    ];
    const segU = 6, segV = 9;
    const verts = [];
    const petals = [];
    let baseVertex = 0;

    function evalPetal(t, ang, u, v) {
      const sinV = Math.sin(v * Math.PI);
      // Sleek pointed flame-crystal lotus petal silhouette (sharp tapered spear tip, zero spoon rounding).
      const hw = t.wid * 1.18 * Math.pow(Math.max(0, sinV), 0.62) * Math.pow(Math.max(0, 1.0 - v * 0.92), 0.44);
      const cp = Math.cos(t.pitch), sp = Math.sin(t.pitch);
      // Graceful S-curved lotus profile rising to a pointed upturned flame-crystal tip.
      const rad = t.r0 + t.len * (v * cp + 0.13 * sinV * sp - 0.05 * Math.pow(v, 3.0) * cp);
      const ht  = t.len * (v * sp + t.curl * Math.pow(v, 2.35) - 0.09 * sinV * cp);
      // Cupped cross-section + crisp faceted crystal central ridge.
      const cup = (1.0 - u * u) * 0.16 * hw + (1.0 - Math.abs(u)) * 0.048 * t.len * sinV;
      const localR = rad - cup * sp * 0.6;
      const localY = ht + cup * cp * 0.85;
      const localT = u * hw;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      return [
        ca * localR - sa * localT,
        localY,
        sa * localR + ca * localT
      ];
    }

    for (const t of tiers) {
      for (let p = 0; p < t.count; p++) {
        const ang = (p / t.count) * Math.PI * 2 + t.phase;
        const idxList = [];
        for (let iv = 0; iv <= segV; iv++) {
          const v = iv / segV;
          for (let iu = 0; iu <= segU; iu++) {
            const u = (iu / segU) * 2 - 1;
            const P = evalPetal(t, ang, u, v);
            const eps = 0.02;
            const Pu = evalPetal(t, ang, Math.min(1, u + eps), v);
            const Pm = evalPetal(t, ang, Math.max(-1, u - eps), v);
            const Pv = evalPetal(t, ang, u, Math.min(1, v + eps));
            const Pvm = evalPetal(t, ang, u, Math.max(0, v - eps));
            const tu = [Pu[0] - Pm[0], Pu[1] - Pm[1], Pu[2] - Pm[2]];
            const tv = [Pv[0] - Pvm[0], Pv[1] - Pvm[1], Pv[2] - Pvm[2]];
            let nx = tv[1] * tu[2] - tv[2] * tu[1];
            let ny = tv[2] * tu[0] - tv[0] * tu[2];
            let nz = tv[0] * tu[1] - tv[1] * tu[0];
            const nl = Math.hypot(nx, ny, nz) || 1;
            nx /= nl; ny /= nl; nz /= nl;
            verts.push(P[0], P[1], P[2], nx, ny, nz, u, v, t.tierN, ang);
          }
        }
        const stride = segU + 1;
        for (let iv = 0; iv < segV; iv++) {
          for (let iu = 0; iu < segU; iu++) {
            const a = baseVertex + iv * stride + iu;
            const b = a + 1;
            const c = a + stride;
            const d = c + 1;
            idxList.push(a, b, c, b, d, c);
          }
        }
        const midR = t.r0 + t.len * 0.56 * Math.cos(t.pitch);
        const midY = t.len * 0.50 * Math.sin(t.pitch);
        petals.push({
          indices: new Uint16Array(idxList),
          cx: Math.cos(ang) * midR,
          cy: midY,
          cz: Math.sin(ang) * midR,
          tierN: t.tierN
        });
        baseVertex += (segV + 1) * (segU + 1);
      }
    }
    const maxIndices = petals.reduce((s, p) => s + p.indices.length, 0);
    return { vertices: new Float32Array(verts), petals, maxIndices };
  }

  // -------------------- Curved 3D Ribbon / Flame Tendril Strip Mesh --------------------
  function buildRibbonMesh(segU, segV) {
    const verts = [];
    const idx = [];
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      for (let iu = 0; iu <= segU; iu++) {
        const u = (iu / segU) * 2 - 1;
        verts.push(u, v);
      }
    }
    const stride = segU + 1;
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = iv * stride + iu;
        idx.push(a, a + 1, a + stride, a + 1, a + stride + 1, a + stride);
      }
    }
    return { vertices: new Float32Array(verts), indices: new Uint16Array(idx) };
  }

  // -------------------- GLSL Shaders --------------------
  const petalVS = `
  attribute vec3 aPos;
  attribute vec3 aNorm;
  attribute vec2 aUV;
  attribute vec2 aMeta;
  uniform mat4 uVP;
  uniform mat4 uModel;
  uniform float uTime;
  uniform float uSeed;
  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying vec2 vUV;
  varying float vTier;
  void main(){
    float v=aUV.y;
    // Gentle living petal breath & crystalline harmonic ripple along the tips.
    float breath=sin(uTime*1.65+uSeed+aMeta.x*2.4+aMeta.y*1.2)*.045*v*v;
    vec3 p=aPos;
    p.y+=breath;
    p.xz*=(1.+breath*.42);
    vec4 wp=uModel*vec4(p,1.);
    vWorldPos=wp.xyz;
    vNormal=normalize(mat3(uModel)*aNorm);
    vUV=aUV;
    vTier=aMeta.x;
    gl_Position=uVP*wp;
  }`;

  const petalFS = `precision highp float;
  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying vec2 vUV;
  varying float vTier;
  uniform vec3 uCamPos;
  uniform float uTime;
  uniform float uSeed;
  uniform float uFade;
  uniform float uHero;
  uniform float uLightBg;
  uniform float uMarginMode;
  uniform vec2 uRes;

  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
  }

  void main(){
    vec2 sc=gl_FragCoord.xy/uRes;
    float edgeMask=uMarginMode>.5
      ? smoothstep(.01,.11,sc.x)*smoothstep(.99,.89,sc.x)*smoothstep(.01,.09,sc.y)*smoothstep(.99,.90,sc.y)
      : smoothstep(.0,.03,sc.x)*smoothstep(1.,.97,sc.x)*smoothstep(.0,.03,sc.y)*smoothstep(1.,.97,sc.y);
    float fade=uFade*edgeMask;
    if(fade<.004)discard;

    vec3 N=normalize(vNormal);
    vec3 V=normalize(uCamPos-vWorldPos);
    float ndv=abs(dot(N,V));
    float fres=pow(1.-ndv,2.15);

    float au=abs(vUV.x);
    float v=vUV.y;
    // Razor-crisp translucent crystal petal edge & pointed tip highlight.
    float sideRim=smoothstep(.76,.99,au);
    float tipRim=smoothstep(.74,1.0,v)*smoothstep(.12,.88,au+v*.65);
    float rim=clamp(max(sideRim,tipRim*1.05),0.,1.);
    // Smooth anti-aliased crystalline fan veins & central crystal ridge (zero pixel moire).
    float veinFan=pow(.5+.5*cos((au*(5.4-2.1*v)-v*.85)*6.2831),6.5)*smoothstep(.10,.36,v)*(1.-smoothstep(.76,1.0,v));
    float centerRib=exp(-au*14.0)*smoothstep(.06,.26,v)*(1.-v*.20);
    float crystalTex=noise(vec2(au*6.,v*9.-uTime*.55+uSeed));
    float facetStep=smoothstep(.35,.72,noise(vec2(au*4.5+v*2.0,v*6.0+uSeed)));

    // Sweeping vortex light pulse gliding across spinning crystal petals.
    float sweep=pow(.5+.5*sin(vWorldPos.x*1.65-vWorldPos.y*1.25-uTime*2.35+v*3.2+uSeed),3.5);
    float baseGlow=pow(1.-v,2.35)*(1.-vTier*.34);

    // Authentic anime quartz-amethyst palette (f_00_5.05s.png): balanced translucent glass on dark so stacked petals
    // never blow out to solid white — every crystal petal rim and vein stays razor-clear right through the center!
    vec3 darkBody=mix(vec3(.24,.22,.72),vec3(.48,.38,.94),facetStep*.50+fres*.50);
    vec3 darkHeart=mix(vec3(.78,.42,.98),vec3(.96,.78,1.00),pow(1.-v,3.2));
    vec3 darkRim=mix(vec3(.76,.80,1.00),vec3(.98,.96,1.00),rim*.75+sweep*.25);
    vec3 darkCol=mix(darkBody,darkHeart,baseGlow*(.54+.16*uHero));
    darkCol=mix(darkCol,vec3(.42,.86,1.00),sweep*.24*(.4+vTier*.6));
    darkCol+=vec3(.52,.58,.96)*(veinFan*.22+centerRib*.22+fres*.24+crystalTex*.05);
    darkCol=mix(darkCol,darkRim,clamp(rim*.82+fres*.26,0.,1.));
    // Soft filmic shoulder keeps overlapping petals sculptural and prevents clipped white cores.
    darkCol=darkCol/(vec3(1.)+darkCol*.22);
    float darkA=clamp((.14+.26*fres+.58*rim+.18*baseGlow+.16*veinFan+.14*centerRib)*fade,0.,.92);
    vec3 darkPremul=darkCol*clamp(darkA*.92+rim*.20*fade,0.,.98);
    float darkOutA=clamp(darkA*.88,0.,.92);

    // Light/white backdrop tuning: rich jewel sapphire-amethyst crystal glass + orchid core + crisp violet edge bevel.
    vec3 lightBody=mix(vec3(.38,.36,.92),vec3(.24,.58,.96),facetStep*.48+vTier*.28);
    vec3 lightHeart=mix(vec3(.88,.34,.98),vec3(1.00,.72,.98),pow(1.-v,2.4));
    vec3 lightCol=mix(lightBody,lightHeart,baseGlow*.82);
    // Inner crystalline highlight right beside the darker refractive violet edge gives clear glass sculpt on #ffffff!
    float innerSpec=smoothstep(.60,.84,au)*(1.-smoothstep(.86,.98,au));
    lightCol=mix(lightCol,vec3(.86,.94,1.00),clamp(innerSpec*.56+veinFan*.44+centerRib*.54+sweep*.34,0.,.80));
    lightCol=mix(lightCol,vec3(.36,.24,.84),rim*.58);
    lightCol=mix(lightCol,vec3(.16,.76,.98),sweep*.22*fres);
    float lightA=clamp((.32+.32*fres+.56*rim+.32*baseGlow+.20*veinFan+.18*centerRib)*fade,0.,.94);
    vec3 lightPremul=lightCol*lightA;

    vec3 outRgb=mix(darkPremul,lightPremul,uLightBg);
    float outA=mix(darkOutA,lightA,uLightBg);
    gl_FragColor=vec4(outRgb,outA);
  }`;

  const coreVS = `
  attribute vec2 aQuad;
  uniform mat4 uVP;
  uniform vec3 uCenter;
  uniform vec3 uRight;
  uniform vec3 uUp;
  uniform float uSize;
  varying vec2 vQ;
  void main(){
    vQ=aQuad;
    vec3 wp=uCenter+(uRight*aQuad.x+uUp*aQuad.y)*uSize;
    gl_Position=uVP*vec4(wp,1.);
  }`;

  const coreFS = `precision highp float;
  varying vec2 vQ;
  uniform float uTime;
  uniform float uSeed;
  uniform float uFade;
  uniform float uHero;
  uniform float uLightBg;
  void main(){
    float r=length(vQ);
    if(r>1.)discard;
    float ang=atan(vQ.y,vQ.x);
    // Fine starburst crystal filaments radiating from the lotus heart (matching central lotus in anime).
    float rays1=pow(.5+.5*cos(ang*18.+uTime*.75+uSeed),6.0);
    float rays2=pow(.5+.5*cos(ang*30.-uTime*1.10-uSeed*1.3),8.0);
    float burst=(rays1*.65+rays2*.45)*exp(-r*3.1)*smoothstep(0.,.08,r);
    float heart=exp(-r*r*13.0);
    float halo=exp(-r*r*4.2)*.34;
    float pulse=.88+.12*sin(uTime*3.1+uSeed);
    float inten=(heart*(.62+.28*uHero)+burst*(.44+.48*uHero)+halo)*pulse*uFade*(1.-smoothstep(.72,1.0,r));
    vec3 darkCol=mix(vec3(.82,.40,1.00),vec3(1.00,.92,1.00),clamp(heart*1.05+burst*.60,0.,1.));
    vec3 lightCol=mix(vec3(.84,.30,.98),vec3(1.00,.82,.98),clamp(heart*.88+burst*.45,0.,1.));
    vec3 premul=mix(darkCol*clamp(inten*.82,0.,.88),lightCol*clamp(inten*.78,0.,.84),uLightBg);
    float outA=mix(clamp(inten*.42,0.,.58),clamp(inten*.76,0.,.82),uLightBg);
    gl_FragColor=vec4(premul,outA);
  }`;

  // 3D Curved Energy Ribbon & Whipping Crystal Flame Tendril Shader:
  // Evaluates a cubic Bezier 3D spline + dynamic wind-whip displacement in vertex shader!
  const streamVS = `
  attribute vec2 aUV;
  uniform mat4 uVP;
  uniform vec3 uCamPos;
  uniform vec3 uP0;
  uniform vec3 uP1;
  uniform vec3 uP2;
  uniform vec3 uP3;
  uniform float uWidth;
  uniform float uTime;
  uniform float uSeed;
  uniform float uKind; // 0 = cyan lower stream, 1 = whipping violet crystal flame tendril, 2 = pink-white main vortex ribbon
  varying vec2 vUV;
  varying vec3 vWorldPos;

  vec3 bez(float t){
    float mt=1.-t;
    return mt*mt*mt*uP0+3.*mt*mt*t*uP1+3.*mt*t*t*uP2+t*t*t*uP3;
  }
  vec3 bezTan(float t){
    float mt=1.-t;
    return normalize(3.*mt*mt*(uP1-uP0)+6.*mt*t*(uP2-uP1)+3.*t*t*(uP3-uP2)+vec3(1e-5));
  }
  void main(){
    float u=aUV.x;
    float v=aUV.y;
    vec3 center=bez(v);
    vec3 tang=bezTan(v);
    // Dynamic silk-fire whipping along the spline (strongest for flame tendrils uKind==1).
    float whipAmp=uKind>.5&&uKind<1.5 ? (.22+.32*v)*v : (.10+.12*sin(v*3.14159));
    float whipFreq=uKind>.5&&uKind<1.5 ? 5.6 : 3.2;
    float whipSpeed=uKind>.5&&uKind<1.5 ? 3.5 : 1.7;
    vec3 viewDir=normalize(uCamPos-center);
    vec3 side=normalize(cross(tang,viewDir));
    vec3 normalOut=normalize(cross(side,tang));
    center+=side*sin(v*whipFreq-uTime*whipSpeed+uSeed)*whipAmp;
    center+=normalOut*cos(v*(whipFreq*.75)-uTime*(whipSpeed*.85)+uSeed*1.7)*whipAmp*.45;

    // Taper smoothly: flame tendrils flare near base and whip to a razor tip; vortex ribbons swell through middle.
    float taper=uKind>.5&&uKind<1.5
      ? smoothstep(0.,.14,v)*pow(max(0.,1.-v),.68)*(1.+.22*sin(v*9.-uTime*4.2+uSeed))
      : sin(v*3.14159)*.78+.22;
    vec3 wp=center+side*(u*uWidth*taper);
    vUV=vec2(u,v);
    vWorldPos=wp;
    gl_Position=uVP*vec4(wp,1.);
  }`;

  const streamFS = `precision highp float;
  varying vec2 vUV;
  varying vec3 vWorldPos;
  uniform float uTime;
  uniform float uSeed;
  uniform float uKind;
  uniform float uOpacity;
  uniform float uLightBg;
  uniform float uMarginMode;
  uniform vec2 uRes;

  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
  }
  float fbm(vec2 p){
    float v=0.,a=.54;
    for(int i=0;i<3;i++){v+=a*noise(p);p=p*2.05+vec2(11.7,5.3);a*=.48;}
    return v;
  }
  float ridge(vec2 p){return 1.-abs(2.*noise(p)-1.);}

  void main(){
    vec2 sc=gl_FragCoord.xy/uRes;
    float edgeMask=uMarginMode>.5
      ? smoothstep(.01,.11,sc.x)*smoothstep(.99,.89,sc.x)*smoothstep(.01,.10,sc.y)*smoothstep(.99,.90,sc.y)
      : smoothstep(.0,.025,sc.x)*smoothstep(1.,.975,sc.x)*smoothstep(.0,.025,sc.y)*smoothstep(1.,.975,sc.y);
    float u=vUV.x, au=abs(u), v=vUV.y;
    float endFade=smoothstep(0.,.14,v)*smoothstep(1.,.74,v);
    if(endFade*edgeMask<.004)discard;

    vec3 col=vec3(0.);
    float alpha=0.;

    if(uKind<.5){
      // Kind 0: Deep ethereal glacial-cyan & blue silk energy current weaving beneath the lotus river.
      float flow=v*4.8-uTime*1.25+uSeed;
      float w=fbm(vec2(u*2.4+sin(flow)*.4,flow));
      float strands=pow(ridge(vec2(u*4.2+w*1.1,flow*1.25)),2.2);
      float env=exp(-au*au*3.8)*(.45+.85*strands)*(.55+.55*w);
      col=mix(vec3(.12,.52,.98),vec3(.18,.90,1.00),smoothstep(.25,.85,strands));
      col=mix(col,vec3(.78,.96,1.00),pow(strands,3.0)*.45);
      alpha=env*endFade*uOpacity*edgeMask;
      vec3 premul=mix(col*alpha*1.05,mix(vec3(.12,.58,.92),col,.6)*alpha*.85,uLightBg);
      gl_FragColor=vec4(premul,mix(alpha*.24,alpha*.68,uLightBg));
      return;
    }

    if(uKind<1.5){
      // Kind 1: Signature Anime Whipping Violet-Indigo Crystal Flame Tendrils (向斜上方飘曳拉丝的紫焰灵火)!
      float flow=v*3.6-uTime*2.55+uSeed*1.3;
      float warp=(fbm(vec2(u*2.1,flow*.95))-.5)*1.35;
      float tongue=ridge(vec2(u*2.5+warp,flow*1.15));
      float fineWisp=ridge(vec2(u*5.2-warp*.9,flow*2.1-uTime*.8));
      // Translucent fiery body + razor-hot crystalline inner filament + tearing tips!
      float coreShape=exp(-au*au*4.6)*(.30+1.15*pow(tongue,1.35)+.48*pow(fineWisp,1.85));
      float cutThr=mix(.24,.64,pow(v,.85));
      float mask=smoothstep(cutThr,cutThr+.24,coreShape)*smoothstep(0.,.10,v)*smoothstep(1.,.62,v);
      float hotEdge=smoothstep(cutThr+.16,cutThr+.52,coreShape)*pow(fineWisp,1.5);
      // Crystalline elongated diamond shimmer inside the whipping flame tendril.
      float facet=smoothstep(.45,.82,noise(vec2(u*7.5+warp,flow*3.4)));

      vec3 darkBase=mix(vec3(.38,.20,.96),vec3(.68,.32,1.00),facet*.65+v*.35);
      vec3 darkTip=mix(vec3(.48,.40,1.00),vec3(.24,.78,1.00),facet*.55);
      vec3 dCol=mix(darkBase,darkTip,smoothstep(.25,.92,v));
      dCol=mix(dCol,vec3(.96,.90,1.00),clamp(hotEdge*.82+exp(-au*au*14.)*(1.-v)*.45,0.,.92));

      vec3 lCol=mix(vec3(.44,.22,.92),vec3(.22,.62,.98),smoothstep(.20,.88,v+facet*.25));
      lCol=mix(lCol,vec3(.94,.88,1.00),clamp(hotEdge*.58,0.,.65));

      alpha=clamp(mask*uOpacity*edgeMask,0.,.92);
      vec3 premul=mix(dCol*alpha*.92,lCol*alpha*.90,uLightBg);
      gl_FragColor=vec4(premul,mix(alpha*.44,alpha*.76,uLightBg));
      return;
    }

    // Kind 2: Silky translucent Pink-White / Orchid Main Vortex Light Stream wrapping the grand lotus!
    float flow=v*5.6-uTime*1.85+uSeed;
    float w=(fbm(vec2(u*2.6,flow*.85))-.5)*1.05;
    float strandA=pow(ridge(vec2(u*4.8+w,flow*1.15)),2.4);
    float strandB=pow(ridge(vec2(u*9.5-w*.8,flow*1.75-uTime*.5)),3.0);
    float centerBeam=exp(-au*au*11.0);
    float wideVeil=exp(-au*au*2.5)*(.28+.72*strandA);
    float inten=(centerBeam*(.54+.36*strandA)+wideVeil*.52+strandB*.38*exp(-au*au*4.2))*endFade*uOpacity*edgeMask;

    vec3 dCol=mix(vec3(.70,.28,.98),vec3(.96,.62,.98),smoothstep(.15,.72,centerBeam+strandA*.5));
    dCol=mix(dCol,vec3(1.00,.92,1.00),clamp(centerBeam*.62+strandB*.38,0.,.85));

    vec3 lCol=mix(vec3(.68,.26,.94),vec3(.94,.46,.96),smoothstep(.15,.70,centerBeam+strandA*.45));
    lCol=mix(lCol,vec3(1.00,.86,1.00),clamp(centerBeam*.55+strandB*.30,0.,.72));

    alpha=clamp(inten,0.,.85);
    vec3 premul=mix(dCol*alpha*.74,lCol*alpha*.76,uLightBg);
    gl_FragColor=vec4(premul,mix(alpha*.40,alpha*.62,uLightBg));
  }`;

  // GPU Directional Streaming Crystal Sparks / Stardust Shader
  const sparkVS = `
  attribute vec4 aData;   // x: phase, y: speed, z: laneOffset, w: size
  attribute vec4 aExtra;  // x: heightOff, y: kind(0=river,1=tendril), z: hueMix, w: seed
  uniform mat4 uVP;
  uniform float uTime;
  uniform float uDpr;
  uniform float uSideSign;
  uniform float uIsPano;
  varying float vHue;
  varying float vAlpha;
  varying float vSeed;
  void main(){
    float ph=fract(aData.x+uTime*aData.y);
    float env=smoothstep(0.,.14,ph)*smoothstep(1.,.82,ph);
    vec3 wp;
    if(uIsPano>.5){
      if(aExtra.y<.5){
        // Diagonal galaxy-river stardust streaming upper-left -> lower-right across lotus sea.
        float s=ph*2.-1.;
        float x=s*7.8+sin(ph*6.2831+aExtra.w)*.35;
        float y=-s*2.55+aExtra.x+cos(ph*5.0+aExtra.w)*.28;
        float z=aData.z*3.6-s*1.2;
        wp=vec3(x,y,z);
      } else {
        // Crystal embers peeling off the grand lotus crown & sweeping up-right with the violet flames!
        float ang=aExtra.w*6.2831;
        float r=.85+ph*3.6;
        wp=vec3(.55+cos(ang)*.95+ph*2.45+sin(ph*7.+aExtra.w)*.32,
                .15+ph*2.75+aExtra.x*.45,
                -.25+sin(ang)*.95-ph*.65);
      }
    } else {
      // Margin spiral stardust sweeping gently upward along the left/right lotus cascade.
      float s=ph*2.-1.;
      float x=uSideSign*(-s*1.65+aData.z*1.15)+sin(ph*6.28+aExtra.w)*.22;
      float y=s*4.2+aExtra.x*.5;
      float z=aData.z*1.8;
      wp=vec3(x,y,z);
    }
    vec4 cp=uVP*vec4(wp,1.);
    gl_Position=cp;
    float twinkle=.45+.55*sin(uTime*(3.6+aExtra.w*3.4)+aExtra.w*19.0);
    gl_PointSize=clamp(aData.w*uDpr*(11.5/max(cp.w,2.2))*(.75+.35*twinkle),2.0,16.0);
    vHue=aExtra.z;
    vAlpha=env*twinkle;
    vSeed=aExtra.w;
  }`;

  const sparkFS = `precision highp float;
  varying float vHue;
  varying float vAlpha;
  varying float vSeed;
  uniform float uLightBg;
  void main(){
    vec2 d=gl_PointCoord-.5;
    // Crisp 4-point crystal diamond star glint.
    float diam=abs(d.x)*1.25+abs(d.y)*1.25;
    float crossStar=min(diam,max(abs(d.x)*.55+abs(d.y)*2.8,abs(d.y)*.55+abs(d.x)*2.8));
    float glint=1.-smoothstep(.08,.44,crossStar);
    float core=exp(-dot(d,d)*28.0);
    float m=clamp(glint*.85+core*.75,0.,1.)*vAlpha;
    if(m<.01)discard;
    vec3 cPink=vec3(.96,.48,1.00);
    vec3 cCyan=vec3(.18,.88,1.00);
    vec3 cWhite=vec3(.96,.95,1.00);
    vec3 darkCol=mix(mix(cPink,cCyan,vHue),cWhite,.48+core*.42);
    vec3 lightCol=mix(vec3(.62,.24,.94),vec3(.10,.68,.96),vHue);
    lightCol=mix(lightCol,vec3(.95,.96,1.00),core*.50);
    vec3 premul=mix(darkCol*m*1.25,lightCol*m*.88,uLightBg);
    gl_FragColor=vec4(premul,mix(m*.25,m*.82,uLightBg));
  }`;

  // -------------------- Scene Definitions --------------------
  // Panorama orbital fleet: mimics the exact anime diagonal galaxy river (105.00s -> 106.80s)
  // surrounding the majestic central crystal lotus throne!
  function buildPanoFleet() {
    const fleet = [];
    // 14 well-spaced orbiting crystal lotuses on 3 tilted 3D elliptical tracks around the central throne:
    // Foreground sweeps cleanly LEFT->RIGHT along the diagonal light river (matching anime 105.00s -> 106.80s!).
    const track0 = [0.06, 0.31, 0.56, 0.81];
    track0.forEach((ph, i) => fleet.push({
      track: 0, phase: ph, speed: 0.032, rx: 5.5, rz: 2.7, yOff: -1.12,
      scale: 0.86 + (i % 2) * 0.14, spinSpeed: (i % 2 ? 0.34 : -0.30), spin0: i * 1.4,
      bobAmp: 0.10, seed: 1.7 + i * 2.3
    }));
    // Track 1: Mid-river crystal lotuses streaming upper-left -> mid -> lower-right
    const track1 = [0.02, 0.22, 0.42, 0.62, 0.82];
    track1.forEach((ph, i) => fleet.push({
      track: 1, phase: ph, speed: 0.024, rx: 6.4, rz: 3.3, yOff: 0.16,
      scale: 0.58 + (i % 3) * 0.09, spinSpeed: (i % 2 ? -0.38 : 0.32), spin0: i * 1.9,
      bobAmp: 0.09, seed: 12.1 + i * 1.9
    }));
    // Track 2: Distant receding upper-left & far background crystal lotuses (slower parallax!)
    const track2 = [0.12, 0.32, 0.52, 0.72, 0.92];
    track2.forEach((ph, i) => fleet.push({
      track: 2, phase: ph, speed: 0.017, rx: 7.1, rz: 4.0, yOff: 1.15,
      scale: 0.42 + (i % 2) * 0.08, spinSpeed: (i % 2 ? 0.42 : -0.36), spin0: i * 2.2,
      bobAmp: 0.07, seed: 25.4 + i * 2.7
    }));
    return fleet;
  }

  // Homepage vertical margin cascade (3:4): 1 grand hero foreground lotus + 7 ascending orbiting lotuses
  function buildMarginFleet() {
    return [
      // Hero lower-foreground lotus (stately 3D spin & gentle float)
      { hero: true, x: -0.18, y: -1.68, z: 0.95, scale: 1.48, spinSpeed: 0.24, spin0: 0.4, tiltX: 0.36, tiltZ: -0.14, seed: 0.7 },
      // 7 orbital ascending cascade lotuses gliding smoothly upward along a curved 3D spiral!
      { phase: 0.05, speed: 0.026, scale: 0.92, spinSpeed: -0.34, spin0: 1.2, radX: 0.95, radZ: 0.85, seed: 3.1 },
      { phase: 0.19, speed: 0.026, scale: 0.78, spinSpeed:  0.38, spin0: 2.6, radX: 1.05, radZ: 0.90, seed: 6.4 },
      { phase: 0.34, speed: 0.026, scale: 0.68, spinSpeed: -0.40, spin0: 0.9, radX: 0.98, radZ: 0.82, seed: 9.2 },
      { phase: 0.49, speed: 0.026, scale: 0.58, spinSpeed:  0.42, spin0: 3.7, radX: 0.90, radZ: 0.78, seed: 12.8 },
      { phase: 0.64, speed: 0.026, scale: 0.50, spinSpeed: -0.44, spin0: 2.1, radX: 0.82, radZ: 0.74, seed: 16.5 },
      { phase: 0.79, speed: 0.026, scale: 0.42, spinSpeed:  0.46, spin0: 4.5, radX: 0.74, radZ: 0.70, seed: 20.1 },
      { phase: 0.92, speed: 0.026, scale: 0.36, spinSpeed: -0.48, spin0: 5.2, radX: 0.66, radZ: 0.64, seed: 24.3 }
    ];
  }

  function buildSparkData(count) {
    const data = new Float32Array(count * 4);
    const extra = new Float32Array(count * 4);
    let s = 1337;
    const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    for (let i = 0; i < count; i++) {
      const isTendril = i >= Math.floor(count * 0.66) ? 1 : 0;
      data[i * 4] = rnd();                                   // phase
      data[i * 4 + 1] = isTendril ? 0.14 + rnd() * 0.16 : 0.06 + rnd() * 0.09; // speed
      data[i * 4 + 2] = (rnd() - 0.5) * 2.0;                 // laneOffset
      data[i * 4 + 3] = 2.8 + Math.pow(rnd(), 2.0) * 6.5;    // size
      extra[i * 4] = (rnd() - 0.5) * 2.6;                    // heightOff
      extra[i * 4 + 1] = isTendril;                          // kind
      extra[i * 4 + 2] = rnd();                              // hueMix
      extra[i * 4 + 3] = rnd();                              // seed
    }
    return { data, extra, count };
  }

  // -------------------- WebGL Context & Program Setup --------------------
  function makeProgram(gl, vsSrc, fsSrc) {
    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
      return sh;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
    return prog;
  }

  function prepare(e) {
    if (e.failed) return false;
    if (e.gl) return true;
    try {
      const gl = e.canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, preserveDrawingBuffer: true });
      if (!gl) throw Error('WebGL unavailable');

      const petalProg = makeProgram(gl, petalVS, petalFS);
      const coreProg = makeProgram(gl, coreVS, coreFS);
      const streamProg = makeProgram(gl, streamVS, streamFS);
      const sparkProg = makeProgram(gl, sparkVS, sparkFS);

      const lotusGeo = buildLotusGeometry();
      const lotusVBO = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, lotusVBO);
      gl.bufferData(gl.ARRAY_BUFFER, lotusGeo.vertices, gl.STATIC_DRAW);

      const lotusIBO = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, lotusIBO);
      const sortedIdx = new Uint16Array(lotusGeo.maxIndices);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, sortedIdx, gl.DYNAMIC_DRAW);

      const coreVBO = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, coreVBO);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1]), gl.STATIC_DRAW);

      const ribGeo = buildRibbonMesh(10, 28);
      const ribVBO = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, ribVBO);
      gl.bufferData(gl.ARRAY_BUFFER, ribGeo.vertices, gl.STATIC_DRAW);
      const ribIBO = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ribIBO);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ribGeo.indices, gl.STATIC_DRAW);

      const spData = buildSparkData(e.key === 'panorama' ? 240 : 140);
      const sparkVBO1 = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, sparkVBO1);
      gl.bufferData(gl.ARRAY_BUFFER, spData.data, gl.STATIC_DRAW);
      const sparkVBO2 = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, sparkVBO2);
      gl.bufferData(gl.ARRAY_BUFFER, spData.extra, gl.STATIC_DRAW);

      const loc = (p, names) => Object.fromEntries(names.map(n => [n, gl.getUniformLocation(p, n)]));
      const attr = (p, names) => Object.fromEntries(names.map(n => [n, gl.getAttribLocation(p, n)]));

      e.gl = gl;
      e.res = {
        lotusGeo, lotusVBO, lotusIBO, sortedIdx,
        coreVBO, ribGeo, ribVBO, ribIBO,
        sparkVBO1, sparkVBO2, sparkCount: spData.count,
        fleet: e.key === 'panorama' ? buildPanoFleet() : buildMarginFleet(),
        petalProg,
        petalU: loc(petalProg, ['uVP','uModel','uTime','uSeed','uCamPos','uFade','uHero','uLightBg','uMarginMode','uRes']),
        petalA: attr(petalProg, ['aPos','aNorm','aUV','aMeta']),
        coreProg,
        coreU: loc(coreProg, ['uVP','uCenter','uRight','uUp','uSize','uTime','uSeed','uFade','uHero','uLightBg']),
        coreA: attr(coreProg, ['aQuad']),
        streamProg,
        streamU: loc(streamProg, ['uVP','uCamPos','uP0','uP1','uP2','uP3','uWidth','uTime','uSeed','uKind','uOpacity','uLightBg','uMarginMode','uRes']),
        streamA: attr(streamProg, ['aUV']),
        sparkProg,
        sparkU: loc(sparkProg, ['uVP','uTime','uDpr','uSideSign','uIsPano','uLightBg']),
        sparkA: attr(sparkProg, ['aData','aExtra'])
      };
      return true;
    } catch (err) {
      e.failed = String(err);
      return false;
    }
  }

  // -------------------- Frame Renderer --------------------
  function drawStream(gl, R, vp, cam, p0, p1, p2, p3, width, t, seed, kind, opacity, lightBg, marginMode, w, h) {
    gl.useProgram(R.streamProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, R.ribVBO);
    gl.enableVertexAttribArray(R.streamA.aUV);
    gl.vertexAttribPointer(R.streamA.aUV, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, R.ribIBO);
    const u = R.streamU;
    gl.uniformMatrix4fv(u.uVP, false, vp);
    gl.uniform3fv(u.uCamPos, cam);
    gl.uniform3fv(u.uP0, p0);
    gl.uniform3fv(u.uP1, p1);
    gl.uniform3fv(u.uP2, p2);
    gl.uniform3fv(u.uP3, p3);
    gl.uniform1f(u.uWidth, width);
    gl.uniform1f(u.uTime, t);
    gl.uniform1f(u.uSeed, seed);
    gl.uniform1f(u.uKind, kind);
    gl.uniform1f(u.uOpacity, opacity);
    gl.uniform1f(u.uLightBg, lightBg);
    gl.uniform1f(u.uMarginMode, marginMode);
    gl.uniform2f(u.uRes, w, h);
    gl.drawElements(gl.TRIANGLES, R.ribGeo.indices.length, gl.UNSIGNED_SHORT, 0);
  }

  function drawCore(gl, R, vp, right, up, center, size, t, seed, fade, hero, lightBg) {
    gl.useProgram(R.coreProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, R.coreVBO);
    gl.enableVertexAttribArray(R.coreA.aQuad);
    gl.vertexAttribPointer(R.coreA.aQuad, 2, gl.FLOAT, false, 0, 0);
    const u = R.coreU;
    gl.uniformMatrix4fv(u.uVP, false, vp);
    gl.uniform3fv(u.uCenter, center);
    gl.uniform3fv(u.uRight, right);
    gl.uniform3fv(u.uUp, up);
    gl.uniform1f(u.uSize, size);
    gl.uniform1f(u.uTime, t);
    gl.uniform1f(u.uSeed, seed);
    gl.uniform1f(u.uFade, fade);
    gl.uniform1f(u.uHero, hero);
    gl.uniform1f(u.uLightBg, lightBg);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  // Draws ONE complete 3D translucent crystal lotus with exact per-petal back-to-front sorting
  // and its glowing starburst heart sandwiched cleanly between back petals and front petals!
  function drawCrystalLotus(gl, R, vp, cam, camFwd, camRight, camUp, inst, t, lightBg, marginMode, w, h) {
    const M = modelMatrix(inst.x, inst.y, inst.z, inst.scale, inst.spin, inst.tiltX, inst.tiltZ);
    // Compute exact view-space depth for each of the 38 petals to guarantee zero sorting artifacts!
    const petals = R.lotusGeo.petals;
    const centerDepth = (inst.x - cam[0]) * camFwd[0] + (inst.y - cam[1]) * camFwd[1] + (inst.z - cam[2]) * camFwd[2];
    const order = petals.map((p, idx) => {
      const wx = M[0] * p.cx + M[4] * p.cy + M[8] * p.cz + M[12];
      const wy = M[1] * p.cx + M[5] * p.cy + M[9] * p.cz + M[13];
      const wz = M[2] * p.cx + M[6] * p.cy + M[10] * p.cz + M[14];
      const d = (wx - cam[0]) * camFwd[0] + (wy - cam[1]) * camFwd[1] + (wz - cam[2]) * camFwd[2];
      return { idx, d };
    });
    // Farthest from camera (largest forward depth) drawn first!
    order.sort((a, b) => b.d - a.d);

    let split = 0;
    while (split < order.length && order[split].d >= centerDepth - 0.04 * inst.scale) split++;

    const bindPetalState = () => {
      gl.useProgram(R.petalProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, R.lotusVBO);
      const stride = 10 * 4;
      const a = R.petalA;
      gl.enableVertexAttribArray(a.aPos);  gl.vertexAttribPointer(a.aPos,  3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(a.aNorm); gl.vertexAttribPointer(a.aNorm, 3, gl.FLOAT, false, stride, 12);
      gl.enableVertexAttribArray(a.aUV);   gl.vertexAttribPointer(a.aUV,   2, gl.FLOAT, false, stride, 24);
      gl.enableVertexAttribArray(a.aMeta); gl.vertexAttribPointer(a.aMeta, 2, gl.FLOAT, false, stride, 32);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, R.lotusIBO);
      const u = R.petalU;
      gl.uniformMatrix4fv(u.uVP, false, vp);
      gl.uniformMatrix4fv(u.uModel, false, M);
      gl.uniform3fv(u.uCamPos, cam);
      gl.uniform1f(u.uTime, t);
      gl.uniform1f(u.uSeed, inst.seed);
      gl.uniform1f(u.uFade, inst.fade);
      gl.uniform1f(u.uHero, inst.hero ? 1.0 : 0.0);
      gl.uniform1f(u.uLightBg, lightBg);
      gl.uniform1f(u.uMarginMode, marginMode);
      gl.uniform2f(u.uRes, w, h);
    };

    const drawSlice = (from, to) => {
      if (to <= from) return;
      let off = 0;
      for (let i = from; i < to; i++) {
        const arr = petals[order[i].idx].indices;
        R.sortedIdx.set(arr, off);
        off += arr.length;
      }
      gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, R.sortedIdx.subarray(0, off));
      gl.drawElements(gl.TRIANGLES, off, gl.UNSIGNED_SHORT, 0);
    };

    // 1. Back half of curved crystal petals
    bindPetalState();
    drawSlice(0, split);

    // 2. Radiant starburst crystal heart glowing from inside the lotus bowl!
    const corePos = [
      M[4] * 0.24 + M[12],
      M[5] * 0.24 + M[13],
      M[6] * 0.24 + M[14]
    ];
    drawCore(gl, R, vp, camRight, camUp, corePos, inst.scale * (inst.hero ? 1.18 : 0.86), t, inst.seed, inst.fade, inst.hero ? 1.0 : 0.0, lightBg);

    // 3. Front half of curved crystal petals refracting the inner glow
    bindPetalState();
    drawSlice(split, order.length);
  }

  function paint(e, t) {
    if (!prepare(e)) return;
    const box = e.host.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const isPano = e.key === 'panorama';
    const ratio = isPano ? 16 / 9 : 3 / 4;
    const width = Math.min(box.width, box.height * ratio);
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.min(isPano ? 1920 : 1200, Math.ceil(width * dpr)));
    const h = Math.max(1, Math.ceil(w / ratio));
    if (e.canvas.width !== w || e.canvas.height !== h) { e.canvas.width = w; e.canvas.height = h; }

    const gl = e.gl;
    const R = e.res;
    const lightBg = (!gallery || document.body.classList.contains('light')) ? 1.0 : 0.0;
    const sideSign = e.key === 'right' ? -1.0 : 1.0;
    const marginMode = isPano ? 0.0 : 1.0;

    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const cam = isPano ? [0.0, 3.10, 11.4] : [0.0, 1.85, 9.6];
    const target = isPano ? [0.0, -0.05, 0.0] : [0.0, 0.25, 0.0];
    const proj = perspective((isPano ? 35 : 42) * Math.PI / 180, w / h, 0.5, 50.0);
    const view = lookAt(cam, target, [0, 1, 0]);
    const vp = mulMat4(proj, view);
    // Extract camera basis vectors directly from lookAt matrix (column-major rows 0,1,2)
    const camRight = [view[0], view[4], view[8]];
    const camUp = [view[1], view[5], view[9]];
    const camFwd = [-view[2], -view[6], -view[10]];

    if (isPano) {
      // ================== PANORAMA SCENE (16:9 — Exact Anime Layout & Kinematics) ==================
      const central = {
        hero: true,
        x: 0.55,
        y: -0.02 + Math.sin(t * 0.95) * 0.07,
        z: 0.10,
        scale: 1.88,
        spin: t * 0.14 + 0.3,
        tiltX: 0.34,
        tiltZ: -0.14,
        fade: 1.0,
        seed: 0.4
      };

      // 1. Deep ethereal cyan-blue lower energy streams weaving beneath the crystal lotus river.
      drawStream(gl, R, vp, cam, [-7.2, 1.5, -2.8], [-2.2, 0.3, -1.5], [1.8, -1.2, -0.6], [6.8, -2.5, -0.2], 0.82, t, 1.1, 0.0, 0.62, lightBg, 0.0, w, h);
      drawStream(gl, R, vp, cam, [-6.8, 0.2, -2.0], [-1.8, -1.1, -0.8], [2.4, -1.8, 0.5], [7.2, -2.8, 0.8], 0.74, t, 4.3, 0.0, 0.56, lightBg, 0.0, w, h);
      drawStream(gl, R, vp, cam, [-5.5, 2.4, -3.5], [-0.5, 1.2, -2.2], [3.6, 0.1, -1.4], [7.4, -1.0, -0.8], 0.62, t, 7.9, 0.0, 0.46, lightBg, 0.0, w, h);

      // 2. Back half of blazing pink-white vortex belt sweeping behind the central lotus throne.
      drawStream(gl, R, vp, cam, [-7.4, 2.35, -3.2], [-2.6, 1.35, -1.8], [0.2, 0.55, -0.9], [2.4, 0.15, -1.1], 0.66, t, 2.2, 2.0, 0.52, lightBg, 0.0, w, h);

      // 3. Build all orbiting lotuses along the tilted 3D galaxy-river orbital plane & sort back-to-front!
      const instances = [];
      for (const f of R.fleet) {
        // Negative theta progression makes the front arc (z > 0) sweep LEFT -> RIGHT along the diagonal light stream!
        const theta = (f.phase - t * f.speed) * Math.PI * 2;
        const ox = Math.cos(theta) * f.rx - 0.55;
        const oz = Math.sin(theta) * f.rz;
        // Tilt the orbital plane diagonally (upper-left high, lower-right low) just like the anime shot!
        const oy = f.yOff - ox * 0.24 - oz * 0.16 + Math.sin(t * 1.15 + f.seed) * f.bobAmp;
        // Smooth portal fade at outer edges so lotuses enter and exit gracefully with zero abrupt clipping.
        const distFade = smoothstep(7.2, 5.2, Math.abs(ox)) * smoothstep(-4.6, -2.4, oz);
        const depth = (ox - cam[0]) * camFwd[0] + (oy - cam[1]) * camFwd[1] + (oz - cam[2]) * camFwd[2];
        instances.push({
          hero: false,
          x: ox, y: oy, z: oz,
          scale: f.scale,
          spin: f.spin0 + t * f.spinSpeed,
          tiltX: 0.30 + Math.sin(t * 0.8 + f.seed) * 0.06,
          tiltZ: -0.18 + Math.cos(t * 0.7 + f.seed) * 0.05,
          fade: Math.max(0, Math.min(1, distFade)),
          seed: f.seed,
          depth
        });
      }
      const cDepth = (central.x - cam[0]) * camFwd[0] + (central.y - cam[1]) * camFwd[1] + (central.z - cam[2]) * camFwd[2];
      central.depth = cDepth;
      instances.push(central);
      instances.sort((a, b) => b.depth - a.depth);

      // Draw back lotuses (behind central throne)
      let i = 0;
      while (i < instances.length && instances[i] !== central) {
        if (instances[i].fade > 0.02) drawCrystalLotus(gl, R, vp, cam, camFwd, camRight, camUp, instances[i], t, lightBg, 0.0, w, h);
        i++;
      }

      // 4. Signature Anime Swept Violet-Indigo Crystal Flame Tendrils erupting behind & whipping up-right from the central crown!
      const cx = central.x, cy = central.y, cz = central.z;
      const tendrils = [
        { p0:[cx-1.0, cy+0.35, cz-0.6], p1:[cx-0.4, cy+1.55, cz-0.9], p2:[cx+0.6, cy+2.55, cz-1.1], p3:[cx+1.6, cy+3.35, cz-1.3], w:0.54, sd:1.2, op:0.86 },
        { p0:[cx-0.2, cy+0.45, cz-0.5], p1:[cx+0.7, cy+1.65, cz-0.8], p2:[cx+1.9, cy+2.50, cz-1.0], p3:[cx+3.2, cy+3.10, cz-1.2], w:0.60, sd:2.7, op:0.90 },
        { p0:[cx+0.5, cy+0.35, cz-0.4], p1:[cx+1.6, cy+1.25, cz-0.6], p2:[cx+3.0, cy+1.95, cz-0.8], p3:[cx+4.5, cy+2.45, cz-0.9], w:0.64, sd:4.1, op:0.88 },
        { p0:[cx+1.1, cy+0.05, cz-0.2], p1:[cx+2.4, cy+0.65, cz-0.4], p2:[cx+3.8, cy+1.15, cz-0.5], p3:[cx+5.2, cy+1.45, cz-0.6], w:0.58, sd:5.8, op:0.82 },
        { p0:[cx+0.9, cy-0.25, cz-0.1], p1:[cx+2.3, cy+0.15, cz-0.2], p2:[cx+3.9, cy+0.45, cz-0.3], p3:[cx+5.5, cy+0.65, cz-0.4], w:0.52, sd:7.4, op:0.76 },
        { p0:[cx-1.3, cy+0.15, cz-0.4], p1:[cx-1.7, cy+1.15, cz-0.7], p2:[cx-1.2, cy+2.15, cz-0.9], p3:[cx-0.3, cy+2.95, cz-1.1], w:0.46, sd:9.1, op:0.74 },
        { p0:[cx+0.1, cy+0.50, cz-0.7], p1:[cx+0.9, cy+1.85, cz-1.0], p2:[cx+2.1, cy+2.85, cz-1.2], p3:[cx+3.4, cy+3.55, cz-1.4], w:0.48, sd:11.3, op:0.72 }
      ];
      for (const tr of tendrils) {
        drawStream(gl, R, vp, cam, tr.p0, tr.p1, tr.p2, tr.p3, tr.w, t, tr.sd, 1.0, tr.op, lightBg, 0.0, w, h);
      }

      // 5. Draw the Grand Central Crystal Lotus Throne!
      drawCrystalLotus(gl, R, vp, cam, camFwd, camRight, camUp, central, t, lightBg, 0.0, w, h);
      i++;

      // 6. Front-wrapping silky Pink-White / Orchid Main Vortex Light Belt sweeping right across the central lotus heart!
      drawStream(gl, R, vp, cam, [-7.2, 1.95, -1.6], [-2.1, 0.55, 0.75], [1.4, -0.45, 1.45], [7.2, -2.05, 0.35], 0.84, t, 0.6, 2.0, 0.68, lightBg, 0.0, w, h);
      drawStream(gl, R, vp, cam, [-6.6, 1.55, -1.1], [-1.6, 0.15, 1.05], [1.7, -0.70, 1.65], [6.9, -2.35, 0.55], 0.48, t, 3.8, 2.0, 0.54, lightBg, 0.0, w, h);

      // 7. Draw foreground orbiting crystal lotuses (in front of the central throne) + feathered flame crown wisps!
      for (; i < instances.length; i++) {
        const inst = instances[i];
        if (inst.fade <= 0.02) continue;
        // Twin short feathered violet-cyan crystal flame tongues licking up-right from larger foreground lotus crowns.
        if (inst.scale > 0.78) {
          drawStream(gl, R, vp, cam,
            [inst.x - 0.18 * inst.scale, inst.y + 0.30 * inst.scale, inst.z - 0.18],
            [inst.x + 0.18 * inst.scale, inst.y + 0.85 * inst.scale, inst.z - 0.28],
            [inst.x + 0.62 * inst.scale, inst.y + 1.25 * inst.scale, inst.z - 0.36],
            [inst.x + 1.05 * inst.scale, inst.y + 1.55 * inst.scale, inst.z - 0.44],
            0.36 * inst.scale, t, inst.seed + 5.0, 1.0, 0.54 * inst.fade, lightBg, 0.0, w, h
          );
          drawStream(gl, R, vp, cam,
            [inst.x + 0.24 * inst.scale, inst.y + 0.26 * inst.scale, inst.z - 0.14],
            [inst.x + 0.62 * inst.scale, inst.y + 0.72 * inst.scale, inst.z - 0.24],
            [inst.x + 1.05 * inst.scale, inst.y + 1.05 * inst.scale, inst.z - 0.32],
            [inst.x + 1.42 * inst.scale, inst.y + 1.28 * inst.scale, inst.z - 0.38],
            0.30 * inst.scale, t, inst.seed + 9.4, 1.0, 0.46 * inst.fade, lightBg, 0.0, w, h
          );
        }
        drawCrystalLotus(gl, R, vp, cam, camFwd, camRight, camUp, inst, t, lightBg, 0.0, w, h);
      }
    } else {
      // ================== HOMEPAGE LEFT / RIGHT MARGIN CASCADE (3:4) ==================
      // Ascending curved 3D spiral of spinning crystal lotuses + sweeping silk ribbons + wispy crystal flames!
      const s = sideSign;
      // 1. Sweeping cyan & orchid-violet spiral streams climbing along the margin cascade.
      drawStream(gl, R, vp, cam, [-1.5 * s, -2.7, -0.8], [-0.4 * s, -0.8, -0.3], [0.7 * s, 1.0, -0.6], [-0.3 * s, 2.9, -1.2], 0.58, t, 1.5, 0.0, 0.66, lightBg, 1.0, w, h);
      drawStream(gl, R, vp, cam, [-1.3 * s, -2.4, -0.2], [0.4 * s, -0.5, 0.5], [-0.5 * s, 1.2, 0.1], [0.5 * s, 3.0, -0.8], 0.62, t, 3.1, 2.0, 0.78, lightBg, 1.0, w, h);

      // 2. Build ascending spiral crystal lotuses (hero foreground + 7 smoothly orbiting/ascending crystal lotuses)
      const instances = [];
      for (const f of R.fleet) {
        if (f.hero) {
          const x = f.x * s;
          const y = f.y + Math.sin(t * 1.05 + f.seed) * 0.09;
          const z = f.z;
          const depth = (x - cam[0]) * camFwd[0] + (y - cam[1]) * camFwd[1] + (z - cam[2]) * camFwd[2];
          instances.push({
            hero: true, x, y, z, scale: f.scale,
            spin: f.spin0 + t * f.spinSpeed * s,
            tiltX: f.tiltX, tiltZ: f.tiltZ * s,
            fade: 1.0, seed: f.seed, depth
          });
        } else {
          // Smooth cyclic helical climb along the 3:4 margin cascade with soft fade at top/bottom portals!
          const u = (f.phase + t * f.speed) % 1.0;
          const ang = u * Math.PI * 2.25 + f.seed * 0.35;
          const y = -1.45 + u * 4.55;
          const taper = 1.0 - u * 0.42;
          const x = s * (Math.sin(ang) * f.radX * taper + (u - 0.35) * 0.35);
          const z = Math.cos(ang) * f.radZ * taper - u * 1.35;
          const sc = (0.98 - u * 0.54) * (0.85 + 0.15 * Math.cos(ang));
          const fade = smoothstep(0.0, 0.14, u) * smoothstep(1.0, 0.84, u);
          const depth = (x - cam[0]) * camFwd[0] + (y - cam[1]) * camFwd[1] + (z - cam[2]) * camFwd[2];
          instances.push({
            hero: false, x, y, z, scale: sc,
            spin: f.spin0 + t * f.spinSpeed,
            tiltX: 0.34 + Math.sin(t * 0.9 + f.seed) * 0.06,
            tiltZ: -0.14 * s + Math.cos(t * 0.8 + f.seed) * 0.05,
            fade, seed: f.seed, depth
          });
        }
      }
      instances.sort((a, b) => b.depth - a.depth);

      for (const inst of instances) {
        if (inst.fade <= 0.02) continue;
        // Sweeping violet-indigo crystal flame tendrils rising diagonally from hero & mid lotuses!
        if (inst.hero) {
          const hx = inst.x, hy = inst.y, hz = inst.z;
          const mTendrils = [
            { p0:[hx-0.6*s, hy+0.35, hz-0.35], p1:[hx-0.2*s, hy+1.35, hz-0.5], p2:[hx+0.4*s, hy+2.25, hz-0.6], p3:[hx+0.9*s, hy+2.95, hz-0.7], w:0.46, sd:1.4, op:0.84 },
            { p0:[hx+0.1*s, hy+0.45, hz-0.30], p1:[hx+0.7*s, hy+1.45, hz-0.4], p2:[hx+1.1*s, hy+2.35, hz-0.5], p3:[hx+1.4*s, hy+3.05, hz-0.6], w:0.50, sd:3.6, op:0.86 },
            { p0:[hx+0.5*s, hy+0.20, hz-0.25], p1:[hx+1.1*s, hy+0.95, hz-0.3], p2:[hx+1.5*s, hy+1.65, hz-0.4], p3:[hx+1.7*s, hy+2.25, hz-0.5], w:0.42, sd:6.2, op:0.78 }
          ];
          for (const tr of mTendrils) {
            drawStream(gl, R, vp, cam, tr.p0, tr.p1, tr.p2, tr.p3, tr.w, t, tr.sd, 1.0, tr.op, lightBg, 1.0, w, h);
          }
        } else if (inst.scale > 0.56) {
          drawStream(gl, R, vp, cam,
            [inst.x, inst.y + 0.22 * inst.scale, inst.z - 0.18],
            [inst.x + 0.35 * s * inst.scale, inst.y + 0.95 * inst.scale, inst.z - 0.28],
            [inst.x + 0.72 * s * inst.scale, inst.y + 1.55 * inst.scale, inst.z - 0.38],
            [inst.x + 1.05 * s * inst.scale, inst.y + 2.05 * inst.scale, inst.z - 0.46],
            0.34 * inst.scale, t, inst.seed + 2.1, 1.0, 0.68 * inst.fade, lightBg, 1.0, w, h
          );
        }
        drawCrystalLotus(gl, R, vp, cam, camFwd, camRight, camUp, inst, t, lightBg, 1.0, w, h);
      }

      // Front delicate silk pink-white ribbon weaving gently across the hero lotus heart
      drawStream(gl, R, vp, cam, [-1.5 * s, -2.05, 0.6], [-0.25 * s, -1.42, 1.55], [0.85 * s, -0.75, 1.15], [1.25 * s, 0.45, 0.2], 0.48, t, 5.2, 2.0, 0.52, lightBg, 1.0, w, h);
    }

    // 8. Directional Streaming Crystal Stardust & Flame Sparks!
    gl.useProgram(R.sparkProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, R.sparkVBO1);
    gl.enableVertexAttribArray(R.sparkA.aData);
    gl.vertexAttribPointer(R.sparkA.aData, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, R.sparkVBO2);
    gl.enableVertexAttribArray(R.sparkA.aExtra);
    gl.vertexAttribPointer(R.sparkA.aExtra, 4, gl.FLOAT, false, 0, 0);
    const su = R.sparkU;
    gl.uniformMatrix4fv(su.uVP, false, vp);
    gl.uniform1f(su.uTime, t);
    gl.uniform1f(su.uDpr, dpr);
    gl.uniform1f(su.uSideSign, sideSign);
    gl.uniform1f(su.uIsPano, isPano ? 1.0 : 0.0);
    gl.uniform1f(su.uLightBg, lightBg);
    gl.drawArrays(gl.POINTS, 0, R.sparkCount);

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
    else if (root.dataset.artMotion === 'still' && selected() && !reduce.matches && entries.some(visible)) {
      entries.filter(visible).forEach(e => paint(e, clock));
    } else entries.forEach(e => e.host.removeAttribute('data-flow-active'));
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
    e.canvas.addEventListener('webglcontextrestored', () => { e.gl = null; e.res = null; e.failed = false; wake(); });
  });

  new MutationObserver(wake).observe(root, { attributes: true, attributeFilter: ['data-background-current', 'data-art-motion'] });
  if (document.body) new MutationObserver(() => {
    if (selected() && !reduce.matches && entries.some(visible)) entries.filter(visible).forEach(e => paint(e, clock));
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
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
      clock = t;
      entries.filter(visible).forEach(e => paint(e, t));
    }
  };
  wake();
})();
