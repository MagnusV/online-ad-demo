import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let passedCount = 0;
let failedCount = 0;

/* Vormindab arvu eestikeelse teksti jaoks, kasutades miinusmärki U+2212 (−) */
function formatNumber(value, decimals) {
  const isNegative = value < 0;
  const absVal = Math.abs(value);
  const formatted = typeof decimals === 'number' ? absVal.toFixed(decimals) : String(absVal);
  return isNegative ? '\u2212' + formatted : formatted;
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Tingimus ei olnud täidetud.');
  }
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(
      (message ? message + ': ' : '') +
      'oodati ' + JSON.stringify(expected) + ', saadi ' + JSON.stringify(actual)
    );
  }
}

function runTest(name, fn) {
  try {
    fn();
    passedCount += 1;
    console.log('[KORRAS] ' + name);
  } catch (err) {
    failedCount += 1;
    console.error('[VIGA] ' + name + ': ' + (err && err.message ? err.message : String(err)));
  }
}

/* Laeb mootori eraldatud VM konteksti ilma ühegi DOM objektita */
function loadEngineOnly() {
  const enginePath = path.join(__dirname, 'aare-engine.js');
  const engineSource = fs.readFileSync(enginePath, 'utf8');
  const sandbox = {};
  sandbox.window = sandbox;
  const context = vm.createContext(sandbox);
  vm.runInContext(engineSource, context, { filename: 'aare-engine.js' });
  return context.window.AdModules.AareEngine;
}

/* Laeb nii mootori kui ka UI mooduli VM konteksti, kontrollides lepingut laadimisel */
function loadModuleBundle() {
  const enginePath = path.join(__dirname, 'aare-engine.js');
  const gamePath = path.join(__dirname, 'aare-game.js');
  const engineSource = fs.readFileSync(enginePath, 'utf8');
  const gameSource = fs.readFileSync(gamePath, 'utf8');

  const sandbox = { setTimeout, clearTimeout };
  sandbox.window = sandbox;
  const context = vm.createContext(sandbox);

  vm.runInContext(engineSource, context, { filename: 'aare-engine.js' });
  vm.runInContext(gameSource, context, { filename: 'aare-game.js' });

  return context.window.AdModules;
}

/* Teeb ruudustiku paigutusest sõrmejälje determinismi kontrolliks */
function serializeBoard(game) {
  const rows = [];
  for (let r = 0; r < game.rows; r += 1) {
    const cells = [];
    for (let c = 0; c < game.cols; c += 1) {
      const cell = game.grid[r][c];
      cells.push(cell.content + ':' + cell.adjacentTraps);
    }
    rows.push(cells.join(','));
  }
  return rows.join('|');
}

/* Kontrollib lepingukohast tulemuse objekti ja sooduskoodi olemasolu */
function verifyOutcomeContract(Engine, res) {
  assert(res && typeof res === 'object', 'Tulemus peab olema objekt');
  assertEqual(res.module, Engine.MODULE_ID, 'Vale mooduli nimi tulemuses');
  assert(typeof res.score === 'number' && Number.isFinite(res.score), 'Skoor peab olema lõplik arv');
  assert(typeof res.label === 'string' && res.label.length > 0, 'Tulemuse label peab olema mittetühi tekst');
  assert(typeof res.prize === 'string' && res.prize.length > 0, 'Tulemuse prize peab olema mittetühi tekst');
  assert(typeof res.code === 'string' && res.code.trim().length > 0, 'Tulemus peab alati sisaldama koodi');
  assertEqual(res.rewardCode, res.code, 'rewardCode ja code peavad kattuma');
  assert(typeof res.note === 'string', 'Tulemuse note peab olema tekst');
  assert(typeof res.completed === 'boolean', 'Tulemuse completed peab olema tõeväärtus');
}

/* Arvutab arvujada mediaani */
function calculateMedian(values) {
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid];
  }
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

