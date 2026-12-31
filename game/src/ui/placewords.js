// Invented place names in the language of the reader. The map itself always carries the plain names (Zellrode, Hanke farm, Hill 212); only what is shown is put into words here, so a map is the same for everybody.
//   local('Hanke farm') -> 'Hof Hanke' (German), '汉克农场' (Chinese), 'Hanke farm' (English)       what is not known here stays as it is
//   local(name, 'zh')  for tests. Without a second value it is the language of the page: the text 'place.tongue'
import { t } from './text.js';

// halves of names, in the sound of the other language. Longer ones are tried first
const ZH = `Bran 布兰 Kalten 卡尔滕 Vel 韦尔 Oster 奥斯特 Hask 哈斯克 Mirk 米尔克 Tolm 托尔姆 Garn 加恩 Lind 林德 Rosk 罗斯克 Drav 德拉夫 Eschen 埃申 Wolm 沃尔姆 Sarn 萨恩 Birk 比尔克 Falk 法尔克 Grun 格伦 Holt 霍尔特 Morav 莫拉夫 Stol 施托尔 Ulm 乌尔姆 Zell 采尔 Amber 安伯 Krem 克雷姆 Nord 诺德 Pell 佩尔 Reth 雷特 Lauter 劳特 Selm 塞尔姆 Tarn 塔恩 Orlen 奥尔伦 Wiesen 维森
Dorn 多恩 Erlen 埃尔伦 Hagel 哈格尔 Kress 克雷斯 Marl 马尔 Nessel 内瑟尔 Otter 奥特 Quell 奎尔 Wacht 瓦赫特 Weiden 魏登 Mohn 莫恩 Elster 埃尔斯特 Ginster 金斯特 Hasel 哈瑟尔 Lerch 莱希 Distel 迪斯特尔 Fenn 芬 Halm 哈尔姆 Krah 克拉 Rauh 劳 Kolm 科尔姆 Zirb 齐尔布 Sorr 索尔
Skar 斯卡 Hal 哈尔 Tor 托尔 Ravn 拉文 Kald 卡尔 Sne 斯内 Ulv 乌尔夫 Frost 弗罗斯特 Grim 格里姆 Stor 斯图尔 Lang 朗 Vint 温特 Elg 埃尔格 Skog 斯库格 Vest 韦斯特 Bjork 比约克 Sten 斯滕 Lom 洛姆
hof 霍夫 ried 里德 mark 马克 feld 费尔德 dorf 多夫 au 奥 berg 贝格 itz 伊茨 ow 奥夫 brook 布鲁克 wald 瓦尔德 stedt 施泰特 ino 伊诺 ava 阿瓦 mühl 米尔 furt 富尔特 hain 海因 eck 埃克 ice 伊采 moor 莫尔 bach 巴赫 rode 罗德 horst 霍斯特 vik 维克 nes 内斯 holt 霍尔特 sund 松德 gard 加德 by 比 dal 达尔 fjell 菲耶尔 stad 斯塔德 havn 哈芬 lund 伦德 voll 沃尔 bekk 贝克 strand 斯特兰
Qasr 卡斯尔 Tal 塔勒 Wadi 瓦迪 Bir 比尔 Deir 代尔 Ain 艾因 Kafr 卡夫尔 Jebel 杰贝勒 Ras 拉斯 Dar 达尔 Harun 哈伦 Amiri 阿米里 Senn 森恩 Zahra 扎赫拉 Massar 马萨尔 Tarin 塔林 Okba 奥克巴 Salim 萨利姆 Rahal 拉哈勒 Dunya 敦亚 Shamal 沙马勒 Nuri 努里 Hamra 哈姆拉 Yazin 亚津 Badran 巴德兰 Sidra 锡德拉 Qamar 卡迈尔 Lahun 拉洪 Temra 泰姆拉 Zirka 齐尔卡 Laymun 莱蒙 Najm 纳吉姆 Ghazal 加扎勒 Saqr 萨克尔 Namir 纳米尔 Milh 米勒赫 Fidda 菲达 Tawil 塔维勒 Jamal 贾迈勒 Tayr 泰尔 Barid 巴里德 Layl 莱勒 Nada 纳达 Matar 马塔尔 Barq 巴尔克 Hajar 哈杰尔 Nakhl 纳赫勒 Ghaym 盖姆 Sahar 萨哈尔 Zill 齐勒
Hanke 汉克 Orlov 奥尔洛夫 Brandt 勃兰特 Maric 马里奇 Kovar 科瓦尔 Lindner 林德纳 Petrak 彼得拉克 Weiss 魏斯 Stolz 施托尔茨 Novik 诺维克 Karsten 卡斯滕 Horak 霍拉克`.split(/\s+/);
// second words: the thing itself, then German and Chinese with * for the name
const THING = `farm|Hof *|*农场;quarry|Steinbruch *|*采石场;bridge|Brücke *|*桥;dairy|Molkerei *|*乳品厂;depot|Depot *|*仓库;sawmill|Sägewerk *|*锯木厂;chapel|Kapelle *|*小教堂;station|Bahnhof *|*车站;Fields|Felder bei *|*原野;Heath|Heide bei *|*荒原;Valley|Tal von *|*谷地;Ridge|Kamm von *|*山脊;Gap|Senke von *|*隘口;Bend|Schleife bei *|*河湾;Meadows|Wiesen bei *|*草甸;Hills|Hügel von *|*丘陵;Crossing|Übergang bei *|*渡口;Plain|Ebene von *|*平原;Forest|Forst *|*森林;Pass|Pass von *|*山口;Frost|Frost über *|*霜原;Heights|Höhen von *|*高地;Flats|Flachland von *|*平滩;Wells|Brunnen von *|*水井;Road|Straße nach *|*大道;Basin|Becken von *|*盆地;Gate|Tor von *|*隘门;Front|Front bei *|*前线;March|Mark *|*边区;Sands|Sande von *|*沙地`.split(';').map(s => s.split('|'));
const FIRST = [[/^Hill (\d+)$/, 'Höhe *', '*高地'], [/^Old (.+)$/, 'Alt *', '旧*'], [/^Hall of (.+)$/, 'Halle von *', '*大厅']];
let parts = null; const sound = s => { parts ||= (() => { const m = new Map(); for (let i = 0; i + 1 < ZH.length; i += 2) m.set(ZH[i], ZH[i + 1]); return m; })(); let out = ''; for (const w of s.split(' ')) { if (/^\d+$/.test(w)) { out += w; continue; } let r = ''; for (let i = 1; i <= w.length && !r; i++) { const a = parts.get(w.slice(0, i)), b = i === w.length ? '' : parts.get(w.slice(i)); if (a && b !== undefined) r = a + b; } if (!r) return ''; out += out ? '·' + r : r; } return out; };
const known = new Map();
export function local(name, to = t('place.tongue')) {
  if (to !== 'de' && to !== 'zh' || typeof name !== 'string' || !name) return name; const key = to + name; let r = known.get(key); if (r) return r;
  let form = '*', core = name; const k = to === 'de' ? 1 : 2; for (const [re, ...F] of FIRST) { const m = re.exec(name); if (m) { core = m[1]; form = F[k - 1]; break; } } if (core === name) { const i = name.lastIndexOf(' '), T = i > 0 && THING.find(q => q[0] === name.slice(i + 1)); if (T) { core = name.slice(0, i); form = T[k]; } }
  if (to === 'de') core = core.replace(/^Grun(?=[a-z]|$)/, 'Grün'); else core = sound(core); r = core ? form.replace('*', core) : name; if (known.size > 600) known.clear(); known.set(key, r); return r;
}
