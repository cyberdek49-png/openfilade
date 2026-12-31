// Re-export of the deterministic maths plus sqrt, for the hot loops.
export * from './fmath.js';
export const sqrt = Math.sqrt;
// Written out instead of ** 2: browsers may round a power each in its own way, a product they all round the same
export const square = v => v * v;