/* Robot 1: juhuslik (avab juhuslikult avamata ruute) */
function playRandomRobot(Engine, seed) {
  const game = Engine.createGame({ seed });
  const rng = Engine.mulberry32(Engine.hashSeed('juhuslik-' + String(seed)));

  while (!game.completed) {
    const available = [];
    for (let r = 0; r < game.rows; r += 1) {
      for (let c = 0; c < game.cols; c += 1) {
        const cell = game.grid[r][c];
        if (!cell.revealed && !cell.flagged) {
          available.push({ r, c });
        }
      }
    }
    assert(available.length > 0, 'Juhuslikul robotil peab leiduma avamata ruute');
    const pick = available[Math.floor(rng() * available.length)];
    Engine.open(game, pick.r, pick.c);
  }

  return Engine.outcome(game);
}

/* Robot 2: loogiline / hea (avab turvalisi, kui number 0 või kõik naaberlõksud tuvastatud) */
function playLogicalRobot(Engine, seed) {
  const game = Engine.createGame({ seed });
  const rng = Engine.mulberry32(Engine.hashSeed('loogiline-' + String(seed)));

  /* Esimene avamine keskel tekitab 3x3 turvalise ala nulliga */
  Engine.open(game, 2, 3);

  let steps = 0;
  while (!game.completed) {
    steps += 1;
    assert(steps <= 200, 'Loogiline robot ületas lubatud sammude arvu');

    /* 1. Märgi lipuga kindlad lõksud avatud tühjade ruutude numbrite põhjal */
    let changedFlags = true;
    while (changedFlags) {
      changedFlags = false;
      for (let r = 0; r < game.rows; r += 1) {
        for (let c = 0; c < game.cols; c += 1) {
          const cell = game.grid[r][c];
          if (!cell.revealed || cell.content !== Engine.CELL_TYPES.EMPTY) {
            continue;
          }
          const neighbors = Engine.getNeighbors(r, c, game.rows, game.cols);
          let knownTraps = 0;
          const unknowns = [];

          for (let i = 0; i < neighbors.length; i += 1) {
            const nb = game.grid[neighbors[i].r][neighbors[i].c];
            if (nb.flagged || (nb.revealed && nb.content === Engine.CELL_TYPES.TRAP)) {
              knownTraps += 1;
            } else if (!nb.revealed && !nb.flagged) {
              unknowns.push(neighbors[i]);
            }
          }

          const remainingTraps = cell.adjacentTraps - knownTraps;
          if (remainingTraps > 0 && unknowns.length === remainingTraps) {
            for (let u = 0; u < unknowns.length; u += 1) {
              const res = Engine.flag(game, unknowns[u].r, unknowns[u].c);
              if (res.changed) {
                changedFlags = true;
              }
            }
          }
        }
      }
    }

    /* 2. Leia kõik kindlalt turvalised ruudud */
    const safeCellsMap = new Map();
    let totalKnownTraps = 0;
    const allUnknowns = [];

    for (let r = 0; r < game.rows; r += 1) {
      for (let c = 0; c < game.cols; c += 1) {
        const cell = game.grid[r][c];
        if (cell.flagged || (cell.revealed && cell.content === Engine.CELL_TYPES.TRAP)) {
          totalKnownTraps += 1;
        } else if (!cell.revealed && !cell.flagged) {
          allUnknowns.push({ r, c });
        }
      }
    }

    if (totalKnownTraps === game.totalTraps) {
      for (let i = 0; i < allUnknowns.length; i += 1) {
        const pos = allUnknowns[i];
        safeCellsMap.set(pos.r + ':' + pos.c, pos);
      }
    }

    for (let r = 0; r < game.rows; r += 1) {
      for (let c = 0; c < game.cols; c += 1) {
        const cell = game.grid[r][c];
        if (!cell.revealed || cell.content !== Engine.CELL_TYPES.EMPTY) {
          continue;
        }
        const neighbors = Engine.getNeighbors(r, c, game.rows, game.cols);
        let knownTraps = 0;
        const unknowns = [];

        for (let i = 0; i < neighbors.length; i += 1) {
          const nb = game.grid[neighbors[i].r][neighbors[i].c];
          if (nb.flagged || (nb.revealed && nb.content === Engine.CELL_TYPES.TRAP)) {
            knownTraps += 1;
          } else if (!nb.revealed && !nb.flagged) {
            unknowns.push(neighbors[i]);
          }
        }

        if (cell.adjacentTraps === 0 || knownTraps === cell.adjacentTraps) {
          for (let u = 0; u < unknowns.length; u += 1) {
            const pos = unknowns[u];
            safeCellsMap.set(pos.r + ':' + pos.c, pos);
          }
        }
      }
    }

    const safeList = Array.from(safeCellsMap.values());
    if (safeList.length > 0) {
      for (let s = 0; s < safeList.length && !game.completed; s += 1) {
        const openRes = Engine.open(game, safeList[s].r, safeList[s].c);
        assert(
          !openRes.changed || openRes.content !== Engine.CELL_TYPES.TRAP,
          'Turvaliseks tuvastatud ruut ei tohi kunagi olla lõks'
        );
      }
      continue;
    }

    /* 3. Kui kindlaid turvalisi ruute ei leidu, vali madalaima riskiga avamata ruut */
    const remainingGlobalTraps = Math.max(0, game.totalTraps - totalKnownTraps);
    const globalRisk = allUnknowns.length > 0 ? remainingGlobalTraps / allUnknowns.length : 1;

    let bestRisk = Infinity;
    let bestCandidates = [];

    for (let i = 0; i < allUnknowns.length; i += 1) {
      const cand = allUnknowns[i];
      const neighbors = Engine.getNeighbors(cand.r, cand.c, game.rows, game.cols);
      let worstLocalRisk = -1;

      for (let n = 0; n < neighbors.length; n += 1) {
        const clue = game.grid[neighbors[n].r][neighbors[n].c];
        if (!clue.revealed || clue.content !== Engine.CELL_TYPES.EMPTY) {
          continue;
        }
        const clueNeighbors = Engine.getNeighbors(neighbors[n].r, neighbors[n].c, game.rows, game.cols);
        let clueKnown = 0;
        let clueUnknown = 0;
        for (let k = 0; k < clueNeighbors.length; k += 1) {
          const cnb = game.grid[clueNeighbors[k].r][clueNeighbors[k].c];
          if (cnb.flagged || (cnb.revealed && cnb.content === Engine.CELL_TYPES.TRAP)) {
            clueKnown += 1;
          } else if (!cnb.revealed && !cnb.flagged) {
            clueUnknown += 1;
          }
        }
        if (clueUnknown > 0) {
          const localRisk = (clue.adjacentTraps - clueKnown) / clueUnknown;
          if (localRisk > worstLocalRisk) {
            worstLocalRisk = localRisk;
          }
        }
      }

      const candidateRisk = worstLocalRisk >= 0 ? worstLocalRisk : globalRisk;
      if (candidateRisk < bestRisk - 1e-9) {
        bestRisk = candidateRisk;
        bestCandidates = [cand];
      } else if (Math.abs(candidateRisk - bestRisk) <= 1e-9) {
        bestCandidates.push(cand);
      }
    }

    const chosen = bestCandidates[Math.floor(rng() * bestCandidates.length)];
    Engine.open(game, chosen.r, chosen.c);
  }

  return Engine.outcome(game);
}

