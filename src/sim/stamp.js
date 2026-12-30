// THE BUILD. Every build carries a stamp made from its source files (tools/build.mjs). The smallest change of a rule changes the course of a battle, so a recording is exact only on the build it was made with, and only the same build can play against each other.      'dev' = the source itself, not packed
export const BUILD = typeof __BUILD__ === 'string' ? __BUILD__ : 'dev';
