# River Room Poker

A two-screen Texas Hold’em web app: one host display for the table and private phone controllers for up to six players. The Node server owns the deck, hole cards, turn clock, betting state, side pots, and hand evaluation. `room:state` contains only public information; `player:private` is sent directly to the matching player socket and holds that player's two cards.

## Run locally

1. Install Node.js 20 or newer.
2. In this folder, install dependencies:

   ```bash
   npm install
   ```

3. Start the Next.js and Socket.io server:

   ```bash
   npm run dev
   ```

4. On the host display, open [http://localhost:3000](http://localhost:3000), choose **Start a new table**, set Cash Game or Tournament and blinds, then create the room.
5. Players on the same network scan the QR code or open the displayed join link, enter a name and starting stack, then use their phone to act.

For phones to connect from another device, use the host computer's LAN address instead of `localhost` in the browser. The app uses in-memory rooms, so a server restart ends active rooms. Player refresh/reconnect works while that server process remains up; the room token is saved in local storage and reconnects the same seat and hand.

## Production

```bash
npm run build
npm start
```

Run one server instance for in-memory rooms. For deployment, use a persistent room store and Socket.io adapter before horizontal scaling. No poker evaluation data or opponent hole cards are sent before showdown.

## Event outline

- `room:create` → host creates a four-character room.
- `room:join` → join or restore a seat using the room code and local token.
- `host:resume`, `host:start`, `host:next` → host controls.
- `player:action` → current player submits fold/check/call/raise/all-in.
- `room:state` → public state broadcast to the room.
- `player:private` → the recipient's own hole cards and turn deadline, emitted to that socket only.

The evaluator in `server/poker.js` compares every five-card combination from each eligible player's seven cards. Pots are built from contribution levels so each side pot is awarded only among players eligible to win it; ties split chips with odd chips assigned in seat order.

## Data model and privacy boundary

A room keeps its deck and full player records only on the server. Each player record contains an opaque player ID, reconnect token, seat, stack, street bet, hand contribution, fold/all-in flags, and private `hole` cards. Public snapshots contain names, stacks, seat markers, bets, board cards, pot levels, current actor, and timer deadline; they never contain a deck or hole cards. A private snapshot is addressed to the player's socket and contains only their ID, their two hole cards, whether it is their turn, and the deadline. At showdown the host snapshot gains one player's revealed cards at a time, beginning with the last river aggressor or the first live seat left of the dealer when there was no river aggressor.

`player:action` accepts `{ code, action }`, where `action` is `{ type: 'fold' | 'check' | 'call' | 'raise' | 'allin', amount?: number }`. A raise amount is the player's total bet for the current street, not the incremental amount. The server validates the active turn, clamps payment to the player's stack, and applies the 30-second check/fold timeout. `room:state` is the broadcast public snapshot; `player:private` is a direct socket message.
