/** The exported picture's name, by the local date: board-2026-11-10.png
    (welcome-board-2026-11-10.png for the Welcome board). */
export function exportFileName(date, board = 'candidates') {
  const pad = (n) => String(n).padStart(2, '0');
  const prefix = board === 'candidates' ? '' : `${board}-`;
  return `${prefix}board-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.png`;
}
