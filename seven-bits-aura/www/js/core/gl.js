/* AURA · Utilidades WebGL compartidas por las escenas de GPU.
 * WebGL 1 a propósito: es lo que mejor soportan los WebView de Android de gama media. */
(function (A) {
  'use strict';

  function context(canvas) {
    const opts = { antialias: false, preserveDrawingBuffer: true, premultipliedAlpha: false, alpha: false, powerPreference: 'high-performance' };
    const gl = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts);
    if (!gl) throw new Error('WebGL no disponible');
    return gl;
  }

  function program(gl, vs, fs) {
    const sh = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + '\n' + src.slice(0, 200));
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); u[info.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, info.name); }
    return { p, u, use() { gl.useProgram(p); return this; } };
  }

  /** Triángulo que cubre la pantalla; atributo `p` en el vértice. */
  const QUAD_VS = 'attribute vec2 p;varying vec2 vUv;void main(){vUv=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  function quad(gl) {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    return {
      draw(prog) {
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        const loc = gl.getAttribLocation(prog.p, 'p');
        gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
      dispose() { gl.deleteBuffer(b); },
    };
  }

  /** Detecta el mejor formato flotante renderizable (half float en móviles, float en escritorio). */
  function floatFormat(gl) {
    const tryType = (type, linearExt) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 4, 4, 0, gl.RGBA, type, null);
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteTexture(t);
      return ok ? { type, linear: !!gl.getExtension(linearExt) } : null;
    };
    const hf = gl.getExtension('OES_texture_half_float');
    gl.getExtension('EXT_color_buffer_half_float');
    const r = hf && tryType(hf.HALF_FLOAT_OES, 'OES_texture_half_float_linear');
    if (r) return r;
    if (gl.getExtension('OES_texture_float')) { gl.getExtension('WEBGL_color_buffer_float'); const f = tryType(gl.FLOAT, 'OES_texture_float_linear'); if (f) return f; }
    return { type: gl.UNSIGNED_BYTE, linear: true, lowp: true };
  }

  function target(gl, w, h, fmt, filter) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    const f = filter === 'nearest' || !fmt.linear ? gl.NEAREST : gl.LINEAR;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, fmt.type, null);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return {
      tex, fbo, w, h,
      bind(unit) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); return unit; },
      dispose() { gl.deleteTexture(tex); gl.deleteFramebuffer(fbo); },
    };
  }

  /** Par ping-pong para simulaciones. */
  function doubleTarget(gl, w, h, fmt, filter) {
    let a = target(gl, w, h, fmt, filter), b = target(gl, w, h, fmt, filter);
    return {
      get read() { return a; }, get write() { return b; }, w, h,
      swap() { const t = a; a = b; b = t; },
      dispose() { a.dispose(); b.dispose(); },
    };
  }

  const rgb = (hex) => A.util.hexToRgb(hex).map((c) => c / 255);

  A.GL = { context, program, quad, QUAD_VS, floatFormat, target, doubleTarget, rgb };
})(window.AURA);
