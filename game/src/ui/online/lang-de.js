// The online world in German, in the form of ../lang-de.js: one line per text, a line with # sets the beginning of the keys below it.
export default `
#on
title|Der Krieg
tab.front|Front
tab.hall|Halle
tab.ranks|Ränge
tab.ally|Bündnisse
tab.maps|Karten
menu|Hauptmenü
online|{n} online
alone|nur du online
you|Deine Seite
new|Noch ohne Namen
l.off|Nicht verbunden
l.connecting|Suche die anderen
l.on|Verbunden
l.failed|Niemand zu erreichen
l.boards|{n} von {m} Nachrichtenbrettern antworten
l.slow|Noch hat keins der Nachrichtenbretter geantwortet, {n} s. Gegen Generäle kannst du schon kämpfen.
l.retry|Noch einmal
l.ms|{n} ms
l.none|Diese Kopie des Spiels hat keinen Weg zu anderen Spielern. Die Karte zeigt, wie die Saison begonnen hat.
l.offline|Dein Rechner ist gerade nicht mit dem Internet verbunden.
l.refused|Etwas zwischen dir und den Nachrichtenbrettern lehnt die Verbindung ab, oft eine Firewall in der Schule oder bei der Arbeit.
l.quiet|Die Nachrichtenbretter antworten, reichen unsere Nachrichten aber nicht weiter.
l.dead|Keins der {n} Nachrichtenbretter antwortet. Schlachten gegen Generäle gehen weiter, und was du dort gewinnst, wird gesendet, sobald eins zurück ist.
f.against|Gegen {name} kämpfen
f.beside|Mit {name} kämpfen
f.go|Kämpfen
f.for|Um {s}.
f.for2|Um {s}, zählt doppelt.
f.away|Abseits der Front.
f.free|Eure beiden Armeen berühren sich nirgends auf der Karte, für die Front zählt es also nicht.
f.call|{name} wird sofort gefragt.
f.waits|Die Lobby steht offen, {a} von {b} Leuten.
f.busy|In einer Schlacht
f.busy.t|Seit {t} in einer Schlacht
f.busy.d|Aus einer Schlacht wird niemand gerufen. Frag, wenn sie vorbei ist.
f.ask|{name} fragen
f.ask.h|{name} ist da und kämpft gerade nicht. Ein Druck, und die Frage steht auf dem anderen Bildschirm.
f.s.asks|wird gerufen
f.s.rings|ist gefragt
f.s.comes|kommt
f.s.no|jetzt nicht
f.s.busy|hat gerade zu tun
f.s.late|hat nicht geantwortet
f.s.away|antwortet nicht
f.s.version|hat eine andere Version des Spiels
f.s.fast|wurde eben erst gefragt
f.s.server|ist gerade nicht zu erreichen
f.q.against|will gegen dich um {s} kämpfen
f.q.beside|will mit dir um {s} kämpfen
f.q.against0|will gegen dich kämpfen, auf der Karte {s}
f.q.beside0|will mit dir kämpfen, auf der Karte {s}
f.q.againsts|will gegen dich kämpfen
f.q.besides|will mit dir kämpfen
f.q.n|{a} von {b} Leuten
f.q.runs|Sie hat schon begonnen, du übernimmst die Armee eines Generals
f.q.own|Du verlässt dafür deine eigene Lobby
f.yes|Ich komme
f.not|Jetzt nicht
f.gone|{name} wartet nicht mehr.
f.title|{name} fragt dich
p.isfriend|Befreundet
p.friend.h|Du siehst sofort, wenn dieser Spieler da ist, und Freunde stehen in jeder Liste oben.
go.seek|Einen Moment, vielleicht hat gerade jemand eine eröffnet …
go.here|Auf der anderen Seite ist jemand da ({a}), Generäle nehmen die freien Plätze
b.same|{n} hat auch eine Schlacht eröffnet, einen Augenblick vor dir. Du gehst dorthin.
say.long|{n} Buchstaben zu viel. In eine Zeile passen {m}.
say.long1|{n} Buchstaben zu viel. In eine Zeile passen {m}, nach drei Schlachten, die zählen, sind es 200.
b.stake|Der Griff auf {s} steht bei {g} von 100. Ein Sieg mit {n} Leuten bewegt ihn um etwa {m}.
b.stake2|Der Griff auf {s} steht bei {g} von 100. Ein Sieg mit {n} Leuten bewegt ihn um etwa {m}, heute doppelt gezählt.
b.stake.at|Bei 0 wechselt der Sektor den Besitzer.
go.new0|Du eröffnest die Schlacht. Bis Leute kommen, führt der Computer die anderen Armeen
go.here0|Auf der anderen Seite ist jemand da ({a}). Wo niemand kommt, führt der Computer die Armee
e.army.eq|Alle drei sind im Moment gleich stark. Eine ist für dich markiert, nimm, welche du willst.
b.t.lobby|Lobby
b.call|In die Halle rufen, Enter sendet
f.no|{name} sagt: jetzt nicht
f.no.d|In {t} kannst du wieder fragen.
b.solo0|Du kannst anfangen. Wer später kommt, übernimmt die Armee eines Generals.
b.solo1|Wer später kommt, löst ihn ab.
how.b|So geht der Krieg
e.when|Wann zählt eine Schlacht?
rm|Deine Lobby, {a} von {b}
rm.h|Du bist noch in dieser Lobby. Sieh dich ruhig um, hier geht es zurück.
rm.s|Du bist noch in deiner Lobby, {a} von {b} Leuten
rm.go|Zurück dorthin
rm.back|Zurück in deine Lobby
rm.in|Du bist drin
b.mate|über einen Freund
b.mate.h|Zu diesem Computer gibt es keinen direkten Weg. Jemand im Spiel, der euch beide erreicht, reicht alles weiter. Lesen kann er es nicht.
m.inroom|{n} ist mit dir darin
o.sure.t|{a} gründen?
o.sure|Das Kürzel ist {t}. Es steht dann vor dem Namen von jedem darin und lässt sich nie mehr ändern. Das Bündnis kämpft für {a}, und in diesem Monat können nur Leute dieser Armee dazukommen.
o.sure.any|die Armee des Anführers
o.sure.y|Gründen
o.no.ally|gehört zu {a}
o.no.army|kämpft bis Monatsende für {a}
o.invite1|Von denen, die gerade da sind, kann niemand dazukommen.
b.still.fell|{s} hat heute den Besitzer gewechselt: Vor {t} (Mitternacht UTC) kann es niemand wieder erobern. Punkte und Wertung zählen trotzdem.
b.still.full|Bei {s} hat sich heute genug bewegt: Es zählt wieder ab {t} (Mitternacht UTC). Punkte und Wertung zählen trotzdem.
b.still.far|{s} grenzt an kein Gebiet {a} mehr. Punkte und Wertung zählen trotzdem.
b.near|Zeig mir, wo es zählt
b.near.h|Führt an die Front. Deine Lobby bleibt, und der Knopf oben führt zu ihr zurück.
b.take|Mit allen nach {s}
b.take.h|Dieselben Leute, dieselbe Lobby, ein anderer Sektor: Dort bewegt eine gewonnene Schlacht die Front.
e.vs|Gegen {n}
e.vs.n|und {n} weitere
e.key|Dein Name und dein Rang hängen an einem Schlüssel, der nur in diesem Browser liegt.
e.key.b|Als Datei sichern
t.hm|{h} h {m} min
t.mi|{m} min
s.vs|{a} gegen {b}
t.hr|{h} h
go.none|bewegt dort heute nichts, Punkte zählen trotzdem
h.quick.s|1 gegen 1 auf eigenem Gelände, nicht um einen Sektor deiner Wahl
e.lost|heute {n} verloren
e.won|heute {n} gewonnen
e.nobody|noch niemand
e.work.why|Warum?
m.lose.t2|Das Bündnis steht: Sichere deinen Schlüssel
e.friend|Als Freund merken
roll.go|Appell: in die Halle
h.one|Solange wenige online sind, ist es überall dieselbe Halle: Wer in einer anderen steht, sieht und liest dich hier auch.
h.unread|Neue Zeilen in der Halle: {n}
p.unread|Zeilen für dich: {n}
p.write|Schreib eine Zeile, sie wartet hier, bis sie gelesen wird
p.seal|Nur ihr beide könnt es lesen. Die Nachrichtenbretter sehen, wer wem wann schreibt, und heben es 14 Tage auf.
p.unsure|Ihr habt noch nie gegeneinander gekämpft: Es wird dort nur gezeigt, wenn du dort auch unter den Freunden stehst.
p.got|Eine Zeile von {a}
say.stranger|Schreiben kannst du Freunden und Leuten, mit denen du gekämpft hast.
say.blocked|Du hast diesen Spieler gesperrt.
say.wait|Mehr als drei Zeilen hintereinander gehen nicht. Jetzt ist der andere dran.
say.day|Mehr als fünf Zeilen am Tag an einen Menschen gehen nicht.
say.all|Mehr als zwanzig Zeilen am Tag gehen nicht.
say.short|Es stand nichts drin, was man schicken könnte.
m.post|Zeilen für dich
m.post.h|Was dir Freunde geschrieben haben und Leute, mit denen du gekämpft hast. Eine Zeile bleibt 14 Tage.
m.post.you|Du: 
n.push|Boden bei {s} geht an {a}
n.back|Boden bei {s} zurückgeholt {a}
n.grip|Griff {a} → {b}
b.againn|Einige von euch haben heute schon gegeneinander gekämpft. Dieses Gefecht bringt dir {p} % der Punkte und bewegt die Front {f} % so weit.
b.again.no|Ihr habt heute schon so oft gegeneinander gekämpft, dass dieses Gefecht weder Punkte noch Gebiet bringt. Ab Mitternacht UTC zählt es wieder ganz.
b.pal|{n} gehört zu deinem eigenen Bündnis: Ein Gefecht gegeneinander bringt weder Punkte noch Gebiet.
pal.here|{a} ist da, {d}
pals|Freunde sind da: {l}
pals1|Ein Freund ist da: {l}
l.clock|Die Uhr deines Computers geht um {t} falsch. Das Spiel nimmt die richtige Zeit.
l.zone|Die Zeitzone deines Computers ist falsch eingestellt. Das Spiel nimmt die richtige Zeit.
say.lost|Nicht gesendet: „{x}“
of|{a} von {b}
grip|Griff {n}
behind|hinter der Front
hot|zählt heute doppelt
f.open|Schlacht mit {a} von {b} Leuten, Plätze sind frei
f.run|Schlacht mit {a} von {b} Leuten
closer|Näher heran
farther|Weiter weg
whole|Ganze Karte
signs|Zeichen auf der Karte
k.ring|Griff: wie fest eine Armee den Sektor hält. Bei 0 wechselt er den Besitzer
k.line|Die Front, wo zwei Armeen aufeinandertreffen
k.hot|Hier zählt jede Schlacht doppelt, bis Mitternacht UTC
k.arrow|Seit gestern erobert
k.fire|Hier wird gekämpft: Leute und Plätze
k.hq|Hauptquartier einer Armee
a.west|den Westen
a.east|den Osten
a.rebel|die Rebellen
season|Saison {m}
month|{m} {y}
day|Tag {n} von {m}
left|noch {t}
starts|Der Krieg beginnt in {t}
starts.t|Jede Armee steht da, wo sie anfängt: am {d} deiner Zeit (Mitternacht UTC). Was vorher gekämpft wird, ist Übung und bewegt nichts.
tonight|Die Saison endet heute Nacht, 00:00 UTC
over|Die Saison geht an {a}
over.t|Um 00:00 UTC liegt die nächste Karte auf dem Tisch.
lead|Im Moment vorn: {a}
t.day|1 Tag
t.days|{n} Tage
t.hours|{n} Stunden
t.min|{n} Minuten
sectors|{n} Sektoren
sector1|1 Sektor
than|seit gestern
same|wie gestern
army.n|{n} Leute haben in dieser Saison für sie gekämpft.
army.1|Einer hat in dieser Saison für sie gekämpft.
army.h|{a}: {s} von {m} Sektoren
go.join|In die Schlacht
go.at|In die Schlacht um {s}
go.take|{s} angreifen
go.hold|{s} halten
go.free|Schlacht eröffnen
go.s|{a} von {b} Leuten, {m}
go.run|sie läuft schon: du übernimmst die Armee eines Generals, und deine Wertung bleibt, wie sie ist
go.new|Du eröffnest die Schlacht, Generäle nehmen die freien Plätze
go.hot|zählt heute doppelt
go.private|Nur mit Freunden
go.private.h|Eine Lobby, die nur sieht, wer den Link oder den Code hat.
go.code|Ich habe einen Code
go.quick|Such mir einen Gegner
first|Im Moment ist sonst niemand online. Die Generäle sind immer da.
news|Nachrichten von der Front
news.0|Um diese Front hat noch niemand gekämpft. Die erste Schlacht wird hier stehen.
n.fell|{s} fällt an {a}
n.held|{s} hält stand gegen {a}
n.moved|In der Nacht verschiebt sich die Linie: {s} geht an {a}
n.hot|Heute zählen doppelt: {l}
n.big|{n} Leute kämpfen um {s}
n.rank|{p} ist jetzt {r}
n.end|Die Saison {m} geht an {a}
n.by|{n} Leute, {m} min
n.by1|1 Person, {m} min
ago.now|gerade eben
ago.m|vor {n} min
ago.h|vor {n} h
ago.d|vor {n} Tagen
ago.d1|gestern
hall|Halle {h}
hall.n|{n} Leute
hall.1|1 Person
hall.0|Noch hat niemand etwas gesagt.
hall.go|Zur Halle
s.grip|Griff
s.win|Ein gewonnener Angriff mit {n} Leuten nimmt dem Griff etwa {g}
s.win2|Ein gewonnener Angriff mit {n} Leuten nimmt dem Griff etwa {g}, heute doppelt gezählt
s.last|Zuletzt hier gekämpft
s.never|In dieser Saison hat hier noch niemand gekämpft
s.when|Letzte Schlacht {t}
s.took|An {a} gefallen
s.kept|Gehalten {a}
s.games|Schlachten hier und jetzt
s.none|Gerade keine Schlacht
s.open|Hier eine Schlacht eröffnen
s.take|Du greifst {a} an
s.hold|Du verteidigst gegen {a}
s.seats|Gelände für {n} Leute
s.far|Deine Armee hat kein Gelände daneben. Hier kann sie heute nicht angreifen.
s.deep|Er liegt hinter der Front. Heute kommt niemand heran.
s.near|Zeig mir, wo ich kämpfen kann
s.join|Mitmachen
s.other|Hier eine weitere Schlacht eröffnen
s.free|Generäle nehmen die freien Plätze
run|läuft
s.map|Das Schlachtfeld: immer dasselbe Gelände
s.close|Zurück zur Front
no.full|voll
no.ver|andere Version
no.known|nur für Leute mit 3 Schlachten
no.ally|nur für ein Bündnis
no.pass|mit Passwort
e.card|Bevor du online gehst
e.1|Du kämpfst gegen echte Menschen und an ihrer Seite, auf der ganzen Welt. Kein Konto, keine Mailadresse, kein Passwort, kein Geld.
e.2|Dazwischen steht kein Server: Wer mit dir kämpft, ist direkt mit deinem Computer verbunden und sieht seine Internetadresse, wie in jedem Spiel dieser Art. Auch die öffentlichen Nachrichtenbretter, auf denen sich Spieler finden, sehen sie und ein paar freie Server, die den Weg durch deinen Router zeigen. Sie sagt ungefähr, wo du bist, nicht wer du bist.
e.3|Was du in einer Halle schreibst, kann jeder lesen.
e.note|Bis jetzt ist mit niemandem Verbindung aufgenommen worden.
e.go|Online gehen
e.back|Lieber nicht
e.who|Wer bist du?
e.name|Name
e.other|Ein anderer
e.mark|Die vier Zeichen dahinter kommen aus deinem Schlüssel. Sie unterscheiden dich von allen, die genauso heißen.
e.form|Form
e.signed|Unterschrieben von {n} aus {m}.
e.sign|Zeichen
e.ground|Grund
e.colour|Farbe
e.army|Deine Armee
e.army.t|Für den ganzen Monat, endgültig mit der ersten Schlacht, die zählt. Nur Leute derselben Armee können in einem Bündnis sein.
e.few|braucht am meisten Leute
e.in|An die Front
e.file|Ich habe eine Profildatei
e.file.h|Du hast auf einem anderen Rechner gespielt und dein Profil dort gespeichert.
e.work|Dein Ausweis für den Krieg wird gemacht. Das dauert ein paar Sekunden, nur dieses eine Mal.
e.work.t|Dein Computer löst ein Rätsel, das für einen Spieler leicht ist und teuer für jemanden, der Tausende Roboter schicken will. Bisher {n} Versuche; wie viele es braucht, ist Glück.
e.work.long|Das hält Roboter fern. Diesmal dauert es etwas länger, das ist nur Pech.
e.work.ok|Dein Ausweis ist fertig
e.work.no|Der Ausweis konnte nicht gemacht werden: {why}
e.word|Diese Datei ist verschlossen
e.word.t|Gib das Passwort ein, das du ihr gegeben hast.
why.short|Mindestens 3 Zeichen
why.long|Höchstens 16 Zeichen
why.letters|Nur Buchstaben, Ziffern, Leerzeichen und _ - .
why.scripts|Höchstens zwei Alphabete, in einem Wort nur eins
why.way|Entweder von links nach rechts oder von rechts nach links
why.taken|Das klingt wie das Spiel selbst
why.same|Es gibt schon ein Bündnis mit diesem oder einem ähnlichen Namen
why.twin|Hier heißt jemand fast genauso. Die vier Zeichen halten euch auseinander.
why.shape|Das ist keine Profildatei von OpenFilade
why.word|Das Passwort passt nicht
why.broken|Diese Datei ist beschädigt
nick.1|Nacht Regen Frost Moor Feld Wald Nebel Schlamm Sturm Kies Rost Wind Asche Stein
nick.2|fuchs dachs krähe otter wolf hase igel marder luchs reiher unke eule fink amsel
war|In den Krieg
war.s|Eine Front, drei Armeen, echte Menschen
war.d|Jedes Gefecht jedes Spielers bewegt dieselbe Front, von zwei bis vierzig Leuten. Es kostet nichts und braucht kein Konto.
war.lead|Tag {n} von {d}, vorn: {a}
war.day|Tag {n} von {d}, niemand liegt vorn
h.title|Halle {h}
h.sub|{r}, {n}
h.who|In dieser Halle
h.games|Gefechte
h.alone|Im Moment bist nur du hier. Wer kommt, sieht dich und liest, was du schreibst.
h.more|und {n} weitere
h.other|Andere Halle
h.other.t|Jede Halle fasst etwa 200 Leute. Deine Gefechte, deine Freunde und die Front sind in allen dieselben.
h.go|Dorthin
h.here|hier bist du
h.say|Sag der Halle etwas, Eingabe schickt es ab
h.none|Kein Gefecht ist offen. Eröffne das erste: Wer kommt, sieht es.
h.none.s|Im Moment kein Gefecht dieser Größe.
h.open|Gefecht eröffnen
h.open.s|Karte, Seiten und Regeln bestimmst du
h.quick|Such mir einen Gegner
h.fire|Diese Halle liegt unter Beschuss: Zu sehen sind vorerst nur Leute, die schon gekämpft haben.
h.quiet|Noch nicht verbunden. Sobald die Leitungen stehen, siehst du, wer hier ist.
h.all|Alle
h.small|bis 4
h.mid|bis 16
h.big|bis 40
h.size|Leute
reg.eu|Europa, Afrika und Naher Osten
reg.na-e|Nordamerika, Osten
reg.na-w|Nordamerika, Westen
reg.sa|Südamerika
reg.as|Asien
reg.oc|Ozeanien
d.hall|in der Halle
d.lobby|in einer Lobby
d.battle|im Gefecht
d.front|an der Karte
d.search|sucht einen Gegner
say.fast|Nicht so schnell, lass auch die anderen zu Wort kommen.
say.born|Dein Rechner arbeitet noch an deinem Ausweis. Sobald er fertig ist, kannst du schreiben.
say.offline|Diese Zeile ging nicht hinaus. Versuch es gleich noch einmal.
say.foul|So geht diese Zeile nicht hinaus.
say.empty|Darin stand nichts zum Abschicken.
say.new|{n} neue Zeilen
say.new1|1 neue Zeile
p.open|Wer ist das?
p.place|Platz
p.0|neu hier
p.1|hat schon gekämpft
p.2|alter Bekannter
p.battles|Gefechte der Saison
p.won|Gewonnen
p.points|Punkte
p.rating|Wertung
p.hours|Stunden im Gefecht
p.since|Hier seit
p.plain|Mehr ist über diesen Spieler nicht bekannt.
p.own|Nach eigenen Worten: {n} Gefechte. Das hat niemand geprüft.
p.left1|Ist einmal aus einem Gefecht weggelaufen.
p.leftn|Ist {n}-mal aus einem Gefecht weggelaufen.
p.friend|Als Freund hinzufügen
p.unfriend|Aus den Freunden entfernen
p.mute|Stumm schalten
p.mute.h|Du siehst nicht, was dieser Spieler schreibt, bis du das Spiel schließt.
p.unmute|Nicht mehr stumm
p.block|Sperren
p.unblock|Nicht mehr sperren
p.block.t|{name} sperren?
p.block.d|Du liest diesen Spieler nicht mehr und triffst ihn nicht in deinen Lobbys. Es gilt für den Schlüssel, ein neuer Name hilft nicht.
p.blocked|{name} ist gesperrt.
p.report|Melden
p.page|Ganze Seite
r.t|{name} melden
r.d|Die Meldung trägt deinen Namen. Lesen wird sie, wer die Sperrliste führt. Willst du diesen Spieler sofort los sein, dann sperre ihn.
r.foul|Beleidigt oder hetzt
r.spam|Flutet die Halle oder wirbt
r.name|Gibt sich für jemand anderen aus
r.cheat|Betrügt oder läuft mit Absicht aus Gefechten weg
r.done|Gemeldet. Danke.
b.title|Gefecht um {s}
b.private|nur mit dem Code
b.attack|Angriff
b.hold|Verteidigung
b.attacks|Angriff: {a}
b.holds|Verteidigung: {a}
b.holds.g|Verteidigung: {a}, Griff {g}
b.worth|Ein Sieg mit {n} Leuten bewegt den Griff um etwa {g}
b.worth2|Ein Sieg mit {n} Leuten bewegt den Griff um etwa {g}, heute doppelt gezählt
b.rules|Karte und Regeln
b.back|Zurück zum Gespräch
b.go|Wechseln zu {s}
b.move|Setzen zu {s}
b.drag|Zieh die Zeile auf einen anderen Platz, oder drück darauf.
b.no|Dieser Platz ist nicht frei.
b.gen|Ein General, bis jemand kommt
b.free.g|Kommt niemand, übernimmt ihn ein General.
b.free.d|Er bleibt leer, bis sich jemand setzt.
b.fill|Freie Plätze
b.fill.h|Was aus den Plätzen wird, die beim Beginn noch frei sind. Ein General ist eine Armee, die der Computer führt. Das Wort sagt, wie stark er ist: normal ist ein gleicher Kampf.
b.fill.n|Generäle, {n}
b.fill.0|bleiben leer
b.direct|direkt
b.boards|Umweg
b.slow|langsam
b.gone|getrennt
b.alone|Sonst ist niemand hier. Gib deinen Freunden den Code {c}, oder lass Generäle auf die freien Plätze.
b.else|{n} wartet allein auf die Schlacht um {s}.
b.else.n|{n} warten auf die Schlacht um {s}.
b.else.go|Hingehen
b.else.h|Du verlässt deine eigene Schlacht, es ist noch niemand darin.
b.solo|Wer später kommt, löst einen ab.
b.enough|Die Hälfte ist bereit, das genügt. {n} sind noch nicht so weit.
b.need|Es müssen noch {n} bereit sein.
b.gens|{n} Generäle übernehmen die freien Plätze.
b.gen1|Ein General übernimmt den freien Platz.
b.leave.h|Du bist der Gastgeber. Die Lobby bleibt offen, und der Nächste darin wird Gastgeber.
b.none|Noch hat niemand etwas gesagt.
b.side|Bei {s} steht noch niemand. Lade jemanden ein, oder lass Generäle auf die freien Plätze.
b.need1|Einer muss noch bereit sein.
b.boards.h|Zu diesem Computer gibt es keinen direkten Weg. Alles geht über Nachrichtenbretter und dauert länger.
b.slow.h|Diese Leitung ist langsam. Das Gefecht wird ab und zu auf sie warten.
b.gone.h|Von diesem Computer ist gerade nichts zu hören.
b.q.b|Gefechte
b.q.w|Gewonnen
b.q.p|Punkte
b.q.r|Wertung
news.b|Die Saison hat noch nicht begonnen. Die erste Schlacht schreibt die erste Zeile.
news.u|Bis jetzt ist kein Bericht von der Front gekommen. Die Karte zeigt, wie die Saison begann.
than0|seit dem Beginn
date|{d}. {m}
date.t|{d} um {t} Uhr
how|So bewegt sich die Front
how.1|Goldener Knopf, oder wähl einen Sektor.
how.2|Jeder Sieg verschiebt den Griff um den Sektor. Bei 0 wechselt er den Besitzer.
how.3|Am {d} zählen die Sektoren.
a.by.west|vom Westen
a.by.east|vom Osten
a.by.rebel|von den Rebellen
s.won|Angriff {a} gewonnen
s.back|Eine gewonnene Verteidigung mit {n} Leuten gibt etwa {g} zurück
s.done|Hier bewegt sich heute nichts mehr. Es zählt wieder ab {t} (Mitternacht UTC).
b.worth0|Es bewegt an der Front heute nichts
e.t|Was diese Schlacht bringt
e.told|Allen gemeldet.
e.fell|{s} ist gefallen
e.now.west|Es gehört jetzt dem Westen.
e.now.east|Es gehört jetzt dem Osten.
e.now.rebel|Es gehört jetzt den Rebellen.
e.less|Griff um {n} Prozent gelockert
e.more|Griff um {n} Prozent gefestigt
e.still|Hier bewegt sich heute nichts mehr
e.grip|{a} → {b}
e.draw|Niemand hat gewonnen, die Front bleibt, wie sie ist.
e.stays|Die Front bleibt, wie sie ist.
e.rank|dein neuer Rang
e.next|noch {n} Punkte bis zum nächsten Rang
e.top|der höchste Rang, den es gibt
e.half|Sie zählt halb, weil die anderen das Ende nicht unterschrieben haben.
e.bots|Lange genug standen dir nur Generäle gegenüber, darum zählt es viel weniger.
e.again|Ihr habt heute schon gegeneinander gekämpft, deshalb zählt sie {n} Prozent.
e.none|Sie zählt nicht: Jemand hat ohne Namen in der Online-Welt gespielt.
e.mode|Freies Spiel zählt weder für Ränge noch für die Front.
e.late|Du kamst zurück, als es vorbei war. Die anderen melden, wie es ausging.
e.why|Diese Schlacht ließ sich nicht festhalten.
e.short|In weniger als drei Minuten vorbei. Eine so kurze Schlacht zählt nicht.
e.part|Sie war in weniger als acht Minuten vorbei und zählt darum nur zum Teil: {n} Prozent.
e.unsigned|Sie zählt nicht. Ohne Unterschrift: {n}.
e.fail|Kein Nachrichtenbrett war zu erreichen, deshalb weiß niemand von dieser Schlacht.
e.hud|Diese Schlacht zählt nicht für die Front. Ohne Unterschrift: {n}.
e.hud0|Diese Schlacht zählt nicht. Ohne Unterschrift: {n}.
e.hudok|Jetzt haben alle unterschrieben: Diese Schlacht zählt doch.
b.nocard|Für die Front zählt sie nur, wenn hier alle einen Namen in der Online-Welt haben. Ohne Namen: {n}.
n.begin|Der Krieg um {m} beginnt, jede Armee mit {n} Sektoren
b.early|Die Saison beginnt am {d} (Mitternacht UTC). Was vorher anfängt, ist Übung: Es bringt niemandem Punkte, Wertung oder Gebiet, auch wenn es nach Mitternacht endet.
b.old|Die Saison {m} ist vorbei. Diese Schlacht bringt Punkte für die neue, bewegt an der Front aber nichts.
go.try|Bei {s} üben
go.early|bewegt die Front noch nicht
b.not|Noch nicht bereit: {l}.
b.out|Verbindung verloren: {l}.
b.again|Ihr habt heute schon gegeneinander gekämpft. Dieses Gefecht bringt {p} % der Punkte und bewegt die Front {f} % so weit.
m.t0|Dein Feldbuch
m.t|Feldbuch von {n}
m.edit|Name und Wappen ändern
m.keep|Eintragen
m.motto|Leitspruch
m.motto.p|Bis zu 60 Zeichen. Alle können ihn lesen.
m.army.h|Eine Armee für eine Saison. Neu wählen kannst du am {d}.
m.army|Armee
m.noarmy|keine gewählt
m.ally|Bündnis
m.noally|keins
m.since|Im Buch seit
m.now|Jetzt
m.here|hier
m.away|nicht da
m.rank|Rang
m.next|noch {n} Punkte bis {r}
m.top|Höher geht es nicht
m.own|Selbst gezählt: {n} Schlachten, {w} gewonnen, {h} Stunden
m.says|Nach eigener Zählung: {n} Schlachten, {w} gewonnen, {h} Stunden
m.own.h|Alle Schlachten, auch die gegen Generäle. Diese Zeile hat niemand geprüft.
m.last|Letzte Schlachten
m.last0|Noch ist keine Schlacht eingetragen. Eingetragen wird, was mindestens drei Minuten gedauert hat und von den anderen unterschrieben ist.
m.last1|Von diesem Spieler ist hier keine Schlacht bekannt.
m.lastb|Die Saison hat noch nicht begonnen. Was vorher gekämpft wird, steht nicht im Buch.
m.w0|Remis
m.w1|Sieg
m.w2|Verloren
m.free|Abseits der Front
m.fell|Sektor erobert
m.by|Griff {n} %
m.toward|Zu {s} auf der Frontkarte
m.soft|vorläufig
m.key|Der Schlüssel zu diesem Buch
m.key.t|Dein Name, dein Rang und dein Platz im Bündnis hängen an einem Schlüssel, der nur in diesem Browser liegt. Werden seine Daten gelöscht, ist alles weg, und niemand kann es zurückholen. Als Datei kannst du ihn aufheben und auf jedem anderen Rechner weiterspielen.
m.unsaved|Bisher nicht als Datei gesichert.
m.saved|Als Datei gesichert am {d}.
m.saved.ok|Gesichert: {f}
m.file|Als Datei sichern
m.load|Anderes Buch öffnen
m.load.t|Dieses Buch schließen?
m.load.d|Es ist nicht als Datei gesichert. Öffnest du ein anderes, ist dieses für immer verloren.
m.loaded|Das ist das Buch von {n}.
m.word|Datei abschließen?
m.word.t|Wer die Datei hat, kann unter deinem Namen spielen. Mit einem Passwort öffnet nur du sie. Ohne Passwort bleibt das Feld leer.
m.word.p|Passwort oder nichts
m.friends|Freunde
m.friends0|Noch niemand. Drück irgendwo auf einen Namen, um jemanden hinzuzufügen.
m.blocked|Gesperrt
m.blocked1|gesperrt
m.you|Du und dieser Spieler
m.first|Wähl erst einen Namen.
m.invite|Zu {a} einladen
m.invited|Die Einladung ist unterwegs.
k.people|Punkte
k.rating|Wertung
k.alliances|Bündnisse
k.fame|Frühere Saisons
k.fame.t|Was aus den Saisons wurde
k.fame0|Noch ist keine Saison zu Ende. Die erste Zeile wird am {d} geschrieben.
k.name|Name
k.ally|Bündnis
k.n|Leute
p.battles1|Schlachten
k.noname|ohne Namen
k.none|Hier steht noch niemand. Die erste Schlacht, die zählt, schreibt die erste Zeile.
k.none.a|In dieser Saison hat noch kein Bündnis gekämpft.
k.me0|Du stehst noch nicht auf der Liste: Dazu braucht es eine Schlacht, die zählt.
k.me0a|Du gehörst zu keinem Bündnis.
k.back|Die hundert davor
k.on|Die nächsten hundert
k.from|{a} bis {b}
k.ranks|Die sechzehn Ränge
k.how|Woher die Zahlen kommen
k.how1|Punkte: Jede Schlacht, die zählt, bringt welche. Gewonnen, lang und groß bringt mehr.
k.how2|Wertung: Alle fangen bei 1000 an. Ein Sieg gegen Stärkere hebt sie am meisten, eine Niederlage gegen Schwächere senkt sie am meisten.
k.how3|Graue Namen haben bisher nur Neulinge getroffen. Sie stehen unter den anderen, bis sie auf jemand Bekannten treffen.
k.how4|Mit jeder Saison beginnen die Punkte von vorn.
k.best|Die meisten Punkte
k.won.west|Der Westen hielt das meiste Gelände.
k.won.east|Der Osten hielt das meiste Gelände.
k.won.rebel|Die Rebellen hielten das meiste Gelände.
o.find|Name oder Kürzel suchen
o.none|Es gibt noch keins.
o.none.f|So heißt keins.
o.empty|Noch hat niemand ein Bündnis gegründet. Einer, ein Name und bis zu fünf Buchstaben genügen für den Anfang, die anderen kommen später.
o.empty.l|Hier ist kein Bündnis bekannt. Sobald die Verbindung steht, kommt die Liste.
o.members|Mitglieder
o.here|{n} von {m} hier
o.place|Platz {n}, {p} Punkte
o.wait|Die Liste der Mitglieder ist unterwegs.
o.off|Ohne Verbindung zu den anderen lässt sich die Liste der Mitglieder nicht lesen.
o.head|Anführer
o.officer|Offizier
o.member|Mitglied
o.invited.r|eingeladen
o.door|Die Tür
o.door.open|offen
o.door.ask|auf Anfrage
o.door.shut|geschlossen
o.door.open.d|Wer drei Schlachten hinter sich hat, kommt herein.
o.door.ask.d|Anführer und Offiziere entscheiden.
o.door.shut.d|Nur mit Einladung.
o.wars|Kämpft gerade
o.last|Zuletzt gekämpft
o.in|Beitreten
o.other|Du gehörst zu {a}. Verlass es zuerst: immer nur ein Bündnis.
o.mine|Zu meinem Bündnis
o.invited|{a} hat einen Platz für dich.
o.go|Eintreten
o.army|Es kämpft für {a}. In dieser Saison trägst du eine andere Uniform.
o.asked|Du hast angefragt. Sobald dort jemand ja sagt, gehörst du dazu, auch wenn diese Seite zu ist.
o.open.t|Die Tür ist offen. Du bist sofort drin.
o.open.k|Die Tür ist offen für alle, die drei Schlachten hinter sich haben. Vorher kannst du anfragen.
o.ask.t|Anführer und Offiziere entscheiden, wer hereinkommt. Eine Zeile über dich hilft.
o.ask|Anfragen
o.ask.p|An {a}
o.ask.d|Deine Zeile geht verschlossen an Anführer und Offiziere, sonst kann sie niemand lesen.
o.ask.x|Wer du bist, wann du spielst
o.sent|Der Brief ist unterwegs.
o.shut.t|Die Tür ist geschlossen. Herein kommt man nur mit Einladung.
o.you|Du bist
o.lead|Übernehmen
o.lead.t|Vom Anführer hat seit einem Monat niemand gehört. Du bist der Nächste.
o.letters|Briefe
o.letters0|Niemand wartet auf Antwort.
o.yes|Aufnehmen
o.no|Da, aber nicht möglich
o.yes.ok|Aufgenommen.
o.invite|Jemanden einladen
o.invite.h|Leute, die gerade hier sind und zu keinem Bündnis gehören
o.invite.d|Diese Leute sind gerade hier, tragen deine Uniform und gehören zu keinem Bündnis.
o.invite0|Gerade ist sonst niemand hier. Dazukommen können Leute deiner Armee, die zu keinem Bündnis gehören.
o.words|Wappen und Leitspruch
o.done|Erledigt.
o.up|Zum Offizier machen
o.down|Nicht mehr Offizier
o.out|Ausschließen
o.out.t|{n} aus {a} ausschließen?
o.out.d|Die gemeinsamen Schlachten bleiben im Buch.
o.leave|Austreten
o.leave.t|Aus {a} austreten?
o.leave.d|Zurück kommst du nur auf dem Weg, den alle nehmen.
o.leave.h|Du führst es an. Bist du weg, übernimmt nach 30 Tagen der erste Offizier.
o.left|Du bist ausgetreten.
o.found|Ein Bündnis gründen
o.found.s|Name, Kürzel, Wappen, und es steht
o.name|Name
o.tag|Kürzel
o.name.p|3 bis 24 Zeichen
o.name.t|Das Kürzel steht in jeder Schlacht vor euren Namen: zwei bis fünf Buchstaben.
o.for|Es kämpft für {a}
o.busy|Die Urkunde wird geschrieben.
o.born|{a} steht.
o.taken|Du gehörst jetzt zu {a}.
why.tag|Das Kürzel braucht zwei bis fünf Buchstaben oder Ziffern
why.emblem|Dieses Wappen geht nicht
why.full|Es ist kein Platz mehr
why.right|Das hast nicht du zu entscheiden
why.there|Steht schon auf der Liste
why.none|Das gibt es nicht mehr
why.many|Das war genug für heute
why.known|Erst drei Schlachten schlagen, die zählen
why.size|Das ist zu lang
why.edits|Heute schon zu oft geändert
why.refused|Die Nachrichtenbretter haben es nicht angenommen. Versuch es gleich noch einmal.
why.quiet|Die Nachrichtenbretter antworten nicht. Versuch es gleich noch einmal.
b.late|Die Saison endet in {t}. Läuft diese Schlacht dann noch, zählen ihre Punkte für die neue Saison, und an der Front bewegt sie nichts.
e.early|Das war Übung: Als es anfing, hatte die Saison noch nicht begonnen. Es zählt für niemanden, nichts ist gewonnen und nichts verloren.
m.pts|{n} Punkte
o.let.yes|hat einen Platz für dich
o.let.no|hat gerade keinen Platz für dich
o.let.x|Ein Bündnis
o.let.off|Brief weglegen
o.in.ok|Du bist dabei.
o.post.invite|{a} hat einen Platz für dich. Der Brief liegt auf der Seite Bündnisse.
o.post.apply|{n} möchte zu {a}.
m.lose.t|Ab jetzt zählt es: Sichere deinen Namen
m.later|Später
m.rough|In der Halle
m.rough.l|Grobe Wörter
m.rough.0|mit Punkten
m.rough.1|wie geschrieben
o.fight|Schlacht für uns eröffnen
o.fight.s|nur {a} darf hinein
o.member.t|Ein Druck auf einen Namen öffnet sein Buch. Anführer und Offiziere lassen Leute herein und bestimmen über die Tür.
b.lock.known|nur für Leute mit 3 Schlachten
b.lock.alliance|nur für das Bündnis des Gastgebers
k.now|Wird noch gekämpft, Tag {n} von {m}.
o.what|Wozu ein Bündnis gut ist
o.what1|Sein Kürzel steht vor deinem Namen: an der Front, in der Halle und im Gefecht.
o.what2|Du kannst Schlachten eröffnen, in die nur eure Leute hineinkommen.
o.what3|Was seine Leute gewinnen, zählt für seine Zeile in den Rängen.
o.what4|Es fasst bis zu 100 Leute. Der Anführer und bis zu sechs Offiziere entscheiden, wer hereinkommt.
why.worn|Dieses Kürzel trägt schon ein anderes Bündnis. Nimm ein anderes
o.new|Ein neues Bündnis
clan.1|Nacht Eisen Lehm Regen Nebel Winter Kohlen Morgen
clan.2|schicht spaten wache kessel laterne graben kolonne küche
k.at|ab {n} Punkten
k.start|Hier fängt jeder an
k.go|An die Front
map.busy|Schlachten nach {t} werden für diese Karte noch gesammelt.
map.old|Schlachten nach {t} fehlen auf dieser Karte vielleicht noch.
b.who|Wer hereindarf
b.who.h|Wer schon hier ist, bleibt.
b.who.all|jeder
b.who.known|ab 3 Schlachten
b.who.ally|nur {a}
c.t|Karten der Spieler
c.own|Deine Karten
c.find|Karte oder Zeichner
c.all|alle
c.mine|von dir gezeichnet
c.none.f|Keine Karte passt.
c.wait|Einen Moment
c.older|Ältere Karten
c.oldest|Ältere gibt es nicht
c.by|Gezeichnet von {n}
c.at|Aufgehängt {t}
c.sides|Seiten
c.for|Gedacht für
c.for.h|Für wie viele Leute dieses Gelände gedacht ist. Ein Gefecht, das hier eröffnet wird, beginnt mit dieser Größe.
c.fought|Gefechte
c.played|{n} Gefechte
c.played1|1 Gefecht
c.play|Hier ein Gefecht eröffnen
c.play.s|{n}, jeder kann kommen
c.solo|Gegen den Computer
c.solo.h|Modus wählen und allein darauf kämpfen
c.keep|Zu meinen Karten legen
c.keep.h|Dann liegt sie in deinem Karteneditor, auch ohne Leitung
c.copy|Auf einer Kopie zeichnen
c.copy.h|Öffnet den Karteneditor damit. Die Karte hier bleibt, wie sie ist
c.report|Diese Karte melden
c.map|Karte: {n}
c.down|Abhängen
c.down.t|„{n}“ abhängen?
c.down.d|Hier findet sie dann niemand mehr. Wer sie zu seinen Karten gelegt hat, behält sie.
c.gone|Sie ist abgehängt.
c.put|Eine eigene Karte aufhängen
c.back|Zurück zu den Karten der Spieler
c.put.d|Dann hängt sie hier für alle auf der Welt: zum Kämpfen, zum Behalten, zum Weiterzeichnen auf einer Kopie. Dein Name steht daneben.
c.go|Aufhängen
c.go.s|für alle auf der Welt
c.name|Name der Karte
c.about|Ein paar Worte dazu
c.up|hängt hier
c.done|„{n}“ hängt jetzt hier.
c.none|Noch hat kein Spieler eine Karte aufgehängt.
c.first|Hier ist Platz für deine.
c.none.own|Du hast noch keine Karte gezeichnet. Zeichne eine im Karteneditor und behalte sie, dann kann sie hier für alle hängen.
c.draw|Eine Karte zeichnen
c.draw.s|im Karteneditor
c.change|Vorhandene ändern
c.now|Darauf gerade offen
c.maker|Wer sie gezeichnet hat
c.also|Von derselben Hand:
t.pub|{h}, alle
t.us|{a}, nur wir
t.who|Wer es liest
t.sub|Gerade hier: {n} von {m}
t.page|Seite des Bündnisses
t.say|Das liest nur dein Bündnis
t.none|In den letzten 14 Tagen hat hier niemand etwas gesagt.
t.alone|Von euch ist gerade sonst niemand hier. Sie lesen es, wenn sie kommen.
t.since|Neu, seit du zuletzt hier warst
t.open|Unter uns reden
t.open.n|Unter uns reden, {n} neu
t.open.h|Die Halle des Bündnisses. Dort liest nur mit, wer auf der Liste steht.
t.seal|Versiegelt für die {n} Leute auf der Liste. Wer später dazukommt, liest die letzten 14 Tage. Die Tafeln sehen, wer wann schreibt, aber nicht was.
t.seal1|Außer dir steht noch niemand auf der Liste. Wer später dazukommt, liest die letzten 14 Tage. Die Tafeln sehen, dass du schreibst, aber nicht was.
t.seal.o|Die Tür steht offen: Wer drei Schlachten hinter sich hat, kann hereinkommen und mitlesen.
t.closed|{n} von ihnen haben etwas gesagt, bevor du dazukamst. Es öffnet sich, sobald sie wieder da sind.
t.closed1|Einer von ihnen hat etwas gesagt, bevor du dazukamst. Es öffnet sich, sobald er wieder da ist.
t.list|Die Liste des Bündnisses ist unterwegs.
t.out|Du stehst nicht auf der Liste dieses Bündnisses. Hier kannst du weder lesen noch schreiben.
say.list|Die Liste des Bündnisses ist noch nicht da. Versuch es in ein paar Sekunden noch einmal.
say.out|Du stehst nicht auf der Liste dieses Bündnisses, niemand würde es lesen.
t.folk|Von uns hier
c.on|Karte: {n}
c.from|von {n}
c.tag|Spieler
c.publish|Für alle aushängen
today|heute
tomorrow|morgen
roll|Appell in Halle {h}, dort treffen sich alle im selben Moment: in {n}, auf deiner Uhr {d} um {t} ({u} UTC)
roll.on|Appell: Wer gegen Menschen kämpfen will, kommt jetzt
roll.day|Einmal am Tag kommen alle, die gegen Menschen kämpfen wollen, im selben Moment in die Halle {h}: in {n}, auf deiner Uhr um {t} ({u} UTC).
roll.alone|Im Moment bist nur du hier.
roll.h|Einmal am Tag, für alle im selben Moment, kommt in diese Halle, wer gegen Menschen kämpfen will. Die Stunde ist die deiner eigenen Uhr.
c.card|Hier hängen die Karten, die Spieler gezeichnet haben. Sie kommen über die Tafeln, deshalb musst du online sein, um sie zu sehen.
c.card.s|und sehen, was die anderen gezeichnet haben
c.quiet|Noch nicht verbunden. Die Karten der Spieler kommen, sobald die Leitungen stehen.
papers|Dein Rechner arbeitet an deinem Ausweis, noch ein paar Sekunden.
papers.b|Dein Rechner arbeitet an deinem Ausweis, noch ein paar Sekunden. Dann sieht jeder dieses Gefecht.
papers.c|Dein Rechner arbeitet an deinem Ausweis, noch ein paar Sekunden. Dann können deine Freunde mit dem Code {c} kommen.
why.barred|Hier hat man dich hinausgesetzt. Nur der Anführer oder ein Offizier kann dich wieder aufnehmen.
run.new|Hat gerade begonnen
run.t|Läuft seit {n} min
run.t1|Läuft seit 1 min
run.c|, 
run.g|{n} Plätze führen Generäle
run.g1|einen Platz führt ein General
run.g0|alle Plätze sind besetzt
run.o|nur die andere Seite hat noch Generäle
s.look|Zusehen
fresh.q|Noch nie gespielt?
fresh.go|Erst {n} Minuten Übung
how.more|Wie der Krieg online geht
e.brief|Du bist weniger als drei Minuten vor dem Ende gekommen. Die Schlacht zählt, aber nicht für dich.
e.came|Du kamst nach {n} min dazu. Sieg und Niederlage zählen wie für alle, deine Wertung bleibt, wie sie ist.
e.guest|Du kamst nach {n} min dazu: Punkte für deine Zeit, kein Sieg und keine Niederlage. Deine Wertung bleibt, wie sie ist.
e.guest0|Du kamst nach {n} min dazu, und das war zu kurz für Punkte. Kein Sieg, keine Niederlage, deine Wertung bleibt, wie sie ist.
e.side|Du hast in dieser Schlacht vorher für eine andere Seite gekämpft. Seitdem zählt sie für dich nicht mehr.
e.false|Der Gastgeber hat dir einen anderen Namen gegeben. Darunter wurde nichts unterschrieben.
e.foul|In deinem Namen kamen Befehle, die nicht von dir waren. Für dich zählt diese Schlacht nicht.
m.w3|Geholfen
#net
no.known|Der Gastgeber lässt nur Leute herein, die drei Gefechte zu Ende gespielt haben.
no.ally|Der Gastgeber lässt nur Leute aus seinem Bündnis herein.
no.clock|Die Uhr des Gastgebers geht falsch. Die Schlacht läuft, aber für die Front zählt sie nicht.
#rank
boots|Frische Stiefel
sandbag|Sandsack
digger|Schaufler
runner|Melder
lookout|Ausguck
cutter|Drahtschere
breacher|Türöffner
guide|Wegweiser
pathfinder|Spurenleser
trencher|Grabenmeister
breaker|Linienbrecher
vanguard|Vorhut
captain|Fronthauptmann
keeper|Hüter der Linie
guard|Alter Hase
legend|Legende im Schlamm
`;
