// Rate of change (vekstfart). Pure logic.
import { formatNumber } from './format.js';

// Average rate of change between (x1, y1) and (x2, y2): the slope of the line through them.
export function averageRate(x1, y1, x2, y2) {
  return (y2 - y1) / (x2 - x1);
}

// 'opp', 'ned' or 'null' for a rate as it is shown with d decimals (a rate that rounds to 0 is 'null').
export function changeWord(v, d) {
  if (formatNumber(Math.abs(v), d) === '0') return 'null';
  return v > 0 ? 'opp' : 'ned';
}
