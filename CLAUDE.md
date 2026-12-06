# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Browser Sudoku game in plain HTML/CSS/JavaScript — no build step, no dependencies, no framework. UI text is in Spanish. Repo: https://github.com/andres26av/core91-sudoku. Deployed on Cloudflare Workers (static assets) via Workers Builds connected to the repo: `wrangler.jsonc` serves `public/` only, deploy command `npx wrangler deploy`, no build step. The game is served under the path `/sudoku`, so its files live in `public/sudoku/` (the Worker receives the full request path, and `/sudoku` is redirected to `/sudoku/` so the relative `css/` and `js/` URLs resolve). `public/_redirects` sends `/` to `/sudoku/` on workers.dev. `public/robots.txt` is served at `play.core91.dev/robots.txt` through its own route; every other path on `play.core91.dev` is not served by this Worker. Target URL: `play.core91.dev/sudoku` through a Worker route (`routes` in `wrangler.jsonc`, pattern `play.core91.dev/sudoku*`, zone `core91.dev`). The `core91.dev` zone is on Cloudflare; `play` needs a proxied DNS record (`AAAA play 100::`) for the route to receive traffic.

## Running and testing

- Run locally: open `public/sudoku/index.html` directly in a browser. The scripts are classic `<script>` tags (not ES modules) on purpose, so `file://` works; keep it that way unless a dev server is introduced.
- Optional local server matching production: `npx wrangler dev`. Validate the deploy config without publishing: `npx wrangler deploy --dry-run`.
- No test framework. `public/sudoku/js/sudoku.js` also exports via `module.exports`, so the logic can be checked from Node:
  ```
  node -e "const S=require('./public/sudoku/js/sudoku.js'); const {puzzle}=S.generate('master'); console.log(S.countSolutions(puzzle,2))"
  ```
  (must print `1` — every generated puzzle has a unique solution).
- Syntax check: `node --check public/sudoku/js/app.js`.

## Architecture

- `public/sudoku/js/sudoku.js`: pure logic, no DOM, exposed as `window.Sudoku` = `{ LEVELS, solve, countSolutions, generate }`. A board is a flat array of 81 ints (`index = row*9 + col`, `0` = empty). `solve` is a bitmask backtracking solver with a fewest-candidates heuristic; `generate(level)` fills a random full grid, then removes cells in random order while `countSolutions(puzzle, 2) === 1`, stopping at `LEVELS[level].clues`. Master may end a few clues above its target (~23–26) when no further removal keeps the solution unique.
- `public/sudoku/js/app.js`: one IIFE holding all UI state in a single `state` object (`puzzle` = givens, `solution`, `values` = current board, `selected`, `hover`, timer, mistakes). The 81 cells and 9 number-pad buttons are created once; the render functions (`renderCells`, `renderHighlight`, `renderPad`, `renderInfo`) only toggle classes and text and are re-run after every change.
  - Highlight focus is `hover ?? selected`: hovering a cell highlights its row, column and 3×3 box; when the pointer leaves the board, the selected cell's units stay highlighted.
  - The pad dims a number (`.done`) once it appears 9 times on the board, counting every occurrence, right or wrong, so the pad never reveals correctness.
  - "Señalar números erróneos" (`settings.showErrors`, saved in `localStorage` under `sudoku.settings`) controls whether errors and the mistake counter are shown. Mistakes are counted only while it is on. Reaching `MAX_MISTAKES` (3) ends the game with the lose overlay, which offers to restart the same board (`restart()`) or start a new game. With the option off there is no limit, because losing would reveal which entry was wrong.
- Light/dark theme: an inline script in the `<head>` of `index.html` sets `data-theme` on `<html>` before first paint, from `localStorage` key `sudoku.theme` (`'light'`/`'dark'`) or, if unset, `prefers-color-scheme`. `styles.css` overrides the `:root` color variables under `:root[data-theme="dark"]`; new colors must be variables defined in both blocks. The topbar button (`#btn-theme`, handled in `app.js`) flips the theme, saves it and updates `<meta name="theme-color">`. During the switch only, it adds `.theme-anim` to `<html>` for 400 ms, which fades colors (0.35 s, off under `prefers-reduced-motion`); the class is removed afterwards so the board's fast highlight transitions are not slowed down.
- `public/sudoku/index.html` holds the static shell: the start screen (level picker), the settings `<dialog>` and the win overlay. Overlays are toggled with the `hidden` attribute, which `public/sudoku/css/styles.css` forces with `[hidden]{display:none!important}` because `.overlay` sets `display:flex`. The same rule covers `dialog:not([open])`: the settings dialog shares `.card` (`display:flex`), which would otherwise override the browser's default hiding of a closed `<dialog>`.

## SEO and ads

- SEO lives in `public/sudoku/index.html`: title/description, canonical `https://play.core91.dev/sudoku/` (with trailing slash, the final URL after the redirect), Open Graph and Twitter tags, a `WebApplication` JSON-LD block, and the indexable "Cómo jugar" article below the game. When game rules or level clue counts change, update that article and `LEVELS` in `sudoku.js` together. `public/sudoku/sitemap.xml` lists the page; bump its `lastmod` on content changes. `og-image.png` (1200×630) was rendered from HTML with headless Chrome.
- AdSense publisher `ca-pub-3795049830508465` (account verified on `core91.dev`). `ads.txt` is served by the main `core91.dev` site, not by this repo.
- `public/sudoku/js/ads.js` loads Google AdSense only when `ADSENSE_CLIENT` is set. It fills the `[data-ad]` slots whose ID in `SLOTS` is set, and the slots stay `hidden` otherwise. The side slot is filled only at `min-width: 1100px`, the same breakpoint as `.ad-side` in the CSS (AdSense rejects zero-width slots). Ads must stay in these fixed slots, away from the board and number pad: no overlays or interstitials, to avoid accidental clicks under AdSense policy. `.ad` reserves height to prevent layout shift.
