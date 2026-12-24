# Ready-made openings: how the files are made

Nothing here is written from memory. `openings.py` only holds the list of openings (name, side, first moves).

1. `python crawl.py <work> <stockfish.exe> [id ...]` makes the lines, one file per opening in `<work>/raw`.
   - Your moves: what masters play (Lichess masters explorer, since 2010) if the engine agrees (at most 0.35 worse than the best move, 0.70 in a gambit).
   - Replies: the ones masters play, plus the ones amateurs play a lot (`book/*.json`), so common mistakes have an answer and three more moves that show how they are punished.
   - There is no limit of lines per opening (there was one, about 50, and the owner did not want it). A reply is in if it comes up at least once every 400 games of the opening (`TH`) and masters play it 5% of the time there, or 3% with 40 games. Lines go to move 14-17, or until fewer than 10 master games are left.
   - A line that reaches a position of another one goes on with that one's main moves (`join` in `build.py`).
   - Everything asked is kept in `<work>/cache.db`. To redo an opening delete its file in `raw`; `big=1` in `openings.py` no longer does anything.
2. `<work>/wiki.json` holds the pages of the Wikibooks book "Chess Opening Theory": `{title:{rev,redir,t}}`, from its public API (`action=query&prop=revisions`). `notes.py` takes the first paragraphs of each page, word for word.
3. `python build.py <work> --report` writes `openings/index.json` and `openings/<id>.json`, and the notes in use in `<work>/used.json`.
4. `notes-es.json` is the Spanish of the notes, `{title:[revision, text]}`, translated one by one (the automatic translator was not good enough). If a page changes on Wikibooks its Spanish is not used until it is translated again: then the app shows the English. `notes-out.json` lists the pages that are wrong at the source: their notes are left out.

Test: `python dev/tests/t342openings.py <port> pc|phone|land es|en`.
