// Growth math for percent / growth-factor tasks.

export function factorFromPercent(p, dir) {
  return dir === 'ned' ? 1 - p / 100 : 1 + p / 100;
}

export function valueAfter(start, factor, n) {
  return start * Math.pow(factor, n);
}

export function percentChange(from, to) {
  const diff = to - from;
  return { diff, percent: (diff / from) * 100 };
}
