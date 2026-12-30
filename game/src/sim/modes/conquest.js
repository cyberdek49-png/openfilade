// The two ways of the skirmish. CONQUEST: both sides start with the same tickets; a man costs one, a base twenty-five, fewer flags than the enemy one every fourteen seconds and flag. Beaten at zero, or with neither base nor man.
// LEGACY: no tickets, no clock; a side is beaten when its last base is destroyed or taken. Flags still bring men.
export const conquest = {
  lost: (w, G, T) => T.tickets <= 0 ? 'tickets' : G.stranded(T.i) ? 'bases' : '',
};
export const legacy = {
  lost: (w, G, T) => G.had[T.i] ? G.hasBase(T.i) ? '' : 'bases' : G.stranded(T.i) ? 'men' : '',
  // With a time limit: more bases, then more flags, then more kills
  timeUp(w, G) { const n = w.teams.map(T => w.str.filter(s => s.team === T.i && !s.gone && s.built >= 1 && s.def.base).length), L = w.teams.filter(T => !T.out).sort((a, b) => n[b.i] - n[a.i] || b.flags - a.flags || b.kills - a.kills || a.i - b.i), a = L[0], b = L[1]; G.end(b && n[a.i] === n[b.i] && a.flags === b.flags && a.kills === b.kills ? -1 : a.i, 'time'); },
};
