// The hub of src/net/hub.js with what it needs on a server: chance, fingerprints and passwords from Node, and messages for many as ready-made frames of the WebSocket.
import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { Hub as Base, LIMITS, order } from '../src/net/hub.js';
import { Conn } from './ws.mjs';
const lock = (pass, salt = randomBytes(12)) => new Promise((ok, no) => scrypt(pass, salt, 24, { N: 4096 }, (e, k) => e ? no(e) : ok({ salt, k })));
export const KIT = { id: key => createHash('sha256').update('openfilade' + key).digest('base64url').slice(0, 12), word: (n, abc) => abc ? Array.from({ length: n }, () => abc[randomInt(abc.length)]).join('') : randomBytes(n).toString('base64url').slice(0, n), pick: n => randomInt(n), lock, open: async (L, m) => timingSafeEqual((await lock(String(m.pass || '').slice(0, 40), L.salt)).k, L.k), ready: m => Conn.ready(m) };
export class Hub extends Base { constructor(o = {}) { super({ kit: KIT, ...o }); } }
export { LIMITS, order };
