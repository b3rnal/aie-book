/* Escena «Cielo Vivo» (WebGL): nubes volumétricas trazadas por rayos con los datos reales de hoy.
 * Inspiración: «Cumulus» de MORAKANA (Oro del Lumen Prize 2025), que convierte datos reales de nubes en obra.
 * Aquí la cobertura es la que reporta el clima, el viento las arrastra en su dirección real
 * y el sol está a la altura que tiene ahora sobre tu ciudad (amanecer, cenit, ocaso, noche con luna).
 * El giroscopio es tu mirada: inclinas el teléfono y miras otra parte del cielo; las montañas dan profundidad. */
(function (A) {
  'use strict';
  const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
uniform vec2 uRes, uLook, uWind; uniform float uTime, uCover, uSunEl, uSunAz, uRain, uSteps, uSeed, uMoon;
uniform vec3 uBg0, uBg1, uC1, uC2, uAcc;
float h31(vec3 p){p=fract(p*.3183099+.1+uSeed);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float n2(vec2 p){return n3(vec3(p,0.));}
float cloud(vec3 p){
  vec3 q=p*.72+vec3(uWind.x,0.,uWind.y)*uTime*.06;
  float f=.5*n3(q)+.25*n3(q*2.02+3.1)+.125*n3(q*4.1+7.3)+.0625*n3(q*8.3);
  float hgt=clamp((p.y-1.)/1.1,0.,1.);
  f*=smoothstep(0.,.25,hgt)*smoothstep(1.,.6,hgt);   // base plana, cima redondeada
  return clamp((f-(.6-uCover*.36))*5.5,0.,1.);
}
vec3 SUN, MOON; float DAY, DUSK; vec3 HOR;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}   // ruido de gradiente intercalado
/** Cielo + nubes + montañas para una dirección. Se usa dos veces: cielo directo y su reflejo en el lago. */
vec3 skyCol(vec3 rd, float jit){
  vec3 zen=mix(uBg0*1.2,mix(uC1*.5,vec3(.1,.3,.78),.7),DAY);
  HOR=mix(uBg1*1.6,mix(vec3(.55,.72,.95),uAcc*1.2+vec3(.25,.08,0.),DUSK*.85),DAY);
  vec3 sky=mix(HOR,zen,pow(max(rd.y,0.),.55));
  sky+=(uAcc+vec3(.3,.1,0.))*DUSK*.6*pow(max(dot(rd,normalize(vec3(SUN.x,0.,SUN.z))),0.),3.)*(1.-max(rd.y,0.));
  float sd=max(dot(rd,SUN),0.);
  sky+=vec3(1.,.95,.85)*smoothstep(.9994,.9998,sd)*DAY*2.+(uAcc*.6+vec3(.5,.3,.1)*DUSK)*(pow(sd,12.)*.5+pow(sd,3.)*.18)*DAY;
  float st=h31(floor(rd*260.));
  sky+=vec3(1.)*smoothstep(.996,1.,st)*(1.-DAY)*smoothstep(0.,.2,rd.y);
  sky+=vec3(.95,.93,.85)*smoothstep(.9990,.9994,dot(rd,MOON))*(1.-DAY)*(.4+uMoon);
  vec3 col=sky;
  if(rd.y>.01){
    float t0=1./rd.y, t1=2.1/rd.y, dt=(t1-t0)/uSteps;
    float trans=1.; vec3 acc=vec3(0.);
    vec3 lightCol=mix(uC2*.35+vec3(.25,.27,.35)*(uMoon+.2),mix(vec3(1.25,1.18,1.08),uAcc*1.6+vec3(.5,.2,0.),DUSK*.8),DAY);
    vec3 ambient=mix(uBg1*1.1,mix(vec3(.38,.46,.62),uC1*.5,.3),DAY)*(1.-uRain*.5)*.8*mix(1.,.5,DUSK);
    vec3 L=DAY>.1?SUN:MOON;
    float tt=t0+dt*jit;
    for(int i=0;i<40;i++){
      if(float(i)>=uSteps||trans<.03||tt>14.)break;
      vec3 p=rd*tt; float d=cloud(p);
      if(d>.01){
        float sh=cloud(p+L*.35);                       // auto-sombra hacia la luz
        float fw=max(dot(rd,L),0.);
        float lum=exp(-sh*2.6)*(.55+.45*pow(fw,4.))+pow(fw,12.)*(1.-d)*1.4;   // borde plateado a contraluz
        vec3 c=ambient*(1.-d*.4)+lightCol*lum*1.25;
        float a=d*dt*1.6; acc+=trans*a*c; trans*=1.-a;
      }
      tt+=dt;
    }
    col=mix(col,acc+col*trans,smoothstep(.01,.12,rd.y));
  }
  // montañas lejanas en capas (profundidad con la mirada)
  for(int k=0;k<3;k++){
    float fk=float(k), ang=atan(rd.x,-rd.z)*(1.4+fk*.6)+fk*7.;
    float ridge=.012+.045/(1.+fk)*(n2(vec2(ang*2.,fk*3.))+.5*n2(vec2(ang*6.,fk)));
    float m=smoothstep(ridge+.002,ridge-.002,rd.y-fk*.008);
    vec3 mc=mix(uBg0,mix(HOR,sky,.3)*.55,(2.-fk)/3.*.6)*mix(.35,1.,DAY*.6);
    col=mix(col,mc,m);
  }
  return col;
}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*uRes)/uRes.y;
  float yaw=uLook.x, pitch=.12+uLook.y;
  vec3 fw=normalize(vec3(sin(yaw),sin(pitch),-cos(yaw)*cos(pitch)));
  vec3 rt=normalize(cross(fw,vec3(0,1,0))), up=cross(rt,fw);
  vec3 rd=normalize(fw+uv.x*rt*1.1+(uv.y+.18)*up*1.1);
  SUN=normalize(vec3(sin(uSunAz)*cos(uSunEl),sin(uSunEl),-cos(uSunAz)*cos(uSunEl)));
  DAY=smoothstep(-.12,.15,SUN.y); DUSK=smoothstep(.45,.0,abs(SUN.y-.05));
  MOON=normalize(vec3(-SUN.x,max(.25,-SUN.y),-SUN.z));
  float jit=ign(gl_FragCoord.xy+mod(uTime*60.,64.)*5.588);
  vec3 col;
  if(rd.y>=0.) col=skyCol(rd,jit);
  else {
    // lago: refleja el cielo con ondas que corren con el viento
    vec2 wp=rd.xz/max(-rd.y,.004);
    float w1=n2(wp*1.3+uWind*uTime*.4), w2=n2(wp*3.1-uWind.yx*uTime*.7+5.);
    vec2 nrm=(vec2(w1,w2)-.5)*(.05+uRain*.08)*smoothstep(.0,.15,-rd.y+.02);
    vec3 r=normalize(vec3(rd.x+nrm.x,-rd.y+abs(nrm.y)*.3,rd.z+nrm.y));
    float fres=.25+.75*pow(1.-max(-rd.y,0.),5.);
    vec3 deep=mix(uBg0*.6,uC1*.18,DAY);
    col=mix(deep,skyCol(r,jit)*.92,fres);
    col+=vec3(1.,.9,.75)*pow(max(dot(r,SUN),0.),300.)*DAY*1.5;      // camino de luz del sol sobre el agua
  }
  col=mix(col,col*.55+uBg1*.2,uRain*.5);
  float rs=step(.97,h31(vec3(floor(uv.x*140.+uv.y*14.),floor(uv.y*6.+uTime*14.),1.)))*uRain*.25;
  col+=vec3(.7,.8,1.)*rs;
  vec2 q=vUv-.5;col*=1.-.45*dot(q,q);
  col=1.-exp(-col*1.35);
  col+=(h31(vec3(gl_FragCoord.xy,uTime*3.))-.5)/255.;
  gl_FragColor=vec4(col,1.);
}`;

  const DEG = Math.PI / 180;
  /** Altura y azimut del sol a partir de la hora local, amanecer, ocaso y latitud. */
  function sunPos(sky, geo) {
    const h = sky.hour != null ? sky.hour : 12, sr = sky.sunrise || 6.8, ss = sky.sunset || 18.6;
    const doy = sky.doy || 172, decl = 23.44 * Math.sin(2 * Math.PI * (doy - 81) / 365);
    const maxEl = (90 - Math.abs((geo ? geo.lat : 19) - decl)) * DEG;
    const len = ss - sr, f = (h - sr) / len;
    const el = f >= 0 && f <= 1 ? Math.sin(Math.PI * f) * maxEl : -Math.sin(Math.PI * Math.min(1, (f < 0 ? -f : f - 1) * len / (24 - len))) * 0.6;
    const az = (f - 0.5) * Math.PI * 0.9;               // de este (-) a oeste (+)
    return { el, az };
  }

  A.Scenes.register('clouds', {
    kind: 'webgl',
    sensor: 'look', ownStyle: true, resScale: 0.6,
    controls: [
      { key: 'look', label: 'Mirar con el giroscopio', min: 0, max: 2, step: 0.05, def: 1 },
      { key: 'detail', label: 'Detalle de nubes', min: 0.5, max: 1.6, step: 0.05, def: 1 },
      { key: 'cover', label: 'Nubosidad (0 = la real)', min: 0, max: 1, step: 0.05, def: 0 },
    ],
    create(canvas, env) {
      const gl = A.GL.context(canvas), quad = A.GL.quad(gl), prog = A.GL.program(gl, A.GL.QUAD_VS, FS).use();
      const u = prog.u, pal = env.palette, Pm = env.params, cfg = env.cfg;
      for (const [k, v] of [['uBg0', pal.bg0], ['uBg1', pal.bg1], ['uC1', pal.c1], ['uC2', pal.c2], ['uAcc', pal.accent]]) gl.uniform3fv(u[k], A.GL.rgb(v));
      const s = sunPos(Pm.sky || {}, Pm.geo);
      gl.uniform1f(u.uSunEl, s.el); gl.uniform1f(u.uSunAz, s.az);
      gl.uniform1f(u.uSeed, (env.spec.seed % 991) / 991);
      gl.uniform1f(u.uMoon, Pm.moon || 0.5);
      gl.uniform1f(u.uRain, Pm.precip.type === 'rain' ? 0.4 + Pm.precip.intensity * 0.6 : 0);
      const wk = 0.6 + Pm.wind.strength * 2.2;
      gl.uniform2f(u.uWind, Pm.wind.x * wk, Pm.wind.y * wk);
      let W = 1, H = 1, t = 0, yaw = 0, drag = 0, lastX = null;
      return {
        resize(w, h) { W = w; H = h; gl.viewport(0, 0, w, h); gl.uniform2f(u.uRes, w, h); },
        frame(_t, dt) {
          t += dt / 1000 * Math.max(0.4, Pm.speed * env.live.speed);
          const S = env.sensors, p = env.pointer;
          if (p.active) { if (lastX != null) drag += (p.x - lastX) / W * 2.5; lastX = p.x; } else lastX = null;
          yaw += drag * 0.08; drag *= 0.93;
          const real = Pm.cloud != null ? Pm.cloud : 0.4;
          gl.uniform1f(u.uCover, Math.min(1, Math.max(0.08, cfg.cover > 0 ? cfg.cover : real)));
          gl.uniform1f(u.uSteps, Math.round(Math.min(40, Math.max(12, 24 * cfg.detail * (env.live.density > 1 ? 1.1 : 1)))));
          gl.uniform2f(u.uLook, yaw + s.az * 0.85 + S.tilt.x * 0.8 * cfg.look, -S.tilt.y * 0.45 * cfg.look);
          gl.uniform1f(u.uTime, t);
          quad.draw(prog);
        },
        dispose() { quad.dispose(); gl.deleteProgram(prog.p); },
      };
    },
  });
})(window.AURA);
