/* Escena «Mundo Mínimo» (WebGL): un planeta diminuto trazado por rayos en un solo shader.
 * Inspiración: Messenger de abeto (Awwwards Site of the Year 2025), un mundo esférico que se recorre entero.
 * Datos reales: el sol está donde está ahora para ti (hora local + declinación por estación),
 * tu ubicación brilla con un faro, las nubes cubren lo que cubre el cielo hoy y giran con el viento.
 * El giroscopio orbita la cámara alrededor del planeta; el dedo lo hace girar. */
(function (A) {
  'use strict';
  const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
uniform vec2 uRes; uniform float uTime, uCloud, uSeed, uSpin, uNight, uZoom;
uniform vec3 uSun, uHome, uBg0, uBg1, uC1, uC2, uAcc, uOc, uLa, uLa2, uSand; uniform vec2 uCam;
float h31(vec3 p){p=fract(p*.3183099+.1+uSeed);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n3(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return v;}
float fbm3(vec3 p){float v=0.,a=.5;for(int i=0;i<3;i++){v+=a*n3(p);p=p*2.1+vec3(5.1,1.3,7.7);a*=.5;}return v;}
mat3 rotY(float a){float c=cos(a),s=sin(a);return mat3(c,0,-s,0,1,0,s,0,c);}
mat3 rotX(float a){float c=cos(a),s=sin(a);return mat3(1,0,0,0,c,s,0,-s,c);}
float sphere(vec3 ro,vec3 rd,float r){float b=dot(ro,rd),c=dot(ro,ro)-r*r,h=b*b-c;return h<0.?-1.:-b-sqrt(h);}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*uRes)/min(uRes.x,uRes.y);
  // cámara en órbita: el giroscopio inclina, el tiempo y el dedo giran
  mat3 R=rotY(uCam.x)*rotX(uCam.y);
  vec3 ro=R*vec3(0,0,3.2*uZoom), rd=R*normalize(vec3(uv,-1.55));
  vec3 sun=normalize(uSun);
  // fondo: degradado, estrellas y halo del sol
  vec3 col=mix(uBg0,uBg1,smoothstep(-.8,.9,uv.y));
  vec3 sd=floor(rd*220.);float st=h31(sd);col+=vec3(.9,.95,1.)*smoothstep(.995,1.,st)*(.6+.4*sin(uTime*2.+st*50.));
  float sg=max(dot(rd,sun),0.);col+=uAcc*pow(sg,60.)*1.2+uAcc*pow(sg,6.)*.12;
  mat3 spin=rotY(uSpin);
  float t=sphere(ro,rd,1.);
  // atmósfera (brillo en el limbo)
  float b=dot(ro,rd),dmin=length(ro-rd*b);
  float rim=smoothstep(1.075,1.,dmin)*smoothstep(.985,1.005,dmin);
  if(t>0.){
    vec3 p=ro+rd*t, nW=normalize(p), q=spin*nW;      // q: punto en el marco del planeta (gira)
    float e=fbm(q*1.9);
    float land=smoothstep(.535,.545,e), hgt=clamp((e-.535)*4.5,0.,1.);
    // relieve: perturba la normal con el gradiente del ruido
    vec3 eps=vec3(.01,0,0);
    vec3 g=vec3(fbm(q*1.9+eps.xyy)-e,fbm(q*1.9+eps.yxy)-e,fbm(q*1.9+eps.yyx)-e)/.01;
    vec3 n=normalize(nW-(g-dot(g,nW)*nW)*.12*land);
    float lat=abs(q.y);
    // estilo juguete: colores saturados de la paleta y aguas someras turquesa junto a la costa
    vec3 ocean=mix(uOc*.35,uOc*.95,smoothstep(.38,.535,e));
    ocean=mix(ocean,uOc+vec3(.15,.25,.2),smoothstep(.51,.535,e)*.6);
    vec3 ground=mix(mix(uLa,uLa2,smoothstep(.0,.55,hgt)),vec3(.97),smoothstep(.72,.9,hgt+lat*.35));
    ground=mix(uSand,ground,smoothstep(.0,.06,hgt));
    vec3 alb=mix(ocean,ground,land);
    alb=mix(alb,vec3(.92,.95,1.),smoothstep(.78,.9,lat));           // casquetes polares
    float dl=dot(n,sun), day=smoothstep(-.08,.25,dl);
    float lit=smoothstep(-.05,.6,dl);                                // terminador suave, look de maqueta
    vec3 c=alb*(.05+1.1*lit)+uC1*.05*(1.-day);
    float spec=pow(max(dot(reflect(-sun,nW),-rd),0.),40.)*(1.-land);
    c+=uAcc*spec*.9*day;
    // luces de ciudades en el lado nocturno
    float city=smoothstep(.7,.95,n3(q*70.))*smoothstep(.45,.7,n3(q*6.))*land*(1.-hgt)*smoothstep(.1,-.2,dl);
    c+=uAcc*city*1.6*uNight;
    // nubes reales: cobertura de hoy, deriva con el viento
    vec3 cq=rotY(uTime*.02)*q;
    float cn=fbm3(cq*4.6+vec3(0,uTime*.01,0))+.25*n3(cq*16.);
    float cl=smoothstep(1.02-uCloud*.6,1.1-uCloud*.6,cn);
    c=mix(c,vec3(1.)*(.06+1.05*max(dot(nW,sun),0.)),cl*.8);
    // tu casa: faro que late
    vec3 home=normalize(uHome);float hd=length(q-home);
    float ring=smoothstep(.02,.0,abs(hd-.05-.05*fract(uTime*.6)))*(1.-fract(uTime*.6));
    c+=uAcc*(smoothstep(.028,.0,hd)*2.+ring*1.4);
    // terminador con un filo cálido
    c+=uAcc*.18*smoothstep(.18,.0,abs(dl))*(1.-cl);
    // fresnel atmosférico
    float fr=pow(1.-max(dot(nW,-rd),0.),3.);
    c+=mix(vec3(.35,.6,1.),uC2,.35)*fr*(.15+.7*max(dot(nW,sun)+.3,0.));
    col=c;
  }
  col+=mix(vec3(.35,.6,1.),uC2,.35)*rim*(.15+.8*max(dot(normalize(ro-rd*b),sun)+.2,0.));
  vec2 vig=vUv-.5;col*=1.-.6*dot(vig,vig);
  col=1.-exp(-col*1.3);
  col+=(h31(vec3(gl_FragCoord.xy,uTime))-.5)/255.;
  gl_FragColor=vec4(col,1.);
}`;

  const DEG = Math.PI / 180;
  const vec = (lat, lon) => [Math.cos(lat * DEG) * Math.sin(lon * DEG), Math.sin(lat * DEG), Math.cos(lat * DEG) * Math.cos(lon * DEG)];

  A.Scenes.register('planet', {
    kind: 'webgl',
    sensor: 'orbit', ownStyle: true,
    controls: [
      { key: 'orbit', label: 'Órbita con el giroscopio', min: 0, max: 2, step: 0.05, def: 1 },
      { key: 'zoom', label: 'Distancia', min: 0.75, max: 1.6, step: 0.02, def: 1.12 },
      { key: 'spin', label: 'Rotación', min: 0, max: 3, step: 0.05, def: 1 },
    ],
    create(canvas, env) {
      const gl = A.GL.context(canvas), quad = A.GL.quad(gl), prog = A.GL.program(gl, A.GL.QUAD_VS, FS).use();
      const u = prog.u, pal = env.palette, Pm = env.params, cfg = env.cfg, sky = Pm.sky || {}, geo = Pm.geo || { lat: 19.4, lon: -99.1 };
      for (const [k, v] of [['uBg0', pal.bg0], ['uBg1', pal.bg1], ['uC1', pal.c1], ['uC2', pal.c2], ['uAcc', pal.accent]]) gl.uniform3fv(u[k], A.GL.rgb(v));
      gl.uniform1f(u.uCloud, Math.max(0.05, Pm.cloud != null ? Pm.cloud : 0.4));
      // colores de juguete derivados de la paleta: saturados y luminosos
      // biomas con color natural vivo, teñidos un 30 % por la paleta de la edición (identidad sin perder lectura)
      const tint = (base, hex, k = 0.3) => { const c = A.GL.rgb(hex), m = Math.max(...c, 0.05); return base.map((v, i) => v * (1 - k) + c[i] / m * v * 1.2 * k); };
      gl.uniform3fv(u.uOc, tint([0.06, 0.32, 0.78], pal.c1));
      gl.uniform3fv(u.uLa, tint([0.22, 0.58, 0.24], pal.c2));
      gl.uniform3fv(u.uLa2, tint([0.62, 0.48, 0.32], pal.accent));
      gl.uniform3fv(u.uSand, tint([0.93, 0.83, 0.6], pal.accent, 0.2));
      gl.uniform1f(u.uSeed, (env.spec.seed % 997) / 997);
      gl.uniform1f(u.uNight, 0.6 + Pm.stars * 0.8);
      // El planeta usa tu longitud como origen: tu casa mira a la cámara al empezar.
      gl.uniform3fv(u.uHome, vec(geo.lat, 0));
      const hour = sky.hour != null ? sky.hour : 12, doy = sky.doy || 172;
      const decl = 23.44 * Math.sin(2 * Math.PI * (doy - 81) / 365);
      const sunLon = -(hour - 12) * 15;                 // punto subsolar relativo a tu meridiano
      const sunBase = vec(decl, sunLon);
      let W = 1, H = 1, t = 0, spin = -0.35, drag = 0, lastX = null;

      return {
        resize(w, h) { W = w; H = h; gl.viewport(0, 0, w, h); gl.uniform2f(u.uRes, w, h); },
        frame(_t, dt) {
          t += dt / 1000;
          const S = env.sensors, p = env.pointer;
          if (p.active) { if (lastX != null) drag += (p.x - lastX) / W * 4; lastX = p.x; } else lastX = null;
          drag *= 0.96;
          spin += (dt / 1000) * 0.05 * cfg.spin * Pm.speed * env.live.speed + drag * 0.05;
          // el sol gira con el planeta para que el día y la noche sean los reales en tu casa
          const c = Math.cos(-spin), s = Math.sin(-spin);
          gl.uniform3f(u.uSun, sunBase[0] * c + sunBase[2] * s, sunBase[1], -sunBase[0] * s + sunBase[2] * c);
          gl.uniform1f(u.uSpin, spin);
          // la cámara se coloca entre tu casa y el sol: siempre se ve la línea del día y la noche
          const sx = sunBase[0] * c + sunBase[2] * s, sz = -sunBase[0] * s + sunBase[2] * c;
          gl.uniform2f(u.uCam, Math.atan2(sx, sz) - 1.05 - S.tilt.x * 0.9 * cfg.orbit, -0.25 - geo.lat * DEG * 0.5 + S.tilt.y * 0.6 * cfg.orbit);
          gl.uniform1f(u.uZoom, cfg.zoom);
          gl.uniform1f(u.uTime, t * (0.6 + (Pm.wind.strength || 0)));
          quad.draw(prog);
        },
        dispose() { quad.dispose(); gl.deleteProgram(prog.p); },
      };
    },
  });
})(window.AURA);
