import fs from 'node:fs';
import http from 'node:http';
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

/* Brauseris käivitatav paigutuse kontrollija (serialiseeritakse otse testlehele) */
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

  /* Vaikne Core teostus automaatkontrolli jaoks */
  var soundEnabled = false;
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
        /* Jätka ka siis, kui fonts API pole saadaval */
      }
    }
    await waitFrames(3);
  }

  function describeElement(el) {
    if (!el || !el.tagName) {
      return 'tundmatu';
    }
    var tag = el.tagName.toLowerCase();
    var roleAttr = el.getAttribute('data-role');
    var padAttr = el.getAttribute('data-pad');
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

  function round1(num) {
    return Math.round(num * 10) / 10;
  }

  /* Kontrollib ühe mõõdu ja ühe mänguoleku kõiki nõudeid */
  function auditSnapshot(hostEl, viewport, stateName) {
    var issues = [];
    var checksCount = 0;

    function check(condition, errorMessage) {
      checksCount += 1;
      if (!condition) {
        issues.push(errorMessage);
      }
    }

    var hostRect = hostEl.getBoundingClientRect();
    check(
      Math.abs(hostRect.width - viewport.width) <= SUBPIXEL_TOLERANCE &&
      Math.abs(hostRect.height - viewport.height) <= SUBPIXEL_TOLERANCE,
      'Hosti mõõt ei vasta etteantule: oodati ' + viewport.width + 'x' + viewport.height +
      ', saadi ' + round1(hostRect.width) + 'x' + round1(hostRect.height)
    );

    var rootEl = hostEl.querySelector('.kaja-root');
    check(Boolean(rootEl), 'Juurelement .kaja-root puudub');
    if (!rootEl) {
      return {
        viewport: viewport.id,
        state: stateName,
        passed: false,
        checksCount: checksCount,
        issues: issues,
        minFontPx: 0,
        minTargetWidthPx: 0,
        minTargetHeightPx: 0,
        targetCount: 0,
        hasOverflow: true
      };
    }

    var rootRect = rootEl.getBoundingClientRect();
    check(
      Math.abs(rootRect.width - viewport.width) <= SUBPIXEL_TOLERANCE &&
      Math.abs(rootRect.height - viewport.height) <= SUBPIXEL_TOLERANCE,
      '.kaja-root ei täida hosti 100%: saadi ' + round1(rootRect.width) + 'x' + round1(rootRect.height)
    );

    /* Puutekaitse kontroll */
    var rootTouchAction = window.getComputedStyle(rootEl).touchAction;
    check(
      rootTouchAction === 'manipulation' || rootTouchAction === 'none',
      '.kaja-root touch-action peab vältima juhuslikku suumimist/kerimist, saadi: ' + rootTouchAction
    );

    /* 1. Ülevoolu ja piiride kontroll */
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
      check(
        !horizOverflow,
        'Horisontaalne ülevool elemendis ' + containerSelectors[c] +
        ' (scrollWidth ' + box.scrollWidth + ' > clientWidth ' + box.clientWidth + ')'
      );
      check(
        !vertOverflow,
        'Vertikaalne ülevool elemendis ' + containerSelectors[c] +
        ' (scrollHeight ' + box.scrollHeight + ' > clientHeight ' + box.clientHeight + ')'
      );
    }

    /* Kõik nähtavad alam-elemendid peavad mahtuma .kaja-root sisse */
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
      check(
        !(outLeft || outTop || outRight || outBottom),
        'Element ulatub .kaja-root piiridest välja: ' + describeElement(el) +
        ' (kast ' + round1(r.left - rootRect.left) + ',' + round1(r.top - rootRect.top) +
        ' kuni ' + round1(r.right - rootRect.left) + ',' + round1(r.bottom - rootRect.top) + ')'
      );
    }

    /* Põhipaneelide omavahelise kattumatuse kontroll */
    var headerEl = rootEl.querySelector('.kaja-header');
    var mainEl = rootEl.querySelector('.kaja-main');
    var panelEl = rootEl.querySelector('.kaja-panel');
    var boardEl = rootEl.querySelector('.kaja-board');

    if (headerEl && mainEl) {
      check(
        overlapArea(headerEl.getBoundingClientRect(), mainEl.getBoundingClientRect()) <= 1,
        'Ülariba .kaja-header ja põhiala .kaja-main kattuvad'
      );
    }
    if (panelEl && boardEl) {
      check(
        overlapArea(panelEl.getBoundingClientRect(), boardEl.getBoundingClientRect()) <= 1,
        'Infopaneel .kaja-panel ja mängulaud .kaja-board kattuvad'
      );
    }

    /* 2. Tekstisuuruste ja teksti lõikumise kontroll (vähemalt 15 px) */
    var minFontPx = Infinity;
    var textElementsChecked = 0;

    for (var t = 0; t < allNodes.length; t += 1) {
      var textEl = allNodes[t];
      if (!isVisible(textEl, rootEl) || !hasDirectText(textEl)) {
        continue;
      }
      var computed = window.getComputedStyle(textEl);
      var fontSize = parseFloat(computed.fontSize);
      if (!Number.isFinite(fontSize)) {
        continue;
      }
      textElementsChecked += 1;
      if (fontSize < minFontPx) {
        minFontPx = fontSize;
      }
      var snippet = textEl.textContent.trim().slice(0, 28);
      check(
        fontSize >= MIN_FONT_PX - 0.05,
        'Liiga väike tekst (' + round1(fontSize) + ' px, nõutud vähemalt ' + MIN_FONT_PX + ' px) elemendis ' +
        describeElement(textEl) + ' ("' + snippet + '")'
      );
    }

    check(textElementsChecked > 0, 'Ühtegi nähtavat tekstielementi ei leitud');

    /* Kontrolli, et pealkiri, seisukaardid, nupud ja koodikast ei lõikaks teksti */
    var textBoxes = rootEl.querySelectorAll('.kaja-title, .kaja-stat, .kaja-btn, .kaja-card-code-box');
    for (var tb = 0; tb < textBoxes.length; tb += 1) {
      var tbEl = textBoxes[tb];
      if (!isVisible(tbEl, rootEl)) {
        continue;
      }
      var clippedHoriz = tbEl.scrollWidth > tbEl.clientWidth + 1;
      if (clippedHoriz) {
        overflowDetected = true;
      }
      check(
        !clippedHoriz,
        'Tekst ei mahu elemendi laiusesse: ' + describeElement(tbEl) +
        ' (' + tbEl.scrollWidth + ' > ' + tbEl.clientWidth + ')'
      );
    }

    /* 3. Klikitavate alade kontroll (vähemalt 44x44 px ja omavaheline kattumatus aktiivses kihis) */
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
      check(
        br.width >= MIN_TARGET_PX - SUBPIXEL_TOLERANCE &&
        br.height >= MIN_TARGET_PX - SUBPIXEL_TOLERANCE,
        'Klikitav ala on väiksem kui 44x44 px elemendil ' + describeElement(btn) +
        ': ' + round1(br.width) + 'x' + round1(br.height) + ' px'
      );

      if (btn.classList.contains('kaja-pad')) {
        var padTouch = window.getComputedStyle(btn).touchAction;
        check(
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

    check(activeButtons.length >= 2, 'Aktiivses kihis peab olema vähemalt 2 klikitavat nuppu');

    /* Aktiivse kihi klikitavad nupud ei tohi üksteisega kattuda */
    for (var m = 0; m < activeButtons.length; m += 1) {
      for (var n = m + 1; n < activeButtons.length; n += 1) {
        var area = overlapArea(activeButtons[m].rect, activeButtons[n].rect);
        check(
          area <= 1,
          'Klikitavad alad kattuvad: ' + describeElement(activeButtons[m].el) +
          ' ja ' + describeElement(activeButtons[n].el)
        );
      }
    }

    return {
      viewport: viewport.id,
      viewportLabel: viewport.label,
      state: stateName,
      passed: issues.length === 0,
      checksCount: checksCount,
      issues: issues,
      minFontPx: minFontPx === Infinity ? 0 : round1(minFontPx),
      minTargetWidthPx: minTargetW === Infinity ? 0 : round1(minTargetW),
      minTargetHeightPx: minTargetH === Infinity ? 0 : round1(minTargetH),
      targetCount: activeButtons.length,
      hasOverflow: overflowDetected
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

  function renderVisualSummary(summaryEl, results, hostEl) {
    var totalFailed = results.filter(function (r) { return !r.passed; }).length;
    var html = '<h2 class="audit-pealkiri">' +
      (totalFailed === 0 ? 'Kõik paigutuskontrollid läbisid edukalt' : ('Leiti vigu: ' + totalFailed + ' vaates')) +
      '</h2>';

    html += '<div class="audit-eelvaade-nupud">';
    for (var v = 0; v < VIEWPORTS.length; v += 1) {
      var vp = VIEWPORTS[v];
      html += '<button type="button" class="audit-eelvaade-nupp" data-vp="' + v + '">' +
        'Näita ' + vp.id +
        '</button>';
    }
    html += '</div>';

    html += '<table class="audit-tabel"><thead><tr>' +
      '<th>Mõõt</th><th>Olek</th><th>Tulemus</th><th>Ülevool</th><th>Min tekst</th><th>Min klikiala</th>' +
      '</tr></thead><tbody>';

    for (var i = 0; i < results.length; i += 1) {
      var row = results[i];
      html += '<tr class="' + (row.passed ? 'audit-rida-ok' : 'audit-rida-viga') + '">' +
        '<td>' + row.viewport + '</td>' +
        '<td>' + row.state + '</td>' +
        '<td>' + (row.passed ? 'KORRAS' : 'VIGA') + '</td>' +
        '<td>' + (row.hasOverflow ? 'JAH' : 'ei') + '</td>' +
        '<td>' + row.minFontPx + ' px</td>' +
        '<td>' + row.minTargetWidthPx + 'x' + row.minTargetHeightPx + ' px (' + row.targetCount + ')</td>' +
        '</tr>';
      if (row.issues.length > 0) {
        html += '<tr class="audit-rida-detail"><td colspan="6">' +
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

    for (var i = 0; i < VIEWPORTS.length; i += 1) {
      var vp = VIEWPORTS[i];
      hostEl.style.width = vp.width + 'px';
      hostEl.style.height = vp.height + 'px';
      await settleLayout(20);

      var instance = window.AdModules.KajaGame.mount(hostEl, {
        title: 'Kaja mälumäng',
        seed: 2026
      });

      /* 1. Algseis (koos "Alusta mängu" nupuga) */
      await settleLayout(40);
      results.push(auditSnapshot(hostEl, vp, 'algseis'));

      /* 2. Aktiivne mänguseis (pärast 1. vooru ettenäitamist, kui mängunupud on lukust lahti) */
      var startBtn = hostEl.querySelector('[data-role="start"]');
      if (startBtn) {
        startBtn.click();
      }
      var reachedInput = await waitForInputPhase(hostEl, 3000);
      /* Oota CSS üleminekute (0.12 s) täielikku lõppu enne mõõtmist */
      await settleLayout(180);
      var activeSnap = auditSnapshot(hostEl, vp, 'aktiivne');
      if (!reachedInput) {
        activeSnap.passed = false;
        activeSnap.issues.push('Mäng ei jõudnud ooteaja jooksul sisestusfaasi');
      }
      results.push(activeSnap);

      /* 3. Lõpukaart (overlay mängu peal) */
      instance.forceWin();
      await settleLayout(160);
      results.push(auditSnapshot(hostEl, vp, 'lõpukaart'));

      instance.destroy();
    }

    /* Jäta viimasena 1180x740 vaade nähtavale visuaalseks ülevaatuseks */
    hostEl.style.width = VIEWPORTS[0].width + 'px';
    hostEl.style.height = VIEWPORTS[0].height + 'px';
    window.AdModules.KajaGame.mount(hostEl, {
      title: 'Kaja mälumäng',
      seed: 2026
    });

    renderVisualSummary(summaryEl, results, hostEl);

    var payload = {
      userAgent: navigator.userAgent,
      results: results
    };

    await fetch('/tulemus', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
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

/* Koostab kontrolllehe HTML-i: leht ise seab hostile mõõdud ja container-type: size */
function buildAuditHtml() {
  return [
    '<!DOCTYPE html>',
    '<html lang="et">',
    '<head>',
    '  <meta charset="utf-8">',
    '  <meta name="viewport" content="width=device-width, initial-scale=1">',
    '  <title>Kaja mälumäng: paigutuse automaatkontroll</title>',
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
    '    .audit-host {',
    '      flex: 0 0 auto;',
    '      position: relative;',
    '      container-type: size;',
    '      overflow: hidden;',
    '      outline: 2px solid rgba(255, 211, 107, 0.55);',
    '    }',
    '    .audit-kokkuvote {',
    '      width: 100%;',
    '      max-width: 980px;',
    '    }',
    '    .audit-pealkiri {',
    '      margin: 0 0 12px 0;',
    '      font-size: 20px;',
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
    '    <div id="audit-kokkuvote" class="audit-kokkuvote">Paigutuse kontroll käib...</div>',
    '    <div id="audit-host" class="audit-host" style="width: 1180px; height: 740px;"></div>',
    '  </div>',
    '  <script>(' + browserAuditMain.toString() + ')();</script>',
    '  <script src="/kaja-engine.js"></script>',
    '  <script src="/kaja-game.js"></script>',
    '</body>',
    '</html>'
  ].join('\n');
}

/* Vormindab ja trükib raporti käsureale */
function printReport(payload) {
  if (!payload || payload.fatalError) {
    console.error('Kriitiline viga paigutuse kontrollimisel:');
    console.error(payload ? payload.fatalError : 'Tühi vastus brauserist');
    return false;
  }

  const results = Array.isArray(payload.results) ? payload.results : [];
  if (results.length === 0) {
    console.error('Viga: ühtegi mõõtmistulemust ei saabunud.');
    return false;
  }

  console.log('Paigutuse automaatkontroll: kaja-game');
  console.log('Keskkond: ' + (payload.userAgent || 'tundmatu brauser'));
  console.log('');

  let totalChecks = 0;
  let failedSnapshots = 0;

  for (const r of results) {
    totalChecks += Number(r.checksCount) || 0;
    const tag = r.passed ? '[KORRAS]' : '[VIGA]  ';
    const vpPadded = String(r.viewport).padEnd(9, ' ');
    const statePadded = String(r.state).padEnd(10, ' ');
    const overflowText = r.hasOverflow ? 'JAH' : 'ei ';
    const fontText = Number(r.minFontPx).toFixed(1) + ' px';
    const targetText =
      Number(r.minTargetWidthPx).toFixed(1) + 'x' +
      Number(r.minTargetHeightPx).toFixed(1) + ' px (' + r.targetCount + ' nuppu)';

    console.log(
      tag + ' ' + vpPadded + ' | ' + statePadded +
      ' | ülevool: ' + overflowText +
      ' | min tekst: ' + fontText +
      ' | min klikiala: ' + targetText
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
    'Kokku kontrollitud: ' + uniqueViewports + ' ekraanimõõtu, ' +
    results.length + ' vaadet, ' + totalChecks + ' üksikkontrolli. ' +
    'Vigadega vaateid: ' + failedSnapshots + '.'
  );

  return failedSnapshots === 0;
}

/* Käivitab kohaliku serveri ja peata brauseri */
async function main() {
  let resolveReport;
  const reportPromise = new Promise((resolve) => {
    resolveReport = resolve;
  });

  let reportReceived = false;

  const server = http.createServer((req, res) => {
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

    if (req.method === 'POST' && pathname === '/tulemus') {
      let body = '';
      req.setEncoding('utf8');
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', () => {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end('{"ok":true}');
        if (!reportReceived) {
          reportReceived = true;
          try {
            resolveReport(JSON.parse(body));
          } catch (err) {
            resolveReport({ fatalError: 'Vigane JSON raport: ' + err.message });
          }
        }
      });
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
  const auditUrl = 'http://127.0.0.1:' + port + '/kontroll';

  const browserBinary = waitManualBrowser ? null : findBrowserBinary();
  let childProc = null;
  let tempProfileDir = null;

  function cleanupBrowser() {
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

  function launchHeadless(headlessFlag) {
    tempProfileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kaja-paigutus-'));
    const chromeArgs = [
      headlessFlag,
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
    childProc = launchHeadless('--headless=new');
    childProc.once('exit', (code) => {
      if (!reportReceived && code !== 0) {
        cleanupBrowser();
        childProc = launchHeadless('--headless');
      }
    });

    timeoutHandle = setTimeout(() => {
      if (!reportReceived) {
        resolveReport({
          fatalError: 'Ajalimiit (25 s) täitus enne, kui peata brauser raporti saatis.'
        });
      }
    }, 25000);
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
    console.log('Visuaalne eelvaade töötab aadressil: ' + auditUrl);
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
