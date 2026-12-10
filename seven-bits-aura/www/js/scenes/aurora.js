/* Escena «Aurora» (WebGL): cortinas de luz por fbm, nebulosa, estrellas titilantes,
 * luna con la fase REAL del día y bruma si hay nubes. Todo en un solo fragment shader. */
(function (A) {
  'use strict';
  const { hexToRgb } = A.util;

  const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const FRAG = `
precision highp float;
uniform vec2 uRes; uniform float uTime, uStars, uFog, uGlow, uMoon, uTurb;
uniform vec3 uBg0, uBg1, uC1, uC2, uAcc; uniform vec3 uPtr; uniform vec2 uWind;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<5;i++){v+=a*n2(p);p=m*p;a*=.5;}return v;}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*uRes)/uRes.y;
  float t=uTime;
  vec3 col=mix(uBg0,uBg1,smoothstep(-.7,.9,uv.y));
  // nebulosa
  float neb=fbm(uv*1.4+vec2(t*.01,-t*.006)+fbm(uv*2.3-t*.004));
  col+=uAcc*pow(neb,3.)*.35+uC2*pow(fbm(uv*3.1+7.),4.)*.25;
  // estrellas
  vec2 g=uv*vec2(90.);vec2 id=floor(g);float s=h21(id);
  float star=smoothstep(.985,1.,s)*(.5+.5*sin(t*(2.+s*6.)+s*40.));
  float d=length(fract(g)-.5);col+=vec3(1.)*star*smoothstep(.5,0.,d)*uStars*1.6;
  // luna con fase real
  vec2 mp=uv-vec2(.36*uRes.x/uRes.y,.36);float md=length(mp);
  float disc=smoothstep(.075,.07,md);
  float shadow=smoothstep(.075,.07,length(mp-vec2(uMoon*.16,0.)));
  float lit=disc*(1.-shadow*.94);
  col+=vec3(1.,.97,.9)*lit*uStars*.9+uC2*smoothstep(.4,.0,md)*.06*uStars;
  // cortinas de aurora
  vec3 aur=vec3(0.);
  for(int i=0;i<4;i++){
    float fi=float(i);
    vec2 q=vec2(uv.x*1.2+uWind.x*t*.02*(fi+1.)+fi*3.1,t*.05+fi);
    float curtain=fbm(q)*uTurb;
    float y=.05+.32*curtain-.1*fi+.05*sin(uv.x*2.+t*.2+fi);
    float band=exp(-pow((uv.y-y)*(5.5+fi),2.));
    float streak=pow(fbm(vec2(uv.x*16.+curtain*6.,uv.y*1.5-t*.35)),2.2);
    float up=smoothstep(y-.02,y+.3,uv.y)*(1.-smoothstep(y+.05,y+.55,uv.y));
    vec3 c=mix(uC1,uC2,fi/3.);c=mix(c,uAcc,streak*.35);
    aur+=c*(band*(.35+1.6*streak)+up*streak*streak*.9);
  }
  // el dedo enciende la aurora
  float pd=length(uv-uPtr.xy);aur*=1.+uPtr.z*1.2*smoothstep(.45,0.,pd);
  col+=aur*uGlow*.42;
  // bruma
  float fog=fbm(uv*1.8+vec2(t*.03,0.));col=mix(col,uBg1*1.8+.04,uFog*smoothstep(.2,.9,fog)*.75);
  // viñeta + tone mapping filmico (evita saturar a color plano)
  col*=1.-.55*dot(uv*.85,uv*.85);
  col=1.-exp(-col*1.35);
  col+=(h21(gl_FragCoord.xy+t)-.5)/255.;
  gl_FragColor=vec4(pow(max(col,0.),vec3(.92)),1.);
}`;

  A.Scenes.register('aurora', {
    kind: 'webgl',
    create(canvas, env) {
      const gl = canvas.getContext('webgl', { antialias: false, preserveDrawingBuffer: true, premultipliedAlpha: false });
      if (!gl) throw new Error('WebGL no disponible');
      const sh = (type, src) => {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        return s;
      };
      const prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, 'p');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      const U = {};
      ['uRes', 'uTime', 'uStars', 'uFog', 'uGlow', 'uMoon', 'uTurb', 'uBg0', 'uBg1', 'uC1', 'uC2', 'uAcc', 'uPtr', 'uWind']
        .forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });
      const v3 = (hex) => hexToRgb(hex).map((c) => c / 255);
      const pal = env.palette, P = env.params;
      gl.uniform3fv(U.uBg0, v3(pal.bg0)); gl.uniform3fv(U.uBg1, v3(pal.bg1));
      gl.uniform3fv(U.uC1, v3(pal.c1)); gl.uniform3fv(U.uC2, v3(pal.c2)); gl.uniform3fv(U.uAcc, v3(pal.accent));
      gl.uniform1f(U.uStars, Math.max(0.25, P.stars)); gl.uniform1f(U.uFog, P.fog);
      gl.uniform1f(U.uMoon, P.moon); gl.uniform1f(U.uTurb, 0.8 + P.turbulence * 0.35);
      gl.uniform2f(U.uWind, P.wind.x * (0.3 + P.wind.strength), P.wind.y);
      let W = 1, H = 1, clockT = env.rng.float(0, 500), ptrGlow = 0;

      return {
        resize(w, h) { W = w; H = h; gl.viewport(0, 0, w, h); gl.uniform2f(U.uRes, w, h); },
        frame(t, dt) {
          clockT += dt / 1000 * P.speed * env.live.speed;
          const p = env.pointer;
          ptrGlow += ((p.active ? 1 : 0) - ptrGlow) * 0.08;
          gl.uniform3f(U.uPtr, (p.x - W / 2) / H, (H - p.y - H / 2) / H, ptrGlow);
          gl.uniform1f(U.uTime, clockT);
          gl.uniform1f(U.uGlow, P.glow * env.live.intensity * 1.1);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        },
        dispose() { gl.deleteBuffer(buf); gl.deleteProgram(prog); },
      };
    },
  });
})(window.AURA);
