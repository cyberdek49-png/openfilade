// Roll call: one fixed hour a day for every part of the world at which whoever wants to fight against people comes to his hall. A few people spread over a whole day would never meet. It is a look at the clock and nothing else: nobody is asked, nobody is counted, nothing is sent.
//   ROLL                    the hour in UTC, 8 in the evening of the largest place there. It stays where it is when the clocks of a country change
//   roll(hall, now) -> { at, on, day }        at = second in which the one that counts begins; on = it is running, from a quarter of an hour before until three quarters after; day = 0 today, 1 tomorrow, by the clock of this computer
//   rollText(V) -> what stands on the front page        rollDaily(V) -> what stands in a hall in which there are few
// The player only ever reads the time of his own clock, never UTC
import { t } from '../text.js';

export const ROLL = { eu: 19 /* Berlin */, 'na-e': 1 /* New York */, 'na-w': 4 /* Los Angeles */, sa: 23 /* São Paulo */, as: 12 /* Shanghai */, oc: 9 /* Sydney */ };
const DAY = 86400, BEFORE = 900, AFTER = 2700, two = n => String(n).padStart(2, '0'), region = hall => String(hall).replace(/-\d+$/, '').split('.').pop();
// The clock on the wall beside him. A computer that is wrong by whole hours has its time zone set wrong, not its clock: what it shows is right where he sits, and by that he looks for the hour. off = seconds it is behind then, 0 with every other clock. zoneOff(ms) says which of the two it is
export const wall = { off: 0 }, onWall = s => new Date((s - wall.off) * 1000);
export const zoneOff = ms => (Math.abs(ms) > 28 * 6e4 && Math.abs(ms) < 14.5 * 36e5 && Math.abs(ms - Math.round(ms / 9e5) * 9e5) < 15e4 ? ms / 1000 : 0);
const date = s => { const d = onWall(s); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }; // the day by the clock of this computer
export function roll(hall, now) { let at = Math.floor(now / DAY) * DAY + (ROLL[region(hall)] ?? 19) * 3600; while (at + AFTER <= now) at += DAY; while (at - DAY + AFTER > now) at -= DAY; return { at, on: now >= at - BEFORE, day: date(at) - date(now) }; }
export const hourOf = s => { const d = onWall(s); return two(d.getHours()) + ':' + two(d.getMinutes()); };
export const rollText = V => { const r = roll(V.hall, V.now()); return r.on ? t('on.roll.on') : t('on.roll', { d: t(r.day ? 'on.tomorrow' : 'on.today'), t: hourOf(r.at) }); };
export const rollDaily = V => { const r = roll(V.hall, V.now()); return r.on ? t('on.roll.on') : t('on.roll.day', { t: hourOf(r.at) }); };
