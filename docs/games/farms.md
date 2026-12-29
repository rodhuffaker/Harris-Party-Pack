# Game of Farms

*Part of the [Harris Party Pack](../../README.md).*

A roll-and-move farm game for the big screen, with **phones as your farm office**. One lap of the board is one farm year. Bring in the harvests, pay the bills, buy more land, cattle and machines with a bank loan, and be the first to grow your farm to the goal. It's an original game in the spirit of the classic farming board games: its own board, cards, numbers and art.

## Joining

Pick **Game of Farms** on the home screen and press **Play**. Phones scan the QR code in the lobby, type a name and tap **Join**. **2 to 6 farmers**; **+ Add a CPU farmer** fills empty seats (at least one farmer has to be on a phone). The lobby also sets the **goal**: $75k (quick), $150k (standard) or $250k (long).

The first phone in the list is the host (the crown) and can start from their phone; the TV has a **Start** button too. A phone that joins a full lobby takes a CPU's seat.

**Coming back:** a phone that drops rejoins its own farm. A phone that joins after the game has started is asked **"Are you one of these?"** and can pick up a farm whose phone is gone, or take over a CPU's farm. The game never waits for a missing phone: if it's that farmer's turn, the TV waits 12 seconds and then rolls and ends the turn for them (it never buys anything on their behalf).

## The TV and your phone

The TV shows the board in 3D: the 52 weeks around the edge (12 a side, with a corner between the seasons), and in the middle a valley laid out like a classic farm board: six farm parcels between a winding river and two dirt roads, wooded grazing ridges down the west side and along the north and south, and the game's sign in the south-east corner. Each farmer gets a parcel, fenced in their color, with a farmhouse, a wind pump and their name on a sign. A farm grows as you buy: rows of wheat and corn that bow in the breeze, baled hay, apple orchards, cattle that wander and graze, a tractor and a harvester by the house. Two windmills turn up on the ridges (the one on Rickety Ridge leans), rabbits look out of their holes in The Burrows, ducks swim on the river, and past the board the countryside runs on, with barns, fields and sheep. Every turn starts in a **bird's eye view** of the whole board, and the die is rolled there. Then the picture cuts straight to the truck and stays with it until it stops, cuts to a farm for each harvest, purchase and bit of weather (New Year gets fireworks), and cuts back to the bird's eye view.

Your phone is the remote: your money, your farm, your Deal cards and the bank. Nothing on the phone shows the board. It is laid out like the [Settlers](settlers.md) phone, in the farm's colors:

- **Always at the top:** your name and the date, whose turn it is, the last roll as a small die, and the **?**. Under that, the five things you grow as cards (acres, or head of cattle), then your cash, your loan and what your farm is worth. Only the middle of the screen changes.
- **The die** comes up by itself when your turn starts (and again for a harvest), in a tray that fills the middle. Shake it, then **flick it up off the top of your phone**: it flies onto the TV and tumbles to a stop (how hard and which way you flick decides its flight; the number is decided fairly first). **Or tap to roll** does it for you. Its dots are the color of the farmer whose turn it is, on the phone and on the board. Over the tray are **Deals**, **Trade** and **Bank**, for before you roll (their back button returns to the die), and **More**, which shows all the buttons.
- **The buttons:** **Deals**, **Trade**, **Bank**, **My farm**, **Everyone** and **Payouts**, each with a picture of the real 3D models. **End turn** is at the bottom. Off your turn you can still open everything but Trade.
- **Deals** shows your Deal cards two to a row. Tap one to read it, pay for it, or throw it away. The ridges in the **Bank** open the same way.
- **Payouts** is the payout chart: what each crop pays for every number on the die, side by side or for 10 to 60 acres, with your own acres marked.
- **Look around** (on your turn, between moves) turns the middle into a touchpad for the TV's camera, with the same gestures as Settlers: one finger turns the board, two slide and zoom it, a double tap tilts it. **Done** puts the pad away.

