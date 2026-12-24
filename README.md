# Ultrabullet aim trainer

A free browser drill for ultrabullet chess. Pieces appear on the board with their target squares marked, and you drag (or click) each one there as fast as you can.

**Play it:** https://avichess.github.io/ultrabullet-aim-trainer/

![Ultrabullet aim trainer: a knight being dragged to its highlighted target square](preview.png)

## What it does

- **Modes:** 15, 30 or 60 second sprints, a 25-move race, endless practice, or your own time (1 to 3600 seconds) or move count (1 to 999).
- **Drills:** choose which pieces appear, have up to 5 colour-coded moves on the board at once, and make up to 5 moves in a row with the same piece.
- **Feel:** the same square hitboxes and drag threshold as the Lichess board, optional click-to-move, and two ways to handle a missed drag: the chess.com setting keeps the piece selected so you can click its target, and the Lichess setting lets go of it.
- **Targets:** a filled square, a ring, a dot, or coordinates only (such as `f4`, or `Bf4` when several moves are on the board).
- **Stats:** hits, mistakes, misclicks, skips, accuracy, average, fastest and slowest move, a breakdown for each piece, all-time stats, personal bests for each setup, and a history of recent tests.
- **Replays:** watch any recent sprint or race again, with your cursor's path, every grab, drop and misclick, at ¼× to 2× speed or frame by frame (with or without the cursor trail), and save it as a video. Replays of your 30 most recent runs are kept in your browser. Signed in with Lichess, you can share a replay as a link that anyone can open.
- **Account:** sign in with Lichess to sync your stats across devices and show your ratings, and link a chess.com account by username to show its ratings.
- **Looks:** light or dark mode, 20 piece sets, 5 boards including the Lichess wood board, 7 target colours, 7 cursor styles with an adjustable size, play as White, Black or both, and sounds.
- **Private:** no tracking. The page only contacts Lichess, chess.com or its stats server when you sign in, link an account, or share or open a replay link. Without signing in, your settings and stats stay in your own browser.

## Controls

Drag a piece to its target, or click the piece and then the square.

`R` restart · `S` skip · `Space` start or go again · `H` hide the panel

## Play offline

Download `index.html` and open it in any modern browser. Signing in and linking accounts need the website.

## Put it online with GitHub Pages

1. Create a **public** repository named `ultrabullet-aim-trainer`.
2. Upload the files: on a new, empty repository click **uploading an existing file** (later, use **Add file → Upload files**). Drag in every file and the `licenses` folder, then click **Commit changes**.
3. Open **Settings → Pages**. Under **Build and deployment**, set **Source** to **Deploy from a branch**, pick the `main` branch and the `/ (root)` folder, and click **Save**.
4. After a minute or two the site is live at https://avichess.github.io/ultrabullet-aim-trainer/.

To update the site later, upload the new `index.html` the same way.

If you use a different repository name or host, change the three `https://avichess.github.io/ultrabullet-aim-trainer/` addresses near the top of `index.html`. They tell Discord, Reddit and X where to find the preview image.

## Stats sync

When you sign in with Lichess, the page sends your stats to a small [Cloudflare Worker](worker/sync.js) with a D1 database. The Worker asks Lichess who the sign-in belongs to and keeps one record per Lichess account: personal bests, the last 100 tests, each device's all-time totals and the linked chess.com username. It never stores your Lichess sign-in token.

Shared replays are stored by the same Worker. Anyone with a replay's link can watch it, and the player who shared it can delete the link from the replay player. To change the Worker, edit `worker/sync.js` and paste it into the Worker's editor in the Cloudflare dashboard.

## Licence and credits

The trainer's own code is released under the [MIT licence](LICENSE).

`index.html` also contains third-party work that keeps its own licence: 20 piece sets and the wood board from the Lichess project, and the Barlow fonts. [CREDITS.md](CREDITS.md) lists every author and licence, and the `licenses` folder has the full texts. Ten of the piece sets may only be used non-commercially, so don't add ads or charge for access unless you remove them first.

This project is not affiliated with or endorsed by chess.com or Lichess. Their names are used only to describe how the two missed-drag settings behave.
