/* Escena «Enjambre» (WebGL): decenas de miles de partículas en 3D que se reorganizan en formas.
 * Inspiración: Igloo Inc (Awwwards Site of the Year 2024), cuyas partículas forman un modelo distinto
 * según lo que eliges. Aquí forman tu hora, la palabra del día, un planeta, un nudo y una galaxia.
 * Todo el movimiento ocurre en el shader de vértices: el CPU solo cambia el destino cada pocos segundos.
 * Giroscopio: orbita la escultura. Dedo: la dispersa. Sacudida: estalla y se vuelve a armar. */
(function (A) {
  'use strict';
  const VS = `
attribute vec3 aA, aB; attribute vec4 aR;
uniform float uTime, uMorph, uSize, uBurst, uAspect, uFlow;
uniform vec2 uRot; uniform vec3 uPtr; uniform vec3 uC1, uC2, uAcc;
varying vec3 vCol; varying float vA;
mat3 rotY(float a){float c=cos(a),s=sin(a);return mat3(c,0,-s,0,1,0,s,0,c);}
mat3 rotX(float a){float c=cos(a),s=sin(a);return mat3(1,0,0,0,c,s,0,-s,c);}
void main(){
  float m=clamp(uMorph*1.7-aR.x*.7,0.,1.); m=m*m*(3.-2.*m);
  vec3 p=mix(aA,aB,m);
  float mid=sin(3.14159*m);
  // flujo vivo: cada partícula respira en su propia órbita
  float ph=aR.y*6.283+uTime*(.4+aR.z*.6);
  vec3 flow=vec3(sin(ph+p.y*2.),cos(ph*1.3+p.x*2.),sin(ph*.7+p.z*3.))*(.012+uFlow*.02);
  vec3 burst=normalize(aR.xyz-.5+1e-3)*(mid*.55+uBurst)*(.4+aR.w);
  p+=flow+burst;
  p=rotY(uRot.x)*rotX(uRot.y)*p;
  float z=p.z+2.6;
  vec2 sp=p.xy/z*2.2; sp.x/=uAspect;
  // el dedo empuja en pantalla
  vec2 d=sp-uPtr.xy; float dl=length(d*vec2(uAspect,1.));
  sp+=normalize(d+1e-4)*uPtr.z*.25*smoothstep(.45,0.,dl);
  gl_Position=vec4(sp,0.,1.);
  gl_PointSize=uSize*(.6+aR.w*.9)*(2.6/z);
  vec3 c=mix(mix(uC1,uC2,aR.y),uAcc,step(.82,aR.z));
  vCol=c/max(max(c.r,c.g),max(c.b,.05))*.92;               // colores luminosos sin importar la paleta
  float dof=abs(z-2.6);                                     // desenfoque: fuera del foco, más grande y tenue
  gl_PointSize*=1.+dof*2.2;
  vA=(.4+.6*aR.w)*smoothstep(4.4,1.4,z)*(.8+.2*mid)/(1.+dof*4.);
}`;
  const FS = `precision mediump float;varying vec3 vCol;varying float vA;
void main(){vec2 c=gl_PointCoord-.5;float d=dot(c,c);float core=smoothstep(.06,.0,d),halo=exp(-d*14.)*.55;
  float a=(core+halo)*smoothstep(.25,.2,d);gl_FragColor=vec4(vCol*a*vA*1.35,a*vA);}`;
  const BG = `precision mediump float;varying vec2 vUv;uniform vec3 uBg0,uBg1,uAcc;uniform vec2 uTilt;
void main(){vec2 q=vUv-.5+uTilt*.06;vec3 c=mix(uBg0,uBg1,vUv.y);c+=uAcc*.06*smoothstep(.7,.0,length(q));gl_FragColor=vec4(c*(1.-.6*dot(q,q)),1.);}`;

  /* ---------- Formas (CPU, una vez por cambio) ---------- */
  function textShape(text, n, font, rng, halfW) {
    const c = document.createElement('canvas'), w = 512, h = 192; c.width = w; c.height = h;
    const x = c.getContext('2d');
    let size = 170; x.textAlign = 'center'; x.textBaseline = 'middle';
    do { x.font = `${font.weight || 900} ${size}px ${font.family || 'system-ui, sans-serif'}`; size -= 6; } while (x.measureText(text).width > w * 0.94 && size > 30);
    x.fillStyle = '#fff'; x.fillText(text, w / 2, h / 2);
    const d = x.getImageData(0, 0, w, h).data, pts = [];
    for (let j = 0; j < h; j += 2) for (let i = 0; i < w; i += 2) if (d[(j * w + i) * 4 + 3] > 140) pts.push([i, j]);
    const out = new Float32Array(n * 3);
    if (!pts.length) return sphere(n, rng);
    for (let k = 0; k < n; k++) {
      const p = pts[(rng.next() * pts.length) | 0];
      out[k * 3] = (p[0] / w - 0.5) * 2 * halfW + rng.float(-0.004, 0.004);
      out[k * 3 + 1] = -(p[1] / h - 0.5) * 2 * halfW * (h / w) * 1.15 + rng.float(-0.004, 0.004);
      out[k * 3 + 2] = rng.float(-0.06, 0.06);
    }
    return out;
  }
  function sphere(n, rng) {
    const out = new Float32Array(n * 3), ga = Math.PI * (3 - Math.sqrt(5));
    for (let k = 0; k < n; k++) {
      const y = 1 - (k / (n - 1)) * 2, r = Math.sqrt(1 - y * y), th = ga * k, R = 0.78 + rng.float(-0.015, 0.015);
      out[k * 3] = Math.cos(th) * r * R; out[k * 3 + 1] = y * R; out[k * 3 + 2] = Math.sin(th) * r * R;
    }
    return out;
  }
  function knot(n, rng) {
    const out = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) {
      const t = rng.float(0, Math.PI * 2), a = rng.float(0, Math.PI * 2), tube = 0.11 * Math.sqrt(rng.next());
      const p = 2, q = 3, r = 0.42 + 0.2 * Math.cos(q * t);
      const cx = r * Math.cos(p * t), cy = r * Math.sin(p * t), cz = 0.2 * Math.sin(q * t);
      out[k * 3] = (cx + tube * Math.cos(a)) * 1.25; out[k * 3 + 1] = (cy + tube * Math.sin(a)) * 1.25; out[k * 3 + 2] = (cz + tube * Math.cos(a + t)) * 1.25;
    }
    return out;
  }
  function galaxy(n, rng) {
    const out = new Float32Array(n * 3), arms = 3;
    for (let k = 0; k < n; k++) {
      const r = Math.pow(rng.next(), 0.6) * 1.15, arm = (k % arms) / arms * Math.PI * 2, a = arm + r * 3.4 + rng.float(-0.35, 0.35) * (1.2 - r);
      out[k * 3] = Math.cos(a) * r; out[k * 3 + 2] = Math.sin(a) * r; out[k * 3 + 1] = rng.float(-0.05, 0.05) * (1.3 - r);
    }
    return out;
  }

  A.Scenes.register('swarm', {
    kind: 'webgl',
    sensor: 'orbit', ownStyle: true,
    controls: [
      { key: 'orbit', label: 'Órbita con el giroscopio', min: 0, max: 2, step: 0.05, def: 1 },
      { key: 'hold', label: 'Tiempo en cada forma', min: 0.5, max: 2.5, step: 0.05, def: 1 },
      { key: 'size', label: 'Tamaño de partícula', min: 0.5, max: 2, step: 0.05, def: 1 },
    ],
    create(canvas, env) {
      const gl = A.GL.context(canvas), quad = A.GL.quad(gl);
      const prog = A.GL.program(gl, VS, FS), bg = A.GL.program(gl, A.GL.QUAD_VS, BG);
      const pal = env.palette, Pm = env.params, cfg = env.cfg, rng = env.rng;
      let N = 0, bufA, bufB, bufR, cur, next, morph = 1, hold = 0, idx = 0, burst = 0, W = 1, H = 1, t = 0, yaw = 0, ptr = 0;
      const font = env.font || {};
      // ancho del texto en unidades del mundo para que quepa en pantalla (cámara a 2.6, lente 2.2)
      const fitW = () => Math.min(1.25, 0.9 * (W / H) * 2.6 / 2.2);
      const makers = [
        () => textShape(env.clock(), N, font, rng, fitW()),
        () => sphere(N, rng),
        () => textShape(env.spec.moodWord || 'AURA', N, font, rng, fitW()),
        () => knot(N, rng),
        () => galaxy(N, rng),
      ];
      function build() {
        N = Math.round(26000 * Math.min(1.6, Math.max(0.4, env.live.density)) * (W * H > 2.5e6 ? 1.2 : 1));
        [bufA, bufB, bufR].forEach((b) => b && gl.deleteBuffer(b));
        cur = galaxy(N, rng); next = makers[0]();
        const r = new Float32Array(N * 4); for (let i = 0; i < r.length; i++) r[i] = rng.next();
        const mk = (data) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); return b; };
        bufA = mk(cur); bufB = mk(next); bufR = mk(r); morph = 0; hold = 0; idx = 0;
      }
      function advance() {
        cur = next; idx = (idx + 1) % makers.length; next = makers[idx]();
        gl.bindBuffer(gl.ARRAY_BUFFER, bufA); gl.bufferSubData(gl.ARRAY_BUFFER, 0, cur);
        gl.bindBuffer(gl.ARRAY_BUFFER, bufB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, next);
        morph = 0;
      }
      const attr = (buf, name, size) => { const l = gl.getAttribLocation(prog.p, name); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 0, 0); };

      return {
        resize(w, h) { W = w; H = h; gl.viewport(0, 0, w, h); if (!N) build(); },
        rebuild() { build(); },
        frame(_t, dt) {
          const sp = Math.max(0.35, Pm.speed * env.live.speed), S = env.sensors, p = env.pointer;
          t += dt / 1000; yaw += dt / 1000 * 0.12 * sp;
          if (morph < 1) morph = Math.min(1, morph + dt / 2400 * sp);
          else if ((hold += dt * sp) > 5200 * cfg.hold) { hold = 0; advance(); }
          if (S.shake > 0.35) { burst = 1.2; S.shake = 0; }
          burst *= Math.exp(-dt / 700);
          ptr += ((p.active ? 1 : 0) - ptr) * 0.12;

          gl.disable(gl.BLEND);
          bg.use();
          gl.uniform3fv(bg.u.uBg0, A.GL.rgb(pal.bg0)); gl.uniform3fv(bg.u.uBg1, A.GL.rgb(pal.bg1)); gl.uniform3fv(bg.u.uAcc, A.GL.rgb(pal.accent));
          gl.uniform2f(bg.u.uTilt, S.tilt.x, S.tilt.y);
          quad.draw(bg);

          gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          prog.use(); const u = prog.u;
          attr(bufA, 'aA', 3); attr(bufB, 'aB', 3); attr(bufR, 'aR', 4);
          gl.uniform1f(u.uTime, t); gl.uniform1f(u.uMorph, morph); gl.uniform1f(u.uBurst, burst);
          gl.uniform1f(u.uAspect, W / H); gl.uniform1f(u.uFlow, Pm.turbulence);
          gl.uniform1f(u.uSize, Math.max(2, 3.6 * (H / 1000) * cfg.size * (0.7 + env.live.intensity * 0.3)));
          gl.uniform2f(u.uRot, Math.sin(yaw) * 0.5 - S.tilt.x * 0.9 * cfg.orbit, S.tilt.y * 0.7 * cfg.orbit + Math.sin(yaw * 0.7) * 0.15);
          gl.uniform3f(u.uPtr, (p.x / W) * 2 - 1, 1 - (p.y / H) * 2, ptr);
          gl.uniform3fv(u.uC1, A.GL.rgb(pal.c1)); gl.uniform3fv(u.uC2, A.GL.rgb(pal.c2)); gl.uniform3fv(u.uAcc, A.GL.rgb(pal.accent));
          gl.drawArrays(gl.POINTS, 0, N);
          // la forma de la hora se actualiza sola cuando cambia el minuto
          if (idx === 0 && morph >= 1 && hold > 1000 && hold < 1000 + dt * sp + 1) { next = makers[0](); gl.bindBuffer(gl.ARRAY_BUFFER, bufB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, next); }
        },
        dispose() { [bufA, bufB, bufR].forEach((b) => b && gl.deleteBuffer(b)); quad.dispose(); gl.deleteProgram(prog.p); gl.deleteProgram(bg.p); },
      };
    },
  });
})(window.AURA);
