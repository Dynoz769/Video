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

## Languages

English and Bahasa Melayu. Use the **EN | BM** switch on the TV; every phone in the room follows the TV's language. A first-time visitor whose device is set to Malay gets BM automatically. All text lives in `public/i18n.js`.

## Games

| Game | How to play |
|---|---|
| ⚡ Turbo Tap | Mash the button. First to 60 taps wins. |
| 🎯 Steady… GO! | Wait for green, then tap first. Tapping early knocks you out of the round. 5 rounds. |
| ☄️ Meteor Dodge | Steer with the joystick. Last one alive wins. |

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

1. Add an entry to `public/games/games.json`.
2. Create `public/games/<id>/screen.html` and `controller.html`, and load `/i18n.js` then `/sdk.js` in both. Add the game's text to `public/i18n.js` and show it with `t('key')`.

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

The test opens a TV and two phones, plays a full round of Turbo Tap, and checks that the other two games start.
