/*
 * Lógica pura del Sudoku (sin DOM): resolver, contar soluciones y generar tableros.
 * Un tablero es un array de 81 enteros (índice = fila * 9 + columna), 0 = vacío.
 */
(function (global) {
  'use strict';

  // Pistas objetivo por nivel. En niveles altos el generador puede quedarse
  // algo por encima si ya no puede quitar más números sin perder la unicidad.
  const LEVELS = {
    facil:   { name: 'Fácil',   clues: 42 },
    medio:   { name: 'Medio',   clues: 34 },
    dificil: { name: 'Difícil', clues: 28 },
    master:  { name: 'Máster',  clues: 22 },
  };

  const ALL = 0x3fe; // bits 1..9

  function boxOf(i) {
    return Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3);
  }

  function popcount(m) {
    let n = 0;
    while (m) { m &= m - 1; n++; }
    return n;
  }

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /*
   * Backtracking con bitmasks y heurística de "celda con menos candidatos".
   * Devuelve { count, solution } contando hasta `limit` soluciones.
   */
  function solve(grid, { limit = 1, random = false } = {}) {
    const g = grid.slice();
    const rows = new Array(9).fill(0);
    const cols = new Array(9).fill(0);
    const boxes = new Array(9).fill(0);

    for (let i = 0; i < 81; i++) {
      const v = g[i];
      if (!v) continue;
      const bit = 1 << v, r = (i / 9) | 0, c = i % 9, b = boxOf(i);
      if ((rows[r] | cols[c] | boxes[b]) & bit) return { count: 0, solution: null };
      rows[r] |= bit; cols[c] |= bit; boxes[b] |= bit;
    }

    let count = 0;
    let solution = null;

    function search() {
      let best = -1, bestMask = 0, bestCount = 10;
      for (let i = 0; i < 81; i++) {
        if (g[i]) continue;
        const r = (i / 9) | 0, c = i % 9;
        const mask = ALL & ~(rows[r] | cols[c] | boxes[boxOf(i)]);
        const n = popcount(mask);
        if (n < bestCount) {
          best = i; bestMask = mask; bestCount = n;
          if (n <= 1) break;
        }
      }
      if (best === -1) {
        count++;
        if (!solution) solution = g.slice();
        return count >= limit;
      }
      if (bestCount === 0) return false;

      const digits = [];
      for (let d = 1; d <= 9; d++) if (bestMask & (1 << d)) digits.push(d);
      if (random) shuffle(digits);

      const r = (best / 9) | 0, c = best % 9, b = boxOf(best);
      for (const d of digits) {
        const bit = 1 << d;
        g[best] = d; rows[r] |= bit; cols[c] |= bit; boxes[b] |= bit;
        const stop = search();
        g[best] = 0; rows[r] &= ~bit; cols[c] &= ~bit; boxes[b] &= ~bit;
        if (stop) return true;
      }
      return false;
    }

    search();
    return { count, solution };
  }

  function countSolutions(grid, limit = 2) {
    return solve(grid, { limit }).count;
  }

  /* Genera { puzzle, solution } con solución única para el nivel indicado. */
  function generate(level) {
    const cfg = LEVELS[level] || LEVELS.facil;
    const solution = solve(new Array(81).fill(0), { random: true }).solution;
    const puzzle = solution.slice();

    let filled = 81;
    for (const i of shuffle([...Array(81).keys()])) {
      if (filled <= cfg.clues) break;
      const v = puzzle[i];
      puzzle[i] = 0;
      if (countSolutions(puzzle, 2) === 1) filled--;
      else puzzle[i] = v;
    }
    return { puzzle, solution };
  }

  const api = { LEVELS, solve, countSolutions, generate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.Sudoku = api;
})(typeof window !== 'undefined' ? window : globalThis);
