import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const REQUIRED_FILES = ['kaja-engine.js', 'kaja-game.js', 'kaja-game.css'];
for (const fileName of REQUIRED_FILES) {
  const fullPath = path.join(__dirname, fileName);
  if (!fs.existsSync(fullPath)) {
    console.error('Viga: nõutud fail puudub: ' + fullPath);
    process.exit(1);
  }
}

const args = new Set(process.argv.slice(2));
const waitManualBrowser = args.has('--oota');
const keepServerOpen = args.has('--hoia');

/* Otsib süsteemist Chromiumi, Chrome'i, Edge'i või Brave'i käivitusfaili */
function findBrowserBinary() {
  const envCandidates = [process.env.CHROME_PATH, process.env.BROWSER_PATH].filter(Boolean);
  for (const candidate of envCandidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  if (process.platform === 'darwin') {
    const macPaths = [
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser'
    ];
    for (const p of macPaths) {
      if (fs.existsSync(p)) {
        return p;
      }
    }
  }

  if (process.platform === 'win32') {
    const prefixes = [
      process.env.ProgramFiles,
      process.env['ProgramFiles(x86)'],
      process.env.LOCALAPPDATA
    ].filter(Boolean);
    const suffixes = [
      'Google\\Chrome\\Application\\chrome.exe',
      'Chromium\\Application\\chrome.exe',
      'Microsoft\\Edge\\Application\\msedge.exe',
      'BraveSoftware\\Brave-Browser\\Application\\brave.exe'
    ];
    for (const prefix of prefixes) {
      for (const suffix of suffixes) {
        const full = path.join(prefix, suffix);
        if (fs.existsSync(full)) {
          return full;
        }
      }
    }
  }

  const binaryNames = [
    'google-chrome',
    'google-chrome-stable',
    'chromium',
    'chromium-browser',
    'microsoft-edge',
    'microsoft-edge-stable',
    'brave-browser'
  ];
  const pathDirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  for (const dir of pathDirs) {
    for (const name of binaryNames) {
      const full = path.join(dir, name);
      try {
        fs.accessSync(full, fs.constants.X_OK);
        const stat = fs.statSync(full);
        if (stat.isFile()) {
          return full;
        }
      } catch (_err) {
        /* Jätka otsingut */
      }
    }
  }

  return null;
}

/* Leiab vaba kohaliku TCP pordi CDP silumisühenduse jaoks */
function findFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      srv.close((err) => {
        if (err) {
          reject(err);
        } else {
          resolve(port);
        }
      });
    });
  });
}

/* Lihtne HTTP GET JSON päring kohaliku CDP sihtmärgi leidmiseks */
function httpGetJson(urlString) {
  return new Promise((resolve, reject) => {
    const req = http.get(urlString, (res) => {
      let raw = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => {
        raw += chunk;
      });
      res.on('end', () => {
        if (res.statusCode !== 200) {
          reject(new Error('HTTP staatus ' + res.statusCode));
          return;
        }
        try {
          resolve(JSON.parse(raw));
        } catch (err) {
          reject(err);
        }
      });
    });
    req.on('error', reject);
    req.setTimeout(1500, () => {
      req.destroy(new Error('HTTP päringu ajalimiit'));
    });
  });
}

/* Minimaalne RFC 6455 WebSocketi klient CDP käskude saatmiseks ilma väliste teekideta */
function connectCdpWebSocket(wsUrl) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(wsUrl);
    const secKey = crypto.randomBytes(16).toString('base64');

    const req = http.request({
      hostname: parsed.hostname,
      port: parsed.port,
      path: parsed.pathname + parsed.search,
      method: 'GET',
      headers: {
        Connection: 'Upgrade',
        Upgrade: 'websocket',
        'Sec-WebSocket-Version': '13',
        'Sec-WebSocket-Key': secKey
      }
    });

    req.on('error', reject);

    req.on('upgrade', (_res, socket, head) => {
      socket.setNoDelay(true);
      let rxBuffer = head && head.length > 0 ? Buffer.from(head) : Buffer.alloc(0);
      let nextMsgId = 1;
      let closed = false;
      const pending = new Map();

      function buildMaskedFrame(opcode, payloadBuf) {
        const len = payloadBuf.length;
        const mask = crypto.randomBytes(4);
        let header;
        if (len < 126) {
          header = Buffer.alloc(2);
          header[0] = 0x80 | opcode;
          header[1] = 0x80 | len;
        } else if (len < 65536) {
          header = Buffer.alloc(4);
          header[0] = 0x80 | opcode;
          header[1] = 0x80 | 126;
          header.writeUInt16BE(len, 2);
        } else {
          header = Buffer.alloc(10);
          header[0] = 0x80 | opcode;
          header[1] = 0x80 | 127;
          header.writeBigUInt64BE(BigInt(len), 2);
        }
        const masked = Buffer.alloc(len);
        for (let i = 0; i < len; i += 1) {
          masked[i] = payloadBuf[i] ^ mask[i & 3];
        }
        return Buffer.concat([header, mask, masked]);
      }

      function rejectAllPending(reason) {
        for (const entry of pending.values()) {
          clearTimeout(entry.timer);
          entry.reject(reason);
        }
        pending.clear();
      }

      function processFrames() {
        while (rxBuffer.length >= 2) {
          const b0 = rxBuffer[0];
          const b1 = rxBuffer[1];
          const opcode = b0 & 0x0f;
          const isMasked = (b1 & 0x80) !== 0;
          let payloadLen = b1 & 0x7f;
          let offset = 2;

          if (payloadLen === 126) {
            if (rxBuffer.length < 4) {
              return;
            }
            payloadLen = rxBuffer.readUInt16BE(2);
            offset = 4;
          } else if (payloadLen === 127) {
            if (rxBuffer.length < 10) {
              return;
            }
            payloadLen = Number(rxBuffer.readBigUInt64BE(2));
            offset = 10;
          }

          const maskBytes = isMasked ? 4 : 0;
          if (rxBuffer.length < offset + maskBytes + payloadLen) {
            return;
          }

          const rawPayload = Buffer.from(
            rxBuffer.subarray(offset + maskBytes, offset + maskBytes + payloadLen)
          );
          if (isMasked) {
            const mask = rxBuffer.subarray(offset, offset + 4);
            for (let i = 0; i < rawPayload.length; i += 1) {
              rawPayload[i] ^= mask[i & 3];
            }
          }
          rxBuffer = rxBuffer.subarray(offset + maskBytes + payloadLen);

          if (opcode === 0x01) {
            try {
              const msg = JSON.parse(rawPayload.toString('utf8'));
              if (msg && msg.id && pending.has(msg.id)) {
                const waiter = pending.get(msg.id);
                pending.delete(msg.id);
                clearTimeout(waiter.timer);
                if (msg.error) {
                  waiter.reject(new Error(msg.error.message || 'CDP viga'));
                } else {
                  waiter.resolve(msg.result);
                }
              }
            } catch (_parseErr) {
              /* Eira vigast sündmust */
            }
          } else if (opcode === 0x09) {
            if (!closed) {
              socket.write(buildMaskedFrame(0x0a, rawPayload));
            }
          } else if (opcode === 0x08) {
            closed = true;
            socket.end();
            rejectAllPending(new Error('CDP WebSocket suleti'));
            return;
          }
        }
      }

      socket.on('data', (chunk) => {
        rxBuffer = Buffer.concat([rxBuffer, chunk]);
        processFrames();
      });

      socket.on('close', () => {
        closed = true;
        rejectAllPending(new Error('CDP ühendus katkes'));
      });

      socket.on('error', (err) => {
        closed = true;
        rejectAllPending(err);
      });

      if (rxBuffer.length > 0) {
        processFrames();
      }

      function send(method, params) {
        return new Promise((resSend, rejSend) => {
          if (closed) {
            rejSend(new Error('CDP ühendus on juba suletud'));
            return;
          }
          const id = nextMsgId;
          nextMsgId += 1;
          const payload = Buffer.from(
            JSON.stringify({ id: id, method: method, params: params || {} }),
            'utf8'
          );
          const timer = setTimeout(() => {
            if (pending.has(id)) {
              pending.delete(id);
              rejSend(new Error('CDP käsu ajalimiit: ' + method));
            }
          }, 4000);
          pending.set(id, { resolve: resSend, reject: rejSend, timer: timer });
          socket.write(buildMaskedFrame(0x01, payload));
        });
      }

      function close() {
        if (!closed) {
          closed = true;
          try {
            socket.write(buildMaskedFrame(0x08, Buffer.alloc(0)));
            socket.end();
          } catch (_e) {
            socket.destroy();
          }
        }
      }

      resolve({ send: send, close: close });
    });

    req.end();
  });
}

