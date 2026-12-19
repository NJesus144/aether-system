/**
 * Ornamentos dos diálogos (cantos refletidos, coroa central e trilhos de luz), idênticos à V8.
 * São constantes, sem dado do usuário: por isso podem entrar como HTML.
 */
const branch =
  '<path d="M4 4 Q13 3 27 6 C23 23 42 26 46 40 C20 33 25 17 4 4 M4 4 Q17 19 38 13 Q48 11 53 21 Q52 35 39 41 C21 52 17 32 7 37 Q-1 42 10 69 C15 82 4 93 7 100 Q13 111 27 105 Q17 86 4 83 M11 110 C26 103 22 78 10 92 Q1 108 25 105 Q12 94 8 76 C5 60 26 44 15 37 Q9 33 8 51 Q8 59 18 50 M8 33 C19 28 28 48 44 45 Q55 32 49 20 Q40 8 38 27 Q34 41 27 44 M5 8 Q18 6 18 17 Q7 20 5 8 "/><path fill="currentColor" stroke="none" d="M4 4 Q10 6 13 14 Q7 13 4 4M25 6 Q19 15 26 21 L30 24Z M9 84 Q12 92 22 89 Q17 85 9 84"/>';

const corners = ['tl', 'tr', 'bl', 'br']
  .map(
    (k) =>
      `<svg aria-hidden="true" class="corner ${k}" viewBox="0 0 114 114" style="color:#76eaff">${branch}<g transform="matrix(0 1 1 0 0 0)">${branch}</g></svg>`,
  )
  .join('');

const curl =
  '<path d="M3 57 C7 30 40 31 43 48 C44 58 29 59 29 50 C29 44 38 47 35 51 M9 57 C17 32 32 45 24 51 Q18 56 20 49 M15 57 Q21 52 29 55 M42 54 C59 38 39 33 34 38 C21 28 39 12 49 26 C58 40 36 39 40 29 Q43 25 45 31 M50 52 C43 45 57 34 64 44 C73 58 53 58 55 47 Q61 44 60 50 M70 58 C70 34 50 40 50 20 C50 -2 74 -1 70 14 C67 24 55 15 61 10 Q66 7 65 13 M54 30 C43 18 69 17 63 30 Q58 33 58 27 M70 43 Q62 35 70 25"/>';

const crown = `<svg aria-hidden="true" class="crown" viewBox="0 0 140 58">${curl}<g transform="translate(140 0) scale(-1 1)">${curl}</g></svg>`;

export const ornamentsHtml = `${corners}${crown}<div class="rail"></div><div class="rail bottom"></div>`;
