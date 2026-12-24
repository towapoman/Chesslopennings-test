# Credits and licenses

Everything third-party in this app, and its license. All sounds are synthesized in code, except the "womp womp" when you lose. The app icon is the owner's own logo.

| What | Source | License | Where the license is |
|---|---|---|---|
| Chess rules | [chess.js](https://github.com/jhlywa/chess.js) 1.4.0, (c) Jeff Hlywa | BSD-2-Clause | `LICENSES/BSD-2-chess.js.txt`, also kept inline in `index.html` |
| Chess pieces | cburnett set by [Colin M.L. Burnett](https://en.wikipedia.org/wiki/User:Cburnett), as used by Lichess | GPLv2 or later | `LICENSES/GPL-2.0-cburnett-pieces.txt`. The SVGs are embedded unmodified in `index.html`, so the source is in that file. |
| Piece sets cubist, minimal, bauhaus, deco, cathedral, crystal (Glass), zombie, xmas, meat, words | Drawn for this app | Same as the app | `pieces/` |
| Engine | [Stockfish.js](https://github.com/nmrugg/stockfish.js) 19.0.2 lite single-threaded (npm `stockfish@19.0.2`), based on [Stockfish](https://github.com/official-stockfish/Stockfish) | GPLv3 | `engine/COPYING-stockfish.txt`. Unmodified. Corresponding source: https://github.com/nmrugg/stockfish.js and the npm package `stockfish@19.0.2`. |
| Translator of the notes (English to Spanish) | [bergamot-translator](https://github.com/browsermt/bergamot-translator) (npm `@browsermt/bergamot-translator@0.4.9`) and Mozilla's English-Spanish model for [Firefox Translations](https://github.com/mozilla/firefox-translations-models), in `tr/` | MPL-2.0 | https://www.mozilla.org/MPL/2.0/. Unmodified. |
| Flash font | Bangers, (c) The Bangers Project Authors (subset to the letters used) | SIL OFL 1.1 | `LICENSES/OFL-1.1-Bangers.txt` |
| Google sign-in and cloud sync | [Firebase JavaScript SDK](https://github.com/firebase/firebase-js-sdk) 13.5.1, loaded from Google's CDN | Apache-2.0 | https://www.apache.org/licenses/LICENSE-2.0 |
| "Womp womp" when you lose (`snd/womp.wav`) | [Womp Womp on Muted Cornet](https://freesound.org/people/Paloma.SSSS/sounds/841370/) by Paloma.SSSS, on Freesound. Only the silence at the end removed, volume | CC0 (public domain) | none needed |
| **TO REPLACE:** skull of the blunder mark (`img/blunder.png`) | Cut out of a picture sent by the owner; it looks like Apple's skull emoji | **None: probably copyrighted by Apple.** Provisional, on the owner's decision. Change it for a free one (for example Google Noto Emoji): same file name, nothing else to touch | none |
| Opening names | [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) | CC0 (public domain) | none needed |
| Move popularity numbers (Lichess) | Move counts from the [Lichess database](https://database.lichess.org/) June 2019 standard rated games, average rating 1600+ | CC0 (public domain) | none needed |
| Move popularity numbers (masters) | Move counts aggregated from [Stravix86/chess-mangrove-masters](https://github.com/Stravix86/chess-mangrove-masters), which is built from the [Lichess Elite Database](https://database.nikonoel.fr/) (from the CC0 Lichess database) and [PGN Mentor](https://www.pgnmentor.com/files.html) game collections | Only counts of which moves were played are used (facts, no game records or code). The source repo states no license. | none |
| Ready-made openings: the moves, how often they are played and the example games | [Lichess masters explorer](https://lichess.org/api#tag/Opening-Explorer), master games since 2010. Each line is checked with Lichess's saved evaluations or Stockfish 19 | Facts: moves, counts, names and years | none needed |
| Ready-made openings: the notes (`openings/*.json`) | [Chess Opening Theory](https://en.wikibooks.org/wiki/Chess_Opening_Theory), Wikibooks, by its contributors. Shortened. The Spanish text is a translation made for this app. Every note keeps its page and revision number | CC BY-SA 4.0, also for the translation | https://creativecommons.org/licenses/by-sa/4.0/ |