/* Robot 3: täiuslik (teab paigutust pärast esimest turvalist avamist) */
function playPerfectRobot(Engine, seed) {
  const game = Engine.createGame({ seed });
  const firstOpen = Engine.open(game, 0, 0);
  assert(
    firstOpen.changed && firstOpen.content === Engine.CELL_TYPES.EMPTY,
    'Täiusliku roboti esimene avamine peab olema turvaline tühi ruut'
  );

  for (let r = 0; r < game.rows && !game.completed; r += 1) {
    for (let c = 0; c < game.cols && !game.completed; c += 1) {
      const cell = game.grid[r][c];
      if (!cell.revealed && cell.content === Engine.CELL_TYPES.TREASURE) {
        Engine.open(game, r, c);
      }
    }
  }

  return Engine.outcome(game);
}

/* Käivitab roboti N korda ning koondab mediaani ja auhinnatasemete osakaalud */
function runRobotSimulation(Engine, label, playFn, gameCount) {
  const scores = [];
  const tierCounts = {};
  const defaultPrizes = Engine.DEFAULT_PRIZES;

  for (let i = 0; i < defaultPrizes.length; i += 1) {
    tierCounts[defaultPrizes[i].code] = 0;
  }

  let scoreSum = 0;
  for (let seed = 1; seed <= gameCount; seed += 1) {
    const res = playFn(Engine, seed);
    verifyOutcomeContract(Engine, res);
    assertEqual(res.completed, true, label + ' mäng peab olema lõpetatud');
    scores.push(res.score);
    scoreSum += res.score;
    tierCounts[res.code] = (tierCounts[res.code] || 0) + 1;
  }

  return {
    label,
    gameCount,
    median: calculateMedian(scores),
    average: scoreSum / gameCount,
    tierCounts
  };
}

