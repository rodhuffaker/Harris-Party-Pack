# Westbound

*A game of its own inside [Settlers](settlers.md): open Settlers, and pick **Westbound** next to **Game** in the lobby.*

A railroad race on a 3D map of the United States, for 2 to 4 players, or up to 6 on the Expansion map (computer players can fill seats). Send settlers west to found real cities, connect them with track, and be the first to deliver all your goods by train. The screen lies on the table (or hangs on the wall as a TV) and each phone is a hand of cards.

It is modeled on the board game *Settlers of America: Trails to Rails*, with its own name, map and art. It uses the same board mechanics as [Settlers](settlers.md): painted-wood pieces dropped on glowing spots, dice flicked off the phone, the trading table, two camera views, and TV mode.

## Rules

- **Goal.** Deliver all your goods: 8 with four or more players, 10 with two or three. A quick game, picked in the lobby, is 5.
- **Start.** *Placed for you* (the lobby's default) is the rulebook's suggested start: everyone has three cities, a rail, a train and three cards, and the numbers are in set places. Which of the sets each player gets is random. With *Choose your own*, each player places a city on one of the eastern spots, in turn order, then backwards, then in turn order again. The third city pays a card from each tile it touches. Then, backwards, each player lays a rail beside one of their cities, and their first train starts there. Everyone has 3 gold. There are always 12 cities at the start (18 on the Expansion map); those left over belong to nobody, and anyone can deliver there.
- **The lobby’s options** stay as you left them for the next game; **Defaults** puts them back to the usual. The Expansion map isn’t remembered if only a fifth player brought it in.
- **Roll.** Each tile showing the number pays 1 card to each city on it. A roll that pays you nothing gives you 1 gold.
- **Then trade, build and move**, in any order, as often as you can pay. Players may also give each other cards for nothing.
- **Then everyone else builds.** Each other player in order may build and buy cards, but not trade, move, deliver or play cards. Someone who can't pay for anything is passed over, and someone who does nothing for 30 seconds too.

| | Cost |
| --- | --- |
| Rail | lumber, ore |
| Settler | cattle, grain, lumber |
| Train | ore, lumber, coal |
| Development card | cattle, coal |

- **Settlers** go up to 3 corners on 1 grain. Stopping on an open city spot founds the city, frees 1 more good for you to deliver, and pays the gold shown on the spot.
- **The numbers move west.** Twelve of the numbers (four each of 9, 10 and 11; six each on the Expansion map) are dealt at random (or as the suggested start has them). When a city is founded next to a tile with no number, the easternmost of them moves there, and the tile it leaves stops paying.
- **Rails** continue your own track or start at one of your cities, one to a side. A rail laid on a side marked with a train track brings the next one beside it for free. When rails first connect two cities, their owners earn 1 gold for each rail on the way.
- **Trains** start at one of your cities, beside a rail of yours. With both of yours out, pay again to move one to another city. They go up to 3 corners on 1 coal, on anyone's rails. Each train pays 1 gold a turn to every other player whose rails it uses.
- **Deliveries** happen by themselves: a train that reaches another player's city (or nobody's) leaves a good there if it has one. A city takes one good.
- **A 7** pays nobody. Anyone with more than 7 cards gives back half (gold doesn't count), and the roller moves the outlaw to another tile with a number and takes a card. As in Settlers, the face-down cards are laid out before the tap, and the stolen card flies between the phones (Settlers' `pad/stolen.js`).
- **The bank** takes 3 of a kind for 1 card or 1 gold, or 2 gold for 1 card twice a turn. It has 19 cards of each resource (24 on the Expansion map).
- **24 Development cards.** One a turn, before or after the roll, not on the turn it was bought. Used cards are shuffled into a new deck when it runs out.

| Card | How many | What it does |
| --- | --- | --- |
| Cavalry | 6 | Move the outlaw, take 2 gold, steal 1 card |
| Engineer | 4 | Lay 2 rails for free |
| Right of Way | 4 | A train goes up to 5 corners for free and pays no gold to anyone |
| Mineral Rights | 3 | Take any 2 resource cards |
| Cattle Drive | 3 | Give 1 cattle, take 5 gold |
| Scout | 2 | A settler goes up to 5 corners for free, or take 3 gold |
| Native Support | 2 | Choose the dice result instead of rolling |

Playing a Scout (for the move) or a Right of Way opens the phone's Move screen: the first settler or train its player moves that turn gets the free steps. Played before the roll, the screen opens once the dice are settled.

### The Expansion map

For 5 and 6 players: the same United States cut into smaller tiles, so 103 fit instead of 69, with 69 cities instead of 45. The rules are the same. The lobby's **Map** row picks it. It works with any number of players, and a fifth player at the table brings it in by itself.

| | Original | Expansion |
| --- | --- | --- |
| Players | 2 to 4 | 2 to 6 |
| Tiles | 69 | 103 |
| Cities (to start in) | 45 (21) | 69 (32) |
| Cities at the start | 12 | 18 |
| Numbers that move west | 12 | 18 |
| Train tracks | 21 | 30 |
| Bank, of each resource | 19 | 24 |
| Development cards | 24 | 32 |

Every city of the original is on it, and each tile grows what the original board grows there. The layout, the 24 new cities and the six sets of *Placed for you* are ours, since the board game has no such map. The sets were balanced by playing computer games.

### What differs from the board game

