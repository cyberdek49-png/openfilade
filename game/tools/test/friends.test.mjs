// Two people who share a page, from the menu into the battle and back: roomgame.mjs with all its parts
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
process.exit(spawnSync(process.execPath, [fileURLToPath(new URL('./roomgame.mjs', import.meta.url)), '2', 'lobby,quick,direct,seats'], { stdio: 'inherit' }).status ?? 1);
