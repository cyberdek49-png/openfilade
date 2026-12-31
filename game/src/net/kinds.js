// The numbers of the online world: what a message is called on the boards, how large it may be, how long it stays. Whoever writes or reads one takes them from here, so a number changes at one place only (docs/design/online-world.md).
// 20000 to 29999 are only passed on, 30000 to 39999 stay until the same person writes the next one with the same `d`, the others stay (NIP-01). None of them is used by anybody else.
// A changed game, or a test, keeps to itself with ?world=name behind its address, or with a name in OWN: nobody of the other worlds sees its people, halls and games, and it sees none of theirs
const OWN = '', NAMED = new URLSearchParams(globalThis.location?.search || '').get('world') || OWN;
export const WORLD = /^[a-z0-9]{1,12}$/.test(NAMED) ? NAMED : '', TAG = 'openfilade' + (WORLD && '-' + WORLD), RULES = 1;
export const KIND = {
  here: 26320, line: 26321, word: 26322, frame: 26323, find: 26325, // I am here | a line of talk in a hall | for one person, sealed | the same for the orders of a battle | looking for a quick match. 26324 is taken: the form in which a battle is signed (src/world/result.js), it never comes here
  lobby: 36320, profile: 36321, alliance: 36322, map: 36323, result: 4720, report: 4721, letter: 4722, motion: 4723,
};
export const NAME = new Map(Object.entries(KIND).map(([k, v]) => [v, k])), KEPT = k => KIND[k] < 20000 || KIND[k] >= 30000;
// Letters of the content. What two browsers have to tell each other before they have a line (word) is a good deal longer than a line of talk
export const SIZE = { here: 1024, line: 1024, word: 5600, frame: 16000, find: 1024, lobby: 6000, profile: 8000, alliance: 12000, map: 60000, result: 12000, report: 2000, letter: 4000, motion: 2000 };
// Work in a message (keys.js, bits): who wants to flood the hall has to pay for every line
export const WORK = { line: 14 };
// How much one person may say: so many at once, and so many a second after that
export const PACE = { here: [6, .2], line: [4, .5], word: [24, 1.5], frame: [90, 12], find: [6, .25], lobby: [12, .5] };
// Parts of the world. Every one has halls of its own: eu-1, eu-2 ...
export const REGIONS = ['eu', 'na-e', 'na-w', 'sa', 'as', 'oc'], inWorld = r => (WORLD && WORLD + '.') + r;
// Guessed from the time zone: Europe with Africa and the near East, North America east and west, South America, Asia, Oceania. off = hours before UTC
export function region(zone = Intl.DateTimeFormat().resolvedOptions().timeZone || '', off = -new Date().getTimezoneOffset() / 60) {
  if (/^(Australia|Pacific\/(Auckland|Fiji|Guam|Port|Nou|Ton|Api|Chat))/.test(zone)) return 'oc'; if (/^America\/(Arg|Sao|Bog|Lima|Santiago|Caracas|Montevideo|Asu|La_Paz|Guayaquil|Bahia$|Fort|Recife|Manaus|Belem|Cuiaba|Campo|Porto|Cayenne|Param|Maceio|Rio|Boa|Araguaina|Eiru|Noronha|Punta|Guyana)/.test(zone)) return 'sa';
  if (/^(America|US|Canada|Pacific\/Hon)/.test(zone)) return off > -5.5 ? 'na-e' : 'na-w'; if (/^Asia/.test(zone)) return off <= 4 ? 'eu' : 'as'; if (/^(Europe|Africa|Atlantic|Arctic)/.test(zone)) return 'eu'; return off <= -5.5 ? 'na-w' : off <= -3.5 ? 'na-e' : off <= -2 ? 'sa' : off <= 4 ? 'eu' : off < 9.5 ? 'as' : 'oc';
}
