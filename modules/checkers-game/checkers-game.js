/**
 * AdModules.CheckersGame — iseseisev "3D Kabe: Kohvitopsid vs. Kommid" moodul.
 *
 * Omadused:
 * - Ruumiline 3D-laud (perspective + rotateX + 3D ääre-paksus), valitud/liikuv nupp tõuseb Z-teljel koos varjuga
 * - Dünaamiliselt skaleeritav laud options.boardSize põhjal (5×5, 6×6 vaikimisi, 8×8)
 * - Eristuvad 3D-ilmelised skaleeruvad SVG-nupud: Kohvitopsid vs. Kommid + kroonitud kuningad
 * - Nutikas AI-vastane (eelistab võtmisi, kroonimist ja ohutuid välju) + 2 mängija režiim
 * - Ühtne liides: mount(container, options), reset(), destroy(), getState(), setBoardSize(), setOpponent()
 */
(function (window) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core || {
    escapeHtml: function (v) {
      return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    },
    clamp: function (v, min, max) { return Math.max(min, Math.min(max, v)); },
    resolveContainer: function (t) {
      if (!t) return null;
      return typeof t === 'string' ? document.querySelector(t) : (t instanceof Element ? t : null);
    },
    emit: function (el, name, detail, cb) {
      if (typeof cb === 'function') {
        try { cb(detail); } catch (_) {}
      }
      if (el && el.dispatchEvent) {
        el.dispatchEvent(new CustomEvent('ad-mod:' + name, { detail: detail, bubbles: true }));
      }
    },
    prefersReducedMotion: function () {
      return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }
  };

  const ALLOWED_SIZES = Object.freeze([5, 6, 8]);

  function normalizeBoardSize(val) {
    const n = Math.round(Number(val) || 6);
    if (n === 5 || n === 6 || n === 8) return n;
    return 6;
  }

  function getPieceRowsForSize(size) {
    return size >= 8 ? 3 : 2;
  }

  function supports3dBoard() {
    try {
      if (typeof window.CSS === 'undefined' || typeof window.CSS.supports !== 'function') return false;
      return window.CSS.supports('transform-style', 'preserve-3d') &&
        window.CSS.supports('perspective', '800px') &&
        window.CSS.supports('aspect-ratio', '1 / 1');
    } catch (_) {
      return false;
    }
  }

  function buildFallbackPieceSvg(side, isKing) {
    // Iseseisev 2D SVG ilma väliste url(#...) viideteta (töötab ka vanemates brauserites)
    if (side === 'coffee') {
      const fill = isKing ? '#facc15' : '#ffffff';
      const band = isKing ? '#b45309' : '#1d4ed8';
      const stroke = isKing ? '#78350f' : '#1e3a8a';
      return (
        '<svg class="ad-chk__svg" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
          '<circle cx="32" cy="32" r="25" fill="' + fill + '" stroke="' + stroke + '" stroke-width="3.5"/>' +
          '<circle cx="32" cy="32" r="17" fill="' + band + '"/>' +
          '<text x="32" y="36.5" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="13" fill="#ffffff">' + (isKing ? '👑' : '0%') + '</text>' +
        '</svg>'
      );
    }
    const cFill = isKing ? '#fde047' : '#e2e8f0';
    const cStroke = isKing ? '#854d0e' : '#475569';
    return (
      '<svg class="ad-chk__svg" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<rect x="10" y="10" width="44" height="44" rx="9" fill="' + cFill + '" stroke="' + cStroke + '" stroke-width="3.5"/>' +
        '<rect x="17" y="17" width="30" height="30" rx="5" fill="#ffffff" opacity="0.65"/>' +
        (isKing
          ? '<text x="32" y="37.5" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="15" fill="#78350f">👑</text>'
          : '<circle cx="26" cy="28" r="2.2" fill="#64748b"/><circle cx="37" cy="27" r="2" fill="#64748b"/><circle cx="32" cy="36" r="2.4" fill="#64748b"/>') +
      '</svg>'
    );
  }

  let instanceSeq = 0;

  function build3dDefsSvg(p) {
    return (
      '<svg class="ad-chk__defs" width="0" height="0" aria-hidden="true" focusable="false" style="position:absolute;width:0;height:0;overflow:hidden;">' +
        '<defs>' +
          // 3D kohvitopsi silindriline stuudiovalgustus
          '<linearGradient id="' + p + 'cupBody" x1="0%" y1="0%" x2="100%" y2="0%">' +
            '<stop offset="0%" stop-color="#64748b"/>' +
            '<stop offset="26%" stop-color="#ffffff"/>' +
            '<stop offset="56%" stop-color="#e2e8f0"/>' +
            '<stop offset="86%" stop-color="#475569"/>' +
            '<stop offset="100%" stop-color="#cbd5e1"/>' +
          '</linearGradient>' +
          '<linearGradient id="' + p + 'cupBodyKing" x1="0%" y1="0%" x2="100%" y2="0%">' +
            '<stop offset="0%" stop-color="#92400e"/>' +
            '<stop offset="26%" stop-color="#fef9c3"/>' +
            '<stop offset="56%" stop-color="#facc15"/>' +
            '<stop offset="86%" stop-color="#78350f"/>' +
            '<stop offset="100%" stop-color="#fde047"/>' +
          '</linearGradient>' +
          '<linearGradient id="' + p + 'cupSleeve" x1="0%" y1="0%" x2="100%" y2="0%">' +
            '<stop offset="0%" stop-color="#041926"/>' +
            '<stop offset="28%" stop-color="#0e7490"/>' +
            '<stop offset="58%" stop-color="#083344"/>' +
            '<stop offset="88%" stop-color="#020d14"/>' +
            '<stop offset="100%" stop-color="#155e75"/>' +
          '</linearGradient>' +
          '<linearGradient id="' + p + 'cupSleeveKing" x1="0%" y1="0%" x2="100%" y2="0%">' +
            '<stop offset="0%" stop-color="#451a03"/>' +
            '<stop offset="28%" stop-color="#d97706"/>' +
            '<stop offset="58%" stop-color="#92400e"/>' +
            '<stop offset="88%" stop-color="#290f02"/>' +
            '<stop offset="100%" stop-color="#b45309"/>' +
          '</linearGradient>' +
          '<radialGradient id="' + p + 'lidTop" cx="35%" cy="30%" r="70%">' +
            '<stop offset="0%" stop-color="#ffffff"/>' +
            '<stop offset="65%" stop-color="#e2e8f0"/>' +
            '<stop offset="100%" stop-color="#94a3b8"/>' +
          '</radialGradient>' +
          '<radialGradient id="' + p + 'lidTopKing" cx="35%" cy="30%" r="70%">' +
            '<stop offset="0%" stop-color="#fef9c3"/>' +
            '<stop offset="62%" stop-color="#facc15"/>' +
            '<stop offset="100%" stop-color="#a16207"/>' +
          '</radialGradient>' +
          // 3D läikiva sfäärilise kommi valgustus (specular + subsurface bounce)
          '<radialGradient id="' + p + 'candySphere" cx="34%" cy="28%" r="68%">' +
            '<stop offset="0%" stop-color="#fff1f2"/>' +
            '<stop offset="18%" stop-color="#fb7185"/>' +
            '<stop offset="54%" stop-color="#e11d48"/>' +
            '<stop offset="86%" stop-color="#881337"/>' +
            '<stop offset="100%" stop-color="#f43f5e"/>' +
          '</radialGradient>' +
          '<radialGradient id="' + p + 'candySphereKing" cx="34%" cy="28%" r="68%">' +
            '<stop offset="0%" stop-color="#fdf4ff"/>' +
            '<stop offset="18%" stop-color="#f472b6"/>' +
            '<stop offset="52%" stop-color="#db2777"/>' +
            '<stop offset="85%" stop-color="#701a75"/>' +
            '<stop offset="100%" stop-color="#facc15"/>' +
          '</radialGradient>' +
          '<linearGradient id="' + p + 'wrapL" x1="0%" y1="0%" x2="100%" y2="100%">' +
            '<stop offset="0%" stop-color="#fecdd3"/>' +
            '<stop offset="48%" stop-color="#f43f5e"/>' +
            '<stop offset="100%" stop-color="#881337"/>' +
          '</linearGradient>' +
          '<linearGradient id="' + p + 'wrapKing" x1="0%" y1="0%" x2="100%" y2="100%">' +
            '<stop offset="0%" stop-color="#fef9c3"/>' +
            '<stop offset="48%" stop-color="#f59e0b"/>' +
            '<stop offset="100%" stop-color="#78350f"/>' +
          '</linearGradient>' +
          // 3D kuldne kuningakroon
          '<linearGradient id="' + p + 'crownGold" x1="0%" y1="0%" x2="100%" y2="0%">' +
            '<stop offset="0%" stop-color="#b45309"/>' +
            '<stop offset="28%" stop-color="#fef9c3"/>' +
            '<stop offset="55%" stop-color="#facc15"/>' +
            '<stop offset="88%" stop-color="#854d0e"/>' +
            '<stop offset="100%" stop-color="#fde047"/>' +
          '</linearGradient>' +
        '</defs>' +
      '</svg>'
    );
  }

  function buildCrown3dSvg(p, offsetY) {
    const dy = offsetY || 0;
    return (
      '<g transform="translate(0 ' + dy + ')">' +
        '<ellipse cx="34" cy="17.5" rx="13.5" ry="3.2" fill="#713f12" opacity="0.85"/>' +
        '<path d="M20.5 17L23.5 7.5L29.5 13L34 5.5L38.5 13L44.5 7.5L47.5 17C43 19.2 25 19.2 20.5 17Z" ' +
          'fill="url(#' + p + 'crownGold)" stroke="#713f12" stroke-width="1.2" stroke-linejoin="round"/>' +
        '<path d="M21 17.2C26 19.6 42 19.6 47 17.2V19.6C42 22 26 22 21 19.6Z" fill="url(#' + p + 'crownGold)" stroke="#713f12" stroke-width="1"/>' +
        '<circle cx="34" cy="5.5" r="2" fill="#fef9c3" stroke="#92400e" stroke-width="0.8"/>' +
        '<circle cx="23.5" cy="7.5" r="1.4" fill="#fef08a"/>' +
        '<circle cx="44.5" cy="7.5" r="1.4" fill="#fef08a"/>' +
        '<circle cx="34" cy="15.2" r="1.8" fill="#38bdf8"/>' +
      '</g>'
    );
  }

  function buildCoffeePieceSvg(isKing, p) {
    // Mängija nupp: Suhkruvaba jogurtitops (valge-sinine tops, "0%" märgis, fooliumkaas)
    const bodyGrad = isKing ? (p + 'cupBodyKing') : (p + 'cupBody');
    const lidGrad = isKing ? (p + 'lidTopKing') : (p + 'lidTop');
    const bandFill = isKing ? '#d97706' : '#1d4ed8';
    const bandDark = isKing ? '#78350f' : '#1e3a8a';
    const accent = isKing ? '#fef08a' : '#38bdf8';
    return (
      '<svg class="ad-chk__svg" viewBox="0 0 68 78" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<ellipse cx="34" cy="70" rx="16.5" ry="4.5" fill="rgba(0,0,0,0.42)"/>' +
        // Jogurtitopsi kooniline valge korpus
        '<path d="M15 24L53 24L47.5 66.5C46.5 70.5 21.5 70.5 20.5 66.5L15 24Z" fill="url(#' + bodyGrad + ')" stroke="' + bandDark + '" stroke-width="1.3"/>' +
        // Sinine "0% suhkrut" etikett topsi keskel
        '<path d="M17.2 35.5C24.5 39.2 43.5 39.2 50.8 35.5L48.7 56.5C42 60 26 60 19.3 56.5L17.2 35.5Z" fill="' + bandFill + '"/>' +
        '<path d="M17.2 35.5C24.5 39.2 43.5 39.2 50.8 35.5" stroke="' + accent + '" stroke-width="1.4"/>' +
        '<circle cx="34" cy="47.5" r="8.8" fill="#ffffff" stroke="' + accent + '" stroke-width="1.5"/>' +
        '<text x="34" y="51" text-anchor="middle" font-family="Nunito,Arial,sans-serif" font-weight="900" font-size="9.5" fill="' + bandDark + '">0%</text>' +
        // Lai jogurtitopsi fooliumkaas + avamissakk
        '<ellipse cx="34" cy="23.5" rx="21.5" ry="6.2" fill="url(#' + lidGrad + ')" stroke="' + bandFill + '" stroke-width="1.5"/>' +
        '<ellipse cx="34" cy="23.5" rx="16" ry="3.8" fill="none" stroke="' + accent + '" stroke-width="1.1" opacity="0.7"/>' +
        '<path d="M51.5 21.5L58.5 19.5L56 25.5Z" fill="' + accent + '" stroke="' + bandDark + '" stroke-width="0.9"/>' +
        '<path d="M21 30L23.5 64" stroke="rgba(255,255,255,0.55)" stroke-width="2.2" stroke-linecap="round"/>' +
        (isKing ? buildCrown3dSvg(p, -2) : '') +
      '</svg>'
    );
  }

  function buildCandyPieceSvg(isKing, p) {
    // Vastase nupp: 3D Suhkrutükk (isometriline kristalne kuubik)
    const topFill = isKing ? '#fef9c3' : '#ffffff';
    const leftFill = isKing ? '#fde047' : '#e2e8f0';
    const rightFill = isKing ? '#ca8a04' : '#cbd5e1';
    const strokeCol = isKing ? '#854d0e' : '#64748b';
    return (
      '<svg class="ad-chk__svg" viewBox="0 0 68 78" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<ellipse cx="34" cy="68.5" rx="19" ry="5.5" fill="rgba(0,0,0,0.44)"/>' +
        // Ülemine tahk
        '<polygon points="34,20 55,31 34,42 13,31" fill="' + topFill + '" stroke="' + strokeCol + '" stroke-width="1.4" stroke-linejoin="round"/>' +
        // Vasak tahk
        '<polygon points="13,31 34,42 34,66 13,54" fill="' + leftFill + '" stroke="' + strokeCol + '" stroke-width="1.4" stroke-linejoin="round"/>' +
        // Parem tahk
        '<polygon points="55,31 34,42 34,66 55,54" fill="' + rightFill + '" stroke="' + strokeCol + '" stroke-width="1.4" stroke-linejoin="round"/>' +
        // Suhkrukristallide sädelus ja tekstuur
        '<circle cx="27" cy="29" r="1.4" fill="#94a3b8" opacity="0.55"/>' +
        '<circle cx="38" cy="28" r="1.2" fill="#94a3b8" opacity="0.5"/>' +
        '<circle cx="33" cy="34" r="1.5" fill="#94a3b8" opacity="0.45"/>' +
        '<circle cx="22" cy="44" r="1.4" fill="#ffffff" opacity="0.8"/>' +
        '<circle cx="28" cy="52" r="1.2" fill="#64748b" opacity="0.4"/>' +
        '<circle cx="44" cy="45" r="1.4" fill="#ffffff" opacity="0.65"/>' +
        '<circle cx="48" cy="51" r="1.2" fill="#475569" opacity="0.4"/>' +
        '<path d="M16 32.5L34 41.5L52 32.5" stroke="#ffffff" stroke-width="1.4" opacity="0.8"/>' +
        (isKing ? buildCrown3dSvg(p, 4) : '') +
      '</svg>'
    );
  }

  function createInitialBoard(size) {
    const board = [];
    const pieces = [];
    let nextId = 1;
    const rowsPerSide = getPieceRowsForSize(size);

    for (let r = 0; r < size; r += 1) {
      const row = new Array(size).fill(null);
      board.push(row);
    }

    for (let r = 0; r < rowsPerSide; r += 1) {
      for (let c = 0; c < size; c += 1) {
        if ((r + c) % 2 === 1) {
          const p = { id: nextId++, side: 'candy', king: false, r: r, c: c };
          board[r][c] = p;
          pieces.push(p);
        }
      }
    }

    for (let r = size - rowsPerSide; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        if ((r + c) % 2 === 1) {
          const p = { id: nextId++, side: 'coffee', king: false, r: r, c: c };
          board[r][c] = p;
          pieces.push(p);
        }
      }
    }

    return { board: board, pieces: pieces };
  }

  const ALL_DIAG_DIRS = Object.freeze([[-1, -1], [-1, 1], [1, -1], [1, 1]]);

  function getForwardDirs(side) {
    return side === 'coffee' ? [[-1, -1], [-1, 1]] : [[1, -1], [1, 1]];
  }

  function getPieceCaptures(board, size, piece, skipChainFilter, blocked) {
    const moves = [];

    if (!piece.king) {
      // Eesti kabe: lihtnupp võtab kõigis 4 diagonaalsuunas (sh tahapoole)
      for (let i = 0; i < ALL_DIAG_DIRS.length; i += 1) {
        const dr = ALL_DIAG_DIRS[i][0];
        const dc = ALL_DIAG_DIRS[i][1];
        const mr = piece.r + dr;
        const mc = piece.c + dc;
        const lr = piece.r + dr * 2;
        const lc = piece.c + dc * 2;
        if (lr < 0 || lr >= size || lc < 0 || lc >= size) continue;
        if (blocked && (blocked[mr + ':' + mc] || blocked[lr + ':' + lc])) continue;
        const mid = board[mr][mc];
        if (mid && mid.side !== piece.side && !board[lr][lc]) {
          moves.push({
            pieceId: piece.id,
            fromR: piece.r,
            fromC: piece.c,
            toR: lr,
            toC: lc,
            captureId: mid.id,
            captureR: mr,
            captureC: mc
          });
        }
      }
      return moves;
    }

    // Eesti kabe: lendav tamm võtab üle tühjade ruutude kõigis 4 diagonaalsuunas
    // ja võib maanduda mistahes vabale ruudule võetud nupu taga samal diagonaalil
    for (let i = 0; i < ALL_DIAG_DIRS.length; i += 1) {
      const dr = ALL_DIAG_DIRS[i][0];
      const dc = ALL_DIAG_DIRS[i][1];
      let sr = piece.r + dr;
      let sc = piece.c + dc;
      let enemy = null;

      while (sr >= 0 && sr < size && sc >= 0 && sc < size) {
        if (blocked && blocked[sr + ':' + sc]) break;
        const occ = board[sr][sc];
        if (occ) {
          if (occ.side !== piece.side) enemy = occ;
          break;
        }
        sr += dr;
        sc += dc;
      }

      if (!enemy) continue;

      const rayLandings = [];
      let lr = enemy.r + dr;
      let lc = enemy.c + dc;
      while (lr >= 0 && lr < size && lc >= 0 && lc < size && !board[lr][lc]) {
        if (blocked && blocked[lr + ':' + lc]) break;
        rayLandings.push({
          pieceId: piece.id,
          fromR: piece.r,
          fromC: piece.c,
          toR: lr,
          toC: lc,
          captureId: enemy.id,
          captureR: enemy.r,
          captureC: enemy.c
        });
        lr += dr;
        lc += dc;
      }

      if (!rayLandings.length) continue;

      // Kui mõnelt maandumisruudult saab tamm ahelvõttu jätkata, on lubatud ainult jätkuvõtuga ruudud
      if (!skipChainFilter && rayLandings.length > 1) {
        const continuing = [];
        const origR = piece.r;
        const origC = piece.c;
        const nextBlocked = {};
        if (blocked) {
          const keys = Object.keys(blocked);
          for (let b = 0; b < keys.length; b += 1) nextBlocked[keys[b]] = true;
        }
        nextBlocked[enemy.r + ':' + enemy.c] = true;

        board[origR][origC] = null;
        board[enemy.r][enemy.c] = null;

        for (let j = 0; j < rayLandings.length; j += 1) {
          const cand = rayLandings[j];
          piece.r = cand.toR;
          piece.c = cand.toC;
          board[cand.toR][cand.toC] = piece;
          if (getPieceCaptures(board, size, piece, true, nextBlocked).length > 0) {
            continuing.push(cand);
          }
          board[cand.toR][cand.toC] = null;
        }

        piece.r = origR;
        piece.c = origC;
        board[origR][origC] = piece;
        board[enemy.r][enemy.c] = enemy;

        const chosen = continuing.length ? continuing : rayLandings;
        for (let k = 0; k < chosen.length; k += 1) moves.push(chosen[k]);
      } else {
        for (let k = 0; k < rayLandings.length; k += 1) moves.push(rayLandings[k]);
      }
    }

    return moves;
  }

  function getPieceQuietMoves(board, size, piece) {
    const moves = [];
    if (!piece.king) {
      // Eesti kabe: lihtnupp liigub 1 ruut diagonaalselt edasi
      const dirs = getForwardDirs(piece.side);
      for (let i = 0; i < dirs.length; i += 1) {
        const nr = piece.r + dirs[i][0];
        const nc = piece.c + dirs[i][1];
        if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
        if (!board[nr][nc]) {
          moves.push({
            pieceId: piece.id,
            fromR: piece.r,
            fromC: piece.c,
            toR: nr,
            toC: nc,
            captureId: null
          });
        }
      }
      return moves;
    }

    // Eesti kabe: lendav tamm liigub vabalt mitu ruutu kõigis 4 diagonaalsuunas
    for (let i = 0; i < ALL_DIAG_DIRS.length; i += 1) {
      const dr = ALL_DIAG_DIRS[i][0];
      const dc = ALL_DIAG_DIRS[i][1];
      let nr = piece.r + dr;
      let nc = piece.c + dc;
      while (nr >= 0 && nr < size && nc >= 0 && nc < size && !board[nr][nc]) {
        moves.push({
          pieceId: piece.id,
          fromR: piece.r,
          fromC: piece.c,
          toR: nr,
          toC: nc,
          captureId: null
        });
        nr += dr;
        nc += dc;
      }
    }
    return moves;
  }

  function getLegalMovesForSide(board, pieces, size, side, chainedPieceId, blocked) {
    if (chainedPieceId) {
      const p = pieces.find(function (x) { return x.id === chainedPieceId; });
      return p ? getPieceCaptures(board, size, p, false, blocked) : [];
    }
    const allMoves = [];
    for (let i = 0; i < pieces.length; i += 1) {
      const p = pieces[i];
      if (p.side !== side) continue;
      const caps = getPieceCaptures(board, size, p, false, null);
      for (let j = 0; j < caps.length; j += 1) allMoves.push(caps[j]);
      const q = getPieceQuietMoves(board, size, p);
      for (let k = 0; k < q.length; k += 1) allMoves.push(q[k]);
    }
    return allMoves;
  }

  function isSquareThreatened(board, size, r, c, defenderSide) {
    const attacker = defenderSide === 'coffee' ? 'candy' : 'coffee';
    for (let i = 0; i < ALL_DIAG_DIRS.length; i += 1) {
      const dr = ALL_DIAG_DIRS[i][0];
      const dc = ALL_DIAG_DIRS[i][1];
      const lr = r - dr;
      const lc = c - dc;
      if (lr < 0 || lr >= size || lc < 0 || lc >= size) continue;
      if (board[lr][lc]) continue;

      let step = 1;
      while (true) {
        const ar = r + dr * step;
        const ac = c + dc * step;
        if (ar < 0 || ar >= size || ac < 0 || ac >= size) break;
        const occ = board[ar][ac];
        if (!occ) {
          step += 1;
          continue;
        }
        if (occ.side === attacker && (step === 1 || occ.king)) {
          return true;
        }
        break;
      }
    }
    return false;
  }

  function pickAiMove(board, pieces, size, chainedPieceId, blocked) {
    const legal = getLegalMovesForSide(board, pieces, size, 'candy', chainedPieceId, blocked);
    if (!legal.length) return null;

    let bestMove = legal[0];
    let bestScore = -Infinity;
    const center = (size - 1) / 2;

    for (let i = 0; i < legal.length; i += 1) {
      const m = legal[i];
      const p = board[m.fromR][m.fromC];
      let val = (Math.random() - 0.5) * 6;

      if (m.captureId) val += 140;
      if (!p.king && m.toR === size - 1) val += 105;
      val += (size - Math.abs(m.toC - center)) * 4;
      if (!p.king) val += m.toR * 5;
      else val += (size - Math.abs(m.toR - center)) * 3;

      // Simulatsioon ohutuse ja jätkuvõtu kontrolliks (sh kroonimine ahelvõtu käigus)
      board[m.fromR][m.fromC] = null;
      const savedCap = m.captureId ? board[m.captureR][m.captureC] : null;
      if (savedCap) board[m.captureR][m.captureC] = null;
      const prevR = p.r;
      const prevC = p.c;
      const prevKing = p.king;
      p.r = m.toR;
      p.c = m.toC;
      if (!p.king && m.toR === size - 1) p.king = true;
      board[m.toR][m.toC] = p;

      if (m.captureId) {
        const simBlocked = {};
        if (blocked) {
          const bk = Object.keys(blocked);
          for (let b = 0; b < bk.length; b += 1) simBlocked[bk[b]] = true;
        }
        simBlocked[m.captureR + ':' + m.captureC] = true;
        const followUps = getPieceCaptures(board, size, p, true, simBlocked);
        val += followUps.length * 70;
      }
      if (isSquareThreatened(board, size, m.toR, m.toC, 'candy')) {
        val -= p.king ? 65 : 48;
      }

      // Taasta seis
      board[m.toR][m.toC] = null;
      p.r = prevR;
      p.c = prevC;
      p.king = prevKing;
      board[m.fromR][m.fromC] = p;
      if (savedCap) board[m.captureR][m.captureC] = savedCap;

      if (val > bestScore) {
        bestScore = val;
        bestMove = m;
      }
    }
    return bestMove;
  }

  function mount(target, options) {
    const container = Core.resolveContainer(target);
    if (!container) return null;

    const opts = options || {};
    const defPrefix = 'adchk' + (++instanceSeq) + '_';
    let boardSize = normalizeBoardSize(opts.boardSize);
    let opponent = opts.opponent === '2p' ? '2p' : 'ai';

    const rootEl = document.createElement('div');
    let use2dFallback = !supports3dBoard();
    rootEl.className = 'ad-chk-root' + (use2dFallback ? ' is-2d-fallback' : '');

    function activate2dFallback() {
      if (use2dFallback) return;
      use2dFallback = true;
      rootEl.classList.add('is-2d-fallback');
    }

    function safePieceSvg(side, isKing) {
      if (use2dFallback) return buildFallbackPieceSvg(side, isKing);
      try {
        return side === 'coffee'
          ? buildCoffeePieceSvg(isKing, defPrefix)
          : buildCandyPieceSvg(isKing, defPrefix);
      } catch (_) {
        activate2dFallback();
        return buildFallbackPieceSvg(side, isKing);
      }
    }

    let board = [];
    let pieces = [];
    let turn = 'coffee';          // 'coffee' | 'candy'
    let selectedId = null;
    let chainedPieceId = null;
    let chainBlocked = null;
    let movingPieceId = null;
    let movingIsCapture = false;
    let movingTiltDir = 0;
    let crownedPieceId = null;
    let lastMoveFrom = null;
    let lastMoveTo = null;
    let lastCapturedPiece = null;
    let fallenPiece = null;       // kaotuse korral viimane võetud nupp, mis kukub külili
    let fallenPieceId = null;     // ummikseisu kaotuse korral laual olev viimane nupp
    let winner = null;            // null | 'coffee' | 'candy' | 'draw'
    let endReason = '';           // '' | 'capture-all' | 'stalemate' | 'draw-30'
    let score = 0;
    let coffeeCaptures = 0;
    let candyCaptures = 0;
    let coffeeKings = 0;
    let moveCount = 0;
    let quietMoveStreak = 0;
    let isAnimatingMove = false;
    let sessionSeq = 0;
    let statusText = 'Sinu käik — vali või lohista jogurtitopsi';
    let aiTimer = null;
    let animTimer = null;
    let introTimer = null;
    let isIntroPending = false;
    let confettiRafId = null;
    let clockId = null;
    let roundStartTs = 0;
    let elapsedSec = 0;
    let draggingId = null;
    let cleanupDragFn = null;
    let destroyed = false;

    function formatClock(sec) {
      const s = Math.max(0, Math.floor(sec || 0));
      const m = Math.floor(s / 60);
      const r = s % 60;
      return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
    }

    function stopClock() {
      if (clockId) {
        clearInterval(clockId);
        clockId = null;
      }
    }

    function paintClock() {
      const el = rootEl.querySelector('[data-chk-time]');
      if (el) el.textContent = formatClock(elapsedSec);
    }

    function startClockIfNeeded() {
      if (destroyed || winner || roundStartTs > 0) return;
      roundStartTs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      const sid = sessionSeq;
      stopClock();
      clockId = setInterval(function () {
        if (destroyed || sid !== sessionSeq || winner) {
          stopClock();
          return;
        }
        const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        const nextSec = Math.floor((now - roundStartTs) / 1000);
        if (nextSec !== elapsedSec) {
          elapsedSec = nextSec;
          paintClock();
        }
      }, 250);
    }

    function clearIntroClasses() {
      if (introTimer) {
        clearTimeout(introTimer);
        introTimer = null;
      }
      isIntroPending = false;
      const layer = rootEl.querySelector('[data-chk-pieces]');
      if (layer) {
        layer.querySelectorAll('.is-entering').forEach(function (node) {
          node.classList.remove('is-entering');
          if (node.style && node.style.removeProperty) {
            node.style.removeProperty('--chk-enter-delay');
          }
        });
      }
    }

    function clearConfetti() {
      if (confettiRafId && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(confettiRafId);
      }
      confettiRafId = null;
      const host = rootEl.querySelector('[data-chk-confetti]');
      if (host) host.innerHTML = '';
    }

    function launchWinConfetti(expectedSession) {
      clearConfetti();
      if (destroyed || Core.prefersReducedMotion()) return;
      if (typeof window.requestAnimationFrame !== 'function') return;
      const host = rootEl.querySelector('[data-chk-confetti]');
      if (!host) return;

      const sid = typeof expectedSession === 'number' ? expectedSession : sessionSeq;
      const rect = host.getBoundingClientRect ? host.getBoundingClientRect() : null;
      const width = (rect && rect.width > 40) ? rect.width : 280;
      const height = (rect && rect.height > 40) ? rect.height : 280;
      const colors = ['#facc15', '#38bdf8', '#4ade80', '#fb7185', '#fde047', '#f97316', '#e2e8f0'];
      const count = 30;
      const particles = [];
      const frag = document.createDocumentFragment ? document.createDocumentFragment() : null;

      for (let i = 0; i < count; i += 1) {
        const el = document.createElement('span');
        el.className = 'ad-chk__confetti-piece';
        const w = 5 + (i % 3) * 2;
        const h = 8 + (i % 4) * 2;
        el.style.width = w + 'px';
        el.style.height = h + 'px';
        el.style.background = colors[i % colors.length];

        const angle = (-Math.PI / 2) + (Math.random() - 0.5) * 1.45;
        const speed = 150 + Math.random() * 190;
        const p = {
          el: el,
          x: width * (0.28 + Math.random() * 0.44),
          y: height * (0.36 + Math.random() * 0.14),
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 40,
          rot: Math.random() * 360,
          vrot: (Math.random() - 0.5) * 520,
          wobblePhase: Math.random() * Math.PI * 2,
          wobbleSpeed: 4 + Math.random() * 4,
          life: 0,
          maxLife: 1.55 + Math.random() * 0.65
        };
        el.style.transform = 'translate3d(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px,0) rotate(' + p.rot.toFixed(0) + 'deg)';
        el.style.opacity = '1';
        particles.push(p);
        if (frag) frag.appendChild(el);
        else host.appendChild(el);
      }
      if (frag) host.appendChild(frag);

      let lastTs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();

      function tick(now) {
        if (destroyed || sid !== sessionSeq) {
          clearConfetti();
          return;
        }
        const dt = Math.min(0.05, Math.max(0.004, (now - lastTs) / 1000));
        lastTs = now;
        let alive = 0;

        for (let i = 0; i < particles.length; i += 1) {
          const p = particles[i];
          p.life += dt;
          p.vy += 420 * dt;
          p.vx *= (1 - 0.65 * dt);
          p.x += (p.vx + Math.sin(p.wobblePhase + p.life * p.wobbleSpeed) * 28) * dt;
          p.y += p.vy * dt;
          p.rot += p.vrot * dt;

          if (p.y <= height + 40 && p.life < 6) {
            alive += 1;
          }
          p.el.style.transform = 'translate3d(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px,0) rotate(' + p.rot.toFixed(0) + 'deg)';
          p.el.style.opacity = '1';
        }

        if (alive > 0) {
          confettiRafId = window.requestAnimationFrame(tick);
        } else {
          clearConfetti();
        }
      }

      confettiRafId = window.requestAnimationFrame(tick);
    }

    function clearTimers() {
      stopClock();
      if (typeof cleanupDragFn === 'function') {
        cleanupDragFn();
        cleanupDragFn = null;
      }
      draggingId = null;
      if (aiTimer) {
        clearTimeout(aiTimer);
        aiTimer = null;
      }
      if (animTimer) {
        clearTimeout(animTimer);
        animTimer = null;
      }
      clearConfetti();
      clearIntroClasses();
      const layer = rootEl.querySelector('[data-chk-pieces]');
      if (layer) {
        layer.querySelectorAll('[data-chk-ghost]').forEach(function (g) { g.remove(); });
      }
      movingPieceId = null;
      movingIsCapture = false;
      movingTiltDir = 0;
      crownedPieceId = null;
      isAnimatingMove = false;
    }

    function spawnCapturedGhost(capObj) {
      if (!capObj || destroyed || Core.prefersReducedMotion()) return;
      const layer = rootEl.querySelector('[data-chk-pieces]');
      if (!layer) return;
      const ghost = document.createElement('div');
      ghost.className = 'ad-chk__piece ad-chk__piece--' + capObj.side + (capObj.king ? ' is-king' : '') + ' is-captured-ghost';
      ghost.setAttribute('data-chk-ghost', '1');
      ghost.setAttribute('aria-hidden', 'true');
      ghost.style.width = (100 / boardSize) + '%';
      ghost.style.height = (100 / boardSize) + '%';
      ghost.style.transform = 'translate3d(' + (capObj.c * 100) + '%,' + (capObj.r * 100) + '%,0)';
      const svg = capObj.side === 'coffee'
        ? buildCoffeePieceSvg(capObj.king, defPrefix)
        : buildCandyPieceSvg(capObj.king, defPrefix);
      ghost.innerHTML =
        '<span class="ad-chk__piece-shadow" aria-hidden="true"></span>' +
        '<span class="ad-chk__piece-visual">' + svg + '</span>';
      layer.appendChild(ghost);
      const vis = ghost.querySelector('.ad-chk__piece-visual');
      if (vis && typeof vis.addEventListener === 'function') {
        vis.addEventListener('animationend', function () {
          if (ghost.parentNode) ghost.parentNode.removeChild(ghost);
        }, { once: true });
      }
      setTimeout(function () {
        if (ghost.parentNode) ghost.parentNode.removeChild(ghost);
      }, 520);
    }

    function countSide(side) {
      let n = 0;
      for (let i = 0; i < pieces.length; i += 1) {
        if (pieces[i].side === side) n += 1;
      }
      return n;
    }

    function buildResult() {
      const coffeeLeft = countSide('coffee');
      const candyLeft = countSide('candy');
      return {
        module: 'checkers-game',
        side: 'coffee',
        winner: winner,
        endReason: endReason,
        score: score,
        boardSize: boardSize,
        opponent: opponent,
        captures: coffeeCaptures,
        opponentCaptures: candyCaptures,
        kings: coffeeKings,
        moves: moveCount,
        coffeeLeft: coffeeLeft,
        candyLeft: candyLeft,
        rewardCode: winner === 'coffee' ? 'KABE25' : (winner === 'draw' ? 'KABE15' : 'KABE10')
      };
    }

    function emitState() {
      Core.emit(container, 'statechange', {
        module: 'checkers-game',
        boardSize: boardSize,
        opponent: opponent,
        turn: turn,
        winner: winner,
        endReason: endReason,
        score: score,
        coffeeLeft: countSide('coffee'),
        candyLeft: countSide('candy')
      }, opts.onStateChange);
    }

    function initGameState() {
      sessionSeq += 1;
      clearTimers();
      const fresh = createInitialBoard(boardSize);
      board = fresh.board;
      pieces = fresh.pieces;
      turn = 'coffee';
      selectedId = null;
      chainedPieceId = null;
      chainBlocked = null;
      movingPieceId = null;
      crownedPieceId = null;
      lastMoveFrom = null;
      lastMoveTo = null;
      lastCapturedPiece = null;
      fallenPiece = null;
      fallenPieceId = null;
      winner = null;
      endReason = '';
      score = 0;
      coffeeCaptures = 0;
      candyCaptures = 0;
      coffeeKings = 0;
      moveCount = 0;
      quietMoveStreak = 0;
      roundStartTs = 0;
      elapsedSec = 0;
      isIntroPending = !Core.prefersReducedMotion();
      statusText = 'Sinu käik — vali või lohista jogurtitopsi';
    }

    function checkGameEnd() {
      const coffeeCount = countSide('coffee');
      const candyCount = countSide('candy');
      if (candyCount === 0) {
        winner = 'coffee';
        endReason = 'capture-all';
      } else if (coffeeCount === 0) {
        winner = 'candy';
        endReason = 'capture-all';
      } else if (quietMoveStreak >= 30) {
        winner = 'draw';
        endReason = 'draw-30';
      } else {
        const nextLegal = getLegalMovesForSide(board, pieces, boardSize, turn, null);
        if (!nextLegal.length) {
          winner = turn === 'coffee' ? 'candy' : 'coffee';
          endReason = 'stalemate';
        }
      }

      if (winner) {
        stopClock();
        if (winner === 'coffee') {
          const winBonus = 500 + countSide('coffee') * 40;
          score += winBonus;
          statusText = endReason === 'stalemate'
            ? ('🏆 Ummikseis — vastasel pole käike! Võitsid (+' + winBonus + ' pt)')
            : ('🏆 Suhkruvabad jogurtitopsid võitsid! (+' + winBonus + ' pt)');
          launchWinConfetti(sessionSeq);
        } else if (winner === 'draw') {
          score += 200;
          statusText = '🤝 Viik — 30 käiku ilma võtmiseta (+200 pt)';
        } else {
          score = Math.max(score, 120);
          statusText = endReason === 'stalemate'
            ? 'Ummikseis — lubatud käigud lõppesid!'
            : (opponent === 'ai' ? 'Suhkrutükid võitsid selle partii!' : '🏆 Suhkrutükid võitsid!');
          if (opponent === '2p') {
            launchWinConfetti(sessionSeq);
          }
          // Kaotuse lõpustseen: viimane kaotanud poole nupp kukub külili
          if (endReason === 'capture-all' && lastCapturedPiece && lastCapturedPiece.side === 'coffee') {
            fallenPiece = {
              id: 'fallen-' + lastCapturedPiece.id,
              side: lastCapturedPiece.side,
              king: lastCapturedPiece.king,
              r: lastCapturedPiece.r,
              c: lastCapturedPiece.c
            };
          } else {
            const lastLoser = pieces.find(function (x) { return x.side === 'coffee'; });
            if (lastLoser) fallenPieceId = lastLoser.id;
          }
        }
        Core.emit(container, 'scorechange', {
          module: 'checkers-game',
          score: score,
          winner: winner
        }, opts.onScoreChange);
        const res = buildResult();
        Core.emit(container, 'complete', res, opts.onComplete);
        return true;
      }
      return false;
    }

    function executeMove(move) {
      if (destroyed || winner || !move) return;
      if (move.fromR < 0 || move.fromR >= boardSize || move.fromC < 0 || move.fromC >= boardSize) return;
      if (move.toR < 0 || move.toR >= boardSize || move.toC < 0 || move.toC >= boardSize) return;
      const piece = board[move.fromR][move.fromC];
      if (!piece || piece.side !== turn) return;
      if (board[move.toR][move.toC]) return;

      const sid = sessionSeq;
      const moverSide = piece.side;
      board[move.fromR][move.fromC] = null;
      piece.r = move.toR;
      piece.c = move.toC;
      board[move.toR][move.toC] = piece;
      moveCount += 1;
      movingPieceId = piece.id;
      movingIsCapture = Boolean(move.captureId);
      movingTiltDir = move.toC < move.fromC ? -1 : 1;
      crownedPieceId = null;
      lastMoveFrom = move.fromR + ':' + move.fromC;
      lastMoveTo = move.toR + ':' + move.toC;
      isAnimatingMove = true;

      let deltaPts = 0;
      if (move.captureId) {
        const capObj = board[move.captureR][move.captureC];
        if (capObj) {
          lastCapturedPiece = {
            id: capObj.id,
            side: capObj.side,
            king: capObj.king,
            r: move.captureR,
            c: move.captureC
          };
          spawnCapturedGhost(lastCapturedPiece);
        }
        board[move.captureR][move.captureC] = null;
        pieces = pieces.filter(function (x) { return x.id !== move.captureId; });
        if (!chainBlocked) chainBlocked = {};
        chainBlocked[move.captureR + ':' + move.captureC] = true;
        quietMoveStreak = 0;
        if (moverSide === 'coffee') {
          coffeeCaptures += 1;
          deltaPts += 140;
        } else {
          candyCaptures += 1;
        }
      } else {
        chainBlocked = null;
        quietMoveStreak += 1;
        if (moverSide === 'coffee') {
          deltaPts += 15;
        }
      }

      let justCrowned = false;
      if (!piece.king && ((moverSide === 'coffee' && piece.r === 0) || (moverSide === 'candy' && piece.r === boardSize - 1))) {
        piece.king = true;
        justCrowned = true;
        crownedPieceId = piece.id;
        quietMoveStreak = 0;
        if (moverSide === 'coffee') {
          coffeeKings += 1;
          deltaPts += 180;
        }
      }

      if (deltaPts > 0) {
        score += deltaPts;
        Core.emit(container, 'scorechange', {
          module: 'checkers-game',
          score: score,
          delta: deltaPts,
          captures: coffeeCaptures,
          kings: coffeeKings
        }, opts.onScoreChange);
      }

      // Eesti kabe ahelvõtt: kui nupp saab võtmise järel edasi võtta (sh äsja tammeks saades), jätkab sama nupp
      const chainCaps = move.captureId
        ? getPieceCaptures(board, boardSize, piece, false, chainBlocked)
        : [];

      if (chainCaps.length > 0) {
        chainedPieceId = piece.id;
        selectedId = piece.id;
        if (moverSide === 'coffee') {
          statusText = justCrowned
            ? '👑 Tamm! Jätka ahelvõttu või vali teine tops'
            : '⚡ Ahelvõtt! Jätka hüpet või vali teine tops';
        } else {
          statusText = opponent === 'ai'
            ? (justCrowned ? 'Suhkrutükk sai tammeks ja jätkab võtmist…' : 'Suhkrutükid teevad jätkuhüppe…')
            : (justCrowned ? '👑 Tamm! Jätka ahelvõttu tammena' : '⚡ Ahelvõtt! Jätka sama suhkrutükiga');
        }
      } else {
        chainedPieceId = null;
        chainBlocked = null;
        selectedId = null;
        turn = moverSide === 'coffee' ? 'candy' : 'coffee';
        if (!checkGameEnd()) {
          if (turn === 'coffee') {
            statusText = justCrowned ? '👑 Tamm! Sinu käik' : 'Sinu käik — vali või lohista jogurtitopsi';
          } else {
            statusText = opponent === 'ai'
              ? 'Suhkrutükid (AI) mõtlevad…'
              : (justCrowned ? '👑 Tamm! 2. mängija käik' : '2. mängija käik — suhkrutükid');
          }
        }
      }

      renderBoardState();
      emitState();

      const moveAnimMs = Core.prefersReducedMotion() ? 60 : (move.captureId ? 680 : 580);
      if (animTimer) clearTimeout(animTimer);
      animTimer = setTimeout(function () {
        if (destroyed || sid !== sessionSeq) return;
        animTimer = null;
        movingPieceId = null;
        movingIsCapture = false;
        movingTiltDir = 0;
        crownedPieceId = null;
        isAnimatingMove = false;
        syncPiecesTransform();
      }, moveAnimMs);

      if (!winner && turn === 'candy' && opponent === 'ai') {
        const aiThinkMs = Core.prefersReducedMotion() ? 120 : (chainedPieceId ? 480 : 420);
        scheduleAiTurn(sid, moveAnimMs + aiThinkMs);
      }
    }

    function scheduleAiTurn(expectedSession, delayMs) {
      const sid = typeof expectedSession === 'number' ? expectedSession : sessionSeq;
      const wait = typeof delayMs === 'number' ? delayMs : 300;
      if (aiTimer) clearTimeout(aiTimer);
      aiTimer = setTimeout(function () {
        aiTimer = null;
        if (destroyed || sid !== sessionSeq || winner || turn !== 'candy' || opponent !== 'ai') return;
        const aiMove = pickAiMove(board, pieces, boardSize, chainedPieceId, chainBlocked);
        if (aiMove) {
          executeMove(aiMove);
        } else {
          checkGameEnd();
          renderBoardState();
          emitState();
        }
      }, wait);
    }

    function syncPiecesTransform() {
      try {
        const layer = rootEl.querySelector('[data-chk-pieces]');
        if (!layer) return;
        const legal = winner ? [] : getLegalMovesForSide(board, pieces, boardSize, turn, chainedPieceId, chainBlocked);
        const movableIds = {};
        const victimIds = {};
        for (let i = 0; i < legal.length; i += 1) {
          movableIds[legal[i].pieceId] = true;
          if (selectedId && legal[i].pieceId === selectedId && legal[i].captureId) {
            victimIds[legal[i].captureId] = true;
          }
        }

        layer.querySelectorAll('[data-chk-piece]').forEach(function (el) {
          const id = Number(el.getAttribute('data-chk-piece'));
          const p = pieces.find(function (x) { return x.id === id; });
          if (!p) return;
          const isSel = selectedId === p.id;
          const isMov = movingPieceId === p.id;
          const isDrag = draggingId === p.id;
          const isCapMov = Boolean(isMov && movingIsCapture);
          const isOwnTurn = !winner && p.side === turn && !(turn === 'candy' && opponent === 'ai');
          const canSelect = isOwnTurn && Boolean(movableIds[p.id]);
          if (!isDrag) {
            el.style.transform = use2dFallback
              ? ('translate(' + (p.c * 100) + '%,' + (p.r * 100) + '%)')
              : ('translate3d(' + (p.c * 100) + '%,' + (p.r * 100) + '%,0)');
          }
          if (el.style.setProperty) {
            if (!use2dFallback && isMov && movingTiltDir) el.style.setProperty('--chk-tilt-dir', String(movingTiltDir));
            else el.style.removeProperty('--chk-tilt-dir');
          }
          el.classList.toggle('is-selected', isSel);
          el.classList.toggle('is-dragging', isDrag);
          el.classList.toggle('is-moving', isMov);
          el.classList.toggle('is-capturing', isCapMov);
          el.classList.toggle('is-own-turn', isOwnTurn);
          el.classList.toggle('is-selectable', Boolean(canSelect));
          el.classList.toggle('is-capture-victim', Boolean(victimIds[p.id]));
          el.classList.toggle('is-king', p.king);
          el.classList.toggle('is-just-crowned', crownedPieceId === p.id);
          el.classList.toggle('is-fallen', fallenPieceId === p.id);
        });
      } catch (_) {
        activate2dFallback();
      }
    }

    function renderBoardState() {
      if (destroyed) return;
      try {
        const legal = winner ? [] : getLegalMovesForSide(board, pieces, boardSize, turn, chainedPieceId, chainBlocked);
      const selectedMoves = selectedId
        ? legal.filter(function (m) { return m.pieceId === selectedId; })
        : [];
      const targetMap = {};
      for (let i = 0; i < selectedMoves.length; i += 1) {
        const m = selectedMoves[i];
        targetMap[m.toR + ':' + m.toC] = m;
      }
      const selPiece = selectedId ? pieces.find(function (x) { return x.id === selectedId; }) : null;
      const originKey = selPiece ? (selPiece.r + ':' + selPiece.c) : null;

      const coffeeLeft = countSide('coffee');
      const candyLeft = countSide('candy');

      // Uuenda HUD
      const scoreEl = rootEl.querySelector('[data-chk-score]');
      const countsEl = rootEl.querySelector('[data-chk-counts]');
      const statusEl = rootEl.querySelector('[data-chk-status]');
      if (scoreEl) {
        if (typeof Core.setRollText === 'function') Core.setRollText(scoreEl, score + ' pt', { fast: true });
        else scoreEl.textContent = score + ' pt';
      }
      if (countsEl) {
        countsEl.textContent = '🥛 ' + coffeeLeft + '  vs  🧊 ' + candyLeft;
      }
      if (statusEl) {
        statusEl.textContent = statusText;
        statusEl.className = 'ad-chk__status' +
          (winner === 'coffee' ? ' is-win' : (winner === 'candy' ? ' is-loss' : (winner === 'draw' ? ' is-draw' : '')));
      }

      // Laiendatud käimisala ja sihtruutude märgistus (tavaline käik vs võtmiskäik + lähteruut)
      rootEl.querySelectorAll('[data-chk-cell]').forEach(function (cell) {
        const key = cell.getAttribute('data-chk-cell');
        const move = targetMap[key];
        cell.classList.toggle('is-origin', key === originKey);
        cell.classList.toggle('is-last-from', key === lastMoveFrom && !move && key !== originKey);
        cell.classList.toggle('is-last-to', key === lastMoveTo && !move && key !== originKey);
        cell.classList.toggle('is-target', Boolean(move));
        cell.classList.toggle('is-capture-target', Boolean(move && move.captureId));
      });

      // Sünkroniseeri nuppude DOM sujuva 60 fps translate3d liikumise säilitamiseks
      const layer = rootEl.querySelector('[data-chk-pieces]');
      if (layer) {
        const aliveIds = {};
        for (let i = 0; i < pieces.length; i += 1) aliveIds[pieces[i].id] = true;
        layer.querySelectorAll('[data-chk-piece]').forEach(function (node) {
          const id = Number(node.getAttribute('data-chk-piece'));
          if (!aliveIds[id]) node.remove();
        });

        const runIntro = isIntroPending;
        const stepMs = boardSize >= 8 ? 24 : 32;
        for (let i = 0; i < pieces.length; i += 1) {
          const p = pieces[i];
          let node = layer.querySelector('[data-chk-piece="' + p.id + '"]');
          const visualSvg = safePieceSvg(p.side, p.king);
          if (!node) {
            node = document.createElement('button');
            node.type = 'button';
            node.className = 'ad-chk__piece ad-chk__piece--' + p.side + (p.king ? ' is-king' : '') + (runIntro ? ' is-entering' : '');
            node.setAttribute('data-chk-piece', String(p.id));
            node.setAttribute('data-king-flag', p.king ? '1' : '0');
            node.setAttribute('aria-label', (p.side === 'coffee' ? 'Suhkruvaba jogurtitops' : 'Suhkrutükk') + (p.king ? ' (tamm)' : ''));
            node.style.width = (100 / boardSize) + '%';
            node.style.height = (100 / boardSize) + '%';
            if (runIntro && node.style.setProperty) {
              node.style.setProperty('--chk-enter-delay', (i * stepMs) + 'ms');
            }
            node.innerHTML =
              '<span class="ad-chk__piece-shadow" aria-hidden="true"></span>' +
              '<span class="ad-chk__piece-visual" data-chk-vis>' + visualSvg + '</span>';
            bindPiecePointer(node, p.id);
            layer.appendChild(node);
          } else if ((node.getAttribute('data-king-flag') === '1') !== p.king) {
            node.setAttribute('data-king-flag', p.king ? '1' : '0');
            node.setAttribute('aria-label', (p.side === 'coffee' ? 'Suhkruvaba jogurtitops' : 'Suhkrutükk') + (p.king ? ' (tamm)' : ''));
            const vis = node.querySelector('[data-chk-vis]');
            if (vis) vis.innerHTML = visualSvg;
          }
        }
        if (runIntro) {
          isIntroPending = false;
          const sid = sessionSeq;
          if (introTimer) clearTimeout(introTimer);
          introTimer = setTimeout(function () {
            if (destroyed || sid !== sessionSeq) return;
            clearIntroClasses();
          }, Math.max(1, pieces.length) * stepMs + 420);
        }
        syncPiecesTransform();

        // Kaotuse korral viimase võetud nupu külili kukkumine laual
        const existingFallen = layer.querySelector('[data-chk-fallen]');
        if (fallenPiece) {
          if (!existingFallen) {
            const fp = fallenPiece;
            const fallenNode = document.createElement('div');
            fallenNode.className = 'ad-chk__piece ad-chk__piece--' + fp.side + (fp.king ? ' is-king' : '') + ' is-fallen';
            fallenNode.setAttribute('data-chk-fallen', String(fp.id));
            fallenNode.setAttribute('aria-hidden', 'true');
            fallenNode.style.width = (100 / boardSize) + '%';
            fallenNode.style.height = (100 / boardSize) + '%';
            fallenNode.style.transform = 'translate3d(' + (fp.c * 100) + '%,' + (fp.r * 100) + '%,0)';
            const fSvg = safePieceSvg(fp.side, fp.king);
            fallenNode.innerHTML =
              '<span class="ad-chk__piece-shadow" aria-hidden="true"></span>' +
              '<span class="ad-chk__piece-visual">' + fSvg + '</span>';
            layer.appendChild(fallenNode);
          }
        } else if (existingFallen) {
          existingFallen.remove();
        }
      }

      // Lõpukaart (võit, kaotus või viik/ummikseis) + sujuv suunamine edetabeli ja andmekogumise nupule
      const endSlot = rootEl.querySelector('[data-chk-end]');
      const contBtn = rootEl.querySelector('[data-chk-continue]');
      if (contBtn) {
        contBtn.classList.toggle('is-ready', Boolean(winner));
      }
      if (endSlot) {
        if (winner) {
          const res = buildResult();
          const titlePrefix = winner === 'coffee'
            ? '🏆 Võit! '
            : (winner === 'draw' ? '🤝 Viik • ' : 'Partii lõppes • ');
          endSlot.innerHTML =
            '<div class="ad-chk__banner ' + (winner === 'coffee' ? 'is-win' : (winner === 'draw' ? 'is-draw' : 'is-loss')) + '">' +
              '<strong>' + titlePrefix + '<span data-roll-number>' + res.score + ' pt</span></strong>' +
              '<span>Võtmised: ' + res.captures + ' • Tammed: ' + res.kings + ' • Kood: ' + res.rewardCode + '</span>' +
            '</div>';
          if (typeof Core.animateNumbers === 'function') Core.animateNumbers(endSlot);
        } else {
          endSlot.innerHTML = '';
        }
      }
      } catch (_) {
        activate2dFallback();
      }
    }

    function bindPiecePointer(node, pieceId) {
      node.addEventListener('pointerdown', function (ev) {
        if (destroyed || winner || isAnimatingMove) return;
        if (ev.button !== undefined && ev.button !== 0) return;
        if (turn === 'candy' && opponent === 'ai') return;
        const p = pieces.find(function (x) { return x.id === pieceId; });
        if (!p || p.side !== turn) return;

        ev.preventDefault();
        if (introTimer) clearIntroClasses();
        startClockIfNeeded();

        // Kui mängija otsustab valida teise oma nupu, vabasta varasem ahel-lukk
        if (chainedPieceId && chainedPieceId !== pieceId) {
          chainedPieceId = null;
          chainBlocked = null;
        }

        const layer = rootEl.querySelector('[data-chk-pieces]');
        const startX = ev.clientX;
        const startY = ev.clientY;
        let isDragging = false;
        let dragRaf = 0;
        let pendingX = startX;
        let pendingY = startY;
        let hoveredCell = null;

        function clearHoverCell() {
          if (hoveredCell) {
            hoveredCell.classList.remove('is-drop-hover');
            hoveredCell = null;
          }
        }

        function findTargetCell(clientX, clientY) {
          const el = document.elementFromPoint(clientX, clientY);
          const cell = el && el.closest ? el.closest('[data-chk-cell]') : null;
          if (!cell || !rootEl.contains(cell)) return null;
          const parts = cell.getAttribute('data-chk-cell').split(':');
          return { el: cell, r: Number(parts[0]), c: Number(parts[1]) };
        }

        function paintDragFrame() {
          dragRaf = 0;
          if (!isDragging || destroyed || !layer) return;
          const rect = layer.getBoundingClientRect();
          const cellW = Math.max(1, rect.width / boardSize);
          const cellH = Math.max(1, rect.height / boardSize);
          const dxPct = ((pendingX - startX) / cellW) * 100;
          const dyPct = ((pendingY - startY) / cellH) * 100;
          node.style.transform = 'translate3d(' + (p.c * 100 + dxPct).toFixed(1) + '%,' + (p.r * 100 + dyPct).toFixed(1) + '%,0)';

          const hit = findTargetCell(pendingX, pendingY);
          const nextEl = hit && hit.el.classList.contains('is-target') ? hit.el : null;
          if (hoveredCell !== nextEl) {
            clearHoverCell();
            if (nextEl) {
              hoveredCell = nextEl;
              hoveredCell.classList.add('is-drop-hover');
            }
          }
        }

        function onMove(moveEv) {
          if (destroyed) return;
          pendingX = moveEv.clientX;
          pendingY = moveEv.clientY;
          const dx = pendingX - startX;
          const dy = pendingY - startY;
          if (!isDragging && (dx * dx + dy * dy) >= 36) {
            const legal = getLegalMovesForSide(board, pieces, boardSize, turn, chainedPieceId, chainBlocked);
            const hasMoves = legal.some(function (m) { return m.pieceId === pieceId; });
            if (!hasMoves) return;
            isDragging = true;
            draggingId = pieceId;
            selectedId = pieceId;
            statusText = 'Lohista rohelisele või oranžile sihtruudule';
            renderBoardState();
          }
          if (isDragging && !dragRaf && typeof window.requestAnimationFrame === 'function') {
            dragRaf = window.requestAnimationFrame(paintDragFrame);
          }
        }

        function cleanup() {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onCancel);
          if (dragRaf && typeof window.cancelAnimationFrame === 'function') {
            window.cancelAnimationFrame(dragRaf);
            dragRaf = 0;
          }
          clearHoverCell();
          draggingId = null;
          node.classList.remove('is-dragging');
          cleanupDragFn = null;
        }

        function onUp(upEv) {
          const wasDragging = isDragging;
          const hit = wasDragging ? findTargetCell(upEv.clientX, upEv.clientY) : null;
          cleanup();
          if (destroyed || winner) return;

          if (wasDragging) {
            if (hit) {
              const legal = getLegalMovesForSide(board, pieces, boardSize, turn, chainedPieceId, chainBlocked);
              const chosen = legal.find(function (m) {
                return m.pieceId === pieceId && m.toR === hit.r && m.toC === hit.c;
              });
              if (chosen) {
                executeMove(chosen);
                return;
              }
            }
            // Katkestatud või vale lohistamine -> tagasi ruudule ilma lukustumata
            selectedId = null;
            chainedPieceId = null;
            chainBlocked = null;
            statusText = turn === 'coffee' ? 'Sinu käik — vali või lohista jogurtitopsi' : '2. mängija käik — suhkrutükid';
            renderBoardState();
            return;
          }

          handlePieceTap(pieceId);
        }

        function onCancel() {
          cleanup();
          selectedId = null;
          chainedPieceId = null;
          chainBlocked = null;
          renderBoardState();
        }

        if (typeof cleanupDragFn === 'function') cleanupDragFn();
        cleanupDragFn = cleanup;
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onCancel);
      });
    }

    function handlePieceTap(pieceId) {
      if (destroyed || winner || isAnimatingMove) return;
      if (turn === 'candy' && opponent === 'ai') return;
      if (introTimer) clearIntroClasses();
      startClockIfNeeded();
      const p = pieces.find(function (x) { return x.id === pieceId; });
      if (!p || p.side !== turn) return;

      // Vabasta ahel-lukk, kui mängija valib teise oma nupu
      if (chainedPieceId && chainedPieceId !== pieceId) {
        chainedPieceId = null;
        chainBlocked = null;
      }

      const legal = getLegalMovesForSide(board, pieces, boardSize, turn, chainedPieceId, chainBlocked);
      const hasMoves = legal.some(function (m) { return m.pieceId === pieceId; });
      if (!hasMoves) {
        selectedId = null;
        statusText = 'Sellel nupul pole hetkel vaba käiku — vali teine nupp';
        renderBoardState();
        return;
      }

      selectedId = selectedId === pieceId ? null : pieceId;
      if (selectedId) {
        const selCaps = legal.some(function (m) { return m.pieceId === selectedId && m.captureId; });
        statusText = selCaps
          ? 'Puuduta oranži sihtruutu, et suhkrutükk võtta (või vali teine käik)'
          : 'Puuduta rohelist käiguruutu või lohista nupp sinna';
      } else {
        statusText = turn === 'coffee' ? 'Sinu käik — vali või lohista jogurtitopsi' : '2. mängija käik — suhkrutükid';
      }
      renderBoardState();
    }

    function handleCellTap(r, c) {
      if (destroyed || winner || isAnimatingMove) return;
      if (turn === 'candy' && opponent === 'ai') return;
      if (r < 0 || r >= boardSize || c < 0 || c >= boardSize) return;

      // 1. Kui valitud nupul on lubatud käik sellele ruudule -> soorita käik
      if (selectedId) {
        const legal = getLegalMovesForSide(board, pieces, boardSize, turn, chainedPieceId, chainBlocked);
        const chosen = legal.find(function (m) {
          return m.pieceId === selectedId && m.toR === r && m.toC === c;
        });
        if (chosen) {
          executeMove(chosen);
          return;
        }
      }

      // 2. Kui ruudul seisab oma nupp -> vali see (mugav 3D-kalde all puudutamiseks!)
      const occupant = board[r][c];
      if (occupant && occupant.side === turn) {
        handlePieceTap(occupant.id);
        return;
      }

      // 3. Tühi / vale ruut -> tühista valik ja ahel-lukk
      if (selectedId || chainedPieceId) {
        selectedId = null;
        chainedPieceId = null;
        chainBlocked = null;
        statusText = turn === 'coffee' ? 'Sinu käik — vali või lohista jogurtitopsi' : '2. mängija käik — suhkrutükid';
        renderBoardState();
      }
    }

    function renderShell() {
      if (destroyed) return;
      const sizeBtns = ALLOWED_SIZES.map(function (sz) {
        const active = sz === boardSize;
        return '<button type="button" class="ad-chk__pill-btn' + (active ? ' is-active' : '') + '" data-chk-size="' + sz + '">' + sz + '×' + sz + '</button>';
      }).join('');

      let cellsHtml = '';
      for (let r = 0; r < boardSize; r += 1) {
        for (let c = 0; c < boardSize; c += 1) {
          const isDark = (r + c) % 2 === 1;
          cellsHtml +=
            '<button type="button" class="ad-chk__cell ' + (isDark ? 'ad-chk__cell--dark' : 'ad-chk__cell--light') + '" ' +
              'data-chk-cell="' + r + ':' + c + '" ' +
              (isDark ? '' : 'tabindex="-1" ') +
              'aria-label="Ruut ' + (r + 1) + '-' + (c + 1) + '"></button>';
        }
      }

      let defsHtml = '';
      if (!use2dFallback) {
        try { defsHtml = build3dDefsSvg(defPrefix); } catch (_) { activate2dFallback(); }
      }

      rootEl.innerHTML =
        defsHtml +
        '<div class="ad-chk__top">' +
          '<div class="ad-chk__controls">' +
            '<div class="ad-chk__group" aria-label="Laua suurus">' + sizeBtns + '</div>' +
            '<div class="ad-chk__group" aria-label="Vastane">' +
              '<button type="button" class="ad-chk__pill-btn' + (opponent === 'ai' ? ' is-active' : '') + '" data-chk-opp="ai">vs AI</button>' +
              '<button type="button" class="ad-chk__pill-btn' + (opponent === '2p' ? ' is-active' : '') + '" data-chk-opp="2p">2 mängijat</button>' +
            '</div>' +
          '</div>' +
          '<div class="ad-chk__hud">' +
            '<span class="ad-chk__hud-counts" data-chk-counts>🥛 0 vs 🧊 0</span>' +
            '<span class="ad-chk__hud-right">' +
              '<span class="ad-chk__hud-score" data-chk-score data-roll-number="fast">0 pt</span>' +
              '<span class="ad-chk__hud-time">⏱ <span data-chk-time>00:00</span></span>' +
            '</span>' +
          '</div>' +
        '</div>' +
        '<div class="ad-chk__stage">' +
          '<div class="ad-chk__board-3d">' +
            '<div class="ad-chk__grid" style="grid-template-columns:repeat(' + boardSize + ',1fr);grid-template-rows:repeat(' + boardSize + ',1fr);">' +
              cellsHtml +
            '</div>' +
            '<div class="ad-chk__pieces-layer" data-chk-pieces></div>' +
          '</div>' +
          '<div class="ad-chk__confetti" data-chk-confetti aria-hidden="true"></div>' +
        '</div>' +
        '<div class="ad-chk__status" data-chk-status aria-live="polite">' + Core.escapeHtml(statusText) + '</div>' +
        '<div data-chk-end></div>' +
        '<div class="ad-chk__footer">' +
          '<button type="button" class="ad-chk__primary" data-chk-continue>Jätka andmekogumisele →</button>' +
          '<button type="button" class="ad-chk__secondary" data-chk-restart>Uus partii</button>' +
        '</div>';

      // Käitusaja turvakontroll: kui 3D laud kukkus vanemas brauseris 0px kõrguseks, lülitu kohe 2D varulahendusele
      if (!use2dFallback) {
        try {
          const b3d = rootEl.querySelector('.ad-chk__board-3d');
          if (b3d && b3d.getBoundingClientRect) {
            const br = b3d.getBoundingClientRect();
            if (br.width > 40 && br.height < 40) {
              activate2dFallback();
            }
          }
        } catch (_) {
          activate2dFallback();
        }
      }

      rootEl.querySelectorAll('[data-chk-size]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          setBoardSize(Number(btn.getAttribute('data-chk-size')));
        });
      });

      rootEl.querySelectorAll('[data-chk-opp]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          setOpponent(btn.getAttribute('data-chk-opp'));
        });
      });

      rootEl.querySelectorAll('[data-chk-cell]').forEach(function (cell) {
        cell.addEventListener('pointerdown', function (ev) {
          ev.preventDefault();
          const parts = cell.getAttribute('data-chk-cell').split(':');
          handleCellTap(Number(parts[0]), Number(parts[1]));
        });
      });

      const contBtn = rootEl.querySelector('[data-chk-continue]');
      if (contBtn) {
        contBtn.addEventListener('click', function () {
          clearConfetti();
          const res = buildResult();
          if (typeof opts.onContinue === 'function') opts.onContinue(res);
          Core.emit(container, 'continue', { module: 'checkers-game', result: res });
        });
      }

      const restBtn = rootEl.querySelector('[data-chk-restart]');
      if (restBtn) {
        restBtn.addEventListener('click', reset);
      }

      renderBoardState();
    }

    function setBoardSize(nextSize) {
      const valid = normalizeBoardSize(nextSize);
      if (valid === boardSize && pieces.length) return;
      boardSize = valid;
      initGameState();
      renderShell();
      emitState();
    }

    function setOpponent(nextOpp) {
      const valid = nextOpp === '2p' ? '2p' : 'ai';
      if (valid === opponent) return;
      opponent = valid;
      initGameState();
      renderShell();
      emitState();
    }

    function reset() {
      if (destroyed) return;
      initGameState();
      renderShell();
      emitState();
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      sessionSeq += 1;
      fallenPiece = null;
      fallenPieceId = null;
      lastCapturedPiece = null;
      clearTimers();
      if (rootEl.parentNode) rootEl.parentNode.removeChild(rootEl);
      Core.emit(container, 'close', { module: 'checkers-game' }, opts.onClose);
    }

    function forceWin() {
      if (destroyed || winner) return;
      clearTimers();
      pieces = pieces.filter(function (p) { return p.side === 'coffee'; });
      for (let r = 0; r < boardSize; r += 1) {
        for (let c = 0; c < boardSize; c += 1) {
          if (board[r][c] && board[r][c].side !== 'coffee') board[r][c] = null;
        }
      }
      coffeeCaptures = Math.max(coffeeCaptures, 4);
      score = Math.max(score, 640);
      checkGameEnd();
      renderBoardState();
      emitState();
    }

    container.innerHTML = '';
    container.appendChild(rootEl);
    initGameState();
    renderShell();
    emitState();

    return {
      setBoardSize: setBoardSize,
      setOpponent: setOpponent,
      forceWin: forceWin,
      reset: reset,
      destroy: destroy,
      getState: function () {
        return {
          boardSize: boardSize,
          opponent: opponent,
          turn: turn,
          winner: winner,
          score: score,
          coffeeLeft: countSide('coffee'),
          candyLeft: countSide('candy'),
          legalMoveCount: winner ? 0 : getLegalMovesForSide(board, pieces, boardSize, turn, chainedPieceId, chainBlocked).length
        };
      }
    };
  }

  AdModules.CheckersGame = Object.freeze({
    ALLOWED_SIZES: ALLOWED_SIZES,
    mount: mount,
    _engine: {
      createInitialBoard: createInitialBoard,
      getLegalMovesForSide: getLegalMovesForSide,
      pickAiMove: pickAiMove
    }
  });
})(window);
