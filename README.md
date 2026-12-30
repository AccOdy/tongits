<h1 align="center">♠ Tongits ♥</h1>

<p align="center"><img src="tongits-web/public/cards/0-0.webp" width="70" alt="A♠"> <img src="tongits-web/public/cards/1-12.webp" width="70" alt="K♥"> <img src="tongits-web/public/cards/2-11.webp" width="70" alt="Q♦"> <img src="tongits-web/public/cards/3-10.webp" width="70" alt="J♣"> <img src="tongits-web/public/cards/0-9.webp" width="70" alt="10♠"></p>

A Filipino card game for 2 to 5 players. Play against bots or with friends.

## Goal

Get rid of all your cards (**Tongits!**), or end with the **fewest points**.

## Start a game

| Button | What it does |
|---|---|
| **Play vs bots** | Play right away, offline bots |
| **Create room with friends** | Get a room code. Tap **Share invite link** and send it |
| **Join as player** | Type your friend's code |
| **Join as spectator** | Just watch |

Type your name first if you're playing with friends.

## Cards you get

The player who goes first gets **13 cards**, everyone else gets **12**. With 4 or 5 players, two decks are used.

## Melds (bahay)

A meld is 3 or more cards that belong together.

| Meld | Example |
|---|---|
| ✅ **Set:** same rank | <img src="tongits-web/public/cards/0-7.webp" width="60" alt="8♠"> <img src="tongits-web/public/cards/1-7.webp" width="60" alt="8♥"> <img src="tongits-web/public/cards/2-7.webp" width="60" alt="8♦"> |
| ✅ **Run:** same suit, in order | <img src="tongits-web/public/cards/1-3.webp" width="60" alt="4♥"> <img src="tongits-web/public/cards/1-4.webp" width="60" alt="5♥"> <img src="tongits-web/public/cards/1-5.webp" width="60" alt="6♥"> |
| ❌ Mixed suits is not a run | <img src="tongits-web/public/cards/0-3.webp" width="60" alt="4♠"> <img src="tongits-web/public/cards/1-4.webp" width="60" alt="5♥"> <img src="tongits-web/public/cards/2-5.webp" width="60" alt="6♦"> |
| ❌ Ace is only low | <img src="tongits-web/public/cards/3-11.webp" width="60" alt="Q♣"> <img src="tongits-web/public/cards/3-12.webp" width="60" alt="K♣"> <img src="tongits-web/public/cards/3-0.webp" width="60" alt="A♣"> |

## Your turn

```mermaid
flowchart LR
    A["1. DRAW<br>deck or discard"] --> B["2. DROP<br>melds (optional)"] --> C["3. SAPAW<br>(optional)"] --> D["4. DUMP<br>one card"]
```

- You can only take the discard if it makes a meld with your cards.
- The first player skips the draw on the first turn.

## Sapaw

Add your card to any meld on the table, yours or someone else's.

| Meld on the table | Your card | Result |
|---|---|---|
| <img src="tongits-web/public/cards/2-4.webp" width="45" alt="5♦"> <img src="tongits-web/public/cards/2-5.webp" width="45" alt="6♦"> <img src="tongits-web/public/cards/2-6.webp" width="45" alt="7♦"> | <img src="tongits-web/public/cards/2-7.webp" width="45" alt="8♦"> | <img src="tongits-web/public/cards/2-4.webp" width="45" alt="5♦"> <img src="tongits-web/public/cards/2-5.webp" width="45" alt="6♦"> <img src="tongits-web/public/cards/2-6.webp" width="45" alt="7♦"> <img src="tongits-web/public/cards/2-7.webp" width="45" alt="8♦"> |

## Points

Only cards that are **not** part of a meld count. Lower is better.

| <img src="tongits-web/public/cards/0-0.webp" width="50" alt="A♠"> | <img src="tongits-web/public/cards/1-4.webp" width="50" alt="5♥"> | <img src="tongits-web/public/cards/2-8.webp" width="50" alt="9♦"> | <img src="tongits-web/public/cards/3-9.webp" width="50" alt="10♣"> | <img src="tongits-web/public/cards/0-10.webp" width="50" alt="J♠"> | <img src="tongits-web/public/cards/1-11.webp" width="50" alt="Q♥"> | <img src="tongits-web/public/cards/2-12.webp" width="50" alt="K♦"> |
|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| **1** | **5** | **9** | **10** | **10** | **10** | **10** |

## How a round ends

| Way | What happens |
|---|---|
| **Tongits** | Someone runs out of cards and wins |
| **Fight** | Someone calls it, and the lowest points wins |
| **Deck runs out** | After the last dump, the lowest points wins |

### Fight rules

- Call it **at the start of your turn**, before drawing.
- You need at least one meld on the table.
- You can't call it if someone added to your meld since your last turn.
- Others choose **Challenge** or **Fold** within 10 seconds.
- No meld on the table means you're **sunog** (burned) and can't challenge.
- If points are tied, the challenger beats the caller.

## The screen

```
+----------------------------------+
|  <   settings   help   room code |
|  1  OTHER PLAYERS                |
|                                  |
|  2     [ DECK ]  [ DISCARD ]     |
|                                  |
|  3  YOUR MELDS                   |
|  4  YOUR HAND                    |
|  5  [ BUTTONS ]                  |
+----------------------------------+
```

1. **Other players:** their cards and melds
2. **Deck and discard pile:** tap to draw or take
3. **Your melds:** drag cards here to drop them
4. **Your hand:** tap to select, drag to move. **Green glow** means the card can be used
5. **Buttons:** the actions you can do right now

## Keyboard (PC)

| Key | Action | Key | Action |
|---|---|---|---|
| D | Draw | G | Group |
| T | Take discard | A | Auto Meld |
| M | Drop meld | S | Sort |
| X | Dump | N | Next round |
| F | Fight | Esc | Clear selection |

---

## Put it online (Vercel)

    npm i -g vercel
    vercel --prod

Run these inside the `tongits-web` folder. If you import from GitHub instead, set **Root Directory** to `tongits-web`. To test on your computer first:

    python3 -m http.server 8000 -d public
