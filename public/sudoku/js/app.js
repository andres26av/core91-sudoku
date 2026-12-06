/* Interfaz del juego: tablero, resaltado, teclado numérico, configuración y temporizador. */
(function () {
  'use strict';

  const { LEVELS, generate } = window.Sudoku;
  const SETTINGS_KEY = 'sudoku.settings';
  const THEME_KEY = 'sudoku.theme'; // también lo lee el script del <head>
  const MAX_MISTAKES = 3;

  const $ = (id) => document.getElementById(id);
  const boardEl = $('board');
  const padEl = $('pad');
  const startScreen = $('start-screen');
  const winScreen = $('win-screen');
  const loseScreen = $('lose-screen');
  const settingsDialog = $('settings-dialog');
  const optShowErrors = $('opt-show-errors');
  const timerEl = $('timer');
  const mistakesEl = $('mistakes');

  const state = {
    level: null,
    puzzle: null,    // números dados (0 = vacío)
    solution: null,
    values: null,    // estado actual del tablero
    selected: null,  // índice de la celda seleccionada
    hover: null,     // índice de la celda bajo el puntero
    mistakes: 0,
    seconds: 0,
    timerId: null,
    playing: false,
  };

  const settings = loadSettings();

  function loadSettings() {
    const defaults = { showErrors: true };
    try {
      return Object.assign(defaults, JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {});
    } catch (_) {
      return defaults;
    }
  }

  function saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (_) { /* sin almacenamiento */ }
  }

  const rowOf = (i) => (i / 9) | 0;
  const colOf = (i) => i % 9;
  const boxOf = (i) => Math.floor(rowOf(i) / 3) * 3 + Math.floor(colOf(i) / 3);

  /* ---------- Construcción del DOM ---------- */

  const cells = [];
  for (let i = 0; i < 81; i++) {
    const cell = document.createElement('div');
    cell.className = 'cell';
    cell.dataset.index = i;
    cell.setAttribute('role', 'gridcell');
    if (colOf(i) % 3 === 2 && colOf(i) < 8) cell.classList.add('box-right');
    if (rowOf(i) % 3 === 2 && rowOf(i) < 8) cell.classList.add('box-bottom');
    boardEl.appendChild(cell);
    cells.push(cell);
  }

  const padButtons = [];
  for (let n = 1; n <= 9; n++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pad-btn';
    btn.dataset.num = n;
    btn.innerHTML = `<span class="num">${n}</span><span class="left"></span>`;
    padEl.appendChild(btn);
    padButtons.push(btn);
  }

  /* ---------- Render ---------- */

  function isWrong(i) {
    return state.values[i] !== 0 && state.values[i] !== state.solution[i];
  }

  function renderCells() {
    for (let i = 0; i < 81; i++) {
      const cell = cells[i];
      const v = state.values[i];
      const given = state.puzzle[i] !== 0;
      cell.textContent = v || '';
      cell.classList.toggle('given', given);
      cell.classList.toggle('error', settings.showErrors && !given && isWrong(i));
    }
  }

  function renderHighlight() {
    const f = state.hover !== null ? state.hover : state.selected;
    const fv = f !== null ? state.values[f] : 0;
    for (let i = 0; i < 81; i++) {
      const cell = cells[i];
      const related = f !== null && i !== f &&
        (rowOf(i) === rowOf(f) || colOf(i) === colOf(f) || boxOf(i) === boxOf(f));
      cell.classList.toggle('hl', related);
      cell.classList.toggle('focus', i === f);
      cell.classList.toggle('selected', i === state.selected);
      cell.classList.toggle('same', fv !== 0 && i !== f && state.values[i] === fv);
    }
  }

  // Un número se oscurece cuando ya aparece 9 veces (uno por bloque).
  function renderPad() {
    const counts = new Array(10).fill(0);
    for (const v of state.values) counts[v]++;
    padButtons.forEach((btn, k) => {
      const n = k + 1;
      const left = Math.max(0, 9 - counts[n]);
      btn.classList.toggle('done', left === 0);
      btn.querySelector('.left').textContent = left || '';
    });
  }

  function renderInfo() {
    $('level-label').textContent = state.level ? LEVELS[state.level].name : '';
    mistakesEl.hidden = !settings.showErrors || !state.level;
    mistakesEl.textContent = `Errores: ${state.mistakes}/${MAX_MISTAKES}`;
  }

  function renderAll() {
    if (!state.values) return;
    renderCells();
    renderHighlight();
    renderPad();
    renderInfo();
  }

  /* ---------- Temporizador ---------- */

  function formatTime(s) {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    const pad = (x) => String(x).padStart(2, '0');
    return h ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
  }

  function startTimer() {
    stopTimer();
    state.timerId = setInterval(() => {
      state.seconds++;
      timerEl.textContent = formatTime(state.seconds);
    }, 1000);
  }

  function stopTimer() {
    clearInterval(state.timerId);
    state.timerId = null;
  }

  /* ---------- Acciones del juego ---------- */

  function newGame(level) {
    $('generating').hidden = false;
    document.querySelectorAll('.level').forEach((b) => { b.disabled = true; });

    // Deja que el navegador pinte "Generando…" antes del cálculo.
    setTimeout(() => {
      const { puzzle, solution } = generate(level);
      Object.assign(state, {
        level, puzzle, solution,
        values: puzzle.slice(),
        selected: null, hover: null,
        mistakes: 0, seconds: 0, playing: true,
      });
      timerEl.textContent = formatTime(0);
      $('generating').hidden = true;
      document.querySelectorAll('.level').forEach((b) => { b.disabled = false; });
      startScreen.hidden = true;
      winScreen.hidden = true;
      loseScreen.hidden = true;
      renderAll();
      startTimer();
    }, 30);
  }

  // Vuelve a empezar el mismo tablero desde cero.
  function restart() {
    Object.assign(state, {
      values: state.puzzle.slice(),
      selected: null, hover: null,
      mistakes: 0, seconds: 0, playing: true,
    });
    timerEl.textContent = formatTime(0);
    loseScreen.hidden = true;
    renderAll();
    startTimer();
  }

  function lose() {
    state.playing = false;
    stopTimer();
    loseScreen.hidden = false;
  }

  function showStartScreen() {
    stopTimer();
    $('btn-cancel-new').hidden = !state.playing;
    startScreen.hidden = false;
  }

  function canEdit(i) {
    return state.playing && i !== null && state.puzzle[i] === 0;
  }

  function enterNumber(n) {
    const i = state.selected;
    if (!canEdit(i) || state.values[i] === n) return;
    state.values[i] = n;
    // Los errores solo cuentan (y solo se puede perder) con "Señalar errores" activado:
    // con la opción apagada, perder delataría qué número estaba mal.
    if (n !== state.solution[i] && settings.showErrors) state.mistakes++;
    renderAll();
    if (state.mistakes >= MAX_MISTAKES) lose();
    else checkWin();
  }

  function erase() {
    const i = state.selected;
    if (!canEdit(i) || state.values[i] === 0) return;
    state.values[i] = 0;
    renderAll();
  }

  function checkWin() {
    if (!state.values.every((v, i) => v === state.solution[i])) return;
    state.playing = false;
    stopTimer();
    $('win-text').textContent =
      `Completaste el nivel ${LEVELS[state.level].name} en ${formatTime(state.seconds)}.`;
    winScreen.hidden = false;
  }

  function select(i) {
    state.selected = i;
    renderHighlight();
  }

  /* ---------- Eventos ---------- */

  boardEl.addEventListener('mouseover', (e) => {
    const cell = e.target.closest('.cell');
    if (!cell || !state.values) return;
    state.hover = Number(cell.dataset.index);
    renderHighlight();
  });

  boardEl.addEventListener('mouseleave', () => {
    state.hover = null;
    if (state.values) renderHighlight();
  });

  boardEl.addEventListener('click', (e) => {
    const cell = e.target.closest('.cell');
    if (cell && state.playing) select(Number(cell.dataset.index));
  });

  padEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.pad-btn');
    if (btn) enterNumber(Number(btn.dataset.num));
  });

  $('btn-erase').addEventListener('click', erase);

  document.addEventListener('keydown', (e) => {
    if (!state.playing || !startScreen.hidden || settingsDialog.open) return;
    const k = e.key;
    if (/^[1-9]$/.test(k)) {
      enterNumber(Number(k));
    } else if (k === 'Backspace' || k === 'Delete' || k === '0') {
      erase();
    } else if (k.startsWith('Arrow')) {
      e.preventDefault();
      const i = state.selected === null ? 0 : state.selected;
      let r = rowOf(i), c = colOf(i);
      if (state.selected !== null) {
        if (k === 'ArrowUp') r = (r + 8) % 9;
        if (k === 'ArrowDown') r = (r + 1) % 9;
        if (k === 'ArrowLeft') c = (c + 8) % 9;
        if (k === 'ArrowRight') c = (c + 1) % 9;
      }
      state.hover = null;
      select(r * 9 + c);
    }
  });

  document.querySelectorAll('.level').forEach((btn) => {
    btn.addEventListener('click', () => newGame(btn.dataset.level));
  });

  $('btn-new').addEventListener('click', showStartScreen);
  $('btn-play-again').addEventListener('click', () => {
    winScreen.hidden = true;
    showStartScreen();
  });
  $('btn-retry').addEventListener('click', restart);
  $('btn-lose-new').addEventListener('click', () => {
    loseScreen.hidden = true;
    showStartScreen();
  });
  $('btn-cancel-new').addEventListener('click', () => {
    startScreen.hidden = true;
    startTimer();
  });

  $('btn-settings').addEventListener('click', () => {
    optShowErrors.checked = settings.showErrors;
    settingsDialog.showModal();
  });

  /* ---------- Tema claro / oscuro ---------- */
  // El <head> ya aplicó el tema guardado (o el del sistema) antes de pintar.

  const themeBtn = $('btn-theme');
  const themeMeta = document.querySelector('meta[name="theme-color"]');

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    const dark = theme === 'dark';
    themeBtn.textContent = dark ? '☀' : '☾';
    const label = dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';
    themeBtn.setAttribute('aria-label', label);
    themeBtn.title = label;
    if (themeMeta) themeMeta.content = dark ? '#0f172a' : '#2563eb';
  }

  // Las transiciones de color se activan solo durante el cambio (clase .theme-anim),
  // para no frenar el resaltado del tablero ni animar la carga de la página.
  let themeAnimTimer = null;

  themeBtn.addEventListener('click', () => {
    const root = document.documentElement;
    const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.classList.add('theme-anim');
    clearTimeout(themeAnimTimer);
    themeAnimTimer = setTimeout(() => root.classList.remove('theme-anim'), 400);
    applyTheme(theme);
    try { localStorage.setItem(THEME_KEY, theme); } catch (_) { /* sin almacenamiento */ }
  });

  applyTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

  optShowErrors.addEventListener('change', () => {
    settings.showErrors = optShowErrors.checked;
    saveSettings();
    renderAll();
    renderInfo();
  });

  renderInfo();
})();