/* Haldab CDP klaviatuurisündmusi (Tab ja Shift+Tab) päris :focus-visible testimiseks */
function createCdpKeyboardDriver(getCdpPort, targetUrlPrefix) {
  let client = null;
  let connectPromise = null;

  async function ensureClient() {
    const port = getCdpPort();
    if (!port) {
      return null;
    }
    if (client) {
      return client;
    }
    if (connectPromise) {
      return connectPromise;
    }

    connectPromise = (async () => {
      const deadline = Date.now() + 3500;
      let wsUrl = null;

      while (Date.now() < deadline) {
        try {
          const targets = await httpGetJson('http://127.0.0.1:' + port + '/json/list');
          if (Array.isArray(targets)) {
            const match = targets.find(
              (t) => t && t.type === 'page' && typeof t.url === 'string' &&
                t.url.startsWith(targetUrlPrefix) && t.webSocketDebuggerUrl
            );
            if (match) {
              wsUrl = match.webSocketDebuggerUrl;
              break;
            }
          }
        } catch (_err) {
          /* Oota, kuni DevTools sihtmärk on valmis */
        }
        await new Promise((r) => setTimeout(r, 60));
      }

      if (!wsUrl) {
        return null;
      }

      const ws = await connectCdpWebSocket(wsUrl);
      try {
        await ws.send('Page.bringToFront', {});
      } catch (_e) {
        /* Jätka */
      }
      try {
        await ws.send('Emulation.setFocusEmulationEnabled', { enabled: true });
      } catch (_e) {
        /* Vanemas Chromiumis ei pruugi see käsk vajalik olla */
      }
      client = ws;
      return client;
    })();

    try {
      return await connectPromise;
    } finally {
      connectPromise = null;
    }
  }

  async function prepareFocus() {
    const ws = await ensureClient();
    return Boolean(ws);
  }

  async function pressTab(shiftKey) {
    const ws = await ensureClient();
    if (!ws) {
      return false;
    }
    const modifiers = shiftKey ? 8 : 0;

    if (shiftKey) {
      await ws.send('Input.dispatchKeyEvent', {
        type: 'rawKeyDown',
        modifiers: 8,
        key: 'Shift',
        code: 'ShiftLeft',
        windowsVirtualKeyCode: 16,
        nativeVirtualKeyCode: 16
      });
    }

    await ws.send('Input.dispatchKeyEvent', {
      type: 'rawKeyDown',
      modifiers: modifiers,
      key: 'Tab',
      code: 'Tab',
      windowsVirtualKeyCode: 9,
      nativeVirtualKeyCode: 9
    });

    await ws.send('Input.dispatchKeyEvent', {
      type: 'keyUp',
      modifiers: modifiers,
      key: 'Tab',
      code: 'Tab',
      windowsVirtualKeyCode: 9,
      nativeVirtualKeyCode: 9
    });

    if (shiftKey) {
      await ws.send('Input.dispatchKeyEvent', {
        type: 'keyUp',
        modifiers: 0,
        key: 'Shift',
        code: 'ShiftLeft',
        windowsVirtualKeyCode: 16,
        nativeVirtualKeyCode: 16
      });
    }

    return true;
  }

  function close() {
    if (client) {
      client.close();
      client = null;
    }
  }

  return {
    prepareFocus: prepareFocus,
    pressTab: pressTab,
    close: close
  };
}

