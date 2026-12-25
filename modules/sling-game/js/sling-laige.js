/* Avalogo läige: valgus liigub üle logo ja peegeldub iga tüki enda pinnalt (kuppel ümaralt, tähed kaldservadelt ja igaüks oma nurga all, tähekesed tahkudelt, puit ja müür tuhmilt).
 * Pinnakujud on failis img/logo-kuju.webp (art/logo/kuju.py). Joonistab WebGL, ainult läike ajal; kui WebGL-i ei ole, jääb logo ilma läiketa.
 * SlingShine.run(el, LOGO, base, sek, algus) -> Promise. algus = performance.now() aeg, millal valgus liikuma hakkab (kõik pannakse varem valmis, et maandumise kaader ei nõksataks). el = .lg, LOGO = tükkide asukohad (js/sling-shell.js). */
(function (root) {
  'use strict';
  var JOUD = 0.66;   // läike tugevus
  var VS = 'attribute vec2 a;uniform vec4 uR,uT;uniform vec2 uS,uO,uA;uniform vec3 uM;varying vec2 vT,vP;void main(){vec2 p=uR.xy+a*uR.zw;vec2 o=uR.xy+uO*uR.zw,d=(p-o)*uM.z;p=o+vec2(d.x*uM.x-d.y*uM.y,d.x*uM.y+d.y*uM.x);vT=(uT.xy+a*uT.zw)/uA;vP=p/uS;gl_Position=vec4(p.x/uS.x*2.-1.,1.-p.y/uS.y*2.,0.,1.);}';
  var FS = 'precision highp float;varying vec2 vT,vP;uniform sampler2D uC,uN;uniform vec4 uL;uniform vec3 uK;uniform vec2 uD;void main(){float al=texture2D(uC,vT).a;if(uL.w>.5){gl_FragColor=vec4(al);return;}' +
    'vec2 t=vec2(vT.x/3.,vT.y);vec3 n=vec3(texture2D(uN,t).r,texture2D(uN,t+vec2(1./3.,0.)).r,texture2D(uN,t+vec2(2./3.,0.)).r);n.xy=(n.xy*255.-128.)/127.;' +
    // koht valguse teel: pinna kalle (tüki enda suunas) ja koht logol
    'float s=dot(n.xy,uD)*2.+vP.x*4.6+vP.y*.8-uL.x;float a=abs(s);float core=exp(-s*s*7.5),line=exp(-pow(s+.66,2.)*90.)*.55,halo=exp(-s*s*1.3);' +
    'float edge=clamp(length(n.xy)*1.25,0.,1.);float g=n.z*uL.y;float I=(core*(.62+.5*edge)+line*(.55+.45*edge))*g+halo*edge*.20*g;I=clamp(I,0.,1.);' +
    // valgel tähel ei paista valge läige: valguse kõrval on pind hetkeks jahedam, siis hakkab hele riba silma
    'float sh=uL.z*g*clamp(halo-core*1.25-line,0.,1.)*.32*(1.-edge*.5);vec3 c=mix(uK,mix(vec3(1.,.97,.86),vec3(1.),uL.z),core*core);float o=I*mix(.62,1.,uL.z)+sh*(1.-I);vec3 m=c*I+vec3(.36,.47,.80)*sh*(1.-I);gl_FragColor=vec4(m,o)*al*' + JOUD + ';}';
  function img(u) { return new Promise(function (y, n) { var i = new Image(); i.onload = function () { y(i); }; i.onerror = n; i.src = u; }); }
  function sh(gl, t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }
  function ss(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
  var gets = null;
  function preload(base) { return gets = gets || Promise.all([img(base + 'img/logo-osad.webp'), img(base + 'img/logo-kuju.webp')]); }
  function run(el, LG, base, sec, at) {
    return preload(base).then(function (im) {
      if (!el.isConnected || el.querySelector('canvas.shine')) return false;
      var cv = document.createElement('canvas'), W = el.offsetWidth, H = el.offsetHeight, D = Math.min(2, root.devicePixelRatio || 1), gl; cv.className = 'shine'; cv.width = Math.round(W * D); cv.height = Math.round(H * D);
      gl = cv.getContext('webgl', { premultipliedAlpha: true, antialias: false, depth: false, stencil: false }); if (!gl) return false;
      var P = gl.createProgram(), U = {}; gl.attachShader(P, sh(gl, gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl, gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); gl.useProgram(P);
      ['uR', 'uT', 'uS', 'uO', 'uA', 'uM', 'uC', 'uN', 'uL', 'uK', 'uD'].forEach(function (k) { U[k] = gl.getUniformLocation(P, k); });
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); var A = gl.getAttribLocation(P, 'a'); gl.enableVertexAttribArray(A); gl.vertexAttribPointer(A, 2, gl.FLOAT, false, 0, 0);
      im.forEach(function (q, i) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (w) { gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE); }); [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(function (f) { gl.texParameteri(gl.TEXTURE_2D, f, gl.LINEAR); }); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, q); });
      gl.uniform1i(U.uC, 0); gl.uniform1i(U.uN, 1); gl.uniform2f(U.uS, LG.w, LG.h); gl.uniform2f(U.uA, LG.aw, LG.ah); gl.enable(gl.BLEND); gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0);
      var pcs = Object.keys(LG.p).map(function (k) {
        var e = el.querySelector('.lp.' + k), o = getComputedStyle(e).transformOrigin.split(' '), n = +k[1] || 0, a = /^a\d/.test(k), l = a || /^k\d/.test(k), an = k === 'two' ? 0.5 : l ? ((n * 0.618 + (a ? 0.3 : 0)) % 1) * 1.15 - 0.4 : k === 'd' ? 0.32 : 0.2;
        return { r: LG.p[k], px: LG.w / W, cs: getComputedStyle(e), ox: parseFloat(o[0]) / e.offsetWidth, oy: parseFloat(o[1]) / e.offsetHeight, d: [Math.cos(an), Math.sin(an)], ph: l ? ((n * 0.382) % 1 - 0.5) * 0.35 : 0, w: a ? 1 : 0, c: a ? [1, 0.93, 0.74] : k === 'd' ? [1, 0.97, 0.72] : [1, 0.8, 0.42] };
      });
      // sädemed seal, kust valgus parajasti läbi käib: kupli laup, kuldne täht, numbri serv
      var tw = [['d', 0.36, 0.56, 1], ['k5', 0.52, 0.2, 0.8], ['two', 0.74, 0.14, 0.9], ['a0', 0.5, 0.1, 0.6]].map(function (q) { var r = LG.p[q[0]], t = document.createElement('em'), x = (r[4] + r[2] * q[1]) / LG.w, y = (r[5] + r[3] * q[2]) / LG.h; t.className = 'tw'; t.style.cssText = 'left:' + x * 100 + '%;top:' + y * 100 + '%;--z:' + q[3]; return { e: t, s: x * 4.6 + y * 0.8 }; });
      el.appendChild(cv); var lw = el.querySelector('.lw'), lwS = lw && getComputedStyle(lw);
      function mat(cs) { var t = cs.transform; if (!t || t === 'none') return null; t = t.slice(t.indexOf('(') + 1).split(',').map(parseFloat); return t.length === 6 ? t : null; }   // maandumise järelvõnge
      return new Promise(function (done) {
        var t0 = 0, dead = false;
        function end() { if (dead) return; dead = true; cv.remove(); tw.forEach(function (t) { t.e.remove(); }); var x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); done(true); }
        function frame(now) {
          if (dead) return; if (!el.isConnected || !el.offsetWidth) { end(); return; } if (at && now < at) { root.requestAnimationFrame(frame); return; } if (!t0) t0 = now; var u = (now - t0) / 1000 / sec; if (u >= 1 || !el.isConnected || !el.offsetWidth) { end(); return; }
          var lm = lwS && mat(lwS), ly = lm ? lm[5] : 0, S = -0.9 + 7.5 * (0.8 * u + 0.2 * ss(0, 1, u)), env = ss(0, 0.06, u) * (1 - ss(0.94, 1, u)); gl.clear(gl.COLOR_BUFFER_BIT);
          pcs.forEach(function (p) {
            var a = (parseFloat(p.cs.rotate) || 0) * Math.PI / 180, z = parseFloat(p.cs.scale) || 1, r = p.r, m = mat(p.cs), mx = 0, my = ly; if (m) { a += Math.atan2(m[1], m[0]); z *= Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])); mx = m[4]; my += m[5]; } gl.uniform4f(U.uR, r[4] + mx * p.px, r[5] + my * p.px, r[2], r[3]); gl.uniform4f(U.uT, r[0], r[1], r[2], r[3]); gl.uniform2f(U.uO, p.ox, p.oy); gl.uniform3f(U.uM, Math.cos(a), Math.sin(a), z); gl.uniform3f(U.uK, p.c[0], p.c[1], p.c[2]); gl.uniform2f(U.uD, p.d[0], p.d[1]);
            gl.uniform4f(U.uL, S + p.ph, env, p.w, 1); gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);   // eesmine tükk katab tagumise läike
            gl.uniform4f(U.uL, S + p.ph, env, p.w, 0); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          });
          tw.forEach(function (t) { if (!t.on && S > t.s - 0.15) { t.on = 1; el.appendChild(t.e); } });
          root.requestAnimationFrame(frame);
        }
        root.requestAnimationFrame(frame);
      });
    }).catch(function () { return false; });
  }
  root.SlingShine = { run: run, preload: preload };
})(typeof window !== 'undefined' ? window : globalThis);