console.log('=== Aare mooduli testid ===\n');

const Engine = loadEngineOnly();

runTest('Moodulite laadimine vm.runInContext abil ja külmutatud leping', () => {
  assert(Engine && typeof Engine === 'object', 'AareEngine peab eksisteerima');
  assert(Object.isFrozen(Engine), 'AareEngine peab olema Object.freeze abil külmutatud');
  assert(Object.isFrozen(Engine.CELL_TYPES), 'CELL_TYPES peab olema külmutatud');
  assert(Object.isFrozen(Engine.DEFAULT_PRIZES), 'DEFAULT_PRIZES peab olema külmutatud');
  assertEqual(Engine.ROWS, 6, 'Ridade arv peab olema 6');
  assertEqual(Engine.COLS, 8, 'Veergude arv peab olema 8');
  assertEqual(Engine.TOTAL_TREASURES, 3, 'Aarete arv peab olema 3');
  assertEqual(Engine.TOTAL_TRAPS, 6, 'Lõksude arv peab olema 6');
  assertEqual(Engine.MAX_LIVES, 3, 'Elude arv peab olema 3');

  const bundle = loadModuleBundle();
  assert(bundle.AareGame && typeof bundle.AareGame === 'object', 'AareGame peab laaduma ilma DOM-ita');
  assert(Object.isFrozen(bundle.AareGame), 'AareGame peab olema Object.freeze abil külmutatud');
  assertEqual(typeof bundle.AareGame.mount, 'function', 'AareGame.mount peab olema funktsioon');
});