/* Brauseris käivitatav paigutuse, WCAG AA kontrasti ja fookusringi kontrollija */
function browserAuditMain() {
  'use strict';

  var VIEWPORTS = [
    { id: '1180x740', label: 'Lauaarvuti (1180x740)', width: 1180, height: 740 },
    { id: '390x780', label: 'Telefon püsti (390x780)', width: 390, height: 780 },
    { id: '360x640', label: 'Kompaktne telefon (360x640)', width: 360, height: 640 },
    { id: '844x390', label: 'Telefon külili (844x390)', width: 844, height: 390 }
  ];

  var MIN_FONT_PX = 15;
  var MIN_TARGET_PX = 44;
  var SUBPIXEL_TOLERANCE = 0.5;
  var OVERFLOW_TOLERANCE = 1.5;

  var WCAG_AA_TEXT = 4.5;
  var WCAG_AA_LARGE_TEXT = 3.0;
  var WCAG_AA_UI = 3.0;
  var WCAG_MIN_OUTLINE_PX = 2.0;

  /* Vaikne Core teostus automaatkontrolli jaoks */
  var soundEnabled = true;
  window.AdModules = window.AdModules || {};
  window.AdModules.Core = Object.freeze({
    resolveContainer: function (target) {
      return typeof target === 'string' ? document.querySelector(target) : target;
    },
    escapeHtml: function (value) {
      return String(value === undefined || value === null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    },
    emit: function (hostEl, eventName, detail, callback) {
      if (hostEl && typeof hostEl.dispatchEvent === 'function') {
        hostEl.dispatchEvent(new CustomEvent(eventName, { detail: detail, bubbles: true }));
      }
      if (typeof callback === 'function') {
        callback(detail);
      }
    },
    prefersReducedMotion: function () {
      return false;
    },
    Sound: Object.freeze({
      play: function () {},
      isEnabled: function () { return soundEnabled; },
      toggle: function () {
        soundEnabled = !soundEnabled;
        return soundEnabled;
      }
    })
  });

  /* Abimeetodid */
  function sleep(ms) {
    return new Promise(function (resolve) {
      setTimeout(resolve, ms);
    });
  }

  function waitFrames(count) {
    var remaining = Math.max(1, count || 1);
    return new Promise(function (resolve) {
      function step() {
        remaining -= 1;
        if (remaining <= 0) {
          resolve();
        } else {
          requestAnimationFrame(step);
        }
      }
      requestAnimationFrame(step);
    });
  }

  async function settleLayout(extraDelayMs) {
    if (extraDelayMs && extraDelayMs > 0) {
      await sleep(extraDelayMs);
    }
    if (document.fonts && document.fonts.ready) {
      try {
        await document.fonts.ready;
      } catch (_e) {
        /* Jätka */
      }
    }
    await waitFrames(3);
  }

  function round1(num) {
    return Math.round(num * 10) / 10;
  }

  function round2(num) {
    return Math.round(num * 100) / 100;
  }

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  function describeElement(el) {
    if (!el || !el.tagName) {
      return 'tundmatu';
    }
    var tag = el.tagName.toLowerCase();
    var padAttr = el.getAttribute('data-pad');
    var roleAttr = el.getAttribute('data-role');
    var cls = (typeof el.className === 'string' && el.className.trim().length > 0)
      ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.')
      : '';
    if (padAttr !== null) {
      return tag + cls + '[data-pad="' + padAttr + '"]';
    }
    if (roleAttr) {
      return tag + cls + '[data-role="' + roleAttr + '"]';
    }
    return tag + cls;
  }

  function isVisible(el, boundaryEl) {
    var cur = el;
    while (cur && cur.nodeType === 1) {
      var style = window.getComputedStyle(cur);
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) {
        return false;
      }
      if (cur === boundaryEl) {
        break;
      }
      cur = cur.parentNode;
    }
    return true;
  }

  function hasDirectText(el) {
    for (var i = 0; i < el.childNodes.length; i += 1) {
      var node = el.childNodes[i];
      if (node.nodeType === 3 && node.nodeValue && node.nodeValue.trim().length > 0) {
        return true;
      }
    }
    return false;
  }

  function overlapArea(a, b) {
    var xOverlap = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
    var yOverlap = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    return xOverlap * yOverlap;
  }

  /* Värviparsimine (toetab rgb/rgba, CSS Color 4 color(srgb ...) ja 1x1 canvas varuvarianti) */
  var colorCanvasCtx = null;

  function parseAlphaToken(token) {
    if (token === undefined || token === null || token === '') {
      return 1;
    }
    var str = String(token).trim();
    if (str.endsWith('%')) {
      return clamp(parseFloat(str) / 100, 0, 1);
    }
    return clamp(Number(str), 0, 1);
  }

  function parseCssColor(cssValue) {
    if (!cssValue || typeof cssValue !== 'string') {
      return { r: 0, g: 0, b: 0, a: 0 };
    }
    var str = cssValue.trim();
    if (str === 'transparent' || str === 'none') {
      return { r: 0, g: 0, b: 0, a: 0 };
    }

    var rgbMatch = str.match(
      /^rgba?\(\s*([0-9.+-eE%]+)[,\s]+([0-9.+-eE%]+)[,\s]+([0-9.+-eE%]+)(?:[,/\s]+([0-9.+-eE%]+))?\s*\)$/i
    );
    if (rgbMatch) {
      var parseChan = function (tok) {
        return tok.endsWith('%')
          ? clamp((parseFloat(tok) / 100) * 255, 0, 255)
          : clamp(Number(tok), 0, 255);
      };
      return {
        r: parseChan(rgbMatch[1]),
        g: parseChan(rgbMatch[2]),
        b: parseChan(rgbMatch[3]),
        a: parseAlphaToken(rgbMatch[4])
      };
    }

    var srgbMatch = str.match(
      /^color\(\s*srgb\s+([0-9.+-eE]+)\s+([0-9.+-eE]+)\s+([0-9.+-eE]+)(?:\s*\/\s*([0-9.+-eE%]+))?\s*\)$/i
    );
    if (srgbMatch) {
      return {
        r: clamp(Number(srgbMatch[1]) * 255, 0, 255),
        g: clamp(Number(srgbMatch[2]) * 255, 0, 255),
        b: clamp(Number(srgbMatch[3]) * 255, 0, 255),
        a: parseAlphaToken(srgbMatch[4])
      };
    }

    if (!colorCanvasCtx) {
      var canvas = document.createElement('canvas');
      canvas.width = 1;
      canvas.height = 1;
      colorCanvasCtx = canvas.getContext('2d', { willReadFrequently: true });
    }
    if (colorCanvasCtx) {
      colorCanvasCtx.clearRect(0, 0, 1, 1);
      colorCanvasCtx.fillStyle = '#000000';
      colorCanvasCtx.fillStyle = str;
      colorCanvasCtx.fillRect(0, 0, 1, 1);
      var px = colorCanvasCtx.getImageData(0, 0, 1, 1).data;
      return {
        r: px[0],
        g: px[1],
        b: px[2],
        a: px[3] / 255
      };
    }

    return { r: 0, g: 0, b: 0, a: 0 };
  }

  /* Alfa-kompositeerimine: asetab poolläbipaistva esiplaanivärvi läbipaistmatu tausta peale */
  function compositeOver(fg, bg) {
    var alpha = clamp(fg.a, 0, 1);
    if (alpha >= 1) {
      return { r: fg.r, g: fg.g, b: fg.b, a: 1 };
    }
    if (alpha <= 0) {
      return { r: bg.r, g: bg.g, b: bg.b, a: 1 };
    }
    return {
      r: fg.r * alpha + bg.r * (1 - alpha),
      g: fg.g * alpha + bg.g * (1 - alpha),
      b: fg.b * alpha + bg.b * (1 - alpha),
      a: 1
    };
  }

  /* WCAG 2.1 suhteline heledus ja kontrastisuhe */
  function relativeLuminance(rgb) {
    function linearize(channel255) {
      var s = clamp(channel255 / 255, 0, 1);
      return s <= 0.04045 ? (s / 12.92) : Math.pow((s + 0.055) / 1.055, 2.4);
    }
    var r = linearize(rgb.r);
    var g = linearize(rgb.g);
    var b = linearize(rgb.b);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function contrastRatio(colorA, colorB) {
    var lumA = relativeLuminance(colorA);
    var lumB = relativeLuminance(colorB);
    var bright = Math.max(lumA, lumB);
    var dark = Math.min(lumA, lumB);
    return (bright + 0.05) / (dark + 0.05);
  }

  function formatRgb(c) {
    return 'rgb(' + Math.round(c.r) + ',' + Math.round(c.g) + ',' + Math.round(c.b) + ')';
  }

  /* Arvestab nii .kaja-root põhitausta kui ka tema radiaalgradiendi heledamaid tsoone */
  function getRootBackdropVariants(rootEl) {
    var base = parseCssColor(window.getComputedStyle(rootEl).backgroundColor);
    if (base.a < 1) {
      base = compositeOver(base, { r: 31, g: 58, b: 95, a: 1 });
    }
    var bgImage = window.getComputedStyle(rootEl).backgroundImage || '';
    if (bgImage === 'none' || bgImage.length === 0) {
      return [base];
    }
    return [
      base,
      compositeOver({ r: 255, g: 255, b: 255, a: 0.09 }, base),
      compositeOver({ r: 255, g: 211, b: 107, a: 0.09 }, base)
    ];
  }

  /* Leiab elemendi tegeliku taustavärvi (või variandid, kui taust paistab läbi kuni .kaja-root kihini) */
  function resolveBackgroundVariants(el, rootEl) {
    var layers = [];
    var cur = el;
    var hitOpaqueBeforeRoot = false;

    while (cur && cur.nodeType === 1) {
      var st = window.getComputedStyle(cur);
      var bg = parseCssColor(st.backgroundColor);
      var op = clamp(Number(st.opacity), 0, 1);
      var effectiveAlpha = bg.a * op;

      if (cur === rootEl) {
        break;
      }

      if (effectiveAlpha > 0) {
        layers.push({ r: bg.r, g: bg.g, b: bg.b, a: effectiveAlpha });
        if (effectiveAlpha >= 0.999) {
          hitOpaqueBeforeRoot = true;
          break;
        }
      }
      cur = cur.parentNode;
    }

    var bases = hitOpaqueBeforeRoot
      ? [{ r: 0, g: 0, b: 0, a: 1 }]
      : getRootBackdropVariants(rootEl);

    var results = [];
    for (var b = 0; b < bases.length; b += 1) {
      var acc = bases[b];
      for (var i = layers.length - 1; i >= 0; i -= 1) {
        acc = compositeOver(layers[i], acc);
      }
      results.push(acc);
    }
    return results;
  }

  /* Arvutab halvima (väikseima) kontrastisuhte elemendi esiplaanivärvi ja kõigi võimalike taustavariantide vahel */
  function measureWorstContrast(fgCssString, targetEl, rootEl) {
    var rawFg = parseCssColor(fgCssString);
    var bgVariants = resolveBackgroundVariants(targetEl, rootEl);
    var worstRatio = Infinity;
    var worstBg = bgVariants[0];
    var worstFg = rawFg;

    for (var i = 0; i < bgVariants.length; i += 1) {
      var bg = bgVariants[i];
      var effectiveFg = compositeOver(rawFg, bg);
      var ratio = contrastRatio(effectiveFg, bg);
      if (ratio < worstRatio) {
        worstRatio = ratio;
        worstBg = bg;
        worstFg = effectiveFg;
      }
    }

    return {
      ratio: worstRatio,
      fg: worstFg,
      bg: worstBg
    };
  }

  /* WCAG suur tekst: vähemalt 24 px või poolpaks (vähemalt 700) alates 18.66 px */
  function isLargeText(computedStyle) {
    var sizePx = parseFloat(computedStyle.fontSize) || 0;
    var weight = Number(computedStyle.fontWeight) || 400;
    if (sizePx >= 24) {
      return true;
    }
    if (weight >= 700 && sizePx >= 18.66) {
      return true;
    }
    return false;
  }

  /* 1. PAIGUTUSE, ÜLEVOOLU, TEKSTISUURUSE JA KLIKIALADE KONTROLL */
  function auditLayout(hostEl, viewport, tracker) {
    var hostRect = hostEl.getBoundingClientRect();
    tracker.check(
      Math.abs(hostRect.width - viewport.width) <= SUBPIXEL_TOLERANCE &&
      Math.abs(hostRect.height - viewport.height) <= SUBPIXEL_TOLERANCE,
      'Hosti mõõt ei vasta etteantule: oodati ' + viewport.width + 'x' + viewport.height +
      ', saadi ' + round1(hostRect.width) + 'x' + round1(hostRect.height)
    );

    var rootEl = hostEl.querySelector('.kaja-root');
    tracker.check(Boolean(rootEl), 'Juurelement .kaja-root puudub');
    if (!rootEl) {
      return {
        minFontPx: 0,
        minTargetWidthPx: 0,
        minTargetHeightPx: 0,
        targetCount: 0,
        hasOverflow: true
      };
    }

    var rootRect = rootEl.getBoundingClientRect();
    tracker.check(
      Math.abs(rootRect.width - viewport.width) <= SUBPIXEL_TOLERANCE &&
      Math.abs(rootRect.height - viewport.height) <= SUBPIXEL_TOLERANCE,
      '.kaja-root ei täida hosti 100%: saadi ' + round1(rootRect.width) + 'x' + round1(rootRect.height)
    );

    var rootTouchAction = window.getComputedStyle(rootEl).touchAction;
    tracker.check(
      rootTouchAction === 'manipulation' || rootTouchAction === 'none',
      '.kaja-root touch-action peab vältima juhuslikku suumimist ja kerimist, saadi: ' + rootTouchAction
    );

    var overflowDetected = false;
    var containerSelectors = [
      '.kaja-root',
      '.kaja-header',
      '.kaja-main',
      '.kaja-panel',
      '.kaja-board-wrap',
      '.kaja-board',
      '.kaja-overlay',
      '.kaja-card'
    ];

    for (var c = 0; c < containerSelectors.length; c += 1) {
      var box = hostEl.querySelector(containerSelectors[c]);
      if (!box || !isVisible(box, hostEl)) {
        continue;
      }
      var horizOverflow = box.scrollWidth > box.clientWidth + 1;
      var vertOverflow = box.scrollHeight > box.clientHeight + 1;
      if (horizOverflow || vertOverflow) {
        overflowDetected = true;
      }
      tracker.check(
        !horizOverflow,
        'Horisontaalne ülevool elemendis ' + containerSelectors[c] +
        ' (' + box.scrollWidth + ' vs ' + box.clientWidth + ')'
      );
      tracker.check(
        !vertOverflow,
        'Vertikaalne ülevool elemendis ' + containerSelectors[c] +
        ' (' + box.scrollHeight + ' vs ' + box.clientHeight + ')'
      );
    }

    var allNodes = rootEl.querySelectorAll('*');
    for (var i = 0; i < allNodes.length; i += 1) {
      var el = allNodes[i];
      if (!isVisible(el, rootEl)) {
        continue;
      }
      var r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) {
        continue;
      }
      var outLeft = r.left < rootRect.left - OVERFLOW_TOLERANCE;
      var outTop = r.top < rootRect.top - OVERFLOW_TOLERANCE;
      var outRight = r.right > rootRect.right + OVERFLOW_TOLERANCE;
      var outBottom = r.bottom > rootRect.bottom + OVERFLOW_TOLERANCE;

      if (outLeft || outTop || outRight || outBottom) {
        overflowDetected = true;
      }
      tracker.check(
        !(outLeft || outTop || outRight || outBottom),
        'Element ulatub .kaja-root piiridest välja: ' + describeElement(el)
      );
    }

    var headerEl = rootEl.querySelector('.kaja-header');
    var mainEl = rootEl.querySelector('.kaja-main');
    var panelEl = rootEl.querySelector('.kaja-panel');
    var boardEl = rootEl.querySelector('.kaja-board');

    if (headerEl && mainEl) {
      tracker.check(
        overlapArea(headerEl.getBoundingClientRect(), mainEl.getBoundingClientRect()) <= 1,
        'Ülariba .kaja-header ja põhiala .kaja-main kattuvad'
      );
    }
    if (panelEl && boardEl) {
      tracker.check(
        overlapArea(panelEl.getBoundingClientRect(), boardEl.getBoundingClientRect()) <= 1,
        'Infopaneel .kaja-panel ja mängulaud .kaja-board kattuvad'
      );
    }

    var minFontPx = Infinity;
    var textElementsChecked = 0;
    for (var t = 0; t < allNodes.length; t += 1) {
      var textEl = allNodes[t];
      if (!isVisible(textEl, rootEl) || !hasDirectText(textEl)) {
        continue;
      }
      var fontSize = parseFloat(window.getComputedStyle(textEl).fontSize);
      if (!Number.isFinite(fontSize)) {
        continue;
      }
      textElementsChecked += 1;
      if (fontSize < minFontPx) {
        minFontPx = fontSize;
      }
      tracker.check(
        fontSize >= MIN_FONT_PX - 0.05,
        'Liiga väike tekst (' + round1(fontSize) + ' px) elemendis ' + describeElement(textEl)
      );
    }
    tracker.check(textElementsChecked > 0, 'Ühtegi nähtavat tekstielementi ei leitud');

    var textBoxes = rootEl.querySelectorAll('.kaja-title, .kaja-stat, .kaja-btn, .kaja-card-code-box');
    for (var tb = 0; tb < textBoxes.length; tb += 1) {
      var tbEl = textBoxes[tb];
      if (!isVisible(tbEl, rootEl)) {
        continue;
      }
      var clipped = tbEl.scrollWidth > tbEl.clientWidth + 1;
      if (clipped) {
        overflowDetected = true;
      }
      tracker.check(
        !clipped,
        'Tekst ei mahu elemendi laiusesse: ' + describeElement(tbEl)
      );
    }

    var overlayEl = rootEl.querySelector('.kaja-overlay');
    var overlayOpen = Boolean(overlayEl && isVisible(overlayEl, rootEl));
    var activeScope = overlayOpen ? overlayEl : rootEl;

    var allButtons = rootEl.querySelectorAll('button, [role="button"], a[href]');
    var activeButtons = [];
    var minTargetW = Infinity;
    var minTargetH = Infinity;

    for (var b = 0; b < allButtons.length; b += 1) {
      var btn = allButtons[b];
      if (!isVisible(btn, rootEl)) {
        continue;
      }
      var br = btn.getBoundingClientRect();
      tracker.check(
        br.width >= MIN_TARGET_PX - SUBPIXEL_TOLERANCE &&
        br.height >= MIN_TARGET_PX - SUBPIXEL_TOLERANCE,
        'Klikitav ala alla 44x44 px elemendil ' + describeElement(btn) +
        ' (' + round1(br.width) + 'x' + round1(br.height) + ' px)'
      );

      if (btn.classList.contains('kaja-pad')) {
        var padTouch = window.getComputedStyle(btn).touchAction;
        tracker.check(
          padTouch === 'none',
          'Mängunupu touch-action peab olema none, saadi: ' + padTouch
        );
      }

      if (activeScope.contains(btn)) {
        activeButtons.push({ el: btn, rect: br });
        if (br.width < minTargetW) {
          minTargetW = br.width;
        }
        if (br.height < minTargetH) {
          minTargetH = br.height;
        }
      }
    }

    tracker.check(activeButtons.length >= 2, 'Aktiivses kihis peab olema vähemalt 2 klikitavat nuppu');

    for (var m = 0; m < activeButtons.length; m += 1) {
      for (var n = m + 1; n < activeButtons.length; n += 1) {
        tracker.check(
          overlapArea(activeButtons[m].rect, activeButtons[n].rect) <= 1,
          'Klikitavad alad kattuvad: ' + describeElement(activeButtons[m].el) +
          ' ja ' + describeElement(activeButtons[n].el)
        );
      }
    }

    return {
      minFontPx: minFontPx === Infinity ? 0 : round1(minFontPx),
      minTargetWidthPx: minTargetW === Infinity ? 0 : round1(minTargetW),
      minTargetHeightPx: minTargetH === Infinity ? 0 : round1(minTargetH),
      targetCount: activeButtons.length,
      hasOverflow: overflowDetected
    };
  }

  /* 2. WCAG 2.1 AA VÄRVIKONTRASTI KONTROLL (tekstid, ikoonid, vaigistatud olek, süttinud ja vale nupp) */
  function auditContrast(hostEl, stateName, tracker) {
    var rootEl = hostEl.querySelector('.kaja-root');
    if (!rootEl) {
      return { minTextContrast: 0, minUiContrast: 0 };
    }

    var overlayEl = rootEl.querySelector('.kaja-overlay');
    var overlayOpen = Boolean(overlayEl && isVisible(overlayEl, rootEl));
    var scopeEl = overlayOpen ? overlayEl : rootEl;

    var minTextContrast = Infinity;
    var minUiContrast = Infinity;

    function recordTextCheck(el, contextLabel) {
      var st = window.getComputedStyle(el);
      var required = isLargeText(st) ? WCAG_AA_LARGE_TEXT : WCAG_AA_TEXT;
      var res = measureWorstContrast(st.color, el, rootEl);
      if (res.ratio < minTextContrast) {
        minTextContrast = res.ratio;
      }
      var sample = el.textContent.trim().slice(0, 24);
      tracker.check(
        res.ratio >= required,
        'WCAG tekstikontrast liiga madal (' + round2(res.ratio) + ':1, nõutud ' + required.toFixed(1) + ':1) ' +
        contextLabel + ' elemendil ' + describeElement(el) + ' ("' + sample + '", ' +
        formatRgb(res.fg) + ' vs ' + formatRgb(res.bg) + ')'
      );
    }

    function recordSvgCheck(svgEl, contextLabel) {
      var st = window.getComputedStyle(svgEl);
      var strokeColor = st.color;
      var res = measureWorstContrast(strokeColor, svgEl, rootEl);
      if (res.ratio < minUiContrast) {
        minUiContrast = res.ratio;
      }
      var owner = svgEl.parentElement ? describeElement(svgEl.parentElement) : 'svg';
      tracker.check(
        res.ratio >= WCAG_AA_UI,
        'WCAG SVG ikooni kontrast liiga madal (' + round2(res.ratio) + ':1, nõutud 3.0:1) ' +
        contextLabel + ' elemendis ' + owner + ' (' + formatRgb(res.fg) + ' vs ' + formatRgb(res.bg) + ')'
      );
    }

    /* Kõik aktiivse kihi nähtavad tekstid */
    var scopeNodes = scopeEl.querySelectorAll('*');
    for (var i = 0; i < scopeNodes.length; i += 1) {
      var node = scopeNodes[i];
      if (!isVisible(node, rootEl) || !hasDirectText(node)) {
        continue;
      }
      recordTextCheck(node, 'olekus ' + stateName);
    }

    /* Kõik aktiivse kihi nähtavad inline SVG ikoonid ja kujundid */
    var svgs = scopeEl.querySelectorAll('svg');
    for (var s = 0; s < svgs.length; s += 1) {
      if (!isVisible(svgs[s], rootEl)) {
        continue;
      }
      recordSvgCheck(svgs[s], 'olekus ' + stateName);
    }

    /* Algseisus kontrolli helinupu ikooni kontrasti ka vaigistatud (.kaja-sound-off) olekus */
    if (stateName === 'algseis') {
      var soundBtn = rootEl.querySelector('.kaja-sound-btn');
      if (soundBtn && isVisible(soundBtn, rootEl)) {
        soundBtn.click();
        var mutedSvg = soundBtn.querySelector('svg');
        if (mutedSvg) {
          recordSvgCheck(mutedSvg, 'vaigistatud helinupul');
        }
        soundBtn.click();
      }
    }

    /* Aktiivses mänguseisus kontrolli kõigi nelja nupu süttinud (.kaja-pad-lit) ja veateate (.kaja-pad-wrong) kontrasti */
    if (stateName === 'aktiivne') {
      var hadReduced = rootEl.classList.contains('kaja-reduced-motion');
      rootEl.classList.add('kaja-reduced-motion');

      var pads = rootEl.querySelectorAll('.kaja-pad');
      for (var p = 0; p < pads.length; p += 1) {
        var pad = pads[p];
        var numEl = pad.querySelector('.kaja-pad-num');
        var padSvg = pad.querySelector('svg');
        var unlitBg = resolveBackgroundVariants(pad, rootEl)[0];

        /* Süttinud olek: tekst, SVG kujund ning eristuvus kustunud nupust (hääletu mängitavuse garantii) */
        pad.classList.add('kaja-pad-lit');
        var litBg = resolveBackgroundVariants(pad, rootEl)[0];
        var litVsUnlit = contrastRatio(litBg, unlitBg);
        if (litVsUnlit < minUiContrast) {
          minUiContrast = litVsUnlit;
        }
        tracker.check(
          litVsUnlit >= WCAG_AA_UI,
          'Süttinud nupu .kaja-pad-' + p + ' eristuvus kustunud olekust on liiga väike (' +
          round2(litVsUnlit) + ':1, nõutud vähemalt 3.0:1)'
        );
        if (numEl) {
          recordTextCheck(numEl, 'süttinud nupul ' + (p + 1));
        }
        if (padSvg) {
          recordSvgCheck(padSvg, 'süttinud nupul ' + (p + 1));
        }
        pad.classList.remove('kaja-pad-lit');

        /* Vale vajutuse olek */
        pad.classList.add('kaja-pad-wrong');
        if (numEl) {
          recordTextCheck(numEl, 'veaolekus nupul ' + (p + 1));
        }
        if (padSvg) {
          recordSvgCheck(padSvg, 'veaolekus nupul ' + (p + 1));
        }
        pad.classList.remove('kaja-pad-wrong');
      }

      if (!hadReduced) {
        rootEl.classList.remove('kaja-reduced-motion');
      }
    }

    return {
      minTextContrast: minTextContrast === Infinity ? 0 : round2(minTextContrast),
      minUiContrast: minUiContrast === Infinity ? 0 : round2(minUiContrast)
    };
  }

  /* Pärib käsitsi avatud brauseris (:focus-visible varuvariant ilma CDP-ta) stiililehelt fookusreegli */
  function findStylesheetFocusRule(btn) {
    for (var s = 0; s < document.styleSheets.length; s += 1) {
      var rules;
      try {
        rules = document.styleSheets[s].cssRules;
      } catch (_e) {
        continue;
      }
      if (!rules) {
        continue;
      }
      var matched = null;
      for (var r = 0; r < rules.length; r += 1) {
        var rule = rules[r];
        if (!rule.selectorText || rule.selectorText.indexOf(':focus-visible') === -1) {
          continue;
        }
        var parts = rule.selectorText.split(',');
        for (var p = 0; p < parts.length; p += 1) {
          var sel = parts[p].trim();
          if (sel.indexOf(':focus-visible') === -1) {
            continue;
          }
          var baseSel = sel.replace(/:focus-visible/g, '').trim() || '*';
          try {
            if (btn.matches(baseSel) && rule.style && rule.style.outlineColor) {
              matched = {
                outlineStyle: rule.style.outlineStyle || 'solid',
                outlineWidth: parseFloat(rule.style.outlineWidth) || 0,
                outlineColor: rule.style.outlineColor,
                outlineOffset: parseFloat(rule.style.outlineOffset) || 0
              };
            }
          } catch (_err) {
            /* Eira keerukat selektorit */
          }
        }
      }
      if (matched) {
        return matched;
      }
    }
    return null;
  }

  async function requestTabKey(shiftKey) {
    try {
      var resp = await fetch('/vajuta-klahv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: 'Tab', shift: Boolean(shiftKey) })
      });
      var data = await resp.json();
      return Boolean(data && data.ok && data.cdp);
    } catch (_e) {
      return false;
    }
  }

  /* 3. KLAVIATUURIFOOKUSE JÄRJEKORRA JA :focus-visible FOOKUSRINGI KONTROLL */
  async function auditFocus(hostEl, stateName, cdpAvailable, tracker) {
    var rootEl = hostEl.querySelector('.kaja-root');
    if (!rootEl) {
      return { minFocusContrast: 0, focusedCount: 0 };
    }

    var minFocusContrast = Infinity;
    var focusedCount = 0;

    function verifyFocusedButton(btn, unfocusedOutlineKey, requirePseudoMatch) {
      var label = describeElement(btn);
      var matchesFocusVisible = false;
      try {
        matchesFocusVisible = btn.matches(':focus-visible');
      } catch (_e) {
        matchesFocusVisible = false;
      }

      if (requirePseudoMatch) {
        tracker.check(
          matchesFocusVisible,
          'Elemendil ' + label + ' ei aktiveerunud :focus-visible klaviatuuriga navigeerimisel'
        );
      }

      var st = window.getComputedStyle(btn);
      var outlineStyle = st.outlineStyle;
      var outlineWidth = parseFloat(st.outlineWidth) || 0;
      var outlineColor = st.outlineColor;
      var outlineOffset = parseFloat(st.outlineOffset) || 0;

      /* Käsitsi brauseris (--oota ilma klahvivajutuseta) loe vajadusel CSS reeglist */
      if (!matchesFocusVisible && !requirePseudoMatch && (outlineStyle === 'none' || outlineWidth === 0)) {
        var fallbackRule = findStylesheetFocusRule(btn);
        if (fallbackRule) {
          outlineStyle = fallbackRule.outlineStyle;
          outlineWidth = fallbackRule.outlineWidth;
          outlineColor = fallbackRule.outlineColor;
          outlineOffset = fallbackRule.outlineOffset;
        }
      }

      var focusedOutlineKey = outlineStyle + '|' + outlineWidth + '|' + outlineColor;

      tracker.check(
        outlineStyle !== 'none' && outlineWidth >= WCAG_MIN_OUTLINE_PX,
        'Nähtav fookusring puudub või on alla 2 px elemendil ' + label +
        ' (style: ' + outlineStyle + ', width: ' + round1(outlineWidth) + ' px)'
      );

      tracker.check(
        focusedOutlineKey !== unfocusedOutlineKey,
        'Fookusring elemendil ' + label + ' ei eristu fookuseta olekust'
      );

      /* Kui outline-offset >= 0, joonistub fookusring elemendi ümber vanema taustale */
      var backdropEl = (outlineOffset >= 0 && btn.parentElement) ? btn.parentElement : btn;
      var contrast = measureWorstContrast(outlineColor, backdropEl, rootEl);
      if (contrast.ratio < minFocusContrast) {
        minFocusContrast = contrast.ratio;
      }

      tracker.check(
        contrast.ratio >= WCAG_AA_UI,
        'Fookusringi kontrast liiga madal (' + round2(contrast.ratio) + ':1, nõutud vähemalt 3.0:1) elemendil ' +
        label + ' (' + formatRgb(contrast.fg) + ' vs ' + formatRgb(contrast.bg) + ')'
      );

      focusedCount += 1;
    }

    function snapshotUnfocusedOutline(btn) {
      var st = window.getComputedStyle(btn);
      return st.outlineStyle + '|' + (parseFloat(st.outlineWidth) || 0) + '|' + st.outlineColor;
    }

    if (stateName === 'lõpukaart') {
      var overlayEl = rootEl.querySelector('.kaja-overlay');
      var continueBtn = rootEl.querySelector('[data-role="continue-btn"]');
      var retryBtn = rootEl.querySelector('[data-role="retry-btn"]');

      tracker.check(
        Boolean(continueBtn && retryBtn && overlayEl && isVisible(overlayEl, rootEl)),
        'Lõpukaardi tegevusnupud puuduvad'
      );
      if (!continueBtn || !retryBtn) {
        return { minFocusContrast: 0, focusedCount: 0 };
      }

      /* Lõpukaardi avanemisel peab fookus liikuma esmasele tegevusnupule */
      tracker.check(
        document.activeElement === continueBtn,
        'Lõpukaardi avanemisel ei liikunud fookus nupule "Saada kood endale"'
      );

      var retryUnfocused = snapshotUnfocusedOutline(retryBtn);

      if (cdpAvailable) {
        await requestTabKey(false);
        await waitFrames(2);
        tracker.check(
          document.activeElement === retryBtn,
          'Tab ei viinud fookust lõpukaardil nupule "Veel üks kord"'
        );
        verifyFocusedButton(retryBtn, retryUnfocused, true);

        var continueUnfocused = snapshotUnfocusedOutline(continueBtn);
        await requestTabKey(true);
        await waitFrames(2);
        tracker.check(
          document.activeElement === continueBtn,
          'Shift+Tab ei toonud fookust tagasi nupule "Saada kood endale"'
        );
        verifyFocusedButton(continueBtn, continueUnfocused, true);
      } else {
        retryBtn.focus();
        await waitFrames(1);
        var continueUnfocusedManual = snapshotUnfocusedOutline(continueBtn);
        verifyFocusedButton(retryBtn, retryUnfocused, false);

        continueBtn.focus();
        await waitFrames(1);
        verifyFocusedButton(continueBtn, continueUnfocusedManual, false);
      }

      return {
        minFocusContrast: minFocusContrast === Infinity ? 0 : round2(minFocusContrast),
        focusedCount: focusedCount
      };
    }

    /* Algseis ja aktiivne mänguseis: liigu Tab-klahviga läbi kõigi nähtavate nuppude */
    var allBtns = Array.prototype.slice.call(rootEl.querySelectorAll('button'));
    var expectedButtons = [];
    for (var i = 0; i < allBtns.length; i += 1) {
      if (isVisible(allBtns[i], rootEl)) {
        expectedButtons.push(allBtns[i]);
      }
    }

    var sentinel = document.getElementById('fookuse-algus');
    if (sentinel) {
      sentinel.focus();
      await waitFrames(1);
    }

    var unfocusedKeys = expectedButtons.map(snapshotUnfocusedOutline);

    for (var b = 0; b < expectedButtons.length; b += 1) {
      var targetBtn = expectedButtons[b];
      if (cdpAvailable) {
        await requestTabKey(false);
        await waitFrames(1);
        tracker.check(
          document.activeElement === targetBtn,
          'Tab järjekord hälbis sammul ' + (b + 1) + ': oodati ' + describeElement(targetBtn) +
          ', fookuses oli ' + describeElement(document.activeElement)
        );
        if (document.activeElement && rootEl.contains(document.activeElement)) {
          verifyFocusedButton(document.activeElement, unfocusedKeys[b], true);
        }
      } else {
        try {
          targetBtn.focus({ focusVisible: true });
        } catch (_e) {
          targetBtn.focus();
        }
        await waitFrames(1);
        tracker.check(
          document.activeElement === targetBtn,
          'Element ' + describeElement(targetBtn) + ' ei võtnud fookust vastu'
        );
        verifyFocusedButton(targetBtn, unfocusedKeys[b], false);
      }
    }

    if (sentinel) {
      sentinel.focus();
    }

    return {
      minFocusContrast: minFocusContrast === Infinity ? 0 : round2(minFocusContrast),
      focusedCount: focusedCount
    };
  }

  /* Teostab ühe mõõdu ja oleku täieliku kontrolli */
  async function auditFullState(hostEl, viewport, stateName, cdpAvailable) {
    var issues = [];
    var checksCount = 0;
    var tracker = {
      check: function (condition, errorMessage) {
        checksCount += 1;
        if (!condition) {
          issues.push(errorMessage);
        }
      }
    };

    var layoutStats = auditLayout(hostEl, viewport, tracker);
    var contrastStats = auditContrast(hostEl, stateName, tracker);
    var focusStats = await auditFocus(hostEl, stateName, cdpAvailable, tracker);

    return {
      viewport: viewport.id,
      viewportLabel: viewport.label,
      state: stateName,
      passed: issues.length === 0,
      checksCount: checksCount,
      issues: issues,
      hasOverflow: layoutStats.hasOverflow,
      minFontPx: layoutStats.minFontPx,
      minTargetWidthPx: layoutStats.minTargetWidthPx,
      minTargetHeightPx: layoutStats.minTargetHeightPx,
      targetCount: layoutStats.targetCount,
      minTextContrast: contrastStats.minTextContrast,
      minUiContrast: contrastStats.minUiContrast,
      minFocusContrast: focusStats.minFocusContrast,
      focusedCount: focusStats.focusedCount
    };
  }

  async function waitForInputPhase(hostEl, timeoutMs) {
    var start = Date.now();
    while (Date.now() - start < timeoutMs) {
      var pad = hostEl.querySelector('.kaja-pad');
      if (pad && pad.getAttribute('aria-disabled') === 'false') {
        return true;
      }
      await sleep(35);
    }
    return false;
  }

  function renderVisualSummary(summaryEl, results, hostEl, cdpAvailable) {
    var totalFailed = results.filter(function (r) { return !r.passed; }).length;
    var html = '<h2 class="audit-pealkiri">' +
      (totalFailed === 0
        ? 'Kõik paigutuse, WCAG AA kontrasti ja klaviatuurifookuse kontrollid läbisid edukalt'
        : ('Leiti vigu: ' + totalFailed + ' vaates')) +
      '</h2>';

    html += '<p class="audit-alaminfo">Fookuse testimise viis: ' +
      (cdpAvailable ? 'päris Tab ja Shift+Tab klahvisündmused (CDP)' : 'brauseri stiililehe ja fookuse kontroll') +
      '</p>';

    html += '<div class="audit-eelvaade-nupud">';
    for (var v = 0; v < VIEWPORTS.length; v += 1) {
      var vp = VIEWPORTS[v];
      html += '<button type="button" class="audit-eelvaade-nupp" data-vp="' + v + '">' +
        'Näita ' + vp.id +
        '</button>';
    }
    html += '</div>';

    html += '<table class="audit-tabel"><thead><tr>' +
      '<th>Mõõt</th>' +
      '<th>Olek</th>' +
      '<th>Tulemus</th>' +
      '<th>Ülevool</th>' +
      '<th>Min tekst</th>' +
      '<th>Min klikiala</th>' +
      '<th>Tekstikontrast</th>' +
      '<th>Ikoonikontrast</th>' +
      '<th>Fookuskontrast</th>' +
      '</tr></thead><tbody>';

    for (var i = 0; i < results.length; i += 1) {
      var row = results[i];
      html += '<tr class="' + (row.passed ? 'audit-rida-ok' : 'audit-rida-viga') + '">' +
        '<td>' + row.viewport + '</td>' +
        '<td>' + row.state + '</td>' +
        '<td>' + (row.passed ? 'KORRAS' : 'VIGA') + '</td>' +
        '<td>' + (row.hasOverflow ? 'JAH' : 'ei') + '</td>' +
        '<td>' + row.minFontPx + ' px</td>' +
        '<td>' + row.minTargetWidthPx + 'x' + row.minTargetHeightPx + ' px</td>' +
        '<td>' + row.minTextContrast.toFixed(2) + ':1</td>' +
        '<td>' + row.minUiContrast.toFixed(2) + ':1</td>' +
        '<td>' + row.minFocusContrast.toFixed(2) + ':1 (' + row.focusedCount + ')</td>' +
        '</tr>';
      if (row.issues.length > 0) {
        html += '<tr class="audit-rida-detail"><td colspan="9">' +
          row.issues.join('<br>') +
          '</td></tr>';
      }
    }
    html += '</tbody></table>';
    summaryEl.innerHTML = html;

    var activePreview = null;
    var previewBtns = summaryEl.querySelectorAll('[data-vp]');
    for (var b = 0; b < previewBtns.length; b += 1) {
      previewBtns[b].addEventListener('click', function (ev) {
        var idx = Number(ev.currentTarget.getAttribute('data-vp'));
        var targetVp = VIEWPORTS[idx];
        if (!targetVp) {
          return;
        }
        if (activePreview) {
          activePreview.destroy();
          activePreview = null;
        }
        hostEl.style.width = targetVp.width + 'px';
        hostEl.style.height = targetVp.height + 'px';
        activePreview = window.AdModules.KajaGame.mount(hostEl, {
          title: 'Kaja mälumäng (' + targetVp.id + ')',
          seed: 2026
        });
      });
    }
  }

  async function runAll() {
    var hostEl = document.getElementById('audit-host');
    var summaryEl = document.getElementById('audit-kokkuvote');
    var results = [];

    var cdpAvailable = false;
    try {
      var prepResp = await fetch('/fookus-ettevalmistus', { method: 'POST' });
      var prepJson = await prepResp.json();
      cdpAvailable = Boolean(prepJson && prepJson.cdp);
    } catch (_e) {
      cdpAvailable = false;
    }

    for (var i = 0; i < VIEWPORTS.length; i += 1) {
      var vp = VIEWPORTS[i];
      hostEl.style.width = vp.width + 'px';
      hostEl.style.height = vp.height + 'px';
      await settleLayout(20);

      var instance = window.AdModules.KajaGame.mount(hostEl, {
        title: 'Kaja mälumäng',
        seed: 2026
      });

      /* 1. Algseis */
      await settleLayout(50);
      results.push(await auditFullState(hostEl, vp, 'algseis', cdpAvailable));

      /* 2. Aktiivne mänguseis */
      var startBtn = hostEl.querySelector('[data-role="start"]');
      if (startBtn) {
        startBtn.click();
      }
      var reachedInput = await waitForInputPhase(hostEl, 3000);
      await settleLayout(180);
      var activeSnap = await auditFullState(hostEl, vp, 'aktiivne', cdpAvailable);
      if (!reachedInput) {
        activeSnap.passed = false;
        activeSnap.issues.push('Mäng ei jõudnud ooteaja jooksul sisestusfaasi');
      }
      results.push(activeSnap);

      /* 3. Lõpukaart */
      instance.forceWin();
      await settleLayout(180);
      results.push(await auditFullState(hostEl, vp, 'lõpukaart', cdpAvailable));

      instance.destroy();
    }

    hostEl.style.width = VIEWPORTS[0].width + 'px';
    hostEl.style.height = VIEWPORTS[0].height + 'px';
    window.AdModules.KajaGame.mount(hostEl, {
      title: 'Kaja mälumäng',
      seed: 2026
    });

    renderVisualSummary(summaryEl, results, hostEl, cdpAvailable);

    await fetch('/tulemus', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userAgent: navigator.userAgent,
        cdpFocusTested: cdpAvailable,
        results: results
      })
    });
  }

  window.addEventListener('load', function () {
    runAll().catch(async function (err) {
      var msg = err && err.stack ? String(err.stack) : String(err);
      try {
        await fetch('/tulemus', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fatalError: msg, results: [] })
        });
      } catch (_ignore) {
        /* Server võib olla juba suletud */
      }
    });
  });
}

