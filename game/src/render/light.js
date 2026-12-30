// Light moods. az/el = sun direction in degrees, colours are linear HDR.
export const LIGHTS = {
  autumn: { az: 161, el: 20, sun: [6.6, 4.9, 2.95], sky: [.60, .70, .92], ground: [.32, .28, .18], cloud: .30, exposure: .92, dust: [.30, .23, .14], snow: 0 },
  summer: { az: 161, el: 30, sun: [5.6, 4.7, 3.4], sky: [.58, .72, .96], ground: [.28, .28, .18], cloud: .34, exposure: .98, dust: [.30, .24, .15], snow: 0 },
  winter: { az: 155, el: 18, sun: [5.6, 4.5, 3.5], sky: [.60, .72, 1.02], ground: [.55, .56, .62], cloud: .22, exposure: .80, dust: [.42, .40, .38], snow: 1 },
  desert: { az: 303, el: 35, sun: [5.0, 4.1, 2.9], sky: [.60, .70, .88], ground: [.46, .37, .24], cloud: .14, exposure: .95, dust: [.52, .40, .25], snow: 0 },
  dusk_autumn: { az: 196, el: 13, sun: [3.0, 1.42, .58], sky: [.37, .45, .70], ground: [.20, .17, .17], cloud: .2, exposure: 1.08, dust: [.26, .2, .14], snow: 0, lit: 2.6 },
  dusk_summer: { az: 196, el: 14, sun: [2.9, 1.46, .62], sky: [.37, .46, .72], ground: [.19, .17, .17], cloud: .2, exposure: 1.08, dust: [.26, .2, .14], snow: 0, lit: 2.6 },
  dusk_winter: { az: 196, el: 11, sun: [2.05, 1.2, .77], sky: [.33, .41, .68], ground: [.25, .25, .33], cloud: .2, exposure: 1.03, dust: [.36, .34, .34], snow: 1, lit: 2.6 },
  dusk_desert: { az: 196, el: 12, sun: [3.05, 1.42, .57], sky: [.36, .40, .62], ground: [.27, .19, .15], cloud: .1, exposure: 1.07, dust: [.46, .32, .2], snow: 0, lit: 2.6 },
};
export const VOID = { autumn: [.52, .56, .50], summer: [.50, .56, .52], winter: [.80, .83, .87], desert: [.78, .69, .55] };
