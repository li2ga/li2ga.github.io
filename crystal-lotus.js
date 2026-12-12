"use strict";
// Prismatic shimmer and subtle ribbon current for the independent Crystal Lotus Sea scene.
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
  uniform float time;
  uniform float sideSign;

  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
  }
  vec4 sampleArt(vec2 p){
    if(min(p.x,p.y)<0.||max(p.x,p.y)>1.)return vec4(0.);
    return texture2D(picture,p);
  }

  void main(){
    vec4 base = sampleArt(uv);
    if(base.a < 0.002){gl_FragColor = vec4(0.);return;}

    // Gentle ethereal silk-current sway on outer translucent ribbons, keeping dense crystal petals crisp
    float sheer = smoothstep(0.74, 0.22, base.a);
    vec2 flowDir = normalize(vec2(sideSign * 0.45, 0.89));
    float n1 = noise(uv * 11.0 - flowDir * time * 0.72);
    float n2 = noise(uv * 19.0 + vec2(time * 0.31, -time * 0.58));
    vec2 sway = vec2(n1 - 0.5, n2 - 0.5) * (0.0042 + 0.0095 * sheer);
    vec2 driftUv = uv + sway * sin(time * 0.85 + uv.y * 5.0);
    vec4 drifted = sampleArt(driftUv);

    // Subtle traveling energy stream along ribbons
    float phase = fract(time * 0.28);
    float other = fract(phase + 0.5);
    float blend = abs(phase - 0.5) * 2.0;
    vec4 streamA = sampleArt(uv - flowDir * phase * 0.018 * sheer);
    vec4 streamB = sampleArt(uv - flowDir * other * 0.018 * sheer);
    vec4 streamed = mix(streamA, streamB, blend);

    vec4 res = mix(base, mix(drifted, streamed, 0.45), 0.28 + 0.58 * sheer);
    float alpha = mix(max(res.a, base.a * 0.96), res.a, sheer);
    vec3 straight = res.a > 0.002 ? (res.rgb / res.a) : (base.rgb / max(base.a, 0.002));

    // Prismatic crystalline sheen sweeping diagonally across luminous crystal edges
    float lum = dot(straight, vec3(0.299, 0.587, 0.114));
    float ridge = smoothstep(0.56, 0.92, lum);
    float wave = 0.5 + 0.5 * sin((uv.x * 6.5 * sideSign - uv.y * 5.2) + time * 1.45);
    float sheen = pow(wave, 5.0) * ridge;

    // Gentle starlight glint twinkle on bright diamond sparks
    float glintNoise = noise(uv * 32.0 + vec2(time * 0.6, -time * 0.9));
    float sparkle = smoothstep(0.76, 0.98, lum) * smoothstep(0.62, 0.95, glintNoise) * (0.5 + 0.5 * sin(time * 3.2 + uv.x * 18.0 + uv.y * 14.0));

    // Iridescent cyan-lavender refraction highlight (never washes out on white)
    vec3 prismTint = mix(vec3(0.66, 0.58, 1.00), vec3(0.45, 0.88, 1.00), 0.5 + 0.5 * sin(time * 0.9 + uv.y * 4.5));
    straight = mix(straight, min(vec3(1.0), straight + prismTint * 0.26), sheen * 0.52);
    straight = min(vec3(1.0), straight + vec3(0.20, 0.18, 0.26) * sparkle);

    gl_FragColor = vec4(straight, clamp(alpha, 0.0, 1.0));
  }`;

  function upload(e) {
    const gl = e.gl;
    gl.useProgram(e.program);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, e.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, e.img);
    gl.uniform1f(gl.getUniformLocation(e.program, 'sideSign'), e.key === 'right' ? -1.0 : 1.0);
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
      const texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.uniform1i(gl.getUniformLocation(program, 'picture'), 0);
      Object.assign(e, { gl, program, texture, time: gl.getUniformLocation(program, 'time') });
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
    if (selected()) entries.forEach(e => { if (e.inside && !e.host.hasAttribute('data-error')) ensureEntry(e); });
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
    })
  };
  wake();
})();