/* Kontrolllehe HTML: fookuse alguspunkt asub vahetult enne #audit-host konteinerit */
function buildAuditHtml() {
  return [
    '<!DOCTYPE html>',
    '<html lang="et">',
    '<head>',
    '  <meta charset="utf-8">',
    '  <meta name="viewport" content="width=device-width, initial-scale=1">',
    '  <title>Kaja mälumäng: paigutuse, WCAG AA kontrasti ja fookuse kontroll</title>',
    '  <link rel="stylesheet" href="/kaja-game.css">',
    '  <style>',
    '    html, body {',
    '      margin: 0;',
    '      padding: 0;',
    '      background-color: #0e1c2f;',
    '      color: #f4f7fb;',
    '      font-family: system-ui, sans-serif;',
    '    }',
    '    .audit-leht {',
    '      padding: 18px;',
    '      display: flex;',
    '      flex-direction: column;',
    '      gap: 18px;',
    '      align-items: flex-start;',
    '    }',
    '    .audit-fookus-ankur {',
    '      position: fixed;',
    '      top: 0;',
    '      left: 0;',
    '      width: 1px;',
    '      height: 1px;',
    '      opacity: 0.01;',
    '      pointer-events: none;',
    '    }',
    '    .audit-host {',
    '      flex: 0 0 auto;',
    '      position: relative;',
    '      container-type: size;',
    '      overflow: hidden;',
    '      outline: 2px solid rgba(255, 211, 107, 0.55);',
    '    }',
    '    .audit-kokkuvote {',
    '      width: 100%;',
    '      max-width: 1120px;',
    '    }',
    '    .audit-pealkiri {',
    '      margin: 0 0 6px 0;',
    '      font-size: 20px;',
    '    }',
    '    .audit-alaminfo {',
    '      margin: 0 0 12px 0;',
    '      color: #ffd36b;',
    '      font-size: 15px;',
    '    }',
    '    .audit-eelvaade-nupud {',
    '      display: flex;',
    '      flex-wrap: wrap;',
    '      gap: 8px;',
    '      margin-bottom: 12px;',
    '    }',
    '    .audit-eelvaade-nupp {',
    '      min-height: 40px;',
    '      padding: 8px 14px;',
    '      border-radius: 10px;',
    '      border: 1px solid #ffd36b;',
    '      background-color: #1f3a5f;',
    '      color: #ffffff;',
    '      font-size: 15px;',
    '      font-weight: 600;',
    '      cursor: pointer;',
    '    }',
    '    .audit-tabel {',
    '      width: 100%;',
    '      border-collapse: collapse;',
    '      background-color: #162a45;',
    '      font-size: 15px;',
    '    }',
    '    .audit-tabel th, .audit-tabel td {',
    '      padding: 8px 10px;',
    '      border: 1px solid rgba(255, 255, 255, 0.16);',
    '      text-align: left;',
    '    }',
    '    .audit-rida-ok td:nth-child(3) {',
    '      color: #7ef2b1;',
    '      font-weight: 700;',
    '    }',
    '    .audit-rida-viga td:nth-child(3) {',
    '      color: #ff9b9b;',
    '      font-weight: 700;',
    '    }',
    '    .audit-rida-detail td {',
    '      background-color: #3a1820;',
    '      color: #ffd7d7;',
    '    }',
    '  </style>',
    '</head>',
    '<body>',
    '  <div class="audit-leht">',
    '    <div id="audit-kokkuvote" class="audit-kokkuvote">Paigutuse, kontrasti ja fookuse kontroll käib...</div>',
    '    <div id="fookuse-algus" class="audit-fookus-ankur" tabindex="-1"></div>',
    '    <div id="audit-host" class="audit-host" style="width: 1180px; height: 740px;"></div>',
    '  </div>',
    '  <script>(' + browserAuditMain.toString() + ')();</script>',
    '  <script src="/kaja-engine.js"></script>',
    '  <script src="/kaja-game.js"></script>',
    '</body>',
    '</html>'
  ].join('\n');
}

