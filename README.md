# Tongits

![Tongits](docs/banner.png)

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

![Sets and runs](docs/melds.png)

## Your turn

![Draw, drop, sapaw, dump](docs/turn.png)

- You can only take the discard if it makes a meld with your cards.
- The first player skips the draw on the first turn.

## Sapaw

Add your card to any meld on the table, yours or someone else's.

![Sapaw example](docs/sapaw.png)

## Points

Only cards that are **not** part of a meld count. Lower is better.

![Card points](docs/points.png)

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

<img src="docs/screen.png" alt="Game screen with numbered parts" width="360">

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

Run these inside this folder. To test on your computer first:

    python3 -m http.server 8000 -d public
