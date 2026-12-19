"use strict";
// Crystal lotus sea. Coordinates and radii are expressed in units of the host's width.
(() => {
  const root = document.querySelector('.page-atmosphere');
  const config = document.querySelector('#crystal-lotus-sources');
  if (!root || !config) return;
  const sources = JSON.parse(config.textContent);
  const gallery = root.dataset.artScope === 'gallery';
  const reduce = matchMedia('(prefers-reduced-motion:reduce)');
  const wide = matchMedia('(min-width:1041px)');
  const selected = () => root.dataset.backgroundCurrent === 'crystal-lotus' && (gallery || wide.matches);
  const running = () => selected() && !document.hidden && !reduce.matches && root.dataset.artMotion !== 'still';
  const height = gallery ? 9/16 : 4/3;
  const tau = Math.PI * 2;
  const { sin, cos, min, max } = Math;
  const unit = v => v - Math.floor(v);
  const smooth = x => { x = min(1, max(0, x)); return x*x*(3-2*x); };

  // One cutout atlas. Each petal is draped across a cupped radial surface;
  // inclination, a rotating azimuth and real depth determine its silhouette.
  const vertex = `#version 300 es
  precision highp float;
  layout(location=0) in vec2 grid;
  layout(location=1) in vec4 box;
  layout(location=2) in vec4 style;
  layout(location=3) in vec4 extra;
  uniform float height, time;
  out vec2 uv;
  out vec3 light;
  flat out vec4 ink;
  flat out float kind;
  vec2 roll(vec2 p, float a) {
    return mat2(cos(a),sin(a),-sin(a),cos(a))*p;
  }
  void main(){
    kind = style.w;
    float a = style.x, s = style.z;
    float u = grid.x, v = grid.y;
    vec2 p = 2.*grid-1.;
    vec2 local = p*box.zw;
    float depth = 0.;
    uv = grid;
    ink = vec4(extra.xyz,style.y);
    light = vec3(0.);
    if(kind==0.) {
      // The long axis runs from the foot to the tip in the source cell.
      uv = vec2(124.+554.*u,712.-710.*v);
      // Compress the wispy extension of the painted tip; keep the glass belly full.
      v += .73*pow(v,2.8)*(1.-v);
      float arc = sin(3.141593*v);
      float breadth = p.x + .022 - .155*pow(grid.y,19.);
      float bulge = arc*(.87-breadth*breadth);
      float radius = extra.x*(v+.084*arc)+.025*bulge+.008;
      float rise = extra.y*v-(.026+.062*extra.x)*arc-.052*bulge;
      float wing = breadth*extra.z+.018*arc*sin(s*41.);
      vec2 around = roll(vec2(radius,wing),a);
      float tilt = extra.w;
      vec2 vertical = roll(vec2(-rise,around.y),-tilt);
      local = roll(vec2(around.x,vertical.x),box.w)*box.z;
      depth = -.9+.026*floor(style.y)+.009*vertical.y;
      float facing = a+.68*breadth+.17*sin(s*33.+v*5.);
      light = vec3(sin(facing),cos(facing),grid.y);
      ink = vec4(extra.x,s,tilt,fract(style.y)*1.25);
    } else if(kind==1.) {
      // Wind increases with distance from the moving attachment point.
      float trail = v - .061*sin(7.*v-5.4*time+s)*sin(3.141593*v);
      uv = vec2(813.+655.*u,714.-699.*trail);
      float gust = sin(7.*v-5.4*time+s)+.53*sin(11.*v-6.3*time+s*3.);
      local = vec2((u-.295+.094*v*gust)*box.z,-v*box.w);
      local.x += box.w*v*v*(.29+.115*sin(3.8*time+s));
      local = roll(local,a);
      light = vec3(u,v,s);
    } else if(kind==2.) {
      // A continuous band with a bowed near side and a recessed far side.
      float current = u - .035*sin(9.*u-3.4*time+s)*sin(3.141593*u);
      uv = vec2(8.+1520.*current,727.+289.*v);
      float bow = sin(3.141593*u);
      local.y += bow*(extra.w + box.w*(.16*sin(9.*u+s+time)+.09*sin(18.*u+s-2.9*time)));
      local = roll(local,a);
      light = vec3(u,v,s);
    } else {
      local = roll(local,a);
      uv = p;
    }
    vec2 point = box.xy + local;
    gl_Position = vec4(2.*point.x-1.,1.-2.*point.y/height,-depth,1.);
  }`;

  const fragment = `#version 300 es
  precision highp float;
  uniform sampler2D atlas;
  uniform float time, paper;
  in vec2 uv;
  in vec3 light;
  flat in vec4 ink;
  flat in float kind;
  out vec4 outColor;
  void main(){
    vec3 col;
    float alpha;
    if(kind<2.5){
      vec4 tex = texture(atlas,uv/vec2(1536.,1024.));
      if(tex.a<.02) discard;
      vec3 glass = tex.rgb / max(.013,tex.a);
      if(kind==0.){
        // Preserve the cutout's fine optical fibres and vary the refraction with the normal.
        float side = light.x, v = light.z;
        float fresnel = pow(1.-abs(side),2.15);
        float spec = pow(max(.0,.84*light.y+.542*side),14.);
        float lum = dot(glass,vec3(.27,.56,.17));
        float rim = smoothstep(.70,.97,lum);
        float caustic = .5+.5*sin(11.*v+ink.y*31.-time*2.6+side*2.7);
        vec3 ice = vec3(.46,.87,1.);
        col = glass*vec3(.895,.956,1.075)+vec3(-.031,.022,.029);
        col = mix(col,ice,.20*spec+.09*fresnel+.09*caustic*(1.-ink.x));
        col *= .86+.14*abs(side)+.075*sin(ink.y*53.)+.07*caustic;
        col += vec3(.24,.25,.27)*(fresnel*.42+spec*.57+rim);
        // Slender secondary veins follow the narrowing iris of each crystal.
        float span = max(.085,pow(max(.0,sin(pow(v,1.29)*3.14159)),1.36));
        float rib = (uv.x-399.)/(265.*span)+.018*sin(v*14.+ink.y*17.);
        float path = 11.45*rib + .9*sin(v*3.14)*rib + 2.25*sin(ink.y*23.);
        float edge = max(.07,fwidth(path));
        float fibre = 1.-smoothstep(.02,.15+edge,abs(sin(path)));
        float strand = fibre*smoothstep(.12,.34,v)*(1.-smoothstep(.76,.98,v))*(1.-smoothstep(.6,1.26,edge));
        col += vec3(.34,.39,.40)*strand*(.70+caustic*.56);
        col += vec3(.42,.25,.34)*exp(-v*4.7);
        col = mix(col,vec3(1.,.95,.87),smoothstep(.89,.99,v)*.75);
        col *= 1.-paper*(1.-rim)*.12;
        alpha = ink.w*min(1.,tex.a*(.81+.10*abs(side)+.20*rim+.10*fresnel+.045*paper));
      } else {
        float x = light.x, y = light.y, s = light.z;
        float flow = kind==1. ? y*11.-time*6.8 : x*19.-time*4.3;
        float flare = .55+.45*sin(flow+s+sin(2.*flow+y*8.));
        float intensity = dot(glass,vec3(.32,.5,.18));
        col = mix(glass,ink.rgb,kind==1. ? .32 : .5);
        col *= .64+.52*intensity+.15*flare;
        col = mix(col,col*vec3(.69,.60,.96),paper*(1.-intensity*.58));
        alpha = tex.a*ink.a*(.75+.30*flare);
        if(kind==1.) alpha *= smoothstep(.0,.13,y)*(1.-smoothstep(.80,1.,y));
      }
    } else {
      float d = dot(uv,uv);
      float halo = max(0.,exp(-d*4.85)-.008);
      col = ink.rgb;
      alpha = halo*ink.a;
      if(kind>3.5){
        vec2 ray = abs(uv);
        float flare = max(0.,1.-max(ray.x,ray.y));
        float gleam = exp(-min(ray.x,ray.y)*33.)*flare*flare;
        alpha = ink.a*(.34*halo+gleam+.97*exp(-d*130.));
        col = mix(col,vec3(1.,.98,1.),(1.-paper*.8)*exp(-d*9.));
      }
    }
    alpha=clamp(alpha,0.,1.);
    outColor=vec4(clamp(col,0.,1.)*alpha,alpha);
  }`;

  function renderer(canvas, image, compose) {
    const gl = canvas.getContext('webgl2', {
      alpha:true, premultipliedAlpha:true, antialias:true, depth:true, preserveDrawingBuffer:false
    });
    if (!gl) throw Error('WebGL 2 unavailable');
    const program = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.uniform1f(gl.getUniformLocation(program,'height'),height);
    const time = gl.getUniformLocation(program,'time');
    const paper = gl.getUniformLocation(program,'paper');
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    // Each instance stores box, motion/material and surface parameters.
    const data = new Float32Array(2048*12);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
    function mesh(nx,ny) {
      const vao = gl.createVertexArray(), verts=[], indices=[];
      gl.bindVertexArray(vao);
      for(let j=0;j<=ny;j++) for(let i=0;i<=nx;i++){
        verts.push(i/nx,j/ny);
        const k=j*(nx+1)+i;
        if(i<nx && j<ny) indices.push(k,k+1,k+nx+1,k+1,k+nx+2,k+nx+1);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
      return {vao,count:indices.length};
    }
    const flat=mesh(1,1), petal=mesh(16,22), small=mesh(7,10), flame=mesh(2,20), silk=mesh(48,1);
    let used=0, batch;
    const groups=[];
    function add(shape,x,y,w,h,angle,opacity,phase,kind,r,g,b,q=0){
      if (shape!==batch) {
        batch=shape;
        groups.push({shape,offset:used*4,n:0});
      }
      groups[groups.length-1].n++;
      data[used++]=x; data[used++]=y; data[used++]=w; data[used++]=h;
      data[used++]=angle; data[used++]=opacity; data[used++]=phase; data[used++]=kind;
      data[used++]=r; data[used++]=g; data[used++]=b; data[used++]=q;
    }
    function draw(t,white) {
      if (gl.isContextLost()) return;
      used=0;
      groups.length=0;
      batch=null;
      compose(t,white,{add,flat,petal,small,flame,silk});
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(time,t);
      gl.uniform1f(paper,white ? 1 : 0);
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,used);
      for (const {shape,offset,n} of groups){
        if (shape===petal || shape===small) gl.enable(gl.DEPTH_TEST);
        else gl.disable(gl.DEPTH_TEST);
        gl.bindVertexArray(shape.vao);
        for(let i=1;i<=3;i++){
          gl.enableVertexAttribArray(i);
          gl.vertexAttribPointer(i,4,gl.FLOAT,false,48,offset+(i-1)*16);
          gl.vertexAttribDivisor(i,1);
        }
        gl.drawElementsInstanced(gl.TRIANGLES,shape.count,gl.UNSIGNED_SHORT,0,n);
      }
    }
    return draw;
  }

  // Radius, lift and half-width in bloom space, from the small heart to the outer cup.
  const crown = [[4,.24,.58,.235],[6,.5,.91,.386],[8,.77,.76,.455],[10,1,.56,.46]];
  const orbit = [[4,.25,.62,.215],[6,.55,.72,.368],[8,.8,.45,.419],[10,1,.24,.43]];
  const fractRand = i => unit(sin(i*321.723+7.23)*18351.48);
  const violet = [.52,.35,1], rose = [1,.50,.91], blue = [.08,.72,1], frost = [.69,.85,1];

  function field(side) {
    const offset=side==='right' ? 1 : 0;
    const seed = 61*offset;
    const rand = n => fractRand(n+seed);
    const dust = Array.from({length:gallery?275:95},(_,i)=>({
      u:rand(7*i), y:rand(7*i+1), z:rand(7*i+2), phase:tau*rand(7*i+3),
      size:rand(7*i+4), hue:rand(7*i+5), instant:rand(7*i+6)
    }));

    // Camera tracks the largest bloom. The three arcs of satellites cross its
    // field at different depths. Only the invisible ends of a pass wrap.
    function flotilla(t,cx,cy,R){
      const blooms=[];
      const lanes=gallery ? [
        [11,.014,.024,-.135,0], [9,.021,.037,-.062,.43],
        [7,.029,.044,.026,.25], [5,.048,.077,.142,.71]
      ] : [
        [4,.019,.066,-.31,.48], [4,.029,.087,.03,.02], [3,.048,.157,.35,.60]
      ];
      lanes.forEach(([n,speed,r,dy,shift],lane)=>{
        for (let i=0;i<n;i++) {
          const id=lane*48+7*i+3;
          const f=unit((i+shift+.27*rand(id)+offset*.53)/n+speed*t);
          const shiftY=sin(f*tau+id)*.025;
          const x=f+(gallery?0:.018*sin(t*.3+id));
          const y=cy+dy+(x-cx)*(gallery ? .285 : .56)+shiftY+
            (gallery ? .041 : .08)*(rand(id+1)-.5)+(gallery ? .031 : .065)*sin(tau*f+.97*lane);
          const radius=r*(.74+.45*rand(id+2))*(.88+.16*sin(Math.PI*f));
          const edge=min(x,1-x,y,height-y);
          const fade=smooth((edge-radius*.93-.008)/(gallery ? .067 : .09));
          const distance=Math.hypot(x-cx,(y-cy+R*.39)*1.15);
          const clear=smooth((distance-(gallery ? .118 : .267))/(gallery ? .102 : .175));
          const alpha=fade*clear*(.63+.37*lane/(lanes.length-1));
          if(alpha<.018) continue;
          blooms.push({x,y,r:radius,id,alpha,near:lane===lanes.length-1,
            spin:tau*rand(id+4)+t*(.22+.31*rand(id+6)+speed*2.8),
            tilt:.65+.22*rand(id+3)+.041*sin(t*.43+id),roll:.35*(rand(id+5)-.43)+.045*sin(t*.4+id)});
        }
      });
      return blooms;
    }
    return function compose(t,white,{add,flat,petal,small,flame,silk}){
      const phase=t+offset*7.8;
      const cx=(gallery ? .552:offset ? .51 : .476)+.014*sin(phase*.32);
      const cy=(gallery ? .336:offset ? .757 : .659)+.012*cos(.55*phase);
      const R=gallery ? .186 : .361;
      const slope=gallery ? .273 : .46;
      const angle=Math.atan(slope);
      const hero={x:cx,y:cy,r:R,alpha:1,hero:true,id:389,
        spin:.18+phase*.236,tilt:.30+.035*sin(phase*.51),roll:.081+.044*cos(phase*.41)};
      const blooms=flotilla(t,cx,cy,R);
      const glow=(x,y,w,h,color,a,roll=0)=>add(flat,x,y,w,h,roll,a,0,3,...color);
      const star=(x,y,r,color,a,rot,ratio=1)=>add(flat,x,y,r,r*ratio,rot,a,0,4,...color);

      // Cool, low-lying currents underneath the warm stream.
      glow(cx,cy-R*.27,.65,R*1.51,violet,white ? .105 : .45,angle);
      glow(cx-.04,cy+.43*R,.45,R*.75,blue,white ? .12 : .29,angle-.12);
      for(let i=0;i<5;i++){
        const f=phase*.46+i*1.85;
        const x=.502+.059*sin(f);
        const y=cy+(x-cx)*slope+R*((i-1.8)*.245+.09*sin(f+.8));
        add(silk,x,y,.59,R*(.22+.125*(i%3)),angle-.025+.145*cos(f*.34),white ? .18 : .26,
          f,2,.02,.78,1,.095*cos(f));
      }

      function glitter(foreground) {
        for(const p of dust){
          if ((p.z>.67)!==foreground) continue;
          const x=unit(p.u+t*(.024+.14*p.z*p.z));
          const y=cy+(x-cx)*slope+(p.y-.52)*(gallery ? .46 : 1.13)
            +.03*sin(p.phase+x*7+t*.42);
          const gate=smooth((min(x,1-x,y,height-y)-.014)/.105);
          const pulse=.5+.5*sin(p.phase+t*(2.1+p.z*2.9));
          const alpha=gate*(.22+.76*pulse)*(.42+p.z*.64);
          if (alpha<.025) continue;
          const rgb=white ? (p.hue>.56?violet:[.1,.54,.96]) : (p.hue>.69?rose:frost);
          const r=(gallery ? .00194 : .0044)*(1+2.6*p.size*p.size)*(1+pulse*p.z);
          const tail=p.instant>.8;
          star(x,y,r*(tail?1.9 : 1),rgb,alpha,tail?angle:p.phase+.32*t,tail ? .26 : 1.3);
        }
      }
      glitter(false);
      let layer=0;
      function blossom(b){
        const {x,y,r,alpha,spin,tilt,roll,id}=b;
        layer++;
        const hero=b.hero;
        const tiers=hero?crown:orbit;
        const pieces=[];
        for(let j=hero||b.near ? 0 : 1;j<tiers.length;j++){
          const [count,spread,rise,width]=tiers[j];
          for(let k=0;k<count;k++){
            const s=rand(j*53+k+id*7);
            const a=spin+tau*k/count+j*.73+(s-.5)*.07;
            const length=spread*(.965+s*.059);
            const lift=rise*(.94+.10*rand(211+j*23+k+id));
            const tipX=(length+.008)*cos(a);
            const tipY=(length+.008)*sin(a)*sin(tilt)-lift*cos(tilt);
            const tx=x+r*(tipX*cos(roll)-tipY*sin(roll));
            const ty=y+r*(tipY*cos(roll)+tipX*sin(roll));
            pieces.push({a,s,length,lift,width,tx,ty,j,k,z:length*sin(a)+lift*sin(tilt)});
          }
        }
        pieces.sort((a,b)=>a.z-b.z);
        glow(x,y-.41*r,1.45*r,1.09*r,violet,alpha*(white ? .26 : .59));
        glow(x,y-.35*r,.91*r,.75*r,frost,alpha*(white ? .33 : .39));
        glow(x,y+.008*r,1.12*r,.59*r,[.70,.61,1],alpha*(white ? .38 : .76));
        if(!hero) glow(x,y+.15*r,1.29*r,.84*r,[.59,.48,1],alpha*(white ? .46 : .98),roll);
        // Every tongue is born at a projected petal. Its head stretches into the
        // wind and dies before another grows; roots continue to turn with the cup.
        function tongues(front) {
          for(const p of pieces) {
            if (p.j===0 || (!hero && (p.j!==2 || p.k%2))) continue;
            const facing=sin(p.a);
            const weight=smooth((facing-.45)/.36);
            const amt=(front ? weight*.36 : 1-weight)*(.82+.18*sin(phase*1.71+p.s*40));
            if(amt<.01) continue;
            const side=cos(p.a);
            const cycles=hero?2:1;
            for(let q=0;q<cycles;q++){
              const life=unit(phase*(.46+.36*p.s)+p.s*9.32+q*.5);
              const burn=Math.pow(sin(Math.PI*life),1.06);
              const len=r*(.27+.63*life)*(.55+.64*p.s)*(.91+.18*sin(phase*1.56+p.s*27+q))*(hero?1:.73);
              const wind=.24+.31*side+.12*sin(p.s*47+phase*1.24+q);
              const size=len*(.22+.23*rand(p.s*23+q));
              const baseX=p.tx*.955+x*.045, baseY=p.ty*.955+y*.045;
              const edge=smooth((min(baseX,1-baseX,baseY)-.012)/(len*.82));
              const opacity=alpha*amt*burn*edge*(white ? .86 : .98);
              if(opacity<.025) continue;
              add(flame,baseX,baseY,size,len,wind,opacity,p.s*47+q*3,1,...(q?blue:violet));
            }
          }
        }
        if(hero||b.near) tongues(false);
        for(const p of pieces) {
          add(hero?petal:small,x,y,r,roll,p.a,layer+alpha*.8,p.s,0,p.length,p.lift,p.width,tilt);
        }
        if(hero) {
          for(const p of pieces) {
            if(p.j<1) continue;
            const f=.5+.5*cos(phase*2.54+p.s*47);
            star(p.tx,p.ty,r*(.033+.065*f),[1,.85,.64],f*f*.91,roll+.15,1.37);
          }
          tongues(true);
        }
        const heartX=x+.24*r*sin(roll), heartY=y-.24*r*cos(roll);
        if(!hero) glow(x,y+.21*r,.95*r,.37*r,[.72,.63,1],alpha*(white ? .20 : .36),roll);
        const glint=.86+.11*sin(2.4*phase+id);
        glow(heartX,heartY,.60*r,.45*r,rose,alpha*.56*glint);
        glow(heartX,heartY,.30*r,.29*r,[1,.95,1],alpha*.99*glint);
        star(heartX,heartY,.22*r,white?[.91,.89,1]:frost,alpha*.88,roll,1.4);
      }

      // Two sides of the same inclined orbit, separated by the entire main cup.
      function rainbow(front){
        const sign=front?1:-1;
        const waist=cy-R*.344;
        const span=gallery ? .58 : .54;
        glow(cx,waist+sign*R*.23,span,R*.30,front?rose:violet,white ? .18 : .43,angle);
        for (let i=0;i<3;i++){
          const s=phase*.82+i*2.16;
          const bow=sign*R*(.245+.033*i+.048*sin(s));
          const x=.5+.031*sin(s);
          const y=waist+(x-cx)*slope+sign*R*(-.02+.028*i);
          add(silk,x,y,span,R*[.52,.158,.071][i],angle+.023*cos(s),[.41,.64,.53][i]*(front?1:.83),
            s+sign,2,...(i===0?violet:i===1?rose:[1,.83,.97]),bow);
        }
        for(let j=0;j<(gallery?72:28);j++){
          const f=unit(rand(j*3)+t*(.13+.11*rand(j*3+1)));
          const delta=f-cx;
          const y=waist+delta*slope+sign*R*(.25*sin(Math.PI*f)+.14*(rand(j*3+2)-.5));
          const a=smooth(min(f,1-f,y,height-y)/.12);
          const size=R*(.015+.049*rand(j*7));
          star(f,y,size,white?violet:frost,a*(.56+.44*rand(j)),angle,.44);
        }
      }
      for(const b of blooms) if(!b.near) blossom(b);
      rainbow(false);
      blossom(hero);
      rainbow(true);
      for(const b of blooms) if(b.near) blossom(b);
      glitter(true);
    };
  }

  const entries=[...root.querySelectorAll('[data-crystal-art]')].map(host=>({
    host, key:host.dataset.crystalArt, img:host.querySelector('img'),
    canvas:host.querySelector('canvas'), inside:gallery, paints:0
  }));
  let texture, raf=0, clock=0, last=0;
  const visible=e=>selected() && e.inside && !document.hidden;
  const animated=e=>visible(e) && !reduce.matches && !e.failed &&
    (root.dataset.artMotion!=='still' || (gallery && e.paints>0));
  const note=document.querySelector('#load-note');

  function poster(e){
    const key=gallery && sources.paper && document.body.classList.contains('light') ? 'paper' : e.key;
    if (e.img.getAttribute('src')===sources[key]) return;
    e.img.onload=()=>{
      e.host.setAttribute('data-ready','');
      if(note && !e.draw) note.textContent=reduce.matches ? '静态展示 · 系统已开启减少动态' : '';
    };
    e.img.onerror=()=>{ if(note && !e.draw) note.textContent='图片加载失败，请刷新重试'; };
    e.img.src=sources[key];
  }
  function fallback(e,err) {
    e.failed=String(err);
    e.host.removeAttribute('data-flow-active');
    poster(e);
  }

  async function prepare(e) {
    if(e.loading || e.draw) return;
    e.loading=true;
    try {
      if(!texture) {
        const image=new Image();
        image.decoding='async';
        image.src=sources.prism;
        texture=image.decode().then(()=>image);
      }
      const image=await texture;
      if(!animated(e)) return;
      e.draw=renderer(e.canvas,image,field(e.key));
    } catch(err) { fallback(e,err); }
    finally {
      e.loading=false;
      if(visible(e)) wake();
    }
  }
  function paint(e){
    try {
      if(e.resize){
        const box=e.host.getBoundingClientRect();
        const w=Math.round(min(box.width,box.height/height)*min(2,devicePixelRatio||1));
        if(!w) return;
        e.canvas.width=min(gallery?2560:1050,w);
        e.canvas.height=Math.round(e.canvas.width*height);
        e.resize=false;
      }
      e.draw(clock,!gallery || document.body.classList.contains('light'));
      e.host.setAttribute('data-ready','');
      e.host.setAttribute('data-flow-active','');
      e.paints++;
      if(note && note.textContent) note.textContent='';
    } catch(err){fallback(e,err);}
  }
  function tick(now){
    raf=0;
    // The preference can change before the MediaQueryList event arrives.
    if(!running()) { last=0; wake(); return; }
    if(!last || now-last>=1000/30-.9) {
      if(last) clock+=min((now-last)/1000,.125);
      last=now;
      for(const e of entries) if(e.draw && animated(e)) paint(e);
    }
    if(entries.some(e=>e.draw && animated(e))) raf=requestAnimationFrame(tick);
  }
  function wake(){
    const motion=gallery && document.querySelector('#motion');
    if (motion) {
      motion.disabled=reduce.matches || !!entries[0].failed;
      motion.setAttribute('aria-pressed',String(!motion.disabled && root.dataset.artMotion!=='still'));
      motion.textContent=motion.disabled?'静态展示':root.dataset.artMotion==='still'?'播放动态':'暂停动态';
    }
    for(const e of entries) {
      if(!visible(e)) continue;
      if(!animated(e)){
        e.host.removeAttribute('data-flow-active');
        poster(e);
        if(note && reduce.matches) note.textContent='静态展示 · 系统已开启减少动态';
      } else if(!e.draw) prepare(e);
      else if(!running() || !e.paints) paint(e);
    }
    if(!running() || !entries.some(e=>e.draw && animated(e))) {
      cancelAnimationFrame(raf); raf=last=0;
    } else if(!raf) raf=requestAnimationFrame(tick);
  }
  const observer=new IntersectionObserver(changes=>{
    for(const change of changes) entries.find(e=>e.host===change.target).inside=change.isIntersecting;
    wake();
  });
  function resize(){ for(const e of entries) e.resize=true; wake(); }
  const sizes=new ResizeObserver(resize);
  for(const e of entries) {
    e.resize=true;
    observer.observe(e.host);
    sizes.observe(e.host);
    sizes.observe(e.canvas);
    e.canvas.addEventListener('webglcontextlost',event=>{
      event.preventDefault();
      e.draw=null;
      fallback(e,'context lost');
      wake();
    });
    e.canvas.addEventListener('webglcontextrestored',()=>{ e.failed=false; wake(); });
  }
  new MutationObserver(wake).observe(root,{attributes:true,attributeFilter:['data-background-current','data-art-motion']});
  document.addEventListener('visibilitychange',wake);
  window.addEventListener('pagehide',()=>{cancelAnimationFrame(raf); raf=last=0;});
  window.addEventListener('pageshow',wake);
  reduce.addEventListener('change',wake);
  wide.addEventListener('change',wake);
  window.addEventListener('resize',resize);
  window.JiaCrystalLotus={
    wake,
    inspect:()=>({
      selected:selected(), moving:running(), running:!!raf, time:clock,
      entries:entries.map(e=>({key:e.key,ready:e.host.hasAttribute('data-ready'),paints:e.paints,failed:e.failed||false}))
    })
  };
  wake();
})();
