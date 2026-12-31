// People who have never met, each in a browser of his own, on six notice boards that run on this computer: freegame.mjs with all its parts
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
process.exit(spawnSync(process.execPath, [fileURLToPath(new URL('./freegame.mjs', import.meta.url)), 'meet,four,walled,none,young,new host'], { stdio: 'inherit' }).status ?? 1);
