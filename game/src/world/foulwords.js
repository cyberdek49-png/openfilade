// The filter of foul words: for every language fingerprints of whole words and of beginnings of words, seven letters each. Nobody can read them, that is the point: a list of swear words has no place in a repository.
// Do not write in here by hand: tools/foulwords.mjs says how a language is added or corrected (from a list of your own that stays outside), and which words are covered.
export const FOUL = {
  ar: ['0gpus180r4nxwo1o0rz84', '0bmpq151rj01ps'],
  de: ['00wf83909xalhg0nwdbfi0oec2rs0vdtncy0vfpmbv0xmu5ni0zi2eih0zml98914khkqr17oxdmr1miiumq1vgquip', '01zkcxm0394ci90eiese30kzngk70l5db7t11vhqph177uda61ajpllu1ci7m1r1id3iyn1ownc641qzj65k'],
  en: ['020i9ts02hnu8a04f5twq05oxlc00egzdxl0frfqpi0fvox710g4x03f0h9a1wh0hz3ra20k9q4ow0ml0xb10r6q9030s6gmwi0w8y2p6100nlws10morhs11kw25v138vx55149syjd14bwjos14wtjaz18pnkrc1chg2mk1evpzpv1g1hj7x1losbur1mk5j4t1oc5far1pze7hz1xq6g741y3obwd', '01emq77074jrej09q9qm10kp2v1u0r906ao0ropfon12ksqth1b07eti1evkv101fmaabw1lr4l2e'],
  es: ['01axgbj09k2gwf09l2f3p0al1m5i0dcxn380w9ljzz12dezn4181ba0s1j9rdtj1opmvur', '01uu5kh0sz8xkj0zj7hy911wotlr1mhqrth'],
  fr: ['01rwlic07ckgyb09wueea0bp00xe0wif2ve0zvmve81ap2nmq1bk9pxp1cbfrgb1frjpft', '0d20lh60umej971l0bqxw1oghnes'],
  hi: ['', '0onxzel12r2co313i7dmz1awooxz1bhe1nm'],
  it: ['0c19q780hla2h90rs1qcz1agbb5t', '0ie66ar0k23sgl0pouugt1724spr17387cm1af3foa'],
  ja: ['0h8038m0qsaram1yk1hw3', ''],
  ko: ['05attk61fq191s1wvhpaq', '00cjfl20jfcx8m0lfssse1yt1gq3'],
  nl: ['1f4iwz81gr5e5a1olsbpg', '0c26iup12ap1ke1iw3bih'],
  pl: ['0hso6y60n3fosh1enx38l1r59xov1rye0971u6atsz', '029h0v00h2msod0hxob3a10wi4ms1sbh777'],
  pt: ['06lrd5q0ainaer0imdchk0m2koc616k0lyi1ii6ecq', '14rfw301cl2l45'],
  ru: ['04zt12s08dbakw0al844o0juz77s0u23zmp0wszltd1jtifql1mo4j7e1o5nplb', '02mpe7k0e9lchn0jkeln20onqdqf0rfmeo50s9l7r21jvvixp1kiuxaj1m6sjgd1q36so31ubzd0u1w5m1f01wfvdvb1x0d1ia1xuajhp'],
  tr: ['0am810k0h8gtja0hk18uu0zjy5uh', '0w0ggda12fj0yt1c9886y1g6v7u31ugueuy'],
  zh: ['0demhrc0ize5oz0nmzcby0xuyblg0yclprh10qysb713g6yos14k0dik1gm6j0p1i4huez1myd9xt1veonso1xhbmc5', ''],
};
