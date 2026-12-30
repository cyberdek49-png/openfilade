// node tools/serve.mjs [port]  -> play the game from source at http://localhost:8080
import { startServer } from './lib/server.mjs';
const { url } = await startServer(Number(process.argv[2] || 8080), { cache: false });
console.log(`OpenFilade: ${url}`);
