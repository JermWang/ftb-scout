export const toDecimal = a => (a > 0 ? 1 + a / 100 : 1 + 100 / Math.abs(a));
export const toAmerican = d => (!(d > 1) ? null : d >= 2 ? Math.round((d - 1) * 100) : Math.round(-100 / (d - 1)));
export const implied = a => 1 / toDecimal(a);
export const fmtOdds = a => (Number.isFinite(a) ? (a > 0 ? '+' + a : String(a).replace('-', '\u2212')) : '\u2013');
export const fmtPct = (v, d = 0) => (Number.isFinite(v) ? (v * 100).toFixed(d) + '%' : '\u2013');
export const fmtMoney = v => (Number.isFinite(v) ? (v < 0 ? '\u2212' : '') + '$' + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '\u2013');
