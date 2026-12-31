// The online world in Chinese, in the form of ../lang-zh.js: one line per text, a line with # sets the beginning of the keys below it.
export default `
#on
title|战争
tab.front|前线
tab.hall|大厅
tab.ranks|军衔榜
tab.ally|联盟
tab.maps|地图
menu|主菜单
online|{n} 人在线
alone|只有你在线
you|你的主页
new|还没有名字
l.off|未连接
l.connecting|正在寻找其他玩家
l.on|已连接
l.failed|联系不上任何人
l.boards|{m} 个留言板中有 {n} 个响应
l.slow|已过 {n} 秒，还没有留言板响应。你现在就可以和电脑将军作战。
l.retry|再试一次
l.ms|{n} 毫秒
l.none|这份游戏没有通往其他玩家的途径。地图显示的是赛季开始时的样子。
l.offline|你的电脑目前没有连接互联网。
l.refused|你和留言板之间有什么东西拒绝了连接，常见的是学校或公司的防火墙。
l.quiet|留言板有响应，但不转发我们的消息。
l.dead|{n} 个留言板都没有响应。与电脑将军的战斗照常进行，战果会在留言板恢复后发出。
f.against|与 {name} 交战
f.beside|与 {name} 并肩作战
f.go|交战
f.for|争夺 {s}。
f.for2|争夺 {s}，双倍计算。
f.away|不在前线上。
f.free|你们两军在地图上没有接触，所以不计入前线。
f.call|马上邀请 {name}。
f.waits|房间已开，{a}/{b} 人。
f.busy|正在战斗
f.busy.t|已战斗 {t}
f.busy.d|不会把人从战斗中叫出来。等结束后再邀请。
f.ask|邀请 {name}
f.ask.h|{name} 在线，没有在战斗。按一下，对方屏幕上就会出现邀请。
f.s.asks|正在呼叫
f.s.rings|已邀请
f.s.comes|马上就来
f.s.no|现在不行
f.s.busy|现在没空
f.s.late|没有回应
f.s.away|联系不上
f.s.version|游戏版本不同
f.s.fast|刚刚邀请过
f.s.server|现在联系不上
f.q.against|想在 {s} 与你交战
f.q.beside|想与你并肩争夺 {s}
f.q.against0|想与你交战，地图：{s}
f.q.beside0|想与你并肩作战，地图：{s}
f.q.againsts|想与你交战
f.q.besides|想与你并肩作战
f.q.n|{a}/{b} 人
f.q.runs|战斗已经开始，你将接管一位将军的军队
f.q.own|你会离开自己的房间
f.yes|我来了
f.not|现在不行
f.gone|{name} 已经不等了。
f.title|{name} 在找你
p.isfriend|好友
p.friend.h|对方上线时你会马上看到，好友在每个列表里都排在最前面。
go.seek|稍等，也许有人刚刚开了一场……
go.here|对面（{a}）有人在线，空位由电脑将军补上
b.same|{n} 也开了一场，比你早一点。你加入那一场。
say.long|多了 {n} 个字。一行最多 {m} 个。
say.long1|多了 {n} 个字。一行最多 {m} 个，打满三场计分的战斗后是 200 个。
b.stake|{s} 的控制度为 {g}/100。{n} 人获胜约可改变 {m}。
b.stake2|{s} 的控制度为 {g}/100。{n} 人获胜约可改变 {m}，今天已按双倍计算。
b.stake.at|降到 0 时，该区易手。
go.new0|由你开战。没有人来时，其他军队由电脑指挥
go.here0|对面（{a}）有人在线。没有人来的位置由电脑指挥
e.army.eq|三支军队目前势均力敌。已为你标出一支，你可以随意选择。
b.t.lobby|房间
b.call|对大厅说话，回车发送
f.no|{name} 说：现在不行
f.no.d|{t}后可以再问。
b.solo0|可以开始了。后来的人会接管一位将军的部队。
b.solo1|后来的人可以接替他。
how.b|战争规则
e.when|什么样的战斗才算数？
rm|你的房间 {a}/{b}
rm.h|你仍在这个房间里。随便看看，点这里返回。
rm.s|你仍在房间里，{a}/{b} 人
rm.go|返回
rm.back|回到你的房间
rm.in|你在这里
b.mate|经他人转送
b.mate.h|找不到直达这台电脑的线路，由能连到双方的另一名玩家转送，他看不到内容。
m.inroom|{n} 和你在一起
o.sure.t|建立 {a}？
o.sure|缩写是 {t}。它会显示在每个成员的名字前，以后不能更改。联盟为{a}作战，本月只有这支军队的人能加入。
o.sure.any|盟主的军队
o.sure.y|建立
o.no.ally|已加入 {a}
o.no.army|本月为{a}作战
o.invite1|目前在线的人都无法加入。
b.still.fell|{s}今天已经易手：{t}（UTC 零点）之前谁也不能再夺走它。积分和评分照常计算。
b.still.full|{s}今天的变动已经够多：从 {t}（UTC 零点）起重新计算。积分和评分照常计算。
b.still.far|{s}已不再与{a}的地盘相邻。积分和评分照常计算。
b.near|告诉我哪里算数
b.near.h|前往前线。你的房间会保留，上方的按钮可以带你回来。
b.take|带所有人去{s}
b.take.h|同样的人，同一个房间，换一个地区：在那里获胜能推动战线。
e.vs|对手：{n}
e.vs.n|以及另外 {n} 人
e.key|你的名字和军衔都系于一把只存在于这个浏览器里的钥匙。
e.key.b|存为文件
t.hm|{h} 小时 {m} 分
t.mi|{m} 分钟
s.vs|{a} 对阵 {b}
t.hr|{h} 小时
go.none|今天在那里不会改变战线，积分照常计算
h.quick.s|1 对 1，在单独的场地进行，不是你选择的地区
e.lost|今天失去 {n} 个
e.won|今天夺得 {n} 个
e.nobody|还没有人
e.work.why|为什么？
m.lose.t2|联盟已建立：保存好你的钥匙
e.friend|加为好友
roll.go|集合：进入大厅
h.one|在线人数不多时，所有大厅合为一个：在其他大厅的人也能看到你、读到你的话。
h.unread|大厅里的新消息：{n}
p.unread|给你的留言：{n}
p.write|写一条留言，对方上线后就能读到
p.seal|只有你们两个人能读到。留言板能看到谁在什么时候写给谁，并保存 14 天。
p.unsure|你们还没有交过手：只有对方也把你加为好友，才会显示这条留言。
p.got|{a} 给你留言了
say.stranger|你只能给好友和交过手的人留言。
say.blocked|你已屏蔽这名玩家。
say.wait|最多连续写三条。现在轮到对方了。
say.day|每天最多给同一个人写五条。
say.all|每天最多写二十条。
say.short|没有可发送的内容。
m.post|给你的留言
m.post.h|好友和交过手的人写给你的话。每条保存 14 天。
m.post.you|你：
n.push|{s}的一部分阵地落入{a}之手
n.back|{s}的阵地被{a}夺回
n.grip|控制度 {a} → {b}
b.againn|你们当中有人今天已经交过手。这场战斗只给你带来 {p}% 的积分，战线只移动平时的 {f}%。
b.again.no|你们今天交手太多次，这场战斗不再带来积分和地盘。UTC 零点之后重新完整计算。
b.pal|{n} 和你同属一个联盟：彼此对战不带来积分，也不带来地盘。
pal.here|{a} 上线了，{d}
pals|在线好友：{l}
pals1|有好友在线：{l}
l.clock|你电脑的时钟差了 {t}。游戏使用正确的时间。
l.zone|你电脑的时区设置不对。游戏使用正确的时间。
say.lost|未发送：“{x}”
of|{a}/{b}
grip|控制度 {n}
behind|在后方
hot|今天双倍计算
f.open|战斗中，{a}/{b} 人，还有空位
f.run|战斗中，{a}/{b} 人
closer|放大
farther|缩小
whole|整张地图
signs|地图上的标记
k.ring|控制度：一支军队守得有多牢。降到 0 就会易手
k.line|前线，两支军队交界的地方
k.hot|这里的每场战斗都双倍计算，直到 UTC 午夜
k.arrow|昨天以来占领的
k.fire|正在战斗：人数和席位
k.hq|一支军队的司令部
a.west|西方
a.east|东方
a.rebel|叛军
season|{m}赛季
month|{y}年{m}
day|第 {n} 天，共 {m} 天
left|还剩 {t}
starts|战争将在 {t} 后开始
starts.t|各支军队已就位：{d}（你的时间，UTC 零点）开始。在那之前的战斗都是练习，不会改变战线。
tonight|赛季今晚结束，UTC 00:00
over|本赛季由{a}获胜
over.t|UTC 00:00 铺开下一张地图。
lead|目前领先：{a}
t.day|1 天
t.days|{n} 天
t.hours|{n} 小时
t.min|{n} 分钟
sectors|{n} 个战区
sector1|1 个战区
than|较昨天
same|与昨天相同
army.n|本赛季有 {n} 人为其作战。
army.1|本赛季有 1 人为其作战。
army.h|{a}：{m} 个战区中的 {s} 个
go.join|加入战斗
go.at|加入{s}之战
go.take|进攻{s}
go.hold|守住{s}
go.free|开一场战斗
go.s|{a}/{b} 人，{m}
go.run|战斗已经开始：你接管一位电脑将军的部队，等级分不变
go.new|由你开战，空位由电脑将军补上
go.hot|今天双倍计算
go.private|只和朋友
go.private.h|只有拿到链接或代码的人才看得到的房间。
go.code|我有代码
go.quick|帮我找对手
first|此刻没有别人在线。将军们始终都在。
news|前线消息
news.0|还没有人为这条战线打过仗。第一场战斗将记在这里。
n.fell|{s}落入{a}手中
n.held|{s}顶住了{a}的进攻
n.moved|战线在夜里移动：{s}归于{a}
n.hot|今天双倍计算：{l}
n.big|{n} 人争夺{s}
n.rank|{p} 现在是{r}
n.end|{m}赛季由{a}获胜
n.by|{n} 人，{m} 分钟
n.by1|1 人，{m} 分钟
ago.now|刚刚
ago.m|{n} 分钟前
ago.h|{n} 小时前
ago.d|{n} 天前
ago.d1|昨天
hall|大厅 {h}
hall.n|{n} 人
hall.1|1 人
hall.0|还没有人说话。
hall.go|去大厅
s.grip|控制度
s.win|{n} 人进攻获胜约可使控制度降低 {g}
s.win2|{n} 人进攻获胜约可使控制度降低 {g}，今天已按双倍计算
s.last|最近在这里作战
s.never|本赛季还没有人在这里战斗过
s.when|上一场战斗：{t}
s.took|落入{a}手中
s.kept|{a}守住了
s.games|这里正在进行的战斗
s.none|目前这里没有战斗
s.open|在这里开一场战斗
s.take|你进攻{a}
s.hold|你抵御{a}
s.seats|适合 {n} 人的战场
s.far|你的军队在旁边没有地盘，今天无法在这里进攻。
s.deep|它在前线后方，今天没有人能到达。
s.near|告诉我哪里可以作战
s.join|加入
s.other|在这里另开一场战斗
s.free|空位由电脑将军补上
run|进行中
s.map|战场：地形永远不变
s.close|回到前线
no.full|已满
no.ver|版本不同
no.known|只限打过 3 场的人
no.ally|只限某个同盟
no.pass|需要密码
e.card|上线之前
e.1|你将与世界各地的真人对战，也与他们并肩作战。不需要账号、邮箱、密码，也不花钱。
e.2|中间没有服务器：与你作战的人直接连到你的电脑，能看到它的网络地址，这类游戏都是如此。玩家用来互相找到的公共留言板，以及几个帮助穿过路由器的免费服务器也能看到。它只大致说明你在哪里，不说明你是谁。
e.3|你在大厅里写的话，人人都能读到。
e.note|到目前为止还没有联系任何人。
e.go|上线
e.back|还是算了
e.who|你是谁？
e.name|名字
e.other|换一个
e.mark|后面的四个字符来自你的密钥，把你和所有同名的人区分开。
e.form|外形
e.signed|已签署：{n}/{m}。
e.sign|图案
e.ground|底色
e.colour|颜色
e.army|你的军队
e.army.t|整个月有效，第一场计数的战斗后不能更换。只有同一支军队的人才能在同一个联盟里。
e.few|最缺人
e.in|去前线
e.file|我有档案文件
e.file.h|你在另一台电脑上玩过，并在那里保存了档案。
e.work|正在制作你的参战证。只需这一次，几秒钟就好。
e.work.t|你的电脑在解一道题：对一个玩家来说很容易，对想派出成千上万个机器人的人来说代价很高。目前已尝试 {n} 次；需要多少次全凭运气。
e.work.long|这样可以挡住机器人。这次稍久一些，只是运气不好。
e.work.ok|你的证件已做好
e.work.no|证件没能做好：{why}
e.word|这个文件已上锁
e.word.t|请输入你当时设的密码。
why.short|至少 3 个字符，汉字至少 2 个
why.long|最多 16 个字符
why.letters|只能用文字、数字、空格和 _ - .
why.scripts|最多两种文字，一个词里只能有一种
why.way|要么从左到右，要么从右到左
why.taken|听起来像游戏本身
why.same|已有同名或看起来相同的联盟
why.twin|这里有人名字几乎一样。四个字符会把你们区分开。
why.shape|这不是 OpenFilade 的档案文件
why.word|密码不对
why.broken|这个文件已损坏
nick.1|夜 雨 霜 沼 田 林 雾 泥 风 砾 锈 雪 灰 石
nick.2|狐 獾 鸦 獭 狼 兔 猬 貂 猞 鹭 蟾 鸮 雀 鼹
war|投入战争
war.s|一条战线，三支军队，真实的人
war.d|每位玩家的每场战斗都推动同一条战线，从两人到四十人。完全免费，无需账号。
war.lead|第 {n} 天，共 {d} 天，{a}领先
war.day|第 {n} 天，共 {d} 天，无人领先
h.title|大厅 {h}
h.sub|{r}，{n}
h.who|大厅里的人
h.games|战斗
h.alone|此刻只有你在这里。来的人会看到你和你写的话。
h.more|还有 {n} 人
h.other|换个大厅
h.other.t|每个大厅大约容纳 200 人。你的战斗、朋友和战线在每个大厅都一样。
h.go|去那里
h.here|你在这里
h.say|对大厅说点什么，按回车发送
h.none|目前没有开放的战斗。开第一场吧，来的人都能看到。
h.none.s|目前没有这种规模的战斗。
h.open|开一场战斗
h.open.s|地图、阵营和规则由你决定
h.quick|帮我找对手
h.fire|大厅正遭到攻击，暂时只显示打过仗的人。
h.quiet|尚未连接。线路接通后就能看到谁在这里。
h.all|全部
h.small|4 人以内
h.mid|16 人以内
h.big|40 人以内
h.size|人数
reg.eu|欧洲、非洲和近东
reg.na-e|北美东部
reg.na-w|北美西部
reg.sa|南美
reg.as|亚洲
reg.oc|大洋洲
d.hall|在大厅
d.lobby|在房间里
d.battle|战斗中
d.front|在看地图
d.search|正在找对手
say.fast|别太快，也让别人说几句。
say.born|你的电脑还在制作证件，做好后就能发言。
say.offline|这句话没有发出去，稍后再试。
say.foul|这句话不能这样发出去。
say.empty|里面没有可以发送的内容。
say.new|{n} 条新消息
say.new1|1 条新消息
p.open|这是谁？
p.place|名次
p.0|新人
p.1|打过仗
p.2|老手
p.battles|本赛季战斗
p.won|胜利
p.points|积分
p.rating|评分
p.hours|战斗小时数
p.since|加入时间
p.plain|关于这位玩家没有更多信息。
p.own|自述：{n} 场战斗，未经核实。
p.left1|曾中途离开过一场战斗。
p.leftn|曾中途离开过 {n} 场战斗。
p.friend|加为好友
p.unfriend|移出好友
p.mute|静音
p.mute.h|在你关闭游戏之前，看不到这位玩家写的话。
p.unmute|取消静音
p.block|屏蔽
p.unblock|取消屏蔽
p.block.t|屏蔽 {name}？
p.block.d|你不会再看到这位玩家的话，也不会在你的房间里遇到他。屏蔽针对密钥，改名没有用。
p.blocked|已屏蔽 {name}。
p.report|举报
p.page|完整页面
r.t|举报 {name}
r.d|举报会带上你的名字，由维护屏蔽名单的人查看。想立刻摆脱这位玩家，请直接屏蔽。
r.foul|辱骂或仇恨
r.spam|刷屏或打广告
r.name|冒充别人
r.cheat|作弊或故意中途离开
r.done|已举报，谢谢。
b.title|{s}之战
b.private|仅凭代码加入
b.attack|进攻
b.hold|防守
b.attacks|进攻方：{a}
b.holds|防守方：{a}
b.holds.g|防守方：{a}，控制度 {g}
b.worth|{n} 人获胜约可改变控制度 {g}
b.worth2|{n} 人获胜约可改变控制度 {g}，今天已按双倍计算
b.rules|地图与规则
b.back|返回聊天
b.go|换到{s}
b.move|移到{s}
b.drag|把这一行拖到别的位置，或点它。
b.no|这个位置有人了。
b.gen|将军，直到有人来
b.free.g|没人来时由将军接管。
b.free.d|有人坐下之前一直空着。
b.fill|空位
b.fill.h|开战时仍空着的位置如何处理。将军就是由电脑指挥的军队。后面的词表示他有多强：“普通”是势均力敌。
b.fill.n|将军，{n}
b.fill.0|保持空着
b.direct|直连
b.boards|绕路
b.slow|较慢
b.gone|断开
b.alone|这里还没有别人。把代码 {c} 告诉朋友，或让将军坐上空位。
b.else|{n} 独自等着{s}之战。
b.else.n|{n}等着{s}之战。
b.else.go|去那里
b.else.h|你会离开自己的战斗，那里还没有别人。
b.solo|后来的人可以接替其中一位。
b.enough|半数已准备好，足够了。还有 {n} 人未准备。
b.need|还需要 {n} 人准备好。
b.gens|{n} 位将军接管空位。
b.gen1|一位将军接管空位。
b.leave.h|你是房主。房间会继续开着，由下一位担任房主。
b.none|还没有人说话。
b.side|{s}那边还没有人。邀请别人，或让将军坐上空位。
b.need1|还需要 1 人准备好。
b.boards.h|找不到直达这台电脑的线路，一切经由留言板转送，会慢一些。
b.slow.h|这条线路较慢，战斗有时会等它。
b.gone.h|目前收不到这台电脑的消息。
b.q.b|战斗
b.q.w|胜率
b.q.p|积分
b.q.r|评分
news.b|赛季尚未开始。第一场战斗会写下第一行。
news.u|目前还没有前线报告传来。地图显示的是赛季开始时的样子。
than0|自开始以来
date|{m}{d}日
date.t|{d} {t}
how|战线如何移动
how.1|按金色按钮，或选一个战区。
how.2|每场胜利都会改变对该战区的控制度。降到 0 就易主。
how.3|{d}结算：战区最多者获胜。
a.by.west|西方
a.by.east|东方
a.by.rebel|叛军
s.won|{a}进攻获胜
s.back|{n} 人防守获胜约可恢复控制度 {g}
s.done|今天这里不会再有变动。从 {t}（UTC 零点）起重新计算。
b.worth0|今天对前线没有影响
e.t|这场战斗带来了什么
e.told|已告知所有人。
e.fell|{s}已陷落
e.now.west|现在归西方所有。
e.now.east|现在归东方所有。
e.now.rebel|现在归叛军所有。
e.less|控制度减少 {n}%
e.more|控制度增加 {n}%
e.still|今天这里不会再有变化
e.grip|{a} → {b}
e.draw|无人获胜，前线保持不变。
e.stays|前线保持不变。
e.rank|你的新军衔
e.next|距下一军衔还差 {n} 分
e.top|最高军衔
e.half|只算一半，因为其他人没有签署结果。
e.bots|与你对阵够久的只有将军，所以计入的少得多。
e.again|你们今天已经交过手，所以只算 {n}%。
e.none|不计入：有人在联机世界中没有名字。
e.mode|自由模式不计入军衔，也不计入前线。
e.late|你回来时战斗已经结束，由其他人上报结果。
e.why|这场战斗无法记录下来。
e.short|不到三分钟就结束了，这么短的战斗不计入。
e.part|不到八分钟就结束了，因此只计入一部分：{n}%。
e.unsigned|不计入。没有签署的人：{n}。
e.fail|无法连接任何公告板，所以没有人知道这场战斗。
e.hud|这场战斗不会计入前线。没有签署的人：{n}。
e.hud0|这场战斗不会计入。没有签署的人：{n}。
e.hudok|现在所有人都已签署：这场战斗还是会计入。
b.nocard|只有这里的每个人在联机世界中都有名字，才会计入前线。没有名字的人：{n}。
n.begin|{m}之战开始，各军各占 {n} 个战区
b.early|赛季于 {d}（UTC 零点）开始。在此之前开始的战斗都是练习：即使在零点之后结束，也不会带来积分、评分或地盘。
b.old|{m}赛季已结束。这场战斗的积分计入新赛季，但不影响战线。
go.try|在{s}演练
go.early|赛季开始前不影响战线
b.not|尚未就绪：{l}。
b.out|已掉线：{l}。
b.again|你们今天已经交过手。这场战斗只带来 {p}% 的积分，战线只移动平时的 {f}%。
m.t0|你的战地手册
m.t|{n} 的战地手册
m.edit|修改名字和徽章
m.keep|写下来
m.motto|格言
m.motto.p|最多 60 个字，所有人都能看到。
m.army.h|一个赛季只属于一支军队。{d}可以重新选择。
m.army|军队
m.noarmy|尚未选择
m.ally|联盟
m.noally|无
m.since|入册时间
m.now|现在
m.here|在这里
m.away|不在
m.rank|军衔
m.next|距{r}还差 {n} 分
m.top|没有更高的军衔了
m.own|自己记的：{n} 场战斗，胜 {w} 场，{h} 小时
m.says|本人自述：{n} 场战斗，胜 {w} 场，{h} 小时
m.own.h|所有战斗，包括对电脑将军的。这一行没有人核实过。
m.last|最近的战斗
m.last0|还没有记入任何战斗。至少打满三分钟、并由其他人签字的战斗才会记入。
m.last1|这里没有这名玩家的战斗记录。
m.lastb|赛季还没有开始。在此之前的战斗不会记入。
m.w0|平局
m.w1|胜
m.w2|负
m.free|前线之外
m.fell|攻占战区
m.by|控制力 {n} %
m.toward|在前线地图上查看{s}
m.soft|暂定
m.key|这本手册的钥匙
m.key.t|你的名字、军衔和在联盟里的位置都系在一把钥匙上，它只存在这个浏览器里。浏览器数据一旦清除，一切都会消失，谁也找不回来。存成文件就能保住它，也能在别的电脑上继续玩。
m.unsaved|还没有存成文件。
m.saved|已于{d}存成文件。
m.saved.ok|已保存：{f}
m.file|存成文件
m.load|打开另一本手册
m.load.t|合上这本手册？
m.load.d|它还没有存成文件。打开另一本后，这一本就永远丢失了。
m.loaded|这是 {n} 的手册。
m.word|给文件上锁？
m.word.t|谁拿到文件，谁就能用你的名字玩。设了密码，就只有你能打开。不需要密码就留空。
m.word.p|密码，或留空
m.friends|好友
m.friends0|还没有。在任何地方点一个名字，就能加为好友。
m.blocked|已屏蔽
m.blocked1|已屏蔽
m.you|你和这名玩家
m.first|请先选一个名字。
m.invite|邀请加入 {a}
m.invited|邀请已发出。
k.people|积分
k.rating|等级分
k.alliances|联盟
k.fame|往届赛季
k.fame.t|历届赛季的结局
k.fame0|还没有赛季结束。第一行将在{d}写下。
k.name|名字
k.ally|联盟
k.n|人数
p.battles1|战斗
k.noname|没有名字
k.none|这里还没有人。第一场有效的战斗会写下第一行。
k.none.a|本赛季还没有联盟参战。
k.me0|你还不在榜上：打一场有效的战斗就能上榜。
k.me0a|你不属于任何联盟。
k.back|前一百名
k.on|后一百名
k.from|第 {a} 至 {b} 名
k.ranks|十六级军衔
k.how|这些数字从哪里来
k.how1|积分：每场有效的战斗都会带来积分。获胜、时间长、人数多，得分更高。
k.how2|等级分：所有人从 1000 开始。战胜更强的人升得最多，输给更弱的人降得最多。
k.how3|灰色的名字目前只遇到过新人，在遇到有战绩的人之前排在其他人后面。
k.how4|每个赛季积分都重新开始。
k.best|积分最高
k.won.west|西方占据了最多的土地。
k.won.east|东方占据了最多的土地。
k.won.rebel|反抗军占据了最多的土地。
o.find|按名称或缩写查找
o.none|还没有联盟。
o.none.f|没有叫这个名字的。
o.empty|还没有人建立联盟。一个人、一个名字和最多五个字母就能开始，其他人可以以后再来。
o.empty.l|这里还不知道任何联盟。连接建立后，名单就会传来。
o.members|成员
o.here|{m} 人中有 {n} 人在线
o.place|第 {n} 名，{p} 分
o.wait|成员名单正在传来。
o.off|没有与其他人的连接，就无法读取成员名单。
o.head|首领
o.officer|军官
o.member|成员
o.invited.r|受邀
o.door|大门
o.door.open|敞开
o.door.ask|需申请
o.door.shut|关闭
o.door.open.d|打过三场战斗的人都可以进来。
o.door.ask.d|由首领和军官决定。
o.door.shut.d|只凭邀请。
o.wars|正在战斗
o.last|最近的战斗
o.in|加入
o.other|你属于 {a}。请先退出：一次只能属于一个联盟。
o.mine|去我的联盟
o.invited|{a} 为你留了位置。
o.go|加入
o.army|它为{a}而战。这个赛季你穿着另一套军装。
o.asked|你已提出申请。那边一有人同意，你就是成员，即使这个页面已经关闭。
o.open.t|大门敞开，你可以立刻加入。
o.open.k|打过三场战斗的人都可以直接进来。在那之前你可以申请。
o.ask.t|由首领和军官决定谁能进来。写一句介绍自己的话会有帮助。
o.ask|申请加入
o.ask.p|致 {a}
o.ask.d|这句话会加密发给首领和军官，别人看不到。
o.ask.x|你是谁，什么时候玩
o.sent|信已发出。
o.shut.t|大门关闭，只有受到邀请才能加入。
o.you|你是
o.lead|接管
o.lead.t|首领已经一个月没有消息了。下一个该由你来带领。
o.letters|来信
o.letters0|没有人在等回复。
o.yes|接纳
o.no|在线，但无法加入
o.yes.ok|已接纳。
o.invite|邀请某人
o.invite.h|现在在这里、且不属于任何联盟的人
o.invite.d|这些人现在在这里，穿着和你一样的军装，不属于任何联盟。
o.invite0|现在没有别人在线。只有你这支军队里没有加入联盟的人才能加入。
o.words|徽章和格言
o.done|完成。
o.up|任命为军官
o.down|撤去军官
o.out|除名
o.out.t|把 {n} 从 {a} 除名？
o.out.d|一起打过的战斗仍会留在手册里。
o.leave|退出
o.leave.t|退出 {a}？
o.leave.d|要回来，只能走大家都走的那条路。
o.leave.h|它由你带领。你离开后，第一军官将在 30 天后接管。
o.left|你已退出。
o.found|建立联盟
o.found.s|名称、缩写、徽章，就建好了
o.name|名称
o.tag|缩写
o.name.p|3 到 24 个字
o.name.t|缩写会在每场战斗里显示在你们的名字前：两到五个字母。
o.for|它为{a}而战
o.busy|正在书写章程。
o.born|{a} 成立了。
o.taken|你现在属于 {a}。
why.tag|缩写需要两到五个字母或数字
why.emblem|这个徽章不能用
why.full|没有空位了
why.right|这件事不由你决定
why.there|已经在名单上
why.none|它已经不存在了
why.many|今天已经够多了
why.known|请先打三场有效的战斗
why.size|太长了
why.edits|今天改得太多次了
why.refused|留言板没有接收。请稍后再试。
why.quiet|留言板没有回应。请稍后再试。
b.late|赛季将在{t}后结束。如果那时战斗仍在进行，积分计入新赛季，且不影响战线。
e.early|这只是演练：开打时赛季还没有开始。它不计入任何人的成绩，没有得也没有失。
m.pts|{n} 分
o.let.yes|为你留了位置
o.let.no|目前没有位置给你
o.let.x|一个联盟
o.let.off|收起这封信
o.in.ok|你已加入。
o.post.invite|{a} 为你留了位置。信在“联盟”页面上。
o.post.apply|{n} 申请加入 {a}。
m.lose.t|从现在起开始算数：保存好你的名字
m.later|以后再说
m.rough|大厅里
m.rough.l|粗话
m.rough.0|用圆点遮住
m.rough.1|原样显示
o.fight|为本联盟开战
o.fight.s|只有 {a} 可以加入
o.member.t|点名字可以看对方的战斗手册。盟主和军官决定谁能进来，也决定大门怎么开。
b.lock.known|仅限打过三场的人
b.lock.alliance|仅限房主的联盟
k.now|仍在进行，第 {n} 天，共 {m} 天。
o.what|联盟有什么用
o.what1|联盟的缩写会显示在你的名字前：前线、大厅和战斗中都能看到。
o.what2|你可以开启只有自己人能加入的战斗。
o.what3|成员赢得的一切都计入联盟在排行中的成绩。
o.what4|最多容纳 100 人。首领和最多六名军官决定谁能加入。
why.worn|这个缩写已被别的联盟使用，请换一个
o.new|新的联盟
clan.1|夜班 铁锹 泥泞 晨雾 冬日 沉默 雨夜 老兵
clan.2|连队 小队 同盟 茶壶 灯笼 高地 战壕 兄弟
k.at|{n} 分起
k.start|人人从这里开始
k.go|去前线
map.busy|{t} 之后的战斗正在为这张地图收集。
map.old|{t} 之后的战斗在这张地图上可能还没有显示。
b.who|谁可以进来
b.who.h|已经在这里的人留下。
b.who.all|所有人
b.who.known|打过 3 场的人
b.who.ally|仅 {a}
c.t|玩家绘制的地图
c.own|你的地图
c.find|地图名或作者
c.all|全部
c.mine|你绘制的
c.none.f|没有符合的地图。
c.wait|请稍候
c.older|更早的地图
c.oldest|没有更早的了
c.by|绘制者：{n}
c.at|{t}挂出
c.sides|阵营数
c.for|适合
c.for.h|这片战场适合多少人。在这里开启的战斗会以这个规模开始。
c.fought|战斗次数
c.played|{n} 场战斗
c.played1|1 场战斗
c.play|在此开启战斗
c.play.s|{n}，人人可加入
c.solo|对战电脑
c.solo.h|选择模式，独自在此作战
c.keep|收入我的地图
c.keep.h|收入你的地图编辑器，断线时也能使用
c.copy|在副本上修改
c.copy.h|用地图编辑器打开副本，这里的原图不变
c.report|举报这张地图
c.map|地图：{n}
c.down|取下
c.down.t|取下“{n}”？
c.down.d|此后别人在这里再也找不到它。已收入自己地图的玩家仍可保留。
c.gone|已取下。
c.put|挂出你的地图
c.back|返回玩家的地图
c.put.d|挂出后，全世界的玩家都能在上面作战、收藏，或在副本上修改。旁边会写上你的名字。
c.go|挂出
c.go.s|给全世界的玩家
c.name|地图名称
c.about|写几句说明
c.up|已挂在这里
c.done|“{n}”已经挂在这里了。
c.none|还没有玩家挂出地图。
c.first|这里留给你的作品。
c.none.own|你还没有绘制过地图。在地图编辑器里画一张并保存，就可以挂在这里供大家使用。
c.draw|绘制地图
c.draw.s|使用地图编辑器
c.change|修改游戏自带的地图
c.now|正在此图开放
c.maker|绘制者
c.also|同一作者的其他地图：
t.pub|{h}，所有人
t.us|{a}，只有我们
t.who|谁能看到
t.sub|当前在场：{n} / {m}
t.page|同盟页面
t.say|只有你的同盟能看到
t.none|最近 14 天这里没有人说话。
t.alone|此刻同盟里没有别人在。他们来了就会看到。
t.since|你上次离开后的新消息
t.open|同盟内部交谈
t.open.n|同盟内部交谈，{n} 条新消息
t.open.h|同盟自己的大厅。只有名单上的人能看到这里的话。
t.seal|只为名单上的 {n} 人加密。后来加入的人能看到最近 14 天的内容。留言板只看得到谁在何时写，看不到写了什么。
t.seal1|名单上还没有别人。后来加入的人能看到最近 14 天的内容。留言板只看得到你在写，看不到写了什么。
t.seal.o|大门敞开：打过三场战斗的人都可以进来并看到这些话。
t.closed|其中 {n} 人在你加入之前说过话。等他们再次上线就会显示。
t.closed1|其中 1 人在你加入之前说过话。等对方再次上线就会显示。
t.list|同盟名单正在传来。
t.out|你不在这个同盟的名单上，在这里既不能看也不能写。
say.list|同盟名单还没到，请过几秒再试。
say.out|你不在这个同盟的名单上，没有人会看到。
t.folk|我们当中在场的人
c.on|地图：{n}
c.from|作者 {n}
c.tag|玩家
c.publish|公开给所有人
today|今天
tomorrow|明天
roll|集合时刻，所有人同时来到大厅 {h}：还有 {n}，即你的时钟{d} {t}（UTC {u}）
roll.on|集合进行中：想和真人对战的人现在就来
roll.day|每天一次，想和真人对战的人都在同一时刻来到大厅 {h}：还有 {n}，即你的时钟 {t}（UTC {u}）。
roll.alone|此刻只有你在这里。
roll.h|每天一次，所有人在同一时刻，想和真人对战的人都来到这个大厅。显示的是你自己时钟上的时间。
c.card|这里挂着玩家们绘制的地图。它们通过留言板传来，所以要先上线才能看到。
c.card.s|看看别人画了什么
c.quiet|尚未连接。线路接通后，玩家的地图就会传来。
papers|你的电脑正在制作证件，还需几秒。
papers.b|你的电脑正在制作证件，还需几秒。之后所有人都能看到这场战斗。
papers.c|你的电脑正在制作证件，还需几秒。之后你的朋友可以用代码 {c} 加入。
why.barred|你被请出了这里。只有首领或军官能再次接纳你。
run.new|刚刚开始
run.t|已进行 {n} 分钟
run.t1|已进行 1 分钟
run.c|，
run.g|{n} 个席位由将军指挥
run.g1|1 个席位由将军指挥
run.g0|席位已满
run.o|只有对方还有将军指挥的席位
s.look|观战
fresh.q|第一次玩？
fresh.go|先花 {n} 分钟上几课
how.more|线上战争怎么打
e.brief|你在结束前不到三分钟才加入。这场战斗有效，但不计入你的成绩。
e.came|你在第 {n} 分钟加入。胜负和所有人一样计算，等级分不变。
e.guest|你在第 {n} 分钟加入：按参战时间得分，不计胜负，等级分不变。
e.guest0|你在第 {n} 分钟加入，参战时间太短，没有积分。不计胜负，等级分不变。
e.side|你在这场战斗中曾为另一方作战，从那以后它不再计入你的成绩。
e.false|房主给了你另一个名字，以那个名字没有签署任何结果。
e.foul|有人以你的名义下达了并非出自你的命令。这场战斗不计入你的成绩。
m.w3|援助
#net
no.known|房主只允许打完三场战斗的人加入。
no.ally|房主只允许同一联盟的人加入。
no.clock|房主的时钟不准。战斗照常进行，但不计入前线。
#rank
boots|新靴子
sandbag|沙袋
digger|挖壕手
runner|传令兵
lookout|瞭望哨
cutter|剪网手
breacher|破门手
guide|向导
pathfinder|探路者
trencher|壕沟老手
breaker|突破手
vanguard|先锋
captain|前线队长
keeper|守线人
guard|老兵
legend|泥地传奇
`;
