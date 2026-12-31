// Simplified Chinese. One line per text, key | words; a line with # sets the beginning of the keys below it (#hud, then menu -> hud.menu; an empty key means the name itself). Keys that are missing here stay English.
// {name} and [key] are filled in by the program and must stay as they are. name.*, desc.*, role.* and weapon.* translate the data tables of src/sim/data.
export default `
#hud
menu|菜单
tips|提示
ping|标记
pause|暂停
resume|继续
players|玩家
supply|补给
men|待训兵员
manpower|待训兵员
army|部队
min|/分
tickets|票数
enemy|敌方
bases|基地
morale|士气
surface|地面
dig|挖掘
paused|已暂停
pausedSub|仍可下达命令
pausedBy|由 {name} 暂停
speed|速度 {n}x
replay|回放
watch|观战
hide|隐藏右侧面板
show|显示右侧面板
group|编队 {n}
noSupply|没有补给卡车
noBase|没有基地，没有补给
noBaseSub|补给只会送到已建成的总部或前沿基地。请放置一个：由挖掘机或工兵建造。
noSupplySub|购买一辆补给卡车：没有它就没有新物资。
idle|空闲挖掘机
scaleTip|单击选中，双击飞到该处
fps|{n} 帧/秒
ai|电脑面板
units|单位
build|建造
command|指挥{side}
blue|蓝方
red|红方
green|绿方
yellow|黄方
tunnels|地道
goesOn|{n} 后继续
#tip
menu|选项、存档、离开 
tips|帮助框已开启。点击：之后只显示名称和价格
tips0|帮助框已关闭。点击：重新显示全部说明
tipsOn|帮助已开启
tipsOff|帮助已关闭
pause|停住时钟。仍可下令和放置建筑 
speed|左键：加速。右键：减速 
ping|在地图上为己方标出一处 
units|选取任意一方的任意单位并放到地面 
build|放置任意一方的任意建筑 
command|接管下一方的指挥 
ai|其他各方自行做些什么 
dig|你下令挖掘的全部段落中已完成的部分。方格表示正在挖的人
men|等待训练的人。每支新小队和每组车组都从这里抽调。你方基地每分钟带来三人，每占领一面旗帜再加四人。
army|场上人员和车组与本局上限的对比。遣散一些单位即可腾出名额。
tunnel|点击：选中并查看
supply|卡车把补给从地图边缘运到你的基地。路越长、附近占领的旗帜越多，每车就越值钱。守好道路。
surface|回到地面视角。
tunnels|查看你的地道。新的出入口、竖井和房间都从这里放置。
shared|这名玩家允许队友指挥他的单位。人人都能下令，以最后一道命令为准。
0|坦克正面能挨 {tf} 发火箭弹，侧面 {ts} 发，背面只有 {tr} 发。绕过去打。
1|基地一建成就买补给卡车。没有卡车就没有新物资。
2|从地图边缘到基地的路越长，每辆卡车带来的就越多。
3|独自在旗圈内站满 {hold} 秒，旗帜就归你。圈内有一个敌人，计时就停。
4|旗帜较少的一方会不断掉票。多占两面旗，对方掉得快一倍。
5|你占领的每面旗还会送来兵员，每分钟 {menmin} 人。
6|奔跑中的人几乎打不中。让一支小队开火，另一支前进。
7|掩体后的人射得更准，也更难被击中。按住 Ctrl 可看到哪里有掩体。
8|机枪能把人压在地上。被压制的小队无法瞄准，这正是前进的时机。
9|伤员能坚持不到两分钟。任何战友都能救起他，医护兵快一倍。
10|在医疗帐篷里待半分钟，伤员就能痊愈。
11|医疗帐篷会自动派救护车接回 170 米内的每一名伤员。
12|迫击炮射程 {mortar} 米，但近于 {mortarmin} 米就打不到。绝不要让它们落单。
13|烟雾既挡住你也挡住敌人。过街之前扔，不要走到一半才扔。
14|失去一座基地扣 {hq} 票，失去一个人扣一票。守不住的基地就别建。
15|老兵瞄得更准，装弹更快。趁小队还没打光就把它撤下来。
16|铁丝网能把人挡在你的机枪前。坦克则直接碾过去。
17|你的地雷不会炸自己人，但自己的炮弹照样会引爆它们。
18|树篱能藏身，墙壁能挡弹。要清楚自己趴在哪一种后面。
19|房屋是好掩体，直到第一发坦克炮弹到来。楼板会塌，上面的人也一起下去。
20|挖掘机负责建造所有建筑、挖掘所有长壕。要像保护坦克一样保护它。
21|研究中心会开启小地图，并解锁坦克、火炮、狙击手和空中支援。
22|两个带肩射导弹的士兵，就能赶走价值高出 {helix} 倍的武装直升机。
23|榴弹炮首发前需要 {setup} 秒展开，撤离需要 {pack} 秒。阵地要选好。
24|按住右键拖动：小队到达后会面朝那个方向。
25|战斗暂停时也能下达命令。
26|叛军的步枪散布大，偶尔还会卡壳。叛军在三十米内取胜，而不是九十米。
27|弹药车为周围所有小队和火炮补充弹药。把它停在房子后面：被击中就会爆炸。
28|己方炮弹也会炸死自己人，除非你关掉了这一项。落点要多看两眼。
30|选中狙击手，亲自透过他的瞄准镜射击。按住 Shift，十字线就稳住。
31|你也能只操控一名士兵：选中小队，点“操控士兵”，用 W A S D 移动。
29|工兵能修车，也能在没有门的墙上炸出一条路。
#sup
rate|每分钟，所有路线合计
route|{name}：{n} 辆卡车，每车 {v}，下一批{t}
route1|{name}：1 辆卡车，每车 {v}，下一批{t}
air|{name}：空投箱，约 {v}，下一批{t}
next|还有 {t}
soon|马上到
earned|累计收入
spent|累计支出
#side
west|西方
east|东方
rebel|叛军
title|选择阵营
enemy|敌方
goal|目标
tickets|旗帜，{n} 票
goal.d|占住 {n} 面旗中的多数，直到对方票数耗尽
legacy.d|摧毁对方总部和所有基地
fog|战争迷雾
fog.d|你只能看到部下所见
supply|补给
supply.d|补给到来的速度，各方相同
kit|战斗群
seats|席位
seats.0|无人指挥另一方
seats.1|敌军{how}，强度 {n} %
seats.n|多名水平不同的将军
rules|全部规则
rules.d|收入、部队上限、小地图、时间等
watch|观看电脑对战
watch.d|每个席位都由将军指挥，你只负责看
squads.goal|目标
squads.goal.d|守住旗帜，或全歼对方
sd.role|你的开局角色
sd.role.d|一方携带炸药，另一方等着他们
sd.rounds|回合数
sd.rounds.d|赢下过半回合者获胜
defend.waves|波数
defend.waves.d|一波比一波强
defend.strength|难度
defend.strength.d|每波来多少敌人
defend.first|准备时间
defend.first.d|你可以自己提前开始第一波
sandbox.enemy|另一方
sandbox.enemy.d|无人、会还击的靶子，或一名将军
sandbox.free|免费补给
sandbox.free.d|一切都不花钱
sandbox.instant|立即完成
sandbox.instant.d|建筑和人员无需等待
enemy.d|各自为战。点击更换各方军队
front.role|你的开局角色
front.role.d|防守方在工事中等待，进攻方来攻
front.reserve|预备队
front.reserve.d|在后方待命、召唤时驶来的单位
front.fort|工事
front.fort.d|防守方挖了多少工事
#mode
conquest|征服
legacy|最后的基地
front|前线
squads|小队战
sd|搜索与摧毁
defend|防守
sandbox|沙盒
tutorial|训练场
hold.open|夺取旗帜 {f}
hold.hot|争夺中：双方都不计时
hold.ours|我方占领，还需 {n} 秒
hold.theirs|敌方占领，还需 {n} 秒
relief|增援小队 {t} 秒后到
wipe|最后仍站着的一方获胜
sd.go|第 {n} 回合：把炸药送到 {m}
sd.guard|第 {n} 回合：守住 {m}
sd.lying|炸药掉落：去捡起来
sd.setting.att|正在 {f} 安放
sd.setting.def|敌方正在 {f} 安放
sd.set.att|{f} 的炸药在倒计时：别让他们靠近
sd.set.def|{f} 的炸药在倒计时：拆除它
sd.won|回合胜利
sd.won.blast|回合胜利：目标已摧毁
sd.won.wiped|回合胜利：敌方全灭
sd.won.safe|回合胜利：炸药已拆除
sd.won.time|回合胜利：时间到
sd.gone.blast|回合失败：目标被摧毁
sd.gone.wiped|回合失败：我方全灭
sd.gone.safe|回合失败：炸药被拆除
sd.gone.time|回合失败：时间到
front.ourhq|我方总部将在 {t} 后失守
front.theirhq|敌方总部将在 {t} 后失守
front.foes|敌方预备队 {t} 后到
defend.hq|敌人在总部内：{n} 秒
defend.hq.att|守住总部：{n} 秒
les.view.move|移动视角：[panUp] [panLeft] [panDown] [panRight]，或把指针推到屏幕边缘
les.view.turn|用 [turnLeft] 和 [turnRight] 旋转视角
les.view.zoom|滚动滚轮：先拉近，再拉到最远
les.view.map|拉到最远，战场就变成地图。蓝色 = 我方控制的地面：点击蓝色处
les.view.find|找到旗帜旁的侦察兵，点击他们上方的标志
les.view.lens|点击侦察兵，\u200b再按住 [lens]：亮处 = 他们看得见，暗处 = 看不见
les.view.pause|停住时钟：按 [pause] 或点击框住的按钮
les.view.done|你已熟悉视角
les.orders.select|点击小队上方的标志。点击一个人只选中他，双击则选中他的整支小队
les.orders.go|点击步枪小队，\u200b再在圆圈内点右键
les.orders.face|点击步枪小队，\u200b在圆圈内按住右键，沿箭头拖动后松开：他们会朝那边看
les.orders.attack|点击步枪小队，\u200b按 [attack]（攻击前进），\u200b再点击敌人
les.orders.back|点击步枪小队，\u200b按 [retreat]（后撤），\u200b再点击他们身后的圆圈
les.orders.queue|点击步枪小队，\u200b按住 Shift 右键点击第一个圆圈，\u200b再同样点击第二个
les.orders.done|他们听从命令
les.cover.out|点击步枪小队，\u200b再右键点击圆圈里的沙袋
les.cover.wall|他们被压制了：子弹让他们抬不起头。\u200b点击步枪小队，\u200b再右键点击沙袋：他们会爬到后面
les.cover.shield|现在沙袋挡住了子弹。\u200b点击步枪小队，\u200b再把指针移到卡片上的盾牌：它显示有几人得到掩护
les.cover.fire|点击机枪组，\u200b再右键点击敌人：子弹会压得他们抬不起头
les.cover.storm|他们不敢抬头：现在上。\u200b点击步枪小队，\u200b按 [assault] 或“自动”进行突击，\u200b再点击敌人
les.cover.done|火力加机动：这就是取胜之道
les.base.fob|打开“基地”标签，\u200b点击“前沿基地”卡片，\u200b再点击圆圈
les.base.lorry|打开“车辆与支援”标签，\u200b再点击“补给卡车”卡片
les.base.road|点击卡车：它会自己从地图边缘把补给运到你的基地
les.base.barracks|打开“基地”标签，\u200b点击“兵营”卡片，\u200b再点击圆圈
les.base.squad|打开“步兵”标签，\u200b再点击“步枪小队”卡片
les.base.done|部队可以壮大了
les.trench.dig|打开“工事”标签，\u200b点击“战壕”卡片，\u200b再按住左键从标记的一端拉到另一端
les.trench.man|点击步枪小队，\u200b再右键点击战壕
les.trench.hold|点击机枪组，\u200b同样右键点击战壕：两支小队会从红色箭头处来
les.trench.take|现在夺下他们的。\u200b点击步枪小队，\u200b按 [assault] 或“自动”进行突击，\u200b再点击敌人
les.trench.done|铁锹也是武器
les.armour.front|点击反坦克组，\u200b再右键点击坦克：从正面打，一发火箭弹作用很小
les.armour.side|点击反坦克组，\u200b右键点击坦克侧面的圆圈，\u200b到位后再右键点击坦克
les.armour.rear|点击反坦克组，\u200b右键点击坦克背后的圆圈，\u200b到位后再右键点击坦克：从背后一发就够
les.armour.flag|现在来一场真正的战斗：夺下他的旗帜。\u200b拖框选中两支小队，\u200b按 [attack]（攻击前进），\u200b再点击旗帜的圆圈
les.armour.keep|留在圆圈里守住旗帜：{n} / {of} 秒。敌人会从红色箭头处反扑
les.armour.done|绝不要正面硬拼坦克。旗帜决定胜负
front.theirhq.few|夺取敌方总部还需 {n} 人
front.theirhq.held|敌方总部剩余守军：{n}
front.ourhq.near|我方总部附近的敌人：{n}
#front
open|无人占领旗帜
even|势均力敌，旗帜 {a} : {b}
lead|我方领先 {a} : {b}，敌方掉票
behind|我方落后 {a} : {b}，我方掉票
all|所有旗帜都归我方
none|敌方占领了所有旗帜
taking|正在夺取旗帜 {f}
losing|旗帜 {f} 正被夺走
fight|争夺旗帜 {f}
last|最后的基地：不能丢
legacy|摧毁所有敌方基地
sandbox|自由场地，不计胜负
lesson|按地面上的标记行动
foeHolds|敌方占领 {n} 面旗
weHold|我方占领 {n} 面旗
foeHolds1|敌方占领 1 面旗
weHold1|我方占领 1 面旗
#unit
rounds|回合
held|占领秒数
men|人员
foe.rounds|敌方
foe.held|敌方
foe.men|敌方
#flag
title|旗帜 {f}
load|每车 {n}
loadTip|若在此建基地，每车运来 {n} 补给
nobody|无人
us|我方
them|敌方
ours|圈内我方人数
theirs|圈内已发现敌人
tip|圈内没有敌人时站满四十秒，旗帜就归你。经过己方旗帜的卡车会多带五分之一。
#cap
fight|争夺中
take|我方正在夺取
slip|我方正在失去它
foeslip|敌方正在失去它
lose|敌方正在夺取
enemy|敌方正在夺取
#map
locked|无地图信号
needResearch|建造研究中心
needRadar|购买雷达车
work|进行中：{n} %
offTip|目前这张地图只显示你自己人看到的东西。完整画面来自：{name}。点击即可订购。
never|规则中已关闭
on|地图信号正常
tip|左键：看向该处。右键：派出所选单位。双击：大地图 
tip0|地图画面来自研究中心，叛军则来自雷达车。你仍可在此移动视角 
title|地图
keys|左键：移动视角|右键：派出所选单位
close|关闭
new|新地图
mix|随机惊喜
code|地图代码
code.h|代码相同，地形就相同。发给朋友，或输入一个。
badcode|这不是地图代码
working|测绘中
failed|无法绘制这块地形
seed|种子
sheet|图幅 {n}
scale|米
grid|方格 = {n} 米
facts|{size}，{towns}
v0|没有村庄
v1|一座村庄
vn|{n} 座村庄
f1|一面旗
fn|{n} 面旗
paste|输入或粘贴代码
new.h|条件相同，换一块地形。
mix.h|换地形，也换条件。
own|己方
foe|敌方
free|无主旗帜
base|己方基地
#tab
base|基地
def|工事
inf|步兵
veh|车辆与支援
queue|训练中
queue0|没有训练中的单位
#card
ordered|已订购，{s}后就绪。Shift + 点击再买一个
ordered0|已订购。Shift + 点击再买一个
free|免费
need|需要{name}
needAny|需要一座基地
base|一座基地
needs|需要
limit|已达上限
poor|还差 {n} 补给
men|还差 {n} 名待训兵员
cap|部队已满
ready|就绪
place|点击后放到地面
wait|生产中
max|{n}/{m}
air|没有空域
unique|场上已有
section|每段
each|每个
keys|左键：一个|Shift + 左键：五个|右键：退回一个
trench|战壕
lorries|你的基地还能容纳 {n} 辆卡车
armyFull|部队已满
armyFull2|遣散一支小队才能再叫一支
left|{s} 秒
takeback|点击退回一个
buyStrike|点击购买。购买后在下方待命，直到你使用
#short
barracks|兵营
factory|工厂
research|研究中心
twall|水泥墙
hedgehogs|反坦克桩
mgnest|机枪巢
tower|塔楼
hatch|地道口
tunnel|地道口
tile|地道
dump|补给堆
charge|C4 炸药
aidpost|地道救护站
tbarracks|地道兵营
bunker|碉堡
dline|防线
sandbags|沙袋
camonet|伪装网
wire|铁丝网
mines|地雷
ied|简易炸弹
ah64|AH-64 武装直升机
#silo
wait|发射井仍在准备
ready|就绪
armed|选择目标
arming|后可发射
halt|受损：准备中断
spent|导弹已发射
ownReady|我方发射井就绪
own|我方发射井准备中
foeReady|敌方发射井可以发射
foe|敌方发射井
launch|导弹已升空
tipOwn|所有人都看得到这个倒计时。守住发射井。点击：查看
tip|在倒计时结束前摧毁它。点击：查看
#sel
pull|正在拆除
pulldig|挖掘机正在拆除
pullwait|{n} 秒后开始拆除
team0|A 组
team1|B 组
team2|C 组
teamTip|点击：只有这些人执行下一道命令
ammo|弹药
cover|掩护
coverTip|{m} 人中有 {n} 人躲在能挡子弹的东西后面。满盾：墙、战壕或房屋。半盾：低矮掩体。空盾：暴露在外。
rearm|自动补弹
thrift|节省弹药
on|开
off|关
rearmTip|开：没有战斗时，他们会自行到最近的基地、补给堆或弹药车取弹药。
thriftTip|开：只打打得中的目标，不向灌木和窗户射击。
roster|按姓名显示
rosterOff|返回命令
role|职务
name|姓名
weapon|武器
health|健康
kills|击杀
xp|经验
down|歼敌
hulls|击毁
hull|车体
nothit|未中弹
hitside|中弹：{s}
front|正面
side|侧面
rear|背面
chosen|已选 {n} 人
chosen1|已选 1 人
whole|全队
downFor|负伤，{s} 秒
chosenTip|只有选中的人会执行下一道命令，并因此脱离小队。点击可重新选中全队。
manUse|左键：选中|Shift + 左键：加选|双击：查看
fallen|阵亡
treated|有人在救他
bleeding|若无战友赶到，他会失血而死
squadNew|组成小队
section|{n} 组
menN|{n} 人
man1|1 人
drones|无人机
nodrone|没有可用的无人机
launching|无人机起飞中
inair|空中
ready|全部就绪
next|下一架
atbase|在基地
nodrones|离基地太远
xpTip|击杀一人两分，一辆车四分。每升一级：瞄得更稳，装弹更快，意志更强。
moreMen|还有 {n} 人
lastYou|你的命令
armTip|正面、侧面和背面还能承受的火箭弹数。标记显示中弹位置。
wounded|车上伤员
cabin|已用座位
crew|车组
stats|数据
watch|跟随
watchTip|视角跟随它
statsTip|与同类相比的射程、装甲和伤害
autobuild|自动建造
gMove|移动
gFire|开火
gHabits|习惯
gHand|亲自操控
unfold|更多
fold|收起
unfoldTip|他们会自己做什么，以及如何拆分和遣散。保持你离开时的开合状态。
autobuildTip|开：自行开往下一处未完成的工地。
building|建造中
halted|停工
noworker|等待挖掘机或工兵
burning|起火
is.hq|补给在此到达：走公路，并每两分钟空投一次。可训练挖掘机和补给车。
is.fob|其他建筑都建在它周围。补给在此到达，附近的士兵和火炮会得到补充。
is.toll|失去它将损失 {n} 票。
rallied|新兵会走到标记处。右键可移动标记
rally|右键点击地面：新兵在那里集合
silo|严重受损时停止准备。地图上所有人都会收到警告。
workers|施工人数
garrison|已驻守位置
crates|弹药
beds|床位
units|{n} 个单位
men|人员
vehicles|车辆
more|还有 {n} 种
kindTip|左键：只命令这些。双击：只选这些。Ctrl：排除这些
seen|发现 {n}
ally|盟友
enemy|敌方
owner|由 {name} 指挥
shared|{name} 共享
sharedYou|由你共享
last|最后一道命令来自 {name}
share|共享
unshare|收回
shareTip|队友也可以指挥。大家都能看到最后是谁下的令。
squadsN|{n} 个班
#good
rifle|守地盘，清剿房屋
mg|压制所见之敌
at|打坦克，背后最好
recon|看得远，会飞无人机
engineer|修理、布雷、炸墙
manpads|击落敌机
mortar|炮击看不见的目标
sniper|远距离狙杀单兵
atgm|远距离摧毁坦克
support|把弹药送到前线
sf|老兵，可空降
medevac|救回伤员
hqguard|守卫总部
outpostcrew|驻守前哨
runner|把箱子送到前哨
crew|失去车辆的车组
tank|击破坦克与据点
ifv|载兵并一同作战
apc|把士兵送到前线
mrap_west|不怕地雷和步枪
mrap_east|不怕地雷和步枪
technical|快、便宜、脆弱
rebel4x4|快速运送士兵
art|炮击看不见的目标
aa|击落敌机
heli|从空中猎杀坦克
uh60|空运士兵越过一切
hind|能载兵的武装直升机
landdrone|钻到坦克下引爆
radar_truck|带来地图与外援
digger|挖战壕，盖建筑
lorry|运来补给
ammo|为周围所有人补弹
ambulance|把伤员送到帐篷
bridgelayer|在水上架桥
utility|拖炮、干扰无人机
#ord
keepit|保留 {n}%
scope|瞄准镜
sight|炮手瞄具
man|操控士兵
scope.tip|透过他的瞄准镜亲自射击。滚轮变倍，Shift 屏息，Esc 返回。其他人继续作战。
sight.tip|透过炮手的瞄具亲自瞄准。点击开火，滚轮变倍，Esc 返回。
man.tip|由你操控这一名士兵：W A S D 移动，鼠标瞄准，点击开火。Esc 交还。
auto|自动
crouch|蹲姿
prone|卧姿
attack|攻击前进
secure|控制
securearea|控制区域
bound|交替跃进
stop|停止
clear|清剿房屋
breach|炸墙
retreat|后撤
fly|亲自驾驶
drone|无人机
hunt|自主猎杀
bombard|火力任务
smoke|烟雾
freefire|自由开火
holdfire|停火
mixed|混合
split|拆分
alone|单独编组
watch|跟随
merge|合并
disband|遣散
scrap|退还
direct|手动瞄准
shell|炮击
vsmoke|放烟幕
leaf|砍枝伪装
flares|热诱弹
unload|下车
trench|挖战壕
norally|取消集合点
pulldown|拆除
sure|再按：+{n}
sure0|再按一次
again|再按一次
launch|发射
launch.tip|点击目标。所有人都会听到警报，二十秒后命中。
assault|突击
grenade|手雷
rocket|火箭弹
fire|火力任务
dig|挖掘
ambush|伏击
auto.tip|自行选择姿势：平静时奔跑，在掩体旁蹲下，激战时卧倒。
crouch.tip|蹲下：瞄得更稳，中弹几率减半，速度较慢。
prone.tip|卧倒：最难被击中和发现，速度最慢，无法越墙射击。
attack.tip|前进，途中遇敌就停下战斗。
secure.tip|占领该处，然后散开，警戒四周。
bound.tip|一组掩护，另一组前进，轮流进行。
stop.tip|放弃所有命令，原地坚守。
clear.tip|点击房屋：先扔手雷，再逐层清剿到屋顶。
breach.tip|点击墙壁：用炸药或火箭弹打开入口。
retreat.tip|先放烟，再面向敌人轮流后撤。连按两次：一路撤回最近的基地。
fly.tip|操控一架无人机。W A S D 或鼠标转向，点击俯冲，Esc 交还。
drone.tip|点击目标或地点。操作员会把它飞过去。
auto_.tip|开：可用的无人机会自行攻击射程内发现的目标。
hunt.tip|开：可用的无人机会自行攻击射程内发现的目标。
fire.tip|点击圈内一处：火炮会持续轰击，直到你叫停。
shell.tip|点击一处：主炮轰击那里的地面，无论是否看得见。
smoke.tip|点击一处：那里会升起一道烟墙。
hold.tip|自由开火：看见敌人就打。停火：不挨打就不开枪，适合伏击。点击切换。
split.tip|把小队分成两半。
alone.tip|选中的人单独组成一支小队。
watch.tip|视角跟随。
merge.tip|把所有选中的小队合并为一支，最多十四人。
disband.tip|让他们回家。每个人都重新成为待训兵员。按两次。
direct.tip|由你瞄准：炮口跟随鼠标，点击开火。
vsmoke.tip|在车体前方放出烟墙，争取脱身时间。
leaf.tip|砍下树枝绑在车上：需要十二秒，40 米内要有树或灌木。停着不动时，敌人要靠近得多才能发现它，直到它开火。
flares.tip|用高温诱饵引开飞来的导弹。
unload.tip|所有人从安全的一侧下车。
trench.tip|在地面画线，它就沿线开挖。
norally.tip|新兵重新在门口等候。
pull.tip|退还一半价钱，受损则更少。再按一次则保留。
pulldown.tip|退还一半价钱，受损则更少。再按一次则保留。
ambush.tip|停火并压低身子，等敌人靠近。
share.tip|队友也可以指挥。
#do
move|移动中
bound|交替掩护前进
man|前往岗位
garrison|进驻中
tunnel|进入地道
dig|挖掘中
work|建造中
repair|修理中
heal|前往医疗帐篷
revive|救助伤员
tend|先包扎伤员
rearm|取弹药
pulldown|拆除中
mount|上车中
board|上车中
hold|就位
#state
bad|重伤
incover|在掩体后
inhouse|在屋内
intrench|在战壕内
pin|被压制
go|移动中
set|就位
idle|待命
arm|装填中
engine|发动机损坏
track|履带断裂
rearm|取弹药
fix|修理中
leaf|正在砍树枝
fight|交战中
build|建造中
home|就绪
#nofire
range|超出射程
line|没有射界
armour|装甲太厚
load|装填中
wait|等待时机
ammo|没有弹药
hold|停火
arc|转不到那边
low|炮管太高
moving|必须先停下
crew|没有车组
nogun|没有武器
min|距离太近
#rank
0|列兵
1|下士
2|中士
3|上士
#rk
0|列兵
1|下士
2|中士
3|上士
v0|新兵
v1|见习
v2|老练
v3|王牌
#job
driver|驾驶员
gunner|炮手
commander|车长
loader|装填手
pilot|飞行员
digging|挖掘中
driving|行驶中
waiting|等待任务
loaded|满载返回
fetch|去装货
resup|分发弹药
bridge|架桥就绪
nobridge|桥已架好
radar|雷达转动中
#house
look|楼层
c|下
r|顶
cellar|地下室
roof|屋顶
floor|{n} 层
send|右键派小队到那里
any|房屋
floors|层数
men|屋内人数
posts|门窗位置
tip|选中小队后右键：进驻。数字显示该楼层。
house_small|小房子
house|房子
farmhouse|农舍
barn|谷仓
shed|棚屋
dacha|乡间小屋
shop|商店
village_school|乡村学校
town_hall|市政厅
church|教堂
block5|居民楼
block9|高层居民楼
block_tower|塔楼
office|办公楼
factory_hall|厂房
warehouse|仓库
garage_row|车库
pipe_bridge|管道桥
desert_house|土坯房
desert_villa|别墅
desert_shop|集市商店
desert_ruin|废墟
mudhouse_s|土坯房
mudhouse_m|土坯房
mudhouse_l|院落
waterwheel|水车
caravanserai|商队驿站
castle|城堡
citywall|城墙
citywall_broken|残破城墙
hiphouse_s|村舍
hiphouse_m|村舍
flathouse|平顶房
oldtown_hall|老市政厅
clock_tower|钟楼
#bar
mines|地雷
wire|铁丝网
dig|挖掘
smoke.tip|点击 {n} 米内的一处。烟雾会遮住双方 {s} 秒。
grenade.tip|点击 {n} 米内的地点、窗户或战壕。
rocket.tip|点击 {n} 米内的车辆、墙壁或窗户。坦克正面能挨 {tf} 发，侧面 {ts} 发，背面 {tr} 发。
fire.tip|点击 {m} 到 {n} 米之间的一处。炮弹需要几秒才到。
drone.tip|点击目标。对车顶和背面最有效。
mines.tip|每段有几枚地雷。自己人知道它们在哪里。
wire.tip|把人拖在火力之下。坦克会直接碾过。
dig.tip|画一条战壕。一台挖掘机抵得上七个人。
#none
smoke|没有烟雾弹了
grenade|没有手雷了
rocket|没有火箭弹了
fire|没有炮弹了
drone|没有可用的无人机
#form
now|队形：{name}
auto|自动
column|纵队
staggered|交错
wedge|楔形
line|横队
auto.tip|他们按前方地形自己选：公路、树林和巷子里走纵队，开阔地走楔形，敌人近了就排成横队。
column.tip|一个跟着一个。什么缺口都能过，但先碰上敌人的只有前面几个人。
staggered.tip|路两边各一列，前后错开。公路上走得快，两侧都有人盯着。
wedge.tip|尖兵在前，两翼在后。适合开阔地：前方和两侧都能开火。
line.tip|所有人并排，每支枪都朝前。适合接敌前的最后几十米。
#drill
direct|正面
auto|自动
flank|侧翼
pincer|钳形
line|散兵线
smoke|烟幕
trench|清剿战壕
house|清剿房屋
pillbox|清剿碉堡
creep|潜行
breach|炸墙
spread|散开
direct.when|敌人弱，距离近
direct.tip|分组跃进直冲过去，掩护组越过前进者射击。
auto.when|拿不准时，由班长决定
auto.tip|队长观察地形，自行选择其他打法之一。
flank.when|正面坚固，侧面空虚
flank.tip|一组压制，另一组绕过去打侧面。
pincer.when|满员小队打一个据点
pincer.tip|两组两侧，同时发起。
line.when|开阔地，防守薄弱
line.tip|排成一线，边走边打。适合开阔地和薄弱防守。
smoke.when|没有掩护，前方有机枪
smoke.tip|先放烟，趁烟散之前穿过去。
trench.when|敌人在战壕里
trench.tip|手雷扔过壕沿，跳进去，从一头清到另一头。
house.when|敌人在房屋里
house.tip|向窗户射击，在门口集结，逐层清剿。
pillbox.when|敌人在碉堡里
pillbox.tip|用烟遮住射孔，从死角接近，用炸药或火箭弹。
creep.when|敌人还没发现你们
creep.tip|压低身子慢慢走，靠近之前不开火。
breach.when|门有人守，墙不厚
breach.tip|不走门：打开墙壁从那里进去。
spread.when|遭到迫击炮或火炮射击
spread.tip|人员拉开间距。适合遭受迫击炮和火炮轰击的地段。
#step
close|接近中
win|在窗边：压制
door|跃进到门口
stack|在门口：就绪
floor|{n} 层：交战
search|{n} 层：搜索
jump|跳入战壕
along|沿壕清剿
rush|冲锋
peek|在门口：探视
nade|扔手雷
smoke|放烟
flank|迂回中
pin|压制中
charge|安放炸药
roof|到达屋顶口
done|已控制
left|那里还有 {n} 名敌人
plan|观察地形
#trench
fire|射击壕
comm|交通壕
sap|窄壕
pit|散兵坑
dugout|掩蔽部
tank|反坦克壕
fire.tip|齐胸深，带射击踏台。每四米可站两人。
comm.tip|更深，没有踏台：人员可在阵线间隐蔽行走。
sap.tip|又窄又快。可在火力下向前挖。
pit.tip|一个圆坑，可容四支步枪、一挺机枪或一门迫击炮。点一下挖一个。
dugout.tip|壕壁中的有顶房间。炮弹伤不到里面的人。
tank.tip|五米宽：坦克会陷在里面。挖出的土堆在你这一侧。画一小段，就是一个供己方坦克使用的掩体：只露出炮塔。
facing|朝向
facing.tip|敌人来的一侧：踏台和胸墙朝向那边。点击可调转。
undo|撤销
undo.tip|退回最后一段。
digger|挖掘机
squad|小队
room|可容纳
how|按住并拖画，或逐点点击。按 R 加滚轮切换样式。
how1|点击要挖的位置。
#ttype
fire|射击
comm|交通
sap|窄壕
pit|散兵坑
dugout|掩蔽部
tank|反坦克
#shape
line|随手画
zigzag|之字形
sawtooth|锯齿形
square|方齿形
snake|蛇形
ring|环形
straight|直线
bays|壕湾
line.tip|完全照你画的走。
zigzag.tip|最常用：爆炸和扫射都不会超过一段。
sawtooth.tip|长边朝敌，短边后折。正面火力最多。
square.tip|直角转折，最能挡破片，挖得最久。
snake.tip|弯道平缓，走得快，防护稍差。
ring.tip|环形阵地。拖动决定大小。
straight.tip|两点间最短。一发炮弹就能扫清全段。
bays.tip|射击壕湾，中间有土墙隔开。
#direct
how|鼠标瞄准，点击开火，Shift：机枪，右键行驶
end|交还车组
ready|已装填
#jet
missiles|导弹
guns|机炮扫射
missiles.tip|向圈内最危险的目标发射两枚导弹。
guns.tip|机炮沿一条线扫射。先点中点，再点方向。
#pull
end|完成
how|点击你的建筑。再次点击已标记的即拆除
marked|已标记 {n} 个，返还 {r} 补给
#chip
men|场上人数
men.tip|你在战场上所有能走动的人。点击全部选中 
radio|无线电记录
hq|指挥
radio.tip|点击：查看无线电通话和发生的事件 
log|无线电
strike.tip|点击，再点击目标
airstrike|空袭
nuke|核弹
barrage|炮火覆盖
napalm|凝固汽油弹
jdam|制导炸弹
supply|空投补给
none|没有可用的打击。在车辆页购买
#chat
hint|回车发送，Tab 切换接收者
all|所有人
team|己方
#al
flagOurs|旗帜 {f} 归我方
flagOurs2|趁他们反扑前挖好工事
flagLost|旗帜 {f} 失守
flagLost2|只要敌方占得更多，我们就会掉票
flagFight|敌人在旗帜 {f}
flagFight2|不到四十秒就会失守
baseHit|{name}遭到攻击
baseHit1|正遭炮击
baseHit2|严重受损
baseLost|{name}被摧毁
hqLost2|可以再建一座：卡片在“基地”页
gaveOwn|他的士兵还在：现在由你指挥
gaveFoe|少了一个对手
noBase|没有基地就不再有补给送达。请新建一座：卡片在“基地”页
aid|你的军队前来支援
aid1|一台挖掘机正沿道路驶来，不收费用。把前沿基地放在安全的地方，它就会开工
aid2|送来 {n} 补给，用于新建前沿基地
foeBase|敌方基地已摧毁
tollUs|我方因此扣 {n} 票
tollFoe|敌方因此扣 {n} 票
cap|{name}正被占领
cap2|敌人在里面
taken|{name}被敌方夺走
strike|打击来袭
strike2|{name}：离开标记区域
wave|第 {n} 波来袭
charge|{f} 的炸药在倒计时
charge1|别让他们靠近
charge2|赶过去拆除
roundWon|第 {n} 回合胜利
roundLost|第 {n} 回合失败
#ln
pulled|{name}已拆除，+{n}
pulled0|{name}已拆除
foePulled|敌人拆除了{name}
unplan|{name}已取消，+{n}
flagFoe|敌方夺取了旗帜 {f}
strikeReady|{name}可以呼叫
ready|{name}前来报到
built|{name}已建成
lost|损失：{name}
foeLost|摧毁：{name}
taken|我方夺取了{name}
squadLost|{name}全员阵亡
jetLost|{name}被击落
jetReady|{name}再次就绪
jetBack|{name}返航中
ping|{name}：{what}
out|{name} 出局
men|{n} 人
man|1 人
miss|无命中
hurt|{name}受损
fire|{name}遭到攻击
rank|{name} 晋升为{rank}
drone_hit|无人机命中目标
drone_lost|无人机损失
drone_down|无人机被击落
waveNext|第 {n} 波：
waveOver|第 {n} 波已击退
noBridge|他们的架桥坦克没了
crossing|他们的桥已架过河
charge_take|我方拿到炸药
charge_drop|炸药掉在地上
charge_disarm|有人正在拆除炸药
charge_safe|炸药已拆除
charge_blast|目标已摧毁
relief|增援小队 {t} 秒后到
reliefHere|增援小队已到
reserve|{name}正在路上
gone|{name} 已离开
goneAi|{name} 已离开，由电脑指挥他的部队
goneShare|{name} 已离开，他的部队听你指挥
back|{name} 回来了
took|{name} 接管了电脑的一支部队
tookg|{name} 接替 {g}
yours|这些部队现在由你指挥，之前由电脑指挥
gaveup|{name} 认输了
vote.asked|{name} 想放弃这场战斗
vote.failed|我方继续战斗
vote.passed|我方放弃这场战斗
#ping
look|看这里
attack|攻击这里
defend|守住这里
danger|危险
help|需要支援
ok|正在赶去
no|目前人手不足
#net
lost|你从一场战斗中掉线了
wait|等待 {name}
none.s|此版本无法连接其他电脑。
none.t|和朋友一起玩需要你自己的一份拷贝
none|这个浏览器不让此页面连接其他电脑。自己架设服务器则到处可用。
how.1|下载 OpenFilade 的源代码，在终端里打开它的文件夹。
how.2|运行 <code>npm install</code>，然后运行 <code>npm run relay</code>。
how.3|打开它显示的地址，并把同一地址发给朋友。打开它的人都会在这个页面相遇。
source|获取源代码
none.ai|改为与电脑并肩作战
connecting|正在向服务器查询开放的对局
state.off|未连接
state.connecting|连接中
state.on|已连接到 {where}
state.failed|没有连接
why.server|服务器没有响应。它可能已关闭，或者你的网络断开了。
why.blocked|此页面不允许连接服务器。
why.old|服务器使用较新的游戏版本。请重新加载页面以更新。
retry|重试
update|版本 {v} 已发布。请重新加载页面以更新。
ping|{n} 毫秒后响应
ms|{n} 毫秒
no.full|这局的席位已满。
no.over|这场战斗已结束。
no.pass|密码不对。
no.blocked|房主不让你进入。
no.older|这局的版本比你的旧。需要房主更新。
no.newer|这局的版本比你的新。请重新加载页面以更新。
no.other|这局的版本与你的不同。请双方都重新加载页面。
no.gone|已经没有使用此代码的对局。
no.two|有多场对局使用此代码：{who}。请在列表中选择你要加入的那一场。
no.server|服务器没有响应。
left.kick|房主把你请出去了。
left.early|你在第三分钟之前就认输了。现在由一位将军指挥你的士兵，你的手册里会记上你中途离开。
left.closed|房主关闭了对局。
left.lost|与对局的连接中断。
lost.d|{place}在没有你的情况下继续。你的席位还保留 {t}。
rejoin|重新加入
forget|算了
foul.t|这场战斗不公平
foul.name|{name} 的页面以你的名义转发了不属于你的命令。
foul.less|{name} 的页面扣下了你的命令。
foul.many|{name} 的页面允许有人下达超出规则数量的命令。
foul.sign|你的页面不会为这场战斗签名。
foul.who|房主
foul.leave|离开战斗
foul.block|离开并屏蔽
foul.stay|留下
sys.join|{name} 来了
sys.leave|{name} 离开了
sys.kick|{name} 被请出
sys.host|{name} 现在是房主
sys.rules|{name} 更改了规则
down|连接中断，正在重试
who.server|已连接。打开 {where} 的人都能加入。
who.room|已连接。能打开此页面并已登录的人都能加入。
here.n|现在还有 {n} 人在这里。
here.1|现在还有一人在这里。
here.0|这里还没有别人。
state.shut|未登录，或未获准进入
room.t|别人在这里看不到你
room|在此页面一起玩，需要登录并拥有此页面的访问权限。请登录后重新加载页面。如果你已经登录，请让页面的所有者把它分享给你。
joining|正在敲门
slow.seek|还没有人用这个代码开设游戏，继续寻找中。
slow.host|房主的电脑反应较慢，仍在敲门。
connecting.r|正在查看谁在这里
why.room|别人在这里看不到你。
no.host|房主没有响应。也许他刚刚离开。
who.direct|浏览器直连：收到你邀请的人都能加入。
wait.left|{t} 后由将军接管
wait.lost|正在等待 {name}，连接已断开
wait.join|正在等待 {name}，马上回来
wait.slow|正在等待 {name}，他的电脑跟不上
wait.me|你的电脑落后了，其他人正在等它
wait.host|正在等待 {name} 的电脑，战局由它承载
wait.hub|正在等待承载战局的电脑
wait.drift|正在等待 {name}，他正在重新获取战局
left.gone|这局游戏已经不存在了。
left.over|这场战斗已经结束了。
left.drift|你的电脑一再算出与其他人不同的战局。请重新加载页面，并尽量使用和他们相同的浏览器。
drift.t|从其他人那里重新开始
drift|你的电脑算出的战局与其他人不同。它会取得其他人的战局，然后从那里继续。
late.t|你将接管一支军队
late|这场战斗已经开始。到目前为止由电脑将军指挥这些士兵，在你跟上进度之前他会继续指挥，之后他们就听你的。
watch.t|你将观战
watch|这场战斗已经开始，各方都有人了。你能看到一切，也能聊天，但不能下达命令。
who.free|已连接。世界各地只要打开了游戏的人都可以加入。
why.meet|公共集合点都没有回应。可能是你的网络断开了，或者这个网络不允许通过。你们也可以互发代码，不经过集合点直接对战。
codes|用代码对战
first.t|上线
first|你的浏览器通过公共集合点寻找其他玩家：这些免费服务器不属于我们。另有几台同类服务器帮助你们的网络互相连通。战斗则直接在你们的电脑之间进行。所以和你一起玩的人能看到你的网络地址，这些服务器也能看到。你在大厅里写的内容，所有人都能看到。
first.yes|上线
first.no|暂不
#wave
who|来的是谁
wave|波次
start|立即开始
start.tip|不必等时钟。剩余准备时间的补给会立即发放。
look|他们从这里来。点击：看向那里
next|准备
now|守住基地
in|倒计时
alive|剩余
probe|一支侦察队前来试探
mixed|步兵与轻型车辆
armour|坦克与迫击炮
storm|大量步兵
guns|炮兵先行
drones|无人机与突击队
air|直升机
iron|全是装甲
heavy|重型火箭
all|所有兵种齐上
more|此后越来越强
then|下一波
#sand
ai|电脑玩家
units|放置单位
place|点击：放下。拖动：决定朝向
wipe|清除
wipe.tip|清除圈内的一切。滚轮：调整圆圈大小。
wipe2|圈内的一切都会消失
heal|治疗
heal.tip|让选中的单位完全恢复。
now|你现在指挥{side}
rests|已关闭。他的人只会自卫
nobody|无人指挥这一方
thinks|正在观察战场
thinks2|思考中
level|强度
number|数量
vet|经验
alone|场上没有其他人。
spot|下一个位置
orders|他们的命令
attack|进攻
attack.tip|他们会扑向对方最近的单位、基地或旗帜，然后是下一个。
hold|在此防守
hold.tip|他们留在附近：小队进驻周围房屋，被赶走后会回来。
stand|原地不动
stand.tip|他们留在原地，只会还击。
own.tip|这一方由你亲自指挥。
led.tip|这一方由一名将军指挥。请先在电脑玩家面板中将其关闭。
#reserve
reserve|预备队
empty|空
call|调来
#gear
nades|手雷
smokes|烟雾弹
drones|无人机
vsmoke|烟幕弹
leaf|树枝伪装
flares|热诱弹
c4|炸药
#stat
men|人数
fire|火力
range|射程
plate|可承受火箭弹
plateV|正面 {a}，背面 {c}
tank|对坦克
tankV|{n} 发
tankV1|1 发
sight|视野
time|时间
hp|强度
speed|速度
seats|座位
posts|岗位
tdepth|深度
twidth|宽度
ttime|挖掘机，10 米
delay|到达时间
line|每段价格，拖出一条线
#rel
from|你接替{g}
yours|这支部队现在归你指挥
sep|，
with|战友：{n}
more|另外 {n} 人
go.hq|前往总部
go.base|前往基地
go.men|前往我的部队
ok|知道了
#out
gave|你已认输
lost|你的一方已被击败
t|其他人仍在战斗，从现在起你只能观战。
free|现在离开不会再有任何损失。
stay|继续观战
war|回到前线
menu|主菜单
#vote
who|{name} 想放弃这场战斗
mine|你已询问我方是否认输
sum|{n} 人中 {a} 人同意，需要 {m} 人
stop1|只要 1 人反对就继续战斗
stop|{n} 人反对就继续战斗
none|加入三分钟后才有表决权
yes|认输
no|继续战斗
#sb
player|玩家
kills|击杀
lost|损失
veh|车辆
bases|基地
supply|补给
ping|延迟
us|我方
them|敌方
flag|面旗
flags|面旗
out|出局
bot|电脑
doing|现在
at|在 {p}
fights|在 {p} 交战
fight|交战中
goes|前往 {p}
moves|行进中
home|在基地
none|场上无人
men|人数
person|名玩家
people|名玩家
#tag
tbarracks|兵营
aidpost|救护站
#note
seats|{m} 人中只有 {n} 人有座位，其余在旁边等候
noroute|没人能到那里
cutoff|其中 {n} 人过不去
poor|补给不足
men|待训兵员不足
cap|部队已满
nothing|那里没什么可做
tied|前哨的战壕不能拆
nosource|附近没有弹药
outpostdry|前哨弹药耗尽
basedry|基地弹药耗尽
notent|附近没有医疗帐篷
healthy|没有人受伤
noammo|没有弹药
near|太近
far|够不到
vempty|车辆无人驾驶
notow|无法牵引
nolanding|没有降落的空间
noentry|无法进入
captured|已接管
vlost|车辆损失
taken|被敌方夺走
supplydrop|补给箱已落地：{n}，先到先得
soldiers|这是士兵的活
nodigger|没有人能建造它。请在指挥部训练一台挖掘机
scrapfire|起火：车组弃车
notyet|现在不行
notools|需要带工具的工兵
nosmoke|没有烟雾弹了
nopad|没有空闲停机坪
nolink|必须连接地道或出入口
nodrone|没有可用的无人机
nocrates|基地物资太少
nocargo|没有可卸的东西
nobridge|车上没有桥
nobase|没有基地了
nobank|这里河岸不稳
need|需要先满足其他条件
lorrystuck|一辆卡车找不到路
lastbase|最后的基地不能拆
gift|队友送来 {n} 补给
full|已满
dronedone|无人机的目标已消失
driver|驾驶员中弹，由下一人接替
cratetaken|敌方抢走了补给箱：{n}
cavein|地道塌方
cant|这个单位做不到
block|有东西挡路
baseempty|基地没有无人机了
auto|自动行驶
track|履带被打断
engine|发动机中弹
dronefar|离无人机太远
dronebusy|操作员正在操控
noline|没有清晰射界
line|没有清晰射界
nogap|这里没有需要架桥的地方
noleaf|附近没有树或灌木
leaffull|已经盖满树枝
widegap|太宽，桥不够长
whole|没有损坏
limit|已达上限
routed|溃退中
prisoner|俘虏一人
captured_men|我方有人投降
talks|俘虏开口了，已标在地图上：
freed|被俘的弟兄重获自由
turned|{n} 名俘虏倒戈，现为我方作战
defected|我方 {n} 名被俘士兵投向敌军
sinking|正在下沉
armour|打不穿这种装甲
range|超出射程
edge|地图之外
water|水面
base|需要一座基地
rock|坚硬岩石
hatch|从出入口开始
busy|正忙
rev_edge|停在地图边缘
rev_water|停在水边
rev_house|停在房屋前
rev_wreck|停在残骸前
rev_trench|停在战壕前
rev_block|有东西挡路
bridge_west|一辆架桥坦克从西面来
bridge_east|一辆架桥坦克从东面来
bridge_north|一辆架桥坦克从北面来
bridge_south|一辆架桥坦克从南面来
bridge|一辆架桥坦克正在赶来
stalled|进攻受阻，伤亡过大
tend|那里有伤员：先为他包扎。再次下达同一命令，他们会立刻出发
nocharge|没有炸药也没有火箭弹对付这面墙
#why
men|待训兵员不足
cap|部队已满
base|需要一座基地
rock|坚硬岩石
hatch|从出入口开始
nolink|必须连接地道或出入口
under|下面有地道
cool|尚未就绪
done|已经完成
deep|太深
wall|需要壕壁
join|末端离战壕太远
far|离基地太远
near|离基地太近
block|有东西挡着
notrench|必须从战壕开始
blocked|有东西挡着
steep|太陡
water|水面
road|道路须保持畅通
edge|地图之外
enemy|敌方地盘
poor|补给不足
supply|补给不足
need|需要先有别的东西
limit|已达上限
house|这里有房屋
trench|这里有战壕
short|太短
long|太长
fog|看不见
range|够不着
unit|这里有单位
notyet|这里不行
load|装填中
loading|装填中
los|没有射线
line|没有射线
noline|没有射线
outrange|超出射程
min|太近
ammo|没有弹药
empty|没有弹药
crew|炮位无人
armor|伤不了这种装甲
armour|伤不了这种装甲
turn|炮塔正在转动
low|炮管压不到那里
moving|必须先停下
nogun|没有可瞄准的炮
#help
pinned|被压制
scope|亲自射击
scope.tx|他看得比你的画面更远。[scope] 让你亲自透过他的瞄准镜观察：滚轮变倍，Shift 稳住十字线，点击开火。
man|单独一人
man.tx|[man] 让你成为这个小队里的一名士兵。W A S D 移动，鼠标瞄准，点击开火。Esc 交还。
pinned.tx|子弹让他们抬不起头：几乎不能射击，也几乎不能移动。右键点击树篱或墙，他们会爬到后面。我方火力或烟雾能让他们喘口气。
contest|旗帜争夺中
contest.tx|双方都站在圆圈里，谁也占不了。赶走最后一个敌人，你的颜色才会继续填满。
ammo|弹药耗尽
ammo.tx|他们几乎一个弹匣都不剩了。带他们去基地、前哨或弹药车旁：他们会自己补充。
move|命令
move.tx|右键派他们过去。按住拖动决定朝向。Shift 追加下一段路。
select|选择
select.tx|点击小队上方的标志或左上角的方块；点击一个人只选中他。拖框可选多个。[army] 选中全军。
wave|来袭之前
wave.tx|箭头显示他们来的方向。现在就在那一侧挖壕、拉铁丝网、布雷，准备好了就按“立即开始”。
base|第一座基地
base.tx|用 [tab1] 打开基地页，拿起前沿基地放到空地上。你的挖掘机会建造它。
lorry|补给
lorry.tx|没有物资进来。购买一辆补给卡车：它会自动往返于地图边缘和基地之间。
barracks|兵营
barracks.tx|兵营训练小队。把它建在基地附近，然后用 [tab3] 打开步兵页。
drill|突击方式
drill.tx|下面一排决定他们如何突击。“自动”由队长决定。选一种，再点击目标。
wounded|伤员
wounded.tx|带红条的人正在失血。战友需要十一秒救他，医护兵只要四秒。给他们放烟。
flag|旗帜
flag.tx|在圈内站满四十秒。旗帜较少的一方每 {bleed} 秒掉一票，每阵亡一人也掉一票。
trench|战壕
trench.tx|画一条线。之字形能挡住破片。挖掘机和小队都能挖，人多更快。
drone|无人机
drone.tx|附近的基地每 15 秒发放一架无人机，最多四架。[drone] 派出一架，“亲自驾驶”让你坐到镜头后面。
tank|装甲
tank.tx|正面能挨 {tf} 发火箭弹，侧面 {ts} 发，背面 {tr} 发。车头对准敌人，用 [turn] 加右键倒车，[fire] 由你瞄准。
house|房屋
house.tx|右键点击房屋进驻。窗户提供掩护和高处视野。一发坦克炮弹就能终结一切。
group|编队
group.tx|Ctrl 加数字保存所选。单按数字调出，按两次飞到那里。
#game
|OpenFilade
#tagline
|战壕、废墟，以及守住它们的人
#me
|指挥官
#back
|返回
#close
|关闭
#yes
|是
#no
|否
#ok
|确定
#cancel
|取消
#copy
|复制
#copied
|已复制
#start
|开始
#next
|下一步
#licence
|基于 GNU GPL 3 的自由软件。无需账号，没有广告，没有跟踪。
#version
|版本 {v}
#menu
skirmish|遭遇战
front|前线
squads|小队战
sd|搜索与摧毁
defend|防守
sandbox|沙盒
tutorial|教程
multi|多人游戏
editor|地图编辑器
library|回放
manual|百科
settings|选项
credits|制作名单
resume|继续
skirmish.d|建立基地，守住旗帜，耗尽对方票数。每方最多二十名指挥官。
front.d|在地图桌上谋划战役，然后一场一场打下来。
squads.d|几名精选的士兵，没有基地，身后没有工厂。每一处伤都很要紧。
sd.d|一方携带炸药，另一方必须阻止他们。之后双方交换。
defend.d|在总部周围挖好工事，顶住一波又一波的进攻。
sandbox.d|补给免费，不计胜负。随意摆放，看看会发生什么。
tutorial.d|六节短课，从移动视角到击退坦克进攻。
multi.d|开一个房间，把代码发出去，与朋友或陌生人对战。
editor.d|塑造你自己的战场，并在上面作战。
library.d|从任意一方、以任意速度重看旧战斗。
manual.d|这场战争如何运作，每个单位、武器和建筑都有一页。
settings.d|画面、声音、按键和游戏习惯。
credits.d|谁做了这个游戏，以及其中的自由作品。
resume.d|回到{name}，保存于{when}。
single|单人游戏
single.d|教程、七种与电脑作战的方式、你的存档和性能测试。
saves|存档
bench|性能测试
full|全屏
window|退出全屏
full.d|整个屏幕都用来显示战场。按 Esc 回到窗口。
hint|鼠标、方向键或手柄。Esc 返回。
tutorial.s|六节短课，按你的节奏来
skirmish.s|建基地，守旗帜，耗尽对方
front.s|地图桌上的战役，一场接一场
defend.s|挖好工事，顶住一波又一波
squads.s|几名精兵，身后空无一物
sd.s|一方送炸药，另一方拦截
sandbox.s|一切免费，随意摆放
saves.s|从你离开战场的地方继续
bench.s|找出你的电脑能承受的画质
front.1|桌上铺着一片分成多个区域的地图。每天进攻一处、守住一处，并把补给和预备队送到需要的地方。
front.2|你选择的区域会成为一场战斗。在那里失去的，往后几天都没有了。
front.3|当一方总部陷落或一方军队丧失斗志时，战争结束。你可以随时离开再回来。
saves.1|与电脑的每场战斗都能在暂停菜单里保存，次数不限。
saves.2|游戏也会每隔几分钟自动保存。间隔可在选项中设置。
saves.3|存档留在这台电脑上。你可以把它导出为文件带走。
bench.1|两支电脑军队打一分钟同样的战斗，镜头从上空飞过。
bench.2|测试统计每秒帧数，尤其是最激烈的时刻。
bench.3|之后会推荐一档画质，点一下即可采用。
new|第一次玩？这里有六节短课。
#setup
sides|各方
rules|规则
map|战场
team|队伍 {n}
you|你
addAi|添加电脑指挥官
dropAi|移除
layout|对阵
preset|预设
own|自定规则
briefing|如何取胜
start|开始战斗
pickGen|由谁指挥？
pickGen.h|每名将军只看得到自己部下看到的东西。
allies|防守者
allies.h|与你一起守线的朋友或电脑将军。每多一人，来袭就更强。
colour|颜色
name|你的名字
pickSide|选择阵营
group|战斗群
groupOf|战斗群，队伍 {n}
enemy|进攻方
reset|恢复默认
lesson|第 {n} 课
minutes|{n} 分钟
wave|第 {n} 波
waves|来袭内容
layout.h|每方指挥官人数。空席由电脑担任。
preset.h|规则与地形的现成组合。之后可随意更改。
diff.h|这名将军得到多少补给、思考多快。100 % 为势均力敌。
colour.h|这名玩家在地图上和单位上方的颜色。
side.h|点击比较三支军队。
sum|{what}，{n} 名指挥官，约 {a} 到 {b} 分钟
sum1|{what}，约 {a} 到 {b} 分钟
change|更改
edit|选择单位
computer|电脑
waveOf|第 {n} 波：{what}
lessons|课程
#grp
goal|目标
eco|补给
rule|房规
relief|预备队
charge|炸药
time|时间
free|自由度
#row
goal|胜利条件
goal.h|旗帜与票数，或者老规矩：打到最后一座基地消失。
tickets|票数
tickets.h|每失去一人扣一票，一座基地扣二十五票。旗帜比敌方少会扣得更多。
limit|时间限制
limit.h|时间到时，票数较多的一方获胜。
start|初始补给
start.h|每名指挥官第一分钟拥有的补给。
supply|补给速度
supply.h|每辆卡车和每次空投带来多少。
cap|部队上限
cap.h|一名指挥官场上最多有多少人。没有上限时，只受补给和兵员限制。
fog|战争迷雾
fog.h|关：人人都看得到一切。
minimap|小地图
minimap.h|由研究中心获得、始终显示，或从不显示。
friendly|友军伤害
friendly.h|关：己方炮弹不会伤到自己人。
speed|游戏速度
speed.h|开局速度。战斗中可以更改。
squads.goal|胜利条件
squads.goal.h|守住中央，或让对方无人站立。
squads.hold|占领时间
squads.hold.h|整场战斗累计。
squads.budget|预算
squads.budget.h|每个战斗群的花费上限。
squads.relief|增援
squads.relief.h|新兵替补阵亡者的次数。
squads.gap|增援到达
squads.gap.h|在一方倒下一半之后。
front.role|你的开局角色
front.role.h|防守方从工事中开始，进攻方先手。
front.reserve|预备队
front.reserve.h|在后方待命、召唤时驶来的单位总价值。
front.fort|工事
front.fort.h|战斗开始前防守方挖了多少工事。
sd.role|你的开局角色
sd.role.h|第一回合由谁携带炸药。
sd.rounds|回合数
sd.rounds.h|先赢过半者获胜。
sd.time|回合时间
sd.time.h|时间耗尽，防守方赢得该回合。
sd.sites|目标数量
sd.sites.h|炸掉一个就够。
sd.plant|安放炸药
sd.plant.h|一个人必须在目标处停留的秒数。
sd.fuse|引信
sd.fuse.h|安放到爆炸的时间。
sd.defuse|拆除
sd.defuse.h|防守者需要的秒数。
sd.swap|交换阵营
sd.swap.h|半场后进攻方变为防守方。
sd.budget|预算
sd.budget.h|每个战斗群的花费上限。
defend.waves|波数
defend.waves.h|你必须扛过多少次进攻。
defend.strength|难度
defend.strength.h|每波的规模。100 % 对一名防守者是公平的较量。
defend.front|来袭方向
defend.front.h|他们从几个方向来。
defend.first|准备时间
defend.first.h|第一波之前。若提前准备好，战斗中可用按钮立即开始。
defend.fob|前沿基地
defend.fob.h|第二处已建好的阵地：紧靠总部，或远在前方。
defend.gap|间隔时间
defend.gap.h|从击退一波的时刻算起。
defend.hold|总部失守时限
defend.hold.h|敌方步兵可独自站在里面多久。
defend.air|直升机
defend.air.h|只想打地面战就关掉它们。
sandbox.free|完全免费
sandbox.free.h|一切都不消耗补给。
sandbox.instant|无需等待
sandbox.instant.h|建筑和单位立即完成。
sandbox.tech|解锁全部卡片
sandbox.tech.h|不需要研究中心。
sandbox.place|任意放置
sandbox.place.h|把双方单位放到你指的任何地方。
sandbox.god|不会受伤
sandbox.god.h|你的人员和车辆不会阵亡。
sandbox.enemy|敌方
sandbox.enemy.h|无人、固定靶，或真正的对手。
map.fixed|地图
map.fixed.h|每次都是新的，或选一张有名字的。
map.size|尺寸
map.type|地形类型
map.type.h|一个起点。下面每一行仍可更改。
map.storm|沙尘暴
map.storm.h|不时有一堵沙墙扫过地图。身在其中，双方都看不过自己的枪口。
map.theme|季节
map.time|光线
map.towns|村庄
map.city|建筑区
map.rivers|河流
map.hills|地势
map.woods|树林
map.starts|出发区
map.flags|旗帜
map.size.h|一条边的长度。“巨大”需要 8 GB 内存的电脑，“超巨大”需要 16 GB。
map.theme.h|地面、作物和光线。
map.time.h|黄昏时大家都看得近一些。
map.towns.h|房屋就是掩体，总有人想要。
map.city.h|中央有高楼或厂房。
map.rivers.h|在桥梁和浅滩处过河。
map.hills.h|高处看得更远，也打得更远。
map.woods.h|能藏人，能挡车。
map.starts.h|相对的边或相对的角。
map.flags.h|需要争夺的地点。
#val
goal.conquest|征服
goal.legacy|最后的基地
cap.0|无
cap.35|35 人
cap.50|50 人
cap.75|75 人
cap.100|100 人
cap.150|150 人
fog.true|开
fog.false|关
minimap.research|研究后获得
minimap.always|始终
minimap.never|从不
squads.goal.hold|守住旗帜
squads.goal.wipe|打到最后一人
squads.relief.0|无
squads.relief.1|一次
squads.relief.2|两次
squads.relief.3|三次
front.role.attack|进攻方
front.role.defend|防守方
front.fort.0|无
front.fort.1|机枪巢与铁丝网
front.fort.2|战壕
front.fort.3|要塞
sd.role.attack|进攻方
sd.role.defend|防守方
sd.rounds.1|一回合
sd.rounds.3|三局两胜
sd.rounds.5|五局三胜
sd.rounds.7|七局四胜
sd.rounds.9|九局五胜
defend.waves.0|无尽
defend.front.1|一面
defend.front.2|两面
defend.front.3|四面
defend.first.0|无，立即
defend.fob.none|无
defend.fob.near|紧靠总部
defend.fob.far|远在前方
sandbox.enemy.none|无人
sandbox.enemy.idle|静止不动
sandbox.enemy.ai|会战斗
on|开
off|关
none|无
min|{n} 分钟
sec|{n} 秒
fixed.|随机生成
size.small|小，610 米
size.medium|中，860 米
size.large|大，1150 米
size.xlarge|特大，1440 米
size.huge|巨大，2300 米
size.giant|超巨大，2900 米
type.village|村庄
type.large|七座村庄
type.xlarge|十座村庄
type.farms|农田
type.rivers|水乡
type.city|城市
type.ruins|沙漠遗迹
theme.autumn|秋季
theme.summer|夏季
theme.winter|冬季
theme.desert|沙漠
time.day|白天
time.dusk|黄昏
towns.0|无
city.none|无
city.city|城区
city.industrial|工业区
rivers.0|无
rivers.1|一条
rivers.2|两条
hills.0|平坦
hills.1|起伏
hills.2|丘陵
hills.3|崎岖
woods.0|无
woods.1|稀少
woods.2|适中
woods.3|茂密
starts.facing|相对
starts.corners|对角
type.oldtown|老城
#rule
front|每方有一座总部、预备队和 {n} 点士气。人员伤亡、基地丢失和旗帜过少都会消磨士气。
frontA|你进攻。对方已挖好工事等着你。
frontD|你防守。你的工事已就位，他的第一波正在路上。
frontHq|当三名敌人在总部旁站满三分钟而无人救援时，总部陷落。
frontRes|你召唤时，预备队从地图边缘驶来。
frontTime|{n} 分钟后夜幕降临，防守方即守住。
flags|独自在旗圈内站满 40 秒即可占领。共有 {n} 面。
tickets|每一方开局各有 {n} 票。伤亡、丢失基地和旗帜较少都会扣票。
out|票数归零，或既无基地又无士兵的一方落败。
legacy|没有票数也没有时钟：摧毁或夺取所有敌方基地。
legacy2|旗帜仍会带来兵员。
limit|{n} 分钟后，领先的一方获胜。
many|{n} 名指挥官同场作战，每人最多指挥 {m} 人。票数和兵员随各方人数增加。
squads|没有基地，也不能购买：你就用在这里选好的战斗群作战。
squadsHold|累计守住中央旗帜 {t}，或消灭所有敌人。
squadsWipe|最后仍有人站着的一方获胜。
squadsRelief|损失会补充 {n}，在一方倒下一半后 {t} 到达。
squadsNone|没有人来补充阵亡者。把伤员带回家。
sd|进攻方必须炸毁防守方一侧 {n} 个目标中的一个。
sdPlant|安放炸药需要 {p}。{f} 后爆炸，除非有防守者花 {d} 拆除。
sdTime|若 {t} 后仍未安放，防守方赢得该回合。
sdRounds|先赢 {w} 回合的一方赢得比赛。每回合战斗群都会恢复齐全。
sdOne|一回合定胜负。
defend|第一次进攻前你有 {t} 挖工事，提前召唤则更短。
defendNow|战斗开始时第一波已在路上。
defendCo|{n} 名指挥官共同守线，来袭规模也按 {n} 人计算。
defendWin|击退全部 {n} 波即获胜。
defendEndless|没有最后一波。看看你能撑多久。
defendLose|敌方步兵独自在你的总部站满 {t}，你就输了。
sandbox|没有输赢。
sandbox2|卡片上的一切都可以试，双方都行。
sandboxAi|敌方会像遭遇战一样建造和进攻。
sandboxIdle|敌方单位站在你放的地方，并会还击。
sandboxNone|战场只属于你一个人。
times.1|一次
times.2|两次
times.3|三次
sd1|进攻方必须炸毁防守方一侧的目标。
frontDusk|战斗中天色渐暗，夜里所有人的视野缩短三分之一。{n} 分钟后，防守方即守住。
frontDark|战斗中天色渐暗，夜里所有人的视野缩短三分之一。
#pre
standard|标准
quick|速战
long|持久战
rich|仓库满满
lean|艰难时期
clash|交锋
fortress|要塞
duel|决斗
company|连队
sudden|一局定胜负
series|长系列赛
siege|围攻
storm|强攻
endless|无尽
battle|自由战斗
range|靶场
#fac
west|西方
east|东方
rebel|叛军
west.tag|人少，装备精良
east.tag|火箭与装甲成群
rebel.tag|便宜、迅速、难以发现
west.d|一支小型职业军队。看得远，打得准，能呼叫飞机，但每失去一人都很痛。
east.d|一支围绕火炮建立的军队。火箭先扫清整条街，然后装甲开进。
rebel.d|农夫、老兵和偷来的坦克。他们便宜，会钻入地下，还在路上留下炸弹。
west.p1|步枪和火炮最精准
west.p2|空爆榴弹炮、制导炸弹、A-10
west.p3|猎豹防空车能击落炮弹和无人机
west.m1|开局兵员最少
west.m2|没有火箭炮
east.p1|冰雹与 TOS-1A 覆盖整片区域
east.p2|雌鹿一边运兵一边开火
east.p3|Kub 导弹射程达 520 米
east.m1|散布略大于西方
east.m2|坦克被击穿后会剧烈燃烧
rebel.p1|步兵半价
rebel.p2|地道、路边炸弹、地面无人机
rebel.p3|一枚飞毛腿能夷平一个街区
rebel.m1|步枪散布最大
rebel.m2|没有直升机，也没有研究中心
men|兵员
acc|精度
price|步兵便宜
air|空中力量
art|炮兵
arm|装甲
stealth|奇袭
good|强项
weak|弱项
choose|选择此阵营
chosen|已选择
compare|并列比较
west.s|人少，但指哪打哪
east.s|先火箭，后装甲
rebel.s|人员便宜，有地道和路边炸弹
#ai
rank0|少校
rank1|上校
rank2|上尉
rank3|将军
how|电脑，{how}，强度 {n} %
idle|电脑，按兵不动
short|电脑，强度 {n} %
#gen
gambit|孤注
echelon|梯队
dem|铁砧
fox|狐狸
siege|鼹鼠
random|五选一
idle|静止不动
gambit.t|把一切押在一张牌上
gambit.d|他攒着军队，直到攥成一只拳头。然后沿地图边缘绕过来，砸向你的基地。
echelon.t|没有人独自前进
echelon.d|他的小队两两同行，后面跟着车辆。他先查看道路，可能同时从两侧进攻，并会回来夺回每一面失去的旗帜。
dem.t|什么招数都见过
dem.d|你以为知道怎么骗电脑？他绕远路，在你要走的地方埋雷，还留着一个阴险的惊喜。
fox.t|咬一口就跑
fox.d|小而快的队伍猎杀你的卡车、落单的火炮和空旗。等你赶到，他已在别处。
siege.t|挖壕、等待、炮击
siege.d|一条壕一条壕地逼近。先是火炮发言，然后人才上来，而且他寸土不让。
random.t|你会知道的
random.d|这支军队由电脑指挥。五位将军中来哪一位，开战时抽签决定。
gambit.how|积蓄兵力，孤注一击
echelon.how|分波进攻
dem.how|布雷设伏
fox.how|小股袭扰
siege.how|挖壕逼近，炮击开路
random.how|打法未知
#diff
25|无害
50|简单
75|温和
100|普通
125|稳健
150|困难
200|很难
300|残酷
400|无情
#kit
left|剩余 {n}
auto|自动填充
clear|清空
empty|点击单位即可加入
men|{n} 人
veh|{n} 辆车
h|左键加入，右键移除。
over|超出预算
#les
view|观察战场
view.d|移动、旋转和缩放视角，找到部下，暂停战争。
orders|下达命令
orders.d|选择、移动、朝向、攻击前进、后撤，并把它们排成队列。
cover|掩体与压制
cover.d|为什么士兵要躲在墙后，机枪到底是干什么用的。
base|补给与基地
base.d|挖掘机、前沿基地、卡车、兵营：军队如何壮大。
trench|战壕
trench.d|挖一条，守一条，再从别人手里夺一条。
armour|挡住坦克
armour.d|正面、侧面、背面：火箭弹在哪里有效，在哪里没用。
no|第 {n} 课
over|第 {n} 课完成
skip|跳过这一步
skip.tip|直接进入下一步。这一步该建的东西会自动出现。
go|下一课：{name}
all|全部课程
stay|留在这里
play|打一场遭遇战
front|前往前线
there|带我去那里
far|目标不在画面内。屏幕边缘的黄色箭头指向它：点击箭头，视角就飞过去。
miss|这块地还没有归属。找蓝色的地方。
else|他们去了别处。把指针移到黄色圆圈里，在那里点右键。
else.foe|那不是敌人。指向红色箭头下的人。
pinned|他们被压制了：子弹让他们抬不起头。右键点击树篱或墙，他们会爬到后面。红色楔形表示火力来自哪里。
part|只选中了小队的一部分。点击上方的标志，或双击其中一人：全队就都听命令。
apart|有人离开了小队。拖框选中所有人，再按 [merge] 或卡片上的“合并”：他们又是一支小队。
walk|对。他们正走进圆圈。等他们到了，再右键点击坦克
early|太早了。新命令会取代旧命令，所以他们停下了。请再右键点一次圆圈，等他们到达。
else.face|还没有方向。在圆圈里按住右键，沿箭头拖动再松开。
else.back|那只是普通移动。先按 [retreat]，再点击圆圈。
else.queue|不按 Shift，新命令会取代旧命令。两次点击都要按住 Shift。
else.storm|那是远距离攻击。先按 [assault] 或“自动”，再点击敌人。
w|做对了。现在给他们一点时间
w.go|做对了。他们正在路上
w.face|做对了。他们转向那边
w.attack|做对了。他们边推进边战斗
w.back|做对了。先放烟，再后撤
w.out|做对了。他们正走向沙袋
w.wall|做对了。他们正爬到沙袋后面
w.fire|做对了。看敌人：他们把头低下去了
w.storm|做对了。他们冲上去了，手雷会自动投出
w.fob|很好。挖掘机会开过去把它建起来
w.lorry|很好。卡车正在准备，卡片上的进度条显示还要多久
w.barracks|很好。挖掘机会开过去把它建起来
w.squad|很好。他们正在训练，卡片上的进度条显示还要多久
w.road|卡车正在地图外装货。它会从箭头处回来
w.dig|很好。挖掘机和你的士兵正在挖
w.man|做对了。他们正在进入战壕
w.hold|他们从红色箭头处来了。你的士兵会自动开火
w.take|做对了。他们冲上去了，手雷会自动投出
w.front|做对了。看看一发火箭弹在正面的作用有多小
w.side|做对了。看火箭弹击中侧面
w.rear|做对了。从背后一发，它就完了
w.flag|做对了。他们向旗帜推进，遇到敌人就打
is.rifle|这是一支步枪小队：{n} 人，擅长夺取和守住阵地。
is.mg|这是一支机枪组：{n} 人，擅长从远处压制敌人。架设需要时间。
is.recon|这是一支侦察组：{n} 人，看得远，还会操纵无人机。
is.at|这是一支反坦克组：{n} 人，其中两人带火箭筒。坦克正面能挨 {tf} 发，侧面 {ts} 发，背面 {tr} 发。
did|完成
did.move|这样就能看遍战场
did.turn|同一片战场的另一面。转四次就回到原处
did.zoom|拉近好指挥士兵，拉远好看全局
did.map|这是我方控制的地面
did.find|他们在这里：你的侦察兵
did.lens|亮着的地方他们看得见，其余的他们看不见
did.select|整支小队现在听你指挥
did.go|他们到了圆圈里，各就各位
did.face|他们现在看向那边
did.attack|敌人被打败了
did.back|他们回到圆圈里，脱离了战斗
did.out|他们到了，但他们和敌人之间没有任何遮挡
did.wall|他们趴在沙袋后面，子弹被沙袋挡住了
did.shield|盾牌满了：几乎人人都有掩护
did.fire|他们抬不起头，几乎不再还击
did.fob|前沿基地建好了。你可以在它周围继续建造
did.lorry|卡车准备好了，它会自己开
did.road|它会自己来回跑。别让敌人切断它的路
did.barracks|兵营建好了，小队在那里训练
did.dig|战壕挖好了，里面的人很难被打中
did.man|他们站在战壕里，从边沿向外看
did.hold|打退了。在战壕里，大多数子弹都打不到你的人
did.front|命中正面：{of} 点中损失 {d} 点。那里的装甲最厚
did.side|命中侧面：{of} 点中损失 {d} 点，一条履带断了，它开不动了
did.rear|从背后命中：它完了
did.flag|旗帜是你的了。从现在起，敌人会不断失去票数
now.cheaper|所有东西都便宜了一点。每座兵营和每座工厂都让全部价格降低 2%。
now.plus|补给旁的加号会升会降。它是卡车每分钟运来的数量：两趟之间下降，下一趟到了又上升。
now.tint|绿色：可以建在那里。蓝色：你已控制的地面，离现有基地太近，不能再建一座。
now.open|看他们卡片上的盾牌。它是空的：在空地上什么也挡不住子弹。
now.behind|他们卡片上的盾牌正在变满。现在沙袋挡住了子弹。
new.units|新内容，左上角：你的小队。每支一个方块，数字是人数。点击方块也能选中它。
new.clock|新内容，左上角：时钟。时钟停住时也能下命令。旁边的按钮调整时间快慢。
new.card|新内容，左下角：小队卡片。每个人一根血条。
new.attack|卡片上的新按钮：攻击前进。他们边推进边打遇到的敌人。对敌人点右键效果相同。
new.retreat|卡片上的新按钮：后撤。先放烟，再面朝敌人交替后退。
new.stop|卡片上的新按钮：停止。取消所有命令，包括排队的。
new.bar|新内容，底部：怎样突击。选“自动”，由小队长决定路线。
new.cards|新内容，右侧：可以建造和训练的东西。卡片上的数字是价格，上方是你现有的资源。
new.lorry|一切都要用补给支付。补给由卡车从地图边缘运来。
new.train|一支小队要花补给和待训兵员。两个数字都在右上角。
new.map|新内容，卡片上方：小地图。点击它，视角就飞过去。
new.wait|机枪一进战壕，两支敌军小队就会来。你的士兵不用命令也会开火。
new.all|新内容，底部：烟雾、手雷、火箭弹和各种突击方式。把指针停在上面，可以看到说明。
new.tickets|新内容，最上方：双方的票数。每阵亡一人少一点，旗帜较少的一方每 14 秒少一点。用完就输掉战斗。
new.flag|你的士兵独自站在圆圈里，旗帜就会易主：先褪去他的颜色，再填上你的。每面旗帜每分钟还带来 4 名待训兵员。
new.supply|旗帜不带来补给。只有卡车会把补给运到你的基地：切断它们的路，对方就会断粮。
new.full|卡片上的新内容：姿势、停火、进屋等。把指针停在按钮上，可以看到说明。
#key
hint.back|返回
hint.ok|选择
panUp|视角上移
panDown|视角下移
panLeft|视角左移
panRight|视角右移
turnLeft|视角左转
turnRight|视角右转
zoomIn|拉近
zoomOut|拉远
event|跳到最近事件
follow|跟随所选
base|下一座基地
lens|我方单位所见（按住）
view1|已存视角 1
viewSave1|保存视角 1
view2|已存视角 2
viewSave2|保存视角 2
view3|已存视角 3
viewSave3|保存视角 3
view4|已存视角 4
viewSave4|保存视角 4
markers|隐藏单位标记
floorUp|上一层
floorDown|下一层
floorAll|显示整栋建筑
tilt|微缩景观
group1|编队 1
groupSave1|保存编队 1
groupAdd1|加入编队 1
group2|编队 2
groupSave2|保存编队 2
groupAdd2|加入编队 2
group3|编队 3
groupSave3|保存编队 3
groupAdd3|加入编队 3
group4|编队 4
groupSave4|保存编队 4
groupAdd4|加入编队 4
group5|编队 5
groupSave5|保存编队 5
groupAdd5|加入编队 5
group6|编队 6
groupSave6|保存编队 6
groupAdd6|加入编队 6
group7|编队 7
groupSave7|保存编队 7
groupAdd7|加入编队 7
group8|编队 8
groupSave8|保存编队 8
groupAdd8|加入编队 8
group9|编队 9
groupSave9|保存编队 9
groupAdd9|加入编队 9
group0|编队 0
groupSave0|保存编队 0
groupAdd0|加入编队 0
typeNext|下一种单位
typePrev|上一种单位
idle|下一支空闲小队
idleDigger|下一台空闲挖掘机
army|选中全军
attack|攻击前进
assault|突击
retreat|后撤
stop|停止
hold|停火
stance|下一种姿势
drill|下一种突击方式
form|下一种队形
smoke|烟雾
grenade|手雷
rocket|火箭弹
fire|火力任务 / 手动瞄准
shell|炮击
unload|下车
drone|无人机
merge|合并为一队
split|拆分小队
disband|遣散、退还、拆除
turn|倒车（按住，右键）/ 旋转建筑
wheel|建造菜单
pulldown|拆除
undo|撤销上一段
enter|确认 / 打开聊天
tab1|基地
tab2|工事
tab3|步兵
tab4|车辆
pause|暂停
strike|瞄准下一次打击
slower|减速
faster|加速
ping|标记
map|大地图
players|玩家
panel|隐藏右侧面板
save|快速保存
load|快速读取
menu|取消 / 菜单
clear|清剿房屋
breach|炸墙
secure|控制
bound|交替跃进，开或关
ambush|伏击
fly|亲自驾驶无人机
rearm|自动补弹，开或关
thrift|节省弹药，开或关
under|地道 / 地面
startnow|立即开始下一波
log|无线电记录
scope|透过瞄准镜或瞄具射击
man|亲自操控一名士兵
#when
today|今天，{t}
yesterday|昨天，{t}
#month
0|1月
1|2月
2|3月
3|4月
4|5月
5|6月
6|7月
7|8月
8|9月
9|10月
10|11月
11|12月
#keys
view|视角
select|选择
order|命令
build|建造
game|游戏
#set
title|选项
sub|每项更改立即生效，并保存在这台电脑上。
tab.video|画面
tab.sound|声音
tab.keys|操控
tab.game|通用
reset|重置本页
reset.q|将本页恢复为默认值？
own|自定义
quality|画质
quality.h|一次设好分辨率和下面各行。先用“高”，大战中若卡顿再往下调。
quality.low|低
quality.medium|中
quality.high|高
quality.ultra|极高
quality.own|自定义
fill|填满屏幕
fill.h|开：战斗使用整个窗口，宽屏也一样。关：不超过 16:9，两侧留黑边。
scale.full|完整，{w} x {h}
scale.part|{p} %，{w} x {h}
scale|分辨率
scale.h|战场绘制的精细程度（相对于你的屏幕）。这一行最费也最省性能。界面始终清晰。
shadows|阴影
shadows.h|长长的影子有助于看清地形。“低”更粗糙，“关”在弱显卡上能省很多。
shadows.off|关
shadows.low|低
shadows.medium|中
shadows.high|高
effects|烟与火
effects.h|烟团、火花和飞溅泥土的数量与持续时间。战斗本身在各档都一样。
effects.low|少
effects.medium|中
effects.high|完整
grass|草
grass.h|草叶和庄稼。它们绝不会遮住单位。
grass.off|关
grass.sparse|稀疏
grass.full|完整
grass.dense|茂密
aa|平滑边缘
aa.h|去掉屋檐、电线和炮管上的锯齿。
aa.off|关
aa.normal|普通
aa.fine|精细
fps|帧数上限
fps.h|设上限能让笔记本更凉更安静。
fps.0|无
fps.n|每秒 {n}
flash|强闪光
flash.h|最大的爆炸会让画面瞬间变白。“柔和”减弱它，“关”去掉它。若闪光对你有害，请选柔和或关。
flash.full|完整
flash.soft|柔和
flash.off|关
shake|画面震动
shake.h|只有最大的爆炸会震动视角，界面从不震动。
weather|雪、落叶与沙尘
weather.h|各个季节在空中飘动的东西。更改在下一场战斗中可见。
calm|减少动态
calm.h|菜单背后的画面静止，纸张直接就位，不再闪烁。在此更改之前，遵循系统设置。
far|高空视角
far.h|完全拉远后，看到的是战场本身以及各方控制的地面，或是一张带符号的纸质地图。
far.real|真实战场
far.paper|纸质地图
tilt|微缩景观
tilt.h|让画面上下边缘模糊，像拍摄模型的照片。
fullscreen|全屏
fullscreen.h|鼠标就能在每个边缘推动视角。
smooth|保持流畅
smooth.h|电脑跟不上时，先减少阴影、明暗和草地，最后才降低清晰度。一有余量，全部恢复。
showfps|显示帧率
showfps.h|战斗中角落里的一个小数字。
master|总音量
master.h|整个游戏的音量。
sfx|武器与爆炸
sfx.h|枪声、引擎、爆炸、墙壁倒塌。
voice|语音
voice.h|部下的应答与呼喊。
music|音乐
music.h|菜单、平静时段和战斗结束。
amb|环境音
amb.h|风、鸟鸣、远处炮声。
ui|按钮
ui.h|界面的点击、警报和标记声。
soundlag|声音有延迟
soundlag.h|远处爆炸先看到后听到，就像现实中一样。关：画面与声音同时。
muteaway|后台静音
muteaway.h|其他窗口在前面时没有声音。
battlemusic|战斗音乐
battlemusic.h|战斗中的轻柔音乐。关：只有战斗本身。
camspeed|镜头速度
camspeed.h|所有视角移动的总速度。下面各行设定它们之间的比例。
edge|边缘推动
edge.h|鼠标碰到画面边缘时视角的速度。零为关闭。
pan|按键移动
pan.h|用移动键时视角的速度。
zoom|缩放速度
zoom.h|滚轮一格走多远。
dragpan|鼠标中键
dragpan.h|“抓取”拖着地面走。“推动”让视角朝拖动方向移动。
dragpan.grab|抓取
dragpan.push|推动
zoomto|向鼠标处缩放
zoomto.h|关：始终以画面中央为准。
keys|按键
keys.h|点击一个按键，再按新的键。Delete 清除，Esc 保持原样。
keys.press|请按键
keys.none|无
keys.clash|已被占用
keys.clash.q|{key} 现在是“{name}”。改用在这里？
keys.take|用在这里
keys.preset|按键方案
keys.preset.h|“经典”用空格键暂停，许多策略游戏都这样。
keys.standard|标准
keys.classic|经典
keys.own|自定义
keys.mouse|鼠标
name|你的名字
name.h|会显示给其他玩家，并写入战报。
lang|语言
lang.h|菜单和战斗中的文字立即切换，游戏会记住。每种语言都是一张表，再加一种也不需要程序员。
hud|界面大小
hud.h|菜单和战斗中的文字、面板与按钮。
palette|颜色
palette.h|敌我使用其他颜色组合，适合分不清某些颜色的玩家。
palette.normal|蓝与红
palette.deutan|绿色弱
palette.protan|红色弱
palette.tritan|蓝色弱
labels|单位牌
labels.h|浮在小队和车辆上方的小牌子。
labels.all|始终
labels.far|拉远时
labels.own|仅己方
labels.off|从不
bars|状态条
bars.h|单位何时显示自身状况。
bars.always|始终
bars.hurt|受伤时
bars.selected|选中时
blood|血迹
blood.h|关：命中只显示灰尘。
hints|提示
hints.h|小框会解释鼠标所指的一切，所有模式皆可，并在有用时给出简短建议。
autosave|自动保存
autosave.h|保留最近三个。多人游戏中不可用。
autosave.0|关
autosave.n|每 {n} 分钟
awaypause|离开时暂停
awaypause.h|切换到其他窗口时暂停单人战斗。
record|录制战斗
record.h|每场战斗之后都能重看。录像很小：只保存命令，不保存画面。
pal.own|你
pal.ally|盟友
pal.foe|敌方
pal.ok|允许
pal.warn|警告
hud.as|文字将是这个大小。
hud.room|此窗口最多可用 {n} %，更大的窗口可以更大。
#hk
title|快捷键
entry|每个按键都可更改
sub|游戏的所有命令及其按键。
find|查找命令或按键
point|指向一个键，看看它的作用。
free|这个键上没有命令。
fixed|这个键始终不变。
nothing|没有这个名字的命令。
back|恢复为 {key}
reset|重置所有按键
reset.q|把所有按键恢复为标准方案？
group|编队
view|视角
go|前往
store|保存
pick|选中
add|加入
#load
ground|正在测量地形
houses|正在砌墙盖顶
ways|正在寻找每条通路
sides|部队正在进场
models|正在开箱装备
light|正在布置光线
picture|正在描绘战场
sound|正在调试电台
replay|正在读取录像
save|正在打开存档
tip|建议
vs|对
failed|无法准备这场战斗
failed.t|没有丢失任何东西。再试一次，或换一张地图：这张图的代码有助于找出错误。
again|重试
state|正在从其他人那里获取战局
#pau
title|已暂停
title.net|菜单
sub|战斗在等你。
sub.net|你在这里时，战斗仍在继续。
resume|回到战斗
save|保存战斗
save.do|保存
save.name|存档名称
save.new|新存档
save.over|覆盖保存
save.wait|正在保存战斗
save.slow|保存耗时过长，已停止。请再试一次。
save.stay|现在离开，这个存档就丢了。
save.go|仍然离开
save.back|等待
saved|已保存
save.bad|保存失败
load|读取战斗
settings|选项
manual|百科
restart|重新开始
restart.q|同样的地图和规则，从头再来。这场战斗到此结束。
surrender|认输
live|战斗仍在继续
live.over|战斗已经结束
cost.ran|损失的等级分与一场完整的失败相同，手册里还会记上你中途离开。
cost.lost|与其他失败一样计算：你的等级分会下降，手册里也会记上。
cost.front|{s}一带的战线会向不利于你军的方向移动。
cost.away|如果不再回来，损失的等级分与一场完整的失败相同，手册里还会记上你中途离开。
quit.net|战斗会继续，一位将军会指挥你的士兵。你的席位会保留几分钟，你可以回来。
quit.free|这场战斗对你来说已经结束，离开不会再有任何损失。
surrender.q|战斗结束，对方获胜。你仍会得到战报和录像。
surrender.many|你的一方出局，其他各方继续作战。你可以观战，也可以离开。
surrender.on|你的一方继续作战，由其他人指挥你的士兵。无论谁获胜，对你来说都算输。
surrender.early|现在替你的军队认输还太早。一位将军会接管你的士兵，战斗继续。
vote|询问我方是否认输
vote.q|会询问我方所有人。须过半同意，且反对者不超过五分之一。
vote.yes|一起认输
vote.no|继续战斗
leave|暂时离开
leave.n|前线，第 {n} 天：{s}
front|前往前线
front.q|离开本课？下次将从头开始。
quit|主菜单
quit.q|离开这场战斗？未保存的进度会丢失。
time|时间
tickets|票数
flags|旗帜
kills|歼敌
men|场上人数
veh|车辆
us|你
invite|邀请别人
#end
win|胜利
loss|失败
draw|平局
end|结束
report|战报
again|同一地图再来
replay|观看录像
quit|主菜单
stay|留在战场
keep|保留录像
kept|可在“回放”中找到
desk|回到地图桌
time|历时 {t}
left|票数 {n}
why.tickets.win|敌人已无力继续。
why.tickets.loss|我们已无力继续。
why.bases.win|敌方最后一座基地已不复存在。
why.bases.loss|我方最后一座基地已不复存在。
why.legacy.win|敌方再无基地屹立。
why.legacy.loss|我方再无基地屹立。
why.squads.win|战场属于你的小队。
why.squads.loss|战场属于敌方小队。
why.sd.win|你赢下了决胜回合。
why.sd.loss|敌方赢下了决胜回合。
why.defend.win|最后一波在你的战壕前溃散。
why.defend.loss|总部失守。
why.time.win|时间到，你剩下的比他们多。
why.time.loss|时间到，他们剩下的比你多。
why.hold.win|你守住旗帜的时间够久了。
why.hold.loss|他们守住旗帜的时间够久了。
why.men.win|对方再无一人站立。
why.men.loss|你的部下再无一人站立。
why.hq.win|他们的总部陷落了。
why.hq.loss|总部失守。
why.waves.win|最后一波在你的战壕前溃散。
why.left.win|对方离开了战场。
why.left.loss|你离开了战场。
why.gave.win|敌方放弃了战场。
why.gave.loss|你放弃了战场。
why.gave|你放弃了战场。
why.alone|你认输了。你的一方在没有你的情况下赢了。
why.theygave|敌方放弃了战场。
why.side|{n}占据战场。
why.none|无人占据战场。
lobby|返回房间
lobby.loss|复仇：回到原房间
lobby.win|再来一局：回到原房间
lobby.h|一起来的人会回到同一个房间
why.side.p|{n}占据战场。
#rep
title|战后报告
tab.battle|战斗经过
tab.plans|敌方计划
tab.numbers|数据
lay.ground|控制区
lay.routes|行军路线
lay.fallen|阵亡者
u.men|{m} 人剩 {n} 人
u.way|行进 {n} 米
u.up|{n} 次晋升
u.ups|{n} 次晋升
u.gone|{t} 时损失
plan.ok|成功了
plan.no|没有成功
helpers|救起战友最多的人
h.many|人
h.one|人
promoted|晋升
noups|没有人晋升。
noup|未晋升
upto|{k}，{r}
fellat|{t} 时阵亡
ev.promo|{n}
ev.promo.t|{r}，{s}。凭他在这里的表现，如今已是{k}。
rankn.0|列兵
rankn.1|下士
rankn.2|中士
rankn.3|上士
tab.losses|损失
tab.men|士兵
play|播放
time|时间
first|回到开头
last|跳到结尾
copy|复制为文本
min|{n} 分钟
at|{t} 时
cv.tickets|票数
cv.men|场上人数
cv.supply|获得补给
human|玩家
from|从 {t} 起
until|到 {t}
there|{a} 至 {b}
we|我方
they|敌方
you|你
you.in|你
near|在旗帜 {f} 处
nearby|离旗帜 {f} 不远处
field|在旷野中
ev.start|开始
ev.start.t|{a} 米见方的战场，{n} 面旗帜。{p} 名指挥官出发。
ev.first|第一人倒下
ev.first.t|{n}，{r}，{s}。原因：{c}。
ev.taken|旗帜 {f} 被占领
ev.taken.t|{s}升起旗帜，现占有 {m} 面中的 {n} 面。
ev.turned|旗帜 {f} 易主
ev.turned.t|{s}把对方赶出圆圈，现占有 {m} 面中的 {n} 面。
ev.out|一方被击败
ev.out.t|{s}已没有力量再战。
ev.base|{k}建成
ev.base.t|{p}，{w}。
ev.baselost|{k}被毁
ev.baselost.t|{p}，{w}。
ev.tank|一辆坦克起火
ev.tank.t|{p}：{k}被击毁{b}。
ev.heli|一架直升机坠落
ev.heli.t|{p}：{k}被击落{b}。
byKind|，击毁者：{k}
ev.strike|{k}
ev.strike.t|由 {p} 呼叫，{w}。
ev.worst|最血腥的一分钟
ev.worst.t|六十秒内倒下 {n} 人，{w}。
ev.lead|领先者易位
ev.lead.t|{s}现在领先，票数 {a} 对 {b}。
ev.quarter|所剩无几
ev.quarter.t|{s}还剩 {n} 票。
ev.end|结束
ev.end.t|{s}占据战场。票数 {n}。
ev.end.none|无人占据战场。
by.shot|枪击
by.rifle|步枪火力
by.mg|机枪火力
by.marks|一名神射手
by.cannon|一门机炮
by.tank|一发坦克炮弹
by.rocket|一枚火箭弹
by.shell|一发炮弹
by.bomb|一枚炸弹
by.frag|一枚手雷
by.mine|一枚地雷
by.drone|一架无人机
by.blast|一次爆炸
by.bled|伤重
by.fire|火焰
by.crush|一辆车
by.crash|一次坠毁
by.house|倒塌的房屋
c.shot|枪击
c.rifle|步枪
c.mg|机枪
c.marks|神射手
c.cannon|机炮
c.tank|坦克炮弹
c.rocket|火箭弹
c.shell|迫击炮与火炮
c.bomb|炸弹
c.frag|手雷
c.mine|地雷
c.drone|无人机
c.blast|爆炸
c.bled|失血而死
c.fire|火焰
c.crush|被碾压
c.crash|坠毁
c.house|房屋倒塌
g.fight|战斗
g.build|补给与基地
n.out|使敌人失去战力
n.killed|其中阵亡
n.own|被己方火力击中
bled|{m} 人中有 {n} 人在救援到来前伤重不治。
wounds|伤重不治
n.lost|己方损失人数
n.vkill|摧毁车辆
n.vlost|损失车辆
n.saved|救回伤员
n.shots|射击次数
n.bases|建成基地
n.earned|获得补给
n.spent|花费补给
n.left|剩余补给
n.peak|同时最多人数
players|{n} 名玩家
men|人员
vehicles|车辆
buildings|建筑
hit|歼灭
gone|损失
why|{s}：付出的代价
ours|我方
nobody|没有人。这是本报告中最好的一行。
best|最佳士兵
squads|最佳小队
nohero|没有人打中值得一记的东西。
fallen|阵亡者
more|另有 {n} 人
kills|击杀 {n}
kill|击杀 {n}
k.many|击杀
k.one|击杀
alive|平安归来
fell|阵亡
left|剩 {n}/{m}
rank.0|列兵
rank.1|下士
rank.2|中士
rank.3|上士
ev.gave|一方认输
ev.gave.t|{s}放下了武器。
side.west|西方
side.east|东方
side.rebel|叛军
ev.taken.p|{s}升起旗帜，现占有 {m} 面中的 {n} 面。
ev.turned.p|{s}把对方赶出圆圈，现占有 {m} 面中的 {n} 面。
ev.out.p|{s}已没有力量再战。
ev.gave.p|{s}放下了武器。
ev.lead.p|{s}现在领先，票数 {a} 对 {b}。
ev.quarter.p|{s}还剩 {n} 票。
ev.end.p|{s}占据战场。票数 {n}。
#lib
sub|仅保存在这台电脑上。导出文件即可分享或带走。
saves|已存战斗
replays|录像
save|已存战斗
replay|录像
date|日期
length|时长
result|结果
size|大小
won|胜
lost|负
draw|平局
auto|自动
go|继续战斗
watch|观看
keep|保留
kept|已保留
keep.h|自动存档和录像会为更新的让位，除非你保留它们。
rename|重命名
export|导出
export.h|写出一个任何 OpenFilade 都能打开的文件。
exported|已写出：{n}
remove|删除
remove.t|“{n}”将被删除。在你删除下一个之前，仍可把它找回。
undo|找回
undone|{n} 回来了
undo.d|找回最近删除的“{n}”。
undo.o|把“{n}”恢复到覆盖之前的样子。
import|打开文件
import.h|已存战斗（.ofsave）或录像（.ofreplay）
imported|已添加：{n}
badfile|这不是 OpenFilade 的文件，或已损坏
full|没有空间了。请先删除或导出一些内容。
gone|无法再读取此条目
pick|请在左侧选择一项。
empty.save|还没有已存战斗
empty.replay|还没有录像
none.save|在暂停菜单中保存，或让游戏来做：选项、通用、自动保存。
none.replay|每场战斗都会自动录制，结束后出现在这里。
other|由其他版本录制。过程可能会不同。
memory|这个浏览器不会保留任何东西：明天还想要的请导出。
local|这个浏览器空间很小：只放得下短战斗。
code|复制为文本
code.h|把录像变成一长串代码：粘贴到消息里，别人就能观看这场战斗。
coded|已复制，{n} 千个字符
code.no|此浏览器不允许游戏复制。请改为导出文件。
code.cut|代码末尾缺失
code.bad|这不是录像的代码
paste|粘贴代码
paste.h|别人以文本形式发给你的录像
paste.t|在此粘贴完整代码，它以 OFR1 开头。
#cre
sub|谁做了这个游戏，以及其中的自由作品。
what|OpenFilade 是一款在浏览器中运行的策略游戏，关于战壕、废墟和补给。它是自由软件：你可以依据 GNU 通用公共许可证第 3 版玩它、读它、改它、传播它。
free|没有商店，没有账号，没有广告。单人游戏时，它不会向任何地方发送任何信息。联机时，你的浏览器会与帮助寻找其他玩家的免费公共服务器通信，并直接与和你一起玩的人通信。
own|程序、地图生成器、画面、声音和文字都为本游戏制作，除非右侧列表另有说明。
parts|他人作品
none|此版本不含来源清单。它们位于源代码的 assets 文件夹中。
a.fonts|字体
a.tex|表面材质
a.ui|菜单与纸张
a.audio|声音
a.audio/echo|回声
a.audio/voice|语音
a.audio/music|音乐
a.sfx|音效
a.fx|火与烟
a.music|音乐
a.voice|语音
a.models|模型
a.anim|人物动作
a.libs|程序库
a.hdr|天空
a.audio/sfx|音效
#foot
1|基于 GNU GPL 3 的自由软件。无需账号，没有广告，没有跟踪。
2|所有画面、声音和文字均可自由分享。制作名单列出每一处来源。
#maps
title|选择战场
gen|地图生成器
gen.d|每次都是新地形，按你的要求生成
last|上次使用
all|全部地图
all.h|你自己的地图和预制地图。
#fmap
golden_fields.d|一条路串起麦茬地、树篱和三座村庄
panel_city.d|雪中的水泥楼群，一层一层地争夺
frozen_village.d|密林、一条河、白色屋顶
dry_wells.d|荒山之间的三座土坯村
green_river.d|一条绿河穿过空旷沙漠
steelworks.d|盛夏的厂房、烟囱和铁路场
two_bridges.d|两条河，过河处却太少
hedge_farms.d|孤零零的农庄、长长的田野，坦克无处可藏
stone_halls.d|古老城墙与空心的山，风中带沙
seven_bells.d|七座村庄，要同时守住
long_front.d|十座村庄，适合大队伍和漫长的夜晚
iron_winter.d|铁路与河流横贯雪原
amber_country.d|金色树林间的工厂、采石场和城镇
wide_harvest.d|麦田一望无际，铁路从中穿过
palm_river.d|一条河隔开双方，只有四座桥
thirteen_bells.d|近三公里的土地，十三面旗帜
long_winter.d|深雪中的山丘、湖泊和工厂
high_summer.d|城镇、工厂、铁路、河流，每方二十人
kingdom_of_sand.d|河边的围城、城堡与沙丘
clock_hill.d|红屋顶，灰悬崖，一座仍在走的钟
white_quarry.d|雪中古城，上方是采石场
mill_ponds.d|湖泊之间三座村庄，只有一座桥
broken_gate.d|有城墙的小城，一条河，两座空心山
golden_fields|金色田野
panel_city|板楼之城
frozen_village|冰封村庄
dry_wells|枯井
green_river|绿河
steelworks|钢铁厂
clock_hill|钟楼山
white_quarry|白色采石场
mill_ponds|磨坊池塘
broken_gate|残破之门
two_bridges|双桥
hedge_farms|树篱农庄
stone_halls|石厅
seven_bells|七口钟
long_front|漫长战线
iron_winter|铁冬
amber_country|琥珀之乡
wide_harvest|无边麦浪
palm_river|棕榈河
thirteen_bells|十三口钟
long_winter|漫长的冬天
high_summer|盛夏
kingdom_of_sand|沙之王国
#rules
title|席位与规则
sub|谁在哪一方作战，由谁指挥，以什么计胜负。
#qm
title|快速匹配
text|正在寻找与你版本相同的玩家。期间你可以继续使用菜单。
size|规模
mode|游戏
want.skirmish|遭遇战
want.front|前线
want.any|任意
find|寻找对局
search|正在寻找{what}
looking|现在有 {n} 名玩家在寻找
found|找到对局
setup|准备中
accept|我参加
decline|现在不行
wait|未答复
yes|参加
no|不参加
others|等待 {n}。
people|对手是真人，不是电脑。
counts|这里对战的是真人，不是电脑。计入积分和评分。如果你们属于两支不同的军队，它们之间最薄弱的地方也会变动。
step.host|房主正在生成地图
step.join|你正在加入战斗
leave|离开
again.declined|有人拒绝了。继续寻找。
again.gone|一名玩家离开了。继续寻找。
looking.1|暂时没有其他人在寻找
#lob
host|开设房间
host.d|由你选择地形和规则。每台电脑各自计算战斗，网络上只传送命令。
host.h|开设一个房间。朋友用代码加入，其他人从列表加入。
host.t|每台电脑都要计算整场战斗，所以速度由最慢的一台决定。
game|游戏
game.h|玩哪种模式。大家的席位保持不变。
list|谁能找到
list.1|所有人
list.0|仅凭代码
pass|密码
pass.t|房主给这局上了锁。
pass.no|无
open|开设房间
code|代码
code.h|朋友的代码。他在自己的房间里能看到。
join|加入
team|队伍 {n}
free|空席
sit.h|坐到这个席位。
bot|电脑
bot.h|由一名电脑将军占用此席，拥有自己的人员、补给和基地。
freeit|把此席让给玩家
shut|取消此席
more|增加一个席位
kick|请出
kick.t|请出 {name}？
kick.d|他将无法再回到这局。
hosts|房主
ready|已就绪
notready|未就绪
away|离开
load|加载 {n} %
chat|聊天
say|输入文字，按回车发送
invite|复制邀请
invite.h|复制一个直接进入此房间的链接。
invited|邀请已复制。发给你的朋友吧。
leave|离开
leave.t|离开这个房间？
leave.d|你的席位会空出来。
leave.h|你是房主。房间会对所有人关闭。
start|开始战斗
stop|停止
setready|我准备好了
unready|还没好
s.alone|这里没有别人。把代码 {c} 给朋友，或让电脑坐上席位。
s.wait|{name} 尚未就绪。
s.waitn|{n} 名玩家尚未就绪。
s.all|大家都准备好了。
s.host|等待 {name} 开始。
s.you|大家都在等你的信号。
s.count|{n} 秒后开始
s.runs|战斗进行中。
invited.c|代码 {c} 已复制。连同此页面的地址一起发给朋友。
invite.r|复制代码。只要你还在这里，此页面的地址也会直接通往这个房间。
opening|正在开设
end|还在战场上
s.alone.d|还没有其他人。邀请一个人，或者让电脑占一个位置。
part.t|离开你的房间？
part|和你在一起的有：{who}。
part.n|另外 {n} 人
part.yes|离开
part.no|留下
#mul
games|开放的对局
others|其他版本
others.d|这些玩家使用不同的游戏版本。你们中的一方需要先更新。
show|显示
show.h|只显示有空席的，或全部。
show.open|有空席
show.all|全部对局
mode|游戏
mode.h|哪种对局。
all|全部
lock|已上锁
lock.h|有密码的对局。
shown|显示
hidden|隐藏
find|房主名字
find.h|输入开头几个字即可。能找到全世界的对局，不只是列表中的。
seats|{a}/{b} 席
runs|进行中
take|进行中，1 支部队空缺
takes|进行中，{n} 支部队空缺
away|房主离开
full|已满
newer|较新，{v}
older|较旧，{v}
other|其他版本
oth|其他构建
new|比你的新
old|比你的旧
none|未选择对局
none.d|它的地图和玩家会显示在这里。
nofit|没有符合筛选条件的对局。
nobody|现在没有人开房。来当第一个吧。
d.host|房主
d.mode|游戏
d.seats|席位
d.ver|版本
bot|一个电脑
bots|{n} 个电脑
runs.d|这场战斗正在进行。你只能观看。
takes.d|这场战斗正在进行。你将接管一支之前由电脑指挥的部队。
away.d|房主不在电脑前。
lock.d|你需要房主的密码。
open.d|点一下即可进入。
find.r|输入开头几个字即可。
here|当前在线
does.here|正在浏览
does.search|正在寻找对局
does.lobby|在房间中
does.battle|在战斗中
here.1|另有 1 人打开了游戏，正在单人游玩。
here.n|另有 {n} 人打开了游戏，正在单人游玩。
here.more1|还有 1 人打开了游戏，正在单人游玩。
here.moren|还有 {n} 人打开了游戏，正在单人游玩。
here.d|寻找对局，或创建一局游戏：所有人都能在列表中看到。
here.none|现在只有你一个人。把本页地址发给朋友，或创建一局游戏并把代码告诉他们。
#wait
title|正在等待其他人
text|所有人到齐后战斗开始。
in|已到
load|加载 {n} %
join|加入中
lost|掉线
here|加入中
away|离开
#bench
go|开始测试
again|再测一次
runs|性能测试
left|还剩 {n} 秒
fps|每秒 {n}
with|画质{q}，窗口 {w} × {h}
avg|平均每秒帧数
low|最糟糕时刻的每秒帧数
worst|等待一帧的最长时间
chart|飞行过程中的每秒帧数
tip|{s} 秒时每秒 {n}
part.over|高空俯瞰
part.town|村庄
part.fight|交火
part.near|近景
say.up|你的电脑还有余力。“{q}”值得一试。
say.stay|这档画质适合你的电脑。保持即可。
say.down|这对流畅运行来说太高了。“{q}”会流畅得多。
say.least|这已是最轻的画质。缩小窗口、在选项中降低分辨率，或关闭其他程序会有帮助。
use|切换到“{q}”
used|已设为“{q}”。
set|打开选项
pc|这台电脑
gpu|显卡
none|没有使用显卡
cpu|处理器
cores|{n} 线程
win|窗口
drawn|渲染分辨率
plan|镜头的路线
soft|每一帧都由处理器绘制，因此很慢。请在浏览器设置中开启硬件加速。
#done
|完成
#sk
edge|地图边缘
far|太远
wall|墙能挡弹
hedge|树篱能藏身
pin|一队压制
flank|另一队迂回
rockets|击毁坦克所需火箭弹
front|正面
side|侧面
rear|背面
over|子弹从头顶飞过，破片进不来
step|踏台
live|可存活
medic|有医护兵时
new|完好如初
alone|独自在圈内
man|一个人
base|一座基地
behind|少一面旗
bleed|每 {n} 秒 −1
s|{n} 秒
m|{n} 米
day|一天一区
nobase|没有基地
target|目标
set|安放
fuse|引信
wave|下一波
hq|你的总部
click|右键
pull|并拖动：他们面朝这边
roof|直到屋顶
tooclose|太近
reach|最远
ring|先购买，再放置
up|举手投降
home|回到基地
better|军衔越高瞄得越准
sees|被发现
hidden|隐蔽
both|任意单位，任意一方
hold|按住：看他的视野
#err
draw|画面出错了。战斗仍在继续。请先保存，再重新加载页面。
#sav
quick|快速存档
auto|游戏自动存档
#upd
battle|游戏已更新。你的战斗已保存：请按“继续”。
#wk
find|搜索百科
found|{n} 页
nothing|没有找到。试试更短的词。
see|继续阅读
tab.war|线上战争
tab.war.h|所有人共用一条战线：什么算数，谁指挥谁，以及怎样保住你的身份。
wfront|前线
wfront.l|所有玩家共用一条战线，每月一日重新开始。
wfront.1|开局时三支军队各占 25 个战区，每个战区都有自己的战场。
wfront.2|每个战区的控制度为 0 到 100。进攻获胜会降低控制度，人越多降得越多；防守获胜能恢复同样多，所以哪怕两场只赢一场，来防守也有用。
wfront.3|降到 0 时战区易主，之后到 UTC 午夜为止不会再失守。
wfront.4|每天有三个热点战区，那里的战斗双倍计算。
wfront.5|UTC 午夜时，平静的战区会恢复，将军们也会自行推动大约一个战区。
wfront.6|月底占据战区最多的军队获胜，最好的名字会留在往届赛季里。
wcount|有效的战斗
wcount.l|中间没有裁判，参战的人自己签署结果。
wcount.1|战斗满三分钟即有效，不满八分钟只计入一部分。每台电脑各自签署结局，双方写下同一个胜者，结果就成立。
wcount.2|积分只升不降：时间、胜利和大型战斗都会带来积分。共有十六级军衔，每月重新开始。
wcount.3|等级分有升有降，说明一个人有多强。
wcount.4|中途逃跑会失去相当于一场完整失败的等级分，并记入本人的手册。
wcount.5|同一天与相同的人交手，第二场算一半，第三场算四分之一，再多就不算。
wcount.6|只和将军作战时，积分只有十分之一，不计等级分。
wseats|席位与将军
wseats.l|最多 40 个席位，分为二到四方。没有人坐的席位由将军指挥。
wseats.1|不必等到坐满。战斗开始时，将军会接手空席位。
wseats.2|后来的人接管一位将军的部队，连同他建造的一切。他按参战时间得分，等级分不变。
wseats.3|必须离开的人由将军代替，之后还可以回来。
wseats.4|房主离开后，会由其他人继续主持这场战斗。
wseats.5|败局已定时可以一起结束：在菜单里选“询问我方是否认输”，需要过半同意，反对者不超过五分之一。
wally|联盟
wally.l|最多 100 人共用一个名称。它的缩写显示在你的名字前，前线和战斗中都看得到。
wally.1|人人都可以创建联盟：一个名称、二到五个字母、一枚徽章。
wally.2|大门可以敞开、需申请或关闭。大门敞开时，打过三场战斗的人都能进来。
wally.3|首领和最多六名军官决定谁能加入。
wally.4|你可以开启只有自己人能加入的战斗。
wally.5|联盟有自己的大厅，那里说的话只有成员能看到。
wally.6|成员赢得的一切都计入联盟在排行中的成绩。
wwho|你的名字
wwho.l|没有账号，没有邮箱，没有密码。你就是保存在这个浏览器里的一把密钥。
wwho.1|把密钥存成文件。你的手册可以替你保存，有了文件，在任何电脑上你都是同一个人。
wwho.2|密钥丢失后，名字、军衔和联盟也会一起丢失，谁也找不回来。
wwho.3|两个人可以同名。名字后面的四个字符来自密钥，用来区分他们。
wwho.4|有人捣乱时，点他的名字：可以静音、永久屏蔽或举报。
wwho.5|战斗中各台电脑直接通信，所以其他人能看到你电脑的地址。
wroll|集合时间
wroll.l|每天有一个小时，想和真人对战的人都在那时来。
wroll.1|世界各个地区都有自己的时间。前线按你电脑的时钟显示。
wroll.2|从开始前一刻钟到开始后三刻钟，旁边会亮起一盏灯。
wroll.3|其他时间由将军坐满空席位，后来的人可以接替其中一位。
wroll.4|一个大厅大约容纳 200 人。点一下就能换到另一个大厅，战线在每个大厅都一样。
tab.modes|游戏模式
tab.how|运作方式
tab.infantry|步兵
tab.vehicles|车辆
tab.support|空中支援
tab.buildings|建筑
tab.defences|工事
tab.armies|军队
tab.keys|操控
tab.modes.h|六种作战方式，以及各自的胜负关键。
tab.how.h|战争背后的规则，一页讲一个道理。
tab.infantry.h|每支小队的人员、武器和价格。
tab.vehicles.h|每辆车，带什么武器，要什么才能挡住它。
tab.support.h|来自地图之外的支援：先购买，再放置。
tab.buildings.h|人员和车辆从哪里来。
tab.defences.h|战壕、铁丝网、碉堡，以及守住防线的一切。
tab.armies.h|西方、东方和叛军并列比较。
tab.keys.h|鼠标和按键都在一页上，显示你自己的设置。
skirmish.l|主要玩法。二到四方，每方最多二十名指挥官，争夺旗帜。
skirmish.1|每人开局有一座总部、少量补给和几个人。其余由你自己建造和训练。
skirmish.2|一方独自在旗圈内站满 {hold} 秒就能占旗。此后旗帜会送来兵员，并让对方掉票。
skirmish.3|每一方开局都有票数。阵亡一人扣一票，丢一座基地扣 {hq} 票，旗帜比敌方少则每隔几秒再扣。
skirmish.4|票数归零，或既无基地又无士兵的一方落败。
skirmish.5|“最后的基地”是老规矩：没有票数，最后一座敌方基地倒下时战争结束。
front.l|一张地图桌上的整场战争。你谋划一天，打这一天的仗，第二天早上带着剩下的继续。
front.1|国土分成多个区域。每天进攻一处与己方相邻的区域，或守住一处即将遭到进攻的。
front.2|士气代替票数。败仗、伤亡和失去的区域都会消磨它。
front.3|你的单位会把姓名、军衔和缺员从一场战斗带到下一场。每战之前由你决定谁在第一波、谁听召唤赶来、谁守卫其余战线。
front.4|每方有一个区域设有总部，只有占住周围两个区域才能进攻它。失去它或耗尽士气的一方输掉战争。
front.5|战斗中，三名敌人在总部旁站满三分钟而无人来救，总部就会陷落。夜幕降临时，防守方即守住。
front.6|你离开时战争停在原地。改天回来接着打。
squads.l|没有基地，也没有商店。你率领自己挑选的战斗群，除非规则允许，不会再有人来。
squads.1|开战前挑选战斗群。每支小队和每辆车都占用固定预算的一部分。
squads.2|守住中央的旗帜达到约定时间，或让对方无人站立。
squads.3|你的占领时间会累计。暂时丢掉旗帜不会清零。
squads.4|把伤员救起来。没有别的地方，一个人会如此宝贵。
sd.l|一方送来炸药，另一方不让它靠近目标。回合短，没有基地，每个人都重要。
sd.1|进攻者必须在目标处停留几秒来安放炸药。然后引信开始燃烧。
sd.2|防守者可以拆除它，只要能赶到并活到拆完。
sd.3|时间站在防守方一边。时间耗尽仍未安放，这回合就归他们。
sd.4|一场比赛有多个回合。半场时双方交换，每回合战斗群都会恢复齐全。
defend.l|你守着一座总部，他们不断来袭，一波比一波大。
defend.1|首先你有时间挖工事。若提前准备好，按钮可立即召来这一波。
defend.2|地图上粗大的红箭头显示下一波从哪里来。可能是两处，也可能三处。
defend.3|先来的是侦察队。之后是坦克、火炮和直升机，还有能在你的河上自己架桥的坦克。
defend.4|最多四名指挥官可以共同守线。来袭规模也随之增大。
defend.5|敌方步兵独自在总部停留太久，或总部被摧毁，你就输了。
sandbox.l|用来尝试的场地。没人计分，没人获胜。
sandbox.1|把任意一方的任意单位和建筑放到你指的地方。
sandbox.2|价格、等待时间和对研究中心的要求都可以逐项关闭。
sandbox.3|敌方可以不存在、当固定靶，或像遭遇战那样作战。
sandbox.4|这里最适合了解坦克能挨几发火箭弹，以及地毯式轰炸后战壕还剩什么。
supply|补给
supply.l|补给支付一切，而它靠车轮运来。
supply.1|每座基地都需要补给卡车。它们整场战斗自动往返于地图边缘和基地之间，无需命令。
supply.2|路越长，每车越多。放置基地时，光标旁的数字显示每趟能带来多少。
supply.3|一座基地最多用三辆卡车。
supply.4|卡车没有装甲。猎杀他的卡车，守好自己的路。
supply.5|兵员是另一半：每面旗帜每分钟为所属方送来 {menmin} 人；基地只要还在，就再送来 {menhq} 人。
base|基地与建造
base.l|每座建筑都建在基地附近，每座基地都从一台挖掘机开始。
base.1|挖掘机建造建筑、挖掘长壕。没有它，你就不再壮大。
base.2|兵营训练步兵，工厂组装车辆，研究中心解锁更好的一半卡片。叛军用雷达车代替。
base.3|基地附近的人员和车辆会自动补充弹药。
base.4|你可以拆掉建筑，拿回一半价钱。
base.5|丢一座基地扣 {hq} 票。守不住的就别建。
flags|旗帜
flags.l|旗帜决定遭遇战。它们带来兵员，并让对方掉票。
flags.1|独自在圈内站满 {hold} 秒，旗帜就归你。人越多越快。
flags.2|圈内只要有一个敌人，计时就停。
flags.3|旗帜较少的一方，每少一面，每 {bleed} 秒掉一票。
flags.4|旗帜立在真实的地方：广场、据点、农庄。先拿下周围的房屋，再占旗。
flags.5|留个人守着。空旗会归下一辆满载士兵的卡车所有。
tickets|票数
tickets.l|票数是一方的气息。用尽了，就结束了。
tickets.1|人死了才扣一票，倒下时不扣。把伤员带回家，就能保住这一票。
tickets.2|丢一座基地扣 {hq} 票。
tickets.3|旗帜比敌方少，每少一面，每 {bleed} 秒再扣一票。
tickets.4|有时间限制时，时钟停下时票数较多的一方获胜。
orders|命令
orders.l|你说去哪里，部下自己想办法：躲哪堵墙，走哪扇门，谁掩护谁。
orders.1|左键选一支小队，拖框选多支，双击选中屏幕上所有同类。
orders.2|右键做最自然的事：过去、攻击、进屋、上车、修理。
orders.3|按住右键拖动。你画的线就是他们将面朝的方向。
orders.4|再点同一处，他们就会跑起来。按住 Shift 会把命令排到队尾。
orders.5|停止是 [stop]，停火是 [hold]，[retreat] 让小队在自己的烟雾掩护下撤出。
orders.6|暂停时也能做这一切：[pause]。
view|观察战场
view.l|战场比屏幕大。学会四处查看，就赢了一半。
view.1|推动屏幕边缘或使用移动键。滚轮朝光标缩放，一直拉远可看到整张地图。
view.2|拉远时，靠在一起的单位会合成一个带数字的标记。点击即全部选中。
view.3|按住 [lens] 可看到所选单位能看见什么，以及哪里有掩体。
view.4|[event] 跳到最近发生的事，[follow] 跟随所选单位。
view.5|在房屋内，[floorUp] 和 [floorDown] 逐层显示。
cover|掩体
cover.l|在空地上人只能撑几秒。躲在合适的墙后能撑一整天。
cover.1|墙壁、战壕、残骸和房屋能挡子弹。树篱和灌木只能藏身。
cover.2|掩体后的人射得也更准，因为可以架枪。
cover.3|奔跑的人几乎打不中。让一支小队开火，另一支移动。
cover.4|卧倒让人更小也更慢。除非你另有命令，他们会自行选择。
cover.5|掩体有方向。从侧面过来的人会发现同样的人毫无遮挡。
pin|压制
pin.l|没打中的子弹也有它的作用。
pin.1|贴身飞过的子弹会把人压下去。先是打不准，然后停火，最后一动不动。
pin.2|机枪最擅长压制，炮弹则压制周围所有人。
pin.3|小队被压制时，正是扔手雷和迂回的时机。
pin.4|老兵能更久保持冷静，队长能稳住身边的人。
pin.5|若被压制的是你的小队：先放烟，再 [retreat]。
house|逐屋争夺
house.l|房屋是堡垒，直到有人开来坦克。
house.1|右键点击房屋，小队就会进去：先扔手雷，再逐层打到屋顶。
house.2|进攻方要付代价。攻占有人防守的房屋要带两支小队，过街前先压制窗户。
house.3|机枪和神射手喜欢高处的窗户，火箭手喜欢墙角。
house.4|坦克炮弹和炸弹会把墙和楼板连同上面的人一起打塌。
house.5|没有门的地方，工兵能炸出一个洞。
trench|战壕
trench.l|一条战壕能让九个人变成一堵墙。
trench.1|挖掘机挖长壕。士兵可以用铁锹挖窄壕。
trench.2|子弹和破片从头顶飞过。只有从上方落进来的才伤得到人。
trench.3|射击壕有踏台可供射击，交通壕让人隐蔽地上前，掩蔽部用来躲过炮击。
trench.4|在前面拉铁丝网拖住他们，把机枪放在能沿着它扫射的地方。这就是“纵射”。
trench.5|重炮弹会砸烂战壕并使其塌陷。下次进攻前把它重新挖好。
armour|对抗装甲
armour.l|装甲前厚后薄。其余一切都由此而来。
armour.1|坦克正面能挨 {tf} 发火箭弹或 {sf} 发坦克炮弹，侧面 {ts} 发火箭弹，背面 {tr} 发。
armour.2|导弹从任何一面都能击毁，射程达 {atgm} 米。
armour.3|步枪毫无作用。重机枪能打伤卡车和轻型运兵车。
armour.4|用正面对着他。下令时按住 [turn]，车辆会倒车而不掉头。
armour.5|让步兵一起去。街上落单的坦克是瞎子，只需一个扛着发射筒的人。
armour.6|地雷、反坦克桩和宽壕能挡住你打不掉的东西。架桥坦克能越过壕沟。
guns|迫击炮与火炮
guns.l|火炮打的是地点，不是人。想想炮弹落地时他会在哪里。
guns.1|迫击炮射程 {mortarmin} 到 {mortar} 米。再近就无能为力了。
guns.2|榴弹炮射程 {howitzer} 米。首发前需要 {setup} 秒，撤离需要 {pack} 秒。
guns.3|火箭炮车几秒内打空，覆盖整个圆圈。之后需要弹药车。
guns.4|直接命中即死，近失弹会致伤并压制。
guns.5|你自己的炮弹不会问那里站的是谁的人。
air|飞机与打击
air.l|谁掌握天空，谁就能选择战场，只要地面上还安静。
air.1|直升机从停机坪起飞，并回到那里加油、装弹和修理。
air.2|一对带导弹的士兵花费 {manpads} 补给，射程 {sam} 米。命中 {heli} 次即可击落武装直升机。
air.3|打击像单位一样购买，然后放置：战机和炸弹用圆圈，火焰、地雷和地毯式轰炸用直线。
air.4|战机、轰炸机和飞行炸弹都能在来袭途中被击落。
air.5|战壕上的网能兜住无人机，通用车能干扰 {jam} 米内的一切。
air.6|导弹发射井需要 {arm} 分钟。所有人都会收到警告，也都会冲它而来。
wounded|伤员
wounded.l|倒下的人并没有死。接下来两分钟你做什么，决定他的生死。
wounded.1|他大约有 {wound} 秒，每再中一弹就更短。
wounded.2|任何战友用 {mate} 秒能救起他，医护兵只需 {medic} 秒。
wounded.3|在医疗帐篷的 {beds} 张床位之一躺半分钟，他就完好如初。
wounded.4|救护小队会自行出动。救护车走得更远，一次能带回 {seats} 人。上面的医护兵不带武器。
wounded.5|在火力下他们会抛绳把人拖走。给他们放烟。
prisoner|俘虏
prisoner.l|不是每个人都战到最后一人。
prisoner.1|溃败小队的最后几人可能会举起手。旁边的小队会把他们带走。
prisoner.2|他们会在你的基地受审。之后一段时间你能看到敌人在哪里建造。
prisoner.3|反过来也一样。看守一死，你的人就重获自由。
prisoner.4|当他们被压制、人数少又无望时就会投降。包围他们，不要只顾着射击。
ranks|军衔
ranks.l|人会学习，只要活得够久。
ranks.1|战斗、救治伤员和夺取地盘都会带来经验。共有四级军衔。
ranks.2|每升一级，瞄得更准，装弹更快，也更能保持冷静。
ranks.3|从外表就能看出来：更好的头盔和背心，然后是步枪上的瞄具、灯和激光。
ranks.4|老小队里的新人从最底层开始。趁最后一名老兵倒下之前把它撤出来。
ranks.5|特种部队到来时就是最高军衔。
view.6|敌方建筑在你的人看到之前一直隐藏，看到之后就留在你的地图上。战壕和弹坑人人可见。
base.6|失去最后一座基地又没有挖掘机的人会得到援助：15 秒后来一台新的挖掘机，并附上一座前沿基地的补给。最多每五分钟一次。
#war
of|{n}之战
how|如何运作
diary|战争日记
new|新的战争
desk|回到地图桌
day|天数
dayn|第 {n} 天
supply|补给
army|单位
will|士气
will.h|双方士气。败仗、伤亡和失去土地都会使它下降。归零者放弃战争。
cutoff|被切断
begin.t|一场新的战争
begin.d|选择两支军队和国家。地图显示将在哪里作战。
begin|开始战争
other|换个国家
other.h|用同样的设置绘制一张新地图。
one|只打一场
one.h|一场单独的大战，有总部、预备队和工事，没有外围的战争。
set.side|你率领
set.side.h|整场战争中你的军队。
set.foe|对手
set.foe.h|战线另一侧的军队。
set.theme|国家
set.theme.h|每场战斗的季节与气候。
set.size|规模
set.size.h|区域数量。小国一个晚上就能分出胜负。
set.general|他的将军
set.general.h|他如何安排每一天、如何作战。
set.diff|难度
set.diff.h|他的补给、兵力和思考速度。100 % 是公平的战争。
set.pace|战斗
set.pace.h|每方带多少士气进入战斗，以及夜幕何时结束它。
size.small|小，9 个区域
size.medium|中，14 个区域
size.large|大，20 个区域
pace.short|短，15 分钟
pace.normal|普通，30 分钟
pace.long|长，60 分钟
k.hq|总部
k.village|村庄
k.large|众多村庄
k.farms|农田
k.rivers|水乡
k.city|城市
k.ruins|古老遗迹
is.own|己方
is.foe|敌方占领
morning|第 {n} 天早晨
first|战线已经稳定。从今天起由你下令。
night|昨夜送来 {n} 补给。
night.man|一名新兵加入各单位。
night.men|{n} 名新兵加入各单位。
night.cut|{s}失去了回家的路，已经陷落。
night.cutfoe|{s}与外界完全隔绝，放弃抵抗，现在归你。
threat|侦察兵确信：他今天会进攻{s}。
threat.maybe|俘虏说要进攻{s}。也可能是诡计。
threat.weak|{s}附近传来引擎声，但没有进攻的迹象。
threat.none|没有进攻的迹象。他似乎在挖工事。
pick|今天的计划
pick.t|选择前线的一处红色区域进攻，或选择己方一处来坚守或加固。你每天指挥一场战斗。
wait|等待他进攻
wait.none|让这一天过去
wait.h|今天不主动进攻。不作战的单位得到休整，补充速度加倍。
brings|产出
aday|每天 {n} 补给
fort|工事
guess|参谋部认为
odds.good|胜算不小
odds.even|胜负难料
odds.hard|会很艰难
odds.bad|最好不要
attack|进攻
attack.h|今天由你指挥对这个区域的进攻。与此同时，守备单位得应付他的一切举动。
hold|亲自坚守
hold.h|你带着单位在这里等他，并指挥防守。
dig|挖工事，{n}
dug|今天在挖
dig.h|区域遭到进攻时，机枪巢、战壕和铁丝网已准备就绪。每天一级，最多三级。
drop|看别处
safe|他今天到不了这个区域。
far|你的地盘还没有与这个区域相邻。
far.hq|他的总部。你需要先占住周围的两个区域才能进攻它。
plan.attack|进攻{s}
plan.hold|坚守{s}
g.army|第一波
g.army.t|战斗开始时就在场上。
g.res|预备队
g.res.t|战斗中你召唤时驶来。
g.guard|守备
g.guard.t|留在前线，迎击他在别处的进攻。
card|{k}，由 {n}（{r}）率领。{a}/{b} 人。
card.v|{k}，车长 {n}（{r}）。状况 {h} %。
card.h|点击把它送到下一组。
take|携带补给
take.h|你在战斗中可以花费的数量。剩下的会带回来。
hire|新单位
hire.h|用补给购买一支新单位。它加入预备队。
hire.t|新单位加入预备队。军队最多容纳 {n} 支单位。
go|下达命令
staff|交给参谋部
staff.h|战斗按胜算决定，不需要你。通常伤亡更大。
hold.note|如果他进攻别处，你的所有单位都会作为预备队晚到。
left|{s}之战尚未结束
left.save|你中途离开了。一切都停在你保存时的样子。
left.none|你中途离开且没有保存。可以从头再打。
goon|继续
again|从头再打
new.q|桌上的这场战争将会丢失。
new.y|清空桌子
next|第二天早晨
end|结束
evening|第 {n} 天傍晚
eve.quiet|这一天没有一声枪响。大家睡觉、写信、补靴子。
eve.wrong|我们在{want}等他，他却来了{s}。
eve.att.won|{s}已在我们手中。
eve.att.lost|对{s}的进攻失败了。
eve.hold.won|{s}守住了。
eve.hold.lost|我们不得不放弃{s}。
eve.foe.off|他对{s}的进攻没有到来：我们占住了他的出发地。
eve.foe.held|守备队在{s}把他击退。
eve.foe.took|我们忙着的时候，他拿下了{s}。守备太弱了。
eve.best|值得一提：{r} {n}，使 {k} 名敌人失去战力。
r.will|我方士气
r.foe|敌方士气
r.men|损失人数
r.kills|歼敌人数
r.gone|覆灭单位
r.up|晋升单位
r.joined|带回新单位
r.back|带回补给
r.days|天数
r.battles|战斗
r.score|胜 {a}，负 {b}
won|战争胜利
lost|战争失败
why.hq.won|他的总部陷落了。
why.hq.lost|我们的总部陷落了。
why.morale.won|他的军队已无斗志。
why.morale.lost|我们的军队已无斗志。
log.start|你接过指挥权。
log.quiet|平静的一天。
log.att.won|攻占{s}。
log.att.lost|进攻{s}失败。
log.hold.won|顶住进攻，守住{s}。
log.hold.lost|失去{s}。
log.foe.held|守备队守住了{s}。
log.foe.took|我们在别处作战时失去了{s}。
log.cut.own|{s}被切断后陷落。
log.cut.foe|{s}被切断后投降。
log.over.won|战争胜利。
log.over.lost|战争失败。
first.begin|{s}：现在还不能进攻，请先开始战争
first.this|先打完{b}之战，再去{s}
#man
m|{n} 米
s|{n} 秒
kmh|{n} 公里/时
mm|{n} 米
cm|{n} 厘米
f.price|价格
f.men|人数
f.ready|训练时间
f.sight|视野
f.nades|手雷
f.smokes|烟雾弹
f.drones|无人机
f.c4|炸药
f.crew|车组
f.speed|速度
f.seats|座位
f.wounded|伤员位
f.vsmoke|烟幕弹
f.flares|热诱弹
f.resup|补给范围
f.jams|干扰无人机范围
f.section|每段
f.build|建造时间
f.posts|射击位
f.beds|床位
f.crates|库存箱数
f.depth|深度
f.width|宽度
f.dig|一人挖一段
f.room|每段可站
f.delay|到达时间
f.line|线的长度
f.circle|圆圈宽度
need|需要：{n}。
from|来自：{n}。
auto|自动工作，无需命令。
drop|用降落伞落在你指的地方。
unique|同时只能有一个。
arm|{n} 分钟后就绪。
stealth|难以发现。
bridge|携带一座桥。
hands|由士兵铺设。
under|位于地下。
small|士兵或挖掘机都能建造。
machine|需要挖掘机。
team|这 {n} 个人
up|{r}（拥有{b}后）
arms|武器
takes|要什么才能挡住它
unlocks|解锁
wholemap|整张地图
none|无
seats|{n} 个座位
hits|命中 {n} 次可放倒一人。
hit|命中一次即可放倒一人。
dead|{a} 米内致命，{b} 米内危险。
hurt|{b} 米内危险。
tank|坦克正面能挨 {a} 发，侧面 {b} 发，背面 {c} 发。
tank1|一发就能击毁任何坦克。
scratch|对坦克只是挠痒。
light|能打穿轻装甲，打不穿坦克。
air|只对空中目标。
menreach|对人员射程 {n} 米。
airtoo|也能打空中目标。
salvo|一次齐射 {n} 发。
every|每 {n} 秒一发。
setup|需要 {n} 秒架设。
setup2|架设需要 {n} 秒，撤离需要 {m} 秒。
rockets|火箭弹：正面 {a}，侧面 {b}，背面 {c}。
shells|坦克炮弹：正面 {a}，侧面 {b}，背面 {c}。
sam|{n} 枚导弹可将其击落。
sam1|一枚导弹可将其击落。
atgm|{n} 枚反坦克导弹，任意方向。
atgm1|一枚反坦克导弹，任意方向。
bul.soft|连步枪都能打伤它。
bul.heli|各种子弹都会累积伤害。
bul.none|子弹毫无作用。
bul.heavy|重机枪能打伤它，步枪不能。
track|地雷或打在侧面的火箭弹可能打断履带。
st.rocket|火箭弹
st.rocket1|火箭弹
st.shell|坦克炮弹
st.shell1|坦克炮弹
st.charge|炸药
st.charge1|炸药
tr.fire|你作战的战线。前壁的踏台让人人都能射击，缩回去只要一秒。
tr.comm|又深又没有踏台。人员、弹药箱和伤员都能隐蔽地往返前线。
tr.sap|又窄又快，由士兵自己挖。总比没有强，而通常你什么都没有。
tr.pit|空地上随处可挖的四人坑。许多战壕就是从它开始的。
tr.dugout|胸墙下的房间。坐在里面的人听得见炮击，也活得下来。
tr.tank|履带和车轮都跨不过的宽度。他只能绕路，或者带桥来。
k.group|选中编队
k.groupSave|保存编队
k.groupAdd|加入编队
k.view|前往已存视角
k.viewSave|保存此视角
k.tab|卡片页
mouse|鼠标
ms.left|左键单击
ms.left.t|选择
ms.drag|左键拖动
ms.drag.t|选中框内全部
ms.double|双击
ms.double.t|屏幕上所有同类
ms.shift|Shift + 左键
ms.shift.t|加选或减选
ms.right|右键单击
ms.right.t|前往、攻击、进入、修理
ms.face|右键拖动
ms.face.t|前往并面朝该方向
ms.run|右键两次
ms.run.t|奔跑
ms.queue|Shift + 右键
ms.queue.t|排到之后
ms.wheel|滚轮
ms.wheel.t|缩放。按住 Alt：上下一层楼
ms.middle|中键拖动
ms.middle.t|移动视角
ms.edge|屏幕边缘
ms.edge.t|推动视角
rebind|更改按键
rebind.h|打开包含所有按键的页面。
a.men|开局兵员
a.spread|步枪散布
a.spread.t|60 米处，越小越好
a.rifle|步枪小队价格
a.tank|坦克
a.carrier|最便宜的运兵车
a.art|炮兵
a.art.t|及其射程
a.heli|直升机
a.aa|对空
a.strikes|空中支援
a.map|开启小地图
a.special|简而言之
fobmore|你每拥有一座基地，下一座就贵 20 %。
#place
tongue|zh
#ed
unnamed|未命名地图
new|新地图
new.d|生成器铺好地形，然后由你手动修改。
draft|在桌上，尚未保存
over|“{n}”还在桌上且未保存。要丢弃吗？
anyway|丢弃
import.d|别人发给你的地图文件。
open|打开
copy|编辑副本
play|开玩
play.d|玩哪种模式？
play.h|保存地图，然后进入军队选择。
use|在此作战
save|保存
save.h|把地图留在你自己的列表中。Ctrl + S 效果相同。
save.d|它会以这个名字出现在每个地图列表中。
kept|“{n}”已保存
k.wheel|滚轮
k.right|右键
k.tools|选择工具
k.zoom|拉近和拉远
k.pan|移动图纸
k.size|画笔大小
k.turn|旋转，加 Shift 反向
k.del|删除所选
k.undo|后退一步，前进一步
k.esc|放开，再离开
saved|已保存
unsaved|未保存
change|1 处更改
changes|{n} 处更改
nhouses|{n} 栋房屋
fit|整张地图
fit.h|重新显示全部。滚轮拉近，右键或中键移动图纸。
undo|撤销
redo|重做
undo.h|Ctrl + Z 后退一步，Ctrl + Y 再做一次。
sheet|测绘图纸
sheet.h|左键：使用工具。滚轮：拉近或拉远。右键或中键：移动图纸。用键盘：回车在图上放十字，方向键移动它，回车使用工具，Esc 放开。
working|测绘中
noroom|这里放不下
full|地图放不下更多此类内容
m|{n} 米
size|大小
size.h|也可用 [ 和 ] 键，或 Shift 加滚轮。
width|宽度
height|高度
left|左转
right|右转
turn.h|R 和 Shift + R 旋转 15 度。在你旋转之前，房屋朝向最近的道路。
delete|移除
delete.h|Delete 键效果相同。
reset|旗帜和出发区复原
reset.h|把旗帜和出发区放回生成器原来的位置。
oneflag|地图至少需要一面旗
tenflags|这么大的地图最多 {n} 面旗
aflag|旗帜 {n}
astart|出发区 {n}
ahouse|房屋
ways|到旗帜的路程
ways.good|公平
ways.fair|相差 {n} %
ways.bad|不公平，相差 {n} %
ways.cut|有一面旗无法到达
sel.flag|把它拖到该在的位置。
sel.start|拖动它。补给道路会跟着走。
sel.house|它是地形自带的。你可以移除它，再建别的。
sel.op|把它拖到别处，用 R 旋转。
sel.line|拖动白点可弯曲它，拖动线本身可移动它。
select|选择
select.h|点击旗帜、出发区、房屋或你画过的任何东西，然后拖动或移除。
road|道路
road.h|逐点点击，双击结束。靠近其他道路的端点会自动连接，桥梁自动生成。
water|水域
water.h|河流沿你点击的点流动。湖泊填满圆圈。
site|地点
site.h|一次点击放下整个地点，并连好周围的道路。
house|房屋
house.h|一次一栋建筑。
wood|树林
wood.h|按住按键涂画。
land|田地
land.h|涂画耕地、庄稼、草地或裸地。
hill|地势
hill.h|抬高、降低或整平地面。
line|围栏
line.h|逐点点击，双击结束。在这里画的战壕从第一分钟起就已挖好。
prop|物件
prop.h|单个物件，可供几个人掩护。
flag|旗帜
flag.h|点击竖起旗帜，拖动可移动。最多十面。
cut|擦除
cut.h|移除画笔下的东西。
road.1|土路
road.2|碎石路
road.3|柏油路
water.river|河流
water.lake|湖泊
wood.mixed|混交林
wood.conifer|针叶林
wood.birch|桦树
wood.orchard|果园
wood.bush|灌木
land.plough|耕地
land.crop|青苗
land.wheat|麦田
land.meadow|草甸
land.dry|枯草
land.forest|林地
land.dirt|裸土
land.gravel|碎石
land.sand|沙地
hill.up|抬高
hill.down|降低
hill.flat|整平
line.hedge|树篱
line.trees|行道树
line.fence_wood_picket|尖木栅栏
line.fence_plank|木板墙
line.fence_mesh|铁丝围栏
line.wall_stone|石墙
line.wall_brick|砖墙
line.wall_mud|土墙
line.trench|战壕
prop.haybale_round|圆草捆
prop.haybale_square|方草捆
prop.woodpile|柴堆
prop.car_sedan|轿车
prop.car_van|面包车
prop.tractor|拖拉机
prop.truck_civil|货车
prop.container_blue|集装箱
prop.barrels|油桶
prop.concrete_blocks|水泥块
prop.rock_2|巨石
prop.rock_3|大岩石
prop.well|水井
prop.water_tower|水塔
cut.all|全部
cut.things|树木与物件
cut.houses|房屋
cut.roads|道路
site.village|村庄
site.farm|农庄
site.town|小镇
site.works|工厂
site.strong|据点
site.hamlet|小村落
site.mudtown|沙漠城镇
site.castle|城堡
site.forum|神庙遗址
site.oasis|绿洲
house.house|房子
house.house_small|小房子
house.dacha|乡间小屋
house.farmhouse|农舍
house.barn|谷仓
house.shed|棚屋
house.shop|商店
house.church|教堂
house.village_school|学校
house.town_hall|市政厅
house.hiphouse_m|联排房
house.hiphouse_s|窄联排房
house.flathouse|排屋
house.arcadehouse|骑楼
house.oldtown_hall|行会大楼
house.clock_tower|钟楼
house.block5|居民楼，5 层
house.block9|居民楼，9 层
house.block_tower|塔楼
house.office|办公楼
house.factory_hall|厂房
house.warehouse|仓库
house.garage_row|车库
house.mudhouse_s|小土坯房
house.mudhouse_m|土坯房
house.mudhouse_l|大土坯房
house.desert_house|平顶房
house.desert_villa|别墅
house.desert_shop|商店
house.desert_ruin|破败房屋
house.caravanserai|商队驿站
house.citywall|城墙
house.citywall_broken|残破城墙
house.citywall_gate|城门
house.citywall_tower|城墙塔楼
house.waterwheel|水车
mine|我的
ownmap|自制地图
changed|手动修改过。进入房间后可看到。
openin|在编辑器中打开
byhand|手动修改
byhand.h|在地图编辑器中打开这块地形：画道路和树林，摆放房屋，移动旗帜。
byhand.old|这块经典地形是固定的，无法手动修改。
sides|出发区数量
sides.h|这张地图可供几方作战。
nsides|{n} 方
from|从游戏自带的地图开始
ways.no|无法进行战斗
no.near|起始区 {a} 与 {b} 相距仅 {n} 米。
no.same|起始区 {a} 与 {b} 重叠在一起。
no.wet|旗帜 {f} 在水中。
no.way|并非每一方都能到达旗帜 {f}。
no.more|另有 {n} 处
no.t|这张地图有问题
no.q|仍要在上面战斗吗？
no.any|仍然开始
no.back|返回地图
#num
sep|,
list|，
#role
rifle|步枪手
leader|队长
support|弹药手
mg|机枪手
saw|自动步枪手
at|火箭手
medic|医护兵
marksman|精确射手
sniper|狙击手
spotter|观察手
engineer|工兵
manpads|防空射手
mortar|迫击炮手
loader|装填手
atgm|导弹射手
drone|无人机操作员
gunner|炮手
observer|观察员
runner|传令兵
crew|车组成员
#name
rifle|步枪小队
mg|机枪组
at|反坦克组
recon|侦察组
engineer|工兵组
manpads|肩射防空组
mortar|迫击炮组
sniper|狙击双人组
atgm|反坦克导弹组
support|支援小队
sf|特种部队
medevac|救护小队
hqguard|总部卫队
outpostcrew|前哨守军
runner|传令兵
opgunner|机枪手
opwatch|观察员
opmedic|医护兵
crew|车组
leopard2|豹 2A7V
bradley|M2A3 布雷德利
stryker|M1130 斯特赖克
mrap_west|防雷车
howitzer|M119 榴弹炮
gepard|猎豹防空车
ah64|AH-64 武装直升机
uh60|UH-60 运输直升机
t90|T-90M
bmp3|BMP-3
btr80|BTR-80
mrap_east|装甲卡车
grad|BM-21 冰雹
tos|TOS-1A
kub|Kub 防空导弹车
hind|米-24 雌鹿
ka52|卡-52
technical|武装皮卡
rebel4x4|突袭越野车
t72|T-72
katyusha|火箭卡车
scud|飞毛腿发射车
landdrone|地面无人机
radar_truck|雷达车
digger|挖掘机
lorry|补给卡车
ammo|弹药车
ambulance|救护车
bridgelayer|架桥坦克
utility|通用车
hq|总部
fob|前沿基地
barracks|兵营
factory|工厂
research|研究中心
helipad|停机坪
medic|医疗帐篷
outpost|前哨
silo|导弹发射井
wire|铁丝网
mines|雷区
camonet|伪装网
twall|水泥墙
hedgehogs|反坦克桩
mgnest|机枪巢
tower|塔楼
dump|弹药堆
bunker|碉堡
pillbox|混凝土碉堡
dline|防线
sandbags|沙袋
aagun|近防炮
ied|简易炸弹
tunnel|地道口
tile|地道
charge|C4 炸药
aidpost|地道救护站
tbarracks|地道兵营
jdam|制导炸弹
a10|A-10 攻击
su35|苏-35 攻击
airstrike|地毯式轰炸
napalm|燃烧弹
shahed|自杀式无人机
nuke|核打击
barrage|火箭弹齐射
supply|空投补给
s:mines|空投布雷
#desc
rifle|军队的中坚。夺取并守住地盘，突击战壕和房屋。拥有医疗帐篷后加入一名医护兵，拥有研究中心后加入一名精确射手。
mg|两挺机枪。压制看得见的一切。架设较慢，在窗户和战壕里极为致命。
at|两名火箭手。正面命中四次可击毁坦克，从背面一两次即可。
recon|看得远。侦察无人机为你的火炮指示目标，四架 FPV 无人机负责攻击：可让它们自行飞行，也可由你亲自操控。
engineer|修理车辆和建筑，布设地雷和铁丝网，炸开墙壁。
manpads|肩射导弹，对付直升机和战机。
mortar|两门炮。向 250 米内任意一处发射高爆弹或烟雾弹。装填手会去取新炮弹。
sniper|一枪一个，射程达 280 米。静止时很难被发现。
atgm|制导导弹。几乎一击必毁，射程 330 米。
support|便宜的人手：为迫击炮、前哨和前线小队运送弹药。
sf|训练有素的老兵。用降落伞精确落在你指的地方。
medevac|自动出动，接回帐篷 170 米内的伤员。
runner|每次从基地为前哨取两箱弹药。
opgunner|操作前哨的两挺重机枪之一。
opwatch|用望远镜监视前哨前方的地面。机枪手倒下时由他接替。
opmedic|留在前哨，救治在前哨内或附近受伤的人。
leopard2|主战坦克。用正面冲在前：那里能挨四发火箭弹或三发炮弹，背面几乎不行。
bradley|载六人，25 毫米机炮，陶式导弹。
stryker|快速八轮运兵车，载九人。
mrap_west|装甲卡车。不怕地雷和步枪。
howitzer|牵引火炮，射程 476 米，空爆弹。架设需七秒。
gepard|雷达制导双联炮。能击落直升机、无人机、火箭弹和炮弹。
ah64|悬停猎杀装甲。让它远离导弹。
uh60|载十二人，可在任意地点索降。两名舱门机枪手提供掩护。
t90|带反应装甲的主战坦克。它的自动装弹机殉爆极为壮观。
bmp3|载六人，配 100 毫米和 30 毫米炮，并可发射炮射导弹。
btr80|八轮，八人，一门 14.5 毫米机枪。
mrap_east|装甲卡车。不怕地雷和步枪。
grad|十五秒内三十枚火箭弹。覆盖整个圆圈。
tos|温压火箭弹，射程 50 到 260 米。每个落点由你亲自选择。
kub|雷达制导防空导弹，射程 520 米。
hind|会飞的装甲车：武装与运输合二为一。
ka52|灵活的武装直升机，共轴双旋翼。
technical|架着重机枪的皮卡。快、便宜、脆弱。
rebel4x4|迅速运送五人。
t72|缴获的主战坦克。
katyusha|从卡车后面发射七枚火箭弹。
scud|一枚导弹能夷平一个街区。停车到发射四十秒，装填需十箱弹药。
landdrone|带轮子的遥控炸弹。能钻到坦克底下，也能开进房屋。
radar_truck|打通外部援助：坦克、飞毛腿和小地图。保护好它。
digger|挖战壕，建造所有建筑。失去它，你就不再壮大。
lorry|整场战斗往返于地图边缘和基地之间。路越长，装得越多。每座基地三辆。
ammo|为周围所有小队、火炮和车辆补充弹药。被击中会爆炸。
ambulance|最多接回四名伤员并送到帐篷。
bridgelayer|在河流和反坦克壕上架设突击桥。
utility|牵引火炮，干扰无人机，载三人。
hq|只有总部失守后才能建。自带警卫和一门拦截火箭弹与无人机的近防炮，每两分钟有一次空投补给。
fob|其他建筑都需要附近有一座。解锁卡车。为周围人员和火炮补充。光标处的数字是每趟运输带来的补给。
barracks|训练步兵。兵营越多，训练越快，单位越便宜。
factory|组装车辆。坦克还需要研究中心。
research|开启小地图。解锁坦克、炮兵、空中支援、狙击手和特种部队。
helipad|直升机的基地。为其修理和装弹。
medic|十四张床。躺半分钟即可痊愈。训练救护小队和救护车。
outpost|下沉式阵地，配两挺重机枪。会自行挖一条通往基地的战壕。
silo|建成三分钟后，一枚核导弹就绪。全图都会收到警告，敌人会冲它而来。
wire|让人只能慢慢爬。履带会把它压平。
mines|每段四枚地雷，由士兵布设。不会炸自己人，但会被己方炮弹引爆。
camonet|遮住下面的东西，并能兜住一架无人机。
twall|三米高的水泥。挡住视线、子弹和车辆。
hedgehogs|钢制拒马。挡住一切车轮和履带。
mgnest|沙袋圈加一挺重机枪。最好建在战壕旁。派人去操作。
tower|顶部有机枪的水泥瞭望塔。看得过树林和房屋，而人人也看得见它。
dump|战壕旁的八箱弹药。周围小队会自行补充。
bunker|木材与泥土。可建在战壕上或空地上。四个射孔。
pillbox|钢筋混凝土。火箭弹奈何不了它。
dline|一笔画出整个阵地：之字形射击壕，前面一道铁丝网。按段计价。
sandbags|齐胸高的墙，拖线建造。按段计价。
aagun|撕碎 170 米内的无人机、火箭弹和直升机。
ied|埋设的炸药。车辆经过或你下令时引爆。
tunnel|通往地下的入口。小队从一个口消失，从另一个口爬出。
tile|从地道口一格一格地挖，由里面的人或洞口的挖掘机完成。按格计价。
charge|地道顶下的炸药。把上面的一切炸飞。
aidpost|地下八张床，火炮够不着。救护小队把伤员抬下去。
tbarracks|在地下训练步兵。他们从最近的地道口走出来。
jdam|一枚重型炸弹落在红色烟雾标记上。能夷平房屋或基地围墙。
a10|从你的停机坪起飞。向圈内发射两枚制导导弹，或用巨炮扫射一次。
su35|从你的停机坪起飞。向圈内发射两枚制导导弹，或用机炮和火箭弹扫射一次。
airstrike|重型轰炸机沿你画的线投下一条弹带。途中可能被击落。
napalm|一条火带。烧掉树林、战壕和里面的所有人。
shahed|引擎轰鸣着飞越地图，俯冲攻击一座建筑或一支车队。可以被击落。
nuke|就绪发射井中的一枚导弹。人人都听得到警报。
barrage|从地图外走私来的火箭弹，全部落在一个圆圈里。
s:mines|从空中沿一条线撒布地雷。
#weapon
m4|M4 卡宾枪
ak74|AK-74M
akm|AKM
carbine|卡宾枪
pistol|手枪
m249|M249 机枪
m240|M240B 机枪
pkm|PKM 机枪
m2|M2 重机枪
dshk|DShKM 重机枪
dmr|M110 精确步枪
svd|SVD 狙击步枪
sniper|重型狙击步枪
rpg7|RPG-7
at4|M136 火箭筒
javelin|标枪导弹
kornet|短号导弹
stinger|毒刺导弹
igla|针式导弹
mortar|82 毫米迫击炮
frag|手雷
smoke|烟雾弹
c4|爆破炸药
coax_w|同轴机枪
coax_e|同轴机枪
roof50|12.7 毫米机枪
kord|12.7 毫米 Kord
kpvt|14.5 毫米 KPVT
bushmaster|25 毫米机炮
a30|30 毫米机炮
gepard35|双联 35 毫米炮
cram|近防炮
l55|120 毫米炮
d125|125 毫米炮
a100|100 毫米炮
tow|陶式导弹
konkurs|炮射导弹
hydra|70 毫米火箭弹
s8|80 毫米火箭弹
hellfire|地狱火导弹
ataka|攻击导弹
m230|30 毫米链炮
yakb|12.7 毫米加特林
gau8|GAU-8 机炮
gsh30|30 毫米航炮
maverick|空对地导弹
m119|105 毫米榴弹炮
grad|122 毫米火箭弹
katyusha|卡车火箭弹
tos|温压火箭弹
scud|弹道导弹
kub|Kub 防空导弹
jdam|制导炸弹
napalm|燃烧弹
nuke|核导弹
mk82|250 公斤炸弹
fpv|FPV 无人机装药
landdrone|地面无人机装药
mine|地雷
ied|路边炸弹
cookoff|弹药殉爆
fuel|燃料爆炸
#plan
gatherBase|集结，准备进攻敌方基地
scoutBase|先侦察敌方基地
prepBase|炮击敌方基地，然后出发
frontBase|正面进攻敌方基地
leftBase|从左翼绕向敌方基地
rightBase|从右翼绕向敌方基地
bothBase|两翼同时绕向敌方基地
weakBase|敌方基地守军太多：暂不进攻
stormBase|突击敌方基地
backBase|伤亡过大：后撤
siegeBase|炮击敌方基地，直到无人还击
strikeBase|空中支援
dronesBase|无人机飞越敌方战线
digBase|挖掘工事
braceBase|敌人在我方基地前集结：守住防线
mateBase|支援盟友
open|开局：每支小队各取一面旗
take|抢在敌人之前拿下旗帜 {f}
hold|守住旗帜 {f}
brace|敌人在 {f} 前集结：守住防线
dig|在旗帜 {f} 挖掘工事
gather|集结，准备进攻 {f}
scout|先侦察 {f}
prep|炮击 {f}，然后出发
front|正面进攻 {f}
fix|从正面牵制 {f} 的敌人
left|从左翼绕向 {f}
right|从右翼绕向 {f}
both|两翼同时绕向 {f}
weak|{f} 的敌人太多：暂不进攻
look|去侦察你标记的地点
help|正赶往你标记的地点
storm|突击 {f}
fake|在 {f} 拖住他们
back|{f} 伤亡过大：后撤
again|换条路去 {f}：这条代价太高
counter|在 {f} 反击
relief|增援 {f} 的守军
mate|在 {f} 支援盟友
base|把他们赶出我方基地
raid|袭扰敌后
lorry|猎杀敌方补给卡车
guard|为我方卡车护航
siege|炮击 {f}，直到无人还击
battery|压制敌方火炮
strike|空中支援 {f}
drones|无人机飞往 {f}
crate|取回空投的补给
fob|新建前沿基地
outpost|在基地前方设前哨
eco|更多卡车
armour|为下次推进准备坦克
drop|特种部队空降敌后
silo|导弹发射井
silofoe|不惜代价摧毁敌方发射井
reserve|预备队留在 {f} 后方
mines|在敌方道路上布雷
tunnel|在前线地下挖地道
giveup|大势已去
#act.hand
noglass|这里没有人带瞄准镜
window|他去找窗口
bolt|上膛
reload|装填中，{n} 秒
empty|弹药用尽
setup|架设中，{n} 秒
lock|对准目标，{n} 秒
nolock|没有可锁定的目标
fly|十字线压住目标
loading|装填中，{n} 秒
kill|击毙
head|爆头
down|击伤，已倒下
hurt|命中
wreck|击毁
armour|命中
none|无效
at|{s}，{n} 米
kills|击毙 {n}
zoom|倍率
breath|屏息
heat|日光
day|热成像
next|下一目标
back|返回
fire|开火
mg|机枪
k.click|点击
k.wheel|滚轮
k.shift|Shift
k.right|右键
no.taken|他正由别人操控
no.down|他受伤了
no.busy|他腾不出手
no.aboard|他在车上
no.away|那里不行
no.noscope|他没有瞄准镜
nobody|这里没有人可以操控
jam|卡壳
blocked|有遮挡
nextman|下一名士兵
reload1|换弹
walk|移动
aim|精确瞄准
run|奔跑
low|蹲下、卧倒
frag|手榴弹
use|互动
lead|小队跟随
lead1|小队跟着他
lead0|小队留在原地
w.care|给他包扎
w.up|上楼
w.down|下楼
w.rearm|拿弹药
w.loot|拿他的弹药
w.mount|上车
w.take|接手
w.post|就位
w.leave|离开岗位
w.enter|进屋
w.climb|爬进去
w.jump|跳出窗户
w.over|翻过去
off.hit|{s} 中弹
off.dead|{s} 阵亡
off.caught|{s} 被俘
off.aboard|{s} 已上车
off.noscope|他没有瞄准镜
#act
pulldn|拆除中
m.pullkeep|正在拆除 {n}%，点击则保留
m.ownmen|圈内有己方士兵
m.place|点击放置，拖动旋转
m.aim|按住拖动以瞄准
m.line|拖出一条线
m.next|下一段，右键结束
m.trench|拖画，或逐点点击
m.trench2|继续点击，回车完成
m.section|{n} 段
m.section1|1 段
m.perload|每趟
m.tint.near|此处不行：离基地太近
m.tint.far|此处不行：离基地太远
m.tint.enemy|此处不行：敌方地盘
m.tint.fog|此处不行：看不见的地方
m.tint.edge|此处不行：地图之外
m.tint.house|此处不行：这里有房屋
m.tint.block|此处不行：有东西挡着
m.tint.road|此处不行：道路须保持畅通
m.tint.water|此处不行：水面
m.tint.steep|此处不行：太陡
m.tint.trench|此处不行：这里有战壕
m.tint.unit|此处不行：这里有单位
m.tint.all|此处不行：地面受阻
m.short|缺少 {n} 补给
m.nothing|没有可撤销的
m.draft|先完成这条线：{key} 开挖，{esc} 放弃
m.strike|点击目标
m.strike1|点击航线起点
m.strike2|现在选方向
m.drop|点击降落地点
m.nohouse|请指向一栋房屋
m.home|再按一次 {key}：撤回最近的基地
m.tooclose|太近：{n} 米，最小 {m} 米
m.toofar|超出射程：{n} 米，最大 {m} 米
m.flight|{n} 米，飞行 {s} 秒
m.points|已标定 {n}/{m} 枚火箭弹
m.pointsGo|回车发射，{key} 撤回一枚
m.circle|拖得更宽：面积更大，火力更稀
m.radius|圆圈 {n} 米
m.missiles|两枚导弹射入圈内
m.guns|机炮扫射：先选中心，再选方向
m.howto|{key}：改用{name}
m.how.missiles|导弹
m.how.guns|机炮扫射
m.pull|点击要拆除的建筑
m.pull1|松开即拆除
m.pullN|已标记 {n} 个，松开即拆除
m.back|返还
m.pullno|只能拆自己的建筑
m.pullstop|点击则保留
m.pulltr|战壕
m.direct|{n} 米，点击开火
m.direct2|Shift：机枪
m.loading|装填中，{n} 秒
m.nodirect|请先选择带炮的车辆
ping.look|看这里
ping.attack|进攻这里
ping.defend|守住这里
fpv.lost|信号丢失
fpv.sig|信号
fpv.bat|电量
fpv.jam|受到干扰
fpv.weak|信号微弱
dig|挖掘
build|建造
waitdig|等待挖掘机
waitmen|等待小队
busydig|挖掘机正忙
helddig|挖掘机等待你点击
nodig|需要挖掘机
nomen|需要士兵
posts|没有空闲人手：所有小队都在坚守阵地
men|{n} 人
roof|顶
cellar|地
secs|{n} 秒
pinned|被压制
lost|最后出现
heard|听到炮声
noway|没人能到那里
nodrive|车辆无法通过
noseat|没有空位
nodoor|这片废墟没有入口
nofloor|这一层已经没了
nocrew|所有岗位都已有人
none|请先选择单位
nosmoke|没有烟雾弹了
nonade|没有手雷了
norocket|没有火箭弹了
nogun|这里没人能向地点开火
nodrone|没有无人机了
nogroup|编队 {n} 是空的
noidle|大家都在忙
nobase|没有基地了
noevent|还没有发生什么
few|请至少选择两支小队
big|合起来超过 14 人
nosplit|人太少，无法拆分
stored|已保存编队 {n}
viewStored|已保存视角 {n}
hold|停火
free|自由开火
marksOff|单位标记已隐藏，按 {key} 恢复
marksOn|单位标记已恢复
follow|跟随中
nofollow|已停止跟随
st.auto|姿势：视情况而定
st.crouch|姿势：蹲下
st.prone|姿势：卧倒
drill|战术：{name}
sure|再按一次确认
h.enter|右键：进入
h.man|右键：操作岗位
h.mount|右键：上车（{n} 个空位）
h.take|右键：接管
h.tow|右键：挂上牵引
h.bridge|右键：在此架桥
h.bridgeback|右键：收回桥梁
h.repair|右键：修理
h.help|右键：救助他
h.rearm|右键：领取弹药
h.attack|右键：攻击
h.trench|右键：进入战壕
h.rally|右键：在此集结
h.build|右键：参与建造
h.dig|右键：在此挖掘
h.pull|右键：拆除
h.hold|按住：修理
soldiers|这是士兵的活
noeng|需要带工具的工兵
nowork|需要挖掘机或工兵
repairing|修理
rev.edge|地图边缘
rev.water|有水挡路
rev.house|有房屋挡路
rev.wreck|有残骸挡路
rev.trench|有战壕挡路
rev.block|有东西挡路
n.noroute|没有通路
n.noentry|没有入口
n.full|已满
n.auto|自动行驶
n.track|履带脱落
n.engine|发动机已毁
n.driver|驾驶员倒下
n.vempty|车上没人
n.cant|这个做不到
n.noammo|没有弹药
n.noline|没有射线
n.far|太远
n.nosmoke|没有烟雾弹了
n.notow|无法牵引
n.nobridge|没有携带桥
n.nogap|这里无需架桥
n.noleaf|附近没有树或灌木
n.leaffull|已经盖满树枝
n.widegap|太宽，桥架不过去
n.nobank|没有坚实的岸
n.soldiers|这是士兵的活
n.notools|需要带工具的工兵
n.whole|没有损坏
n.nothing|那里无事可做
w.range|超出射程
w.line|没有射线
w.armour|装甲太厚
w.load|装填中
w.ammo|没有弹药
w.low|炮管压不到那里
w.moving|必须停下
w.crew|炮位无人
w.min|太近
below|地道
senddown|{n} 人下去
comeup|从这里爬出
godown|{k} / {n} 已下去
goup|{k} / {n} 已出来
queue|{n} 人排队
fpv.hand|手动
fpv.home|起点
fpv.alt|高度
fpv.spd|速度
fpv.low|电量低
fpv.k.mouse|鼠标
fpv.k.click|点击
fpv.k.steer|转向
fpv.k.turn|旋转
fpv.k.speed|加速、减速
fpv.k.dive|俯冲
fpv.k.back|返回地图
#watch
eyes|视角
all|所有人
all.tip|没有战争迷雾：整个战场都可见。
one.tip|迷雾、单位和地图都按 {side} 所知显示。
others|其余各方
men|兵员
veh|车辆
supply|补给
income|每分钟
bases|基地
lost|人员损失
vlost|车辆损失
lead|{a} 以 {x} : {y} 领先
leadB|{a} 以 {x} : {y} 领先，{b} 正在失血
every|{a} 占有所有旗帜
everyB|{a} 占有所有旗帜，{b} 正在失血
round|第 {n} 回合，共 {of} 回合
take|{a} 正在夺取
flag|{a} 夺取旗帜 {f}
loses|{a} 失去{name}
taken|{a} 缴获{name}
strike|{a} 呼叫{name}
won|第 {n} 回合归 {a}
silo|{a}：导弹发射井
siloReady|{a}：导弹就绪
now|现在你看到 {side} 所见
nowAll|现在你看到一切
own|你方仍在战斗，因此你只能看到己方所见。
log|事件
tape|录像
tape.tip|点击时间线可跳到该时刻。向前时战斗快速推进，向后则重新构建。
ahead|正在快进
end|录像到此结束
differs|自 {n} 起，这场战斗与录像不一致。录像可能是用其他规则录制的。
#say
west.inf_select|步枪小队，待命。 / 请讲，指挥部。 / 在听。 / 小队就位。需要什么？ / 等你一句话。 / 全员到齐，可以干活。 / 有话请讲。 / 我们在。请讲。
west.inf_move|正在移动。 / 收到，出发。 / 收到，在路上了。 / 明白，转移阵地。 / 行进中，保持间距。 / 路线畅通，前进。 / 照办，正往那边去。 / 好，都起来，走。
west.inf_attack|交火！ / 目标已标记，开火！ / 自由开火，自由开火！ / 收到，发起进攻！ / 从这儿打掉他们！ / 明白，火力压上去！ / 边打边进，上！ / 靠上去，清掉他们！
west.inf_cover|进入掩护。 / 找结实的东西躲。 / 已隐蔽，盯着正面。 / 低头，压低身子。
west.inf_dig|铲子拿出来，开始挖工事。 / 开始挖战壕。 / 破土了。 / 收到，正在挖阵地。 / 在挖了。给我们几分钟。
west.inf_build|这就办，正在布置防御。 / 正在装沙袋。 / 收到，在这里修建。 / 把材料送到前面来。
west.inf_garrison|进入建筑。 / 贴墙排好，准备进去。 / 这些窗口我们守。 / 进屋。逐间清查。
west.inf_retreat|后撤！ / 脱离接触，往后方走！ / 收到，撤出！ / 分组撤退，走！
west.inf_contact|接敌！在正面！ / 敌方步兵，左侧！ / 接敌！在树线里！ / 看见他们了！正前方！ / 他们朝我们压上来了！ / 有动静！就在那儿！
west.inf_suppressed|我们被压制了！ / 这里火力很猛！ / 动不了，他们盯死我们了！ / 火力太猛，需要烟雾！ / 低头！别起来！
west.inf_mandown|有人中弹！有人中弹！ / 他伤得很重！陪着他！ / 这边有伤员！ / 这里需要帮忙！ / 把他拖进掩体！
west.inf_medic|喂！这里需要医护兵！ / 我中弹了！医护兵！ / 谁来帮帮我！ / 这边，医护兵！快！
west.inf_grenade|手雷出手！ / 我扔手雷了！ / 都趴下！手雷！ / 手雷扔过去了！
west.inf_incoming|全体趴下！炮击！ / 趴下！趴下！ / 当心！迫击炮！ / 隐蔽！炮击！
west.inf_ammo|弹药不多了！ / 只剩最后几个弹匣了！ / 这边快没子弹了！
west.inf_kill|目标倒下。 / 打中他了。 / 又少一个。 / 打得准，他倒了。
west.inf_reload|装弹！ / 换弹匣！ / 换弹匣，掩护我！
west.mg_select|机枪准备好了。 / 机枪架好，弹链已装。 / 给我们一片射界。
west.at_select|反坦克组，就绪。 / 发射筒已装弹。给我找辆装甲车。 / 指个大家伙给我们。
west.at_fire|导弹发射！ / 后方无人，发射！ / 火箭弹出膛！ / 向车辆开火！
west.sniper_select|瞄准镜清晰。 / 已就位，观察中。 / 视野很好。 / 上面很安静。就绪。
west.mortar_select|迫击炮组，炮已架好。 / 给我们坐标。 / 炮弹备好了。
west.mortar_fire|炮弹出膛！ / 装弹。放！ / 迫击炮开火，闪开！ / 已发射，等落点！
west.engineer_select|工兵，随时可以动工。 / 工具收拾好了。去哪儿？ / 地雷、铁丝网、桥。你说了算。 / 工兵组在此。
west.medic_select|医护兵。请讲。 / 急救包备好了。 / 谁要包扎？ / 随时可以救治伤员。
west.recon_select|侦察组，睁大眼睛。 / 侦察兵就绪。我们会保持安静。 / 正在观察前方。
west.drone_launch|无人机升空。 / 起飞。画面清晰。 / 上去了，有画面了。 / 无人机出发，正飞向目标。
west.sf_select|特种部队，就绪，无声。 / 没人知道我们在这儿。 / 把难的交给我们。 / 夜里干活？我们准备好了。
west.tank_select|坦克就绪，引擎热好了。 / 舱盖关好。有命令吗？ / 主炮已装弹。 / 重型坦克，待命。 / 驾驶员就位。炮手就位。 / 车长在此，请讲。
west.tank_move|驾驶员，前进。 / 出发。 / 收到，履带动了。 / 坦克转移阵地。 / 向前推进，注意两翼。
west.tank_attack|炮手，目标，正前方！ / 装填完毕。开火！ / 目标锁定。打！ / 炮弹出膛！ / 炮塔右转。开火！
west.tank_hit|中弹了！还能动！ / 装甲顶住了，继续打！ / 车体受损！ / 那发打穿了！
west.apc_select|运兵车可以上人了。 / 后面能坐一个小队。 / 跳板放下，让他们上。 / 运兵车组，待命。
west.arty_select|炮兵连待命。 / 火炮已瞄好，等着呢。 / 射击指挥，请讲。 / 把坐标发来。
west.arty_fire|炮弹已出膛！ / 全连，放！ / 火力任务，开炮！ / 炮弹在空中！
west.heli_select|飞行员在此，旋翼已转。 / 已升空，就绪。 / 直升机就位。 / 油量充足。要我们去哪儿？ / 机组升空，请讲。
west.heli_move|转向新航向。 / 收到，低空飞行。 / 在路上，压低机头。 / 变换位置，保持低空。
west.heli_attack|进入攻击航线！ / 机炮，开火！ / 火箭弹发射！ / 抓住目标，开火！
west.truck_select|卡车装好了，走吧。 / 补给司机，就绪。 / 这批货送哪儿？ / 油箱加满。随时出发。
west.digger_select|挖掘机发动了。 / 坑挖在哪儿？ / 铲斗准备好。指个位置。 / 挖掘机在此。正在划线。
west.unit_ready|新单位待命。 / 单位可以部署了。
west.building_done|施工完成。 / 工事已建好。
west.no_supply|补给不够。 / 现在还负担不起。
west.no_manpower|我们兵员不够。
west.no_ammo|弹药库存空了。
west.base_attacked|我方基地遭到攻击！ / 敌军正在打我们的基地！
west.unit_lost|我们损失一个单位。 / 与一支小队失去联系。
west.flag_captured|区域已控制。 / 我们拿下了目标。
west.flag_lost|我们丢了那个区域。 / 敌人占了我们的阵地。
west.fob_done|前沿基地投入使用。
west.fob_lost|前沿基地被毁。 / 我们失去了前沿基地。
west.enemy_armor|敌方坦克逼近！ / 发现坦克，正朝我们来！
west.enemy_air|敌机来袭！ / 附近有敌方直升机！
west.enemy_drone|头顶有敌方无人机！ / 无人机来袭，注意天上！
west.enemy_arty|敌方炮兵开火！ / 炮弹来袭，撤出该区域！
west.strike_inbound|空袭即将到达。 / 打击获准。清空目标区。 / 炸弹正在路上。
west.reinforcements|增援到了。 / 新部队已到集结点。
west.supply_dropped|空投已落地。 / 你们的补给落地了。
west.tickets_low|我们的预备队快用完了。 / 我们再经不起多少损失。
west.wave_incoming|敌军一波攻势来了！ / 下一轮进攻正在集结。准备！
west.research_done|研究完成。
west.victory|战场归我们了。干得好。 / 敌人垮了。胜利。
west.defeat|这仗输了。所有单位撤退。 / 防线破了。把人都撤出来。
west.battle_start|所有单位，行动现在开始。 / 这里是指挥部。祝各位好运。 / 各就各位。从这里开始。
west.silo_found|找到敌方导弹发射井。 / 发现导弹发射井。正在标记。
west.silo_armed|发射井正在准备。我们有三分钟。 / 他们在给导弹加注。阻止他们。
west.silo_destroyed|发射井已摧毁。威胁解除。 / 那口井什么也发射不了了。
west.nuke_warning|核警报。所有单位隐蔽。 / 弹头已升空。快到地下去。
west.storm_coming|沙暴来了。能见度会很差。 / 沙尘暴将至。彼此靠近。
west.storm_over|沙暴过去了。 / 尘土在散。继续。
west.wave_left|敌军从左侧来袭。 / 他们在我们左边集结。
west.wave_right|敌军从右侧来袭。 / 注意右边，他们来了。
west.wave_front|敌军正面来袭。 / 他们在我们正面展开。
west.wave_rear|敌军从背后来袭。 / 他们绕过来了。注意后方。
west.bridge_tank|发现架桥坦克。他们想过河。 / 他们正把桥运到河边。
west.crossing_stopped|他们的架桥坦克没了。渡河被阻止。 / 渡河失败。干得好。
west.jet_called|已呼叫战机。稍等。 / 你的战机正在起飞。
west.jet_inbound|战机在路上。低头。 / 高速进入。看见你的目标了。
west.jet_lost|我们损失了战机。 / 我方战机坠毁。
west.bomber_lost|轰炸机被击落。 / 我们损失了轰炸机。
west.oneway_drone|自杀式无人机来袭。打下来。 / 有架无人机直冲我们来。
west.inf_prisoner|抓到一个俘虏。 / 他投降了。带走。
west.inf_rope|绳子放下了，抓住。 / 给你抛绳子，抓紧。
west.inf_rope_got|拉住他了。拽上来。 / 他出来了。没事。
west.tank_smoke|放烟。 / 烟起来了，倒车。
west.inf_no_range|离这里太远。 / 他们在射程外。
west.inf_no_line|这里没有射界。 / 有东西挡住视线。
west.inf_no_armor|子弹全弹开了。 / 那层装甲我们打不动。
west.inf_floor_clear|这层清完。往上走。 / 一楼清完。 / 楼上清完。
west.inf_roof_clear|屋顶拿下。这栋楼是我们的了。 / 我们到屋顶了。全部清完。
west.inf_trench_collapsed|战壕刚塌了。 / 战壕塌了一段。
west.inf_tunnel_found|下面发现地道。 / 有条地道。通得很深。
west.army_full|已经满员。没位置了。 / 现在指挥不了更多单位。
west.reserve_arrived|预备队到了。 / 预备队已就位。
west.inf_captured|我们有人被俘了。 / 注意，我们的人落到敌人手里了。
west.inf_talks|俘虏开口了。阵地已标在你的地图上。 / 他说了不少。敌方阵地已标出。
west.inf_freed|我们的人救回来了。 / 弟兄们自由了。回来就好。
west.field_yougood|你没事吧？能走吗？ / 嘿。嘿，看着我。没事吧？ / 好了，应该能撑住。还行吗？
west.field_imgood|我没事。我没事。走，走。 / 嗯，我起来了。走吧。 / 我还能打。走。
east.inf_select|在听，指挥官。 / 我们小队随时听令。 / 我们在这里，指挥官。 / 我们等你下令。 / 分队就位。 / 准备接受任务。 / 武器都备好了。 / 是，指挥官。
east.inf_move|收到命令，出动。 / 现在就走。 / 前进，快。 / 向目标点移动。 / 小队出动了。 / 保持距离，跟我来。 / 明白，换阵地。 / 我们会到的。
east.inf_attack|进攻！前进！ / 开火！ / 目标锁定。开火！ / 狠狠压上去！ / 我们会打垮他们！ / 小队，冲锋！ / 摧毁那个阵地！ / 听我命令，开火！
east.inf_cover|隐蔽。 / 全都趴下。 / 躲在墙后。 / 掩护不错。我们守在这儿。
east.inf_dig|就在这儿挖工事。 / 拿铲子。快干。 / 战壕会很深。 / 土很软。开挖。 / 正在挖。
east.inf_build|修就修结实。 / 沙袋放这儿，铁丝网放那儿。 / 已经开工。 / 收到施工命令。
east.inf_garrison|进屋。 / 占住上层。 / 我们待在里面，守住。 / 检查门。检查窗。
east.inf_retreat|我们在后撤！ / 放弃阵地。走！ / 撤到第二道防线！ / 有序撤退，别慌！
east.inf_contact|敌人！就在前面！ / 看见敌人了！左边！ / 树林里有兵！ / 那边！路旁！ / 敌人在墙后面！ / 他们来了！右翼！
east.inf_suppressed|他们压住我们了！ / 火力太猛！动不了！ / 我们遭到猛烈射击！ / 头别抬！ / 烟雾！我们要烟雾！
east.inf_mandown|有伤员！ / 他受伤了！帮帮他！ / 有人倒下！这边！ / 把他拖回来！拖！ / 我们有人倒下了！
east.inf_medic|我们需要医生！这边！ / 我受伤了！救我！ / 医生！快！ / 我的腿！我要医生！
east.inf_grenade|手雷！我扔了！ / 手雷出手！ / 接着这个！ / 手雷过墙！
east.inf_incoming|炮击！全都趴下！ / 炮弹！隐蔽！ / 敌火来袭！ / 趴地上！快！
east.inf_ammo|弹药不足！ / 这是最后一个弹匣！ / 我们需要子弹，指挥官！
east.inf_kill|目标消灭。 / 那个完了。 / 少一个敌人。 / 好枪法。他倒了。
east.inf_reload|装弹！ / 换弹匣！ / 打空了！掩护我！
east.mg_select|机枪就位。 / 弹链装好。枪管还凉着。 / 整片地我们都守得住。
east.at_select|反坦克组就绪。 / 火箭弹已装好。 / 把坦克指给我们。
east.at_fire|送你们一枚火箭弹！ / 看，它烧起来了！ / 导弹发射！ / 向车辆射击！
east.sniper_select|从这儿什么都看得见。 / 步枪就绪。 / 今天没有风。 / 一枪就够。
east.mortar_select|迫击炮组就绪。 / 炮弹码好了。等着。 / 给我们距离和方向。
east.mortar_fire|有多少打多少。放！ / 炮弹入膛。放！ / 第一发飞出去了！ / 告诉我们落在哪儿！
east.engineer_select|工兵就绪。 / 能修也能炸。你选。 / 炸药打包好了。 / 工兵分队在听。
east.medic_select|医护兵在听。 / 绷带备好了。 / 伤员在哪儿？ / 我会让他们活下来。
east.recon_select|侦察兵就位。 / 我们看得见他们。他们看不见我们。 / 安静。我们在观察。
east.drone_launch|无人机在飞。 / 有画面了。画面不错。 / 起飞。正在找目标。 / 我们的无人机会找到他们。
east.sf_select|特别小组就绪。 / 无声，就绪。 / 没人会听见我们。 / 我们想要难一点的任务。
east.tank_select|坦克就绪。 / 引擎运转。等待命令。 / 火炮已装弹。目标在哪儿？ / 装甲厚实。我们什么都不怕。 / 乘员就位。 / 铁已烧热。下令吧。
east.tank_move|坦克开动。 / 驾驶员，往前开。 / 全速。我们开动了。 / 这条路会记住我们的。 / 坦克向目标点开进。
east.tank_attack|火炮就绪。开火！ / 前方目标。开火！ / 火炮瞄准了！ / 向右！打！ / 炮手，解决它！
east.tank_hit|装甲中弹！顶住了！ / 我们中弹了！继续！ / 引擎烧起来了！ / 履带坏了！
east.apc_select|运兵车就绪。把士兵带来。 / 能坐一个小队。 / 门开着。上车。 / 运兵车就绪，指挥官。
east.arty_select|炮兵连在听。 / 大炮准备开口了。 / 请给坐标。 / 炮管还热着。给我们活干。
east.arty_fire|全连，放！ / 炮弹飞出去了！ / 全连齐射！ / 全连开火！
east.heli_select|直升机就绪。 / 飞行员在听。 / 旋翼全速。 / 正在悬停。往哪儿飞？ / 火箭弹就绪。等着。
east.heli_move|接受新航向。 / 飞得又低又快。 / 正飞过去。 / 我们正在转向。
east.heli_attack|开始攻击航线！ / 火箭弹，放！ / 机炮开火！ / 看到目标。开始攻击！
east.truck_select|油箱加满了。 / 货物绑好了。 / 开去哪儿？ / 路不好。我照样开。
east.digger_select|挖掘机就绪。 / 告诉我挖哪儿。 / 机器热好了。 / 要深坑还是长壕？
east.unit_ready|新单位等候命令。 / 该单位听你调遣。
east.building_done|施工结束。 / 建筑可以使用了。
east.no_supply|补给不足。 / 这需要更多补给。
east.no_manpower|我们没有士兵可派了。
east.no_ammo|弹药库空了。
east.base_attacked|我方基地遭到攻击！ / 敌人到基地了！守住！
east.unit_lost|单位被歼。 / 我们损失一支小队。
east.flag_captured|阵地是我们的了。 / 该区域在我们控制之下。
east.flag_lost|敌人夺取了我们的区域。 / 我们丢了阵地。
east.fob_done|前沿基地就绪。
east.fob_lost|前沿基地被摧毁。 / 前沿基地没有了。
east.enemy_armor|敌方坦克来了！ / 路上有敌方坦克！
east.enemy_air|发现敌机！ / 直升机接近！防空准备！
east.enemy_drone|头上有敌方无人机！ / 无人机攻击！注意天上！
east.enemy_arty|敌方炮兵开火了！ / 他们在炮击我们！隐蔽！
east.strike_inbound|打击正在路上。 / 飞机正接近目标。 / 我们的火箭弹马上命中。
east.reinforcements|增援已到。 / 新兵到达集结点。
east.supply_dropped|补给已落地。 / 货物在地上了。
east.tickets_low|我们的预备队快没了。 / 不能再损失人了。
east.wave_incoming|敌军要进攻了！ / 下一波！全体就位！
east.research_done|新技术可用了。
east.victory|胜利。敌人垮了。 / 这一仗赢了。干得好，士兵们。
east.defeat|我们败了。撤退。 / 战线崩溃。能救谁就救谁。
east.battle_start|注意。行动开始。 / 所有单位，各就各位。 / 命令已下。前进。
east.silo_found|我们知道他们的导弹在哪儿了。 / 敌方发射井已标在地图上。攻击它。
east.silo_armed|他们的导弹已就绪。三分钟。 / 发射井准备发射。快。
east.silo_destroyed|发射井已摧毁。我们安全了。 / 他们的导弹永远飞不起来了。
east.nuke_warning|核攻击。进防空洞。 / 弹头来了。隐蔽。
east.storm_coming|沙暴来了。护好眼睛。 / 风里有沙子。别离开掩体。
east.storm_over|沙暴过去了。又看得见了。 / 沙子落定了。继续。
east.wave_left|他们从左边进攻。 / 左边有动静。准备。
east.wave_right|他们从右边进攻。 / 右边。他们来了。
east.wave_front|他们从正面进攻。 / 正前方。一大群。
east.wave_rear|他们从背后进攻。 / 敌人在我们身后。转身。
east.bridge_tank|河边有架桥坦克。 / 他们带了桥来。炸掉它。
east.crossing_stopped|架桥坦克已摧毁。谁也过不来。 / 渡河被阻止了。
east.jet_called|我们要了一架飞机。等着。 / 飞行员收到我们的请求。
east.jet_inbound|战机接近。别起身。 / 我在路上。把目标指给我。
east.jet_lost|战机没了。 / 我们的飞行员没有回来。
east.bomber_lost|轰炸机没了。 / 他们击落了我们的轰炸机。
east.oneway_drone|自杀式无人机来了。打下来。 / 一架无人机直冲我们飞来。
east.inf_prisoner|我们活捉了一个。 / 他投降了。带上他。
east.inf_rope|绳子放下了。抓住。 / 抓住绳子。我们拉你上来。
east.inf_rope_got|抓到他了。把他拉出来。 / 他出水了。好。
east.tank_smoke|放烟，然后后退。 / 烟起来了。他们看不见。
east.inf_no_range|离这里太远了。 / 我们打不到他们。
east.inf_no_line|看不见目标。 / 没有射界。得换位置。
east.inf_no_armor|他们的装甲太硬，我们打不穿。 / 我们的子弹对它没用。
east.inf_floor_clear|这层干净了。下一层。 / 这层没人了。 / 二层清空。
east.inf_roof_clear|屋顶是我们的了。 / 我们守住屋顶。房子清空了。
east.inf_trench_collapsed|战壕塌了。 / 战壕坏了。重新挖。
east.inf_tunnel_found|这里有地道。 / 我们发现一条地下通道。
east.army_full|部队满员。不能再加了。 / 没有地方容纳更多单位。
east.reserve_arrived|生力军到了。 / 我们的预备队已到。
east.inf_captured|他们抓了我们的人。 / 我们的士兵落入敌手。
east.inf_talks|俘虏招了。看你的地图。 / 他全说了。我们知道他们在哪儿。
east.inf_freed|弟兄们又和我们在一起了。 / 我们的人回来了。他们安全了。
east.field_yougood|你还好吗？慢慢站起来。 / 看着我。能走吗？ / 好了。还行吗？
east.field_imgood|我没事。走，走。 / 我自己能走。谢谢。 / 没什么。继续前进。
rebel.inf_select|嗯，我们在。 / 怎么打？ / 你说一声就行。 / 弟兄们准备好了。 / 跟我们说。 / 还站着呢。 / 叫我们？ / 这些街道我们熟。
rebel.inf_move|好，走。 / 这边，来。 / 别散开，走。 / 总能找到路。 / 快点，轻点。 / 这就去，老大。 / 走后面，快。 / 知道了，走。
rebel.inf_attack|打他们！ / 给他们点颜色看看！ / 他们挑错地方了！ / 一起上，现在！ / 逮住他们了，打！ / 每一枪都别浪费！ / 打狠点，然后走！ / 为了家！
rebel.inf_cover|躲到墙后面。 / 下来，下来，压低。 / 别让人看见。 / 好地方。待在这儿。
rebel.inf_dig|拿把铲子。 / 要挖一整夜也行。 / 土软，开挖。 / 不挖深谁也别停。 / 在挖。帮我们放哨。
rebel.inf_build|用废料也能造出来。 / 堆起来，弄结实。 / 给我五分钟和一把锤子。 / 把那条街堵上。
rebel.inf_garrison|进屋，快。 / 占住屋顶和窗户。 / 这地方归我们了。 / 进去。注意楼梯。
rebel.inf_retreat|该走了！ / 撤，留得命在再打！ / 出去，出去！ / 别管了！我们走！
rebel.inf_contact|他们在那儿！ / 有兵！那边！ / 他们沿街上来了！ / 小心，左边！ / 看见了！车子旁边！ / 有客人来了！
rebel.inf_suppressed|我们困在这儿了！ / 他们压住我们了！ / 我连头都抬不起来！ / 谁还击一下！ / 别起来！别起来！
rebel.inf_mandown|他倒了！帮我！ / 他们打中他了！谁来帮忙！ / 这边！他在流血！ / 快把他弄进去！ / 撑住，兄弟！
rebel.inf_medic|我中弹了！很严重！ / 叫医生！ / 谁来帮忙！这边！ / 医护兵！求你了！
rebel.inf_grenade|扔一个！ / 手雷！低头！ / 燃烧瓶！小心！ / 退后！手雷！
rebel.inf_incoming|他们在轰我们！快跑！ / 炮弹！进屋！ / 趴下，快！ / 要落下来了！
rebel.inf_ammo|我快没了！ / 数着子弹打！ / 谁还有多的子弹？
rebel.inf_kill|干掉一个！ / 他起不来了。 / 这是为我兄弟。 / 倒一个，还有一堆。
rebel.inf_reload|等等，装弹！ / 我打空了！ / 换弹匣，掩护我！
rebel.mg_select|大家伙准备好了。 / 满满一条弹链。 / 我让他们抬不起头。
rebel.at_select|火箭筒扛上了。 / 坦克吓不倒我们。 / 让它再近点。
rebel.at_fire|火箭弹来了！ / 放火箭弹！ / 正中侧面！ / 把那坦克拆了！
rebel.sniper_select|爷爷的枪还能用。 / 没人往这上面看。 / 慢慢呼吸。 / 我有的是时间。
rebel.mortar_select|管子准备好了。 / 土造的，但好使。 / 告诉我们多远。
rebel.mortar_fire|放进去！ / 飞出去了！ / 捂住耳朵！ / 一发上路！
rebel.engineer_select|我什么都能修。 / 铁丝、胶带、时间，我都有。 / 陷阱是我的拿手活。 / 要造什么？
rebel.medic_select|我以前是护士。 / 有绷带，不多。 / 把他们送过来。 / 我尽力。
rebel.recon_select|每条巷子我都认得。 / 没人注意我。 / 我去看看。
rebel.drone_launch|小玩具上天了。 / 网上买的，好用得很。 / 看屏幕。 / 飞进去了。
rebel.sf_select|老兵来了。 / 这种事我们干过。 / 脏活交给我们。 / 不出声，不出错。
rebel.tank_select|车是老了，还能跑。 / 这是我们自己缴来的。 / 大家伙醒了。 / 一发一发来。 / 里面真难闻。准备好了。 / 但愿刹车管用。
rebel.tank_move|走了，抓稳！ / 动了，别熄火。 / 让开路！ / 居然还能动。 / 司机，踩油门。
rebel.tank_attack|装弹！打！ / 对准他们！ / 炮大，响声也大！ / 继续打！开火！ / 直接撞过去！
rebel.tank_hit|他们打中我们了！没事！ / 有东西着火了！ / 车快散架了！ / 好险！
rebel.apc_select|上车，没有安全带。 / 算是辆带装甲的卡车吧。 / 弟兄们坐得下。 / 门焊死了，走顶上。
rebel.arty_select|火箭弹装上卡车了，就绪。 / 往哪儿瞄？ / 老炮，新麻烦。 / 给我个街名。
rebel.arty_fire|让它们飞！ / 火箭弹飞出去了！ / 打完就开走！ / 这下他们该醒了！
rebel.heli_select|真不敢信这东西能飞。 / 飞行员在此，别担心。 / 旋翼有点晃，没事。 / 在上面呢，老大。 / 还剩半箱油。
rebel.heli_move|贴着屋顶飞。 / 抓稳，转弯。 / 这就飞过去。 / 头别伸出去。
rebel.heli_attack|冲他们下去！ / 从舱门打！ / 火箭弹，放，放！ / 直冲他们！
rebel.truck_select|车装满了，引擎没问题。 / 我知道一条小路。 / 送货，不分昼夜。 / 快点装车。
rebel.digger_select|从采石场借来的。 / 我以前挖地基。 / 坑挖哪儿？ / 大铲子准备好了。
rebel.unit_ready|新战士准备好了。 / 又多了些人手。
rebel.building_done|造好了。 / 弄完了，撑得住。
rebel.no_supply|我们的东西不够。 / 补给太少了。
rebel.no_manpower|没人可派了。
rebel.no_ammo|我们没弹药了。
rebel.base_attacked|他们在打我们的基地！ / 他们找到营地了！守住！
rebel.unit_lost|我们失去了一些好人。 / 我们有一队人没了。
rebel.flag_captured|这地方是我们的。 / 拿下了。守住。
rebel.flag_lost|他们从我们手里抢走了。 / 那块地丢了。
rebel.fob_done|前沿营地准备好了。
rebel.fob_lost|前沿营地没了。 / 他们毁了我们的营地。
rebel.enemy_armor|坦克！他们有坦克！ / 装甲车沿路上来了！
rebel.enemy_air|飞机！别待在街上！ / 直升机来了！
rebel.enemy_drone|头上有无人机，躲起来！ / 我听见无人机了。看天上！
rebel.enemy_arty|他们在炮轰我们！ / 炮击！进地窖！
rebel.strike_inbound|打击来了。 / 闪开，马上就落地。 / 我们的大家伙在天上。
rebel.reinforcements|帮手来了。 / 又来了一些志愿者。
rebel.supply_dropped|补给落地了，去拿。 / 货送到了。
rebel.tickets_low|我们撑不了多久了。 / 我们快没人了。
rebel.wave_incoming|他们又来了！ / 又一波！准备好！
rebel.research_done|我们琢磨出来了。
rebel.victory|成了！城是我们的了！ / 他们跑了！我们赢了！
rebel.defeat|完了。趁还能走，快走。 / 这次输了。散开。
rebel.battle_start|就是现在。都准备好了？ / 他们来了。守住防线。 / 为了我们的家。走。
rebel.silo_found|我们找到他们的导弹井了。 / 原来藏在这儿。发射井已标记。
rebel.silo_armed|那枚导弹快好了。三分钟。 / 他们在给导弹加注。快动。
rebel.silo_destroyed|发射井毁了。可以松口气了。 / 今天不发射了。发射井没了。
rebel.nuke_warning|他们发射了。快到地下去。 / 大的要落下来了。找个地窖。
rebel.storm_coming|沙暴卷过来了。蒙住脸。 / 尘土来了。他们也看不见我们。
rebel.storm_over|沙暴走了。抖抖沙子。 / 尘土在落。睁大眼睛。
rebel.wave_left|他们从左边来了。 / 左边，一大帮人。
rebel.wave_right|他们从右边来了。 / 右边，他们来了。
rebel.wave_front|他们直冲我们来了。 / 正前方，好多人。
rebel.wave_rear|他们从后面来了。 / 他们绕过来了。小心背后。
rebel.bridge_tank|他们有辆坦克，上面驮着桥。 / 河边有架桥坦克。烧了它。
rebel.crossing_stopped|没有桥，过不来。漂亮。 / 他们困在对岸了。
rebel.jet_called|战机叫来了。 / 战机要来了，别问怎么弄的。
rebel.jet_inbound|是我，在上面。压低。 / 高速进入。告诉我打哪儿。
rebel.jet_lost|我们的战机没了。 / 战机掉下来了。
rebel.bomber_lost|轰炸机没了。 / 他们把轰炸机打下来了。
rebel.oneway_drone|那嗡嗡声是自杀式无人机。躲起来。 / 会飞的炸弹来了。打掉它。
rebel.inf_prisoner|我们抓了个活的。 / 他不想打了。抓到俘虏。
rebel.inf_rope|来，接住绳子。 / 抓着绳子，我们拉。
rebel.inf_rope_got|抓到你了。没事了。 / 人湿透了，但出来了。
rebel.tank_smoke|放烟，倒车。 / 烟起来了。什么都看不见。
rebel.inf_no_range|太远。得靠近点。 / 够不着。
rebel.inf_no_line|从这儿看不见。 / 有堵墙挡着。
rebel.inf_no_armor|子弹打那东西没用。 / 得用更大的家伙。
rebel.inf_floor_clear|楼下清完了。 / 这层清完。上楼。 / 这层没人了。
rebel.inf_roof_clear|屋顶拿下了。 / 屋顶是我们的。风景不错。
rebel.inf_trench_collapsed|战壕塌在我们头上了。 / 墙塌了。挖开它。
rebel.inf_tunnel_found|下面有条地道。 / 找到一条街底下的路。
rebel.army_full|满了。暂时不要人了。 / 要养的嘴太多了。就这些人。
rebel.reserve_arrived|又来了一批战士。 / 我们的后援赶到了。
rebel.inf_captured|他们抓走了我们的人。 / 他们抓走了我们的朋友。得救回来。
rebel.inf_talks|我们的客人挺爱聊。看看地图。 / 他说了。现在我们知道他们睡哪儿了。
rebel.inf_freed|朋友们回来了。 / 他们自由了。谁去拿点水来。
rebel.field_yougood|还清醒吗？没事吧？ / 好，弄好了。能站起来吗？ / 我只能做到这样了。还行吗？
rebel.field_imgood|我没事。走，走，走。 / 嗯，没事。接着走。 / 还喘着气呢。走吧。
#dir
host.t|开一局游戏
host|房间就在你的浏览器里运行。你可以从那里逐个邀请朋友。
join.t|加入一局游戏
join|朋友给你发了邀请码？粘贴到这里。
place|邀请码
srv.t|游戏列表与快速匹配
srv|陌生人需要一个碰面的地方：游戏自带的小型服务器。它可以在任何电脑上运行。
inv.t|邀请别人
inv.h|一个代码发给朋友，另一个代码发回来。
inv.1|把它发给你的朋友。每份邀请只供一人使用。
inv.2|你的朋友会得到一个应答码并发回给你。粘贴到这里。
back|应答码
more|再邀请一个人
copy|复制
copied|已复制。粘贴到你和朋友的聊天里。
making|请稍候
trying|正在寻找通往朋友的线路
in|线路已接通。你的朋友正在进来。
ans.t|把这个应答码发回去
ans|朋友填入之后，他的房间就会在这里打开。在那之前请不要关闭本页。
wait|正在等待你的朋友
no.code|代码不完整。请全部复制后再试一次。
no.mine|这是邀请码。这里要填的是朋友发回来的应答码。
no.answer|这是应答码。它应该交给发出邀请的人。
no.used|这个应答码与你发出的邀请都不匹配。请重新发一份邀请。
no.way|你们两个网络之间没有找到线路，有些网络不允许外部连接。使用小型服务器则总能连上。
no.none|这个浏览器无法生成邀请。
#hud
drones|无人机
#tip
drones|所有无人机与飞手：亲自操控、派往某处、查看其镜头画面
#drn
air|{n} 架在空中
air0|空中没有无人机
k.recon|侦察无人机
k.fpv|FPV 无人机
k.land|地面无人车
k.wing|自杀式无人机
s.ready|就绪
s.readyN|{n}/{m} 架就绪
s.none|无人机已用完
s.make|{n} 秒后补充新机
s.load|更换电池，{n} 秒
s.start|正在起飞
s.way|途中
s.post|监视中
s.bomb|投弹中
s.hunt|搜索目标
s.dive|攻击中
s.home|返航中
s.hand|手动操控
s.mate|盟友操控中
s.aboard|飞手在车内
s.lost|信号丢失
s.stand|待命
out|距离 {n} 米
flag|在旗帜 {f} 处
goal|还有 {n} 米
fly|亲自操控
fly.tip|看到它的镜头画面，用鼠标和键盘操控。Esc 交还。
drive|亲自驾驶
drive.tip|车头镜头视角。W A S D 驾驶，点击引爆。
steer|查看画面
steer.tip|全程查看它的镜头，最后 {n} 米由你操控。
look|查看画面
look.tip|它的镜头画面。按 N 切换下一架。
send|派往
send.recon|点击地点：它在上空 {n} 米悬停，看得很远，并把发现的目标报告给你的火炮。
send.fpv|点击地点：一架无人机飞去并攻击那里的目标。
send.land|点击它要开往的地点。
hunt|猎杀
hunt.tip|点击或拖出一个圆：无人机一架接一架在那里搜索目标。
last|再来
last.tip|再次飞往上一个地点。
auto|自动
auto.recon|侦察组会自行反复派出它。
auto.fpv|飞手会攻击射程内所有已知目标。
back|返回
back.tip|它飞回飞手身边，可以再次起飞。
cam|镜头
cam.tip|地图旁的实时画面：无人机此刻看到的一切
none|你还没有无人机。
none.tx|每个侦察组带有一架侦察无人机和四架 FPV 无人机。
none.rebel|每个侦察组带有一架侦察无人机和四架 FPV 无人机。地面无人车由工厂制造。
none.watch|目前这里没有无人机。
click|点击：亲自操控
clickland|点击：亲自驾驶
clickw|点击：查看画面
noair|空中没有无人机
nosig|信号丢失
prev|上一架
next|下一架
hot|热成像
big|放大、缩小
close|关闭。重新打开请按：
move|可拖到任意位置。双击：回到原位
#note
noscout|侦察无人机已损失，新的正在赶来
scoutwait|正在更换电池，{n} 秒
scoutfar|离侦察无人机太远
nogun|你的火炮都打不到那里
nobomb|它没有手榴弹了
nosignal|与无人机没有无线电联系
#ln
scout_low|侦察无人机电量低，正在返航
scout_land|侦察无人机已返回
scout_lost|侦察无人机损失
scout_down|侦察无人机被击落
#set
handsens|手动操控的鼠标灵敏度
handsens.h|移动鼠标时无人机或单兵转动的幅度。50 为正常，75 快一倍。
handinvert|上下反转
handinvert.h|鼠标或摇杆前推时机头向下，如同驾驶飞机。
pad|手柄
pad.h|用于操控无人机：左摇杆移动，右摇杆观察，右扳机加速，左扳机俯冲，A 开火或投弹，B 交还无人机。按下任意按键即可启用。
padsens|手柄摇杆灵敏度
padsens.h|摇杆推到底时视角转动的速度。
#key
drones|所有无人机
dronecam|地图旁的无人机镜头
#act
fpv.self|自动驾驶
fpv.goal|目标
fly.back|正在返航，操控即可接管
fly.dead|电量即将耗尽
fly.near|由你操控：鼠标转向，点击俯冲
fly.wait|自动驾驶，{n} 米后由你接管
fly.catch|点击后用鼠标操控
fly.none|空中没有其他无人机
fly.noguns|射程内没有火炮
fly.shells|{n} 门火炮开火，{s} 秒
fly.shells1|1 门火炮开火，{s} 秒
fly.laser|激光已开启
fly.laser0|激光已关闭
fly.nobomb|没有手榴弹了
fly.drop|手榴弹已投下
fly.called|已呼叫{name}
fly.sky|请对准地面
fly.watch|你正在观看
fly.taken|其他人正在操控
go.recon|点击要监视的地点
go.fpv|点击要打击的地点
go.land|点击要开往的地点
go.hunt|点击，或拖大圆圈
go.r|圆圈 {n} 米
go.way|{n} 米，{s} 秒
go.far|超出无线电范围：{n} 米，上限 {m} 米
gog.n|北
gog.ne|东北
gog.e|东
gog.se|东南
gog.s|南
gog.sw|西南
gog.w|西
gog.nw|西北
gog.home|返航 {n} 米
gog.h|高度
gog.laser|激光
gog.drop|手榴弹
gog.fire|遭到射击
gog.seen|已被发现
gog.weak|信号弱
gog.jam|受到干扰
gog.low|电量低
gog.all|全部火炮
gog.mortar|迫击炮
gog.gun|榴弹炮
gog.rocket|火箭炮
gog.s_|{n} 秒
gog.thermal|热成像
gog.goal|目标 {n} 米
gog.shells|炮弹 {n} 秒
gog.keys|{key} 显示操控说明
k.look|观察
k.steer|转向
k.turn|旋转
k.fly|飞行
k.drive|驾驶
k.up|上升、下降
k.thr|加速、减速
k.slow|慢速
k.full|全功率
k.dive|俯冲
k.zoom|变焦
k.fire|激光，火炮开火
k.laser|仅激光
k.nade|手榴弹
k.tool|武器
k.boom|引爆
k.heat|热成像
k.next|下一架
k.home|返航
k.off|回到地图
k.help|操控说明
k.mouse|鼠标
k.left|左键
k.right|右键
k.wheel|滚轮
k.lstick|左摇杆
k.rstick|右摇杆
k.dpad|方向键
k.aim|光标瞄准，移到边缘转动视角
#weapon
vog|无人机手榴弹
#hall
t|大厅
say|对所有人说点什么，按回车发送
none|还没有人说话。
hide|隐藏
show|显示
hide.h|显示或隐藏大厅聊天。隐藏期间你看不到那里的发言。
mute|屏蔽 {name}
muted|已屏蔽 {name}，你不会再看到这名玩家的发言。
no.fast|每三秒只能说一句。
no.server|这句话没有发出去，请稍后再试。
`;