**The crops follow each farmer's year.** All winter the wheat and corn fields are stubble. When a truck reaches or passes **Spring Planting**, and has stopped, tractors with seeders plant that farm; the crops then grow with every week the truck drives. Orchards blossom, then have cherries, then apples. At a harvest, after the roll for it, the crop is brought in: combines cut the wheat and corn and fill a grain wagon, the hay is mown and drops out of a baler in round bales (and grows back for the next cutting), the fruit is shaken down into crates, and calves walk up into a cattle trailer. Then a card says how much it paid. A farmer's own tractor or harvester does the work; a farmer without one sees a hired one.

A screen that can't draw 3D (or the TV page opened with `?flat`) gets a flat board instead, with the same game.

## On a tablet in the middle of the table

**Playing on: TV / Tablet** in the lobby (also in **Settings**, mid-game too) is remembered on that screen. TV is the default. **Tablet** is for a tablet lying face up with the players round it, as in [Settlers](settlers.md):

- **Everyone has an edge.** In the lobby each farmer's name sits on an edge of the screen: drag it to where they sit. In the game their money and farm are shown there, facing them (a name can still be dragged to another edge). Turns go clockwise round the table, starting with whoever joined first.
- **The board comes to whoever's turn it is**, in one glide: its front turns to their edge and the view leans toward them. The cards, the roll, the drive and every close-up face them too, and the end screen faces the winner.
- **Settings > On a tablet, turn the board to each player.** Off: the board stays the way it lies, and fingers can't turn it either.
- **Settings > On a tablet, tilt the board toward each player.** Off: everything is seen from straight above.
- **Fingers move the board** between moves: one finger turns it, two slide and zoom it, a double tap goes between tilted and straight above (the same switch as the one in Settings). Every turn, and every roll, starts with the whole board again. The phones have no Look around button.

How it works: `js/tabletop.js` has the math (who sits where, which way the board lies, the view that shows it all). Between moves the camera is Settlers' own (`js/rig.js` and `js/view/camera.js` there, given Farms' board to fit), on a TV too, where a phone moves it through Settlers' `pad/touch.js`. Every other shot is the TV's, turned to the player by `film()` and `TABLETOP.roll` in `js/view3d.js`. `face(seat)` in `js/tv.js` turns the cards and the camera to a farmer. A screen that can't draw 3D shows the flat board the TV way. Tests: `test/farms/tabletop.test.js`.

## Sound and settings

- **Sound effects** for the die, the truck driving, cards, money, cattle, weather, crops coming in and the end of the game, with quiet birdsong behind them. They're recordings, and the short tunes are played on a banjo and a small string band.
- **Music:** one tune plays quietly over and over, and gets softer under a jingle. Pick it in Settings from nine: slow guitar and banjo pieces first, then the livelier banjo tunes.
- The buttons sit in the top-right corner during a game too, as small icons: All games, How to play and **Settings**. Settings has **Music**, the tune, **Sound effects** and the **volume** first, then **Leave this game** and **All games** (each asks for a second press), then TV or tablet. Each is remembered on that screen. With no mouse or touch at the TV, the first phone's remote opens Settings.

## A turn

1. **Before you roll** you can buy a Deal, borrow or pay back (on your phone).
2. **Roll** on your phone. Your truck drives along the road that many squares on the TV (one die, so 1 to 6). Each square is one week; a lap is 52 weeks.
3. **Harvests pay when you land on them.** A harvest season is a run of weeks with a colored band. The first time each year you land on any of its weeks, it pays you, if you grow that crop (once per season, however many of its weeks you stop on). Drive over it without stopping and you miss it. **You roll again** for how good the harvest is: the number, times every field (or head of cattle) you own, times any bonus from an Almanac card. The board and your phone show what each number would pay before you roll. Then you draw a **Bill**. Until you've rolled there's nothing else to do (no buying or trading in between).
4. **Where you land:** an **Almanac** square draws a luck card, a **Deal** square gives you a Deal card, and the other squares say what they do.
5. **End turn** on your phone (you can still buy a Deal first).

## Trading

On your turn, before or after you roll, **Trade** on your phone makes an offer to one other farmer. What you give and what you get lie on a table: tap your own cards at the top to give them, tap what you want under the table, and tap a card on the table to take it back (hold to go faster). Each side can put in **cash, land, cattle, machines, Deal cards and rented ridges**, and both have to give something. Loans can't be traded, nobody can end up with two of the same machine, and a ridge's new renter pays its rent from the next New Year.

