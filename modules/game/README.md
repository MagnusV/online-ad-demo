# AdModules.Game

Iseseisev mängu- ja andmekogumise moodul: **Valikumäng** (`quiz`), **3D füüsikaga Loosiratas** (`wheel`), **„Peatu õigel hetkel“** (`timing`), **„Kasva, aga ära plahvata“** (`pump`), **„Püüa brändimärk“** (`catch`), **3D „Kraabi ja ava“** (`scratch`), **„Kaksikmärk“** (`twin`) ja **„3D Kabe: Kohvitopsid vs. Kommid“** (`checkers`) + **Top 5 edetabel**, **andmekogumise vorm** (`onSubmit(payload)` / `onLeadSubmit(payload)` / `webhookUrl`) ja **Aitäh-vaade** (Squeeze 50/50 ja Overlay 50/50).

## Failid eksportimiseks
- `modules/core/core.css` + `modules/core/core.js`
- `modules/game/game.css` + `modules/game/game.js`

## Kiirkäivitus (9 rida)
```html
<link rel="stylesheet" href="modules/core/core.css" />
<link rel="stylesheet" href="modules/game/game.css" />
<script src="modules/core/core.js"></script>
<script src="modules/game/game.js"></script>
<script>
  const game = AdModules.Game.mount('#ad-slot', {
    gameType: 'checkers', // 'quiz' | 'wheel' | 'timing' | 'pump' | 'catch' | 'scratch' | 'twin' | 'checkers'
    checkersOptions: { boardSize: 6, opponent: 'ai' },
    variant: 'overlay', // 'squeeze' | 'overlay'
    leaderboard: {
      enabled: true,
      maxRows: 5,
      persist: false    // true -> salvestab Top 5 localStorage'isse
    },
    onSubmit: (payload) => console.log('Lead payload:', payload)
  });
</script>
```

## Andmete saatmise payload (`onSubmit(payload)` / `ad-mod:leadsubmit`)
```json
{
  "module": "game",
  "gameType": "timing",
  "variant": "squeeze",
  "fields": { "name": "Mari Maasikas", "email": "mari@naide.ee" },
  "consent": true,
  "result": { "score": 225, "hits": 3, "totalRounds": 3, "bestStreak": 3, "accuracyPct": 96, "rounds": [] },
  "timestamp": "2026-11-30T16:00:00.000Z"
}
```

## API & sündmused
- Meetodid: `setGameType(type)`, `setVariant(v)`, `setStep('play' | 'capture' | 'done')`, `setWheelWeights(arr)`, `getWheelWeights()`, `setDailyLimitEnabled(bool)`, `resetDailyLimit()`, `getLeaderboard(type?)`, `resetLeaderboard(type?)`, `getState()`, `exit(cb)`, `reset()`, `destroy()`.
- Callbackid / `CustomEvent`-id: `onStateChange` (`ad-mod:statechange`), `onScoreChange` (`ad-mod:scorechange`), `onSubmit` / `onLeadSubmit` (`ad-mod:leadsubmit`), `onComplete` (`ad-mod:complete`), `onClose` (`ad-mod:close`).
- Valikuline `webhookUrl`: kui määratud, saadetakse `payload` automaatselt `POST application/json` päringuga.
