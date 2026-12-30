import { writeFile } from 'node:fs/promises';
// Joins data-URL images into one file (png or jpg by extension) using the page's canvas.
export async function createCanvasMontage(page, shots, cols, out) {
  const type = /\.jpe?g$/.test(out) ? 'image/jpeg' : 'image/png';
  const d = await page.evaluate(async ([shots, cols, type]) => { const im = await Promise.all(shots.map(s => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = s; }))); const w = im[0].width, h = im[0].height, c = document.createElement('canvas'); c.width = w * Math.min(cols, im.length); c.height = h * Math.ceil(im.length / cols); const x = c.getContext('2d'); im.forEach((m, i) => x.drawImage(m, (i % cols) * w, Math.floor(i / cols) * h)); return c.toDataURL(type, 0.9); }, [shots, cols, type]);
  await writeFile(out, Buffer.from(d.split(',')[1], 'base64'));
}
