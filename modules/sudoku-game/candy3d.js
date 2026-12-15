/**
 * AdModules.Candy3D — ruumilised kommid, mida valgustab kursor.
 * Pildifailis on iga kommi kohta (rida 6 = tühi paberalus) 6 ruutu: värv; pinna suund ja karedus; varjudega valgustus 8 küljelt ja ülalt; kuju, hämarus, metall.
 * Siin liidetakse need kursori suuna järgi kokku ja lisatakse läige. Üks varjatud WebGL-lõuend joonistab, kommid lehel on tavalised <canvas>-id.
 *
 *   const c = Candy3D.create({ root, atlas, brand: { coat: '#FFD34E', ink: '#123', mark: '<circle …>', print: false } });
 *   c.html(id) → '<canvas data-candy="id">', c.touch() pärast DOM-i muutmist, c.destroy()
 */
(function (window) {
  'use strict';
  const AdModules = (window.AdModules = window.AdModules || {});
  const COLS = 8, TILT = 0.5;
  const VS = '#version 300 es\nin vec2 p;out vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0,1);}';
  const FS = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D A,B;uniform float row,power,print;uniform vec3 wa,wb,wc,L;uniform vec3 coat,ink;uniform int brand;
vec3 T(float c){vec2 q=clamp(vec2(uv.x,1.-uv.y),.006,.994);vec2 k=vec2(6.,7.);vec2 s=vec2(c+q.x,row+q.y)/k;vec2 d=vec2(dFdx(uv.x),dFdy(uv.y))/k;return textureGrad(A,s,vec2(d.x,0),vec2(0,-d.y)).rgb;}
float D(float nh,float r){float a=r*r;a=a*a;float k=nh*nh*(a-1.)+1.;return a/(3.14159*k*k);}
// stuudio: suur aken üleval, kitsas riba vasakul, soe põrand
float soft(float x,float a,float b,float s){return smoothstep(a-s,a+s,x)*(1.-smoothstep(b-s,b+s,x));}
vec3 env(vec3 r,float ro){float s=.05+ro*.55;float w=soft(r.x,-.62,.30,s)*soft(r.y,.34,.80,s);float bar=1.-.55*soft(r.x,-.19,-.13,s*.25)*(1.-ro*2.);float strip=soft(r.x,.62,.84,s)*soft(r.y,-.5,.5,s);
 return vec3(1.,.99,.96)*w*bar*1.9+vec3(.82,.90,1.)*strip*.75+mix(vec3(.22,.15,.11),vec3(.34,.36,.40),smoothstep(-.6,.8,r.y))*.55;}
void main(){
 vec3 m=T(5.);float cov=m.r,ao=m.g*m.g,me=m.b;vec3 i1=T(2.),i2=T(3.),i3=T(4.);float irr=dot(i1*i1,wa)+dot(i2*i2,wb)+dot(i3*i3,wc);
 float sh=smoothstep(.04,1.,1.-irr/mix(.612,1.,wc.z));vec2 ed=min(uv,1.-uv);float shadow=clamp(sh*.62+max(0.,.9-ao)*.5,0.,.8)*(1.-cov)*smoothstep(.005,.10,min(ed.x,ed.y));
 vec3 al=pow(T(0.),vec3(2.2)),g=T(1.);vec2 nn=(g.xy-.5)*2.;float ro=g.z;float up=0.;
 if(brand==1){vec2 s=vec2((uv.x*2.-1.)*1.27,((uv.y*2.-1.)*1.27+.33-.645*sin(.5))/cos(.5));vec2 q=s/1.42+.5;float e=.011;
  vec4 c=texture(B,vec2(q.x,1.-q.y));float hx=texture(B,vec2(q.x+e,1.-q.y)).a-texture(B,vec2(q.x-e,1.-q.y)).a,hy=texture(B,vec2(q.x,1.-q.y-e)).a-texture(B,vec2(q.x,1.-q.y+e)).a;
  float in1=1.-smoothstep(.735,.765,length(s));vec3 body=vec3(.105,.040,.018);al=mix(body,mix(coat,c.rgb/max(c.a,.01),c.a*.97),in1);nn-=vec2(hx,hy)*.36*in1;ro=mix(.21,.30,in1);up=in1;}if(me<.5&&ro<.34)ro*=.80;
 vec3 N=vec3(nn,sqrt(max(1.-dot(nn,nn),.03)));N=normalize(N);vec3 V=vec3(0,0,1),H=normalize(L+V);float nh=max(dot(N,H),0.),nv=max(N.z,.05),nl=max(dot(N,L),0.);
 float vis=smoothstep(.02,.35,irr);float F=.045+.955*pow(1.-max(dot(H,V),0.),5.),Fr=.045+.75*pow(1.-nv,5.)*(1.-ro);
 vec3 key=vec3(1.,.955,.88)*power;
 float tint=dot(al,vec3(.4,.5,.1));vec3 sss=al*al*(1.-me)*(1.-irr)*.66*tint*(1.-up);                       // hele šokolaad ja vaarikas kumavad seest
 vec3 dif=al*(1.-me*.8)*(irr*key*1.22+ao*vec3(.40,.41,.44)+ (1.-ao)*al*.12)+sss*key;
 float sp=min(D(nh,max(ro,.15))*F*.62,5.5)+D(nh,max(ro*2.1,.42))*F*.62*(1.-up*.7);                                 // terav helk ja lai kuma
 vec3 R=reflect(-V,N);R=vec3(R.x-L.x*.10,R.y-L.y*.10,R.z);vec3 spec=sp*vis*nl*key*2.1+env(R,ro)*Fr*(.35+.65*ao)*1.9*(1.-ro*.8);
 spec=mix(spec,(env(R,ro)*1.25*ao+sp*vis*key*13.)*al,me);
 spec*=1.-up*.62;vec3 c=dif+spec;vec3 flat_=c*.92/(1.+c*.12);c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);c=mix(c,flat_,up);c=pow(clamp(c,0.,1.),vec3(1./2.2));
 float a=cov+shadow;o=vec4(c*cov+vec3(.20,.10,.07)*shadow,a);}`;

  const hex = function (h) { return [1, 3, 5].map(function (i) { return Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2); }); };

  function create(opts) {
    const gc = document.createElement('canvas'), gl = gc.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });
    if (!gl) return null;
    function sh(t, s) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) { console.warn('Candy3D', gl.getShaderInfoLog(x)); return null; } return x; }
    const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
    if (!vs || !fs) return null;
    const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {}; ['A', 'B', 'row', 'power', 'wa', 'wb', 'wc', 'L', 'coat', 'ink', 'brand'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
    gl.uniform1i(U.A, 0); gl.uniform1i(U.B, 1); gl.uniform3fv(U.coat, hex(opts.brand.coat));

    const root = opts.root, calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const light = { x: null, y: null, tx: 0, ty: 0 }; let last = -1e9, ready = false, dead = false, raf = 0, dirty = true, box = null, boxAt = -1e9, prev = 0;

    function texture(unit, src, mip) {
      gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, unit === 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (mip) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, mip);
    }
    function load(src) { return new Promise(function (ok, no) { const i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = src; }); }
    const markSrc = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 84 84" width="512" height="512">' + opts.brand.mark + '</svg>');
    Promise.all([load(opts.atlas), load(markSrc)]).then(function (im) {
      if (dead) return;
      texture(0, im[0], 4);
      const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.drawImage(im[1], 0, 0, 512, 512);
      // värvid lineaarseks, et märk saaks sama valgustuse kui glasuur
      const d = x.getImageData(0, 0, 512, 512); for (let i = 0; i < d.data.length; i += 1) if (i % 4 !== 3) d.data[i] = Math.pow(d.data[i] / 255, 2.2) * 255; x.putImageData(d, 0, 0);
      texture(1, c, 0); ready = true; wake();
    }).catch(function () { if (typeof opts.onFail === 'function') opts.onFail(); });

    function aim(x, y) { light.tx = x; light.ty = y; last = performance.now(); wake(); }
    function onMove(e) { aim(e.clientX, e.clientY); }
    function onTilt(e) {
      if (e.gamma === null || e.beta === null) return;
      const r = root.getBoundingClientRect(); aim(r.left + r.width * (0.5 + e.gamma / 50), r.top + r.height * (0.5 + (e.beta - 45) / 50));
    }
    const onBox = function () { box = null; dirty = true; wake(); };
    window.addEventListener('pointermove', onMove, { passive: true }); window.addEventListener('pointerdown', onMove, { passive: true });
    window.addEventListener('resize', onBox); window.addEventListener('deviceorientation', onTilt);
    const mo = new MutationObserver(onBox); mo.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });

    function wake() { if (!raf && !dead) raf = requestAnimationFrame(frame); }
    function draw(list) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2); let S = 0;
      list.forEach(function (n) { S = Math.max(S, n.w); }); S = Math.min(320, Math.ceil(S * dpr / 16) * 16);
      const rows = Math.ceil(list.length / COLS), W = COLS * S, H = rows * S;
      if (gc.width !== W || gc.height !== H) { gc.width = W; gc.height = H; }
      gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      list.forEach(function (n, i) {
        let dx = (light.x - n.x) / 190, dy = -(light.y - n.y) / 190; const far = Math.hypot(dx, dy), k = far > 1.9 ? 1.9 / far : 1; dx *= k; dy *= k;
        const t = Math.hypot(dx, dy), z = 1 / Math.hypot(t, 1), az = Math.min(1, t / 1.29), q = ((Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8, a = Math.floor(q) % 8, f = q - Math.floor(q), w = new Float32Array(9);
        w[a] += az * (1 - f); w[(a + 1) % 8] += az * f; w[8] += 1 - az;
        const X = dx * z, Y = dy * z, Z = z, s = Math.sin(TILT), c = Math.cos(TILT);
        gl.uniform3f(U.wa, w[0], w[1], w[2]); gl.uniform3f(U.wb, w[3], w[4], w[5]); gl.uniform3f(U.wc, w[6], w[7], w[8]);
        gl.uniform3f(U.L, X, Y * c + Z * s, Z * c - Y * s); gl.uniform1f(U.power, 0.92 + 0.42 / (1 + far * far * 0.55)); gl.uniform1f(U.row, n.id); gl.uniform1i(U.brand, n.id === 3 ? 1 : 0);
        gl.viewport((i % COLS) * S, H - (Math.floor(i / COLS) + 1) * S, S, S); gl.drawArrays(gl.TRIANGLES, 0, 3);
      });
      list.forEach(function (n, i) {
        const px = Math.max(1, Math.round(n.w * dpr)), el = n.el; if (el.width !== px) el.width = el.height = px;
        const c = el.getContext('2d'); c.clearRect(0, 0, px, px); c.imageSmoothingQuality = 'high'; c.drawImage(gc, (i % COLS) * S, Math.floor(i / COLS) * S, S, S, 0, 0, px, px);
      });
    }
    function collect(now) {
      if (box && now - boxAt < 400) return box;
      boxAt = now; box = [];
      document.querySelectorAll('canvas[data-candy]').forEach(function (el) {
        const w = el.offsetWidth; if (!w) return; const r = el.getBoundingClientRect();
        box.push({ el: el, w: w, x: r.left + r.width / 2, y: r.top + r.height / 2, id: Number(el.dataset.candy) });
      });
      return box;
    }
    function frame(now) {
      raf = 0; if (dead || !ready) return;
      const r = root.getBoundingClientRect(), idle = now - last > 2600;
      // Kui kursorit pole (telefon), liigub valgus ise aeglaselt üle laua.
      if (idle) { const t = calm ? 0.6 : now / 2300; light.tx = r.left + r.width * (0.5 + 0.55 * Math.cos(t)); light.ty = r.top + r.height * (0.32 + 0.34 * Math.sin(t * 1.3)); }
      if (light.x === null) { light.x = light.tx; light.y = light.ty; }
      const dt = Math.min(60, now - prev), e = 1 - Math.exp(-dt / (idle ? 420 : 75)); prev = now;
      const mx = (light.tx - light.x) * e, my = (light.ty - light.y) * e; light.x += mx; light.y += my;
      const moving = Math.abs(light.tx - light.x) + Math.abs(light.ty - light.y) > 0.4;
      if ((dirty || moving || (idle && !calm)) && r.width) {
        const l = collect(now); if (l.length) { dirty = false; draw(l); 
          // karbi seinte varjud: -1…1 valgusest eemale
          const cx = l.reduce(function (a, n) { return a + n.x; }, 0) / l.length, cy = l.reduce(function (a, n) { return a + n.y; }, 0) / l.length, dx = (cx - light.x) / 260, dy = (cy - light.y) / 260, m = Math.max(1, Math.hypot(dx, dy));
          root.style.setProperty('--sx', (dx / m).toFixed(2)); root.style.setProperty('--sy', (dy / m).toFixed(2)); }
      }
      if (!document.hidden && (moving || dirty || !calm)) { if (idle && !dirty) setTimeout(wake, 24); else wake(); }
    }
    const onShow = function () { if (!document.hidden) wake(); }; document.addEventListener('visibilitychange', onShow);

    return {
      html: function (id) { return '<canvas class="pm-sdk-sym-svg pm-sdk-candy3d" data-candy="' + Number(id) + '" width="2" height="2" aria-hidden="true"></canvas>'; },
      touch: onBox,
      destroy: function () {
        dead = true; cancelAnimationFrame(raf); mo.disconnect(); document.removeEventListener('visibilitychange', onShow);
        window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerdown', onMove); window.removeEventListener('resize', onBox); window.removeEventListener('deviceorientation', onTilt);
        const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext();
      }
    };
  }
  AdModules.Candy3D = Object.freeze({ create: create });
})(window);
