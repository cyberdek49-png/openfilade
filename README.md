# How the front stands

Season 2027-01, 0 battles so far.

| army | sectors |
|---|---|
| West | 25 |
| East | 25 |
| Rebels | 25 |

Written by the referee on 02 January 2027, 20:37 UTC, [this was the run](https://github.com/cyberdek49-png/openfilade/actions/runs/53354791705). `world.json` is what every copy of the game starts from, `world.day.json` is his notebook for the next time.

He reads from the public relays what people have signed about their battles, checks every signature and counts. He decides nothing. To check him, do it yourself:

```bash
git clone --depth 1 https://github.com/cyberdek49-png/openfilade && cd "openfilade/game" && npm install && node tools/referee.mjs --relays assets/relays.json --block assets/block.json --out mine.json
```

What he said:

```
the world: season 2027-01, day 2 is open, last file until 2027-01-02 14:38
boards: 12 of 12 have told all, 0 results in 1.3 s
results: 0 are true, 0 left for next time, refused: none; 0 signatures
the front: 2027-01 day 2, 0 battles, 0 people, sectors 25 : 25 : 25, closed up to day 1
written: 5 KB, until 2027-01-02 20:37 UTC, in 2 s
```

Do the relays keep results today? Two battles of four people who do not exist, in a world of their own:

```
two battles of four people who do not exist, 1.2 KB and 1.6 KB, on 12 boards
      nos.lol                        398 ms  keeps 2 of 2  
      relay.primal.net               371 ms  keeps 2 of 2  
      nostr.bitcoiner.social         157 ms  keeps 2 of 2  
      offchain.pub                   147 ms  keeps 2 of 2  
      nostrelay.circum.space         357 ms  keeps 2 of 2  
      relay.nostr.net                523 ms  keeps 2 of 2  
      nostr.mom                      371 ms  keeps 2 of 2  
      nostr.sathoarder.com           374 ms  keeps 2 of 2  
      nostr.azzamo.net               443 ms  keeps 2 of 2  
      relay.mostro.network           123 ms  keeps 2 of 2  
      relay.damus.io                 388 ms  keeps 2 of 2  
      yabu.me                        675 ms  keeps 0 of 2  result 1: blocked: Country US not allowed; result 2: blocked: Country US not allowed
    11 of 12 boards keep the results of battles and hand them out again
      test: season 2027-01, day 1 is open, no file yet
      boards: 12 of 12 have told all, 10 results in 2.8 s
      results: 10 are true, 0 left for next time, refused: none; 40 signatures
      the front: 2027-01 day 2, 10 battles, 20 people, sectors 27 : 24 : 24, closed up to day 1
      written: 7 KB, until 2027-01-02 20:37 UTC, in 3 s
    the referee has written how the world stands
    he has found the battles: 10 in this season of the test world, all four people are in it
    season 2027-01, day 2
4 ok, 0 failed
```