/* Trükib käsureale ülevaatliku raporti */
function printReport(payload) {
  if (!payload || payload.fatalError) {
    console.error('Kriitiline viga kontrollimisel:');
    console.error(payload ? payload.fatalError : 'Tühi vastus brauserist');
    return false;
  }

  const results = Array.isArray(payload.results) ? payload.results : [];
  if (results.length === 0) {
    console.error('Viga: ühtegi mõõtmistulemust ei saabunud.');
    return false;
  }

  console.log('Paigutuse, WCAG AA kontrasti ja klaviatuurifookuse kontroll: kaja-game');
  console.log('Keskkond: ' + (payload.userAgent || 'tundmatu brauser'));
  console.log(
    'Fookuse režiim: ' +
    (payload.cdpFocusTested
      ? 'päris Tab ja Shift+Tab klahvisündmused (CDP :focus-visible)'
      : 'käsitsi brauseri fookus ja stiililehe analüüs')
  );
  console.log('');

  let totalChecks = 0;
  let failedSnapshots = 0;
  let globalMinTextContrast = Infinity;
  let globalMinUiContrast = Infinity;
  let globalMinFocusContrast = Infinity;

  for (const r of results) {
    totalChecks += Number(r.checksCount) || 0;
    if (r.minTextContrast > 0 && r.minTextContrast < globalMinTextContrast) {
      globalMinTextContrast = r.minTextContrast;
    }
    if (r.minUiContrast > 0 && r.minUiContrast < globalMinUiContrast) {
      globalMinUiContrast = r.minUiContrast;
    }
    if (r.minFocusContrast > 0 && r.minFocusContrast < globalMinFocusContrast) {
      globalMinFocusContrast = r.minFocusContrast;
    }

    const tag = r.passed ? '[KORRAS]' : '[VIGA]  ';
    const vpPadded = String(r.viewport).padEnd(9, ' ');
    const statePadded = String(r.state).padEnd(10, ' ');
    const overflowText = r.hasOverflow ? 'JAH' : 'ei ';
    const fontText = Number(r.minFontPx).toFixed(1) + ' px';
    const targetText =
      Number(r.minTargetWidthPx).toFixed(0) + 'x' +
      Number(r.minTargetHeightPx).toFixed(0) + ' px';
    const textCr = Number(r.minTextContrast).toFixed(2) + ':1';
    const uiCr = Number(r.minUiContrast).toFixed(2) + ':1';
    const focusCr = Number(r.minFocusContrast).toFixed(2) + ':1 (' + r.focusedCount + ')';

    console.log(
      tag + ' ' + vpPadded + ' | ' + statePadded +
      ' | ülevool: ' + overflowText +
      ' | tekst: ' + fontText +
      ' | klikk: ' + targetText +
      ' | teksti K: ' + textCr +
      ' | ikooni K: ' + uiCr +
      ' | fookuse K: ' + focusCr
    );

    if (!r.passed) {
      failedSnapshots += 1;
      for (const issue of r.issues) {
        console.log('         * ' + issue);
      }
    }
  }

  const uniqueViewports = new Set(results.map((r) => r.viewport)).size;
  console.log('');
  console.log(
    'WCAG AA miinimumid kogu moodulis -> ' +
    'tekst: ' + (globalMinTextContrast === Infinity ? '0' : globalMinTextContrast.toFixed(2)) + ':1 (nõutud 4.50:1) | ' +
    'ikoonid ja olekud: ' + (globalMinUiContrast === Infinity ? '0' : globalMinUiContrast.toFixed(2)) + ':1 (nõutud 3.00:1) | ' +
    'fookusring: ' + (globalMinFocusContrast === Infinity ? '0' : globalMinFocusContrast.toFixed(2)) + ':1 (nõutud 3.00:1)'
  );
  console.log(
    'Kokku kontrollitud: ' + uniqueViewports + ' ekraanimõõtu, ' +
    results.length + ' vaadet, ' + totalChecks + ' üksikkontrolli. ' +
    'Vigadega vaateid: ' + failedSnapshots + '.'
  );

  return failedSnapshots === 0;
}

