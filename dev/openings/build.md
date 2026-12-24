# Ready-made openings: how the files are made

Nothing here is written from memory. `openings.py` only holds the list of openings (name, side, first moves).

1. `python crawl.py <work> <stockfish.exe> [id ...]` makes the lines, one file per opening in `<work>/raw`.
   - Your moves: what masters play (Lichess masters explorer, since 2010) if the engine agrees (at most 0.35 worse than the best move, 0.70 in a gambit).
   - Replies: the ones masters play, plus the ones amateurs play a lot (`book/*.json`), so common mistakes have an answer.
   - Everything asked is kept in `<work>/cache.db`. To redo an opening delete its file in `raw`; `big=1` in `openings.py` asks for more lines.
2. `<work>/wiki.json` holds the pages of the Wikibooks book "Chess Opening Theory": `{title:{rev,redir,t}}`, from its public API (`action=query&prop=revisions`). `notes.py` takes the first paragraphs of each page, word for word.
3. `python build.py <work> --report` writes `openings/index.json` and `openings/<id>.json`, and the notes in use in `<work>/used.json`.
4. `notes-es.json` is the Spanish of the notes, `{title:[revision, text]}`, translated one by one (the automatic translator was not good enough). If a page changes on Wikibooks its Spanish is not used until it is translated again: then the app shows the English.

Test: `python dev/tests/t342openings.py <port> pc|phone|land es|en`.
