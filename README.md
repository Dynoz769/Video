# Sofa Party

Party games for a TV or laptop where everyone's phone becomes the controller.

## Run it

```bash
npm install
npm start
```

The server prints two addresses:

- **TV**: open `http://<your-ip>:3000/tv` on the big screen. It shows a room code and a QR code.
- **Phones**: scan the QR code, or open `http://<your-ip>:3000/join` and type the code.

The phones and the TV must be on the same Wi-Fi network. The first player to join gets the 👑 and picks the game from their phone. You can also click a game on the TV.

## Put it online

The game needs a server that keeps WebSocket connections open, so static hosts like GitHub Pages won't work. Any Node or Docker host will.

### Render (free plan)

1. Sign in at [render.com](https://render.com) with GitHub and allow it to see this repository.
2. Open **https://render.com/deploy?repo=https://github.com/Dynoz769/Video** and click **Apply**. Render reads `render.yaml` and builds the site.
3. When it shows **Live**, open `https://<your-app>.onrender.com/tv` on the TV. Phones scan the QR code; they can be on any network.

The free plan sleeps after 15 minutes with no visitors, and the first visit after that takes about a minute to wake it. A paid plan stays awake.

### Other hosts

- **Docker** (Railway, Fly.io, a VPS): the `Dockerfile` builds a small image that listens on `PORT` (default 3000).
- **Any Node host:** run `npm ci --omit=dev` then `npm start`. Health check: `/health`.

Limits for a public server: up to 1000 rooms at once (change with the `MAX_ROOMS` environment variable) and 60 messages per second per connection. Rooms are kept in memory, so a restart or redeploy closes every room.

## Languages

English and Bahasa Melayu. Use the **EN | BM** switch on the TV; every phone in the room follows the TV's language. A first-time visitor whose device is set to Malay gets BM automatically. All text lives in `public/i18n.js`.

## Games

| | Game | Players | How to play |
|---|---|---|---|
| 🎉 | ⚡ Turbo Tap | 1–8 | Mash the button. First to 60 taps wins. |
| 🎉 | 🏃 Hurdle Dash (Lari Berpagar) | 1–8 | Tap JUMP for hurdles and DUCK for bars. First to the finish wins. |
| 🎉 | 🏓 Paddle Duel (Duel Pemukul) | 2–4 | Slide to move your paddle and guard your side. 5 lives, last one standing wins. |
| 🎉 | ☄️ Meteor Dodge (Elak Meteor) | 1–8 | Steer with the joystick. Last one alive wins. |
| 🎉 | 🎯 Steady… GO! (Sedia… MULA!) | 1–8 | Wait for green, then tap first. 5 rounds. |
| 🧠 | 🧠 Brain Clash (Adu Minda) | 1–8 | 10-question quiz. Faster correct answers score more. |
| 🎲 | 🐍 Ular Tangga | 1–6 | Snakes and ladders. Roll on your phone; first to 100 wins. |
| 🎲 | 🥥 Congkak | 2 | Traditional seed game with relay sowing and captures. |
| 🎲 | 🎲 Ludo | 2–4 | Roll a 6 to start, capture other pieces, bring all four home. |
| 🤝 | 🧹 Clean Sweep (Sapu Bersih) | 1–8 | Co-op: hold SWEEP on messes for 90 seconds before the room overflows. |

Players beyond a game's maximum watch that round. In turn-based games, a player who is offline or idle for 20 seconds gets an automatic move so the game keeps going.

Quiz questions live in `public/games/brain-clash/questions.js`; add more in the same `{ en, ms }` format.

## How it works

```
 Phone (play.html) ──┐                      ┌── TV (host.html)
   └ iframe:         │   WebSocket /ws      │     └ iframe:
     controller.html ├──── server.js ───────┤       screen.html
                     │  rooms by 6-char code│
```

- `server.js` serves the files, makes QR codes (`/qr?text=`), and runs the WebSocket server. It keeps rooms in memory, sends player input to the TV and sends TV messages to the phones.
- Each game has its own folder in `public/games/<id>/` with `screen.html` (the TV) and `controller.html` (the phone). Both run inside an iframe and talk through `public/sdk.js`.
- Refreshing the TV or a phone reconnects to the same room. The TV has 60 seconds to come back before its room closes.

## Add a game

1. Add an entry to `public/games/games.json`, with a `cat` of `party`, `brain`, `board` or `coop`.
2. Create `public/games/<id>/screen.html` and `controller.html`, and load `/i18n.js` then `/sdk.js` in both (controllers can also load `/pad.js` for a joystick and button helpers). Register the game's text with `I18N.add({ en: {...}, ms: {...} })` and show it with `t('key')`.

```js
// screen.html (TV)
Party.on('init', () => Party.broadcast({ phase: 'go' }));
Party.on('input', ({ pid, data }) => { /* a phone sent data */ });
Party.send(pid, data);   // to one phone
Party.end();             // back to the menu

// controller.html (phone)
Party.on('init', ({ me }) => Party.input({ hello: true }));
Party.on('msg', ({ data }) => { /* the TV sent data */ });
Party.input({ tap: true });
```

A new phone controller sends `{ hello: true }`, and the TV replies with the current state. That way a phone that joins or refreshes mid-game catches up.

## Test

```bash
npm test   # needs Playwright with Chromium
```

The test opens a TV and two phones, plays a full round of Turbo Tap, switches to Malay, then starts every other game and makes a move in the quiz and board games.
