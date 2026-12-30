const paths = [
  'M3 9v6m3-9v12m12-12v12m3-9v6M6 12h12',
  'M12 21C6 21 3 17 2 10q8 0 10 11 2-11 10-11-1 11-10 11ZM7 11q1-5 5-9 4 4 5 9',
  'M13 5a2 2 0 1 1-4 0 2 2 0 1 1 4 0M3 5q5 7 11 4l7-3M11 10l2 5-6 6m6-6 7 5',
  'M10 16a4 4 0 1 1-8 0 4 4 0 1 1 8 0m12 0a4 4 0 1 1-8 0 4 4 0 1 1 8 0M6 16l4-8h6l-4 8H6m6 0L8 6H6m12 10L15 4h3',
  'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1Z M12 6v14',
  'M2 4h13v10H8l-4 3v-3H2zM6 9h5m7 0h4v10h-2v3l-4-3h-5v-2',
  'M2 9l10-5 10 5-10 5zM6 12v5q6 5 12 0v-5m4-3v7',
  'M2 7h20v13H2zM8 7V4h8v3M2 11q10 5 20 0m-10 1v3',
  'M4 18a3 3 0 1 0 3-3v-9l13-3v10a3 3 0 1 0 0 3v-3M7 15v3',
  'M12 21S2 14 2 8a5 5 0 0 1 10 0 5 5 0 0 1 10 0c0 6-10 13-10 13Z',
  'M3 21 5 15 18 2l4 4L9 19zM15 5l4 4',
  'M3 20 10 5l4 9 3-6 5 12Z',
  'M3 10 12 3l9 7v11h-7v-7h-4v7H3z',
  'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18M8 15h1m5 0h1',
  'M4 20v-7m8 7V4m8 16V9',
  'M3 6h4m4 0h10M3 18h10m4 0h4M7 3v6h4V3zM13 15v6h4v-6z',
  'M12 15V2m-5 5 5-5 5 5M6 10H3v11h18V10h-3',
  'M12 3v18M3 12h18',
  'M15 5l-7 7 7 7',
  'M9 5l7 7-7 7',
  'M21 13a9 9 0 1 1-18 0 9 9 0 1 1 18 0M10 1h4m-2 3V1m0 12 4-4',
  'M5 12l5 5 10-10',
]
export const icon = (i) =>
  '<svg width="24" height="24" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  paths[i] +
  '"/></svg>'
export const sun =
  '<svg class="sun" aria-hidden="true" viewBox="-50 -50 100 100"><path fill="#ffe263" d="' +
  Array.from({ length: 32 }, (_, i) => {
    const a = (i * Math.PI) / 16,
      r = i % 2 ? 34 : 49
    return (i ? 'L' : 'M') + r * Math.cos(a) + ' ' + r * Math.sin(a)
  }).join('') +
  'Z"/><g stroke="#801433" stroke-width="4" fill="none" stroke-linecap="round"><path d="M-10-10v7m19-7v7M-16 7Q0 28 16 7"/></g></svg>'
