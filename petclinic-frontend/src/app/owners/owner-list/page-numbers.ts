/** Page numbers (1-based) a pager shows; null marks a gap ("…").
 *  First, last, the current page and its neighbours, plus the page halfway to each end,
 *  so a far page is reachable by bisecting. */
export function pageNumbers(current: number, last: number): (number | null)[] {
  const wanted = new Set([1, last, current - 1, current, current + 1,
    Math.floor((1 + current) / 2), Math.floor((current + last) / 2)]);
  const shown = [...wanted].filter(p => p >= 1 && p <= last).sort((a, b) => a - b);
  const result: (number | null)[] = [];
  shown.forEach((p, i) => {
    if (i > 0 && p - shown[i - 1] > 1) {
      result.push(null);
    }
    result.push(p);
  });
  return result;
}
