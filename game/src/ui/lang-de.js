// German. One line per text, key | words; a line with # sets the beginning of the keys below it (#hud, then menu -> hud.menu; an empty key means the name itself). Keys that are missing here stay English. \u00ad = where a long name may be broken on a small card.
// {name} and [key] are filled in by the program and must stay as they are. name.*, desc.*, role.* and weapon.* translate the data tables of src/sim/data. A new language: copy this file, translate it, add it to lang.js. tools/test/menu.test.mjs tells what is missing.
export default `
#hud
menu|Menü
tips|Tipps
ping|Zeigen
pause|Pause
resume|Weiter
players|Spieler
supply|Nachschub
men|Rekruten
manpower|Rekruten
army|Armee
min|/Min
tickets|Tickets
enemy|Gegner
bases|Basen
morale|Moral
surface|Oben
dig|Graben
paused|Pause
pausedSub|Befehle gehen trotzdem
pausedBy|von {name}
speed|Tempo {n}x
replay|Aufzeichnung
watch|Zuschauer
hide|Rechte Leiste ausblenden
show|Rechte Leiste einblenden
group|Gruppe {n}
noSupply|Lkw fehlt
noBase|Keine Basis, kein Nachschub
noBaseSub|Nachschub kommt nur an einem Hauptquartier oder einer vorgeschobenen Basis an, die steht. Setz eine: Bagger oder Pioniere bauen sie.
noSupplySub|Kauf einen Nachschub-Lkw: ohne ihn kommt nichts Neues.
idle|Bagger steht
scaleTip|Klick wählt aus, Doppelklick fliegt hin
fps|{n} Bilder/s
ai|KI-Tafel
units|Einheiten
build|Bauen
command|Führe {side}
blue|Blau
red|Rot
green|Grün
yellow|Gelb
tunnels|Tunnel
goesOn|Weiter in {n}
#tip
menu|Optionen, Speichern, Verlassen 
tips|Die Hilfekästen sind an. Klick: ab jetzt nur Name und Preis
tips0|Die Hilfekästen sind aus. Klick: wieder alles erklären
tipsOn|Hilfe ist an
tipsOff|Hilfe ist aus
pause|Hält die Uhr an. Befehle und Bauplätze gehen weiter 
speed|Klick: schneller. Rechtsklick: langsamer 
ping|Zeigt deiner Seite eine Stelle auf der Karte 
units|Nimm eine beliebige Einheit jeder Seite und setz sie ab 
build|Stell ein beliebiges Bauwerk jeder Seite hin 
command|Übernimm die nächste Seite 
ai|Was die anderen Seiten von selbst tun 
dig|Fertige Stücke von allen, die du bestellt hast. Die Kästchen sind die Männer, die gerade graben
men|Männer, die auf ihre Ausbildung warten. Aus ihnen kommt jeder neue Trupp und jede Besatzung. Deine Seite bekommt drei in der Minute für ihre Basis und vier weitere für jede gehaltene Flagge.
army|Männer und Besatzungen im Feld, gemessen an der Grenze dieser Partie. Entlass jemanden, um Platz zu schaffen.
tunnel|Klick: auswählen und hinsehen
supply|Lkws bringen ihn vom Kartenrand zu deinen Basen. Eine Ladung ist mehr wert, wenn der Weg lang ist und Flaggen in der Nähe gehalten werden. Bewach die Straße.
surface|Zurück zur Sicht über der Erde.
tunnels|Sieh dir deine Tunnel an. Neue Einstiege, Schächte und Räume setzt du von hier aus.
shared|Dieser Spieler lässt die Seite seine Einheiten führen. Jeder darf befehlen, der letzte Befehl zählt.
0|Ein Panzer verträgt vorn {tf} Raketen, an der Seite {ts} und von hinten nur {tr}. Geh um ihn herum.
1|Kauf einen Nachschub-Lkw, sobald deine Basis steht. Ohne Lkws kommt nichts Neues.
2|Je länger der Weg vom Kartenrand zur Basis, desto mehr bringt ein Lkw.
3|Steh {hold} Sekunden allein im Kreis einer Flagge und sie gehört dir. Ein Gegner darin hält die Uhr an.
4|Die Seite mit weniger Flaggen verliert dauernd Tickets. Zwei Flaggen Vorsprung kosten sie doppelt so viel.
5|Jede gehaltene Flagge schickt dir auch Männer, {menmin} in der Minute.
6|Wer rennt, trifft fast nichts. Ein Trupp schießt, der andere bewegt sich.
7|Hinter Deckung schießt man ruhiger und wird seltener getroffen. Halt Strg, um Deckung zu sehen.
8|Maschinengewehre halten Leute unten. Wer unten liegt, zielt nicht: Das ist der Moment zum Vorgehen.
9|Ein Verwundeter lebt knapp zwei Minuten. Jeder Kamerad kann ihm aufhelfen, ein Sanitäter schafft es doppelt so schnell.
10|Eine halbe Minute im Sanitätszelt macht einen Verwundeten wieder gesund.
11|Das Sanitätszelt schickt von selbst einen Sanitätswagen zu jedem Verwundeten im Umkreis von 170 Metern.
12|Mörser reichen {mortar} Meter weit, aber nicht näher als {mortarmin}. Lass sie nie allein.
13|Rauch verbirgt dich und den Gegner. Wirf ihn, bevor du über die Straße gehst, nicht mitten darauf.
14|Eine verlorene Basis kostet {hq} Tickets, ein Gefallener eins. Bau keine Basis, die du nicht halten kannst.
15|Erfahrene Männer zielen besser und laden schneller. Zieh einen Trupp ab, bevor der letzte Mann fällt.
16|Stacheldraht hält Leute vor deinem Maschinengewehr auf. Panzer rollen einfach darüber.
17|Deine Minen lassen eigene Leute durch. Eigene Granaten zünden sie trotzdem.
18|Hecken verbergen, Mauern schützen. Weiß, hinter was von beiden du liegst.
19|Ein Haus ist gute Deckung bis zur ersten Panzergranate. Dann kommen die Decken herunter, und alle darauf.
20|Der Bagger baut jedes Gebäude und gräbt jeden langen Graben. Bewach ihn wie einen Panzer.
21|Ein Forschungszentrum schaltet die Karte ein und gibt Panzer, Geschütze, Scharfschützen und Luftschläge frei.
22|Zwei Mann mit einer Schulterrakete halten einen Kampfhubschrauber fern, der {helix}-mal so viel kostet.
23|Eine Haubitze braucht {setup} Sekunden bis zum ersten Schuss und {pack} zum Abrücken. Wähl den Platz gut.
24|Halt die rechte Taste und zieh: Dorthin blickt der Trupp, wenn er ankommt.
25|Auch in der Pause kannst du Befehle geben.
26|Rebellengewehre streuen weit und klemmen manchmal. Rebellen gewinnen auf dreißig Meter, nicht auf neunzig.
27|Ein Munitionswagen versorgt jeden Trupp und jedes Geschütz ringsum. Stell ihn hinter ein Haus: Getroffen fliegt er in die Luft.
28|Eigene Granaten töten eigene Leute, wenn du das nicht abgeschaltet hast. Sieh zweimal hin, wo der Mörser einschlägt.
30|Wähl einen Scharfschützen und sieh selbst durch sein Zielfernrohr. Mit Umschalt steht das Kreuz still.
31|Du kannst ein einzelner Soldat sein: Trupp wählen, MANN FÜHREN drücken, mit W A S D gehen.
29|Pioniere flicken Fahrzeuge und sprengen einen Weg durch die Wand, wo keine Tür ist.
#sup
rate|in der Minute, alle Wege zusammen
route|{name}: {n} Lkws, {v} je Ladung, die nächste {t}
route1|{name}: 1 Lkw, {v} je Ladung, die nächste {t}
air|{name}: Kisten am Fallschirm, etwa {v}, die nächsten {t}
next|in {t}
soon|gleich
earned|bisher eingegangen
spent|bisher ausgegeben
#side
west|Westen
east|Osten
rebel|Rebellen
title|Wähl deine Seite
enemy|Gegner
goal|Ziel
tickets|Flaggen, {n} Tickets
goal.d|Wer mehr von {n} Flaggen hält, nimmt Tickets
legacy.d|Zerstör ihr Hauptquartier und jede Basis
fog|Nebel des Krieges
fog.d|Du siehst nur, was deine Männer sehen
supply|Nachschub
supply.d|Wie schnell er kommt, für alle gleich
kit|Kampfgruppe
seats|Plätze
seats.0|Niemand führt die andere Seite
seats.1|Gegner {how}, Stärke {n} %
seats.n|Mehrere Generäle, verschieden stark
rules|Alle Regeln
rules.d|Einkommen, Armeegrenze, Zeit und mehr
watch|Dem Computer zusehen
watch.d|Alle Plätze führen Generäle, du siehst zu
squads.goal|Ziel
squads.goal.d|Halte die Flagge oder lass niemanden stehen
sd.role|Du beginnst als
sd.role.d|Einer trägt die Ladung, der andere wartet
sd.rounds|Runden
sd.rounds.d|Mehr als die Hälfte gewinnt die Partie
defend.waves|Wellen
defend.waves.d|Sie werden jedes Mal stärker
defend.strength|Schwierigkeit
defend.strength.d|Wie viele in jeder Welle kommen
defend.first|Zeit zum Eingraben
defend.first.d|Du kannst die erste Welle selbst früher rufen
sandbox.enemy|Andere Seite
sandbox.enemy.d|Niemand, schießende Ziele oder ein General
sandbox.free|Nachschub frei
sandbox.free.d|Nichts kostet etwas
sandbox.instant|Sofort fertig
sandbox.instant.d|Kein Warten auf Gebäude und Männer
enemy.d|Alle gegen alle. Klick wechselt sie
front.role|Du beginnst als
front.role.d|Einer ist eingegraben, der andere kommt
front.reserve|Reserven
front.reserve.d|Einheiten hinter der Front, auf Abruf
front.fort|Stellungen
front.fort.d|Wie gut sich der Verteidiger eingegraben hat
#mode
conquest|Eroberung
legacy|Letzte Basis
front|Frontlinien
squads|Trupps
sd|Suchen und Zerstören
defend|Verteidigung
sandbox|Freies Feld
tutorial|Übungsplatz
hold.open|Nehmt Flagge {f}
hold.hot|Umkämpft: Niemand gewinnt Zeit
hold.ours|Wir halten sie, noch {n} s
hold.theirs|Sie halten sie, noch {n} s
relief|Verstärkung in {t} s
wipe|Wer zuletzt steht, gewinnt
sd.go|Runde {n}: Ladung nach {m}
sd.guard|Runde {n}: Bewacht {m}
sd.lying|Ladung liegt am Boden: aufheben
sd.setting.att|Scharfmachen bei {f}
sd.setting.def|Sie machen bei {f} scharf
sd.set.att|Ladung läuft bei {f}: Haltet sie fern
sd.set.def|Ladung läuft bei {f}: Entschärft sie
sd.won|Runde gewonnen
sd.won.blast|Runde gewonnen: Ziel zerstört
sd.won.wiped|Runde gewonnen: Keiner von ihnen übrig
sd.won.safe|Runde gewonnen: Ladung entschärft
sd.won.time|Runde gewonnen: Zeit abgelaufen
sd.gone.blast|Runde verloren: Ziel zerstört
sd.gone.wiped|Runde verloren: Keiner übrig
sd.gone.safe|Runde verloren: Sie haben entschärft
sd.gone.time|Runde verloren: Zeit abgelaufen
front.ourhq|Unser Hauptquartier fällt in {t}
front.theirhq|Ihr Hauptquartier fällt in {t}
front.foes|Gegnerische Reserve in {t}
defend.hq|Gegner im Hauptquartier: {n} s
defend.hq.att|Haltet das Hauptquartier: {n} s
les.view.move|Beweg die Sicht: [panUp] [panLeft] [panDown] [panRight], oder schieb den Zeiger an den Bildrand
les.view.turn|Dreh die Sicht mit [turnLeft] und [turnRight]
les.view.zoom|Dreh das Mausrad: erst näher heran, dann wieder weit weg
les.view.map|Weit oben wird das Schlachtfeld zur Karte. Blau = Gelände, das deine Seite hält: Klick hinein
les.view.find|Such die Späher an der Flagge und klick das Zeichen über ihnen an
les.view.lens|Klick die Späher an,\u200b dann halt [lens] gedrückt: hell = sie sehen es, dunkel = ihnen verborgen
les.view.pause|Halt die Uhr an: [pause] oder der Knopf im Rahmen
les.view.done|Du findest dich zurecht
les.orders.select|Klick das Zeichen über dem Trupp an. Ein Klick auf einen Mann nimmt nur ihn, ein Doppelklick seinen ganzen Trupp
les.orders.go|Klick die Schützen an,\u200b dann Rechtsklick in den Ring
les.orders.face|Klick die Schützen an,\u200b drück im Ring die rechte Taste, zieh am Pfeil entlang und lass los: Dorthin blicken sie
les.orders.attack|Klick die Schützen an,\u200b drück [attack] für Vorgehen,\u200b dann klick auf den Gegner
les.orders.back|Klick die Schützen an,\u200b drück [retreat] für Rückzug,\u200b dann klick in den Ring hinter ihnen
les.orders.queue|Klick die Schützen an,\u200b halt Umschalt und klick den ersten Ring rechts an,\u200b dann ebenso den zweiten
les.orders.done|Sie tun, was man ihnen sagt
les.cover.out|Klick die Schützen an,\u200b dann Rechtsklick auf die Sandsäcke im Ring
les.cover.wall|Sie liegen fest: Kugeln halten ihre Köpfe unten.\u200b Klick die Schützen an,\u200b dann Rechtsklick auf die Sandsäcke: Sie kriechen dahinter
les.cover.shield|Jetzt halten die Sandsäcke die Kugeln auf.\u200b Klick die Schützen an,\u200b dann zeig auf den Schild auf ihrer Karte: Er sagt, wie viele Deckung haben
les.cover.fire|Klick das Maschinengewehr an,\u200b dann Rechtsklick auf den Gegner: Das hält ihre Köpfe unten
les.cover.storm|Sie wagen sich nicht hoch: Jetzt los.\u200b Klick die Schützen an,\u200b drück [assault] oder AUTO für Stürmen,\u200b dann klick auf den Gegner
les.cover.done|Feuer und Bewegung: So gewinnt man Gefechte
les.base.fob|Öffne den Reiter Basen,\u200b klick die Karte Feldbasis an,\u200b dann klick in den Ring
les.base.lorry|Öffne den Reiter Fahrzeuge und Hilfe,\u200b dann klick die Karte Nachschub-Lkw an
les.base.road|Klick den Lkw an: Er holt Nachschub vom Kartenrand und bringt ihn zu deinen Basen, ganz von selbst
les.base.barracks|Öffne den Reiter Basen,\u200b klick die Karte Kaserne an,\u200b dann klick in den Ring
les.base.squad|Öffne den Reiter Infanterie,\u200b dann klick die Karte Schützentrupp an
les.base.done|Jetzt kann die Armee wachsen
les.trench.dig|Öffne den Reiter Stellungen,\u200b klick die Karte Graben an,\u200b dann zieh mit der linken Taste eine Linie von einem Ende der Marke zum anderen
les.trench.man|Klick die Schützen an,\u200b dann Rechtsklick auf den Graben
les.trench.hold|Klick das Maschinengewehr an,\u200b dann ebenso Rechtsklick auf den Graben: Zwei Trupps werden vom roten Pfeil her kommen
les.trench.take|Jetzt nimm ihren.\u200b Klick die Schützen an,\u200b drück [assault] oder AUTO für Stürmen,\u200b dann klick auf den Gegner
les.trench.done|Auch der Spaten ist eine Waffe
les.armour.front|Klick den Raketentrupp an,\u200b dann Rechtsklick auf den Panzer: Von vorn richtet eine Rakete wenig aus
les.armour.side|Klick den Raketentrupp an,\u200b Rechtsklick in den Ring neben dem Panzer\u200b und, wenn sie dort sind, Rechtsklick auf den Panzer
les.armour.rear|Klick den Raketentrupp an,\u200b Rechtsklick in den Ring hinter dem Panzer\u200b und, wenn sie dort sind, Rechtsklick auf den Panzer: Von hinten genügt eine Rakete
les.armour.flag|Jetzt ein echtes Gefecht: Nimm seine Flagge.\u200b Zieh einen Rahmen um beide Trupps,\u200b drück [attack] für Vorgehen,\u200b dann klick in den Ring der Flagge
les.armour.keep|Bleib im Ring und halte die Flagge: {n} von {of} Sekunden. Er kommt zurück, vom roten Pfeil her
les.armour.done|Nie frontal gegen einen Panzer. Und Flaggen gewinnen die Schlacht
front.theirhq.few|Ihr Hauptquartier: noch {n} Mann nötig
front.theirhq.held|Verteidiger im Hauptquartier: {n}
front.ourhq.near|Feinde an unserem Hauptquartier: {n}
#front
open|Niemand hält eine Flagge
even|Front ausgeglichen, {a} : {b} Flaggen
lead|Führung {a} : {b}, Gegner blutet
behind|Rückstand {a} : {b}, wir bluten
all|Alle Flaggen gehören uns
none|Der Gegner hält jede Flagge
taking|Flagge {f} wird genommen
losing|Flagge {f} geht verloren
fight|Kampf um Flagge {f}
last|Letzte Basis: Sie darf nicht fallen
legacy|Zerstört jede gegnerische Basis
sandbox|Freies Gelände, niemand zählt
lesson|Folge den Zeichen am Boden
foeHolds|Gegner hält {n} Flaggen
weHold|Wir halten {n} Flaggen
foeHolds1|Gegner hält 1 Flagge
weHold1|Wir halten 1 Flagge
#unit
rounds|Runden
held|Gehaltene Sekunden
men|Männer
foe.rounds|Gegner
foe.held|Gegner
foe.men|Gegner
#flag
title|Flagge {f}
load|{n} je Ladung
loadTip|Steht hier eine Basis, bringt jede Ladung {n} Nachschub
nobody|Niemand
us|Unsere
them|Gegner
ours|eigene Männer im Ring
theirs|Gegner im Ring gesehen
tip|Steh vierzig Sekunden ohne Gegner im Ring und sie gehört dir. Lkws, die an einer gehaltenen Flagge vorbeikommen, bringen ein Fünftel mehr.
#cap
fight|Umkämpft
take|Wir nehmen sie
slip|Sie entgleitet uns
foeslip|Der Gegner verliert sie wieder
lose|Sie nehmen sie
enemy|Gegner nimmt sie
#map
locked|Kein Kartenbild
needResearch|Forschung bauen
needRadar|Radarwagen kaufen
work|In Arbeit: {n} %
offTip|Vorerst zeigt diese Karte nur, was deine eigenen Männer sehen. Das ganze Bild kommt mit: {name}. Ein Klick bestellt es.
never|Nach den Regeln aus
on|Kartenbild an
tip|Klick: dorthin sehen. Rechtsklick: Auswahl schicken. Doppelklick: große Karte 
tip0|Das Kartenbild kommt aus einem Forschungszentrum, bei Rebellen von einem Radarwagen. Die Sicht lässt sich hier trotzdem bewegen 
title|Karte
keys|Linke Taste: Sicht bewegen|Rechte Taste: Auswahl schicken
close|Schließen
new|Neue Karte
mix|Überrasch mich
code|Kartencode
code.h|Gleicher Code, gleiches Gelände. Schick ihn einem Freund oder tipp einen ein.
badcode|Das ist kein Kartencode
working|Vermessung läuft
failed|Dieses Gelände ließ sich nicht zeichnen
seed|Startzahl
sheet|Blatt {n}
scale|Meter
grid|Quadrat = {n} m
facts|{size}, {towns}
v0|kein Dorf
v1|ein Dorf
vn|{n} Dörfer
f1|eine Flagge
fn|{n} Flaggen
paste|Code eintippen oder einfügen
new.h|Gleiche Wünsche, anderes Gelände.
mix.h|Anderes Gelände und andere Wünsche.
own|Eigene
foe|Gegner
free|Flagge ohne Besitzer
base|Eigene Basen
#tab
base|Basen
def|Stellungen
inf|Infanterie
veh|Fahrzeuge und Hilfe
queue|In Ausbildung
queue0|Nichts in Ausbildung
#card
ordered|Schon bestellt, bereit in {s}. Umschalt + Klick kauft noch einen
ordered0|Schon bestellt. Umschalt + Klick kauft noch einen
free|GRATIS
need|Braucht {name}
needAny|Braucht eine Basis
base|Eine Basis
needs|Braucht
limit|Grenze erreicht
poor|{n} Nachschub fehlen
men|{n} Rekruten fehlen
cap|Armee ist voll
ready|Bereit
place|Klick, dann auf den Boden setzen
wait|In Arbeit
max|{n} von {m}
air|Kein Luftraum
unique|Schon im Feld
section|je Stück
each|je
keys|Klick: eins|Umschalt + Klick: fünf|Rechtsklick: eins zurück
trench|Graben
lorries|Deine Basen haben Platz für {n} Lkws
armyFull|Armee voll
armyFull2|Entlass einen Trupp, um einen neuen zu rufen
left|{s} s
takeback|Klick nimmt einen zurück
buyStrike|Klick kauft einen. Er wartet dann unten, bis du ihn einsetzt
#short
medic|Sanitäts\u00adzelt
at|Panzer\u00adabwehr
manpads|Luftabwehr
sniper|Scharf\u00adschütze
atgm|Lenkraketen
support|Versorgung
ammo|Munitions-Lkw
utility|Mehrzweck-Lkw
uh60|UH-60 Transport
ah64|AH-64 Apache
aagun|Nahabwehr
fob|Feldbasis
helipad|Landeplatz
barracks|Kaserne
factory|Fabrik
research|Forschung
twall|Betonwand
hedgehogs|Panzer\u00adsperren
mgnest|MG-Nest
tower|Der Turm
hatch|Tunnel\u00adeinstieg
tunnel|Tunnel\u00adeinstieg
tile|Tunnel
dump|Lager
charge|C4-Ladung
aidpost|Tunnel-Sani
tbarracks|Tunnel\u00adkaserne
bunker|Bunker
dline|Abwehrlinie
sandbags|Sandsäcke
camonet|Tarnnetz
wire|Draht
mines|Minen
ied|Sprengfalle
rifle|Schützen\u00adtrupp
sf|Spezial\u00adkräfte
medevac|Bergungs\u00adtrupp
rebel4x4|Gelände\u00adwagen
landdrone|Boden\u00addrohne
ambulance|Kranken\u00adwagen
bridgelayer|Brücken\u00adpanzer
hq|Haupt\u00adquartier
airstrike|Bomben\u00adteppich
barrage|Raketen\u00adhagel
supply|Nachschub\u00adabwurf
#silo
wait|Das Silo wird noch scharf gemacht
ready|Bereit
armed|Wähl ein Ziel
arming|bis zum Start
halt|Beschädigt: Vorbereitung ruht
spent|Die Rakete ist weg
ownReady|Unser Silo ist bereit
own|Unser Silo wird scharf
foeReady|Gegnerisches Silo kann feuern
foe|Gegnerisches Silo
launch|Rakete in der Luft
tipOwn|Jeder sieht diese Uhr. Bewach das Silo. Klick: hinsehen
tip|Zerstör es, bevor die Uhr abläuft. Klick: hinsehen
#sel
pull|Wird abgerissen
pulldig|Bagger reißen es ab
pullwait|Abriss beginnt in {n} s
team0|Alpha
team1|Bravo
team2|Charlie
teamTip|Klick: Nur diese Männer führen den nächsten Befehl aus
ammo|Munition
cover|Deckung
coverTip|{n} von {m} Männern liegen hinter etwas, das Kugeln aufhält. Voller Schild: Wand, Graben oder Haus. Halb: etwas Niedriges. Leer: im Freien.
rearm|Nachladen
thrift|Sparen
on|An
off|Aus
rearmTip|An: In ruhigen Momenten holen die Männer selbst Munition aus der nächsten Basis, dem Lager oder vom Wagen.
thriftTip|An: Sie schießen nur auf Ziele, die sie treffen können, nicht in Büsche und Fenster.
roster|Alle mit Namen
rosterOff|Zurück zu den Befehlen
role|Aufgabe
name|Name
weapon|Waffe
health|Zustand
kills|Kills
xp|EP
down|Gegner
hulls|Wracks
hull|Wanne
nothit|Unversehrt
hitside|Getroffen: {s}
front|vorn
side|Seite
rear|hinten
chosen|{n} Mann gewählt
chosen1|1 Mann gewählt
whole|Ganzer Trupp
downFor|Verwundet, {s} s
chosenTip|Nur die gewählten Männer führen den nächsten Befehl aus und verlassen dafür ihren Trupp. Ein Klick wählt wieder den ganzen Trupp.
manUse|Klick: ihn wählen|Umschalt + Klick: dazunehmen|Doppelklick: ihn ansehen
fallen|Gefallen
treated|Jemand ist bei ihm
bleeding|Er verblutet, wenn kein Kamerad kommt
squadNew|Neuer Trupp
section|Gruppe {n}
menN|{n} Mann
man1|1 Mann
drones|Drohnen
nodrone|Keine Drohne bereit
launching|Drohne startet
inair|In der Luft
ready|Alle bereit
next|Nächste in
atbase|An der Basis
nodrones|Zu weit von einer Basis
xpTip|Zwei Punkte für einen Mann, vier für ein Fahrzeug. Jeder Rang: ruhigere Hand, schnelleres Laden, stärkere Nerven.
moreMen|+ {n} mehr
lastYou|dein Befehl
armTip|Raketen, die er vorn, seitlich und hinten noch verträgt. Marken zeigen, wo er getroffen wurde.
wounded|Verwundete an Bord
cabin|Plätze belegt
crew|Besatzung
stats|Werte
watch|Folgen
watchTip|Mit der Sicht folgen
statsTip|Reichweite, Panzerung und Schaden im Vergleich zu seinesgleichen
autobuild|Baut selbst
gMove|Bewegung
gFire|Feuer
gHabits|Gewohnheiten
gHand|Von Hand
unfold|Mehr
fold|Weniger
unfoldTip|Was sie von selbst tun, wie man sie teilt und heimschickt. Bleibt offen oder zu, wie du es verlässt.
autobuildTip|An: Er fährt von selbst zur nächsten offenen Baustelle.
building|Im Bau
halted|Arbeit ruht
noworker|Wartet auf Bagger oder Pioniere
burning|Brennt
is.hq|Hier kommt Nachschub an, über die Straße und alle zwei Minuten aus der Luft. Bildet Bagger und Laster aus.
is.fob|Um sie herum entstehen die anderen Gebäude. Hier kommt Nachschub an, Männer und Geschütze in der Nähe werden aufgefüllt.
is.toll|Ihr Verlust kostet {n} Tickets.
rallied|Neue Männer gehen zur Marke. Rechtsklick verlegt sie
rally|Rechtsklick auf den Boden: Dort sammeln sich neue Männer
silo|Schwer beschädigt ruht die Vorbereitung. Jeder auf der Karte ist gewarnt.
workers|Bei der Arbeit
garrison|Besetzte Posten
crates|Munition
beds|Betten
units|{n} Einheiten
men|Mann
vehicles|Fahrzeuge
more|+ {n} weitere Arten
kindTip|Klick: Nur diese nehmen Befehle. Doppelklick: nur diese auswählen. Strg: weglassen
seen|{n} gesehen
ally|Verbündet
enemy|Gegner
owner|{name} führt
shared|Geteilt von {name}
sharedYou|Du teilst das
last|{name} gab den letzten Befehl
share|Teilen
unshare|Zurücknehmen
shareTip|Auch deine Mitspieler dürfen sie führen. Jeder sieht, wer zuletzt befohlen hat.
squadsN|{n} Trupps
#good
rifle|Hält Gelände, räumt Häuser
mg|Zwingt jeden in Deckung
at|Knackt Panzer von hinten
recon|Sieht weit, fliegt Drohnen
engineer|Repariert, vermint, sprengt
manpads|Holt Flugzeuge vom Himmel
mortar|Beschießt verdeckte Ziele
sniper|Trifft Einzelne von weitem
atgm|Zerstört Panzer von weitem
support|Bringt Munition nach vorn
sf|Veteranen am Fallschirm
medevac|Holt Verwundete zurück
hqguard|Bewacht das Hauptquartier
outpostcrew|Besetzt den Vorposten
runner|Trägt Kisten zum Vorposten
crew|Besatzung ohne Fahrzeug
tank|Bricht Panzer und Stellungen
ifv|Trägt Männer und kämpft mit
apc|Bringt Männer an die Front
mrap_west|Sicher vor Minen und Gewehren
mrap_east|Sicher vor Minen und Gewehren
technical|Schnell, billig, zerbrechlich
rebel4x4|Bringt Männer schnell ans Ziel
art|Beschießt verdeckte Ziele
aa|Holt Flugzeuge vom Himmel
heli|Jagt Panzer aus der Luft
uh60|Fliegt Männer über alles hinweg
hind|Kämpft und trägt acht Mann
landdrone|Fährt unter Panzer und sprengt
radar_truck|Bringt Karte und Hilfe von außen
digger|Gräbt Gräben, errichtet Gebäude
lorry|Bringt den Nachschub
ammo|Füllt alle ringsum auf
ambulance|Bringt Verwundete ins Zelt
bridgelayer|Legt Brücken über Wasser
utility|Zieht Geschütze, stört Drohnen
#ord
keepit|Behalten {n} %
scope|Zielfernrohr
sight|Zieloptik
man|Mann führen
scope.tip|Sieh durch sein Zielfernrohr und schieß selbst. Das Rad vergrößert, Umschalt hält die Luft an, Esc geht zurück. Die anderen kämpfen weiter.
sight.tip|Ziel selbst durch die Optik des Richtschützen. Klick schießt, das Rad vergrößert, Esc geht zurück.
man.tip|Du bist dieser eine Mann: W A S D gehen, die Maus zielt, Klick schießt. Esc gibt ihn zurück.
auto|Automatik
crouch|Knien
prone|Liegen
attack|Vorgehen
secure|Sichern
securearea|Gebiet sichern
bound|Sprünge
stop|Halt
clear|Haus räumen
breach|Wand sprengen
retreat|Rückzug
fly|Selbst fliegen
drone|Drohne
hunt|Allein jagen
bombard|Feuerauftrag
smoke|Rauch
freefire|Feuer frei
holdfire|Feuer halten
mixed|Gemischt
split|Teilen
alone|Abtrennen
watch|Folgen
merge|Vereinen
disband|Entlassen
scrap|Zurückgeben
direct|Selbst zielen
shell|Beschießen
vsmoke|Nebelwand
leaf|Tarnen
flares|Täuschkörper
unload|Absitzen
trench|Graben ziehen
norally|Kein Sammelpunkt
pulldown|Abreißen
sure|Nochmal: +{n}
sure0|Nochmal drücken
again|Nochmal drücken
launch|Starten
launch.tip|Klick das Ziel an. Jeder hört die Sirenen, zwanzig Sekunden später schlägt sie ein.
assault|Stürmen
grenade|Granate
rocket|Rakete
fire|Feuerauftrag
dig|Eingraben
ambush|Hinterhalt
auto.tip|Sie wählen die Haltung selbst: rennen, wenn es ruhig ist, knien an Deckung, liegen, wenn es heiß wird.
crouch.tip|Knien: ruhigere Hand, halb so leicht zu treffen, langsamer.
prone.tip|Flach liegen: am schwersten zu treffen und zu sehen, am langsamsten, kein Schuss über Mauern.
attack.tip|Vorgehen und anhalten, um alles zu bekämpfen, was sich zeigt.
secure.tip|Den Ort nehmen, dann verteilen und nach allen Seiten sichern.
bound.tip|Eine Gruppe deckt, die andere läuft, immer im Wechsel.
stop.tip|Alle Befehle vergessen und genau hier halten.
clear.tip|Klick ein Haus an: erst Granaten, dann Stockwerk für Stockwerk bis zum Dach.
breach.tip|Klick eine Wand an: Eine Ladung oder Rakete öffnet den Weg hinein.
retreat.tip|Erst Rauch, dann abwechselnd zurück mit dem Gesicht zum Gegner. Zweimal gedrückt: ganz zurück bis zur nächsten Basis.
fly.tip|Übernimm eine Drohne. W A S D oder die Maus steuert, ein Klick stürzt, Esc gibt sie zurück.
drone.tip|Klick ein Ziel oder einen Ort an. Der Bediener fliegt sie hin.
auto_.tip|An: Bereite Drohnen starten von selbst auf alles, was in Reichweite gesehen wird.
hunt.tip|An: Bereite Drohnen starten von selbst auf alles, was in Reichweite gesehen wird.
fire.tip|Klick einen Ort im Ring an: Die Rohre beschießen ihn, bis du Halt sagst.
shell.tip|Klick einen Ort an: Das Geschütz beschießt den Boden dort, gesehen oder nicht.
smoke.tip|Klick einen Ort an: Dort steigt eine Rauchwand auf.
hold.tip|Feuer frei: Sie schießen auf alles, was sie sehen. Feuer halten: Niemand schießt, bevor er beschossen wird, gut für einen Hinterhalt. Ein Klick schaltet um.
split.tip|Teilt den Trupp in zwei Hälften.
alone.tip|Die gewählten Männer werden ein eigener Trupp.
watch.tip|Mit der Sicht folgen.
merge.tip|Ein Trupp aus allen gewählten, bis zu vierzehn Mann.
disband.tip|Schickt sie heim. Jeder Mann wird wieder Rekrut. Zweimal drücken.
direct.tip|Du zielst: Die Kanone folgt der Maus, ein Klick schießt.
vsmoke.tip|Eine Rauchwand vor der Wanne, Zeit zu verschwinden.
leaf.tip|Zweige schneiden und festbinden: zwölf Sekunden, Bäume oder Büsche im Umkreis von 40 m. Im Stand fällt es dann erst aus viel kürzerer Entfernung auf, bis es schießt.
flares.tip|Heiße Köder gegen Raketen, die schon unterwegs sind.
unload.tip|Alle steigen auf der sicheren Seite aus.
trench.tip|Zieh eine Linie auf dem Boden, sie wird aufgegraben.
norally.tip|Neue Männer warten wieder vor der Tür.
pull.tip|Der halbe Preis kommt zurück, bei Schäden weniger. Noch ein Druck, und es bleibt stehen.
pulldown.tip|Der halbe Preis kommt zurück, bei Schäden weniger. Noch ein Druck, und es bleibt stehen.
ambush.tip|Feuer halten und unten bleiben, bis der Gegner nah ist.
share.tip|Auch deine Mitspieler dürfen sie führen.
#do
move|Unterwegs
bound|Feuer und Bewegung
man|Besetzt den Posten
garrison|Rückt ein
tunnel|In den Tunnel
dig|Gräbt
work|Baut
repair|Repariert
heal|Zum Sanitätszelt
revive|Hilft Verwundeten
tend|Verbindet erst den Verwundeten
rearm|Holt Munition
pulldown|Reißt ab
mount|Steigt ein
board|Steigt ein
hold|In Stellung
#state
bad|Schwer getroffen
incover|In Deckung
inhouse|Im Haus
intrench|Im Graben
pin|Niedergehalten
go|Unterwegs
set|In Stellung
idle|Wartet
arm|Lädt
engine|Motor tot
track|Kette ab
rearm|Holt Munition
fix|In Reparatur
leaf|Schneidet Zweige
fight|Feindkontakt
build|Baut
home|Bereit
#nofire
range|Zu weit
line|Kein Schussfeld
armour|Panzerung zu dick
load|Lädt
wait|Wartet auf Schuss
ammo|Keine Munition
hold|Hält Feuer
arc|Dreht nicht so weit
low|Rohr zu hoch
moving|Muss erst halten
crew|Keine Besatzung
nogun|Keine Waffe
min|Zu nah
#rank
0|Soldat
1|Gefreiter
2|Unteroffizier
3|Feldwebel
#rk
0|SDT
1|GEF
2|UFZ
3|FW
v0|Neu
v1|Erprobt
v2|Hart
v3|Ass
#job
driver|Fahrer
gunner|Richtschütze
commander|Kommandant
loader|Ladeschütze
pilot|Pilot
digging|Gräbt
driving|Unterwegs
waiting|Wartet auf Arbeit
loaded|Beladen, auf dem Heimweg
fetch|Holt eine Ladung
resup|Gibt Munition aus
bridge|Brücke an Bord
nobridge|Brücke liegt
radar|Radar dreht
#house
look|Stockwerk
c|K
r|D
cellar|Keller
roof|Dach
floor|Stock {n}
send|Rechtsklick schickt den Trupp dorthin
any|Haus
floors|Stockwerke
men|Männer drinnen
posts|Fenster und Türen
tip|Rechtsklick mit einem Trupp: einziehen. Eine Zahl zeigt diesen Stock.
house_small|Kleines Haus
house|Haus
farmhouse|Bauernhaus
barn|Scheune
shed|Schuppen
dacha|Sommerhaus
shop|Laden
village_school|Dorfschule
town_hall|Rathaus
church|Kirche
block5|Wohnblock
block9|Hoher Wohnblock
block_tower|Wohnturm
office|Bürohaus
factory_hall|Fabrikhalle
warehouse|Lagerhaus
garage_row|Garagen
pipe_bridge|Rohrbrücke
desert_house|Lehmhaus
desert_villa|Villa
desert_shop|Basarladen
desert_ruin|Ruine
mudhouse_s|Lehmhaus
mudhouse_m|Lehmhaus
mudhouse_l|Hofhaus
waterwheel|Wasserrad
caravanserai|Karawanserei
castle|Burg
citywall|Stadtmauer
citywall_broken|Gebrochene Stadtmauer
hiphouse_s|Dorfhaus
hiphouse_m|Dorfhaus
flathouse|Flachdachhaus
oldtown_hall|Altes Rathaus
clock_tower|Uhrturm
#bar
mines|Minen
wire|Draht
dig|Graben
smoke.tip|Klick eine Stelle im Umkreis von {n} m an. Der Rauch verdeckt {s} Sekunden lang beide Seiten.
grenade.tip|Klick eine Stelle, ein Fenster oder einen Graben im Umkreis von {n} m an.
rocket.tip|Klick ein Fahrzeug, eine Wand oder ein Fenster im Umkreis von {n} m an. Ein Panzer verträgt vorn {tf}, an der Seite {ts}, hinten {tr}.
fire.tip|Klick eine Stelle zwischen {m} und {n} m an. Die Granaten brauchen einige Sekunden.
drone.tip|Klick ein Ziel an. Am stärksten gegen Dach und Heck.
mines.tip|Jedes Stück hat einige Minen. Die eigenen Leute wissen, wo sie liegen.
wire.tip|Hält Leute im Feuer auf. Panzer rollen darüber.
dig.tip|Zieh einen Graben. Ein Bagger schafft so viel wie sieben Mann.
#none
smoke|Kein Rauch mehr
grenade|Keine Granaten mehr
rocket|Keine Raketen mehr
fire|Keine Granaten mehr
drone|Keine Drohne bereit
#form
now|Formation: {name}
auto|Auto
column|Reihe
staggered|Versetzt
wedge|Keil
line|Linie
auto.tip|Sie richten sich nach dem Gelände: Reihe auf Straßen, im Wald und in Gassen, Keil im Freien, Linie, sobald der Gegner nah ist.
column.tip|Einer hinter dem anderen. Kommt durch jede Lücke, aber nur die Ersten treffen gleich auf den Gegner.
staggered.tip|Zwei Reihen links und rechts des Weges. Schnell auf Straßen, Augen nach beiden Seiten.
wedge.tip|Die Spitze vorn, die Flügel dahinter. Für offenes Gelände: Feuer nach vorn und nach beiden Seiten.
line.tip|Alle nebeneinander, jedes Gewehr zeigt nach vorn. Für die letzten Meter vor dem Gegner.
#drill
direct|Frontal
auto|Auto
flank|Flanke
pincer|Zange
line|Schützenlinie
smoke|Rauchwand
trench|Graben räumen
house|Haus räumen
pillbox|Bunker räumen
creep|Anschleichen
breach|Wand sprengen
spread|Verteilen
direct.when|Schwacher Gegner, kurzer Weg
direct.tip|Sprungweise geradeaus, Feuer über die Köpfe der laufenden Gruppe.
auto.when|Im Zweifel: der Truppführer entscheidet
auto.tip|Der Truppführer liest das Gelände und wählt eine der anderen Arten.
flank.when|Gegner eingegraben, Seite offen
flank.tip|Eine Gruppe hält sie nieder, die andere geht herum und trifft die Seite.
pincer.when|Voller Trupp gegen einen Posten
pincer.tip|Zwei Gruppen, zwei Seiten, ein Moment.
line.when|Offenes Gelände, schwache Abwehr
line.tip|Alle in einer Linie, Feuer im Gehen. Für offenes Gelände und schwache Abwehr.
smoke.when|Keine Deckung, Maschinengewehr voraus
smoke.tip|Erst Rauch, dann hindurch, bevor er dünn wird.
trench.when|Gegner sitzt im Graben
trench.tip|Granaten über den Rand, hineinspringen, vom Ende her aufrollen.
house.when|Gegner sitzt im Haus
house.tip|Feuer in die Fenster, an der Tür sammeln, Stockwerk für Stockwerk.
pillbox.when|Gegner sitzt im Bunker
pillbox.tip|Die Scharten mit Rauch blenden, aus dem toten Winkel kommen, Ladung oder Rakete.
creep.when|Sie haben euch nicht bemerkt
creep.tip|Tief und langsam, kein Schuss, bis sie nah sind.
breach.when|Türen bewacht, Wände dünn
breach.tip|Nicht durch die Tür: Wand öffnen und dort hinein.
spread.when|Mörser oder Geschütze treffen euch
spread.tip|Weite Abstände zwischen den Männern. Für Gelände unter Mörsern und Geschützen.
#step
close|Kommt näher
win|Am Fenster: niederhalten
door|Sprung zur Tür
stack|An der Tür: bereit
floor|Stock {n}: Kampf
search|Stock {n}: Suche
jump|In den Graben
along|Rollt auf
rush|Sturm
peek|An der Tür: hineinsehen
nade|Granate hinein
smoke|Rauch
flank|Geht herum
pin|Hält sie nieder
charge|Bringt Ladung an
roof|Unter der Dachluke
done|Gesichert
left|Noch {n} Gegner dort
plan|Liest das Gelände
#trench
fire|Schützengraben
comm|Verbindungsgraben
sap|Schmaler Graben
pit|Schützen\u00adloch
dugout|Unterstand
tank|Panzer\u00adgraben
fire.tip|Brusttief mit Tritt zum Schießen. Zwei Mann alle vier Meter.
comm.tip|Tiefer, ohne Tritt: Hier geht man ungesehen zwischen den Linien.
sap.tip|Schmal und schnell. Unter Feuer nach vorn zu graben.
pit.tip|Ein rundes Loch für vier Gewehre, ein MG oder einen Mörser. Ein Klick gräbt eines.
dugout.tip|Überdachter Raum in der Grabenwand. Granaten erreichen die Männer darin nicht.
tank.tip|Fünf Meter breit: Panzer bleiben darin stecken. Die Erde liegt auf deiner Seite. Ein kurzer Strich ergibt eine Stellung für einen eigenen Panzer: Nur der Turm schaut heraus.
facing|Front
facing.tip|Seite, von der der Gegner kommt: Tritt und Brustwehr zeigen dorthin. Klick dreht sie um.
undo|Zurück
undo.tip|Nimmt das letzte Stück zurück.
digger|Bagger
squad|Trupp
room|Platz für
how|Drücken und ziehen oder von Punkt zu Punkt klicken. Mausrad mit R wechselt das Muster.
how1|Klick, wo es sein soll.
#ttype
fire|Kampf
comm|Weg
sap|Schmal
pit|Loch
dugout|Unterstand
tank|Panzer
#shape
line|Frei
zigzag|Zickzack
sawtooth|Sägezahn
square|Eckig
snake|Schlange
ring|Ring
straight|Gerade
bays|Buchten
line.tip|Folgt genau deiner Hand.
zigzag.tip|Das Übliche: Keine Druckwelle und kein Feuerstoß reicht weiter als ein Stück.
sawtooth.tip|Lange Seiten zum Gegner, kurze Stufen zurück. Die meisten Gewehre auf einer Front.
square.tip|Harte Ecken, am besten gegen Splitter, am längsten zu graben.
snake.tip|Weiche Bögen, schnell zu durchlaufen, etwas weniger Schutz.
ring.tip|Stellung rundum. Ziehen bestimmt die Größe.
straight.tip|Kürzester Weg von A nach B. Eine Granate räumt alles.
bays.tip|Kampfbuchten mit Erdwällen dazwischen.
#direct
how|Maus zielt, Klick schießt, Umschalt: MG, Rechtsklick fährt
end|Zurück zur Besatzung
ready|Geladen
#jet
missiles|Raketen
guns|Kanonenlauf
missiles.tip|Zwei Raketen auf das Schlimmste im Ring.
guns.tip|Kanone entlang einer Linie. Klick die Mitte an, dann die Richtung.
#pull
end|Fertig
how|Klick deine Gebäude an. Ein zweiter Klick auf ein markiertes reißt es ab
marked|{n} markiert, {r} Nachschub kommen zurück
#chip
men|Im Feld
men.tip|Deine Männer auf dem Schlachtfeld, alle, die laufen können. Klick wählt sie alle 
radio|Funkprotokoll
hq|Führung
radio.tip|Klick: was im Funk gesagt wurde und was geschah 
log|Im Funk
strike.tip|Klick, dann das Ziel anklicken
airstrike|Luftschlag
nuke|Atomschlag
barrage|Sperrfeuer
napalm|Napalm
jdam|Lenkbombe
supply|Abwurf
none|Kein Schlag bereit. Kauf einen unter Fahrzeuge
#chat
hint|Enter sendet, Tab wechselt die Empfänger
all|Alle
team|Seite
#al
flagOurs|Flagge {f} gehört uns
flagOurs2|Grabt euch ein, bevor sie wiederkommen
flagLost|Flagge {f} ist verloren
flagLost2|Wir bluten, solange sie mehr halten
flagFight|Gegner an Flagge {f}
flagFight2|Sie fällt in weniger als vierzig Sekunden
baseHit|{name} unter Feuer
baseHit1|Wird beschossen
baseHit2|Schwerer Schaden
baseLost|{name} zerstört
hqLost2|Du kannst ein neues bauen: Die Karte liegt bei den Basen
gaveOwn|Seine Männer sind noch da: Du kannst sie jetzt führen
gaveFoe|Ein Gegner weniger
noBase|Ohne Basis kommt kein Nachschub mehr. Bau eine neue: Die Karten liegen bei den Basen
aid|Deine Armee hilft dir aus
aid1|Ein Bagger kommt auf der Straße, umsonst. Setz eine vorgeschobene Basis auf sicheren Boden, dann legt er los
aid2|{n} Nachschub für eine neue vorgeschobene Basis
foeBase|Gegnerische Basis zerstört
tollUs|Das kostet uns {n} Tickets
tollFoe|Das kostet sie {n} Tickets
cap|{name} wird eingenommen
cap2|Gegner sind darin
taken|{name} wurde uns genommen
strike|Einschlag droht
strike2|{name}: runter von der markierten Fläche
wave|Welle {n} kommt
charge|Ladung läuft bei {f}
charge1|Haltet sie davon fern
charge2|Lauft hin und entschärft sie
roundWon|Runde {n} gehört uns
roundLost|Runde {n} ist verloren
#ln
pulled|{name} abgerissen, +{n}
pulled0|{name} abgerissen
foePulled|Der Gegner reißt ab: {name}
unplan|{name} gestrichen, +{n}
flagFoe|Der Gegner nahm Flagge {f}
strikeReady|{name} ist abrufbereit
ready|{name} meldet sich zum Dienst
built|{name} fertig
lost|Verloren: {name}
foeLost|Zerstört: {name}
taken|Wir haben {name} genommen
squadLost|Niemand übrig von {name}
jetLost|{name} abgeschossen
jetReady|{name} wieder bereit
jetBack|{name} auf dem Heimweg
ping|{name}: {what}
out|{name} ist ausgeschieden
men|{n} Mann
man|1 Mann
miss|nichts getroffen
hurt|{name} beschädigt
fire|{name} unter Feuer
rank|{name} ist jetzt {rank}
drone_hit|Drohne hat getroffen
drone_lost|Drohne verloren
drone_down|Drohne abgeschossen
waveNext|Welle {n}:
waveOver|Welle {n} ist geschlagen
noBridge|Ihr Brückenpanzer ist weg
crossing|Ihre Brücke liegt über dem Wasser
charge_take|Wir tragen die Ladung
charge_drop|Die Ladung liegt am Boden
charge_disarm|Jemand entschärft die Ladung
charge_safe|Die Ladung ist entschärft
charge_blast|Das Ziel ist zerstört
relief|Verstärkung in {t} s
reliefHere|Die Verstärkung ist da
reserve|{name} ist unterwegs
gone|{name} ist gegangen
goneAi|{name} ist gegangen, der Computer führt seine Männer
goneShare|{name} ist gegangen, seine Männer hören auf dich
back|{name} ist zurück
took|{name} übernimmt eine Armee des Computers
tookg|{name} übernimmt von {g}
yours|Diese Männer führst jetzt du. Bisher hat sie der Computer geführt
gaveup|{name} hat aufgegeben
vote.asked|{name} will diese Schlacht aufgeben
vote.failed|Unsere Seite kämpft weiter
vote.passed|Unsere Seite gibt diese Schlacht auf
#ping
look|seht hierher
attack|greift hier an
defend|haltet das
danger|Gefahr
help|braucht Hilfe
ok|ist unterwegs
no|hat dafür gerade zu wenig Leute
#net
lost|Du bist aus einer Schlacht geflogen
wait|Warten auf {name}
none.s|Diese Ausgabe hat keine Verbindung zu anderen Rechnern.
none.t|Mit Freunden spielen geht mit einer eigenen Kopie
none|Dieser Browser gibt der Seite keinen Weg zu anderen Rechnern. Mit einem eigenen Server geht es überall.
how.1|Lade den Quelltext von OpenFilade und öffne seinen Ordner in einem Terminal.
how.2|Führe <code>npm install</code> aus, dann <code>npm run relay</code>.
how.3|Öffne die Adresse, die er ausgibt, und gib deinen Freunden dieselbe. Wer sie öffnet, trifft die anderen auf dieser Seite.
source|Quelltext laden
none.ai|Stattdessen neben dem Computer kämpfen
connecting|Frage den Server nach offenen Partien
state.off|Nicht verbunden
state.connecting|Verbinde
state.on|Verbunden mit {where}
state.failed|Keine Verbindung
why.server|Der Server antwortet nicht. Vielleicht ist er aus oder deine Leitung gestört.
why.blocked|Diese Seite darf keine Verbindung zum Server öffnen.
why.old|Der Server spricht eine neuere Version des Spiels. Lade die Seite neu.
retry|Nochmal versuchen
update|Version {v} ist da. Lade die Seite neu.
ping|Antwortet nach {n} Millisekunden
ms|{n} ms
no.full|Jeder Platz dieser Partie ist besetzt.
no.over|Diese Schlacht ist vorbei.
no.pass|Das ist nicht das Passwort.
no.blocked|Der Gastgeber lässt dich nicht hinein.
no.older|Diese Partie läuft mit einer älteren Version als deiner. Der Gastgeber muss erneuern.
no.newer|Diese Partie läuft mit einer neueren Version als deiner. Lade die Seite neu.
no.other|Diese Partie läuft mit einer anderen Version als deiner. Ladet beide die Seite neu.
no.gone|Eine Partie mit diesem Code gibt es nicht mehr.
no.two|Mehrere Partien haben diesen Code: {who}. Such dir deine in der Liste aus.
no.server|Der Server antwortet nicht.
left.kick|Der Gastgeber hat dich weggeschickt.
left.early|Du hast vor der dritten Minute aufgegeben. Ein General führt jetzt deine Männer, und in deinem Buch steht, dass du weggelaufen bist.
left.closed|Der Gastgeber hat die Partie geschlossen.
left.lost|Die Verbindung zur Partie ist abgerissen.
lost.d|{place} geht ohne dich weiter. Dein Platz bleibt noch {t} frei.
rejoin|Zurück hinein
forget|Lass es gut sein
foul.t|In dieser Schlacht geht es nicht ehrlich zu
foul.name|Die Seite von {name} gibt Befehle in deinem Namen weiter, die nicht von dir sind.
foul.less|Die Seite von {name} hält Befehle von dir zurück.
foul.many|Die Seite von {name} lässt jemanden mehr Befehle geben, als die Regeln erlauben.
foul.sign|Deine Seite unterschreibt diese Schlacht nicht.
foul.who|dem Gastgeber
foul.leave|Schlacht verlassen
foul.block|Verlassen und sperren
foul.stay|Bleiben
sys.join|{name} ist da
sys.leave|{name} ist gegangen
sys.kick|{name} wurde weggeschickt
sys.host|{name} ist jetzt Gastgeber
sys.rules|{name} hat die Regeln geändert
down|Verbindung weg, neuer Versuch läuft
who.server|Verbunden. Mitspielen kann jeder, der {where} öffnet.
who.room|Verbunden. Mitspielen kann jeder, der diese Seite öffnen kann und angemeldet ist.
here.n|{n} andere sind gerade hier.
here.1|Ein anderer ist gerade hier.
here.0|Sonst ist noch niemand hier.
state.shut|Nicht angemeldet oder nicht eingelassen
room.t|Die anderen sehen dich hier nicht
room|Auf dieser Seite spielt zusammen, wer angemeldet ist und Zugang zu ihr hat. Melde dich an und lade die Seite neu. Bist du schon angemeldet, dann bitte den Besitzer der Seite, sie für dich freizugeben.
joining|Klopfe an
slow.seek|Unter diesem Code ist noch kein Spiel offen. Suche weiter.
slow.host|Der Rechner des Gastgebers lässt sich Zeit. Klopfe weiter an.
connecting.r|Schaue, wer da ist
why.room|Die anderen sehen dich hier nicht.
no.host|Der Gastgeber antwortet nicht. Vielleicht ist er gerade gegangen.
who.direct|Von Browser zu Browser: Wer eine Einladung von dir bekommt, kann mitspielen.
wait.left|in {t} übernimmt ein General
wait.lost|Warten auf {name}, die Verbindung ist gerissen
wait.join|Warten auf {name}, gleich wieder da
wait.slow|Warten auf {name}, der Rechner kommt nicht nach
wait.me|Dein Rechner hängt hinterher, die anderen warten auf ihn
wait.host|Warten auf den Rechner von {name}, über ihn läuft die Schlacht
wait.hub|Warten auf den Rechner, über den die Schlacht läuft
wait.drift|Warten auf {name}, die Schlacht wird neu geholt
left.gone|Dieses Spiel gibt es nicht mehr.
left.over|Diese Schlacht ist inzwischen zu Ende.
left.drift|Dein Rechner hat diese Schlacht immer wieder anders ausgerechnet als die anderen. Lade die Seite neu und spiel möglichst im gleichen Browser wie sie.
drift.t|Noch einmal von den anderen
drift|Dein Rechner hatte diese Schlacht anders ausgerechnet als die anderen. Er bekommt sie so, wie sie bei ihnen steht, und von da geht es weiter.
late.t|Du bekommst eine Armee
late|Diese Schlacht läuft schon. Bis jetzt hat ein General des Computers diese Männer geführt, und er macht weiter, bis du aufgeholt hast. Dann hören sie auf dich.
watch.t|Du siehst zu
watch|Diese Schlacht läuft schon, alle Seiten sind vergeben. Du siehst alles und kannst mitreden, aber du gibst keine Befehle.
who.free|Verbunden. Mitspielen kann jeder, der das Spiel offen hat, auf der ganzen Welt.
why.meet|Keiner der öffentlichen Treffpunkte antwortet. Vielleicht ist deine Verbindung weg, oder dieses Netz lässt niemanden durch. Mit Codes, die ihr euch gegenseitig schickt, geht es auch ohne sie.
codes|Mit Codes spielen
first.t|Online gehen
first|Dein Browser findet andere Spieler über öffentliche Treffpunkte: freie Server, die nicht uns gehören. Ein paar weitere zeigen ihm den Weg aus deinem Netz in ihres. Die Gefechte laufen dann direkt zwischen euren Rechnern. Wer mit dir spielt, kann deshalb deine Internetadresse sehen, und diese Server auch. Was du in der Halle schreibst, kann jeder lesen.
first.yes|Online gehen
first.no|Jetzt nicht
#wave
who|Wer da kommt
wave|Welle
start|Starten
start.tip|Nicht auf die Uhr warten. Der Nachschub für den Rest der Pause wird sofort gezahlt.
look|Von hier kommen sie. Klick: dorthin sehen
next|Vorbereiten
now|Haltet die Basis
in|in
alive|übrig
probe|ein Spähtrupp tastet sich vor
mixed|Infanterie mit leichten Fahrzeugen
armour|Panzer und Mörser
storm|Infanterie in Massen
guns|erst Artillerie
drones|Drohnen und Stoßtrupps
air|Hubschrauber
iron|nur Panzer
heavy|schwere Raketen
all|alles auf einmal
more|und von hier an stärker
then|nächste in
#sand
ai|Computerspieler
units|Einheiten setzen
place|Klick: absetzen. Ziehen: Dorthin blicken sie
wipe|Entfernen
wipe.tip|Nimmt alles im Ring weg. Mausrad: Größe des Rings.
wipe2|Alles im Ring verschwindet
heal|Heilen
heal.tip|Macht die ausgewählten Einheiten wieder heil.
now|Du führst jetzt {side}
rests|Abgeschaltet. Seine Männer verteidigen sich nur
nobody|Niemand führt diese Seite
thinks|Blickt über das Feld
thinks2|Denkt nach
level|Stärke
number|Anzahl
vet|Rang
alone|Sonst ist niemand auf diesem Feld.
spot|die nächste Stelle
orders|Befehl
attack|Angreifen
attack.tip|Sie gehen auf die nächste Einheit, Basis oder Flagge der anderen los, dann auf die übernächste.
hold|Verteidigen
hold.tip|Sie bleiben in der Nähe: Trupps besetzen die Häuser ringsum und kommen zurück, wenn sie vertrieben wurden.
stand|Stehen
stand.tip|Sie bleiben, wo sie sind, und schießen nur zurück.
own.tip|Diese Seite führst du selbst.
led.tip|Ein General führt diese Seite. Schalte ihn zuerst im Feld der Computerspieler aus.
#reserve
reserve|Reserve
empty|Leer
call|Rufen
#gear
nades|Granaten
smokes|Rauch
drones|Drohnen
vsmoke|Nebelwerfer
leaf|Zweige
flares|Täuschkörper
c4|Ladungen
#stat
men|Männer
fire|Feuerkraft
range|Reichweite
plate|Verträgt Raketen
plateV|{a} vorn, {c} hinten
tank|Gegen Panzer
tankV|{n} Treffer
tankV1|1 Treffer
sight|Sicht
time|Zeit
hp|Festigkeit
speed|Tempo
seats|Plätze
posts|Posten
tdepth|Tiefe
twidth|Breite
ttime|Bagger, 10 m
delay|Kommt nach
line|Preis je Stück, Linie ziehen
#rel
from|Du übernimmst von {g}
yours|Diese Armee gehört jetzt dir
sep|, 
with|mit {n}
more|{n} weiteren
go.hq|Zum Hauptquartier
go.base|Zur Basis
go.men|Zu meinen Männern
ok|Verstanden
#out
gave|Du hast aufgegeben
lost|Deine Seite ist geschlagen
t|Die anderen kämpfen weiter. Ab jetzt siehst du nur noch zu.
free|Wer jetzt geht, verliert nichts mehr.
stay|Weiter zusehen
war|Zur Front
menu|Hauptmenü
#vote
who|{name} will diese Schlacht aufgeben
mine|Du hast deine Seite gefragt, ob sie aufgibt
sum|{a} von {n} dafür, {m} nötig
stop1|Ein Nein, und wir kämpfen weiter
stop|{n} Nein, und wir kämpfen weiter
none|Eine Stimme hast du erst nach drei Minuten
yes|Aufgeben
no|Weiterkämpfen
#sb
player|Spieler
kills|Abschüsse
lost|Verluste
veh|Fahrzeuge
bases|Basen
supply|Nachschub
ping|Verzug
us|Unsere Seite
them|Gegner
flag|Flagge
flags|Flaggen
out|raus
bot|KI
doing|Jetzt
at|bei {p}
fights|kämpft bei {p}
fight|im Gefecht
goes|nach {p}
moves|unterwegs
home|an der Basis
none|keiner mehr da
men|Leute
person|Mensch
people|Menschen
#tag
tbarracks|Kaserne
aidpost|Sani
#note
seats|{n} von {m} finden Platz, der Rest wartet daneben
noroute|Dorthin kommt niemand
cutoff|{n} von ihnen kommen nicht hin
poor|Nicht genug Nachschub
men|Nicht genug Rekruten
cap|Armee ist voll
nothing|Dort gibt es nichts zu tun
tied|Gräben am Vorposten bleiben
nosource|Keine Munition in Reichweite
outpostdry|Der Vorposten hat keine Munition mehr
basedry|Die Basis hat keine Munition mehr
notent|Kein Sanitätszelt in der Nähe
healthy|Niemand ist verletzt
noammo|Keine Munition
near|Zu nah
far|Außer Reichweite
vempty|Fahrzeug steht leer
notow|Lässt sich nicht ziehen
nolanding|Kein Platz zum Landen
noentry|Kein Weg hinein
captured|Übernommen
vlost|Fahrzeug verloren
taken|Vom Gegner genommen
supplydrop|Nachschubkiste gelandet: {n} für den, der zuerst dort ist
soldiers|Das ist Arbeit für Soldaten
nodigger|Niemand kann das bauen. Bilde im Hauptquartier einen Bagger aus
scrapfire|Brennt: Besatzung steigt aus
notyet|Gerade nicht möglich
notools|Braucht Pioniere mit Werkzeug
nosmoke|Kein Rauch mehr
nopad|Kein Landeplatz frei
nolink|Muss an Tunnel oder Einstieg grenzen
nodrone|Keine Drohne bereit
nocrates|Zu wenig Vorrat in der Basis
nocargo|Nichts zum Ausladen
nobridge|Keine Brücke an Bord
nobase|Keine Basis mehr
nobank|Hier ist kein festes Ufer
need|Zuerst wird etwas anderes gebraucht
lorrystuck|Ein Lkw findet keinen Weg
lastbase|Deine letzte Basis bleibt
gift|{n} Nachschub von einem Mitspieler
full|Voll
dronedone|Das Ziel der Drohne ist weg
driver|Fahrer getroffen, der Nächste übernimmt
cratetaken|Der Gegner nahm die Nachschubkiste: {n}
cavein|Tunnel eingestürzt
cant|Mit dem geht das nicht
block|Etwas steht im Weg
baseempty|Die Basis hat keine Drohnen mehr
auto|Fährt von selbst
track|Kette abgeschossen
engine|Motor getroffen
dronefar|Zu weit für die Drohne
dronebusy|Der Bediener fliegt schon
noline|Kein freies Schussfeld
line|Kein freies Schussfeld
nogap|Hier gibt es nichts zu überbrücken
noleaf|Keine Bäume oder Büsche in der Nähe
leaffull|Schon getarnt
widegap|Zu breit für die Brücke
whole|Nichts ist kaputt
limit|Grenze erreicht
routed|Gebrochen: weicht zurück
prisoner|Gefangener gemacht
captured_men|Einige unserer Männer haben aufgegeben
talks|Ein Gefangener hat geredet. Jetzt auf der Karte:
freed|Unsere Gefangenen sind wieder frei
turned|Gefangene, die jetzt für uns kämpfen: {n}
defected|Gefangene von uns, die jetzt für den Feind kämpfen: {n}
sinking|Geht unter
armour|Kommt nicht durch diese Panzerung
range|Außer Reichweite
edge|Außerhalb der Karte
water|Wasser
base|Braucht eine Basis
rock|Harter Fels
hatch|Beginn an einem Einstieg
busy|Ist beschäftigt
rev_edge|Am Kartenrand gehalten
rev_water|Am Wasser gehalten
rev_house|An einem Haus gehalten
rev_wreck|An einem Wrack gehalten
rev_trench|An einem Graben gehalten
rev_block|Etwas steht im Weg
bridge_west|Ein Brückenpanzer kommt von Westen
bridge_east|Ein Brückenpanzer kommt von Osten
bridge_north|Ein Brückenpanzer kommt von Norden
bridge_south|Ein Brückenpanzer kommt von Süden
bridge|Ein Brückenpanzer kommt
stalled|Angriff bleibt liegen, zu viele Verluste
tend|Dort liegt ein Verwundeter: Er wird erst verbunden. Derselbe Befehl noch einmal schickt sie sofort los
nocharge|Keine Ladung und keine Rakete für die Wand
#why
men|Nicht genug Rekruten
cap|Armee ist voll
base|Braucht eine Basis
rock|Harter Fels
hatch|Beginn an einem Einstieg
nolink|Muss an Tunnel oder Einstieg grenzen
under|Darunter läuft ein Tunnel
cool|Noch nicht bereit
done|Schon erledigt
deep|Zu tief
wall|Braucht eine Grabenwand
join|Endet zu weit vom Graben
far|Zu weit von einer Basis
near|Zu nah an einer Basis
block|Etwas ist im Weg
notrench|Muss an einem Graben beginnen
blocked|Etwas ist im Weg
steep|Zu steil
water|Wasser
road|Straßen bleiben frei
edge|Außerhalb der Karte
enemy|Feindliches Gelände
poor|Zu wenig Nachschub
supply|Zu wenig Nachschub
need|Vorher wird etwas anderes gebraucht
limit|Grenze erreicht
house|Hier steht ein Haus
trench|Hier verläuft ein Graben
short|Zu kurz
long|Zu lang
fog|Außer Sicht
range|Außer Reichweite
unit|Hier stehen Einheiten
notyet|Hier nicht möglich
load|Lädt
loading|Lädt
los|Keine freie Linie
line|Keine freie Linie
noline|Keine freie Linie
outrange|Außer Reichweite
min|Zu nah
ammo|Keine Munition
empty|Keine Munition
crew|Niemand am Geschütz
armor|Kann dieser Panzerung nichts anhaben
armour|Kann dieser Panzerung nichts anhaben
turn|Turm dreht sich
low|So tief geht das Rohr nicht
moving|Muss dafür stehen
nogun|Kein Geschütz zum Zielen
#help
pinned|Festgenagelt
scope|Selbst schießen
scope.tx|Er sieht weiter als dein Bild. [scope] setzt dein Auge hinter sein Zielfernrohr: Das Rad vergrößert, Umschalt hält das Kreuz ruhig, ein Klick schießt.
man|Ein einzelner Mann
man.tx|[man] macht dich zu einem Soldaten dieses Trupps. W A S D gehen, die Maus zielt, ein Klick schießt. Esc gibt ihn zurück.
pinned.tx|Kugeln halten ihre Köpfe unten: Sie schießen und bewegen sich kaum noch. Rechtsklick auf eine Hecke oder Mauer, sie kriechen dahinter. Eigenes Feuer oder Rauch gibt ihnen Luft.
contest|Flagge umkämpft
contest.tx|Beide Seiten stehen im Ring, also gewinnt sie niemand. Vertreib den letzten Gegner, dann füllt sich deine Farbe weiter.
ammo|Munition am Ende
ammo.tx|Sie haben kaum noch ein Magazin. Bring sie zu einer Basis, einem Vorposten oder einem Munitionswagen: Dort füllen sie von selbst auf.
move|Befehle
move.tx|Rechtsklick schickt sie hin. Halten und ziehen sagt, wohin sie blicken. Umschalt hängt den nächsten Weg an.
select|Auswahl
select.tx|Klick das Zeichen über einem Trupp an oder seine Kachel oben links; ein Klick auf einen Mann nimmt nur ihn. Zieh einen Rahmen für mehrere. [army] nimmt alle.
wave|Vor der Welle
wave.tx|Pfeile zeigen, woher sie kommen. Grab, spann Draht und leg Minen auf dieser Seite, oder drück STARTEN, wenn du bereit bist.
base|Erste Basis
base.tx|Öffne die Basen mit [tab1], nimm die Feldbasis und setz sie auf freies Gelände. Dein Bagger baut sie.
lorry|Nachschub
lorry.tx|Es kommt nichts herein. Kauf einen Nachschub-Lkw: Er pendelt von selbst zwischen Kartenrand und Basis.
barracks|Kaserne
barracks.tx|Kasernen bilden Trupps aus. Setz sie nah an eine Basis, dann öffne die Infanterie mit [tab3].
drill|Sturmarten
drill.tx|Die Reihe unten sagt, wie sie stürmen. AUTO überlässt es dem Führer. Wähl eine, dann klick das Ziel an.
wounded|Verwundete
wounded.tx|Ein Mann mit rotem Balken verblutet. Ein Kamerad braucht elf Sekunden bei ihm, ein Sanitäter vier. Gib ihnen Rauch.
flag|Flaggen
flag.tx|Steh vierzig Sekunden in einem Ring. Die Seite mit weniger Flaggen verliert alle {bleed} Sekunden ein Ticket, und jeder Gefallene kostet eines.
trench|Gräben
trench.tx|Zieh eine Linie. Zickzack hält Splitter auf. Bagger und Trupps graben, mehr Hände sind schneller.
drone|Drohnen
drone.tx|Eine Basis in der Nähe gibt alle 15 Sekunden eine Drohne aus, höchstens vier. [drone] schickt eine los, SELBST FLIEGEN setzt dich hinter die Kamera.
tank|Panzer
tank.tx|Er verträgt {tf} Raketen von vorn, {ts} von der Seite, {tr} von hinten. Halt die Nase zum Gegner, weich mit [turn] und Rechtsklick zurück, mit [fire] zielst du selbst.
house|Häuser
house.tx|Rechtsklick auf ein Haus: einziehen. Fenster geben Deckung und weite Sicht. Eine Panzergranate beendet alles.
group|Gruppen
group.tx|Strg und eine Zahl merkt sich die Auswahl. Die Zahl allein holt sie zurück, zweimal fliegt hin.
#game
|OpenFilade
#tagline
|Gräben, Ruinen und die Männer, die sie halten
#me
|Kommandeur
#back
|Zurück
#close
|Schließen
#yes
|Ja
#no
|Nein
#ok
|OK
#cancel
|Abbrechen
#copy
|Kopieren
#copied
|Kopiert
#start
|Start
#next
|Weiter
#licence
|Freie Software unter der GNU GPL 3. Kein Konto, keine Werbung, keine Spur.
#version
|Version {v}
#menu
skirmish|Gefecht
front|Frontlinien
squads|Trupps
sd|Suchen & Zerstören
defend|Verteidigung
sandbox|Freies Feld
tutorial|Tutorial
multi|Mehrspieler
editor|Karteneditor
library|Aufzeichnungen
manual|Handbuch
settings|Optionen
credits|Mitwirkende
resume|Fortsetzen
skirmish.d|Errichte Basen, halte die Flaggen und lass die andere Seite ausbluten. Bis zu zwanzig Kommandeure je Seite.
front.d|Plan den Feldzug auf dem Kartentisch und schlag ihn dann Schlacht für Schlacht.
squads.d|Eine Handvoll ausgesuchter Männer, keine Basis, keine Fabrik im Rücken. Jede Wunde zählt.
sd.d|Eine Seite trägt die Sprengladung, die andere muss sie aufhalten. Danach tauscht ihr die Plätze.
defend.d|Grab dich um dein Hauptquartier ein und halte stand, während Welle auf Welle anrollt.
sandbox.d|Nachschub ohne Ende und keine Wertung. Stell hin, was du willst, und sieh, was passiert.
tutorial.d|Sechs kurze Lektionen, vom Bewegen der Sicht bis zum gestoppten Panzerangriff.
multi.d|Öffne einen Raum, gib seinen Code weiter und kämpf gegen Freunde oder Fremde.
editor.d|Forme dein eigenes Schlachtfeld und spiel darauf.
library.d|Sieh dir eine alte Schlacht noch einmal an, von jeder Seite und in jedem Tempo.
manual.d|Wie dieser Krieg funktioniert, und eine Seite für jede Einheit, Waffe und jedes Bauwerk.
settings.d|Bild, Ton, Tasten und Hausregeln.
credits.d|Wer das gemacht hat, und die freien Werke darin.
resume.d|Zurück zu {name}, gespeichert {when}.
single|Einzelspieler
single.d|Das Tutorial, sieben Arten, gegen den Computer zu kämpfen, deine Spielstände und ein Leistungstest.
saves|Spielstände
bench|Leistungstest
full|Vollbild
window|Vollbild beenden
full.d|Der ganze Bildschirm für das Schlachtfeld. Esc holt das Fenster zurück.
hint|Maus, Pfeiltasten oder Controller. Esc geht zurück.
tutorial.s|Sechs kurze Lektionen in deinem Tempo
skirmish.s|Basen bauen, Flaggen halten, sie ausbluten lassen
front.s|Ein Feldzug am Kartentisch, Schlacht für Schlacht
defend.s|Eingraben und Welle um Welle aufhalten
squads.s|Wenige ausgesuchte Männer und nichts dahinter
sd.s|Eine Seite bringt die Ladung, die andere hält sie auf
sandbox.s|Alles ist frei, stell es hin, wo du willst
saves.s|Mach weiter, wo du das Feld verlassen hast
bench.s|Findet die Bildeinstellung, die dein Rechner schafft
front.1|Eine Gegend aus Sektoren liegt auf dem Tisch. Jeden Tag greifst du einen an, hältst einen und schickst Nachschub und Reserven, wohin sie gehören.
front.2|Der gewählte Sektor wird zur Schlacht. Was du dort verlierst, fehlt dir an den folgenden Tagen.
front.3|Der Krieg endet, wenn ein Hauptquartier fällt oder eine Armee keinen Willen mehr hat. Du kannst jederzeit gehen und wiederkommen.
saves.1|Jede Schlacht gegen den Computer lässt sich im Pausenmenü speichern, so oft du magst.
saves.2|Das Spiel speichert auch von selbst alle paar Minuten. Wie oft, stellst du in den Optionen ein.
saves.3|Spielstände bleiben auf diesem Rechner. Du kannst einen als Datei mitnehmen.
bench.1|Zwei Computerarmeen schlagen eine Minute lang dieselbe Schlacht, während die Kamera darüber fliegt.
bench.2|Der Test zählt die Bilder pro Sekunde, vor allem in den schlimmsten Momenten.
bench.3|Danach schlägt er eine Qualität vor, ein Klick übernimmt sie.
new|Neu hier? Sechs kurze Lektionen.
#setup
sides|Seiten
rules|Regeln
map|Schlachtfeld
team|Team {n}
you|du
addAi|KI-Kommandeur dazu
dropAi|Entfernen
layout|Besetzung
preset|Vorlage
own|Eigene Regeln
briefing|So wird gewonnen
start|Schlacht beginnen
pickGen|Wer führt hier?
pickGen.h|Jeder General sieht nur, was seine eigenen Männer gesehen haben.
allies|Verteidiger
allies.h|Freunde oder Computergeneräle, die mit dir die Linie halten. Jeder weitere bringt stärkere Wellen.
colour|Farbe
name|Dein Name
pickSide|Seite wählen
group|Kampfgruppe
groupOf|Kampfgruppe, Team {n}
enemy|Angreifer
reset|Standard
lesson|Lektion {n}
minutes|{n} Min
wave|Welle {n}
waves|Was da kommt
layout.h|Kommandeure je Seite. Jeden freien Platz spielt der Computer.
preset.h|Eine fertige Mischung aus Regeln und Gelände. Ändere danach, was du willst.
diff.h|Wie viel Nachschub dieser General bekommt und wie schnell er denkt. 100 % ist ein gleicher Kampf.
colour.h|Farbe dieses Spielers auf der Karte und über seinen Einheiten.
side.h|Klick, um die drei Armeen zu vergleichen.
sum|{what}, {n} Kommandeure, etwa {a} bis {b} Minuten
sum1|{what}, etwa {a} bis {b} Minuten
change|Ändern
edit|Einheiten wählen
computer|Computer
waveOf|Welle {n}: {what}
lessons|Lektionen
#grp
goal|Ziel
eco|Nachschub
rule|Hausregeln
relief|Reserven
charge|Die Ladung
time|Zeiten
free|Freiheiten
#row
goal|Sieg
goal.h|Flaggen und Tickets, oder klassisch: bis die letzte Basis weg ist.
tickets|Tickets
tickets.h|Jeder Gefallene kostet eins, eine Basis fünfundzwanzig. Weniger Flaggen als der Gegner kosten mehr.
limit|Zeitgrenze
limit.h|Ist die Zeit um, gewinnt die Seite mit mehr Tickets.
start|Startnachschub
start.h|Was jeder Kommandeur in der ersten Minute auf Lager hat.
supply|Nachschubrate
supply.h|Wie viel jeder Lkw und jeder Abwurf bringt.
cap|Armeegrenze
cap.h|Wie viele Männer ein Kommandeur im Feld haben darf. Ohne Grenze bremsen ihn nur Nachschub und Rekruten.
fog|Nebel des Krieges
fog.h|Aus: Jeder sieht alles.
minimap|Kleine Karte
minimap.h|Durch ein Forschungszentrum verdient, immer da oder nie.
friendly|Eigenbeschuss
friendly.h|Aus: Eigene Granaten verschonen eigene Männer.
speed|Spieltempo
speed.h|Tempo zu Beginn. In der Schlacht lässt es sich ändern.
squads.goal|Sieg
squads.goal.h|Halte die Mitte oder lass niemanden stehen.
squads.hold|Haltezeit
squads.hold.h|Über die ganze Schlacht zusammengezählt.
squads.budget|Budget
squads.budget.h|Was jede Kampfgruppe kosten darf.
squads.relief|Ablösung
squads.relief.h|Wie oft frische Männer die Gefallenen ersetzen.
squads.gap|Ablösung kommt
squads.gap.h|Nachdem die Hälfte einer Seite ausgefallen ist.
front.role|Du beginnst als
front.role.h|Der Verteidiger beginnt in seinen Stellungen, der Angreifer hat das erste Wort.
front.reserve|Reserven
front.reserve.h|Wert der Einheiten, die hinter der Front warten und auf Ruf heranfahren.
front.fort|Stellungen
front.fort.h|Wie gut sich der Verteidiger vor der Schlacht eingegraben hat.
sd.role|Du beginnst als
sd.role.h|Wer in der ersten Runde die Ladung trägt.
sd.rounds|Runden
sd.rounds.h|Wer zuerst mehr als die Hälfte gewinnt.
sd.time|Rundenzeit
sd.time.h|Läuft sie ab, haben die Verteidiger die Runde gewonnen.
sd.sites|Ziele
sd.sites.h|Eines davon genügt.
sd.plant|Ladung setzen
sd.plant.h|So viele Sekunden muss ein Mann am Ziel bleiben.
sd.fuse|Zünder
sd.fuse.h|Zeit zwischen Setzen und Knall.
sd.defuse|Entschärfen
sd.defuse.h|So viele Sekunden braucht ein Verteidiger.
sd.swap|Plätze tauschen
sd.swap.h|Zur Halbzeit werden Angreifer zu Verteidigern.
sd.budget|Budget
sd.budget.h|Was jede Kampfgruppe kosten darf.
defend.waves|Wellen
defend.waves.h|Wie viele Angriffe du überstehen musst.
defend.strength|Schwierigkeit
defend.strength.h|Größe jeder Welle. 100 % ist ein fairer Kampf für einen Verteidiger.
defend.front|Richtungen
defend.front.h|Von wie vielen Seiten sie kommen.
defend.first|Zeit zum Eingraben
defend.first.h|Vor der ersten Welle. In der Schlacht ruft ein Knopf sie sofort, wenn du früher bereit bist.
defend.fob|Vorgeschobene Basis
defend.fob.h|Eine zweite Stellung, die schon steht: dicht am Hauptquartier oder weit davor.
defend.gap|Pause dazwischen
defend.gap.h|Zählt ab dem Moment, in dem eine Welle gebrochen ist.
defend.hold|Hauptquartier fällt nach
defend.hold.h|So lange darf gegnerische Infanterie allein darin stehen.
defend.air|Hubschrauber
defend.air.h|Lass sie weg, wenn du am Boden kämpfen willst.
sandbox.free|Kostenlos
sandbox.free.h|Nichts kostet Nachschub.
sandbox.instant|Kein Warten
sandbox.instant.h|Gebäude und Einheiten sind sofort fertig.
sandbox.tech|Alle Karten frei
sandbox.tech.h|Kein Forschungszentrum nötig.
sandbox.place|Überall absetzen
sandbox.place.h|Setz Einheiten beider Seiten ab, wohin du zeigst.
sandbox.god|Unverwundbar
sandbox.god.h|Deine Männer und Maschinen können nicht sterben.
sandbox.enemy|Gegner
sandbox.enemy.h|Niemand, stehende Ziele oder ein echter Gegner.
map.fixed|Karte
map.fixed.h|Jedes Mal eine neue oder eine der benannten.
map.size|Größe
map.type|Art des Geländes
map.type.h|Ein Ausgangspunkt. Jede Zeile darunter lässt sich noch ändern.
map.storm|Sandstürme
map.storm.h|Ab und zu rollt eine Wand aus Sand über die Karte. Darin sieht niemand weiter als bis zu seinem Gewehr, auf beiden Seiten.
map.theme|Jahreszeit
map.time|Licht
map.towns|Dörfer
map.city|Bebauung
map.rivers|Flüsse
map.hills|Höhen
map.woods|Wälder
map.starts|Startzonen
map.flags|Flaggen
map.size.h|Länge einer Seite. Riesig braucht einen Rechner mit 8 GB Speicher, gigantisch einen mit 16 GB.
map.theme.h|Boden, Felder und Licht.
map.time.h|In der Dämmerung sehen alle etwas weniger weit.
map.towns.h|Häuser sind Deckung, und jemand wird sie haben wollen.
map.city.h|Hochhäuser oder Fabrikhallen in der Mitte.
map.rivers.h|Übergänge sind Brücken und Furten.
map.hills.h|Von oben sieht und schießt man weiter.
map.woods.h|Verbergen Männer, halten Fahrzeuge auf.
map.starts.h|Gegenüberliegende Ränder oder Ecken.
map.flags.h|Orte, um die gekämpft wird.
#val
goal.conquest|Eroberung
goal.legacy|Letzte Basis
cap.0|Keine
cap.35|35 Mann
cap.50|50 Mann
cap.75|75 Mann
cap.100|100 Mann
cap.150|150 Mann
fog.true|An
fog.false|Aus
minimap.research|Mit Forschung
minimap.always|Immer
minimap.never|Nie
squads.goal.hold|Flagge halten
squads.goal.wipe|Letzter Mann
squads.relief.0|Keine
squads.relief.1|Einmal
squads.relief.2|Zweimal
squads.relief.3|Dreimal
front.role.attack|Angreifer
front.role.defend|Verteidiger
front.fort.0|Keine
front.fort.1|Nester und Draht
front.fort.2|Gräben
front.fort.3|Festung
sd.role.attack|Angreifer
sd.role.defend|Verteidiger
sd.rounds.1|Eine
sd.rounds.3|Drei
sd.rounds.5|Fünf
sd.rounds.7|Sieben
sd.rounds.9|Neun
defend.waves.0|Endlos
defend.front.1|Eine
defend.front.2|Zwei
defend.front.3|Ringsum
defend.first.0|Keine, sofort
defend.fob.none|Keine
defend.fob.near|Dicht dabei
defend.fob.far|Weit davor
sandbox.enemy.none|Niemand
sandbox.enemy.idle|Steht still
sandbox.enemy.ai|Kämpft
on|An
off|Aus
none|Keine
min|{n} Min
sec|{n} s
fixed.|Erzeugt
size.small|Klein, 610 m
size.medium|Mittel, 860 m
size.large|Groß, 1150 m
size.xlarge|Sehr groß, 1440 m
size.huge|Riesig, 2300 m
size.giant|Gigantisch, 2900 m
type.village|Dörfer
type.large|Sieben Dörfer
type.xlarge|Zehn Dörfer
type.farms|Bauernland
type.rivers|Flussland
type.city|Stadt
type.ruins|Wüstenruinen
theme.autumn|Herbst
theme.summer|Sommer
theme.winter|Winter
theme.desert|Wüste
time.day|Tag
time.dusk|Dämmerung
towns.0|Keine
city.none|Keine
city.city|Stadt
city.industrial|Industrie
rivers.0|Keine
rivers.1|Einer
rivers.2|Zwei
hills.0|Flach
hills.1|Wellig
hills.2|Hügelig
hills.3|Schroff
woods.0|Keine
woods.1|Wenige
woods.2|Einige
woods.3|Dicht
starts.facing|Gegenüber
starts.corners|Ecken
type.oldtown|Altstadt
#rule
front|Jede Seite hat ein Hauptquartier, Reserven und eine Moral von {n}. Gefallene, verlorene Basen und zu wenige Flaggen zehren daran.
frontA|Du greifst an. Die andere Seite hat sich eingegraben und erwartet dich.
frontD|Du verteidigst. Deine Stellungen stehen, und seine erste Welle ist unterwegs.
frontHq|Ein Hauptquartier fällt, wenn drei Gegner drei Minuten lang danebenstehen und keiner der Eigenen zu Hilfe kommt.
frontRes|Reserven fahren vom Kartenrand heran, wenn du sie rufst.
frontTime|Nach {n} Minuten wird es Nacht, und der Verteidiger hat gehalten.
flags|Steh 40 Sekunden allein im Kreis einer Flagge, um sie zu nehmen. Es gibt {n}.
tickets|Jede Seite beginnt mit {n} Tickets. Gefallene, verlorene Basen und weniger Flaggen kosten Tickets.
out|Eine Seite ist bei null geschlagen, oder wenn sie weder Basis noch Mann hat.
legacy|Keine Tickets und keine Uhr: Zerstör oder nimm jede gegnerische Basis.
legacy2|Flaggen bringen weiterhin Rekruten.
limit|Nach {n} Minuten gewinnt die Seite, die vorn liegt.
many|{n} Kommandeure teilen sich dieses Feld, und jeder führt bis zu {m} Mann. Tickets und Rekruten wachsen mit den Seiten.
squads|Keine Basen und kein Einkauf: Du kämpfst mit der Gruppe, die du hier wählst.
squadsHold|Halte die Flagge in der Mitte insgesamt {t} oder besiege jeden Gegner.
squadsWipe|Die letzte Seite mit stehenden Männern gewinnt.
squadsRelief|Verluste werden {n} ersetzt, {t} nachdem die Hälfte einer Seite ausgefallen ist.
squadsNone|Niemand ersetzt die Gefallenen. Bring deine Verwundeten heim.
sd|Die Angreifer müssen eines von {n} Zielen auf der Seite der Verteidiger sprengen.
sdPlant|Ein Mann braucht {p}, um die Ladung zu setzen. Sie zündet nach {f}, wenn kein Verteidiger {d} daran arbeitet.
sdTime|Ist nach {t} nichts gesetzt, gewinnen die Verteidiger die Runde.
sdRounds|Die Partie gewinnt, wer zuerst {w} Runden hat. In jeder Runde sind die Gruppen wieder vollzählig.
sdOne|Eine Runde entscheidet.
defend|Du hast {t} zum Graben vor dem ersten Angriff, oder weniger, wenn du ihn früher rufst.
defendNow|Die erste Welle ist unterwegs, wenn die Schlacht beginnt.
defendCo|{n} Kommandeure halten die Linie gemeinsam, und die Wellen sind für {n} gemacht.
defendWin|Brich alle {n} Wellen, um zu gewinnen.
defendEndless|Es gibt keine letzte Welle. Sieh, wie lange du durchhältst.
defendLose|Du verlierst, wenn gegnerische Infanterie {t} allein in deinem Hauptquartier steht.
sandbox|Niemand gewinnt und niemand verliert.
sandbox2|Alles auf den Karten lässt sich ausprobieren, für beide Seiten.
sandboxAi|Der Gegner baut und greift an wie in einem Gefecht.
sandboxIdle|Gegnerische Einheiten stehen, wo du sie hinstellst, und schießen zurück.
sandboxNone|Das Feld gehört dir allein.
times.1|einmal
times.2|zweimal
times.3|dreimal
sd1|Die Angreifer müssen das Ziel auf der Seite der Verteidiger sprengen.
frontDusk|Es wird dunkel, während ihr kämpft, und bei Nacht sehen alle ein Drittel weniger weit. Nach {n} Minuten hat der Verteidiger gehalten.
frontDark|Es wird dunkel, während ihr kämpft, und bei Nacht sehen alle ein Drittel weniger weit.
#pre
standard|Standard
quick|Kurzes Treffen
long|Langer Krieg
rich|Volle Lager
lean|Magere Zeiten
clash|Zusammenstoß
fortress|Festung
duel|Zweikampf
company|Kompanie
sudden|Alles oder nichts
series|Lange Serie
siege|Belagerung
storm|Sturm
endless|Endlos
battle|Freie Schlacht
range|Schießplatz
#fac
west|Westen
east|Osten
rebel|Rebellen
west.tag|Wenige Männer, gutes Werkzeug
east.tag|Raketen und Panzer in Masse
rebel.tag|Billig, schnell, schwer zu finden
west.d|Eine kleine Berufsarmee. Sie sieht weit, schießt genau und ruft Flugzeuge, aber jeder Gefallene fehlt.
east.d|Eine Armee, die um ihre Geschütze gebaut ist. Raketen räumen ganze Straßen, bevor die Panzer rollen.
rebel.d|Bauern, Veteranen und gestohlene Panzer. Sie sind billig, verschwinden unter der Erde und lassen Bomben auf der Straße zurück.
west.p1|Genaueste Gewehre und Geschütze
west.p2|Haubitze mit Luftzünder, Lenkbomben, A-10
west.p3|Gepard schießt Granaten und Drohnen ab
west.m1|Wenigste Rekruten zu Beginn
west.m2|Keine Raketenartillerie
east.p1|Grad und TOS-1A decken eine Fläche ein
east.p2|Hind bringt Truppen und feuert zugleich
east.p3|Kub-Raketen reichen 520 Meter weit
east.m1|Etwas größere Streuung als der Westen
east.m2|Panzer brennen heftig, wenn sie durchschlagen werden
rebel.p1|Infanterie zum halben Preis
rebel.p2|Tunnel, Sprengfallen, Bodendrohnen
rebel.p3|Eine Scud legt einen Häuserblock um
rebel.m1|Größte Streuung aller Gewehre
rebel.m2|Keine Hubschrauber und kein Forschungszentrum
men|Rekruten
acc|Genauigkeit
price|Billige Männer
air|Luftmacht
art|Artillerie
arm|Panzerung
stealth|Überraschung
good|Stark
weak|Schwach
choose|Diese Seite spielen
chosen|Gewählt
compare|Im Vergleich
west.s|Wenige Männer, aber sie treffen
east.s|Erst Raketen, dann Panzer
rebel.s|Billige Männer, Tunnel, Straßenbomben
#ai
rank0|Major
rank1|Oberst
rank2|Hauptmann
rank3|General
how|Computer, {how}, Stärke {n} %
idle|Computer, steht still
short|Computer, Stärke {n} %
#gen
gambit|Vabanque
echelon|Staffel
dem|Amboss
fox|Fuchs
siege|Maulwurf
random|Einer von fünf
idle|steht still
gambit.t|Setzt alles auf eine Karte
gambit.d|Spart seine Armee, bis sie eine Faust ist. Dann schwenkt sie um den Kartenrand und fällt über deine Basen her.
echelon.t|Niemand geht allein
echelon.d|Seine Trupps marschieren zu zweit mit einem Fahrzeug dahinter. Er sieht sich erst die Straße an, schlägt vielleicht in derselben Stunde an beiden Seiten zu und kommt für jede verlorene Flagge zurück.
dem.t|Kennt jeden Trick
dem.d|Du meinst, du weißt, wie man einen Computer hereinlegt? Er nimmt den langen Weg, legt Minen, wo du gehen wirst, und spart eine böse Überraschung auf.
fox.t|Beißt und ist weg
fox.d|Kleine schnelle Gruppen jagen deine Lkws, einsame Geschütze und leere Flaggen. Wenn du ankommst, ist er anderswo.
siege.t|Gräbt, wartet, schießt
siege.d|Kriecht Graben um Graben näher. Erst reden die Geschütze, dann kommen die Männer, und er gibt keinen Boden zurück.
random.t|Du wirst es merken
random.d|Diese Armee führt der Computer. Welcher seiner fünf Generäle kommt, wird ausgelost, wenn die Schlacht beginnt.
gambit.how|setzt alles auf einen Schlag
echelon.how|greift in Wellen an
dem.how|legt Minen und Fallen
fox.how|überfällt in kleinen Trupps
siege.how|gräbt sich heran
random.how|mit unbekanntem Plan
#diff
25|harmlos
50|leicht
75|mild
100|normal
125|kernig
150|schwer
200|sehr schwer
300|brutal
400|gnadenlos
#kit
left|{n} übrig
auto|Für mich füllen
clear|Leeren
empty|Klick eine Einheit an, um sie zu nehmen
men|{n} Mann
veh|{n} Fahrzeuge
h|Linksklick nimmt dazu, Rechtsklick nimmt weg.
over|Zu teuer
#les
view|Augen aufs Feld
view.d|Sicht bewegen, drehen und zoomen, deine Männer finden, den Krieg anhalten.
orders|Befehle geben
orders.d|Auswählen, bewegen, ausrichten, vorgehen, Rückzug, und alles hintereinander.
cover|Deckung und Niederhalten
cover.d|Warum Männer hinter Mauern leben und wozu ein Maschinengewehr wirklich da ist.
base|Nachschub und Basen
base.d|Bagger, Feldbasis, Lkws, Kaserne: wie eine Armee wächst.
trench|Gräben
trench.d|Einen graben, einen halten und einen nehmen, den ein anderer hält.
armour|Einen Panzer stoppen
armour.d|Vorn, Seite, hinten: wo Raketen wirken und wo nicht.
no|Lektion {n}
over|Lektion {n} geschafft
skip|Schritt überspringen
skip.tip|Weiter zum nächsten Schritt. Was hier entstehen sollte, steht dann schon da.
go|Weiter: {name}
all|Alle Lektionen
stay|Hier bleiben
play|Ein Gefecht spielen
front|Zur Front
there|Zeig mir die Stelle
far|Nicht im Bild. Der gelbe Pfeil am Rand zeigt hin: Klick ihn an, dann fliegt die Sicht dorthin.
miss|Dieses Gelände gehört noch niemandem. Such das Blaue.
else|Sie gehen woanders hin. Zeig in den gelben Ring und klick dort rechts.
else.foe|Das war nicht der Gegner. Zeig auf die Männer unter dem roten Pfeil.
pinned|Sie liegen fest: Kugeln halten ihre Köpfe unten. Rechtsklick auf eine Hecke oder Mauer, sie kriechen dahinter. Der rote Keil zeigt, woher das Feuer kommt.
part|Nur ein Teil des Trupps ist ausgewählt. Klick das Zeichen darüber an oder doppelklick einen seiner Männer: Dann gehorchen alle.
apart|Jemand hat seinen Trupp verlassen. Zieh einen Rahmen um alle und drück [merge] oder VEREINEN auf ihrer Karte: Dann sind sie wieder ein Trupp.
walk|Richtig. Sie gehen in den Ring. Warte, bis sie dort sind, dann Rechtsklick auf den Panzer
early|Zu früh. Ein neuer Befehl ersetzt den alten, deshalb sind sie stehen geblieben. Klick noch einmal rechts in den Ring und warte, bis sie dort sind.
else.face|Noch ohne Richtung. Halte im Ring die rechte Taste gedrückt, zieh am Pfeil entlang und lass los.
else.back|Das war ein gewöhnlicher Marsch. Drück zuerst [retreat], dann klick in den Ring.
else.queue|Ohne Umschalt ersetzt ein neuer Befehl den alten. Halte Umschalt bei beiden Klicks gedrückt.
else.storm|Das war ein Angriff aus der Ferne. Drück zuerst [assault] oder AUTO, dann klick auf den Gegner.
w|Richtig. Jetzt lass ihnen Zeit
w.go|Richtig. Sie sind unterwegs
w.face|Richtig. Sie drehen sich dorthin
w.attack|Richtig. Sie rücken vor und kämpfen
w.back|Richtig. Erst Rauch, dann gehen sie zurück
w.out|Richtig. Sie sind unterwegs zu den Sandsäcken
w.wall|Richtig. Sie kriechen hinter die Sandsäcke
w.fire|Richtig. Schau zum Gegner: Seine Köpfe gehen runter
w.storm|Richtig. Sie stürmen, die Granaten fliegen von selbst
w.fob|Gut. Der Bagger fährt hin und baut sie
w.lorry|Gut. Er wird bereitgestellt, der Balken auf der Karte zeigt, wie weit
w.barracks|Gut. Der Bagger fährt hin und baut sie
w.squad|Gut. Sie werden ausgebildet, der Balken auf der Karte zeigt, wie weit
w.road|Der Lkw lädt gerade außerhalb der Karte. Beim Pfeil kommt er zurück
w.dig|Gut. Der Bagger und deine Männer graben ihn
w.man|Richtig. Sie steigen hinein
w.hold|Da kommen sie, vom roten Pfeil her. Deine Männer schießen von selbst
w.take|Richtig. Sie stürmen, die Granaten fliegen von selbst
w.front|Richtig. Schau, wie wenig eine Rakete dort ausrichtet
w.side|Richtig. Schau, wie die Rakete die Seite trifft
w.rear|Richtig. Eine Rakete von hinten, und er ist erledigt
w.flag|Richtig. Sie gehen auf die Flagge vor und bekämpfen, wer im Weg steht
is.rifle|Das ist ein Schützentrupp: {n} Mann, gut im Nehmen und Halten von Gelände.
is.mg|Das ist ein MG-Trupp: {n} Mann, gut darin, von weitem Köpfe unten zu halten. Er braucht Zeit zum Aufbauen.
is.recon|Das ist ein Spähtrupp: {n} Mann, gut im Weitsehen und im Fliegen von Drohnen.
is.at|Das ist ein Panzerabwehrtrupp: {n} Mann, zwei mit Raketen. Ein Panzer verträgt davon vorn {tf}, an der Seite {ts}, hinten {tr}.
did|Geschafft
did.move|So siehst du dich um
did.turn|Dasselbe Feld von einer anderen Seite. Viermal drehen, und du bist wieder am Anfang
did.zoom|Nah heran, um Männer zu führen, weit weg, um alles zu sehen
did.map|Das ist Gelände, das deine Seite hält
did.find|Da sind sie: deine Späher
did.lens|Was hell blieb, können sie sehen. Der Rest ist ihnen verborgen
did.select|Der ganze Trupp hört jetzt auf dich
did.go|Sie sind im Ring und haben ihre Plätze eingenommen
did.face|Sie blicken jetzt dorthin
did.attack|Der Gegner ist geschlagen
did.back|Sie sind zurück im Ring, heraus aus dem Gefecht
did.out|Sie sind da, aber zwischen ihnen und dem Gegner steht nichts
did.wall|Sie liegen hinter den Sandsäcken. Die halten jetzt die Kugeln auf
did.shield|Der Schild ist voll: Fast jeder hat Deckung
did.fire|Sie halten die Köpfe unten und schießen kaum noch zurück
did.fob|Die Feldbasis steht. Um sie herum kannst du weiterbauen
did.lorry|Der Lkw ist bereit. Er fährt von selbst
did.road|Er fährt von selbst hin und her. Halt ihm die Straße frei
did.barracks|Die Kaserne steht. Dort werden Trupps ausgebildet
did.dig|Der Graben ist fertig. Wer darin steht, ist schwer zu treffen
did.man|Sie stehen im Graben und schauen über den Rand
did.hold|Abgewehrt. Im Graben haben die meisten Kugeln deine Männer verfehlt
did.front|Treffer vorn: {d} von {of} Punkten sind weg. Dort ist die Panzerung am dicksten
did.side|Treffer an der Seite: {d} von {of} Punkten sind weg, und eine Kette ist gerissen. Er kann nicht mehr fahren
did.rear|Treffer von hinten: Das war sein Ende
did.flag|Die Flagge gehört dir. Von jetzt an verliert er Tickets
now.cheaper|Alles ist etwas billiger geworden. Jede Kaserne und jede Fabrik senkt alle Preise um 2 %.
now.plus|Das Plus neben dem Nachschub steigt und fällt. Es zählt, was die Lkws je Minute gebracht haben: Zwischen zwei Ladungen sinkt es, mit der nächsten steigt es.
now.tint|Grün: Hier kann sie stehen. Blau: Gelände, das du schon hältst, zu nah für eine zweite Basis.
now.open|Schau auf den Schild auf ihrer Karte. Er ist leer: Im Freien hält nichts eine Kugel auf.
now.behind|Der Schild auf ihrer Karte füllt sich. Jetzt halten die Sandsäcke die Kugeln auf.
new.units|Neu, oben links: deine Trupps. Je eine Kachel, die Zahl nennt die Männer. Ein Klick auf die Kachel wählt sie auch aus.
new.clock|Neu, oben links: die Uhr. Befehle gehen auch, während sie steht. Der Knopf daneben stellt ein, wie schnell die Zeit läuft.
new.card|Neu, unten links: die Karte des Trupps. Ein Balken für jeden Mann.
new.attack|Neu auf der Karte: Vorgehen. Sie rücken vor und bekämpfen, was ihnen begegnet. Auf einen Gegner tut ein Rechtsklick dasselbe.
new.retreat|Neu auf der Karte: Rückzug. Erst Rauch, dann abwechselnd zurück, das Gesicht zum Gegner.
new.stop|Neu auf der Karte: Halt. Streicht alle Befehle, auch die wartenden.
new.bar|Neu, unten: wie gestürmt wird. Mit AUTO wählt der Truppführer den Weg.
new.cards|Neu, rechts: was du bauen und ausbilden kannst. Die Zahl auf der Karte ist der Preis, darüber steht, was du hast.
new.lorry|Mit Nachschub wird alles bezahlt. Er kommt mit Lkws vom Kartenrand.
new.train|Ein Trupp kostet Nachschub und Rekruten. Beides steht oben rechts.
new.map|Neu, über den Karten: die kleine Karte. Ein Klick fliegt dorthin.
new.wait|Sobald das Maschinengewehr im Graben ist, kommen zwei feindliche Trupps. Deine Männer schießen ohne Befehl.
new.all|Neu, unten: Rauch, Granaten, Raketen und alle Arten zu stürmen. Lass den Zeiger darauf ruhen und lies, was sie tun.
new.tickets|Neu, ganz oben: die Tickets beider Seiten. Ein Gefallener kostet eines, und wer weniger Flaggen hält, verliert alle 14 Sekunden eines. Ohne Tickets ist die Schlacht verloren.
new.flag|Eine Flagge wechselt, wenn deine Männer in ihrem Ring stehen und sonst niemand: Erst läuft seine Farbe ab, dann füllt sich deine. Jede Flagge bringt dir außerdem 4 Rekruten je Minute.
new.supply|Flaggen bringen keinen Nachschub. Das tun nur Lkws, zu deinen Basen: Wer ihre Straße sperrt, hungert die andere Seite aus.
new.full|Neu auf der Karte: Haltung, Feuer einstellen, Häuser und mehr. Lass den Zeiger auf einem Knopf ruhen und lies, was er tut.
#key
hint.back|Zurück
hint.ok|Wählen
panUp|Sicht nach oben
panDown|Sicht nach unten
panLeft|Sicht nach links
panRight|Sicht nach rechts
turnLeft|Sicht links drehen
turnRight|Sicht rechts drehen
zoomIn|Näher
zoomOut|Weiter weg
event|Zum letzten Ereignis springen
follow|Auswahl folgen
base|Nächste Basis
lens|Was meine Einheiten sehen (halten)
view1|Gemerkte Sicht 1
viewSave1|Sicht 1 merken
view2|Gemerkte Sicht 2
viewSave2|Sicht 2 merken
view3|Gemerkte Sicht 3
viewSave3|Sicht 3 merken
view4|Gemerkte Sicht 4
viewSave4|Sicht 4 merken
markers|Einheitenzeichen ausblenden
floorUp|Stockwerk höher
floorDown|Stockwerk tiefer
floorAll|Ganzes Gebäude zeigen
tilt|Miniaturblick
group1|Gruppe 1
groupSave1|Gruppe 1 merken
groupAdd1|Zu Gruppe 1 dazu
group2|Gruppe 2
groupSave2|Gruppe 2 merken
groupAdd2|Zu Gruppe 2 dazu
group3|Gruppe 3
groupSave3|Gruppe 3 merken
groupAdd3|Zu Gruppe 3 dazu
group4|Gruppe 4
groupSave4|Gruppe 4 merken
groupAdd4|Zu Gruppe 4 dazu
group5|Gruppe 5
groupSave5|Gruppe 5 merken
groupAdd5|Zu Gruppe 5 dazu
group6|Gruppe 6
groupSave6|Gruppe 6 merken
groupAdd6|Zu Gruppe 6 dazu
group7|Gruppe 7
groupSave7|Gruppe 7 merken
groupAdd7|Zu Gruppe 7 dazu
group8|Gruppe 8
groupSave8|Gruppe 8 merken
groupAdd8|Zu Gruppe 8 dazu
group9|Gruppe 9
groupSave9|Gruppe 9 merken
groupAdd9|Zu Gruppe 9 dazu
group0|Gruppe 0
groupSave0|Gruppe 0 merken
groupAdd0|Zu Gruppe 0 dazu
typeNext|Nächste Art
typePrev|Vorige Art
idle|Nächster freier Trupp
idleDigger|Nächster freier Bagger
army|Ganze Armee wählen
attack|Vorgehen
assault|Stürmen
retreat|Rückzug
stop|Halt
hold|Feuer halten
stance|Nächste Haltung
drill|Nächste Sturmart
form|Nächste Formation
smoke|Rauch
grenade|Granate
rocket|Rakete
fire|Feuerauftrag / Selbst zielen
shell|Beschießen
unload|Absitzen
drone|Drohne
merge|Zu einem Trupp vereinen
split|Trupp teilen
disband|Entlassen, zurückgeben, abreißen
turn|Rückwärts (halten, Rechtsklick) / Gebäude drehen
wheel|Baumenü
pulldown|Abreißen
undo|Letztes Stück zurück
enter|Bestätigen / Chat öffnen
tab1|Basen
tab2|Stellungen
tab3|Infanterie
tab4|Fahrzeuge
pause|Pause
strike|Nächsten Schlag zielen
slower|Langsamer
faster|Schneller
ping|Stelle zeigen
map|Große Karte
players|Spieler
panel|Rechte Leiste ausblenden
save|Schnell speichern
load|Schnell laden
menu|Abbrechen / Menü
clear|Haus räumen
breach|Wand sprengen
secure|Sichern
bound|Sprünge, an oder aus
ambush|Hinterhalt
fly|Drohne selbst fliegen
rearm|Nachladen von selbst, an oder aus
thrift|Munition sparen, an oder aus
under|Tunnel / Oberfläche
startnow|Nächste Welle sofort
log|Funkprotokoll
scope|Durch Zielfernrohr oder Zieloptik schießen
man|Einen Mann selbst führen
#when
today|heute, {t}
yesterday|gestern, {t}
#month
0|Januar
1|Februar
2|März
3|April
4|Mai
5|Juni
6|Juli
7|August
8|September
9|Oktober
10|November
11|Dezember
#keys
view|Sicht
select|Auswahl
order|Befehle
build|Bauen
game|Spiel
#set
title|Optionen
sub|Jede Änderung wirkt sofort und wird auf diesem Rechner gemerkt.
tab.video|Bild
tab.sound|Ton
tab.keys|Steuerung
tab.game|Allgemein
reset|Seite zurücksetzen
reset.q|Diese Seite auf den Standard zurücksetzen?
own|Eigene Mischung
quality|Qualität
quality.h|Stellt Auflösung und die Zeilen darunter auf einmal ein. Beginn mit Hoch und geh hinunter, wenn das Bild in großen Schlachten ruckelt.
quality.low|Niedrig
quality.medium|Mittel
quality.high|Hoch
quality.ultra|Ultra
quality.own|Eigene Mischung
fill|Bildschirm füllen
fill.h|An: Die Schlacht nutzt das ganze Fenster, auch auf breiten Bildschirmen. Aus: nie breiter als 16 zu 9, mit schwarzen Balken an den Seiten.
scale.full|Voll, {w} x {h}
scale.part|{p} %, {w} x {h}
scale|Auflösung
scale.h|Wie fein das Schlachtfeld im Vergleich zum Bildschirm gezeichnet wird. Diese Zeile kostet oder spart am meisten. Die Bedienung bleibt immer scharf.
shadows|Schatten
shadows.h|Lange Schatten helfen, das Gelände zu lesen. Niedrig zeichnet sie gröber, aus spart viel auf schwachen Grafikchips.
shadows.off|Aus
shadows.low|Niedrig
shadows.medium|Mittel
shadows.high|Hoch
effects|Rauch und Feuer
effects.h|Zahl und Dauer von Rauchwolken, Funken und fliegender Erde. Der Kampf selbst ist auf jeder Stufe gleich.
effects.low|Wenig
effects.medium|Mittel
effects.high|Voll
grass|Gras
grass.h|Grashalme und Feldfrüchte. Sie verbergen nie eine Einheit.
grass.off|Aus
grass.sparse|Spärlich
grass.full|Voll
grass.dense|Dicht
aa|Glatte Kanten
aa.h|Nimmt die Treppen aus Dachkanten, Drähten und Rohren.
aa.off|Aus
aa.normal|Normal
aa.fine|Fein
fps|Bildgrenze
fps.h|Eine Grenze hält einen Laptop kühl und leise.
fps.0|Keine
fps.n|{n} pro Sekunde
flash|Helle Blitze
flash.h|Die größten Explosionen färben das Bild einen Moment weiß. Sanft dämpft sie, Aus entfernt sie. Wähl sanft oder aus, wenn dir Blitzlicht schadet.
flash.full|Voll
flash.soft|Sanft
flash.off|Aus
shake|Bildwackeln
shake.h|Nur die größten Explosionen bewegen die Sicht, und nie die Bedienung.
weather|Schnee, Laub, Staub
weather.h|Was je nach Jahreszeit durch die Luft treibt. Eine Änderung zeigt sich in der nächsten Schlacht.
calm|Weniger Bewegung
calm.h|Das Bild hinter den Menüs steht still, Papiere liegen sofort an ihrem Platz und nichts flackert. Folgt der Einstellung deines Systems, bis du es hier änderst.
far|Von weit oben
far.h|Ganz herausgezoomt siehst du die Schlacht selbst und wer welchen Boden hält, oder eine Papierkarte mit Zeichen.
far.real|Das Schlachtfeld
far.paper|Papierkarte
tilt|Miniaturblick
tilt.h|Macht den oberen und unteren Bildrand unscharf, wie auf dem Foto eines Modells.
fullscreen|Vollbild
fullscreen.h|Dann kann die Maus die Sicht an jedem Rand schieben.
smooth|Flüssig halten
smooth.h|Kommt dieser Rechner nicht mit, werden zuerst Schatten, Schattierung und Gras ausgedünnt, die Schärfe zuletzt. Sobald Platz ist, kommt alles zurück.
showfps|Bildrate zeigen
showfps.h|Eine kleine Zahl in der Ecke während der Schlacht.
master|Alles
master.h|Lautstärke des ganzen Spiels.
sfx|Waffen, Einschläge
sfx.h|Schüsse, Motoren, Explosionen, stürzende Wände.
voice|Stimmen
voice.h|Antworten und Rufe deiner Männer.
music|Musik
music.h|Menü, ruhige Strecken und das Ende einer Schlacht.
amb|Umgebung
amb.h|Wind, Vögel, ferne Geschütze.
ui|Knöpfe
ui.h|Klicks, Warnungen und Zeichen der Bedienung.
soundlag|Schall braucht Zeit
soundlag.h|Einen fernen Einschlag siehst du erst und hörst ihn später, wie im Leben. Aus: Bild und Ton zugleich.
muteaway|Im Hintergrund still
muteaway.h|Kein Ton, solange ein anderes Fenster vorn ist.
battlemusic|Musik in der Schlacht
battlemusic.h|Leise Musik unter dem Kampf. Aus: nur die Schlacht selbst.
camspeed|Kameratempo
camspeed.h|Alle Bewegungen der Sicht zusammen. Die Zeilen darunter bestimmen ihr Verhältnis.
edge|Schieben am Rand
edge.h|Tempo der Sicht, wenn die Maus den Bildrand berührt. Null schaltet es aus.
pan|Bewegen mit Tasten
pan.h|Tempo der Sicht mit den Bewegungstasten.
zoom|Zoomtempo
zoom.h|Wie weit ein Schritt des Mausrads reicht.
dragpan|Mittlere Maustaste
dragpan.h|Greifen zieht den Boden mit. Schieben bewegt die Sicht in Zugrichtung.
dragpan.grab|Greifen
dragpan.push|Schieben
zoomto|Zum Mauszeiger zoomen
zoomto.h|Aus: immer zur Bildmitte.
keys|Tasten
keys.h|Klick eine Taste an und drück die neue. Entf löscht sie, Esc lässt sie, wie sie ist.
keys.press|Taste drücken
keys.none|keine
keys.clash|Schon belegt
keys.clash.q|{key} ist jetzt „{name}“. Stattdessen hier verwenden?
keys.take|Hier verwenden
keys.preset|Tastensatz
keys.preset.h|Klassisch hält mit der Leertaste an, wie viele Strategiespiele.
keys.standard|Standard
keys.classic|Klassisch
keys.own|Eigener
keys.mouse|Maus
name|Dein Name
name.h|Sehen andere Spieler und steht in Berichten.
lang|Sprache
lang.h|Die Wörter wechseln sofort, in den Menüs und in der Schlacht, und das Spiel merkt es sich. Alles steht in einer Tabelle je Sprache, für eine weitere braucht es keinen Programmierer.
hud|Größe der Bedienung
hud.h|Text, Tafeln und Knöpfe, in den Menüs und in der Schlacht.
palette|Farben
palette.h|Andere Farbpaare für Freund und Feind, für Spieler, die manche Farben gleich sehen.
palette.normal|Blau und Rot
palette.deutan|Grünschwäche
palette.protan|Rotschwäche
palette.tritan|Blauschwäche
labels|Einheitenschilder
labels.h|Die kleinen Schilder über Trupps und Fahrzeugen.
labels.all|Immer
labels.far|Aus der Ferne
labels.own|Nur eigene
labels.off|Nie
bars|Zustandsbalken
bars.h|Wann eine Einheit ihren Zustand zeigt.
bars.always|Immer
bars.hurt|Wenn verletzt
bars.selected|Wenn gewählt
blood|Blut
blood.h|Aus: Treffer zeigen nur Staub.
hints|Tipps
hints.h|Ein kleiner Kasten erklärt, worauf die Maus zeigt, in jedem Modus, und kurze Ratschläge erscheinen, wenn sie helfen.
autosave|Selbst speichern
autosave.h|Behält die letzten drei. Nicht im Mehrspieler.
autosave.0|Aus
autosave.n|Alle {n} Min
awaypause|Pause bei Abwesenheit
awaypause.h|Hält eine Einzelschlacht an, wenn du in ein anderes Fenster wechselst.
record|Schlachten aufzeichnen
record.h|Jede Schlacht lässt sich später noch einmal ansehen. Eine Aufzeichnung ist klein: Sie merkt sich Befehle, keine Bilder.
pal.own|Du
pal.ally|Verbündet
pal.foe|Gegner
pal.ok|Erlaubt
pal.warn|Warnung
hud.as|So groß werden die Buchstaben.
hud.room|Dieses Fenster hat Platz für {n} %. Ein größeres erlaubt mehr.
#hk
title|Tasten
entry|Jede Taste lässt sich ändern
sub|Alle Befehle des Spiels und die Tasten, die sie geben.
find|Befehl oder Taste suchen
point|Zeig auf eine Taste, um zu sehen, was sie tut.
free|Auf dieser Taste liegt nichts.
fixed|Diese Taste bleibt immer gleich.
nothing|Keinen Befehl mit diesem Namen gefunden.
back|Zurück auf {key}
reset|Alle Tasten zurücksetzen
reset.q|Jede Taste auf den Standardsatz zurücksetzen?
group|Gruppe
view|Sicht
go|Hin
store|Merken
pick|Wählen
add|Dazu
#load
ground|Das Gelände wird vermessen
houses|Wände und Dächer entstehen
ways|Alle Wege werden gesucht
sides|Die Truppen rücken an
models|Das Gerät wird ausgepackt
light|Das Licht wird gesetzt
picture|Das Schlachtfeld wird gemalt
sound|Das Funkgerät wird eingestellt
replay|Die Aufzeichnung wird gelesen
save|Der Spielstand wird geöffnet
tip|Rat
vs|gegen
failed|Diese Schlacht ließ sich nicht vorbereiten
failed.t|Nichts ist verloren. Versuch es noch einmal oder wähl eine andere Karte: Der Code dieser Karte hilft, den Fehler zu finden.
again|Nochmal versuchen
state|Die Schlacht wird von den anderen geholt
#pau
title|Pause
title.net|Menü
sub|Die Schlacht wartet auf dich.
sub.net|Die Schlacht geht weiter, während du hier bist.
resume|Zurück in die Schlacht
save|Schlacht speichern
save.do|Speichern
save.name|Name des Spielstands
save.new|Neuer Spielstand
save.over|Überschreiben
save.wait|Die Schlacht wird gespeichert
save.slow|Das Speichern dauerte zu lange und wurde abgebrochen. Versuch es noch einmal.
save.stay|Wenn du jetzt gehst, ist dieser Spielstand verloren.
save.go|Trotzdem gehen
save.back|Warten
saved|Gespeichert
save.bad|Das Speichern hat nicht geklappt
load|Schlacht laden
settings|Optionen
manual|Handbuch
restart|Neu beginnen
restart.q|Dieselbe Karte und dieselben Regeln von vorn. Diese Schlacht endet hier.
surrender|Aufgeben
live|Die Schlacht geht weiter
live.over|Die Schlacht ist vorbei
cost.ran|Es kostet dich so viel Wertung wie eine ganze Niederlage, und in deinem Buch steht, dass du weggelaufen bist.
cost.lost|Es zählt wie jede Niederlage: Deine Wertung sinkt, und es steht in deinem Buch.
cost.front|Bei {s} bewegt sich die Front gegen deine Armee.
cost.away|Kommst du nicht zurück, kostet es dich so viel Wertung wie eine ganze Niederlage, und in deinem Buch steht, dass du weggelaufen bist.
quit.net|Die Schlacht geht ohne dich weiter, ein General führt deine Männer. Dein Platz wird ein paar Minuten freigehalten, du kannst also zurückkommen.
quit.free|Für dich ist diese Schlacht schon vorbei. Gehen kostet nichts mehr.
surrender.q|Die Schlacht endet, und die andere Seite gewinnt. Bericht und Aufzeichnung bekommst du trotzdem.
surrender.many|Deine Seite scheidet aus, die anderen kämpfen weiter. Du kannst zusehen oder gehen.
surrender.on|Deine Seite kämpft weiter, andere führen deine Männer. Für dich ist es eine Niederlage, egal wer gewinnt.
surrender.early|Es ist zu früh, um für deine Armee aufzugeben. Ein General übernimmt deine Männer, und die Schlacht geht weiter.
vote|Unsere Seite fragen: aufgeben?
vote.q|Alle auf deiner Seite werden gefragt. Mehr als die Hälfte muss dafür sein, und höchstens jeder Fünfte dagegen.
vote.yes|Mit ihnen aufgeben
vote.no|Weiterkämpfen
leave|Vorerst verlassen
leave.n|Frontlinien, Tag {n}: {s}
front|Zur Front
front.q|Diese Lektion verlassen? Beim nächsten Mal beginnt sie von vorn.
quit|Hauptmenü
quit.q|Diese Schlacht verlassen? Ungespeichertes ist verloren.
time|Zeit
tickets|Tickets
flags|Flaggen
kills|Gegner ausgeschaltet
men|Männer im Feld
veh|Fahrzeuge
us|Du
invite|Jemanden einladen
#end
win|Sieg
loss|Niederlage
draw|Unentschieden
end|Das Ende
report|Bericht
again|Gleiche Karte nochmal
replay|Aufzeichnung ansehen
quit|Hauptmenü
stay|Auf dem Feld bleiben
keep|Aufzeichnung behalten
kept|Du findest sie unter Aufzeichnungen
desk|Zurück an den Tisch
time|Nach {t}
left|Tickets {n}
why.tickets.win|Der Gegner hat keine Kraft mehr, weiterzumachen.
why.tickets.loss|Wir haben keine Kraft mehr, weiterzumachen.
why.bases.win|Die letzte gegnerische Basis ist weg.
why.bases.loss|Unsere letzte Basis ist weg.
why.legacy.win|Keine gegnerische Basis steht mehr.
why.legacy.loss|Keine unserer Basen steht mehr.
why.squads.win|Das Feld gehört deinen Trupps.
why.squads.loss|Das Feld gehört den gegnerischen Trupps.
why.sd.win|Du hast die entscheidende Runde gewonnen.
why.sd.loss|Der Gegner hat die entscheidende Runde gewonnen.
why.defend.win|Die letzte Welle zerbrach an deinen Gräben.
why.defend.loss|Das Hauptquartier ist verloren.
why.time.win|Die Zeit ist um, und du hast mehr übrig als sie.
why.time.loss|Die Zeit ist um, und sie haben mehr übrig als du.
why.hold.win|Du hast die Flagge lange genug gehalten.
why.hold.loss|Sie haben die Flagge lange genug gehalten.
why.men.win|Auf der anderen Seite steht niemand mehr auf den Beinen.
why.men.loss|Keiner deiner Männer steht mehr auf den Beinen.
why.hq.win|Ihr Hauptquartier ist gefallen.
why.hq.loss|Das Hauptquartier ist verloren.
why.waves.win|Die letzte Welle zerbrach an deinen Gräben.
why.left.win|Die andere Seite hat das Feld verlassen.
why.left.loss|Du hast das Feld verlassen.
why.gave.win|Der Gegner hat das Feld geräumt.
why.gave.loss|Du hast das Feld geräumt.
why.gave|Du hast das Feld geräumt.
why.alone|Du hast aufgegeben. Deine Seite hat ohne dich gewonnen.
why.theygave|Der Gegner hat das Feld geräumt.
why.side|{n} behauptet das Feld.
why.none|Niemand behauptet das Feld.
lobby|Zurück in den Raum
lobby.loss|Revanche, selbe Lobby
lobby.win|Noch einmal, selbe Lobby
lobby.h|Wer mitkommt, steht wieder in derselben Lobby
why.side.p|{n} behaupten das Feld.
#rep
title|Gefechtsbericht
tab.battle|Die Schlacht
tab.plans|Ihre Pläne
tab.numbers|Zahlen
lay.ground|Gelände
lay.routes|Wege
lay.fallen|Gefallene
u.men|{n} von {m} Mann
u.way|{n} m gegangen
u.up|{n} Beförderung
u.ups|{n} Beförderungen
u.gone|verloren bei {t}
plan.ok|Ging auf
plan.no|Wurde nichts daraus
helpers|Brachten die meisten wieder auf die Beine
h.many|Mann
h.one|Mann
promoted|Befördert
noups|Niemand wurde befördert.
noup|nicht befördert
upto|{k}, {r}
fellat|fiel bei {t}
ev.promo|{n}
ev.promo.t|{r}, {s}. Für das, was er hier tat, ist er jetzt {k}.
rankn.0|Soldat
rankn.1|Gefreiter
rankn.2|Unteroffizier
rankn.3|Feldwebel
tab.losses|Verluste
tab.men|Die Männer
play|Abspielen
time|Zeit
first|Zum Anfang
last|Zum Ende
copy|Als Text kopieren
min|{n} Min
at|bei {t}
cv.tickets|Tickets
cv.men|Männer im Feld
cv.supply|Nachschub erhalten
human|Spieler
from|ab {t}
until|bis {t}
there|von {a} bis {b}
we|Deine Seite
they|Der Gegner
you|Du
you.in|dir
near|an Flagge {f}
nearby|unweit von Flagge {f}
field|im freien Feld
ev.start|Der Beginn
ev.start.t|{a} Meter Gelände mit {n} Flaggen. {p} Kommandeure brechen auf.
ev.first|Der erste Mann fällt
ev.first.t|{n}, {r}, {s}. Ursache: {c}.
ev.taken|Flagge {f} genommen
ev.taken.t|{s} hisst die Flagge und hält nun {n} von {m}.
ev.turned|Flagge {f} wechselt den Besitzer
ev.turned.t|{s} wirft die anderen aus dem Kreis und hält nun {n} von {m}.
ev.out|Eine Seite ist geschlagen
ev.out.t|{s} hat nichts mehr, womit sich kämpfen ließe.
ev.base|{k} fertig
ev.base.t|{p}, {w}.
ev.baselost|{k} verloren
ev.baselost.t|{p}, {w}.
ev.tank|Ein Panzer brennt
ev.tank.t|{p}: {k} ausgeschaltet{b}.
ev.heli|Ein Hubschrauber stürzt ab
ev.heli.t|{p}: {k} abgeschossen{b}.
byKind| durch {k}
ev.strike|{k}
ev.strike.t|Gerufen von {p}, {w}.
ev.worst|Die blutigste Minute
ev.worst.t|{n} Mann fallen binnen sechzig Sekunden {w}.
ev.lead|Die Führung wechselt
ev.lead.t|{s} liegt jetzt vorn, {a} zu {b} Tickets.
ev.quarter|Es wird knapp
ev.quarter.t|{s} hat noch {n} Tickets.
ev.end|Das Ende
ev.end.t|{s} behauptet das Feld. Tickets {n}.
ev.end.none|Niemand behauptet das Feld.
by.shot|Schüsse
by.rifle|Gewehrfeuer
by.mg|MG-Feuer
by.marks|ein Scharfschütze
by.cannon|eine Maschinenkanone
by.tank|eine Panzergranate
by.rocket|eine Rakete
by.shell|eine Granate
by.bomb|eine Bombe
by.frag|eine Handgranate
by.mine|eine Mine
by.drone|eine Drohne
by.blast|eine Explosion
by.bled|seine Wunden
by.fire|Feuer
by.crush|ein Fahrzeug
by.crash|ein Absturz
by.house|ein stürzendes Haus
c.shot|Schüsse
c.rifle|Gewehre
c.mg|Maschinengewehre
c.marks|Scharfschützen
c.cannon|Maschinenkanone
c.tank|Panzergranaten
c.rocket|Raketen
c.shell|Mörser und Artillerie
c.bomb|Bomben
c.frag|Handgranaten
c.mine|Minen
c.drone|Drohnen
c.blast|Explosionen
c.bled|Verblutet
c.fire|Feuer
c.crush|Überfahren
c.crash|Abstürze
c.house|Stürzende Häuser
g.fight|Kampf
g.build|Nachschub und Basen
n.out|Gegner außer Gefecht
n.killed|Davon tot
n.own|Durch eigenes Feuer
bled|{n} von {m} starben an ihren Wunden, bevor Hilfe kam.
wounds|starb an seinen Wunden
n.lost|Eigene Männer verloren
n.vkill|Fahrzeuge zerstört
n.vlost|Fahrzeuge verloren
n.saved|Verwundete gerettet
n.shots|Schüsse abgegeben
n.bases|Basen errichtet
n.earned|Nachschub erhalten
n.spent|Nachschub ausgegeben
n.left|Nachschub übrig
n.peak|Meiste Männer zugleich
players|{n} Spieler
men|Männer
vehicles|Fahrzeuge
buildings|Gebäude
hit|getötet
gone|verloren
why|{s}: was es gekostet hat
ours|Deine Seite
nobody|Niemand. Das ist die beste Zeile in diesem Bericht.
best|Beste Soldaten
squads|Beste Trupps
nohero|Niemand traf etwas, das sich aufzuschreiben lohnt.
fallen|Die Gefallenen
more|und {n} weitere
kills|{n} Abschüsse
kill|{n} Abschuss
k.many|Abschüsse
k.one|Abschuss
alive|kam heim
fell|fiel
left|{n} von {m} übrig
rank.0|Sdt.
rank.1|Gefr.
rank.2|Uffz.
rank.3|Fw.
ev.gave|Eine Seite gibt auf
ev.gave.t|{s} streckt die Waffen.
side.west|Der Westen
side.east|Der Osten
side.rebel|Die Rebellen
ev.taken.p|{s} hissen die Flagge und halten nun {n} von {m}.
ev.turned.p|{s} werfen die anderen aus dem Kreis und halten nun {n} von {m}.
ev.out.p|{s} haben nichts mehr, womit sich kämpfen ließe.
ev.gave.p|{s} strecken die Waffen.
ev.lead.p|{s} liegen jetzt vorn, {a} zu {b} Tickets.
ev.quarter.p|{s} haben noch {n} Tickets.
ev.end.p|{s} behaupten das Feld. Tickets {n}.
#lib
sub|Liegt nur auf diesem Rechner. Exportiere eine Datei, um sie zu teilen oder mitzunehmen.
saves|Gespeicherte Schlachten
replays|Aufzeichnungen
save|Gespeicherte Schlacht
replay|Aufzeichnung
date|Datum
length|Länge
result|Ergebnis
size|Größe
won|Gewonnen
lost|Verloren
draw|Unentschieden
auto|automatisch
go|Weiterkämpfen
watch|Ansehen
keep|Behalten
kept|Behalten
keep.h|Automatische Spielstände und Aufzeichnungen machen neueren Platz, außer du behältst sie.
rename|Umbenennen
export|Exportieren
export.h|Schreibt eine Datei, die jedes OpenFilade öffnen kann.
exported|Geschrieben: {n}
remove|Löschen
remove.t|„{n}“ verschwindet. Bis du einen weiteren löschst, kannst du ihn noch zurückholen.
undo|Zurückholen
undone|{n} ist wieder da
undo.d|Holt „{n}“ zurück, zuletzt gelöscht.
undo.o|Holt „{n}“ so zurück, wie es vor dem Überschreiben war.
import|Datei öffnen
import.h|Eine gespeicherte Schlacht (.ofsave) oder eine Aufzeichnung (.ofreplay)
imported|Hinzugefügt: {n}
badfile|Das ist keine Datei von OpenFilade, oder sie ist beschädigt
full|Kein Platz mehr. Lösch etwas oder exportiere es vorher.
gone|Dieser Eintrag ließ sich nicht mehr lesen
pick|Wähl links einen Eintrag.
empty.save|Noch keine gespeicherte Schlacht
empty.replay|Noch keine Aufzeichnung
none.save|Speichere im Pausenmenü oder lass es das Spiel tun: Optionen, Allgemein, Selbst speichern.
none.replay|Jede Schlacht wird von selbst aufgezeichnet und erscheint hier nach ihrem Ende.
other|Mit einer anderen Version aufgezeichnet. Sie kann anders ablaufen.
memory|Dieser Browser merkt sich nichts: Exportiere, was du morgen noch haben willst.
local|Wenig Platz in diesem Browser: Nur kurze Schlachten passen hinein.
code|Als Text kopieren
code.h|Die Aufzeichnung als ein langer Code: Füge ihn in eine Nachricht ein, und andere können die Schlacht ansehen.
coded|Kopiert, {n} Tausend Zeichen
code.no|Dieser Browser lässt das Spiel nicht kopieren. Exportiere stattdessen eine Datei.
code.cut|Das Ende des Codes fehlt
code.bad|Das ist nicht der Code einer Aufzeichnung
paste|Code einfügen
paste.h|Eine Aufzeichnung, die dir jemand als Text geschickt hat
paste.t|Füge hier den ganzen Code ein. Er beginnt mit OFR1.
#cre
sub|Wer das gemacht hat, und die freien Werke darin.
what|OpenFilade ist ein Strategiespiel über Gräben, Ruinen und Nachschub, das im Browser läuft. Es ist freie Software: Du darfst es spielen, lesen, ändern und weitergeben, nach der GNU General Public License, Version 3.
free|Es hat keinen Laden, kein Konto und keine Werbung. Solange du allein spielst, schickt es nirgendwohin etwas. Online spricht dein Browser mit freien öffentlichen Servern, die ihm andere Spieler finden helfen, und direkt mit denen, die mit dir spielen.
own|Programm, Kartengenerator, Bilder, Klänge und Texte wurden für dieses Spiel gemacht, wenn eine Liste rechts nichts anderes sagt.
parts|Werke anderer
none|Die Quellenlisten gehören nicht zu dieser Kopie. Sie liegen im Ordner assets des Quelltexts.
a.fonts|Schriften
a.tex|Oberflächen
a.ui|Menüs und Papier
a.audio|Klänge
a.audio/echo|Nachhall
a.audio/voice|Stimmen
a.audio/music|Musik
a.sfx|Klänge
a.fx|Feuer und Rauch
a.music|Musik
a.voice|Stimmen
a.models|Modelle
a.anim|Bewegung der Männer
a.libs|Programmbibliotheken
a.hdr|Himmel
a.audio/sfx|Geräusche
#foot
1|Freie Software unter der GNU GPL 3. Kein Konto, keine Werbung, keine Spur.
2|Alle Bilder, Klänge und Wörter darin dürfen geteilt werden. Die Mitwirkenden nennen jede Quelle.
#maps
title|Wähl das Gelände
gen|Kartengenerator
gen.d|Jedes Mal neues Gelände, nach deinem Maß
last|zuletzt
all|Alle Karten
all.h|Deine eigenen Karten und die vorbereiteten.
#fmap
golden_fields.d|Stoppeln, Hecken und drei Dörfer an einer Straße
panel_city.d|Betonblöcke im Schnee, Stockwerk für Stockwerk
frozen_village.d|Tiefe Wälder, ein Fluss, weiße Dächer
dry_wells.d|Drei Lehmdörfer zwischen kahlen Hügeln
green_river.d|Ein grüner Fluss durch leeren Sand
steelworks.d|Hallen, Schornsteine und Gleise im Hochsommer
two_bridges.d|Zwei Flüsse und zu wenige Übergänge
hedge_farms.d|Einsame Höfe, lange Felder, kein Versteck für Panzer
stone_halls.d|Alte Mauern und hohle Berge, Sand im Wind
seven_bells.d|Sieben Dörfer, alle zugleich zu halten
long_front.d|Zehn Dörfer, für große Seiten und lange Abende
iron_winter.d|Bahn und Fluss quer durch den Schnee
amber_country.d|Werk, Steinbruch, Stadt, goldene Wälder
wide_harvest.d|Weizen bis zum Horizont, mittendurch eine Bahn
palm_river.d|Ein Fluss zwischen den Seiten, vier Brücken
thirteen_bells.d|Dreizehn Flaggen auf fast drei Kilometern
long_winter.d|Hügel, Seen und ein Werk im tiefen Schnee
high_summer.d|Stadt, Werk, Bahn, Fluss, zwanzig je Seite
kingdom_of_sand.d|Städte mit Mauern, Burgen, Dünen, ein Fluss
clock_hill.d|Rote Dächer, ein grauer Fels, eine Uhr, die noch geht
white_quarry.d|Eine alte Stadt im Schnee, darüber ein Steinbruch
mill_ponds.d|Drei Dörfer zwischen Seen und nur eine Brücke
broken_gate.d|Eine Stadt mit Mauer, ein Fluss, zwei hohle Berge
golden_fields|Goldene Felder
panel_city|Plattenstadt
frozen_village|Winterdorf
dry_wells|Trockene Brunnen
green_river|Grüner Fluss
steelworks|Stahlwerk
clock_hill|Uhrenhügel
white_quarry|Weißer Steinbruch
mill_ponds|Mühlteiche
broken_gate|Zerbrochenes Tor
two_bridges|Zwei Brücken
hedge_farms|Heckenhöfe
stone_halls|Steinhallen
seven_bells|Sieben Glocken
long_front|Die lange Front
iron_winter|Eiserner Winter
amber_country|Bernsteinland
wide_harvest|Weite Ernte
palm_river|Palmenfluss
thirteen_bells|Dreizehn Glocken
long_winter|Langer Winter
high_summer|Hochsommer
kingdom_of_sand|Reich aus Sand
#rules
title|Plätze und Regeln
sub|Wer auf welcher Seite kämpft, wer führt und was zählt.
#qm
title|Schnelle Partie
text|Wir suchen Spieler mit deiner Version. Du kannst die Menüs derweil weiter benutzen.
size|Größe
mode|Spiel
want.skirmish|Gefecht
want.front|Frontlinien
want.any|Egal
find|Partie suchen
search|Suche nach {what}
looking|{n} Spieler suchen gerade
found|Partie gefunden
setup|Wird vorbereitet
accept|Ich bin dabei
decline|Jetzt nicht
wait|noch nicht
yes|dabei
no|nicht jetzt
others|Warten auf {n}.
people|Hier spielen Menschen, nicht der Computer.
counts|Hier spielen Menschen, nicht der Computer. Es zählt für Punkte und Wertung. Kämpft ihr für zwei verschiedene Armeen, bewegt sich auch die schwächste Stelle zwischen ihnen.
step.host|Der Gastgeber baut die Karte
step.join|Du trittst der Schlacht bei
leave|Verlassen
again.declined|Jemand hat abgelehnt. Die Suche geht weiter.
again.gone|Ein Spieler ist gegangen. Die Suche geht weiter.
looking.1|Noch sucht sonst niemand
#lob
host|Partie eröffnen
host.d|Du wählst Gelände und Regeln. Jeder Rechner berechnet die Schlacht selbst, nur Befehle gehen über die Leitung.
host.h|Öffnet einen Raum. Freunde kommen mit seinem Code herein, andere über die Liste.
host.t|Jeder Rechner berechnet die ganze Schlacht, also bestimmt der langsamste das Tempo.
game|Spiel
game.h|Was gespielt wird. Jeder behält seinen Platz.
list|Wer sie findet
list.1|Jeder
list.0|Nur mit dem Code
pass|Passwort
pass.t|Der Gastgeber hat diese Partie abgeschlossen.
pass.no|keines
open|Raum öffnen
code|Code
code.h|Der Code eines Freundes. Er sieht ihn in seinem Raum.
join|Beitreten
team|Team {n}
free|Freier Platz
sit.h|Diesen Platz nehmen.
bot|Computer
bot.h|Ein Computergeneral nimmt diesen Platz, mit eigenen Männern, Nachschub und Basen.
freeit|Diesen Platz für einen Spieler freigeben
shut|Diesen Platz wegnehmen
more|Ein Platz mehr
kick|Wegschicken
kick.t|{name} wegschicken?
kick.d|Er kann nicht in diese Partie zurück.
hosts|Gastgeber
ready|bereit
notready|nicht bereit
away|abwesend
load|lädt {n} %
chat|Gespräch
say|Schreib etwas, Enter sendet es
invite|Einladung kopieren
invite.h|Kopiert einen Link, der direkt in diesen Raum führt.
invited|Einladung kopiert. Schick sie deinen Freunden.
leave|Verlassen
leave.t|Diesen Raum verlassen?
leave.d|Dein Platz wird frei.
leave.h|Du bist der Gastgeber. Der Raum schließt für alle.
start|Schlacht beginnen
stop|Anhalten
setready|Ich bin bereit
unready|Noch nicht
s.alone|Sonst ist niemand hier. Gib deinen Freunden den Code {c} oder setz den Computer auf einen Platz.
s.wait|{name} ist noch nicht bereit.
s.waitn|{n} Spieler sind noch nicht bereit.
s.all|Alle sind bereit.
s.host|{name} startet gleich.
s.you|Alle warten auf dein Zeichen.
s.count|Start in {n}
s.runs|Die Schlacht läuft.
invited.c|Code {c} kopiert. Schick ihn deinen Freunden, zusammen mit der Adresse dieser Seite.
invite.r|Kopiert den Code. Solange du hier bist, führt auch die Adresse dieser Seite direkt in diesen Raum.
opening|Öffne
end|noch auf dem Feld
s.alone.d|Noch ist niemand da. Lade jemanden ein oder setz den Computer auf einen Platz.
part.t|Deine Lobby verlassen?
part|Dort mit dir: {who}.
part.n|{n} weitere
part.yes|Verlassen
part.no|Dort bleiben
#mul
games|Offene Partien
others|Andere Versionen
others.d|Diese Spieler haben eine andere Version des Spiels. Einer von euch muss zuerst erneuern.
show|Zeigen
show.h|Nur Partien mit freiem Platz oder alle.
show.open|Freie Plätze
show.all|Alle Partien
mode|Spiel
mode.h|Welche Art von Partie.
all|Alle
lock|Verschlossen
lock.h|Partien mit Passwort.
shown|Zeigen
hidden|Verbergen
find|Name des Gastgebers
find.h|Die ersten Buchstaben genügen. Findet Partien in aller Welt, nicht nur die der Liste.
seats|{a} von {b} Plätzen
runs|läuft
take|läuft, eine Armee frei
takes|läuft, {n} Armeen frei
away|Gastgeber fort
full|voll
newer|neuer, {v}
older|älter, {v}
other|andere Version
oth|anderer Stand
new|neuer als deine
old|älter als deine
none|Keine Partie gewählt
none.d|Ihre Karte und ihre Spieler erscheinen hier.
nofit|Keine Partie passt zu deinen Filtern.
nobody|Gerade hat niemand eine Partie offen. Sei der Erste.
d.host|Gastgeber
d.mode|Spiel
d.seats|Plätze
d.ver|Version
bot|ein Computer
bots|{n} Computer
runs.d|Diese Schlacht ist im Gang. Du kannst nur zusehen.
takes.d|Diese Schlacht ist im Gang. Du übernimmst eine Armee, die bisher der Computer geführt hat.
away.d|Der Gastgeber ist nicht an seinem Rechner.
lock.d|Du brauchst das Passwort des Gastgebers.
open.d|Ein Klick bringt dich hinein.
find.r|Die ersten Buchstaben genügen.
here|Gerade hier
does.here|sieht sich um
does.search|sucht eine Partie
does.lobby|in einer Lobby
does.battle|im Gefecht
here.1|Noch jemand hat das Spiel offen und spielt allein.
here.n|{n} andere haben das Spiel offen und spielen allein.
here.more1|Noch jemand hat das Spiel offen und spielt allein.
here.moren|{n} weitere haben das Spiel offen und spielen allein.
here.d|Such eine Partie oder eröffne eine: Alle sehen sie in der Liste.
here.none|Du bist gerade allein hier. Schick deinen Freunden die Adresse dieser Seite, oder eröffne eine Partie und gib ihnen den Code.
#wait
title|Warten auf die anderen
text|Die Schlacht beginnt, wenn alle da sind.
in|da
load|lädt {n} %
join|kommt
lost|ausgefallen
here|kommt
away|abwesend
#bench
go|Test starten
again|Nochmal testen
runs|Leistungstest
left|noch {n} s
fps|{n} pro Sekunde
with|Qualität {q}, Fenster {w} × {h}
avg|Bilder pro Sekunde im Schnitt
low|In den schlimmsten Momenten, pro Sekunde
worst|Längstes Warten auf ein Bild
chart|Bilder pro Sekunde während des Flugs
tip|{n} pro Sekunde nach {s} s
part.over|Von weit oben
part.town|Dorf
part.fight|Feuergefecht
part.near|Ganz nah
say.up|Dein Rechner hat Kraft übrig. „{q}“ ist einen Versuch wert.
say.stay|Diese Qualität passt zu deinem Rechner. Lass sie so.
say.down|Das ist zu viel für flüssige Bewegung. „{q}“ läuft viel besser.
say.least|Das ist schon die leichteste Qualität. Ein kleineres Fenster oder eine niedrigere Auflösung in den Optionen hilft weiter, ebenso das Schließen anderer Programme.
use|Zu „{q}“ wechseln
used|Jetzt auf „{q}“ gestellt.
set|Optionen öffnen
pc|Dieser Rechner
gpu|Grafik
none|keine Grafikkarte in Benutzung
cpu|Prozessor
cores|{n} Threads
win|Fenster
drawn|Gezeichnet mit
plan|Wohin die Kamera fliegt
soft|Der Prozessor zeichnet jedes Bild, und das ist langsam. Schalte in den Einstellungen deines Browsers die Hardwarebeschleunigung ein.
#done
|Fertig
#sk
edge|Kartenrand
far|zu weit
wall|Eine Mauer hält auf
hedge|Eine Hecke verbirgt
pin|Ein Trupp hält nieder
flank|der andere geht herum
rockets|Raketen für einen Panzer
front|vorn
side|Seite
rear|hinten
over|Kugeln fliegen darüber, Splitter bleiben draußen
step|Tritt
live|zu leben
medic|mit Sanitäter
new|wie neu
alone|allein im Kreis
man|ein Mann
base|eine Basis
behind|eine Flagge zurück
bleed|−1 alle {n} s
s|{n} s
m|{n} m
day|ein Tag, ein Sektor
nobase|keine Basis
target|Ziel
set|setzen
fuse|Zünder
wave|nächste Welle
hq|dein Hauptquartier
click|Rechtsklick
pull|und ziehen: Dorthin blicken sie
roof|bis zum Dach
tooclose|zu nah
reach|so weit
ring|erst gekauft, dann gesetzt
up|Hände hoch
home|zurück zur Basis
better|zielt mit jedem Rang besser
sees|gesehen
hidden|verborgen
both|jede Einheit, jede Seite
hold|halten: was er sieht
#err
draw|Das Bild ist ausgefallen. Die Schlacht geht weiter. Speichere sie und lade dann die Seite neu.
#sav
quick|Schnellspeicherung
auto|Vom Spiel gesichert
#upd
battle|Das Spiel wurde erneuert. Deine Schlacht ist gesichert: drück auf Fortsetzen.
#wk
find|Handbuch durchsuchen
found|{n} Seiten
nothing|Nichts gefunden. Versuch ein kürzeres Wort.
see|Weiterlesen
tab.war|Krieg online
tab.war.h|Eine Front für alle: was zählt, wer führt und warum dein Name dir gehört.
wfront|Die Front
wfront.l|Eine Front für alle, die spielen. Am Ersten jedes Monats beginnt sie neu.
wfront.1|Drei Armeen halten am Anfang je 25 Sektoren. Jeder Sektor hat sein eigenes Schlachtfeld.
wfront.2|Jeder Sektor hat einen Griff von 0 bis 100. Ein gewonnener Angriff nimmt etwas davon weg, mit mehr Leuten mehr. Eine gewonnene Verteidigung gibt genauso viel zurück: Zu kommen hilft auch dann, wenn du nur jede zweite gewinnst.
wfront.3|Bei 0 wechselt der Sektor den Besitzer. Danach ist er bis Mitternacht UTC sicher.
wfront.4|Drei Sektoren sind jeden Tag heiß. Schlachten dort zählen doppelt.
wfront.5|Um Mitternacht UTC erholen sich ruhige Sektoren, und die Generäle bewegen von sich aus etwa einen Sektor.
wfront.6|Am Ende des Monats hat die Armee mit den meisten Sektoren gewonnen. Die besten Namen bleiben bei den früheren Saisons stehen.
wcount|Schlachten, die zählen
wcount.l|In der Mitte sitzt kein Schiedsrichter. Wer gekämpft hat, unterschreibt das Ergebnis.
wcount.1|Eine Schlacht zählt ab drei Minuten, unter acht Minuten nur zum Teil. Jeder Computer unterschreibt das Ende für sich, und wenn beide Seiten denselben Sieger nennen, steht es fest.
wcount.2|Punkte steigen nur: für Zeit, für Siege, für große Schlachten. Sie führen durch sechzehn Ränge und beginnen jeden Monat neu.
wcount.3|Die Wertung steigt und fällt. Sie sagt, wie stark jemand ist.
wcount.4|Wer davonläuft, verliert so viel Wertung wie bei einer ganzen Niederlage, und es steht in seinem Buch.
wcount.5|Gegen dieselben Leute zählt die zweite Schlacht am Tag halb, die dritte ein Viertel, jede weitere nichts.
wcount.6|Nur gegen Generäle gibt es ein Zehntel der Punkte und keine Wertung.
wseats|Plätze und Generäle
wseats.l|Bis zu 40 Plätze auf zwei bis vier Seiten. Wo niemand sitzt, führt ein General.
wseats.1|Niemand muss warten, bis es voll ist. Wenn die Schlacht beginnt, nehmen Generäle die freien Plätze.
wseats.2|Wer später kommt, übernimmt die Armee eines Generals mit allem, was er gebaut hat. Er bekommt Punkte für seine Zeit, seine Wertung bleibt, wie sie ist.
wseats.3|Wer gehen muss, wird von einem General ersetzt und kann zurückkommen.
wseats.4|Geht der Gastgeber, führt einer der anderen die Schlacht weiter.
wseats.5|Eine verlorene Schlacht kann man gemeinsam beenden: im Menü, Unsere Seite fragen: aufgeben? Mehr als die Hälfte muss zustimmen, und höchstens jeder Fünfte darf dagegen sein.
wally|Bündnisse
wally.l|Bis zu 100 Leute unter einem Namen. Sein Kürzel steht vor deinem, an der Front und im Gefecht.
wally.1|Jeder kann eins gründen: ein Name, zwei bis fünf Buchstaben, ein Wappen.
wally.2|Die Tür ist offen, auf Anfrage oder geschlossen. Durch eine offene Tür kommt, wer drei Schlachten hinter sich hat.
wally.3|Der Anführer und bis zu sechs Offiziere entscheiden, wer hereinkommt.
wally.4|Du kannst Schlachten eröffnen, in die nur eure Leute hineinkommen.
wally.5|Es hat eine eigene Halle. Was dort gesagt wird, lesen nur seine Mitglieder.
wally.6|Was seine Leute gewinnen, zählt für seine Zeile in den Rängen.
wwho|Dein Name
wwho.l|Kein Konto, keine Mailadresse, kein Passwort. Du bist ein Schlüssel, der in diesem Browser liegt.
wwho.1|Bewahr den Schlüssel als Datei auf. Dein Feldbuch macht das für dich, und mit der Datei bist du auf jedem Computer derselbe.
wwho.2|Geht der Schlüssel verloren, sind auch Name, Rang und Bündnis verloren. Niemand kann sie zurückholen.
wwho.3|Zwei Leute können gleich heißen. Die vier Zeichen dahinter kommen aus dem Schlüssel und unterscheiden sie.
wwho.4|Jemand stört: Klick auf seinen Namen. Du kannst ihn stumm schalten, für immer sperren oder melden.
wwho.5|In einer Schlacht reden die Computer direkt miteinander. Darum können die anderen die Adresse von deinem sehen.
wroll|Appell
wroll.l|Eine Stunde am Tag, zu der kommt, wer gegen Menschen kämpfen will.
wroll.1|Jeder Teil der Welt hat seine eigene Stunde. Die Front zeigt sie nach der Uhr deines Computers.
wroll.2|Von einer Viertelstunde vorher bis drei Viertelstunden danach brennt daneben ein Licht.
wroll.3|Zu jeder anderen Zeit nehmen Generäle die freien Plätze, und wer später kommt, übernimmt von einem von ihnen.
wroll.4|Eine Halle fasst etwa 200 Leute. Die nächste ist einen Klick entfernt, und die Front ist in allen dieselbe.
tab.modes|Spielarten
tab.how|So funktioniert es
tab.infantry|Infanterie
tab.vehicles|Fahrzeuge
tab.support|Luftunterstützung
tab.buildings|Gebäude
tab.defences|Stellungen
tab.armies|Armeen
tab.keys|Steuerung
tab.modes.h|Sechs Arten zu kämpfen, und was jede entscheidet.
tab.how.h|Die Regeln hinter dem Krieg, ein Gedanke je Seite.
tab.infantry.h|Jeder Trupp mit Männern, Waffen und Preis.
tab.vehicles.h|Jedes Fahrzeug, was es trägt und was es stoppt.
tab.support.h|Hilfe von außerhalb der Karte: erst gekauft, dann gesetzt.
tab.buildings.h|Woher Männer und Maschinen kommen.
tab.defences.h|Gräben, Draht, Bunker und alles andere, was eine Linie hält.
tab.armies.h|Westen, Osten und Rebellen nebeneinander.
tab.keys.h|Maus und Tasten auf einer Seite, mit deiner eigenen Belegung.
skirmish.l|Das Hauptspiel. Zwei bis vier Seiten mit je bis zu zwanzig Kommandeuren kämpfen um die Flaggen.
skirmish.1|Jeder beginnt mit einem Hauptquartier, etwas Nachschub und wenigen Männern. Den Rest baust und bildest du selbst aus.
skirmish.2|Steht eine Seite {hold} Sekunden allein im Kreis einer Flagge, gehört sie ihr. Von da an schickt die Flagge Männer und schadet der anderen Seite.
skirmish.3|Jede Seite beginnt mit Tickets. Ein Gefallener kostet eins, eine verlorene Basis {hq}, und weniger Flaggen als der Gegner kosten alle paar Sekunden mehr.
skirmish.4|Geschlagen ist, wer keine Tickets mehr hat oder weder Basis noch Mann.
skirmish.5|Letzte Basis ist die alte Art: keine Tickets, und der Krieg ist aus, wenn die letzte gegnerische Basis fällt.
front.l|Ein ganzer Krieg auf einem Kartentisch. Du planst einen Tag, schlägst seine Schlacht und lebst am Morgen mit dem, was übrig ist.
front.1|Das Land ist in Sektoren geteilt. Jeden Tag greifst du einen an, der dein Gebiet berührt, oder hältst einen, der gleich angegriffen wird.
front.2|Moral ersetzt die Tickets. Verlorene Schlachten, Männer und Sektoren zehren sie auf.
front.3|Deine Einheiten behalten Namen, Ränge und Lücken von einer Schlacht zur nächsten. Vor jeder bestimmst du, wer in der ersten Welle steht, wer auf deinen Ruf heranfährt und wer den Rest der Front bewacht.
front.4|Jede Seite hat einen Sektor mit ihrem Hauptquartier, angreifbar nur aus zwei der Sektoren ringsum. Wer ihn oder alle Moral verliert, hat den Krieg verloren.
front.5|In der Schlacht fällt ein Hauptquartier, wenn drei Gegner drei Minuten danebenstehen und niemand zu Hilfe kommt. Wird es Nacht, hat der Verteidiger gehalten.
front.6|Der Krieg bleibt, wo er ist, wenn du gehst. Komm an einem anderen Tag wieder und mach weiter.
squads.l|Keine Basen und kein Laden. Du führst die Gruppe, die du gewählt hast, und sonst kommt niemand, außer die Regeln sagen es.
squads.1|Wähl deine Gruppe vor der Schlacht. Jeder Trupp und jedes Fahrzeug kostet einen Teil eines festen Budgets.
squads.2|Halte die Flagge in der Mitte die vereinbarte Zeit, oder lass keinen der anderen Seite auf den Beinen.
squads.3|Alle deine Minuten zählen zusammen. Verlierst du die Flagge eine Weile, geht nichts davon verloren.
squads.4|Hilf deinen Verwundeten auf. Nirgends ist ein einzelner Mann so viel wert.
sd.l|Eine Seite bringt eine Ladung, die andere hält sie vom Ziel fern. Kurze Runden, keine Basen, jeder Mann zählt.
sd.1|Ein Angreifer muss einige Sekunden am Ziel bleiben, um die Ladung zu setzen. Dann brennt der Zünder.
sd.2|Ein Verteidiger kann sie entschärfen, wenn er sie erreicht und lange genug lebt.
sd.3|Die Zeit ist auf der Seite der Verteidiger. Läuft sie ab und nichts ist gesetzt, gehört die Runde ihnen.
sd.4|Eine Partie hat mehrere Runden. Zur Halbzeit tauschen die Seiten, und in jeder Runde sind die Gruppen wieder vollzählig.
defend.l|Du hältst ein Hauptquartier, und sie kommen immer wieder, jede Welle größer als die davor.
defend.1|Zuerst hast du Zeit zum Graben. Bist du früher bereit, ruft ein Knopf die Welle sofort.
defend.2|Ein dicker roter Pfeil auf der Karte zeigt, woher die nächste Welle kommt. Es können auch zwei oder drei sein.
defend.3|Es beginnt mit einem Spähtrupp. Später kommen Panzer, Geschütze und Hubschrauber, und Panzer, die ihre eigene Brücke über deinen Fluss legen.
defend.4|Bis zu vier Kommandeure können die Linie gemeinsam halten. Die Wellen wachsen mit.
defend.5|Du verlierst, wenn gegnerische Infanterie zu lange allein im Hauptquartier steht oder wenn es zerstört wird.
sandbox.l|Ein Feld zum Ausprobieren. Niemand zählt und niemand gewinnt.
sandbox.1|Setz jede Einheit und jedes Gebäude jeder Seite ab, wohin du zeigst.
sandbox.2|Preise, Wartezeiten und der Bedarf an Forschung lassen sich einzeln abschalten.
sandbox.3|Der Gegner kann fehlen, als Ziel stillstehen oder kämpfen wie in einem Gefecht.
sandbox.4|Der beste Ort, um zu lernen, wie viele Raketen ein Panzer verträgt und was ein Bombenteppich von einem Graben übrig lässt.
supply|Nachschub
supply.l|Nachschub bezahlt alles, und er kommt auf Rädern.
supply.1|Jede Basis braucht Nachschub-Lkws. Sie fahren die ganze Schlacht ohne Befehl zwischen Kartenrand und Basis.
supply.2|Je länger der Weg, desto größer die Ladung. Beim Setzen einer Basis zeigt die Zahl am Mauszeiger, was jede Lieferung bringen wird.
supply.3|Mehr als drei Lkws kann eine Basis nicht nutzen.
supply.4|Lkws haben keine Panzerung. Jag seine und bewach die Straße deiner eigenen.
supply.5|Rekruten sind die andere Hälfte: Jede Flagge schickt ihrer Seite {menmin} Mann in der Minute, die Basis weitere {menhq}, solange sie steht.
base|Basen und Bauen
base.l|Jedes Gebäude steht nahe einer Basis, und jede Basis beginnt mit einem Bagger.
base.1|Der Bagger errichtet Gebäude und gräbt lange Gräben. Ohne ihn wächst du nicht mehr.
base.2|Die Kaserne bildet Infanterie aus, die Fabrik baut Fahrzeuge, das Forschungszentrum öffnet die bessere Hälfte der Karten. Die Rebellen haben dafür einen Radarwagen.
base.3|Männer und Fahrzeuge nahe einer Basis füllen ihre Munition von selbst auf.
base.4|Du kannst ein Gebäude wieder abreißen und bekommst den halben Preis zurück.
base.5|Eine verlorene Basis kostet {hq} Tickets. Bau keine, die du nicht halten kannst.
flags|Flaggen
flags.l|Flaggen entscheiden ein Gefecht. Sie bringen Männer und lassen die andere Seite bluten.
flags.1|Steh {hold} Sekunden allein im Kreis und die Flagge gehört dir. Mit mehr Männern geht es schneller.
flags.2|Ein einziger Gegner im Kreis hält die Uhr an.
flags.3|Die Seite mit weniger Flaggen verliert alle {bleed} Sekunden ein Ticket für jede Flagge Rückstand.
flags.4|Flaggen stehen an echten Orten: ein Platz, ein Stützpunkt, ein Hof. Nimm erst die Häuser ringsum, dann die Flagge.
flags.5|Lass jemanden zurück. Eine leere Flagge gehört dem nächsten Lkw voller Männer.
tickets|Tickets
tickets.l|Tickets sind der Atem einer Seite. Sind sie weg, ist es vorbei.
tickets.1|Ein Mann kostet ein Ticket, wenn er stirbt, nicht wenn er fällt. Bring deine Verwundeten heim, und du behältst es.
tickets.2|Eine verlorene Basis kostet {hq}.
tickets.3|Weniger Flaggen als der Gegner kosten alle {bleed} Sekunden eins, für jede Flagge Rückstand.
tickets.4|Mit Zeitgrenze gewinnt, wer mehr Tickets hat, wenn die Uhr stehen bleibt.
orders|Befehle
orders.l|Du sagst wohin. Deine Männer finden heraus wie: welche Mauer, welche Tür, wer wen deckt.
orders.1|Linksklick wählt einen Trupp, ein Rahmen viele, ein Doppelklick alle dieser Art auf dem Bildschirm.
orders.2|Rechtsklick tut das Naheliegende: hingehen, angreifen, hineingehen, einsteigen, reparieren.
orders.3|Halt die rechte Taste und zieh. Die Linie ist die Richtung, in die sie blicken werden.
orders.4|Klick dieselbe Stelle noch einmal, und sie rennen. Mit Umschalt kommt ein Befehl ans Ende der Liste.
orders.5|Halt ist [stop], Feuer halten ist [hold], und [retreat] bringt einen Trupp hinter seinem eigenen Rauch heraus.
orders.6|All das geht auch, während die Schlacht angehalten ist: [pause].
view|Das Feld sehen
view.l|Die Schlacht ist größer als der Bildschirm. Lern dich umzusehen, und die Hälfte ist gewonnen.
view.1|Schieb den Bildrand oder nimm die Bewegungstasten. Das Mausrad zoomt zum Zeiger, bis die ganze Karte zu sehen ist.
view.2|Weit oben werden Einheiten, die dicht stehen, zu einem Zeichen mit ihrer Zahl. Ein Klick wählt sie alle.
view.3|Halt [lens], um zu sehen, was die gewählte Einheit sehen kann und wo Deckung liegt.
view.4|[event] springt zum letzten Ereignis, [follow] bleibt bei der gewählten Einheit.
view.5|In einem Haus zeigen [floorUp] und [floorDown] ein Stockwerk nach dem anderen.
cover|Deckung
cover.l|Im Freien halten Männer Sekunden durch. Hinter der richtigen Mauer den ganzen Tag.
cover.1|Mauern, Gräben, Wracks und Häuser halten Kugeln auf. Hecken und Büsche verbergen dich nur.
cover.2|Hinter Deckung schießt ein Mann auch genauer, weil er sein Gewehr auflegen kann.
cover.3|Wer rennt, trifft so gut wie nichts. Lass einen Trupp schießen, während der andere sich bewegt.
cover.4|Liegen macht einen Mann kleiner und langsamer. Deine Männer wählen das selbst, wenn du nichts anderes sagst.
cover.5|Deckung hat eine Richtung. Wer von der Seite kommt, findet dieselben Männer ohne sie.
pin|Niederhalten
pin.l|Auch eine Kugel, die vorbeigeht, hat ihre Arbeit getan.
pin.1|Schüsse, die nah vorbeigehen, drücken Männer zu Boden. Erst schießen sie schlecht, dann gar nicht mehr, dann rühren sie sich nicht.
pin.2|Maschinengewehre können das am besten, und Granaten tun es allen ringsum an.
pin.3|Ein niedergehaltener Trupp ist der Moment für Granaten und den Weg außen herum.
pin.4|Erfahrene bleiben länger ruhig, und ein Truppführer beruhigt die Männer um sich.
pin.5|Ist es dein Trupp, der unten liegt: erst Rauch, dann [retreat].
house|Haus um Haus
house.l|Ein Haus ist eine Festung, bis jemand einen Panzer bringt.
house.1|Rechtsklick auf ein Haus, und der Trupp geht hinein, erst mit Granaten, Stockwerk für Stockwerk bis zum Dach.
house.2|Der Angreifer zahlt. Nimm zwei Trupps für ein besetztes Haus und halt die Fenster nieder, bevor sie über die Straße gehen.
house.3|Maschinengewehre und Scharfschützen mögen die oberen Fenster, Raketenschützen Ecken.
house.4|Panzergranaten und Bomben holen Wände und Decken herunter, und alle, die darauf stehen.
house.5|Pioniere sprengen ein Loch, wo keine Tür ist.
trench|Gräben
trench.l|Ein Graben macht aus neun Mann eine Mauer.
trench.1|Der Bagger gräbt lange Linien. Soldaten graben die schmalen mit ihren Spaten.
trench.2|Kugeln und Splitter gehen über die Männer hinweg. Nur was von oben hereinfällt, trifft sie.
trench.3|Der Schützengraben hat einen Tritt zum Schießen, der Verbindungsgraben bringt Männer ungesehen nach vorn, im Unterstand wartet man den Beschuss ab.
trench.4|Setz Draht davor, um sie aufzuhalten, und ein Maschinengewehr, wo es daran entlangschießen kann. Genau das bedeutet flankierendes Feuer.
trench.5|Schwere Granaten zerschlagen einen Graben und schütten ihn zu. Grab ihn neu, bevor der nächste Angriff kommt.
armour|Gegen Panzer
armour.l|Panzerung ist vorn dick und hinten dünn. Alles andere folgt daraus.
armour.1|Ein Panzer verträgt vorn {tf} Raketen oder {sf} Panzergranaten, an der Seite {ts} Raketen und hinten {tr}.
armour.2|Eine Lenkrakete tötet von jeder Seite, bis {atgm} Meter weit.
armour.3|Gewehre bewirken nichts. Schwere Maschinengewehre schaden Lkws und leichten Transportern.
armour.4|Zeig ihm die Front. Halt [turn], während du den Befehl gibst, und ein Fahrzeug weicht zurück, ohne zu wenden.
armour.5|Schick Infanterie mit. Ein Panzer allein in einer Straße ist blind, und es braucht nur einen Mann mit einem Rohr.
armour.6|Minen, Panzersperren und breite Gräben halten auf, was du nicht abschießen kannst. Ein Brückenpanzer kommt über den Graben.
guns|Mörser und Artillerie
guns.l|Geschütze treffen Orte, keine Männer. Denk daran, wo er sein wird, wenn die Granaten landen.
guns.1|Mörser reichen von {mortarmin} bis {mortar} Meter. Näher sind sie hilflos.
guns.2|Die Haubitze reicht {howitzer} Meter. Sie braucht {setup} Sekunden bis zum ersten Schuss und {pack}, bis sie abrücken kann.
guns.3|Raketenwerfer leeren sich in Sekunden und decken einen ganzen Kreis ein. Dann brauchen sie einen Munitionswagen.
guns.4|Ein Volltreffer tötet sofort, ein naher verwundet und hält nieder.
guns.5|Deine eigenen Granaten fragen nicht, wessen Männer dort stehen.
air|Flugzeuge und Schläge
air.l|Wem der Himmel gehört, der wählt den Ort der Schlacht, solange es unten ruhig bleibt.
air.1|Hubschrauber kommen vom Landeplatz und kehren dorthin zurück für Sprit, Raketen und Reparatur.
air.2|Zwei Mann mit einer Rakete kosten {manpads} Nachschub und reichen {sam} Meter. {heli} Treffer holen einen Kampfhubschrauber herunter.
air.3|Schläge kauft man wie eine Einheit und setzt sie dann: ein Ring für Jets und Bomben, eine Linie für Feuer, Minen und den Teppich.
air.4|Jets, Bomber und Flugbomben lassen sich auf dem Anflug abschießen.
air.5|Ein Netz über dem Graben fängt eine Drohne, und ein Störfahrzeug stört alles im Umkreis von {jam} Metern.
air.6|Das Raketensilo braucht {arm} Minuten. Jeder wird gewarnt, und jeder wird kommen.
wounded|Verwundete
wounded.l|Wer zu Boden geht, ist nicht tot. Was du in den nächsten zwei Minuten tust, entscheidet.
wounded.1|Er hat etwa {wound} Sekunden, und weniger mit jedem weiteren Treffer.
wounded.2|Jeder Kamerad bringt ihn in {mate} Sekunden auf die Beine, ein Sanitäter in {medic}.
wounded.3|In einem der {beds} Betten eines Sanitätszelts ist er nach einer halben Minute wie neu.
wounded.4|Sanitätswagen fahren von selbst los. Ein Krankenwagen fährt weiter und bringt {seats} auf einmal zurück. Seine Sanitäter tragen keine Waffen.
wounded.5|Unter Feuer werfen sie ein Seil und ziehen. Gib ihnen Rauch.
prisoner|Gefangene
prisoner.l|Nicht jeder kämpft bis zum letzten Mann.
prisoner.1|Die Letzten eines geschlagenen Trupps heben manchmal die Hände. Der Trupp neben ihnen nimmt sie mit.
prisoner.2|In deiner Basis werden sie befragt. Eine Weile siehst du dann, wo der Gegner gebaut hat.
prisoner.3|Es geht auch andersherum. Deine Männer sind wieder frei, sobald ihre Bewacher tot sind.
prisoner.4|Sie ergeben sich, wenn sie niedergehalten, wenige und ohne Hoffnung sind. Kreis sie ein, schieß nicht nur auf sie.
ranks|Ränge
ranks.l|Männer lernen, wenn sie lange genug leben.
ranks.1|Kämpfen, Verwundete versorgen und Gelände nehmen bringen Erfahrung. Es gibt vier Ränge.
ranks.2|Mit jedem Rang zielt ein Mann besser, lädt schneller und bleibt länger ruhig.
ranks.3|Man sieht es: bessere Helme und Westen, dann Visiere, Lampen und Laser an den Gewehren.
ranks.4|Neue Männer in einem alten Trupp fangen unten an. Zieh ihn ab, bevor der letzte Erfahrene fällt.
ranks.5|Spezialkräfte kommen mit dem höchsten Rang.
view.6|Feindliche Gebäude bleiben verborgen, bis einer deiner Leute sie gesehen hat. Danach bleiben sie auf deiner Karte. Gräben und Krater sieht jeder.
base.6|Wer die letzte Basis verloren und keinen Bagger mehr hat, bekommt Hilfe: Nach 15 Sekunden kommt ein neuer Bagger, dazu der Nachschub für eine vorgeschobene Basis. Höchstens alle fünf Minuten.
#war
of|Der Krieg um {n}
how|So geht es
diary|Kriegstagebuch
new|Neuer Krieg
desk|Zurück an den Kartentisch
day|Tag
dayn|Tag {n}
supply|Nachschub
army|Einheiten
will|Moral
will.h|Moral beider Seiten. Sie sinkt mit verlorenen Schlachten, Männern und Gebieten. Wer null erreicht, gibt den Krieg auf.
cutoff|abgeschnitten
begin.t|Ein neuer Krieg
begin.d|Wähl die beiden Armeen und das Land. Die Karte zeigt, wo gekämpft wird.
begin|Krieg beginnen
other|Anderes Land
other.h|Zeichnet eine neue Karte mit denselben Einstellungen.
one|Nur eine Schlacht
one.h|Eine einzelne große Schlacht mit Hauptquartieren, Reserven und Stellungen, ohne den Krieg ringsum.
set.side|Du führst
set.side.h|Deine Armee für den ganzen Krieg.
set.foe|Gegen
set.foe.h|Die Armee auf der anderen Seite der Front.
set.theme|Land
set.theme.h|Jahreszeit und Klima jeder Schlacht.
set.size|Größe
set.size.h|Zahl der Sektoren. Ein kleines Land ist an einem Abend entschieden.
set.general|Sein General
set.general.h|Wie er seine Tage plant und seine Schlachten schlägt.
set.diff|Schwierigkeit
set.diff.h|Sein Nachschub, seine Zahl und wie schnell er denkt. 100 % ist ein fairer Krieg.
set.pace|Schlachten
set.pace.h|Wie viel Moral jede Seite in eine Schlacht mitbringt und wann die Nacht sie beendet.
size.small|Klein, 9 Sektoren
size.medium|Mittel, 14 Sektoren
size.large|Groß, 20 Sektoren
pace.short|Kurz, 15 Minuten
pace.normal|Normal, 30 Minuten
pace.long|Lang, 60 Minuten
k.hq|Hauptquartier
k.village|Dörfer
k.large|Viele Dörfer
k.farms|Bauernland
k.rivers|Flussland
k.city|Stadt
k.ruins|Alte Ruinen
is.own|deiner
is.foe|vom Gegner gehalten
morning|Morgen von Tag {n}
first|Die Front steht. Ab heute gibst du die Befehle.
night|{n} Nachschub kamen über Nacht.
night.man|Ein neuer Mann kam zu den Einheiten.
night.men|{n} neue Männer kamen zu den Einheiten.
night.cut|{s} hatte keinen Weg nach Hause mehr und ist gefallen.
night.cutfoe|Von allem abgeschnitten hat {s} aufgegeben und gehört dir.
threat|Die Späher sind sicher: Heute schlägt er bei {s} zu.
threat.maybe|Gefangene sprechen von einem Angriff auf {s}. Es kann eine List sein.
threat.weak|Bei {s} waren Motoren zu hören, aber nichts deutet auf einen Angriff.
threat.none|Kein Zeichen eines Angriffs. Er scheint sich einzugraben.
pick|Dein Plan für heute
pick.t|Wähl einen roten Sektor an der Front, um ihn anzugreifen, oder einen eigenen, um ihn zu halten oder zu verstärken. Du führst eine Schlacht am Tag.
wait|Auf seinen Angriff warten
wait.none|Den Tag verstreichen lassen
wait.h|Heute kein eigener Angriff. Einheiten, die nicht kämpfen, ruhen und füllen sich doppelt so schnell.
brings|Bringt
aday|{n} Nachschub am Tag
fort|Eingegraben
guess|Der Stab meint
odds.good|gute Aussichten
odds.even|kann so oder so gehen
odds.hard|es wird schwer
odds.bad|lieber nicht
attack|Angreifen
attack.h|Heute führst du den Angriff auf diesen Sektor. Die Einheiten auf Wache müssen derweil mit allem fertig werden, was er tut.
hold|Selbst halten
hold.h|Du erwartest ihn hier mit deinen Einheiten und führst die Verteidigung.
dig|Eingraben, {n}
dug|Gräbt heute
dig.h|Nester, Gräben und Draht stehen bereit, wenn der Sektor angegriffen wird. Eine Stufe am Tag, höchstens drei.
drop|Woanders hinsehen
safe|Diesen Sektor kann er heute nicht erreichen.
far|Noch berührt keines deiner Gebiete diesen Sektor.
far.hq|Sein Hauptquartier. Du brauchst zwei der Sektoren ringsum, bevor du herankommst.
plan.attack|Angriff auf {s}
plan.hold|{s} halten
g.army|Erste Welle
g.army.t|Steht auf dem Feld, wenn die Schlacht beginnt.
g.res|Reserve
g.res.t|Fährt heran, wenn du sie in der Schlacht rufst.
g.guard|Auf Wache
g.guard.t|Bleibt an der Front und fängt seine Angriffe anderswo ab.
card|{k}, geführt von {n} ({r}). {a} von {b} Mann.
card.v|{k}, Kommandant {n} ({r}). Zustand {h} %.
card.h|Klick schickt sie in die nächste Gruppe.
take|Nachschub dabei
take.h|Was du in der Schlacht ausgeben kannst. Was übrig bleibt, kommt zurück.
hire|Neue Einheit
hire.h|Kauf eine frische Einheit mit Nachschub. Sie kommt zur Reserve.
hire.t|Frische Einheiten kommen zur Reserve. Die Armee fasst {n} Einheiten.
go|Befehle geben
staff|Dem Stab überlassen
staff.h|Die Aussichten entscheiden die Schlacht, ohne dich. Meist kostet das mehr Männer.
hold.note|Schlägt er anderswo zu, kommen alle deine Einheiten verspätet als Reserve.
left|Die Schlacht um {s} ist nicht vorbei
left.save|Du bist mittendrin gegangen. Alles steht, wie du es gespeichert hast.
left.none|Du bist mittendrin gegangen, ohne zu speichern. Sie lässt sich von vorn schlagen.
goon|Weiterkämpfen
again|Von vorn schlagen
new.q|Der Krieg auf dem Tisch geht verloren.
new.y|Tisch abräumen
next|Nächster Morgen
end|Das Ende
evening|Abend von Tag {n}
eve.quiet|Der Tag verging ohne einen Schuss. Die Männer schliefen, schrieben Briefe und flickten ihre Stiefel.
eve.wrong|Wir warteten bei {want}. Er kam stattdessen bei {s}.
eve.att.won|{s} ist in unserer Hand.
eve.att.lost|Der Angriff auf {s} ist gescheitert.
eve.hold.won|{s} hat gehalten.
eve.hold.lost|Wir mussten {s} aufgeben.
eve.foe.off|Sein eigener Angriff auf {s} kam nie: Wir standen auf dem Boden, von dem er ausgehen wollte.
eve.foe.held|Die Wache warf ihn bei {s} zurück.
eve.foe.took|Während wir beschäftigt waren, nahm er {s}. Die Wache war zu schwach.
eve.best|Zu erwähnen: {r} {n}, {k} Gegner ausgeschaltet.
r.will|Unsere Moral
r.foe|Seine Moral
r.men|Männer verloren
r.kills|Gegner ausgeschaltet
r.gone|Einheiten vernichtet
r.up|Einheiten befördert
r.joined|Neue Einheiten mitgebracht
r.back|Nachschub zurückgebracht
r.days|Tage
r.battles|Schlachten
r.score|{a} gewonnen, {b} verloren
won|Der Krieg ist gewonnen
lost|Der Krieg ist verloren
why.hq.won|Sein Hauptquartier ist gefallen.
why.hq.lost|Unser Hauptquartier ist gefallen.
why.morale.won|Seine Armee hat keinen Willen mehr zu kämpfen.
why.morale.lost|Unsere Armee hat keinen Willen mehr zu kämpfen.
log.start|Du übernimmst das Kommando.
log.quiet|Ein ruhiger Tag.
log.att.won|{s} genommen.
log.att.lost|Angriff auf {s} gescheitert.
log.hold.won|{s} gegen seinen Angriff gehalten.
log.hold.lost|{s} verloren.
log.foe.held|Die Wache hielt {s}.
log.foe.took|{s} verloren, während wir anderswo kämpften.
log.cut.own|{s} wurde abgeschnitten und fiel.
log.cut.foe|{s} wurde abgeschnitten und gab auf.
log.over.won|Der Krieg ist gewonnen.
log.over.lost|Der Krieg ist verloren.
first.begin|{s}: Noch ist nichts anzugreifen, beginne erst den Krieg
first.this|Erst die Schlacht um {b}, dann {s}
#man
m|{n} m
s|{n} s
kmh|{n} km/h
mm|{n} m
cm|{n} cm
f.price|Preis
f.men|Männer
f.ready|Fertig in
f.sight|Sieht
f.nades|Handgranaten
f.smokes|Rauchgranaten
f.drones|Drohnen
f.c4|Ladungen
f.crew|Besatzung
f.speed|Tempo
f.seats|Plätze
f.wounded|Platz für Verwundete
f.vsmoke|Nebelwände
f.flares|Täuschkörper
f.resup|Versorgt im Umkreis von
f.jams|Stört Drohnen im Umkreis von
f.section|Je Stück
f.build|Bauzeit
f.posts|Schießplätze
f.beds|Betten
f.crates|Kisten auf Lager
f.depth|Tiefe
f.width|Breite
f.dig|Ein Mann, ein Stück
f.room|Männer je Stück
f.delay|Kommt nach
f.line|Länge der Linie
f.circle|Breite des Rings
need|Braucht: {n}.
from|Kommt aus: {n}.
auto|Arbeitet von selbst, ohne Befehle.
drop|Landet am Fallschirm, wohin du zeigst.
unique|Nur einer zur gleichen Zeit.
arm|Scharf nach {n} Minuten.
stealth|Schwer zu entdecken.
bridge|Trägt eine Brücke.
hands|Von Soldaten gelegt.
under|Liegt unter der Erde.
small|Soldaten oder ein Bagger können es bauen.
machine|Braucht einen Bagger.
team|Die {n} Mann
up|{r}, sobald du besitzt: {b}
arms|Waffen
takes|Was es stoppt
unlocks|Gibt frei
wholemap|ganze Karte
none|keine
seats|{n} Plätze
hits|{n} Treffer werfen einen Mann um.
hit|Ein Treffer wirft einen Mann um.
dead|Tödlich bis {a} m, gefährlich bis {b} m.
hurt|Gefährlich bis {b} m.
tank|Ein Panzer verträgt vorn {a}, an der Seite {b}, hinten {c}.
tank1|Ein Treffer stoppt jeden Panzer.
scratch|Kratzt einen Panzer nur.
light|Geht durch leichte Panzerung, nicht durch einen Panzer.
air|Nur gegen Luftziele.
menreach|Gegen Männer bis {n} m.
airtoo|Trifft auch Luftziele.
salvo|{n} in einer Salve.
every|Ein Schuss alle {n} s.
setup|Braucht {n} s zum Aufbauen.
setup2|Braucht {n} s zum Aufbauen und {m} s zum Abrücken.
rockets|Raketen: vorn {a}, an der Seite {b}, hinten {c}.
shells|Panzergranaten: vorn {a}, an der Seite {b}, hinten {c}.
sam|{n} Raketen holen ihn herunter.
sam1|Eine Rakete holt ihn herunter.
atgm|{n} Lenkraketen, von jeder Seite.
atgm1|Eine Lenkrakete, von jeder Seite.
bul.soft|Schon Gewehrfeuer schadet ihm.
bul.heli|Kugeln jeder Art summieren sich.
bul.none|Kugeln bewirken nichts.
bul.heavy|Schwere Maschinengewehre schaden ihm, Gewehre nicht.
track|Eine Mine oder eine Rakete in die Seite kann eine Kette abwerfen.
st.rocket|Raketen
st.rocket1|Rakete
st.shell|Panzergranaten
st.shell1|Panzergranate
st.charge|Ladungen
st.charge1|Ladung
tr.fire|Die Linie, aus der du kämpfst. Ein Tritt an der Vorderwand lässt jeden schießen, und Wegducken dauert eine Sekunde.
tr.comm|Tief und ohne Tritt. Bringt Männer, Kisten und Verwundete ungesehen nach vorn und zurück.
tr.sap|Schmal und schnell gegraben, von den Männern selbst. Besser als nichts, und nichts hat man meistens.
tr.pit|Ein Loch für vier, irgendwo im Freien. Der Anfang so manchen Grabens.
tr.dugout|Ein Raum unter der Brustwehr. Wer darin sitzt, hört den Beschuss und lebt.
tr.tank|Zu breit für Ketten und Räder. Er muss außen herum oder eine Brücke bringen.
k.group|Gruppe wählen
k.groupSave|Gruppe merken
k.groupAdd|Zu Gruppe dazu
k.view|Zu einer gemerkten Sicht
k.viewSave|Diese Sicht merken
k.tab|Kartenseiten
mouse|Maus
ms.left|Linksklick
ms.left.t|Auswählen
ms.drag|Links ziehen
ms.drag.t|Alle im Rahmen wählen
ms.double|Doppelklick
ms.double.t|Alle dieser Art im Bild
ms.shift|Umschalt + links
ms.shift.t|Dazunehmen oder weglassen
ms.right|Rechtsklick
ms.right.t|Gehen, angreifen, hinein, reparieren
ms.face|Rechts ziehen
ms.face.t|Hingehen und dorthin blicken
ms.run|Rechts, zweimal
ms.run.t|Rennen
ms.queue|Umschalt + rechts
ms.queue.t|Danach
ms.wheel|Mausrad
ms.wheel.t|Zoom. Mit Alt: ein Stockwerk hoch oder runter
ms.middle|Mitte ziehen
ms.middle.t|Sicht bewegen
ms.edge|Bildrand
ms.edge.t|Sicht schieben
rebind|Tasten ändern
rebind.h|Öffnet die Seite mit jeder Taste.
a.men|Männer zu Beginn
a.spread|Gewehrstreuung
a.spread.t|auf 60 Meter, kleiner ist besser
a.rifle|Preis eines Schützentrupps
a.tank|Panzer
a.carrier|Billigster Transporter
a.art|Artillerie
a.art.t|und wie weit sie reicht
a.heli|Hubschrauber
a.aa|Gegen Luftziele
a.strikes|Luftunterstützung
a.map|Öffnet die kleine Karte
a.special|Kurz gesagt
fobmore|Jede Basis, die du schon hast, macht die nächste 20 % teurer.
#place
tongue|de
#ed
unnamed|Karte ohne Namen
new|Neue Karte
new.d|Der Generator legt das Gelände an, dann änderst du es von Hand.
draft|Auf dem Tisch, noch nicht gespeichert
over|„{n}“ liegt noch auf dem Tisch und ist nicht gespeichert. Wegwerfen?
anyway|Wegwerfen
import.d|Eine Kartendatei, die dir jemand geschickt hat.
open|Öffnen
copy|An einer Kopie arbeiten
play|Spielen
play.d|Was für ein Spiel soll es werden?
play.h|Speichert die Karte und geht weiter zu den Armeen.
use|Hier kämpfen
save|Speichern
save.h|Behält die Karte in deiner Liste. Strg + S tut dasselbe.
save.d|Unter diesem Namen steht sie in jeder Kartenliste.
kept|„{n}“ ist gespeichert
k.wheel|Mausrad
k.right|Rechte Taste
k.tools|Werkzeug wählen
k.zoom|näher und weiter weg
k.pan|Blatt bewegen
k.size|Pinselgröße
k.turn|drehen, mit Umschalt andersherum
k.del|Gewähltes wegnehmen
k.undo|einen Schritt zurück, einen vor
k.esc|loslassen, dann verlassen
saved|gespeichert
unsaved|nicht gespeichert
change|1 Änderung
changes|{n} Änderungen
nhouses|{n} Häuser
fit|Ganze Karte
fit.h|Zeigt wieder alles. Das Mausrad geht näher, die rechte oder mittlere Taste bewegt das Blatt.
undo|Rückgängig
redo|Wiederholen
undo.h|Strg + Z geht einen Schritt zurück, Strg + Y wieder vor.
sheet|Messblatt
sheet.h|Linke Taste: Werkzeug benutzen. Mausrad: näher oder weiter weg. Rechte oder mittlere Taste: Blatt bewegen. Mit Tasten: Enter setzt ein Kreuz auf das Blatt, die Pfeile bewegen es, Enter benutzt das Werkzeug, Esc lässt los.
working|Vermessung läuft
noroom|Dafür ist hier kein Platz
full|Mehr davon fasst die Karte nicht
m|{n} m
size|Größe
size.h|Auch mit den Tasten [ und ] oder Umschalt und Mausrad.
width|Breite
height|Höhe
left|Links drehen
right|Rechts drehen
turn.h|R und Umschalt + R drehen um 15 Grad. Ein Haus blickt zur nächsten Straße, bis du es drehst.
delete|Wegnehmen
delete.h|Die Entf-Taste tut dasselbe.
reset|Flaggen und Starts wie zuvor
reset.h|Stellt Flaggen und Startzonen dorthin zurück, wo der Generator sie hatte.
oneflag|Eine Karte braucht mindestens eine Flagge
tenflags|Mehr als {n} Flaggen kann eine Karte dieser Größe nicht haben
aflag|Flagge {n}
astart|Startzone {n}
ahouse|Haus
ways|Weg zu den Flaggen
ways.good|Fair
ways.fair|{n} % Unterschied
ways.bad|Unfair, {n} % Unterschied
ways.cut|Eine Flagge ist abgeschnitten
sel.flag|Zieh sie dorthin, wo sie stehen soll.
sel.start|Zieh sie. Die Nachschubstraße folgt.
sel.house|Es kam mit dem Gelände. Du kannst es wegnehmen und ein anderes bauen.
sel.op|Zieh es an einen anderen Ort, dreh es mit R.
sel.line|Zieh einen weißen Punkt, um sie zu biegen, oder die Linie selbst, um sie zu bewegen.
select|Wählen
select.h|Klick eine Flagge, eine Startzone, ein Haus oder etwas Gezeichnetes an, dann zieh es oder nimm es weg.
road|Straßen
road.h|Klick Punkt für Punkt, ein Doppelklick beendet die Straße. Enden nahe einer anderen verbinden sich, Brücken kommen von selbst.
water|Wasser
water.h|Ein Fluss folgt den geklickten Punkten. Ein See füllt den Kreis.
site|Orte
site.h|Ein ganzer Ort mit einem Klick, mit Straßen zu den Nachbarn.
house|Häuser
house.h|Ein Gebäude nach dem anderen.
wood|Wälder
wood.h|Halt die Taste und male.
land|Felder
land.h|Malt Acker, Feldfrucht, Gras oder nackten Boden.
hill|Höhen
hill.h|Hebt, senkt oder ebnet den Boden.
line|Zäune
line.h|Klick Punkt für Punkt, ein Doppelklick beendet ihn. Ein hier gezeichneter Graben ist ab der ersten Minute fertig.
prop|Dinge
prop.h|Einzelne Gegenstände, Deckung für ein paar Männer.
flag|Flaggen
flag.h|Klick stellt eine Flagge auf, Ziehen bewegt sie. Höchstens zehn.
cut|Radieren
cut.h|Nimmt weg, was unter dem Pinsel liegt.
road.1|Feldweg
road.2|Schotterstraße
road.3|Asphaltstraße
water.river|Fluss
water.lake|See
wood.mixed|Mischwald
wood.conifer|Nadelwald
wood.birch|Birken
wood.orchard|Obstgarten
wood.bush|Büsche
land.plough|Acker
land.crop|Grüne Saat
land.wheat|Weizen
land.meadow|Wiese
land.dry|Trockenes Gras
land.forest|Waldboden
land.dirt|Nackte Erde
land.gravel|Schotter
land.sand|Sand
hill.up|Heben
hill.down|Senken
hill.flat|Ebnen
line.hedge|Hecke
line.trees|Baumreihe
line.fence_wood_picket|Lattenzaun
line.fence_plank|Bretterzaun
line.fence_mesh|Drahtzaun
line.wall_stone|Steinmauer
line.wall_brick|Ziegelmauer
line.wall_mud|Lehmmauer
line.trench|Graben
prop.haybale_round|Rundballen
prop.haybale_square|Eckige Ballen
prop.woodpile|Holzstoß
prop.car_sedan|Auto
prop.car_van|Lieferwagen
prop.tractor|Traktor
prop.truck_civil|Lastwagen
prop.container_blue|Container
prop.barrels|Fässer
prop.concrete_blocks|Betonblöcke
prop.rock_2|Findling
prop.rock_3|Großer Fels
prop.well|Brunnen
prop.water_tower|Wasserturm
cut.all|Alles
cut.things|Bäume und Dinge
cut.houses|Häuser
cut.roads|Straßen
site.village|Dorf
site.farm|Hof
site.town|Kleinstadt
site.works|Fabrik
site.strong|Stützpunkt
site.hamlet|Weiler
site.mudtown|Wüstenstadt
site.castle|Burg
site.forum|Tempelruine
site.oasis|Oase
house.house|Haus
house.house_small|Kleines Haus
house.dacha|Sommerhaus
house.farmhouse|Bauernhaus
house.barn|Scheune
house.shed|Schuppen
house.shop|Laden
house.church|Kirche
house.village_school|Schule
house.town_hall|Rathaus
house.hiphouse_m|Stadthaus
house.hiphouse_s|Schmales Stadthaus
house.flathouse|Reihenhaus
house.arcadehouse|Haus mit Arkaden
house.oldtown_hall|Zunfthaus
house.clock_tower|Uhrturm
house.block5|Wohnblock, 5 Stockwerke
house.block9|Wohnblock, 9 Stockwerke
house.block_tower|Wohnturm
house.office|Büros
house.factory_hall|Fabrikhalle
house.warehouse|Lagerhaus
house.garage_row|Garagen
house.mudhouse_s|Kleines Lehmhaus
house.mudhouse_m|Lehmhaus
house.mudhouse_l|Großes Lehmhaus
house.desert_house|Flachdachhaus
house.desert_villa|Villa
house.desert_shop|Laden
house.desert_ruin|Hausruine
house.caravanserai|Karawanserei
house.citywall|Stadtmauer
house.citywall_broken|Gebrochene Stadtmauer
house.citywall_gate|Stadttor
house.citywall_tower|Mauerturm
house.waterwheel|Wasserrad
mine|Deine
ownmap|Eine eigene Karte
changed|Von Hand geändert. Im Raum siehst du sie.
openin|Im Editor öffnen
byhand|Von Hand ändern
byhand.h|Öffnet dieses Gelände im Karteneditor: Straßen und Wälder zeichnen, Häuser setzen, Flaggen versetzen.
byhand.old|Dieses klassische Gelände steht fest und lässt sich nicht von Hand ändern.
sides|Startzonen für
sides.h|Wie viele Seiten auf dieser Karte kämpfen können.
nsides|{n} Seiten
from|Mit einer Karte des Spiels beginnen
ways.no|So nicht spielbar
no.near|Startzonen {a} und {b} liegen nur {n} m auseinander.
no.same|Startzonen {a} und {b} liegen aufeinander.
no.wet|Flagge {f} steht im Wasser.
no.way|Nicht jede Seite kommt zu Flagge {f}.
no.more|und {n} weitere
no.t|Mit dieser Karte stimmt etwas nicht
no.q|Trotzdem darauf spielen?
no.any|Trotzdem spielen
no.back|Zurück zur Karte
#num
sep|.
list|, 
#role
rifle|Schütze
leader|Truppführer
support|Munitionsträger
mg|MG-Schütze
saw|Schütze am leichten MG
at|Raketenschütze
medic|Sanitäter
marksman|Zielfernrohrschütze
sniper|Scharfschütze
spotter|Beobachter
engineer|Pionier
manpads|Luftabwehrschütze
mortar|Mörserschütze
loader|Ladeschütze
atgm|Lenkraketenschütze
drone|Drohnenpilot
gunner|Richtschütze
observer|Beobachter
runner|Läufer
crew|Besatzungsmann
#name
rifle|Schützentrupp
mg|MG-Trupp
at|Panzerabwehrtrupp
recon|Spähtrupp
engineer|Pioniere
manpads|Luftabwehrtrupp
mortar|Mörsertrupp
sniper|Scharfschützenpaar
atgm|Lenkraketentrupp
support|Versorgungstrupp
sf|Spezialkräfte
medevac|Bergungstrupp
hqguard|Stabswache
outpostcrew|Vorpostenbesatzung
runner|Läufer
opgunner|MG-Schütze
opwatch|Beobachter
opmedic|Sanitäter
crew|Fahrzeugbesatzung
leopard2|Leopard 2A7V
bradley|M2A3 Bradley
stryker|M1130 Stryker
mrap_west|MRAP
howitzer|Haubitze M119
gepard|Flakpanzer Gepard
ah64|Kampfhubschrauber AH-64
uh60|Transporthubschrauber UH-60
t90|T-90M
bmp3|BMP-3
btr80|BTR-80
mrap_east|Gepanzerter Lkw
grad|BM-21 Grad
tos|TOS-1A
kub|Flugabwehr Kub
hind|Mi-24 Hind
ka52|Ka-52
technical|Technical
rebel4x4|Geländewagen
t72|T-72
katyusha|Raketen-Lkw
scud|Scud-Werfer
landdrone|Bodendrohne
radar_truck|Radarwagen
digger|Bagger
lorry|Nachschub-Lkw
ammo|Munitionswagen
ambulance|Krankenwagen
bridgelayer|Brückenpanzer
utility|Mehrzweckfahrzeug
hq|Hauptquartier
fob|Vorgeschobene Basis
barracks|Kaserne
factory|Fabrik
research|Forschungszentrum
helipad|Hubschrauberplatz
medic|Sanitätszelt
outpost|Vorposten
silo|Raketensilo
wire|Stacheldraht
mines|Minenfeld
camonet|Tarnnetz
twall|Betonmauer
hedgehogs|Panzersperren
mgnest|MG-Nest
tower|Der Turm
dump|Munitionslager
bunker|Bunker
pillbox|Betonbunker
dline|Abwehrlinie
sandbags|Sandsäcke
aagun|Nahabwehrkanone
ied|Sprengfalle
tunnel|Tunneleinstieg
tile|Tunnel
charge|C4-Ladung
aidpost|Sanitätsraum im Tunnel
tbarracks|Tunnelkaserne
jdam|Lenkbombe
a10|A-10-Angriff
su35|Su-35-Angriff
airstrike|Bombenteppich
napalm|Feuerbomben
shahed|Flugbombe
nuke|Atomschlag
barrage|Raketenhagel
supply|Nachschubabwurf
s:mines|Minenabwurf
#desc
rifle|Rückgrat der Armee. Nimmt und hält Gelände, stürmt Gräben und Häuser. Mit einem Sanitätszelt kommt ein Sanitäter dazu, mit einem Forschungszentrum ein Zielfernrohrschütze.
mg|Zwei Maschinengewehre. Hält alles nieder, was es sieht. Braucht Zeit zum Aufbauen, tödlich aus Fenstern und Gräben.
at|Zwei Raketenschützen. Vier Treffer töten einen Panzer von vorn, ein oder zwei von hinten.
recon|Sieht weit. Eine Spähdrohne zeigt deinen Geschützen Ziele, vier FPV-Drohnen greifen an: Lass sie allein fliegen oder steuere sie selbst.
engineer|Reparieren Fahrzeuge und Gebäude, legen Minen und Draht, sprengen Wände auf.
manpads|Schulterraketen gegen Hubschrauber und Jets.
mortar|Zwei Rohre. Spreng- oder Rauchgranaten auf jeden Ort im Umkreis von 250 m. Ladeschützen holen neue Granaten.
sniper|Ein Schuss, ein Ausfall, bis 280 m. Schwer zu entdecken, solange sie still liegen.
atgm|Lenkraketen. Ein Treffer ist fast immer das Ende, 330 m Reichweite.
support|Billige Hände: tragen Munition zu Mörsern, Vorposten und Trupps an der Front.
sf|Fertig ausgebildete Veteranen. Sie landen am Fallschirm genau dort, wohin du zeigst.
medevac|Zieht von selbst los und holt Verwundete im Umkreis von 170 m um das Zelt.
runner|Holt je zwei Kisten aus der Basis für den Vorposten.
opgunner|Übernimmt eines der beiden schweren Maschinengewehre des Vorpostens.
opwatch|Beobachtet mit dem Fernglas das Gelände vor dem Vorposten. Fällt ein Schütze aus, geht er an dessen Waffe.
opmedic|Bleibt im Vorposten und versorgt jeden, der dort oder in der Nähe getroffen wird.
leopard2|Kampfpanzer. Geh mit der Front voran: Dort verträgt er vier Raketen oder drei Granaten, hinten kaum eine.
bradley|Trägt sechs Mann, 25-mm-Kanone, TOW-Raketen.
stryker|Schneller Achtradtransporter für neun Mann.
mrap_west|Gepanzerter Lkw. Minen und Gewehrfeuer machen ihm nichts aus.
howitzer|Gezogenes Geschütz, 476 m Reichweite, Luftzünder. Sieben Sekunden zum Aufbauen.
gepard|Radargelenkte Zwillingskanone. Schießt Hubschrauber, Drohnen, Raketen und Granaten ab.
ah64|Jagt Panzer aus dem Schwebeflug. Halt ihn von Raketen fern.
uh60|Trägt zwölf Mann und seilt sie überall ab. Zwei Bordschützen decken sie.
t90|Kampfpanzer mit Reaktivpanzerung. Sein Munitionskarussell explodiert spektakulär.
bmp3|Trägt sechs Mann, Kanonen mit 100 und 30 mm, dazu Lenkraketen.
btr80|Acht Räder, acht Mann, eine 14,5-mm-Kanone.
mrap_east|Gepanzerter Lkw. Minen und Gewehrfeuer machen ihm nichts aus.
grad|Dreißig Raketen in fünfzehn Sekunden. Deckt einen ganzen Kreis ein.
tos|Thermobarische Raketen, 50 bis 260 m. Wähl jeden Einschlag selbst.
kub|Radargelenkte Raketen gegen Luftziele, 520 m Reichweite.
hind|Fliegender Panzerwagen: Kampf- und Transporthubschrauber in einem.
ka52|Wendiger Kampfhubschrauber mit zwei Rotoren übereinander.
technical|Pick-up mit schwerem Maschinengewehr. Schnell, billig, zerbrechlich.
rebel4x4|Bringt fünf Mann eilig ans Ziel.
t72|Erbeuteter Kampfpanzer.
katyusha|Sieben Raketen von der Ladefläche eines Lkws.
scud|Eine Rakete legt einen Häuserblock um. Vierzig Sekunden vom Halten bis zum Start, zehn Kisten zum Nachladen.
landdrone|Ferngesteuerte Bombe auf Rädern. Fährt unter Panzer und in Häuser.
radar_truck|Öffnet die Leitung nach draußen: Panzer, Scud und die kleine Karte. Beschütze ihn.
digger|Gräbt Gräben und errichtet jedes Gebäude. Verlierst du ihn, wächst du nicht mehr.
lorry|Fährt den Rest der Schlacht zwischen Kartenrand und Basis. Längerer Weg, größere Ladung. Drei je Basis.
ammo|Füllt jeden Trupp, jedes Geschütz und Fahrzeug ringsum auf. Explodiert, wenn er getroffen wird.
ambulance|Sammelt bis zu vier Verwundete ein und bringt sie zum Zelt.
bridgelayer|Legt eine Sturmbrücke über Flüsse und Panzergräben.
utility|Zieht Geschütze, stört Drohnen, trägt drei.
hq|Nur, wenn deins verloren ist. Bringt seine Wache mit, eine Kanone gegen Raketen und Drohnen und alle zwei Minuten Nachschub aus der Luft.
fob|Jedes andere Gebäude braucht eine in der Nähe. Gibt Lkws frei. Füllt Männer und Geschütze ringsum auf. Die Zahl am Mauszeiger ist, was jede Lieferung bringen wird.
barracks|Bildet Infanterie aus. Mehr Kasernen bilden schneller aus und machen Einheiten billiger.
factory|Baut Fahrzeuge zusammen. Panzer brauchen auch ein Forschungszentrum.
research|Schaltet die kleine Karte ein. Gibt Panzer, Artillerie, Luftschläge, Scharfschützen und Spezialkräfte frei.
helipad|Basis für Hubschrauber. Repariert und bewaffnet sie neu.
medic|Vierzehn Betten. Eine halbe Minute darin macht einen Mann wieder gesund. Bildet Bergungstrupps und Krankenwagen aus.
outpost|Eingegrabene Kampfstellung mit zwei schweren Maschinengewehren. Gräbt sich selbst einen Graben zur Basis.
silo|Drei Minuten nach dem Bau steht eine Atomrakete bereit. Die ganze Karte wird gewarnt, und der Gegner wird kommen.
wire|Bremst Männer auf Kriechtempo. Ketten walzen ihn platt.
mines|Vier Minen je Stück, von Soldaten gelegt. Eigene Männer lassen sie durch, eigene Granaten nicht.
camonet|Verbirgt, was darunter ist, und fängt eine Drohne.
twall|Drei Meter Beton. Hält Blicke, Kugeln und Fahrzeuge auf.
hedgehogs|Stahligel. Stoppen alles auf Rädern und Ketten.
mgnest|Sandsackring mit schwerem Maschinengewehr. Am besten neben einem Graben. Schick Männer hin.
tower|Betonturm mit Maschinengewehr auf dem Dach. Sieht über Wald und Häuser, und jeder sieht ihn.
dump|Acht Kisten Munition neben einem Graben. Trupps ringsum versorgen sich selbst.
bunker|Holz und Erde. Setz ihn an einen Graben oder auf freies Gelände. Vier Schießscharten.
pillbox|Stahlbeton. Lacht über Raketen.
dline|Ein Strich, eine ganze Stellung: ein Schützengraben im Zickzack mit einem Gürtel aus Stacheldraht davor. Preis je Stück.
sandbags|Brusthohe Mauer, als Linie gezogen. Preis je Stück.
aagun|Zerfetzt Drohnen, Raketen und Hubschrauber im Umkreis von 170 m.
ied|Vergrabene Ladung. Zündet unter Fahrzeugen oder auf deinen Befehl.
tunnel|Weg unter die Erde. Trupps verschwinden in einem Einstieg und klettern aus einem anderen.
tile|Stück für Stück von einem Einstieg aus gegraben, von den Männern darin oder einem Bagger am Einstieg. Preis je Stück.
charge|Sprengstoff unter der Tunneldecke. Jagt in die Luft, was darüber steht.
aidpost|Acht Betten unter der Erde, unerreichbar für die Geschütze. Bergungstrupps tragen Verwundete hinunter.
tbarracks|Bildet Infanterie unter der Erde aus. Sie kommt aus dem nächsten Einstieg.
jdam|Eine schwere Bombe auf eine rote Rauchmarke. Legt ein Haus oder eine Basismauer um.
a10|Startet von deinem Hubschrauberplatz. Zwei Lenkraketen in einen Ring oder ein Lauf der großen Kanone.
su35|Startet von deinem Hubschrauberplatz. Zwei Lenkraketen in einen Ring oder ein Lauf mit Kanone und Raketen.
airstrike|Ein schwerer Bomber legt einen Teppich entlang deiner Linie. Er kann auf dem Weg abgeschossen werden.
napalm|Ein Streifen Feuer. Verbrennt Wald, Gräben und alle darin.
shahed|Fliegt mit lautem Motor über die Karte und stürzt sich auf ein Gebäude oder eine Kolonne. Lässt sich abschießen.
nuke|Eine Rakete aus einem scharfen Silo. Jeder hört die Sirenen.
barrage|Geschmuggelte Raketen von außerhalb der Karte auf einen Kreis.
s:mines|Streut Minen aus der Luft entlang einer Linie.
#weapon
m4|Karabiner M4
ak74|AK-74M
akm|AKM
carbine|Karabiner
pistol|Pistole
m249|M249
m240|M240B
pkm|PKM
m2|M2, Kaliber .50
dshk|DSchKM
dmr|Präzisionsgewehr M110
svd|SWD
sniper|Scharfschützengewehr
rpg7|RPG-7
at4|Rakete M136
javelin|Javelin
kornet|Kornet
stinger|Stinger
igla|Igla
mortar|82-mm-Mörser
frag|Handgranate
smoke|Rauchgranate
c4|Sprengladung
coax_w|Achsparalleles MG
coax_e|Achsparalleles MG
roof50|MG, Kaliber .50
kord|12,7-mm-Kord
kpvt|14,5-mm-KPWT
bushmaster|25-mm-Maschinenkanone
a30|30-mm-Maschinenkanone
gepard35|35-mm-Zwilling
cram|Nahabwehrkanone
l55|120-mm-Kanone
d125|125-mm-Kanone
a100|100-mm-Kanone
tow|TOW-Rakete
konkurs|Rohrrakete
hydra|70-mm-Raketen
s8|80-mm-Raketen
hellfire|Hellfire
ataka|Ataka-Rakete
m230|30-mm-Bordkanone
yakb|12,7-mm-Gatling
gau8|Kanone GAU-8
gsh30|30-mm-Flugzeugkanone
maverick|Luft-Boden-Rakete
m119|105-mm-Haubitze
grad|122-mm-Raketen
katyusha|Lkw-Raketen
tos|Thermobarische Raketen
scud|Ballistische Rakete
kub|Flugabwehrrakete Kub
jdam|Lenkbombe
napalm|Feuerbombe
nuke|Atomrakete
mk82|250-kg-Bombe
fpv|Ladung der FPV-Drohne
landdrone|Ladung der Bodendrohne
mine|Mine
ied|Sprengfalle
cookoff|Munitionsexplosion
fuel|Treibstoffexplosion
#plan
gatherBase|Sammeln zum Angriff auf ihre Basis
scoutBase|Erst ihre Basis ansehen
prepBase|Geschütze auf ihre Basis, dann los
frontBase|Ihre Basis frontal angreifen
leftBase|Links herum zu ihrer Basis
rightBase|Rechts herum zu ihrer Basis
bothBase|Von beiden Seiten zugleich zu ihrer Basis
weakBase|Zu viele von ihnen an ihrer Basis: jetzt nicht
stormBase|Ihre Basis stürmen
backBase|Zu viele Verluste: zurück
siegeBase|Ihre Basis beschießen, bis keiner mehr zurückschießt
strikeBase|Luftunterstützung
dronesBase|Drohnen über ihre Linien
digBase|Eingraben
braceBase|Sie sammeln sich vor unserer Basis: Stellung halten
mateBase|Unserem Verbündeten helfen
open|Eröffnung: jedem Trupp seine Flagge
take|Flagge {f} nehmen, bevor der Gegner da ist
hold|Flagge {f} halten
brace|Sie sammeln sich vor {f}: Stellung halten
dig|An Flagge {f} eingraben
gather|Sammeln zum Angriff auf {f}
scout|Erst {f} ansehen
prep|Geschütze auf {f}, dann los
front|{f} frontal angreifen
fix|Sie bei {f} von vorn binden
left|Links herum zu {f}
right|Rechts herum zu {f}
both|Von beiden Seiten zugleich zu {f}
weak|Zu viele von ihnen bei {f}: jetzt nicht
look|Ansehen, was du markiert hast
help|Unterwegs zu deiner Markierung
storm|{f} stürmen
fake|Sie bei {f} beschäftigen
back|Zu viele Verluste bei {f}: zurück
again|Ein anderer Weg nach {f}: dieser war zu teuer
counter|Gegenangriff bei {f}
relief|Der Besatzung von {f} helfen
mate|Unserem Verbündeten bei {f} helfen
base|Werft sie aus unserer Basis
raid|Überfall hinter ihren Linien
lorry|Ihre Nachschub-Lkws jagen
guard|Geleit für unsere Lkws
siege|{f} beschießen, bis keiner mehr zurückschießt
battery|Ihre Geschütze zum Schweigen bringen
strike|Luftunterstützung auf {f}
drones|Drohnen über {f}
crate|Den gelandeten Nachschub holen
fob|Neue vorgeschobene Basis
outpost|Vorposten vor der Basis
eco|Mehr Lkws
armour|Panzer für den nächsten Stoß
drop|Spezialkräfte hinter ihre Linien
silo|Raketensilo
silofoe|Ihr Silo zerstören, koste es, was es wolle
reserve|Reserve bleibt hinter {f}
mines|Minen auf ihre Straße
tunnel|Tunnel unter der Front
giveup|Es ist vorbei
#act.hand
noglass|Hier hat niemand ein Zielfernrohr
window|Er geht an ein Fenster
bolt|Durchladen
reload|Lädt nach, {n} s
empty|Keine Munition mehr
setup|Baut auf, {n} s
lock|Auf dem Ziel halten, {n} s
nolock|Kein Ziel erfasst
fly|Kreuz auf dem Ziel halten
loading|Lädt, {n} s
kill|Ausgeschaltet
head|Kopftreffer
down|Verwundet, er liegt
hurt|Getroffen
wreck|Zerstört
armour|Getroffen
none|Keine Wirkung
at|{s}, {n} m
kills|{n} ausgeschaltet
zoom|Vergrößerung
breath|Luft anhalten
heat|Tageslicht
day|Wärmebild
next|Nächstes Ziel
back|Zurück
fire|Schießen
mg|Maschinengewehr
k.click|Klick
k.wheel|Rad
k.shift|Umschalt
k.right|Rechts
no.taken|Den führt schon jemand anders
no.down|Er ist verwundet
no.busy|Er hat alle Hände voll
no.aboard|Er ist an Bord
no.away|Von dort geht es nicht
no.noscope|Er hat kein Zielfernrohr
nobody|Hier lässt sich niemand führen
jam|Ladehemmung
blocked|Im Weg
nextman|Nächster Mann
reload1|Nachladen
walk|Gehen
aim|Genau zielen
run|Rennen
low|Knien, liegen
frag|Handgranate
use|Benutzen
lead|Trupp folgt
lead1|Der Trupp folgt ihm
lead0|Der Trupp bleibt
w.care|Verbinden
w.up|Nach oben
w.down|Nach unten
w.rearm|Munition nehmen
w.loot|Seine Munition nehmen
w.mount|Einsteigen
w.take|Übernehmen
w.post|Besetzen
w.leave|Stellung verlassen
w.enter|Hineingehen
w.climb|Hineinklettern
w.jump|Aus dem Fenster
w.over|Drüberklettern
off.hit|{s} ist getroffen
off.dead|{s} ist gefallen
off.caught|{s} wurde gefangen
off.aboard|{s} ist an Bord
off.noscope|Er hat kein Zielfernrohr
#act
pulldn|Abriss
m.pullkeep|Abriss läuft, {n} %. Klick: bleibt stehen
m.ownmen|Eigene Leute im Kreis
m.place|Klick zum Setzen, Ziehen zum Drehen
m.aim|Drücken und ziehen zum Zielen
m.line|Eine Linie ziehen
m.next|Nächstes Stück, Rechtsklick beendet
m.trench|Ziehen oder von Punkt zu Punkt klicken
m.trench2|Weiterklicken, Enter beendet
m.section|{n} Stück
m.section1|1 Stück
m.perload|je Lieferung
m.tint.near|Hier nicht: zu nah an einer Basis
m.tint.far|Hier nicht: zu weit von einer Basis
m.tint.enemy|Hier nicht: feindliches Gelände
m.tint.fog|Hier nicht: außer Sicht
m.tint.edge|Hier nicht: außerhalb der Karte
m.tint.house|Hier nicht: ein Haus ist im Weg
m.tint.block|Hier nicht: etwas ist im Weg
m.tint.road|Hier nicht: Straßen bleiben frei
m.tint.water|Hier nicht: Wasser
m.tint.steep|Hier nicht: zu steil
m.tint.trench|Hier nicht: ein Graben ist im Weg
m.tint.unit|Hier nicht: Einheiten sind im Weg
m.tint.all|Hier nicht: versperrter Boden
m.short|{n} Nachschub fehlen
m.nothing|Nichts zurückzunehmen
m.draft|Zuerst die Linie beenden: {key} gräbt sie, {esc} verwirft sie
m.strike|Ziel anklicken
m.strike1|Anfang des Anflugs anklicken
m.strike2|Jetzt die Richtung
m.drop|Anklicken, wo sie landen
m.nohouse|Auf ein Haus zeigen
m.home|Noch einmal {key}: zurück zur nächsten Basis
m.tooclose|Zu nah: {n} m, mindestens {m} m
m.toofar|Außer Reichweite: {n} m von {m} m
m.flight|{n} m, {s} s in der Luft
m.points|{n} von {m} Raketen gesetzt
m.pointsGo|Enter feuert, {key} nimmt eine zurück
m.circle|Weiter ziehen: mehr Fläche, dünneres Feuer
m.radius|Kreis {n} m
m.missiles|Zwei Raketen in den Ring
m.guns|Kanonenlauf: Mitte, dann Richtung
m.howto|{key}: stattdessen {name}
m.how.missiles|Raketen
m.how.guns|Kanonenlauf
m.pull|Gebäude anklicken, um es abzureißen
m.pull1|Loslassen: wird abgerissen
m.pullN|{n} markiert, loslassen zum Abreißen
m.back|kommt zurück
m.pullno|Nur eigene Gebäude
m.pullstop|Klick: bleibt stehen
m.pulltr|Graben
m.direct|{n} m, Klick feuert
m.direct2|Umschalt: Maschinengewehr
m.loading|Lädt, {n} s
m.nodirect|Erst ein Fahrzeug mit Kanone wählen
ping.look|Schaut hierher
ping.attack|Hier angreifen
ping.defend|Das hier halten
fpv.lost|Signal verloren
fpv.sig|Signal
fpv.bat|Akku
fpv.jam|GESTÖRT
fpv.weak|SCHWACHES SIGNAL
dig|Graben
build|Bauen
waitdig|Wartet auf Bagger
waitmen|Wartet auf Trupp
busydig|Bagger ist beschäftigt
helddig|Bagger wartet auf deinen Klick
nodig|Braucht einen Bagger
nomen|Braucht Soldaten
posts|Keine Hände frei: Alle Trupps halten eine Stellung
men|{n} Mann
roof|D
cellar|K
secs|{n} s
pinned|Niedergehalten
lost|zuletzt gesehen
heard|Geschützfeuer gehört
noway|Dort kommt keiner hin
nodrive|Kein Durchkommen für Fahrzeuge
noseat|Kein Platz frei
nodoor|Kein Weg in diese Ruine
nofloor|Dieses Stockwerk gibt es nicht mehr
nocrew|Jeder Posten ist besetzt
none|Erst jemanden auswählen
nosmoke|Kein Rauch mehr
nonade|Keine Granaten mehr
norocket|Keine Raketen mehr
nogun|Hier kann niemand auf einen Ort feuern
nodrone|Keine Drohnen mehr
nogroup|Gruppe {n} ist leer
noidle|Alle haben zu tun
nobase|Keine Basis mehr
noevent|Noch ist nichts passiert
few|Mindestens zwei Trupps auswählen
big|Zusammen sind sie mehr als 14 Mann
nosplit|Zu wenige Männer zum Teilen
stored|Gruppe {n} gemerkt
viewStored|Sicht {n} gemerkt
hold|Feuer halten
free|Feuer frei
marksOff|Zeichen sind ausgeblendet, {key} holt sie zurück
marksOn|Zeichen sind wieder da
follow|Sicht folgt
nofollow|Sicht ist frei
st.auto|Haltung: nach Bedarf
st.crouch|Haltung: knien
st.prone|Haltung: liegen
drill|Verhalten: {name}
sure|Zum Bestätigen noch einmal drücken
h.enter|Rechtsklick: hineingehen
h.man|Rechtsklick: Posten besetzen
h.mount|Rechtsklick: einsteigen ({n} frei)
h.take|Rechtsklick: übernehmen
h.tow|Rechtsklick: anhängen
h.bridge|Rechtsklick: Brücke hier legen
h.bridgeback|Rechtsklick: Brücke wieder aufnehmen
h.repair|Rechtsklick: reparieren
h.help|Rechtsklick: ihm helfen
h.rearm|Rechtsklick: Munition holen
h.attack|Rechtsklick: angreifen
h.trench|Rechtsklick: in den Graben
h.rally|Rechtsklick: hier sammeln
h.build|Rechtsklick: daran arbeiten
h.dig|Rechtsklick: hier graben
h.pull|Rechtsklick: abbauen
h.hold|Halten: reparieren
soldiers|Das ist eine Arbeit für Soldaten
noeng|Braucht Pioniere mit Werkzeug
nowork|Braucht einen Bagger oder Pioniere
repairing|Reparatur
rev.edge|Kartenrand
rev.water|Wasser im Weg
rev.house|Ein Haus ist im Weg
rev.wreck|Ein Wrack ist im Weg
rev.trench|Ein Graben ist im Weg
rev.block|Etwas ist im Weg
n.noroute|Kein Weg dorthin
n.noentry|Kein Weg hinein
n.full|Voll
n.auto|Fährt von selbst
n.track|Kette ist ab
n.engine|Motor ist tot
n.driver|Fahrer ist ausgefallen
n.vempty|Niemand an Bord
n.cant|Damit nicht
n.noammo|Keine Munition
n.noline|Keine freie Linie
n.far|Zu weit
n.nosmoke|Kein Rauch mehr
n.notow|Lässt sich nicht ziehen
n.nobridge|Keine Brücke an Bord
n.nogap|Hier gibt es nichts zu überbrücken
n.noleaf|Keine Bäume oder Büsche in der Nähe
n.leaffull|Schon getarnt
n.widegap|Zu breit für die Brücke
n.nobank|Kein festes Ufer
n.soldiers|Das ist eine Arbeit für Soldaten
n.notools|Braucht Pioniere mit Werkzeug
n.whole|Nichts kaputt
n.nothing|Dort gibt es nichts zu tun
w.range|Außer Reichweite
w.line|Keine freie Linie
w.armour|Panzerung zu dick
w.load|Lädt
w.ammo|Keine Munition
w.low|So tief geht das Rohr nicht
w.moving|Muss dafür stehen
w.crew|Niemand am Geschütz
w.min|Zu nah
below|Tunnel
senddown|{n} Mann hinunter
comeup|Hier hinausklettern
godown|{k} / {n} unten
goup|{k} / {n} draußen
queue|{n} warten
fpv.hand|Von Hand
fpv.home|Start
fpv.alt|Höhe
fpv.spd|Tempo
fpv.low|AKKU SCHWACH
fpv.k.mouse|Maus
fpv.k.click|Klick
fpv.k.steer|lenkt
fpv.k.turn|drehen
fpv.k.speed|schneller, langsamer
fpv.k.dive|Sturzflug
fpv.k.back|zurück zur Karte
#watch
eyes|Gesehen von
all|Allen
all.tip|Kein Nebel: Das ganze Schlachtfeld ist offen.
one.tip|Nebel, Einheiten und Karte so, wie {side} sie kennt.
others|Die anderen
men|Männer
veh|Fahrzeuge
supply|Nachschub
income|Je Minute
bases|Basen
lost|Männer verloren
vlost|Fahrzeuge verloren
lead|{a} führt {x} : {y}
leadB|{a} führt {x} : {y}, {b} blutet
every|{a} hält jede Flagge
everyB|{a} hält jede Flagge, {b} blutet
round|Runde {n} von {of}
take|{a} nimmt sie gerade
flag|{a} nimmt Flagge {f}
loses|{a} verliert: {name}
taken|{a} erobert: {name}
strike|{a} ruft: {name}
won|Runde {n} geht an {a}
silo|{a}: Raketensilo
siloReady|{a}: Rakete bereit
now|Jetzt siehst du, was {side} sieht
nowAll|Jetzt siehst du alles
own|Deine Seite kämpft weiter, darum siehst du nur, was sie sieht.
log|Ereignisse
tape|Aufzeichnung
tape.tip|Klick auf die Linie bringt dich zu diesem Moment. Vorwärts läuft die Schlacht schnell weiter, rückwärts wird sie neu aufgebaut.
ahead|Läuft voraus
end|Hier endet die Aufzeichnung
differs|Seit {n} weicht diese Schlacht von der aufgezeichneten ab. Vermutlich galten bei der Aufzeichnung andere Regeln.
#say
west.inf_select|Schützentrupp bereit. / Sprich, Führung. / Ich höre. / Trupp steht. Was brauchst du? / Bereit auf dein Wort. / Alle da, es kann losgehen. / Gib durch, was anliegt. / Wir sind hier. Sprich.
west.inf_move|Sind unterwegs. / Verstanden, wir rücken ab. / Verstanden, wir sind auf dem Weg. / Verstanden, wechseln die Stellung. / Auf dem Marsch, haltet Abstand. / Der Weg ist frei. Wir gehen. / Wird gemacht, wir gehen dorthin. / So, auf die Beine, weiter geht's.
west.inf_attack|Greifen an! / Ziel markiert, eröffnen das Feuer! / Feuer frei, Feuer frei! / Verstanden, wir greifen an! / Ab hier übernehmen wir! / Verstanden, wir decken sie ein! / Feuern und vor, los! / Gehen ran und räumen auf!
west.inf_cover|Gehen in Deckung. / Hinter etwas Festes, los. / In Deckung, Blick nach vorn. / Köpfe runter, unten bleiben.
west.inf_dig|Spaten raus, wir graben uns ein. / Fangen mit dem Graben an. / Die ersten Spatenstiche. / Verstanden, heben eine Stellung aus. / Wir graben. Gib uns ein paar Minuten.
west.inf_build|Machen wir, bauen Verteidigung auf. / Füllen jetzt Sandsäcke. / Verstanden, wir bauen hier. / Bringt das Material nach vorn.
west.inf_garrison|Gehen ins Gebäude. / Aufstellen, wir gehen rein. / Wir halten diese Fenster. / Gehen rein. Räumt jedes Zimmer.
west.inf_retreat|Weichen zurück! / Lösen uns, gehen nach hinten! / Verstanden, wir ziehen ab! / Gruppenweise zurück. Los!
west.inf_contact|Feindkontakt! Voraus! / Feindliche Infanterie, links! / Feindkontakt! Am Waldrand! / Ich sehe sie! Genau voraus! / Sie rücken auf uns vor! / Bewegung! Genau da!
west.inf_suppressed|Wir liegen fest! / Schweres Feuer hier! / Kommen nicht weg, sie haben uns im Visier! / Zu viel Feuer, wir brauchen Rauch! / Köpfe runter! Unten bleiben!
west.inf_mandown|Mann getroffen! Mann getroffen! / Ihn hat's schlimm erwischt! Bleib bei ihm! / Wir haben Verwundete hier! / Ich brauche hier Hilfe! / Bringt ihn in Deckung!
west.inf_medic|He! Wir brauchen einen Sanitäter! / Ich bin getroffen! Sanitäter! / Hilf mir doch jemand! / Hierher, Sanitäter! Beeilung!
west.inf_grenade|Granate ist raus! / Ich werfe eine Granate! / Alle runter! Handgranate! / Granate fliegt rüber!
west.inf_incoming|Alle runter! Beschuss! / Runter! Runter! / Achtung! Mörser! / In Deckung! Beschuss!
west.inf_ammo|Munition wird knapp! / Wir sind bei den letzten Magazinen! / Hier ist die Munition fast alle!
west.inf_kill|Ziel ausgeschaltet. / Hab ihn. / Einer weniger. / Gute Treffer, er liegt.
west.inf_reload|Lade nach! / Magazinwechsel! / Wechsle das Magazin, gib mir Deckung!
west.mg_select|Maschinengewehr bereit. / MG steht, Gurt ist drin. / Gib uns einen Bereich zum Sichern.
west.at_select|Panzerabwehr, bereit. / Rohr ist geladen. Such mir einen Panzer. / Zeig uns etwas Schweres.
west.at_fire|Rakete ist raus! / Hinter uns ist frei, Feuer! / Rakete fliegt! / Feuern auf das Fahrzeug!
west.sniper_select|Das Glas ist klar. / In Stellung, beobachte. / Ich habe freie Sicht. / Ruhig hier oben. Bereit.
west.mortar_select|Mörsertrupp, Rohr ist bereit. / Gib uns Koordinaten. / Granaten liegen bereit.
west.mortar_fire|Schuss! / Einlegen. Feuer! / Mörser feuert, Abstand halten! / Schuss ist raus, auf den Einschlag warten!
west.engineer_select|Pioniere, bereit zum Bauen. / Werkzeug ist gepackt. Wohin? / Minen, Draht, Brücken. Du entscheidest. / Hier Pioniere.
west.medic_select|Sanitäter. Sprich. / Die Tasche ist gepackt. / Wen soll ich flicken? / Bereit, Verwundete zu versorgen.
west.recon_select|Spähtrupp, Augen offen. / Späher bereit. Wir bleiben leise. / Beobachten das Gelände vor uns.
west.drone_launch|Drohne ist in der Luft. / Start. Das Bild ist gut. / Sie ist oben, ich habe das Bild. / Drohne ist weg, steuere aufs Ziel.
west.sf_select|Spezialkräfte, bereit und leise. / Niemand weiß, dass wir hier sind. / Gib uns die schwere Aufgabe. / Nachtarbeit? Wir sind bereit.
west.tank_select|Panzer bereit, Motor ist warm. / Luken sind dicht. Befehle? / Kanone geladen. / Schwerer Panzer, steht bereit. / Fahrer bereit. Richtschütze bereit. / Hier Panzerkommandant, sprich.
west.tank_move|Fahrer, vorwärts. / Rollen los. / Verstanden, die Ketten laufen. / Verlegen den Panzer. / Rücken vor, achtet auf die Flanken.
west.tank_attack|Richtschütze, Ziel voraus! / Geladen. Feuer! / Ziel erfasst. Schuss! / Schuss ist unterwegs! / Turm nach rechts. Feuer!
west.tank_hit|Treffer! Wir fahren noch! / Panzerung hält, weiterkämpfen! / Wanne beschädigt! / Der ist durchgegangen!
west.apc_select|Transporter bereit zum Einsteigen. / Hinten ist Platz für einen Trupp. / Rampe ist unten, rein mit ihnen. / Transporter, steht bereit.
west.arty_select|Batterie bereit für Aufträge. / Geschütze sind gerichtet und warten. / Feuerleitung, sprich. / Schick uns Koordinaten.
west.arty_fire|Granaten sind unterwegs! / Batterie, Feuer! / Feuerauftrag, Geschütze feuern! / Granaten in der Luft!
west.heli_select|Hier Pilot, Rotor dreht. / In der Luft und bereit. / Hubschrauber vor Ort. / Sprit reicht. Wo willst du uns haben? / Wir fliegen, sprich.
west.heli_move|Drehen auf neuen Kurs. / Verstanden, fliegen tief. / Sind unterwegs, Nase runter. / Wechseln die Position, bleiben tief.
west.heli_attack|Gehen in den Anflug! / Bordkanone, Feuer! / Raketen sind raus! / Ich habe das Ziel, Feuer!
west.truck_select|Lkw ist beladen, los geht's. / Nachschubfahrer, bereit. / Wo soll die Ladung hin? / Tank ist voll. Bereit zur Abfahrt.
west.digger_select|Bagger läuft. / Wo soll das Loch hin? / Schaufel ist bereit. Zeig mir die Stelle. / Hier Bagger. Stecke den Boden ab.
west.unit_ready|Neue Einheit bereit für Befehle. / Einheit ist einsatzbereit.
west.building_done|Bau abgeschlossen. / Das Bauwerk ist fertig.
west.no_supply|Nicht genug Nachschub. / Das können wir uns noch nicht leisten.
west.no_manpower|Dafür fehlen uns die Leute.
west.no_ammo|Die Munitionslager sind leer.
west.base_attacked|Unsere Basis wird angegriffen! / Der Feind schlägt auf unsere Basis ein!
west.unit_lost|Wir haben eine Einheit verloren. / Kontakt zu einem Trupp abgerissen.
west.flag_captured|Sektor gesichert. / Wir haben das Ziel eingenommen.
west.flag_lost|Wir haben den Sektor verloren. / Der Feind hat unsere Stellung genommen.
west.fob_done|Vorgeschobene Basis ist einsatzbereit.
west.fob_lost|Vorgeschobene Basis zerstört. / Wir haben die vorgeschobene Basis verloren.
west.enemy_armor|Feindliche Panzer nähern sich! / Panzer gesichtet, sie kommen auf uns zu!
west.enemy_air|Feindliche Flugzeuge im Anflug! / Feindliche Hubschrauber in der Gegend!
west.enemy_drone|Feindliche Drohne über uns! / Drohnen im Anflug, achtet auf den Himmel!
west.enemy_arty|Feindliche Artillerie feuert! / Granaten im Anflug, räumt das Gebiet!
west.strike_inbound|Luftschlag im Anflug. / Schlag genehmigt. Zielgebiet räumen. / Die Bomben sind unterwegs.
west.reinforcements|Verstärkung ist eingetroffen. / Frische Truppen am Sammelpunkt.
west.supply_dropped|Der Abwurf ist am Boden. / Euer Nachschub liegt am Boden.
west.tickets_low|Uns gehen die Reserven aus. / Viel mehr Verluste verkraften wir nicht.
west.wave_incoming|Feindliche Welle kommt! / Nächster Angriff kommt. Macht euch bereit!
west.research_done|Forschung abgeschlossen.
west.victory|Das Feld gehört uns. Gut gemacht. / Der Feind ist geschlagen. Sieg.
west.defeat|Die Schlacht ist verloren. Alle zurück. / Die Linie ist gebrochen. Holt alle raus.
west.battle_start|An alle, der Einsatz beginnt jetzt. / Hier Führung. Viel Glück da draußen. / Alle auf ihre Posten. Hier fängt es an.
west.silo_found|Wir haben das feindliche Silo gefunden. / Raketensilo gesichtet. Wird markiert.
west.silo_armed|Das Silo macht scharf. Noch drei Minuten. / Sie betanken die Rakete. Haltet sie auf.
west.silo_destroyed|Silo zerstört. Die Gefahr ist vorbei. / Dieses Silo startet nichts mehr.
west.nuke_warning|Atomwarnung. Alle Einheiten in Deckung. / Sprengkopf ist in der Luft. Unter die Erde.
west.storm_coming|Sandsturm zieht auf. Schlechte Sicht. / Staubsturm kommt. Bleibt dicht zusammen.
west.storm_over|Der Sandsturm ist durch. / Der Staub legt sich. Weitermachen.
west.wave_left|Feindliche Welle von links. / Sie sammeln sich links von uns.
west.wave_right|Feindliche Welle von rechts. / Achtet auf rechts, sie kommen.
west.wave_front|Feindliche Welle direkt von vorn. / Sie stellen sich vor uns auf.
west.wave_rear|Feindliche Welle von hinten. / Sie haben uns umgangen. Achtet auf hinten.
west.bridge_tank|Brückenpanzer gesichtet. Sie wollen rüber. / Sie bringen eine Brücke zum Fluss.
west.crossing_stopped|Brückenpanzer ist weg. Übergang gestoppt. / Der Übergang ist gescheitert. Gute Arbeit.
west.jet_called|Jet angefordert. Warte. / Dein Jet startet gerade.
west.jet_inbound|Jet ist unterwegs. Köpfe unten lassen. / Komme schnell rein. Ich sehe dein Ziel.
west.jet_lost|Wir haben den Jet verloren. / Unser Jet ist abgestürzt.
west.bomber_lost|Der Bomber wurde abgeschossen. / Wir haben den Bomber verloren.
west.oneway_drone|Angriffsdrohne im Anflug. Schießt sie ab. / Eine Drohne hält genau auf uns zu.
west.inf_prisoner|Wir haben einen Gefangenen. / Er ergibt sich. Wir nehmen ihn mit.
west.inf_rope|Das Seil ist draußen, halt dich fest. / Wir werfen dir eine Leine zu, festhalten.
west.inf_rope_got|Hab ihn. Zieht ihn hoch. / Er ist raus. Ihm geht's gut.
west.tank_smoke|Werfen Rauch. / Rauch steht, setzen zurück.
west.inf_no_range|Zu weit von hier. / Sie sind außer Reichweite.
west.inf_no_line|Kein freier Schuss von hier. / Etwas versperrt uns die Sicht.
west.inf_no_armor|Unsere Kugeln prallen nur ab. / Gegen diese Panzerung kommen wir nicht an.
west.inf_floor_clear|Dieses Stockwerk ist sauber. Weiter hoch. / Erdgeschoss ist sauber. / Oben ist sauber.
west.inf_roof_clear|Dach gesichert. Das Gebäude gehört uns. / Wir sind auf dem Dach. Alles sauber.
west.inf_trench_collapsed|Der Graben ist gerade eingestürzt. / Ein Teil vom Graben ist weg.
west.inf_tunnel_found|Hier unten ist ein Tunnel. / Da ist ein Tunnel. Er geht tief.
west.army_full|Wir sind vollzählig. Kein Platz mehr. / Mehr Einheiten können wir nicht führen.
west.reserve_arrived|Die Reserve ist eingetroffen. / Reservetruppen sind in Stellung.
west.inf_captured|Sie haben einige von uns gefangen genommen. / Achtung, Leute von uns sind in Feindeshand.
west.inf_talks|Gefangener hat geredet. Sieh auf die Karte. / Er hat viel erzählt. Stellungen markiert.
west.inf_freed|Wir haben unsere Leute wieder. / Unsere Männer sind frei. Willkommen zurück.
west.field_yougood|Alles gut? Kannst du gehen? / Hey. Hey, sieh mich an. Alles gut? / So, das müsste halten. Geht's?
west.field_imgood|Mir geht's gut. Geht schon. Los, los. / Ja, ich steh wieder. Weiter. / Ich kann noch kämpfen. Komm.
east.inf_select|Ich höre, Kommandeur. / Unser Trupp ist bereit für Befehle. / Wir sind hier, Kommandeur. / Wir warten auf deine Befehle. / Gruppe in Stellung. / Bereit für die Aufgabe. / Die Waffen sind bereit. / Jawohl, Kommandeur.
east.inf_move|Befehl erhalten. Rücken ab. / Wir gehen jetzt. / Vorwärts, schnell. / Gehen zum Punkt. / Der Trupp ist in Bewegung. / Abstand halten. Mir nach. / Verstanden, wechseln die Stellung. / Wir werden dort sein.
east.inf_attack|Angriff! Vorwärts! / Eröffnet das Feuer! / Ich habe das Ziel. Feuer! / Setzt ihnen zu! / Wir werden sie brechen! / Trupp, Sturm! / Vernichtet diese Stellung! / Auf mein Kommando, Feuer!
east.inf_cover|In Deckung. / Alle runter. / Bleibt hinter der Mauer. / Die Deckung ist gut. Wir halten hier.
east.inf_dig|Wir graben uns hier ein. / Nehmt die Spaten. Arbeitet schnell. / Der Graben wird tief. / Der Boden ist weich. Wir graben. / Wir graben jetzt.
east.inf_build|Wir bauen es stabil. / Sandsäcke hier, Draht dort. / Die Arbeit hat begonnen. / Bauauftrag erhalten.
east.inf_garrison|Ins Haus. / Nehmt das obere Stockwerk. / Wir bleiben drin und halten. / Prüft die Türen. Prüft die Fenster.
east.inf_retreat|Wir weichen zurück! / Stellung aufgeben. Los! / Wir gehen zurück zur zweiten Linie! / Geordneter Rückzug, keine Panik!
east.inf_contact|Feind! Vor uns! / Ich sehe den Feind! Links! / Soldaten in den Bäumen! / Dort! An der Straße! / Feind hinter der Mauer! / Sie kommen! Rechte Flanke!
east.inf_suppressed|Sie nageln uns fest! / Zu viel Feuer! Kommen nicht weg! / Wir liegen unter schwerem Feuer! / Kopf unten lassen! / Rauch! Wir brauchen Rauch!
east.inf_mandown|Wir haben Verwundete! / Er ist verwundet! Helft ihm! / Mann getroffen! Hier! / Zieht ihn zurück! Zieht ihn! / Einer von uns liegt am Boden!
east.inf_medic|Wir brauchen einen Arzt! Hierher! / Ich bin verwundet! Helft mir! / Arzt! Schnell! / Mein Bein! Ich brauche einen Arzt!
east.inf_grenade|Granate! Ich werfe! / Granate ist raus! / Fangt das hier! / Granate über die Mauer!
east.inf_incoming|Artillerie! Alle runter! / Granaten! In Deckung! / Wir werden beschossen! / Auf den Boden! Sofort!
east.inf_ammo|Munition ist knapp! / Letztes Magazin hier! / Wir brauchen Munition, Kommandeur!
east.inf_kill|Ziel vernichtet. / Der ist erledigt. / Ein Feind weniger. / Guter Schuss. Er ist gefallen.
east.inf_reload|Lade nach! / Wechsle das Magazin! / Leer! Gebt mir Deckung!
east.mg_select|Maschinengewehr in Stellung. / Gurt geladen. Rohr ist kalt. / Wir können das ganze Feld halten.
east.at_select|Panzerabwehrtrupp bereit. / Rakete geladen. / Zeig uns den Panzer.
east.at_fire|Eine Rakete für euch! / Seht, er brennt! / Rakete gestartet! / Schießen auf das Fahrzeug!
east.sniper_select|Von hier sehe ich alles. / Gewehr ist bereit. / Heute geht kein Wind. / Ein Schuss genügt.
east.mortar_select|Mörsertrupp bereit. / Granaten sind gestapelt. Wir warten. / Gib uns Entfernung und Richtung.
east.mortar_fire|Alles, was wir haben. Feuer! / Granate im Rohr. Feuer! / Die erste fliegt! / Sagt uns, wo es einschlägt!
east.engineer_select|Pioniere sind bereit. / Wir bauen, wir sprengen. Such dir was aus. / Sprengstoff ist gepackt. / Die Pioniere hören.
east.medic_select|Sanitäter hört. / Die Verbände sind bereit. / Wo sind die Verwundeten? / Ich halte sie am Leben.
east.recon_select|Späher in Stellung. / Wir sehen sie. Sie sehen uns nicht. / Still. Wir beobachten.
east.drone_launch|Drohne fliegt. / Ich habe ein Bild. Gutes Bild. / Start. Suche ein Ziel. / Unsere Drohne findet sie.
east.sf_select|Sondergruppe bereit. / Lautlos und bereit. / Niemand wird uns hören. / Wir wollen eine schwere Aufgabe.
east.tank_select|Panzer ist bereit. / Motor läuft. Warten auf Befehle. / Kanone geladen. Wo ist das Ziel? / Starke Panzerung. Wir fürchten nichts. / Besatzung auf den Posten. / Das Eisen ist heiß. Gib den Befehl.
east.tank_move|Panzer rollt. / Fahrer, bring uns nach vorn. / Volle Kraft. Wir rollen. / Die Straße wird sich an uns erinnern. / Panzer fährt zum Punkt.
east.tank_attack|Kanone ist bereit. Feuer! / Ziel voraus. Feuer! / Kanone ist auf dem Ziel! / Nach rechts! Schießt! / Richtschütze, mach Schluss mit ihm!
east.tank_hit|Treffer auf die Panzerung! Wir stehen! / Wir sind getroffen! Weiter! / Der Motor brennt! / Die Kette ist beschädigt!
east.apc_select|Transporter bereit. Bringt die Soldaten. / Platz für einen Trupp. / Türen sind offen. Steigt ein. / Transporter ist bereit, Kommandeur.
east.arty_select|Die Batterie hört. / Die Geschütze warten auf ihr Wort. / Koordinaten, bitte. / Die Rohre sind warm. Gebt uns Arbeit.
east.arty_fire|Batterie, Feuer! / Granaten fliegen! / Volle Salve! / Die ganze Batterie feuert!
east.heli_select|Hubschrauber ist bereit. / Pilot hört. / Rotor auf voller Drehzahl. / Wir schweben. Wohin fliegen wir? / Raketen scharf. Wir warten.
east.heli_move|Neuer Kurs bestätigt. / Fliegen tief und schnell. / Fliegen dorthin. / Wir drehen jetzt.
east.heli_attack|Beginnen den Anflug! / Raketen, los! / Kanone feuert! / Ich sehe das Ziel. Greife an!
east.truck_select|Der Tank ist voll. / Ladung ist gesichert. / Wohin fahre ich? / Schlechte Straße. Ich fahre sie trotzdem.
east.digger_select|Bagger ist bereit. / Zeig mir, wo ich graben soll. / Die Maschine ist warm. / Tiefes Loch oder langer Graben?
east.unit_ready|Neue Einheit wartet auf Befehle. / Die Einheit steht zu deiner Verfügung.
east.building_done|Der Bau ist beendet. / Das Gebäude kann genutzt werden.
east.no_supply|Zu wenig Nachschub. / Dafür brauchen wir mehr Nachschub.
east.no_manpower|Wir haben keine Soldaten mehr zu schicken.
east.no_ammo|Das Munitionslager ist leer.
east.base_attacked|Unsere Basis wird angegriffen! / Feind an der Basis! Verteidigt sie!
east.unit_lost|Einheit vernichtet. / Wir haben einen Trupp verloren.
east.flag_captured|Die Stellung gehört uns. / Der Sektor ist unter unserer Kontrolle.
east.flag_lost|Der Feind hat unseren Sektor erobert. / Wir haben die Stellung verloren.
east.fob_done|Die vorgeschobene Basis ist bereit.
east.fob_lost|Die vorgeschobene Basis ist zerstört. / Die vorgeschobene Basis gibt es nicht mehr.
east.enemy_armor|Feindliche Panzer kommen! / Feindliche Panzer auf der Straße!
east.enemy_air|Feindliche Flugzeuge entdeckt! / Hubschrauber kommen! Flugabwehr, bereit!
east.enemy_drone|Feindliche Drohne über uns! / Drohnenangriff! Achtet auf den Himmel!
east.enemy_arty|Feindliche Artillerie eröffnet das Feuer! / Sie beschießen uns! Geht in Deckung!
east.strike_inbound|Der Schlag ist unterwegs. / Flugzeug nähert sich dem Ziel. / Unsere Raketen schlagen gleich ein.
east.reinforcements|Verstärkung ist eingetroffen. / Frische Soldaten am Sammelpunkt.
east.supply_dropped|Der Nachschub ist gelandet. / Die Ladung ist am Boden.
east.tickets_low|Unsere Reserven sind fast aufgebraucht. / Wir dürfen keine Männer mehr verlieren.
east.wave_incoming|Ein feindlicher Angriff kommt! / Die nächste Welle! Alle auf die Posten!
east.research_done|Neue Technik ist bereit.
east.victory|Sieg. Der Feind ist gebrochen. / Schlacht gewonnen. Gute Arbeit, Soldaten.
east.defeat|Wir sind geschlagen. Rückzug. / Die Front bricht. Rettet, wen ihr könnt.
east.battle_start|Achtung. Der Einsatz beginnt. / Alle Einheiten auf ihre Posten. / Der Befehl ist gegeben. Vorwärts.
east.silo_found|Wir wissen, wo ihre Rakete steht. / Feindliches Silo auf der Karte. Angreifen.
east.silo_armed|Ihre Rakete ist scharf. Drei Minuten. / Das Silo bereitet den Start vor. Macht schnell.
east.silo_destroyed|Das Silo ist zerstört. Wir sind sicher. / Ihre Rakete wird nie fliegen.
east.nuke_warning|Atomangriff. In die Schutzräume. / Der Sprengkopf kommt. In Deckung.
east.storm_coming|Ein Sandsturm kommt. Schützt die Augen. / Im Wind ist Sand. Bleibt in Deckung.
east.storm_over|Der Sturm ist vorbei. Wir sehen wieder. / Der Sand hat sich gelegt. Weiter.
east.wave_left|Sie greifen von links an. / Bewegung links. Macht euch bereit.
east.wave_right|Sie greifen von rechts an. / Die rechte Seite. Sie kommen.
east.wave_front|Sie greifen von vorn an. / Geradeaus. Eine große Gruppe.
east.wave_rear|Sie greifen von hinten an. / Feind hinter uns. Dreht um.
east.bridge_tank|Brückenpanzer am Fluss. / Sie bringen eine Brücke. Zerstört sie.
east.crossing_stopped|Brückenpanzer zerstört. Niemand kommt rüber. / Der Übergang ist gestoppt.
east.jet_called|Wir haben ein Flugzeug angefordert. Wartet. / Der Pilot hat unsere Anforderung.
east.jet_inbound|Jet nähert sich. Unten bleiben. / Ich bin unterwegs. Zeig mir das Ziel.
east.jet_lost|Der Jet ist verloren. / Unser Pilot kam nicht zurück.
east.bomber_lost|Der Bomber ist verloren. / Sie haben unseren Bomber abgeschossen.
east.oneway_drone|Angriffsdrohne kommt. Schießt sie ab. / Eine Drohne fliegt direkt auf uns zu.
east.inf_prisoner|Wir haben einen lebend gefasst. / Er gibt auf. Wir nehmen ihn mit.
east.inf_rope|Das Seil ist draußen. Halt es fest. / Nimm das Seil. Wir ziehen dich rein.
east.inf_rope_got|Wir haben ihn. Zieht ihn raus. / Er ist aus dem Wasser. Gut.
east.tank_smoke|Wir nebeln uns ein und fahren zurück. / Der Rauch steht. Sie sind blind.
east.inf_no_range|Es ist zu weit von hier. / Wir erreichen sie nicht.
east.inf_no_line|Wir sehen das Ziel nicht. / Kein freier Schuss. Wir müssen weiter.
east.inf_no_armor|Ihre Panzerung ist zu stark für uns. / Unsere Kugeln richten da nichts aus.
east.inf_floor_clear|Dieses Stockwerk ist sauber. Das nächste. / Niemand mehr auf diesem Stockwerk. / Zweiter Stock ist sauber.
east.inf_roof_clear|Das Dach gehört uns. / Wir halten das Dach. Das Haus ist sauber.
east.inf_trench_collapsed|Der Graben ist eingestürzt. / Der Graben ist kaputt. Wir graben neu.
east.inf_tunnel_found|Hier ist ein Tunnel. / Wir haben einen Weg unter die Erde gefunden.
east.army_full|Die Armee ist voll. Keine Einheiten mehr. / Kein Platz für weitere Einheiten.
east.reserve_arrived|Frische Soldaten sind da. / Unsere Reserve ist da.
east.inf_captured|Sie haben einige unserer Männer gefangen. / Soldaten von uns sind in Feindeshand.
east.inf_talks|Der Gefangene hat geredet. Sieh zur Karte. / Er hat alles gesagt. Wir wissen, wo sie sind.
east.inf_freed|Unsere Männer sind wieder bei uns. / Unsere Leute sind zurück. In Sicherheit.
east.field_yougood|Geht es? Steh auf, langsam. / Sieh mich an. Kannst du gehen? / Fertig. Alles gut?
east.field_imgood|Mir geht es gut. Los, los. / Ich kann allein laufen. Danke. / Es ist nichts. Wir gehen weiter.
rebel.inf_select|Ja, wir sind hier. / Was ist der Plan? / Sag einfach Bescheid. / Die Jungs sind bereit. / Sprich mit uns. / Wir stehen noch. / Du hast gerufen? / Wir kennen diese Straßen.
rebel.inf_move|Gut, wir gehen. / Hier lang, kommt. / Bleibt zusammen, los. / Wir finden schon einen Weg. / Schnell und leise. / Sind unterwegs, Boss. / Hinten durch, beeilt euch. / Alles klar, wir gehen.
rebel.inf_attack|Auf sie! / Macht ihnen Feuer! / Die haben sich die falsche Stadt ausgesucht! / Alle zusammen, jetzt! / Wir haben sie, schießt! / Jeder Schuss zählt! / Hart zuschlagen, dann weg! / Das ist für unsere Heimat!
rebel.inf_cover|Hinter die Mauer. / Runter, runter, unten bleiben. / Lasst euch nicht sehen. / Guter Platz. Hierbleiben.
rebel.inf_dig|Schnapp dir eine Schaufel. / Notfalls graben wir die ganze Nacht. / Die Erde ist weich, fangt an. / Keiner hört auf, bis es tief ist. / Wir graben. Passt auf uns auf.
rebel.inf_build|Wir bauen es aus Schrott. / Türmt es auf, macht es stabil. / Gib mir fünf Minuten und einen Hammer. / Macht die Straße dicht.
rebel.inf_garrison|Ins Haus, schnell. / Nehmt das Dach und die Fenster. / Das hier gehört jetzt uns. / Rein. Achtet auf die Treppe.
rebel.inf_retreat|Zeit zu gehen! / Zurück, wir kämpfen ein andermal! / Raus hier, raus hier! / Lasst es! Wir hauen ab!
rebel.inf_contact|Da sind sie! / Soldaten! Da drüben! / Sie kommen die Straße hoch! / Vorsicht, links! / Ich sehe sie! Bei den Autos! / Wir kriegen Besuch!
rebel.inf_suppressed|Wir sitzen hier fest! / Sie halten uns unten! / Ich kann nicht mal hochschauen! / Schießt doch mal einer zurück! / Unten bleiben! Unten bleiben!
rebel.inf_mandown|Er liegt! Helft mir! / Sie haben ihn getroffen! Helft doch! / Hierher! Er blutet! / Bringt ihn rein, schnell! / Bleib bei mir, Bruder!
rebel.inf_medic|Ich bin getroffen! Schlimm! / Holt den Doktor! / Hilfe! Hierher! / Sanitäter! Bitte!
rebel.inf_grenade|Ich werf eine! / Granate! Köpfe runter! / Brandflasche! Vorsicht! / Weg da! Granate!
rebel.inf_incoming|Sie beschießen uns! Lauft! / Granaten! Ins Haus! / Runter, sofort! / Jetzt kommt's!
rebel.inf_ammo|Ich bin fast leer! / Zählt eure Kugeln! / Hat jemand noch Patronen?
rebel.inf_kill|Hab einen! / Der steht nicht mehr auf. / Das war für meinen Bruder. / Einer weg, viele übrig.
rebel.inf_reload|Moment, lade nach! / Ich bin leer! / Neues Magazin, deckt mich!
rebel.mg_select|Das große Gewehr ist bereit. / Voller Gurt ist drin. / Ich halte ihre Köpfe unten.
rebel.at_select|Das Rohr liegt auf der Schulter. / Panzer machen uns keine Angst. / Lass ihn näher kommen.
rebel.at_fire|Hier kommt die Rakete! / Rakete geht raus! / Genau in die Seite! / Zerlegt den Panzer!
rebel.sniper_select|Opas Gewehr schießt noch. / Hier rauf schaut keiner. / Ganz ruhig atmen. / Ich hab den ganzen Tag Zeit.
rebel.mortar_select|Das Rohr ist bereit. / Selbst gebaut, aber es geht. / Sag uns, wie weit.
rebel.mortar_fire|Rein damit! / Da fliegt sie! / Ohren zu! / Eine ist unterwegs!
rebel.engineer_select|Ich repariere alles. / Ich hab Draht, Klebeband und Zeit. / Fallen sind mein Ding. / Was soll gebaut werden?
rebel.medic_select|Früher war ich in der Pflege. / Hab Verbände, nicht viele. / Bringt sie zu mir. / Ich tue, was ich kann.
rebel.recon_select|Ich kenne jede Gasse. / Mich bemerkt keiner. / Ich seh mal nach.
rebel.drone_launch|Das Spielzeug fliegt. / Online gekauft, läuft super. / Schau auf den Bildschirm. / Ich flieg sie rein.
rebel.sf_select|Die alte Garde ist da. / Das machen wir nicht zum ersten Mal. / Gib uns die Drecksarbeit. / Kein Lärm, keine Fehler.
rebel.tank_select|Alt ist er, aber er fährt. / Den haben wir selbst erbeutet. / Das große Biest ist wach. / Eine Granate nach der anderen. / Stinkt hier drin. Bereit. / Hoffentlich halten die Bremsen.
rebel.tank_move|Los geht's, festhalten! / Er rollt, würg ihn nicht ab. / Straße frei! / Er fährt, irgendwie. / Fahrer, gib Gas.
rebel.tank_attack|Laden! Schießen! / Zielt auf sie! / Großes Rohr, großer Krach! / Weiter schießen! Feuer! / Mitten durch!
rebel.tank_hit|Sie haben uns erwischt! Geht noch! / Da brennt was! / Er fällt auseinander! / Das war knapp!
rebel.apc_select|Steigt ein, Gurte gibt's nicht. / Ein Laster mit Panzerung, so ungefähr. / Platz für die Jungs ist da. / Türen sind zugeschweißt, nehmt die Luke.
rebel.arty_select|Raketen auf dem Laster, bereit. / Wohin zielen wir? / Alte Rohre, neuer Ärger. / Gib mir einen Straßennamen.
rebel.arty_fire|Lasst sie fliegen! / Da fliegen die Raketen! / Feuern und wegfahren! / Das wird sie aufwecken!
rebel.heli_select|Kaum zu glauben, dass das Ding fliegt. / Hier Pilot, keine Sorge. / Der Rotor wackelt, geht schon. / Hier oben, Boss. / Noch ein halber Tank.
rebel.heli_move|Tief über die Dächer. / Festhalten, wir drehen. / Fliegen jetzt hin. / Kopf drinnen lassen.
rebel.heli_attack|Wir stürzen uns auf sie! / Schießt aus der Tür! / Raketen, los, los! / Genau auf sie zu!
rebel.truck_select|Laster ist voll, Motor läuft gut. / Ich kenne einen Schleichweg. / Lieferungen, Tag und Nacht. / Beeilt euch beim Laden.
rebel.digger_select|Ist aus dem Steinbruch geliehen. / Früher hab ich Fundamente gegraben. / Wo kommt das Loch hin? / Die große Schaufel ist bereit.
rebel.unit_ready|Neue Kämpfer sind bereit. / Mehr Hände für den Kampf.
rebel.building_done|Steht. / Fertig, das hält.
rebel.no_supply|Dafür haben wir nicht genug. / Der Nachschub ist zu knapp.
rebel.no_manpower|Wir haben keinen mehr zu schicken.
rebel.no_ammo|Wir haben keine Munition mehr.
rebel.base_attacked|Sie greifen unsere Basis an! / Sie haben unser Lager gefunden! Haltet es!
rebel.unit_lost|Wir haben gute Leute verloren. / Eine unserer Gruppen ist weg.
rebel.flag_captured|Der Ort gehört uns. / Wir haben ihn. Jetzt halten.
rebel.flag_lost|Sie haben ihn uns abgenommen. / Das Stück haben wir verloren.
rebel.fob_done|Das vordere Lager ist bereit.
rebel.fob_lost|Das vordere Lager ist weg. / Sie haben unser Lager zerstört.
rebel.enemy_armor|Panzer! Die haben Panzer! / Panzer kommen die Straße hoch!
rebel.enemy_air|Flugzeuge! Runter von der Straße! / Hubschrauber im Anflug!
rebel.enemy_drone|Drohne über uns, versteckt euch! / Ich höre eine Drohne. Schaut hoch!
rebel.enemy_arty|Sie beschießen uns! / Artillerie! In die Keller!
rebel.strike_inbound|Der Schlag kommt. / Geht weg da, gleich kracht es. / Unser dickes Ding ist in der Luft.
rebel.reinforcements|Hilfe ist da. / Gerade sind neue Freiwillige gekommen.
rebel.supply_dropped|Nachschub ist unten, holt ihn. / Die Lieferung ist angekommen.
rebel.tickets_low|Lange halten wir das nicht mehr aus. / Uns gehen die Leute aus.
rebel.wave_incoming|Sie kommen wieder! / Noch eine Welle! Macht euch bereit!
rebel.research_done|Wir haben's rausgefunden.
rebel.victory|Geschafft! Die Stadt gehört uns! / Sie laufen weg! Wir haben gewonnen!
rebel.defeat|Es ist vorbei. Haut ab, solange ihr könnt. / Die hier haben wir verloren. Verteilt euch.
rebel.battle_start|Jetzt gilt es. Alle bereit? / Sie kommen. Haltet die Linie. / Für unsere Häuser. Los.
rebel.silo_found|Wir haben ihr Raketensilo gefunden. / Da verstecken sie es also. Ist markiert.
rebel.silo_armed|Die Rakete ist bald bereit. Drei Minuten. / Sie betanken die Rakete. Bewegt euch.
rebel.silo_destroyed|Das Silo ist hin. Wir können aufatmen. / Heute kein Start. Das Silo ist weg.
rebel.nuke_warning|Sie haben sie gestartet. Unter die Erde. / Die große Bombe kommt. Sucht einen Keller.
rebel.storm_coming|Sandsturm rollt an. Tuch vors Gesicht. / Staub kommt. Dann sehen sie uns auch nicht.
rebel.storm_over|Der Sturm ist weg. Klopft den Sand ab. / Der Staub legt sich. Augen auf.
rebel.wave_left|Sie kommen von links. / Links, ein ganzer Haufen.
rebel.wave_right|Sie kommen von rechts. / Rechts, da kommen sie.
rebel.wave_front|Sie kommen direkt auf uns zu. / Geradeaus, jede Menge.
rebel.wave_rear|Sie kommen von hinten. / Sie sind hintenrum gekommen. Passt auf.
rebel.bridge_tank|Die haben einen Panzer mit Brücke obendrauf. / Brückenpanzer am Fluss. Brennt ihn ab.
rebel.crossing_stopped|Keine Brücke, kein Übergang. Schön. / Die sitzen drüben fest.
rebel.jet_called|Wir haben den Jet gerufen. / Der Jet kommt, frag nicht wie.
rebel.jet_inbound|Ich bin's, hier oben. Bleibt unten. / Komme schnell rein. Zeig mir, wo.
rebel.jet_lost|Wir haben den Jet verloren. / Der Jet ist runtergekommen.
rebel.bomber_lost|Der Bomber ist weg. / Sie haben den Bomber abgeschossen.
rebel.oneway_drone|Das Summen? Angriffsdrohne. Versteckt euch. / Fliegende Bombe kommt. Schießt sie runter.
rebel.inf_prisoner|Wir haben einen lebend erwischt. / Der hat genug. Wir haben einen Gefangenen.
rebel.inf_rope|Hier, fang das Seil. / Halt dich am Seil fest, wir ziehen.
rebel.inf_rope_got|Hab dich. Alles gut. / Er ist nass, aber draußen.
rebel.tank_smoke|Machen Rauch, setzen zurück. / Rauch kommt. Ich seh gar nichts.
rebel.inf_no_range|Zu weit. Wir müssen näher ran. / Da kommen wir nicht hin.
rebel.inf_no_line|Von hier nicht zu sehen. / Da ist eine Mauer im Weg.
rebel.inf_no_armor|Kugeln jucken das Ding nicht. / Dafür brauchen wir was Größeres.
rebel.inf_floor_clear|Unten ist alles sauber. / Dieses Stockwerk ist sauber. Weiter hoch. / Hier oben ist keiner mehr.
rebel.inf_roof_clear|Wir haben das Dach. / Das Dach gehört uns. Schöne Aussicht.
rebel.inf_trench_collapsed|Der Graben ist über uns eingestürzt. / Die Wand hat nachgegeben. Grabt es frei.
rebel.inf_tunnel_found|Hier unten ist ein Tunnel. / Da geht ein Weg unter der Straße durch.
rebel.army_full|Wir sind voll. Erst mal keine Kämpfer mehr. / Zu viele Mäuler zu stopfen. Das sind alle.
rebel.reserve_arrived|Es sind noch mehr Kämpfer gekommen. / Unsere Verstärkung hat's geschafft.
rebel.inf_captured|Sie haben welche von uns. / Sie haben unsere Freunde. Die holen wir uns.
rebel.inf_talks|Unser Gast redet gern. Sieh auf die Karte. / Er hat geredet. Wir wissen, wo sie schlafen.
rebel.inf_freed|Unsere Freunde sind wieder bei uns. / Sie sind frei. Bringt ihnen mal Wasser.
rebel.field_yougood|Bist du noch da? Alles gut? / Okay, fertig. Kannst du stehen? / Besser krieg ich's nicht hin. Geht's?
rebel.field_imgood|Mir geht's gut. Los, los, los. / Ja, alles gut. Nicht stehen bleiben. / Ich atme noch. Weiter geht's.
#dir
host.t|Ein Spiel eröffnen
host|Der Raum läuft in deinem Browser. Von dort lädst du deine Freunde ein, einen nach dem anderen.
join.t|In ein Spiel kommen
join|Ein Freund hat dir eine Einladung geschickt? Setz sie hier ein.
place|Einladung
srv.t|Eine Liste der Spiele und Schnellsuche
srv|Fremde brauchen einen Ort, an dem sie sich treffen: den kleinen Server, der beim Spiel dabei ist. Er läuft auf jedem Rechner.
inv.t|Jemanden einladen
inv.h|Ein Code geht an deinen Freund, einer kommt zurück.
inv.1|Schick das deinem Freund. Es gilt für eine Person.
inv.2|Dein Freund bekommt eine Antwort zum Zurückschicken. Setz sie hier ein.
back|Antwort
more|Eine für jemand anderen
copy|Kopieren
copied|Kopiert. Füg es in den Chat mit deinem Freund ein.
making|Einen Moment
trying|Der Weg zu deinem Freund wird gesucht
in|Die Verbindung steht. Dein Freund kommt herein.
ans.t|Schick diese Antwort zurück
ans|Sobald dein Freund sie eingesetzt hat, öffnet sich hier sein Raum. Lass diese Seite so lange offen.
wait|Warten auf deinen Freund
no.code|Das ist kein ganzer Code. Kopier alles davon und versuch es noch einmal.
no.mine|Das ist eine Einladung. Hierher gehört die Antwort, die dein Freund zurückschickt.
no.answer|Das ist eine Antwort. Sie gehört dem, der dir die Einladung geschickt hat.
no.used|Zu dieser Antwort passt keine deiner offenen Einladungen. Schick eine neue.
no.way|Zwischen euren beiden Netzen wurde kein Weg gefunden, manche lassen niemanden herein. Mit dem kleinen Server geht es immer.
no.none|Dieser Browser kann keine Einladung machen.
#hud
drones|Drohnen
#tip
drones|Alle Drohnen und Piloten: selbst fliegen, losschicken, durch die Kamera sehen
#drn
air|{n} in der Luft
air0|Keine in der Luft
k.recon|Spähdrohne
k.fpv|FPV-Drohne
k.land|Bodendrohne
k.wing|Einwegdrohne
s.ready|Bereit
s.readyN|{n} von {m} bereit
s.none|Keine Drohne mehr
s.make|Neue in {n} s
s.load|Neuer Akku, {n} s
s.start|Hebt ab
s.way|Unterwegs
s.post|Beobachtet
s.bomb|Wirft Granaten ab
s.hunt|Auf der Jagd
s.dive|Greift an
s.home|Fliegt heim
s.hand|Von Hand
s.mate|Ein Verbündeter steuert
s.aboard|Pilot sitzt im Fahrzeug
s.lost|Signal verloren
s.stand|Steht bereit
out|{n} m entfernt
flag|bei Flagge {f}
goal|noch {n} m
fly|Selbst fliegen
fly.tip|Du siehst, was ihre Kamera sieht, und steuerst mit Maus und Tasten. Esc gibt sie zurück.
drive|Selbst fahren
drive.tip|Blick aus der Kamera vorn. W A S D fährt, ein Klick sprengt sie.
steer|Durchsehen
steer.tip|Ihre Kamera bis ins Ziel. Auf den letzten {n} m steuerst du.
look|Durchsehen
look.tip|Das Bild ihrer Kamera. N zeigt die nächste Drohne.
send|Senden
send.recon|Klick auf einen Ort: Sie steht {n} m darüber, sieht weit und meldet deinen Geschützen, was sie sieht.
send.fpv|Klick auf einen Ort: Eine Drohne fliegt hin und greift an, was sie dort findet.
send.land|Klick, wohin sie fahren soll.
hunt|Jagen
hunt.tip|Klicken oder einen Kreis ziehen: Eine Drohne nach der anderen sucht dort Ziele.
last|Nochmal
last.tip|Noch einmal zum letzten Ort.
auto|Auto
auto.recon|Der Trupp schickt sie von selbst los, immer wieder.
auto.fpv|Der Pilot greift jedes Ziel an, das er in Reichweite kennt.
back|Zurück
back.tip|Sie fliegt heim zu ihrem Piloten und kann wieder starten.
cam|Kamera
cam.tip|Livebild neben der Karte: was die Drohne gerade sieht
none|Du hast noch keine Drohnen.
none.tx|Jeder Spähtrupp bringt eine Spähdrohne und vier FPV-Drohnen mit.
none.rebel|Jeder Spähtrupp bringt eine Spähdrohne und vier FPV-Drohnen mit. Die Fabrik baut die Bodendrohne.
none.watch|Im Moment hat hier niemand eine Drohne.
click|Klick: selbst fliegen
clickland|Klick: selbst fahren
clickw|Klick: durchsehen
noair|Keine Drohne in der Luft
nosig|Signal verloren
prev|Vorige Drohne
next|Nächste Drohne
hot|Wärmebild
big|Größer, kleiner
close|Schließen. Wieder öffnen mit:
move|Zieh es, wohin du willst. Doppelklick: zurück an seinen Platz
#note
noscout|Die Spähdrohne ist verloren, eine neue kommt
scoutwait|Sie bekommt einen neuen Akku, {n} s
scoutfar|Zu weit für die Spähdrohne
nogun|Keins deiner Geschütze reicht bis dorthin
nobomb|Sie hat keine Granaten mehr
nosignal|Keine Funkverbindung zur Drohne
#ln
scout_low|Spähdrohne: Akku fast leer, sie fliegt heim
scout_land|Die Spähdrohne ist zurück
scout_lost|Spähdrohne verloren
scout_down|Spähdrohne abgeschossen
#set
handsens|Maus beim Steuern
handsens.h|Wie weit sich eine Drohne oder ein einzelner Mann dreht, wenn du die Maus bewegst. 50 ist normal, 75 dreht doppelt so schnell.
handinvert|Oben und unten vertauscht
handinvert.h|Maus oder Stick nach vorn drückt die Nase nach unten, wie im Flugzeug.
pad|Gamepad
pad.h|Fliegt die Drohnen: Der linke Stick bewegt, der rechte schaut, rechter Trigger gibt Schub, linker stürzt, A feuert oder wirft ab, B gibt die Drohne zurück. Wirkt, sobald ein Knopf darauf gedrückt wird.
padsens|Sticks des Gamepads
padsens.h|Wie schnell sich die Sicht dreht, wenn ein Stick ganz ausgelenkt ist.
#key
drones|Alle Drohnen
dronecam|Drohnenkamera neben der Karte
#act
fpv.self|Autopilot
fpv.goal|Ziel
fly.back|Fliegt heim. Steuere, um sie zurückzuholen
fly.dead|Akku fast leer
fly.near|Jetzt gehört sie dir. Maus steuert, Klick stürzt
fly.wait|Autopilot. In {n} m übernimmst du
fly.catch|Klicken, um mit der Maus zu steuern
fly.none|Keine andere Drohne in der Luft
fly.noguns|Kein Geschütz in Reichweite
fly.shells|{n} Geschütze feuern, {s} s
fly.shells1|1 Geschütz feuert, {s} s
fly.laser|Laser an
fly.laser0|Laser aus
fly.nobomb|Keine Granaten mehr
fly.drop|Granate fällt
fly.called|{name} gerufen
fly.sky|Ziel auf den Boden
fly.watch|Du siehst zu
fly.taken|Jemand anderes steuert sie
go.recon|Klick, was sie beobachten soll
go.fpv|Klick, wo sie zuschlagen soll
go.land|Klick, wohin sie fahren soll
go.hunt|Klicken oder den Kreis größer ziehen
go.r|Kreis {n} m
go.way|{n} m, {s} s
go.far|Außer Funkreichweite: {n} m von {m} m
gog.n|N
gog.ne|NO
gog.e|O
gog.se|SO
gog.s|S
gog.sw|SW
gog.w|W
gog.nw|NW
gog.home|Heim {n} m
gog.h|Höhe
gog.laser|Laser
gog.drop|Granate
gog.fire|UNTER BESCHUSS
gog.seen|ENTDECKT
gog.weak|SCHWACHES SIGNAL
gog.jam|GESTÖRT
gog.low|AKKU FAST LEER
gog.all|Alle Geschütze
gog.mortar|Mörser
gog.gun|Haubitze
gog.rocket|Raketen
gog.s_|{n} s
gog.thermal|Wärmebild
gog.goal|Ziel {n} m
gog.shells|Granaten in {n} s
gog.keys|{key} zeigt die Steuerung
k.look|umsehen
k.steer|steuern
k.turn|drehen
k.fly|fliegen
k.drive|fahren
k.up|steigen, sinken
k.thr|schneller, langsamer
k.slow|langsam
k.full|volle Kraft
k.dive|stürzen
k.zoom|Zoom
k.fire|Laser, Geschütze feuern
k.laser|nur Laser
k.nade|Granate
k.tool|Waffe
k.boom|sprengen
k.heat|Wärmebild
k.next|nächste Drohne
k.home|heimfliegen
k.off|zurück zur Karte
k.help|Steuerung
k.mouse|Maus
k.left|Linksklick
k.right|Rechtsklick
k.wheel|Mausrad
k.lstick|Linker Stick
k.rstick|Rechter Stick
k.dpad|Steuerkreuz
k.aim|Der Zeiger zielt, am Rand dreht sich die Sicht
#weapon
vog|Drohnengranate
#hall
t|Halle
say|Sag allen etwas, Enter schickt es ab
none|Noch hat niemand etwas gesagt.
hide|Ausblenden
show|Einblenden
hide.h|Das Gespräch der Halle, da oder weg. Solange es weg ist, hörst du dort niemanden.
mute|{name} stumm schalten
muted|{name} ist stumm. Von diesem Spieler liest du nichts mehr.
no.fast|Eine Zeile alle drei Sekunden.
no.server|Diese Zeile ging nicht hinaus. Versuch es gleich noch einmal.
`;