runTest('Lähtefailide vormistus: puuduvad mõttekriipsud, emojid ja keelatud CSS reeglid', () => {
  const files = ['aare-engine.js', 'aare-game.js', 'aare-game.css'];
  const emojiPattern = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

  for (let i = 0; i < files.length; i += 1) {
    const fileName = files[i];
    const content = fs.readFileSync(path.join(__dirname, fileName), 'utf8');
    assert(!content.includes('\u2014'), fileName + ' ei tohi sisaldada mõttekriipsu');
    assert(!emojiPattern.test(content), fileName + ' ei tohi sisaldada emojisid');
  }

  const cssRaw = fs.readFileSync(path.join(__dirname, 'aare-game.css'), 'utf8');
  const cssWithoutComments = cssRaw.replace(/\/\*[\s\S]*?\*\//g, '');
  assert(
    !cssWithoutComments.includes('container-type'),
    'aare-game.css ei tohi seada container-type omadust'
  );
  assert(
    cssWithoutComments.includes('@container ('),
    'aare-game.css peab kasutama anonüümseid @container päringuid'
  );
});

runTest('Determinism seemnega: mulberry32 ja identne mängulaud', () => {
  const rngA = Engine.mulberry32(987654321);
  const rngB = Engine.mulberry32(987654321);
  const rngC = Engine.mulberry32(123456789);

  let differsFromOtherSeed = false;
  for (let i = 0; i < 30; i += 1) {
    const valA = rngA();
    const valB = rngB();
    const valC = rngC();
    assert(valA >= 0 && valA < 1, 'mulberry32 väärtus peab olema vahemikus [0, 1)');
    assertEqual(valA, valB, 'Sama seeme peab andma täpselt sama juhuarvu');
    if (valA !== valC) {
      differsFromOtherSeed = true;
    }
  }
  assert(differsFromOtherSeed, 'Erinevad seemned peavad andma erineva arvujada');

  const g1 = Engine.createGame({ seed: 'kuldne-kompass-77' });
  const g2 = Engine.createGame({ seed: 'kuldne-kompass-77' });
  Engine.open(g1, 3, 5);
  Engine.open(g2, 3, 5);
  assertEqual(serializeBoard(g1), serializeBoard(g2), 'Sama tekstiseeme peab looma identse laua');

  const layouts = new Set();
  for (let s = 1; s <= 12; s += 1) {
    const g = Engine.createGame({ seed: s });
    Engine.open(g, 1, 1);
    layouts.add(serializeBoard(g));
  }
  assert(layouts.size > 1, 'Erinevad seemned peavad tekitama erinevaid paigutusi');
});

runTest('Esimene avamine on turvaline kõigis 48 ruudus ning naabrite numbrid klapivad', () => {
  for (let startR = 0; startR < Engine.ROWS; startR += 1) {
    for (let startC = 0; startC < Engine.COLS; startC += 1) {
      const game = Engine.createGame({ seed: startR * 100 + startC + 1 });
      assertEqual(game.initialized, false, 'Enne esimest avamist ei tohi laud olla paigutatud');

      const first = Engine.open(game, startR, startC);
      assertEqual(first.changed, true, 'Esimene avamine peab õnnestuma');
      assertEqual(game.initialized, true, 'Esimene avamine peab laua initsialiseerima');
      assertEqual(first.content, Engine.CELL_TYPES.EMPTY, 'Esimene ruut ei tohi olla lõks ega aare');
      assertEqual(first.adjacentTraps, 0, 'Esimese ruudu kõrval peab olema 0 lõksu');

      const startNeighbors = Engine.getNeighbors(startR, startC, game.rows, game.cols);
      for (let i = 0; i < startNeighbors.length; i += 1) {
        const nb = game.grid[startNeighbors[i].r][startNeighbors[i].c];
        assertEqual(
          nb.content,
          Engine.CELL_TYPES.EMPTY,
          'Esimese avatud ruudu naabrid peavad samuti olema turvalised'
        );
      }

      let treasures = 0;
      let traps = 0;
      let empties = 0;

      for (let r = 0; r < game.rows; r += 1) {
        for (let c = 0; c < game.cols; c += 1) {
          const cell = game.grid[r][c];
          if (cell.content === Engine.CELL_TYPES.TREASURE) {
            treasures += 1;
          } else if (cell.content === Engine.CELL_TYPES.TRAP) {
            traps += 1;
          } else {
            empties += 1;
          }

          const nbs = Engine.getNeighbors(r, c, game.rows, game.cols);
          let expectedTraps = 0;
          for (let n = 0; n < nbs.length; n += 1) {
            if (game.grid[nbs[n].r][nbs[n].c].content === Engine.CELL_TYPES.TRAP) {
              expectedTraps += 1;
            }
          }
          assertEqual(cell.adjacentTraps, expectedTraps, 'Naaberlõksude arv peab olema täpne');
        }
      }

      assertEqual(treasures, 3, 'Laual peab olema täpselt 3 aaret');
      assertEqual(traps, 6, 'Laual peab olema täpselt 6 lõksu');
      assertEqual(empties, 39, 'Laual peab olema täpselt 39 tühja ruutu');
    }
  }
});

runTest('Mängureeglid: punktid, elude kahanemine, võit, kaotus ja lipuga märkimine', () => {
  /* Võidu stsenaarium */
  const winGame = Engine.createGame({ seed: 2026 });
  Engine.open(winGame, 0, 0);

  const treasureCoords = [];
  const trapCoords = [];
  for (let r = 0; r < winGame.rows; r += 1) {
    for (let c = 0; c < winGame.cols; c += 1) {
      if (winGame.grid[r][c].content === Engine.CELL_TYPES.TREASURE) {
        treasureCoords.push({ r, c });
      } else if (winGame.grid[r][c].content === Engine.CELL_TYPES.TRAP) {
        trapCoords.push({ r, c });
      }
    }
  }

  /* Lipuga märkimise reeglid */
  const flagTarget = treasureCoords[0];
  const flagOn = Engine.flag(winGame, flagTarget.r, flagTarget.c);
  assertEqual(flagOn.changed, true, 'Avamata ruudu märkimine peab õnnestuma');
  assertEqual(flagOn.flagged, true, 'Ruut peab olema märgitud');
  assertEqual(winGame.flagCount, 1, 'Lippude arv peab olema 1');

  const blockedOpen = Engine.open(winGame, flagTarget.r, flagTarget.c);
  assertEqual(blockedOpen.changed, false, 'Märgitud ruutu ei tohi avada');
  assertEqual(blockedOpen.reason, 'flagged', 'Põhjus peab olema flagged');

  const flagOff = Engine.flag(winGame, flagTarget.r, flagTarget.c);
  assertEqual(flagOff.changed, true, 'Lipu eemaldamine peab õnnestuma');
  assertEqual(flagOff.flagged, false, 'Lipp peab olema eemaldatud');
  assertEqual(winGame.flagCount, 0, 'Lippude arv peab olema 0');

  const flagOnOpen = Engine.flag(winGame, 0, 0);
  assertEqual(flagOnOpen.changed, false, 'Avatud ruutu ei tohi lipuga märkida');
  assertEqual(flagOnOpen.reason, 'already-open', 'Põhjus peab olema already-open');

  const reopen = Engine.open(winGame, 0, 0);
  assertEqual(reopen.changed, false, 'Avatud ruutu ei saa uuesti avada');
  assertEqual(reopen.reason, 'already-open', 'Põhjus peab olema already-open');

  /* Kõigi 3 aarde avamine lõpetab mängu võiduga */
  for (let i = 0; i < treasureCoords.length; i += 1) {
    const res = Engine.open(winGame, treasureCoords[i].r, treasureCoords[i].c);
    assertEqual(res.changed, true, 'Aarde avamine peab õnnestuma');
    assertEqual(res.delta, 1, 'Aare peab andma +1 punkti');
    assertEqual(res.score, i + 1, 'Skoor peab suurenema ühe võrra');
  }
  assertEqual(winGame.completed, true, 'Kolme aarde järel peab mäng olema lõppenud');
  assertEqual(winGame.status, 'won', 'Staatus peab olema won');
  assertEqual(Engine.outcome(winGame).code, 'PEAAUHIND', 'Kolm aaret peab andma peaauhinna');

  const afterWin = Engine.open(winGame, trapCoords[0].r, trapCoords[0].c);
  assertEqual(afterWin.changed, false, 'Pärast mängu lõppu ei saa ruute avada');
  assertEqual(afterWin.reason, 'completed', 'Põhjus peab olema completed');

  /* Kaotuse stsenaarium: 3 lõksu võtavad kõik elud */
  const loseGame = Engine.createGame({ seed: 2026 });
  Engine.open(loseGame, 0, 0);

  for (let i = 0; i < 3; i += 1) {
    const trapRes = Engine.open(loseGame, trapCoords[i].r, trapCoords[i].c);
    assertEqual(trapRes.changed, true, 'Lõksu avamine peab õnnestuma');
    assertEqual(trapRes.lifeDelta, -1, 'Lõks peab vähendama elusid ühe võrra');
    assertEqual(trapRes.lives, 2 - i, 'Allesjäänud elude arv peab klappima');
    if (i < 2) {
      assertEqual(loseGame.completed, false, 'Enne kolmandat lõksu mäng jätkub');
    }
  }
  assertEqual(loseGame.lives, 0, 'Elud peavad olema otsas');
  assertEqual(loseGame.completed, true, 'Elude lõppemisel peab mäng lõppema');
  assertEqual(loseGame.status, 'lost', 'Staatus peab olema lost');
  assertEqual(Engine.outcome(loseGame).code, 'AARE5', '0 aaret peab andma koodi AARE5');
});

runTest('Äärmused: vigased koordinaadid, tühjad sisendid, piirseemned ja forceWin', () => {
  const game = Engine.createGame({ seed: 0 });
  const badCoords = [
    [-1, 0],
    [0, -1],
    [6, 0],
    [0, 8],
    [1.5, 2],
    [NaN, 0],
    ['2', 3],
    [null, undefined]
  ];

  for (let i = 0; i < badCoords.length; i += 1) {
    const [r, c] = badCoords[i];
    const openRes = Engine.open(game, r, c);
    assertEqual(openRes.changed, false, 'Piiridest väljas avamine ei tohi muuta olekut');
    assertEqual(openRes.reason, 'out-of-bounds', 'Avamise põhjus peab olema out-of-bounds');

    const flagRes = Engine.flag(game, r, c);
    assertEqual(flagRes.changed, false, 'Piiridest väljas märkimine ei tohi muuta olekut');
    assertEqual(flagRes.reason, 'out-of-bounds', 'Märkimise põhjus peab olema out-of-bounds');
  }

  assertEqual(Engine.open(null, 0, 0).changed, false, 'open(null) ei tohi visata viga');
  assertEqual(Engine.flag(undefined, 0, 0).changed, false, 'flag(undefined) ei tohi visata viga');
  assertEqual(Engine.forceWin(null), null, 'forceWin(null) peab tagastama null');
  verifyOutcomeContract(Engine, Engine.outcome(null));

  const extremeSeeds = [0, -1, 4294967295, Number.MAX_SAFE_INTEGER, '', null, undefined, NaN, 'õäöü'];
  for (let i = 0; i < extremeSeeds.length; i += 1) {
    const eg = Engine.createGame({ seed: extremeSeeds[i] });
    const res = Engine.open(eg, 5, 7);
    assertEqual(res.changed, true, 'Piirseemnega mäng peab avanema');
    verifyOutcomeContract(Engine, Engine.outcome(eg));
  }

  /* forceWin enne esimest käiku ja lipuga kaetud aardega */
  const unstarted = Engine.createGame({ seed: 55 });
  Engine.flag(unstarted, 4, 4);
  const forced1 = Engine.forceWin(unstarted);
  verifyOutcomeContract(Engine, forced1);
  assertEqual(forced1.score, 3, 'forceWin peab andma skoori 3');
  assertEqual(forced1.completed, true, 'forceWin peab märkima mängu lõpetatuks');
  assertEqual(forced1.code, 'PEAAUHIND', 'forceWin peab andma peaauhinna koodi');

  const midGame = Engine.createGame({ seed: 88 });
  Engine.open(midGame, 0, 0);
  for (let r = 0; r < midGame.rows; r += 1) {
    for (let c = 0; c < midGame.cols; c += 1) {
      if (midGame.grid[r][c].content === Engine.CELL_TYPES.TREASURE) {
        Engine.flag(midGame, r, c);
      }
    }
  }
  assertEqual(midGame.flagCount, 3, 'Kolm aaret märgiti lipuga');
  const forced2 = Engine.forceWin(midGame);
  assertEqual(forced2.score, 3, 'forceWin peab avama ka lipuga kaetud aarded');
  assertEqual(midGame.flagCount, 0, 'Avatud aaretelt tuleb lipp eemaldada');
});

runTest('Auhinnaloogika: iga tulemus ja kohandatud tabel annab alati sooduskoodi', () => {
  assertEqual(Engine.resolvePrize(0).code, 'AARE5', 'Tase 0 kood peab olema AARE5');
  assertEqual(Engine.resolvePrize(1).code, 'AARE10', 'Tase 1 kood peab olema AARE10');
  assertEqual(Engine.resolvePrize(2).code, 'AARE15', 'Tase 2 kood peab olema AARE15');
  assertEqual(Engine.resolvePrize(3).code, 'PEAAUHIND', 'Tase 3 kood peab olema PEAAUHIND');

  const testScores = [-10, -1, 0, 1, 2, 3, 4, 99, NaN];
  const customTables = [
    undefined,
    null,
    [],
    [null, 'vigane'],
    /* Sorteerimata ja ilma min: 0 tasemeta ning tühja koodiga */
    [
      { min: 3, label: 'Tipp', prize: 'Suur võit', code: '   ' },
      { min: 2, label: 'Tubli', prize: 'Keskmine võit', rewardCode: 'OMA15' }
    ]
  ];

  for (let t = 0; t < customTables.length; t += 1) {
    for (let s = 0; s < testScores.length; s += 1) {
      const game = Engine.createGame({ seed: 10 + t, prizes: customTables[t] });
      game.score = testScores[s];
      const out = Engine.outcome(game);
      verifyOutcomeContract(Engine, out);
    }
  }
});

runTest('Robotite simulatsioon (200 mängu: juhuslik, loogiline/hea, täiuslik)', () => {
  const GAME_COUNT = 200;
  const randomStats = runRobotSimulation(Engine, 'Juhuslik', playRandomRobot, GAME_COUNT);
  const logicalStats = runRobotSimulation(Engine, 'Loogiline (hea)', playLogicalRobot, GAME_COUNT);
  const perfectStats = runRobotSimulation(Engine, 'Täiuslik', playPerfectRobot, GAME_COUNT);

  const allStats = [randomStats, logicalStats, perfectStats];
  console.log('\n--- Robotite koondtabel (' + GAME_COUNT + ' mängu igale robotile) ---');

  for (let i = 0; i < allStats.length; i += 1) {
    const st = allStats[i];
    const parts = [];
    for (let p = 0; p < Engine.DEFAULT_PRIZES.length; p += 1) {
      const tier = Engine.DEFAULT_PRIZES[p];
      const count = st.tierCounts[tier.code] || 0;
      const pct = formatNumber((count / st.gameCount) * 100, 1) + '%';
      parts.push(tier.code + ' (min ' + tier.min + '): ' + pct + ' (' + count + '/' + st.gameCount + ')');
    }
    console.log(
      '  ' + st.label +
      ' | mediaan: ' + formatNumber(st.median) +
      ' | keskmine: ' + formatNumber(st.average, 2) +
      ' | tasemed -> ' + parts.join(', ')
    );
  }
  console.log('');

  assertEqual(perfectStats.median, 3, 'Täiusliku roboti mediaan peab olema 3');
  assertEqual(
    perfectStats.tierCounts.PEAAUHIND,
    GAME_COUNT,
    'Täiuslik robot peab võitma peaauhinna kõigis 200 mängus'
  );
  assert(
    logicalStats.average > randomStats.average,
    'Loogiline robot peab saavutama kõrgema keskmise tulemuse kui juhuslik robot'
  );
  assert(
    logicalStats.median >= randomStats.median,
    'Loogilise roboti mediaan ei tohi olla väiksem juhusliku roboti mediaanist'
  );
  assert(
    logicalStats.tierCounts.PEAAUHIND > randomStats.tierCounts.PEAAUHIND,
    'Loogiline robot peab jõudma peaauhinnani sagedamini kui juhuslik robot'
  );
});

console.log('\nKokkuvõte: ' + passedCount + ' läbitud, ' + failedCount + ' ebaõnnestunud.');
if (failedCount > 0) {
  process.exitCode = 1;
}
