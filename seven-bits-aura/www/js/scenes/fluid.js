/* Escena «Tinta Viva» (WebGL): fluido de Navier-Stokes en GPU.
 * Inspiración: los sitios de Lusion (Awwwards Site of the Year 2023), donde el cursor agita materia viva.
 * Aquí el giroscopio es la gravedad: inclinas el teléfono y la tinta se vierte como en un vaso.
 * El viento real empuja la corriente, el dedo la agita, una sacudida la hace explotar.
 * Render: la tinta se ilumina como seda líquida (normal por gradiente + especular hacia la luz). */
(function (A) {
  'use strict';
  const G = () => A.GL;

  const HEAD = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nvarying vec2 vUv;';
  const FS = {
    splat: HEAD + `uniform sampler2D uT;uniform vec2 uPoint;uniform vec3 uColor;uniform float uR,uAspect;
      void main(){vec2 d=vUv-uPoint;d.x*=uAspect;vec3 s=exp(-dot(d,d)/uR)*uColor;gl_FragColor=vec4(texture2D(uT,vUv).xyz+s,1.);}`,
    advect: HEAD + `uniform sampler2D uV,uS;uniform vec2 uTx;uniform float uDt,uDiss;
      void main(){vec2 c=vUv-uDt*texture2D(uV,vUv).xy*uTx;gl_FragColor=texture2D(uS,c)/(1.+uDiss*uDt);}`,
    force: HEAD + `uniform sampler2D uV,uD;uniform vec2 uG,uWind;uniform float uDt;
      void main(){vec2 v=texture2D(uV,vUv).xy;float m=dot(texture2D(uD,vUv).rgb,vec3(.33));
        v+=(uG*min(m,1.2)+uWind)*uDt;gl_FragColor=vec4(v,0.,1.);}`,
    curl: HEAD + `uniform sampler2D uV;uniform vec2 uTx;
      void main(){float L=texture2D(uV,vUv-vec2(uTx.x,0)).y,R=texture2D(uV,vUv+vec2(uTx.x,0)).y,
        T=texture2D(uV,vUv+vec2(0,uTx.y)).x,B=texture2D(uV,vUv-vec2(0,uTx.y)).x;gl_FragColor=vec4(.5*(R-L-T+B),0.,0.,1.);}`,
    vort: HEAD + `uniform sampler2D uV,uC;uniform vec2 uTx;uniform float uCurl,uDt;
      void main(){float L=texture2D(uC,vUv-vec2(uTx.x,0)).x,R=texture2D(uC,vUv+vec2(uTx.x,0)).x,
        T=texture2D(uC,vUv+vec2(0,uTx.y)).x,B=texture2D(uC,vUv-vec2(0,uTx.y)).x,C=texture2D(uC,vUv).x;
        vec2 f=.5*vec2(abs(T)-abs(B),abs(R)-abs(L));f/=length(f)+1e-4;f*=uCurl*C;f.y*=-1.;
        vec2 v=texture2D(uV,vUv).xy+f*uDt;gl_FragColor=vec4(clamp(v,-1000.,1000.),0.,1.);}`,
    div: HEAD + `uniform sampler2D uV;uniform vec2 uTx;
      void main(){float L=texture2D(uV,vUv-vec2(uTx.x,0)).x,R=texture2D(uV,vUv+vec2(uTx.x,0)).x,
        T=texture2D(uV,vUv+vec2(0,uTx.y)).y,B=texture2D(uV,vUv-vec2(0,uTx.y)).y;vec2 C=texture2D(uV,vUv).xy;
        if(vUv.x-uTx.x<0.)L=-C.x;if(vUv.x+uTx.x>1.)R=-C.x;if(vUv.y+uTx.y>1.)T=-C.y;if(vUv.y-uTx.y<0.)B=-C.y;
        gl_FragColor=vec4(.5*(R-L+T-B),0.,0.,1.);}`,
    pres: HEAD + `uniform sampler2D uP,uDv;uniform vec2 uTx;
      void main(){float L=texture2D(uP,vUv-vec2(uTx.x,0)).x,R=texture2D(uP,vUv+vec2(uTx.x,0)).x,
        T=texture2D(uP,vUv+vec2(0,uTx.y)).x,B=texture2D(uP,vUv-vec2(0,uTx.y)).x;
        gl_FragColor=vec4((L+R+B+T-texture2D(uDv,vUv).x)*.25,0.,0.,1.);}`,
    grad: HEAD + `uniform sampler2D uP,uV;uniform vec2 uTx;
      void main(){float L=texture2D(uP,vUv-vec2(uTx.x,0)).x,R=texture2D(uP,vUv+vec2(uTx.x,0)).x,
        T=texture2D(uP,vUv+vec2(0,uTx.y)).x,B=texture2D(uP,vUv-vec2(0,uTx.y)).x;
        gl_FragColor=vec4(texture2D(uV,vUv).xy-vec2(R-L,T-B),0.,1.);}`,
    scale: HEAD + `uniform sampler2D uT;uniform float uK;void main(){gl_FragColor=texture2D(uT,vUv)*uK;}`,
    show: HEAD + `uniform sampler2D uD;uniform vec2 uTx,uLight;uniform vec3 uBg0,uBg1,uAcc;uniform float uGloss,uTime,uIrid;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){
        vec3 d=texture2D(uD,vUv).rgb;
        float l=dot(d,vec3(.33)),lx=dot(texture2D(uD,vUv+vec2(uTx.x,0)).rgb,vec3(.33)),ly=dot(texture2D(uD,vUv+vec2(0,uTx.y)).rgb,vec3(.33));
        vec3 n=normalize(vec3((l-lx)*7.,(l-ly)*7.,.25));
        vec3 L=normalize(vec3(uLight,.75));
        float diff=clamp(dot(n,L),0.,1.),spec=pow(clamp(dot(reflect(-L,n),vec3(0,0,1)),0.,1.),36.);
        vec3 bg=mix(uBg0,uBg1,vUv.y*.9+.05*sin(uTime*.1+vUv.x*3.));
        vec3 ink=d*(.55+.65*diff);
        vec3 col=bg*(1.-clamp(l*1.4,0.,.92))+ink+spec*uGloss*(.6+uAcc*.6)*smoothstep(.02,.25,l);
        // película delgada: el color cambia con el ángulo, como aceite sobre agua o una pompa
        vec3 ir=.5+.5*cos(6.2831*(vec3(0.,.33,.67)+n.x*1.3+n.y*.9+l*1.6+uTime*.04));
        col+=ir*uIrid*(spec*.7+.16*smoothstep(.04,.35,l)*(1.-smoothstep(.6,1.4,l)));
        col+=uAcc*.07*smoothstep(.15,.0,abs(l-.18));
        vec2 q=vUv-.5;col*=1.-.5*dot(q,q);
        col=1.-exp(-col*1.25);
        col+=(h(gl_FragCoord.xy+uTime)-.5)/255.;
        gl_FragColor=vec4(col,1.);
      }`,
  };

  A.Scenes.register('fluid', {
    kind: 'webgl',
    sensor: 'gravity', ownStyle: true,
    controls: [
      { key: 'irid', label: 'Iridiscencia', min: 0, max: 2, step: 0.05, def: 1 },
      { key: 'gravity', label: 'Gravedad del giroscopio', min: 0, max: 2, step: 0.05, def: 1 },
      { key: 'gloss', label: 'Brillo líquido', min: 0, max: 2, step: 0.05, def: 1 },
      { key: 'swirl', label: 'Remolinos', min: 0, max: 2, step: 0.05, def: 1 },
      { key: 'ink', label: 'Tinta automática', min: 0, max: 2, step: 0.05, def: 1 },
    ],
    create(canvas, env) {
      const gl = G().context(canvas);
      const fmt = G().floatFormat(gl);
      const quad = G().quad(gl);
      const P = {}; for (const k in FS) P[k] = G().program(gl, G().QUAD_VS, FS[k]);
      const pal = env.palette, Pm = env.params, cfg = env.cfg, rng = env.rng;
      // tintas luminosas: se normaliza cada color a su canal máximo
      const colors = [pal.c1, pal.c2, pal.accent].map(G().rgb).map((c) => { const m = Math.max(...c, 0.05); return c.map((v) => v / m * 0.95); });
      let W = 1, H = 1, sim = null, dye = null, divT = null, curlT = null, pres = null, sw = 0, sh = 0;
      let auto = 400, lastPtr = null, t = 0;

      function alloc() {
        const q = Math.min(1, Math.max(0.5, env.live.density));
        const simRes = Math.round(112 * (W > H ? W / H : 1)), dyeRes = Math.round(Math.min(720, H / 1.6) * q);
        const ar = W / H;
        sw = ar >= 1 ? Math.round(simRes * ar) : simRes; sh = ar >= 1 ? simRes : Math.round(simRes / ar);
        const dw = ar >= 1 ? Math.round(dyeRes * ar) : dyeRes, dh = ar >= 1 ? dyeRes : Math.round(dyeRes / ar);
        [sim, dye, divT, curlT, pres].forEach((x) => x && x.dispose());
        sim = G().doubleTarget(gl, sw, sh, fmt); pres = G().doubleTarget(gl, sw, sh, fmt, 'nearest');
        divT = G().target(gl, sw, sh, fmt, 'nearest'); curlT = G().target(gl, sw, sh, fmt, 'nearest');
        dye = G().doubleTarget(gl, dw, dh, fmt);
        // primera composición: unas gotas para que nunca empiece en negro
        for (let i = 0; i < 6; i++) splat(rng.float(0.15, 0.85), rng.float(0.2, 0.8), rng.float(-300, 300), rng.float(-300, 300), rng.pick(colors), 1.2);
      }

      function pass(prog, out, set) {
        prog.use(); set(prog.u);
        gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.fbo : null);
        gl.viewport(0, 0, out ? out.w : W, out ? out.h : H);
        quad.draw(prog);
      }

      function splat(x, y, dx, dy, color, k = 1) {
        const ar = W / H;
        pass(P.splat, sim.write, (u) => { gl.uniform1i(u.uT, sim.read.bind(0)); gl.uniform1f(u.uAspect, ar); gl.uniform2f(u.uPoint, x, y);
          gl.uniform3f(u.uColor, dx, dy, 0); gl.uniform1f(u.uR, 0.0022 * k); });
        sim.swap();
        pass(P.splat, dye.write, (u) => { gl.uniform1i(u.uT, dye.read.bind(0)); gl.uniform1f(u.uAspect, ar); gl.uniform2f(u.uPoint, x, y);
          gl.uniform3f(u.uColor, color[0] * 0.7, color[1] * 0.7, color[2] * 0.7); gl.uniform1f(u.uR, 0.003 * k); });
        dye.swap();
      }

      function step(dt) {
        const S = env.sensors, tx = [1 / sw, 1 / sh];
        const gk = 900 * cfg.gravity;
        const wind = [Pm.wind.x * (0.3 + Pm.wind.strength) * 60, -Pm.wind.y * (0.3 + Pm.wind.strength) * 20];
        pass(P.force, sim.write, (u) => { gl.uniform1i(u.uV, sim.read.bind(0)); gl.uniform1i(u.uD, dye.read.bind(1));
          // se vierte al inclinar respecto a como sostienes el teléfono (+ un poco de gravedad real)
          gl.uniform2f(u.uG, (S.tilt.x * 1.1 + S.gravity.x * 0.12) * gk, -(S.tilt.y * 1.1 + S.gravity.y * 0.12) * gk); gl.uniform2f(u.uWind, wind[0], wind[1]); gl.uniform1f(u.uDt, dt); });
        sim.swap();
        pass(P.curl, curlT, (u) => { gl.uniform1i(u.uV, sim.read.bind(0)); gl.uniform2fv(u.uTx, tx); });
        pass(P.vort, sim.write, (u) => { gl.uniform1i(u.uV, sim.read.bind(0)); gl.uniform1i(u.uC, curlT.bind(1)); gl.uniform2fv(u.uTx, tx);
          gl.uniform1f(u.uCurl, (18 + Pm.turbulence * 14) * cfg.swirl); gl.uniform1f(u.uDt, dt); });
        sim.swap();
        pass(P.div, divT, (u) => { gl.uniform1i(u.uV, sim.read.bind(0)); gl.uniform2fv(u.uTx, tx); });
        pass(P.scale, pres.write, (u) => { gl.uniform1i(u.uT, pres.read.bind(0)); gl.uniform1f(u.uK, 0.8); });
        pres.swap();
        for (let i = 0; i < 18; i++) {
          pass(P.pres, pres.write, (u) => { gl.uniform1i(u.uP, pres.read.bind(0)); gl.uniform1i(u.uDv, divT.bind(1)); gl.uniform2fv(u.uTx, tx); });
          pres.swap();
        }
        pass(P.grad, sim.write, (u) => { gl.uniform1i(u.uP, pres.read.bind(0)); gl.uniform1i(u.uV, sim.read.bind(1)); gl.uniform2fv(u.uTx, tx); });
        sim.swap();
        pass(P.advect, sim.write, (u) => { gl.uniform1i(u.uV, sim.read.bind(0)); gl.uniform1i(u.uS, sim.read.bind(0)); gl.uniform2fv(u.uTx, tx);
          gl.uniform1f(u.uDt, dt); gl.uniform1f(u.uDiss, 0.25); });
        sim.swap();
        pass(P.advect, dye.write, (u) => { gl.uniform1i(u.uV, sim.read.bind(0)); gl.uniform1i(u.uS, dye.read.bind(1)); gl.uniform2fv(u.uTx, tx);
          gl.uniform1f(u.uDt, dt); gl.uniform1f(u.uDiss, 0.18 + (1 - env.live.intensity) * 0.2); });
        dye.swap();
      }

      return {
        resize(w, h) { W = w; H = h; alloc(); },
        frame(_t, dtMs) {
          const dt = Math.min(dtMs, 33) / 1000 * Math.max(0.4, Pm.speed * env.live.speed);
          t += dtMs / 1000;
          const S = env.sensors, p = env.pointer;
          // el dedo agita la tinta
          if (p.active) {
            const x = p.x / W, y = 1 - p.y / H;
            if (lastPtr) splat(x, y, (x - lastPtr.x) * 6000, (y - lastPtr.y) * 6000, colors[(Math.floor(t * 0.7)) % 3], 1);
            lastPtr = { x, y };
          } else lastPtr = null;
          // gotas automáticas: más frecuentes con más energía
          auto -= dtMs * (0.6 + Pm.speed * 0.6) * cfg.ink;
          if (auto < 0) {
            auto = rng.float(700, 1700);
            const a = rng.float(0, Math.PI * 2), m = rng.float(250, 700);
            splat(rng.float(0.1, 0.9), rng.float(0.15, 0.9), Math.cos(a) * m, Math.sin(a) * m, rng.pick(colors), rng.float(0.8, 1.6));
          }
          if (S.shake > 0.35) { for (let i = 0; i < 4; i++) splat(rng.float(0.2, 0.8), rng.float(0.2, 0.8), rng.float(-1500, 1500), rng.float(-1500, 1500), rng.pick(colors), 2); S.shake = 0; }
          step(dt);
          pass(P.show, null, (u) => {
            gl.uniform1i(u.uD, dye.read.bind(0)); gl.uniform2f(u.uTx, 1 / dye.w, 1 / dye.h);
            gl.uniform2f(u.uLight, 0.6 - S.tilt.x * 1.4, 0.8 + S.tilt.y * 1.4);
            gl.uniform3fv(u.uBg0, G().rgb(pal.bg0)); gl.uniform3fv(u.uBg1, G().rgb(pal.bg1)); gl.uniform3fv(u.uAcc, G().rgb(pal.accent));
            gl.uniform1f(u.uGloss, cfg.gloss * (0.6 + Pm.glow * 0.4)); gl.uniform1f(u.uTime, t); gl.uniform1f(u.uIrid, cfg.irid);
          });
        },
        dispose() { [sim, dye, divT, curlT, pres].forEach((x) => x && x.dispose()); quad.dispose(); for (const k in P) gl.deleteProgram(P[k].p); },
      };
    },
  });
})(window.AURA);