/* Peaprotsess: HTTP server, CDP klaviatuurisild ja peata Chromium */
async function main() {
  let resolveReport;
  const reportPromise = new Promise((resolve) => {
    resolveReport = resolve;
  });

  let reportReceived = false;
  let activeCdpPort = 0;
  let auditUrl = '';

  const cdpKeyboard = createCdpKeyboardDriver(
    () => activeCdpPort,
    'http://127.0.0.1:'
  );

  function readJsonBody(req) {
    return new Promise((resolve) => {
      let body = '';
      req.setEncoding('utf8');
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', () => {
        if (!body) {
          resolve({});
          return;
        }
        try {
          resolve(JSON.parse(body));
        } catch (_e) {
          resolve({});
        }
      });
    });
  }

  const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
    const pathname = reqUrl.pathname;

    if (req.method === 'GET' && (pathname === '/' || pathname === '/kontroll')) {
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store'
      });
      res.end(buildAuditHtml());
      return;
    }

    if (req.method === 'GET' && pathname === '/kaja-game.css') {
      res.writeHead(200, {
        'Content-Type': 'text/css; charset=utf-8',
        'Cache-Control': 'no-store'
      });
      res.end(fs.readFileSync(path.join(__dirname, 'kaja-game.css')));
      return;
    }

    if (req.method === 'GET' && (pathname === '/kaja-engine.js' || pathname === '/kaja-game.js')) {
      const fileName = pathname.slice(1);
      res.writeHead(200, {
        'Content-Type': 'application/javascript; charset=utf-8',
        'Cache-Control': 'no-store'
      });
      res.end(fs.readFileSync(path.join(__dirname, fileName)));
      return;
    }

    if (req.method === 'POST' && pathname === '/fookus-ettevalmistus') {
      let ready = false;
      if (activeCdpPort > 0) {
        try {
          ready = await cdpKeyboard.prepareFocus();
        } catch (_e) {
          ready = false;
        }
      }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, cdp: ready }));
      return;
    }

    if (req.method === 'POST' && pathname === '/vajuta-klahv') {
      const payload = await readJsonBody(req);
      let sent = false;
      if (activeCdpPort > 0 && payload.key === 'Tab') {
        try {
          sent = await cdpKeyboard.pressTab(Boolean(payload.shift));
        } catch (_e) {
          sent = false;
        }
      }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: sent, cdp: sent }));
      return;
    }

    if (req.method === 'POST' && pathname === '/tulemus') {
      const parsed = await readJsonBody(req);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end('{"ok":true}');
      if (!reportReceived) {
        reportReceived = true;
        resolveReport(parsed);
      }
      return;
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Ei leitud');
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });

  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  auditUrl = 'http://127.0.0.1:' + port + '/kontroll';

  const browserBinary = waitManualBrowser ? null : findBrowserBinary();
  let childProc = null;
  let tempProfileDir = null;

  function cleanupBrowser() {
    cdpKeyboard.close();
    if (childProc && !childProc.killed) {
      try {
        childProc.kill('SIGKILL');
      } catch (_e) {
        /* Juba lõppenud */
      }
    }
    if (tempProfileDir) {
      try {
        fs.rmSync(tempProfileDir, { recursive: true, force: true });
      } catch (_e) {
        /* Ajutise profiili kustutamise tõrget võib eirata */
      }
      tempProfileDir = null;
    }
  }

  process.on('SIGINT', () => {
    cleanupBrowser();
    server.close(() => process.exit(130));
  });

  async function launchHeadless(headlessFlag) {
    activeCdpPort = await findFreePort();
    tempProfileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kaja-audit-'));
    const chromeArgs = [
      headlessFlag,
      '--remote-debugging-port=' + activeCdpPort,
      '--remote-allow-origins=*',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--disable-background-networking',
      '--disable-sync',
      '--mute-audio',
      '--window-size=1440,1000',
      '--user-data-dir=' + tempProfileDir,
      auditUrl
    ];

    if (typeof process.getuid === 'function' && process.getuid() === 0) {
      chromeArgs.unshift('--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage');
    }

    return spawn(browserBinary, chromeArgs, { stdio: 'ignore' });
  }

  let timeoutHandle = null;

  if (browserBinary) {
    childProc = await launchHeadless('--headless=new');
    childProc.once('exit', async (code) => {
      if (!reportReceived && code !== 0) {
        cleanupBrowser();
        childProc = await launchHeadless('--headless');
      }
    });

    timeoutHandle = setTimeout(() => {
      if (!reportReceived) {
        resolveReport({
          fatalError: 'Ajalimiit (35 s) täitus enne, kui peata brauser raporti saatis.'
        });
      }
    }, 35000);
  } else {
    console.log('Ava kontrollleht brauseris (raport saadetakse automaatselt siia terminali):');
    console.log('  ' + auditUrl);
    console.log('');
  }

  const report = await reportPromise;
  if (timeoutHandle) {
    clearTimeout(timeoutHandle);
  }

  cleanupBrowser();
  const allPassed = printReport(report);

  if (keepServerOpen) {
    console.log('');
    console.log('Visuaalne eelvaade ja tabel töötavad aadressil: ' + auditUrl);
    console.log('Sulgemiseks vajuta Ctrl+C.');
    return;
  }

  await new Promise((resolve) => server.close(resolve));
  process.exit(allPassed ? 0 : 1);
}

main().catch((err) => {
  console.error('Ootamatu viga:', err);
  process.exit(1);
});
