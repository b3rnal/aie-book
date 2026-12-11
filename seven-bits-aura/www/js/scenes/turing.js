/* Escena «Morfogénesis» (WebGL): reacción-difusión de Gray-Scott, el mecanismo que propuso Alan Turing
 * para explicar las manchas del leopardo, las rayas de la cebra o los laberintos del coral cerebro.
 * Dos sustancias se difunden y reaccionan; DOS números (alimentación F y eliminación k) deciden la forma.
 * El ADN del día elige la región del mapa F/k: calor → manchas que se dividen como células,
 * humedad → coral, viento → laberintos, frío → agujeros. Además F/k varían suavemente por la pantalla,
 * así que en una misma obra conviven varios "tejidos" con fronteras naturales.
 * Las primeras semillas se plantan en espiral de Fibonacci; el dedo siembra; la inclinación hace
 * que el tejido "fluya" hacia abajo, y la luz rasante sigue al giroscopio (relieve de grabado). */
(function (A) {
  'use strict';
  const HEAD = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nvarying vec2 vUv;';
  const STEP = HEAD + `uniform sampler2D uS;uniform vec2 uTx,uFk0,uFk1,uFlow;uniform float uAng;uniform vec3 uSeed;
void main(){
  vec2 s=texture2D(uS,vUv).xy;
  vec2 o=uFlow*uTx;                                      // la inclinación arrastra el tejido
  vec2 lap=-s
    +.2*(texture2D(uS,vUv+vec2(uTx.x,0)+o).xy+texture2D(uS,vUv-vec2(uTx.x,0)+o).xy+texture2D(uS,vUv+vec2(0,uTx.y)+o).xy+texture2D(uS,vUv-vec2(0,uTx.y)+o).xy)
    +.05*(texture2D(uS,vUv+uTx+o).xy+texture2D(uS,vUv-uTx+o).xy+texture2D(uS,vUv+vec2(uTx.x,-uTx.y)+o).xy+texture2D(uS,vUv+vec2(-uTx.x,uTx.y)+o).xy);
  // F/k cambian a lo largo de un eje girado: varias "pieles" en la misma obra
  float m=smoothstep(.15,.85,dot(vUv-.5,vec2(cos(uAng),sin(uAng)))+.5);
  vec2 fk=mix(uFk0,uFk1,m);
  float a=s.x,b=s.y,r=a*b*b;
  a+=(1.*lap.x-r+fk.x*(1.-a));
  b+=(.5*lap.y+r-(fk.x+fk.y)*b);
  // siembra (dedo)
  vec2 d=(vUv-uSeed.xy)/uTx; if(uSeed.z>0.&&dot(d,d)<16.) b=.9;
  gl_FragColor=vec4(clamp(a,0.,1.),clamp(b,0.,1.),0.,1.);
}`;
  const SHOW = HEAD + `uniform sampler2D uS;uniform vec2 uTx,uLight;uniform vec3 uBg0,uBg1,uC1,uC2,uAcc;uniform float uRelief,uTime;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
  float b=texture2D(uS,vUv).y;
  float bx=texture2D(uS,vUv+vec2(uTx.x,0)).y-texture2D(uS,vUv-vec2(uTx.x,0)).y;
  float by=texture2D(uS,vUv+vec2(0,uTx.y)).y-texture2D(uS,vUv-vec2(0,uTx.y)).y;
  vec3 n=normalize(vec3(-bx*uRelief,-by*uRelief,1.));
  vec3 L=normalize(vec3(uLight,.9));
  float dif=clamp(dot(n,L),0.,1.),spe=pow(clamp(dot(reflect(-L,n),vec3(0,0,1)),0.,1.),24.);
  float t=smoothstep(.08,.42,b);
  vec3 paper=mix(uBg0,uBg1,vUv.y*.8+.1);
  vec3 ink=mix(uC1,uC2,smoothstep(.25,.6,b));
  vec3 col=mix(paper,ink,t)*(.55+.6*dif)+uAcc*spe*.55*t;
  col+=uAcc*.12*smoothstep(.02,.0,abs(b-.2));             // filo luminoso donde nace el tejido
  vec2 q=vUv-.5;col*=1.-.45*dot(q,q);
  col=1.-exp(-col*1.3);
  col+=(h(gl_FragCoord.xy+uTime)-.5)/255.;
  gl_FragColor=vec4(col,1.);
}`;
  // regiones del mapa F/k de Pearson con nombre
  const PRESET = {
    celulas: [0.0367, 0.0649], coral: [0.0545, 0.062], laberinto: [0.029, 0.057],
    gusanos: [0.078, 0.061], agujeros: [0.039, 0.058], ondas: [0.025, 0.06],
  };
  function choose(g) {
    const score = {
      celulas: g.calor * 1.2 + g.luz * 0.3, coral: g.humedad * 1.2 + g.lluvia * 0.4, laberinto: g.viento * 1.4 + g.pulso * 0.4,
      gusanos: g.caracter * 0.6 + g.lluvia * 0.5, agujeros: (1 - g.calor) * 1.1, ondas: g.luna * 0.4 + (1 - g.luz) * 0.3,
    };
    const ranked = Object.keys(score).sort((a, b) => score[b] - score[a]);
    return [ranked[0], ranked[1]];
  }

  A.Scenes.register('turing', {
    kind: 'webgl',
    sensor: 'gravity', ownStyle: true,
    controls: [
      { key: 'flow', label: 'Flujo con el giroscopio', min: 0, max: 2, step: 0.05, def: 1 },
      { key: 'relief', label: 'Relieve', min: 0, max: 2, step: 0.05, def: 1 },
      { key: 'speed', label: 'Velocidad de crecimiento', min: 0.3, max: 2, step: 0.05, def: 1 },
    ],
    dna(g) {
      const [a, b] = choose(g);
      return [
        'ADN · regla: dos sustancias que se difunden y reaccionan (Gray-Scott, morfogénesis de Turing)',
        `ADN · tejido «${a}» que se funde con «${b}» · calor ${A.Genome.pct(g.calor)} · humedad ${A.Genome.pct(g.humedad)} · viento ${A.Genome.pct(g.viento)}`,
        `ADN · F/k = ${PRESET[a].join(' / ')} → ${PRESET[b].join(' / ')}; semillas en espiral de Fibonacci`,
      ];
    },
    create(canvas, env) {
      const GL = A.GL, gl = GL.context(canvas), fmt = GL.floatFormat(gl);
      if (fmt.lowp) throw new Error('sin texturas flotantes: Morfogénesis no puede correr aquí');
      const quad = GL.quad(gl), step = GL.program(gl, GL.QUAD_VS, STEP), show = GL.program(gl, GL.QUAD_VS, SHOW);
      const g = env.genome, pal = env.palette, cfg = env.cfg, rng = env.rng.fork('turing');
      const [p0, p1] = choose(g), ang = g.azar * Math.PI * 2;
      let W = 1, H = 1, sim = null, t = 0;

      function seed() {
        // estado inicial: A=1, B=0 y semillas de B en espiral de Fibonacci alrededor de la sección áurea
        const w = sim.w, h = sim.h, data = new Float32Array(w * h * 4);
        for (let i = 0; i < w * h; i++) { data[i * 4] = 1; data[i * 4 + 3] = 1; }
        const cx = w * (g.azar > 0.5 ? 0.618 : 0.382), cy = h * 0.618, n = A.Genome.fib(34 + g.pulso * 60), R = Math.min(w, h) * 0.45;
        for (let k = 1; k <= n; k++) {
          const a = k * A.Genome.GOLDEN_ANGLE, r = R * Math.sqrt(k / n);
          const x = Math.round(cx + Math.cos(a) * r), y = Math.round(cy + Math.sin(a) * r * 1.6), s = 2 + (k % 3);
          for (let dy = -s; dy <= s; dy++) for (let dx = -s; dx <= s; dx++) {
            const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
            data[(Y * w + X) * 4 + 1] = 0.9 + rng.float(0, 0.1);
          }
        }
        // subir como half float si hace falta
        let upload = data;
        if (fmt.type !== gl.FLOAT) {
          const toHalf = (v) => { const f = new Float32Array([v]), i = new Uint32Array(f.buffer)[0], s = (i >> 16) & 0x8000, e = ((i >> 23) & 0xff) - 112, m = i & 0x7fffff; return e <= 0 ? s : e >= 31 ? s | 0x7c00 : s | (e << 10) | (m >> 13); };
          upload = new Uint16Array(data.length); for (let i = 0; i < data.length; i++) upload[i] = toHalf(data[i]);
        }
        for (const tgt of [sim.read, sim.write]) {
          gl.bindTexture(gl.TEXTURE_2D, tgt.tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, fmt.type, upload);
        }
      }

      function alloc() {
        if (sim) sim.dispose();
        const q = Math.min(1.3, Math.max(0.6, env.live.density));
        const k = Math.sqrt((W * H) / (110000 * q));
        sim = GL.doubleTarget(gl, Math.round(W / k), Math.round(H / k), fmt);
        seed();
      }

      function pass(prog, out, set) {
        prog.use(); set(prog.u);
        gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.fbo : null);
        gl.viewport(0, 0, out ? out.w : W, out ? out.h : H);
        quad.draw(prog);
      }

      return {
        resize(w, h) { W = w; H = h; alloc(); },
        frame(_t, dt) {
          t += dt / 1000;
          const S = env.sensors, p = env.pointer, tx = [1 / sim.w, 1 / sim.h];
          const iters = Math.round(Math.min(24, Math.max(4, 12 * cfg.speed * Math.max(0.5, env.params.speed * env.live.speed))));
          const fl = 0.35 * cfg.flow;
          for (let i = 0; i < iters; i++) {
            pass(step, sim.write, (u) => {
              gl.uniform1i(u.uS, sim.read.bind(0)); gl.uniform2fv(u.uTx, tx);
              gl.uniform2fv(u.uFk0, PRESET[p0]); gl.uniform2fv(u.uFk1, PRESET[p1]); gl.uniform1f(u.uAng, ang + t * 0.01);
              gl.uniform2f(u.uFlow, -(S.tilt.x + S.gravity.x * 0.1) * fl, (S.tilt.y + S.gravity.y * 0.1) * fl);
              gl.uniform3f(u.uSeed, p.x / W, 1 - p.y / H, p.active && i === 0 ? 1 : 0);
            });
            sim.swap();
          }
          pass(show, null, (u) => {
            gl.uniform1i(u.uS, sim.read.bind(0)); gl.uniform2fv(u.uTx, tx);
            gl.uniform2f(u.uLight, 0.5 - S.tilt.x * 1.5, 0.7 + S.tilt.y * 1.5);
            for (const [k, v] of [['uBg0', pal.bg0], ['uBg1', pal.bg1], ['uC1', pal.c1], ['uC2', pal.c2], ['uAcc', pal.accent]]) gl.uniform3fv(u[k], GL.rgb(v));
            gl.uniform1f(u.uRelief, 14 * cfg.relief); gl.uniform1f(u.uTime, t);
          });
        },
        dispose() { if (sim) sim.dispose(); quad.dispose(); gl.deleteProgram(step.p); gl.deleteProgram(show.p); },
      };
    },
  });
})(window.AURA);