- The other farmer's phone opens the offer: **Accept**, **Counter-offer** (change anything and send it back) or **No thanks**. The board shows the offer while it's open.
- Rolling or ending your turn takes the offer back, so nobody ever has to wait for an answer.
- You can't see another farmer's Deal cards. They can add one with a counter-offer.
- **CPU farmers** pay what land, cattle and machines are worth and want about 20% more than that for their own land and machines (10% for cattle). If you're a little short they name their price once. They keep $3,000 cash, never agree to a trade that hands somebody the win, and don't start trades themselves.

## The tutorial and the playbook

They work as in [Settlers](settlers.md#the-tutorial-and-the-playbook), with Farms' own words.

- **The ? button** at the top right of every phone opens the **playbook**: all the rules by category, with **About right now** for whatever that player is doing.
- **The tutorial** is a small box on the phone that explains each thing the first time it matters to that player and lights up its button. It's off until someone switches it on: in **Settings > Game of Farms tutorial** for every phone (turns and harvests, buying and the bank, machines and cattle, trading, or everything), or on a single phone in the lobby and behind the ?.
- Changing a rule means changing its page and step in `js/playbook.js` too; its header describes the format. Nothing there may mention a tablet or a TV (a test checks). Tests: `test/farms/playbook.test.js`.

## The board (one year)

| | Square | |
|---|---|---|
| New Year | Collect $5,000 from your winter job, pay 10% interest on your loan (on passing too) | |
| Deal squares | Early January, Late February, Late April, Late June, Late November | Take a Deal card |
| Almanac squares | Early February, Late March, Early May, Late July, Late September, Early December | Draw a luck card |
| Corners | New Year (wages, interest) · Spring Planting (next wheat and corn ×1½) · Fourth of July ($1,000) · Harvest Moon ($500 and a Deal card) | |
| Harvest seasons | Hay: May wk 4 to June wk 2, July wk 1 to 3, September, October wk 3 to 4 · Cherries: June wk 3 to 4 · Wheat: July wk 4 to August · Cattle sale: October wk 1 to 2 · Apples: November wk 1 to 3 · Corn: November wk 4 to December wk 3 | |
| Jumps | May wk 1 sends you ahead to the first hay cutting; November wk 2 sends you ahead to the corn harvest | |

## Money

- **Start:** 10 acres of hay, 10 acres of wheat, $5,000 cash and a $5,000 loan (worth $25,000).
- **Deals** stay on your phone until you buy them (on your turn) or throw them away (any time). Pay the whole price in **cash**, or as little as **20% down** with the rest on your loan. The bank lends up to **$50,000**; if that doesn't cover the rest, you put in more cash.
- **Planting time:** a deal with land in it (hay, wheat, corn, orchard) can only be bought while your truck is between New Year and the **Spring Planting** corner (standing on the corner counts). Machines and cattle can be bought all year. Trading land that's already planted isn't limited.
- **Net worth** = cash + land, cattle and machines at their value − loan. The richest farm past the goal **with no loan** wins as soon as it gets there. Nobody can win while they owe the bank.
- **Can't pay a bill?** The bank lends what it can, then you sell to the bank at **half price** (cattle first, then hay, machines, wheat, corn, orchard). If there's nothing left, the bank carries the debt.
- **Machines:** without a tractor you hire one for each hay cutting ($300 a field); without a harvester you hire one for wheat and corn ($600 a field). The money goes to the closest farmer who owns that machine (their truck's distance round the board, either way; a tie goes to whoever plays next), or to the bank if nobody does.
- **Cattle** need grazing: each 10 acres of hay feeds 20 head, and each ridge you rent feeds more. When you get snowed in (January) or hit a heat wave (July), every head you can't feed costs $100.
- **Ridges** (rent them on the phone's Bank screen, on your turn): The Burrows 20 head for $2,000 a year, Rickety Ridge 30 for $3,000, Knobby Downs 40 for $4,000, South Slope 50 for $5,000. One farmer per ridge; you pay when you take it and again every New Year; give it back any time on your turn. Rented, not owned, so it doesn't count in net worth. All four start the game as forest. The first time anybody rents one, the trees come down one after another and grass comes up; then your flag goes up and your cattle graze there. It stays pasture for the rest of the game, whoever has it.

| Crop | Worth | Harvest per field (die 1 to 6) |
|---|---|---|
| Hay (4 cuttings) | $10,000 | $300 to $1,700 |
| Wheat | $15,000 | $2,000 to $8,000 |
| Corn | $20,000 | $2,500 to $10,500 |
| Orchard (cherries and apples, each) | $25,000 | $1,000 to $7,500 |
| Cattle (per head) | $500 | $60 to $300 |

## Changing the game

- `web/games/farms/js/cards.js` has the board squares and all three decks (Bills, Almanac, Deals), with the card text. Each card's effect is a few fields (see the top of the file).
- `web/games/farms/js/view/grazing.js` fells a ridge's forest and grows its grass (the timing is at the top); `land.js` there has each ridge's outline and hills. The axe and the crash are played by `js/sounds.js`.
- `web/games/farms/js/rules.js` has the prices, harvest tables, planting time (`PLANT_BY`), hire fees, wages, interest, loan limit and goals.
- `web/games/farms/js/cpu.js` has what a CPU thinks things are worth in a trade (`worthTo`).
- `test/farms/` checks the rules and plays hundreds of CPU games to make sure every goal ends in a sensible number of years. Run `node --test test/*/*.test.js` after changing numbers.

- `web/games/farms/js/view/land.js` has where everything in the valley lies (parcels, river, roads, ridges). `test/farms/scenery.test.js` checks that the layout stays put.
- `web/games/farms/js/view/season.js` says how each crop looks in each week (tested in `test/farms/season.test.js`), `farmyard.js` draws it and `fieldwork.js` plays the planting and the harvests. The seeder, baler, mower, wagon, trailer, seedlings, hay and fruit are Blender models: change `tools/farms/scenery/harvest.py` and run it again.
- The cows, corn, farmhouse, machines and trucks are Blender models: change `tools/farms/scenery/farm.py` and run it again (`pip install bpy`). The wheat, trees, bales, barn, windmill, sheep and rocks are Settlers' own models, loaded from that game's folder, so changing them there changes them here too.

- The pictures on the phone (`pad/pics/`) are taken of those models by `node tools/farms/phone-pictures.js`; run it again after changing a model or the farmers' colors.
- The sound effects and the music are put together by `tools/farms/sounds/build.py`, from the free recordings listed in `web/games/farms/sounds/CREDITS.md`. A new sound goes there and in `TAKES` at the top of `js/sounds.js`; `test/farms/sounds.test.js` checks that they match.

Open the TV page with `?fast=10` to speed every animation up ten times. A screen that can't keep up is given less to draw, step by step (a softer picture, then no distant trees and barns, then no shadows); `?fine` turns that off.

## Files

```
web/games/farms/
  index.html       the TV: lobby, board, farms, end screen
  js/cards.js      the board and the cards
  js/rules.js      the rules (no screen; tested in test/farms/)
  js/cpu.js        the CPU farmer
  js/playbook.js   the playbook's pages and the tutorial's steps
  js/tutor.js      which tutorial step a phone shows (no DOM)
  js/art.js        the little crop, cattle and machine pictures
  js/songs.js      which music plays when (the recordings are in music/)
  js/sounds.js     the sound effects (the recordings are in sounds/, with who made them)
  js/tv.js         the TV: runs the game and plays each turn out
  js/view3d.js     the 3D board: the squares, trucks, the die, effects and the camera
  js/view/         the scenery: land.js (the layout), valley.js, water.js, country.js (outside
                   the board), farmyard.js (one farm), season.js (the crops' year), fieldwork.js
                   (planting and harvests), herd.js (cattle), paint.js (textures),
                   models.js, models/farm.js and models/harvest.js (the Blender models)
  js/tabletop.js   the tablet lying flat: edges, turning and fitting the board (tested)
  js/shots.js      where the camera goes for the bird's eye view (tested)
  js/dicepath.js   the die's flight (shared idea with Settlers)
  js/vendor/       three.js
  pad/             the phone page (pad.js, pad.css: the layout follows settlers/pad/); trade.js and
                   trade.css are the trading table, payouts.js the payout chart, pics.js the
                   pictures in pics/; book.js and book.css are the ? button, the playbook and
                   the tutorial box
```