The rules and cards follow the [official rulebook](https://www.catan.com/sites/default/files/2021-06/catan_soa_rules_eng_180705_0.pdf) (the cards' words are in its picture on page 2). The map has the original board's layout: its tiles, printed numbers, cities, gold and train tracks were read off the picture of the board on the rulebook's first page, and checked against the back of the box. The art is our own. Five city names in the Rockies and Arizona (Helena, Billings, Pocatello, Casper and Flagstaff) are too small to read for certain in either picture, so those are best readings.

Both of the rulebook's starts are here: the suggested one, and the variable one from its appendix.

This game's own additions:

- two players (the board game is for 3 or 4), the quick game, and the Expansion map for 5 and 6;
- deliveries that happen by themselves;
- trains stand on corners instead of rails, and any number may share one;
- when players choose their own start, the cities that belong to nobody are placed at random;
- when the last open spot is taken everyone gets the rest of their goods, and a player with all their goods may bring a second one to a city once every city has one, so a game always ends.

## The screen

- **Two views,** straight above and tilted; double-tap switches. One finger moves the map, two fingers also zoom. **The map never turns**: north stays where it is, and there is no rotation setting. The tilted view and the city names face the player whose turn it is.
- A name strip under each city shows its owner's color and a small crate for each good delivered there. Open spots show the gold waiting on them.
- **Building several:** with the cards for more than one rail, train or settler, tap as many spots as you like and one Confirm builds them all (`js/plan.js` in Settlers). Free rails beside a train track count along.
- **Moving:** press Move on the phone, pick the train or settler, tap one of the glowing corners, Confirm. The phone shows the coal, grain and gold it will cost.
- **On a TV** (Settings, Playing on): the phone is a touchpad. Slide a thumb to steer the piece and press Place. With cards for more of the same piece, place several and press Confirm.
- **Cutscenes** (the outlaw, each new city, the win) can be skipped with a tap, or from the phone on a TV.
- **Graphics quality: Low** plants less scenery on every tile.
- Leaving, coming back, computer takeover and resuming a saved game work as in Settlers.

## The tutorial and the playbook

They work as in [Settlers](settlers.md#the-tutorial-and-the-playbook), with Westbound's own words.

- **The ? button** at the top right of every phone opens the **playbook**: all the rules above by category, with **About right now** for whatever that player is doing.
- **The tutorial** is a small box on the phone that explains each thing the first time it matters to that player and lights up its button. It's off until someone switches it on: in **Settings > Westbound tutorial** for everyone (Everything, or *Turns and building*, *Settlers, rails and trains* and *Trading and cards* on their own), or on a player's own phone, in the lobby or behind the ?.
- Changing a rule means changing its page and step in `js/playbook.js` too; its header describes the format. Nothing there may mention a tablet or a TV (a test checks).

## Files

The game has its own folder and doesn't load the island's rules or board. The two lobbies share only `web/games/settlers/js/editions.js`, which draws the **Game** choice; the pack's shelf (`web/games/games.js`) lists Settlers alone.

```
web/games/westbound/
  index.html, css/tablet.css   the shared screen
  js/tablet.js                 connects the referee to the 3D view and the phones
                              (phones wait until busy() is over: see "Phones wait for the board" in settlers.md)
  js/table.js                  the referee: seats, turns, CPUs, timers, reconnects (no DOM)
  js/rules.js, js/cpu.js       the rules and the computer player (no DOM)
  js/playbook.js               the playbook's pages and the tutorial's steps
  js/tutor.js                  which tutorial step a phone shows (no DOM)
  js/usa.js                    both maps: tiles, numbers, city spots, train tracks, coasts and borders. Made by tools/westbound/map.js
  js/board.js                  each map (`BOARD.of(state.board)`) as a graph of tiles, corners and edges, and where the numbers go
  js/railcards.js, css/cards.css   the Development cards' art, words and look
  js/buildart.js               the pictures on the phone's tiles
  js/songs.js                  the music
  js/view/map.js               the painted country, the tiles, city names, number tokens, glowing spots
  js/view/tiles.js, models.js, made.js   the scenery on each kind of tile
  js/view/shapes.js, pieces.js   the wooden pieces, and how they land and travel
  js/view/cutscene.js, bits.js, mood.js, sparks.js   the cutscenes
  js/view/overlay.js           name tags, banners and offers over the map
  js/rig.js, js/view/camera.js, remote.js, js/aim.js   the views, and steering from a phone on a TV
  sounds/                      see CREDITS.md there
  pad/                         the phone page; book.js there draws the ? button, the playbook and the tutorial box, with Settlers' pad/book.css; a stolen card is Settlers' pad/stolen.js, and giving back half on a 7 its pad/cardpick.js
```

- The cities are in `tools/westbound/cities.js`; the tiles, numbers and train tracks are at the top of `tools/westbound/map.js`, which also bends public-domain coasts and state lines (Natural Earth and Census) to fit under them. Its first lines say how to run it. The Expansion map is `BIG` in `map.js` and `big` in `cities.js`; it uses the same outlines, 17/14 as big in tiles, and the camera stands back by as much. The suggested starts are `STARTS` in `js/board.js`, and what comes with each map (players, bank, deck) is `SIZE` in `js/rules.js`.
- After changing a piece's shape or the player colors, run `node tools/westbound/piece-pictures.js` (needs Playwright).
- `tools/westbound/sounds.sh` makes the train and wagon sounds (needs ffmpeg).

Run the tests with `node --test test/westbound/*.test.js`.
