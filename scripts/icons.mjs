import { PNG } from 'pngjs'
import { writeFileSync } from 'node:fs'

// Draw a raked ferry prow cut into the sun. Keep the maskable mark inside the 80% disc.
const ink = [10, 39, 55], paper = [255, 246, 220], amber = [255, 188, 80]
function pixel(x, y) {
  const d = Math.abs(x)
  if (y > 22) {
    const wave = 27.5 - Math.cos(x * Math.PI / 14) * 2.4
    return d < 28 && Math.abs(y - wave) < 2.25 ? paper : ink
  }
  if (d < 26 - (y - d * .33) * .4 && y >= d * .33 - 5) {
    if (y > 21.5 - Math.cos(x * Math.PI / 14) * 2.4) return ink
    return x > 0 ? [240, 218, 179] : paper
  }
  if (d < 18.5 && y > -17) {
    if (y > -13 && y < -7 && d > 1.6 && d < 14.8) return ink
    return y > d * .33 - 8.5 ? ink : paper
  }
  if (d < 6 && y > -28 && y < -17) return ink
  if (d < 23.5 && y > -20 && y < -16.9) return ink
  return x * x + (y + 3) ** 2 < 33 ** 2 && y < 9 ? amber : ink
}
for (const [size, scale, name] of [[192, .82, 'icon-192'], [512, .82, 'icon-512'], [512, 1, 'maskable']]) {
  const png = new PNG({ width: size, height: size })
  for (let i = 0; i < size * size; i++) {
    const rgb = [0, 0, 0]
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) {
      const col = pixel(((i % size + (a + .5)/4)/size - .5) * 100 * scale,
         ((Math.floor(i/size) + (b + .5)/4)/size - .5) * 100 * scale)
      for (let k = 0; k < 3; k++) rgb[k] += col[k]/16
    }
    png.data.set([...rgb.map(Math.round), 255], i * 4)
  }
  writeFileSync('public/' + name + '.png', PNG.sync.write(png))
}
