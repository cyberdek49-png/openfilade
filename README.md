# Does the multiplayer work on the real relays?

- [The page that is online](https://cyberdek49-png.github.io/openfilade/play/): **Yes.** 3 of 3 battles between two new pages began for everybody.
- The newest source: **Yes.** 10 of 10 battles between two new pages began for everybody.

Checked 02 January 2027, 17:17 UTC, [the run](https://github.com/cyberdek49-png/openfilade/actions/runs/53327821419). Two browsers that know nothing of each other meet in the hall, talk, open a game and fight. Earlier results: [history.tsv](history.tsv).

```
== the newest source, all boards, without the 3D picture, attempt 1
    connected (2.7 s)
    the second one sees the first (0.8 s)
    what is said in the hall arrives (0.3 s)
    the game is in the list of the other (0 s)
    one click takes him in (1.5 s)
    direct lines between all of them (0.2 s)
    ways [["direct"],["direct"]] [{"pair":["host","host"],"rtt":0.003,"sent":1,"got":2,"out":185,"in":69}]
    the battle runs (15.2 s)
    60 s of battle, ticks a second: 20.2 20.1
    frames over the lines 614, over the boards 0
    all compute the same
┌─────────┬────────────────────────────────┬───────┬─────┬─────┬───────┬─────┬────┬───────┬─────┬─────┐
│ (index) │ board                          │ state │ why │ ms  │ calls │ out │ in │ bytes │ bad │ not │
├─────────┼────────────────────────────────┼───────┼─────┼─────┼───────┼─────┼────┼───────┼─────┼─────┤
│ 0       │ 'wss://nos.lol'                │ 'on'  │ ''  │ 182 │ 1     │ 15  │ 24 │ 10747 │ 0   │ ''  │
│ 1       │ 'wss://relay.primal.net'       │ 'on'  │ ''  │ 153 │ 1     │ 15  │ 28 │ 10368 │ 0   │ ''  │
│ 2       │ 'wss://nostr.bitcoiner.social' │ 'on'  │ ''  │ 84  │ 1     │ 38  │ 46 │ 30936 │ 0   │ ''  │
│ 3       │ 'wss://offchain.pub'           │ 'on'  │ ''  │ 112 │ 1     │ 38  │ 46 │ 30259 │ 0   │ ''  │
│ 4       │ 'wss://nostrelay.circum.space' │ 'on'  │ ''  │ 302 │ 1     │ 16  │ 28 │ 11447 │ 0   │ ''  │
│ 5       │ 'wss://relay.nostr.net'        │ 'off' │ ''  │ 0   │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 6       │ 'wss://nostr.mom'              │ 'off' │ ''  │ 0   │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 7       │ 'wss://nostr.sathoarder.com'   │ 'off' │ ''  │ 0   │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 8       │ 'wss://nostr.azzamo.net'       │ 'off' │ ''  │ 0   │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 9       │ 'wss://relay.mostro.network'   │ 'off' │ ''  │ 0   │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 10      │ 'wss://relay.damus.io'         │ 'off' │ ''  │ 0   │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 11      │ 'wss://yabu.me'                │ 'off' │ ''  │ 0   │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
└─────────┴────────────────────────────────┴───────┴─────┴─────┴───────┴─────┴────┴───────┴─────┴─────┘
┌─────────┬────────────────────────────────┬───────┬─────┬─────┬───────┬─────┬────┬───────┬─────┬─────┐
│ (index) │ board                          │ state │ why │ ms  │ calls │ out │ in │ bytes │ bad │ not │
├─────────┼────────────────────────────────┼───────┼─────┼─────┼───────┼─────┼────┼───────┼─────┼─────┤
│ 0       │ 'wss://nos.lol'                │ 'on'  │ ''  │ 200 │ 1     │ 10  │ 25 │ 8111  │ 0   │ ''  │
│ 1       │ 'wss://relay.primal.net'       │ 'on'  │ ''  │ 156 │ 1     │ 14  │ 25 │ 8863  │ 0   │ ''  │
│ 2       │ 'wss://nostr.bitcoiner.social' │ 'on'  │ ''  │ 99  │ 1     │ 32  │ 48 │ 25951 │ 0   │ ''  │
│ 3       │ 'wss://offchain.pub'           │ 'on'  │ ''  │ 99  │ 1     │ 32  │ 48 │ 25394 │ 0   │ ''  │
│ 4       │ 'wss://nostrelay.circum.space' │ 'on'  │ ''  │ 157 │ 1     │ 14  │ 26 │ 8783  │ 0   │ ''  │
│ 5       │ 'wss://relay.nostr.net'        │ 'off' │ ''  │ 0   │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 6       │ 'wss://nostr.mom'              │ 'off' │ ''  │ 0   │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 7       │ 'wss://nostr.sathoarder.com'   │ 'off' │ ''  │ 0   │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 8       │ 'wss://nostr.azzamo.net'       │ 'off' │ ''  │ 0   │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 9       │ 'wss://relay.mostro.network'   │ 'off' │ ''  │ 0   │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 10      │ 'wss://relay.damus.io'         │ 'off' │ ''  │ 0   │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 11      │ 'wss://yabu.me'                │ 'off' │ ''  │ 0   │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
└─────────┴────────────────────────────────┴───────┴─────┴─────┴───────┴─────┴────┴───────┴─────┴─────┘
    the way out, ms: {"stun:stun.l.google.com:19302":7,"stun:stun.cloudflare.com:3478":7,"stun:global.stun.twilio.com:3478":12}
    at least one server shows the way out of the own network
world                107.7 s
    connected
    connected as well
    the lobby
    the game is in the list
    in the lobby
    the battle runs in both, five seconds long at least
    both compute the same
start 1              72.2 s
    connected
    connected as well
    the lobby
    the game is in the list
    in the lobby
    the battle runs in both, five seconds long at least
    both compute the same
start 2              68.1 s
    connected
    connected as well
    the lobby
    the game is in the list
    in the lobby
    the battle runs in both, five seconds long at least
    both compute the same
start 3              70.8 s
    connected
    connected as well
    the lobby
    the game is in the list
    in the lobby
    the battle runs in both, five seconds long at least
    both compute the same
start 4              45.3 s
    connected
    connected as well
    the lobby
    the game is in the list
    in the lobby
    the battle runs in both, five seconds long at least
    both compute the same
start 5              69.5 s
    connected
    connected as well
    the lobby
    the game is in the list
    in the lobby
    the battle runs in both, five seconds long at least
    both compute the same
start 6              69.7 s
    connected
    connected as well
    the lobby
    the game is in the list
    in the lobby
    the battle runs in both, five seconds long at least
    both compute the same
start 7              62.2 s
    connected
    connected as well
    the lobby
    the game is in the list
    in the lobby
    the battle runs in both, five seconds long at least
    both compute the same
start 8              69.0 s
    connected
    connected as well
    the lobby
    the game is in the list
    in the lobby
    the battle runs in both, five seconds long at least
    both compute the same
start 9              45.8 s
    connected
    connected as well
    the lobby
    the game is in the list
    in the lobby
    the battle runs in both, five seconds long at least
    both compute the same
start 10             51.6 s
    10 of 10 battles began for everybody, seconds from the first page to the fifth second of the battle: 72.2 68.1 70.9 45.3 69.5 69.7 62.2 69 45.8 51.6
80 ok, 0 failed
== the page that is online, the boards it picks itself, with the 3D picture (computed without a graphics card, so it is slower than yours), attempt 1
    connected (3.1 s)
    the second one sees the first (9.9 s)
    what is said in the hall arrives (0.3 s)
    the game is in the list of the other (0 s)
    one click takes him in (2.3 s)
    direct lines between all of them (0 s)
    ways [["direct"],["direct"]] [{"pair":["host","host"],"rtt":0.002,"sent":1,"got":4,"out":193,"in":137}]
    the battle runs (57.1 s)
    30 s of battle, ticks a second: 2.0 2.1
    frames over the lines 112, over the boards 0
    all compute the same
┌─────────┬────────────────────────────────┬───────┬─────┬──────┬───────┬─────┬────┬───────┬─────┬─────┐
│ (index) │ board                          │ state │ why │ ms   │ calls │ out │ in │ bytes │ bad │ not │
├─────────┼────────────────────────────────┼───────┼─────┼──────┼───────┼─────┼────┼───────┼─────┼─────┤
│ 0       │ 'wss://nos.lol'                │ 'on'  │ ''  │ 782  │ 1     │ 27  │ 77 │ 16504 │ 0   │ ''  │
│ 1       │ 'wss://relay.primal.net'       │ 'on'  │ ''  │ 948  │ 1     │ 19  │ 55 │ 11682 │ 0   │ ''  │
│ 2       │ 'wss://nostr.bitcoiner.social' │ 'on'  │ ''  │ 694  │ 1     │ 30  │ 83 │ 17256 │ 0   │ ''  │
│ 3       │ 'wss://offchain.pub'           │ 'on'  │ ''  │ 4298 │ 1     │ 16  │ 74 │ 12057 │ 0   │ ''  │
│ 4       │ 'wss://nostrelay.circum.space' │ 'on'  │ ''  │ 952  │ 1     │ 16  │ 74 │ 11495 │ 0   │ ''  │
│ 5       │ 'wss://relay.nostr.net'        │ 'off' │ ''  │ 0    │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 6       │ 'wss://nostr.mom'              │ 'off' │ ''  │ 0    │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 7       │ 'wss://nostr.sathoarder.com'   │ 'off' │ ''  │ 0    │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 8       │ 'wss://nostr.azzamo.net'       │ 'off' │ ''  │ 0    │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 9       │ 'wss://relay.mostro.network'   │ 'off' │ ''  │ 0    │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 10      │ 'wss://relay.damus.io'         │ 'off' │ ''  │ 0    │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 11      │ 'wss://yabu.me'                │ 'off' │ ''  │ 0    │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
└─────────┴────────────────────────────────┴───────┴─────┴──────┴───────┴─────┴────┴───────┴─────┴─────┘
┌─────────┬────────────────────────────────┬───────┬─────┬──────┬───────┬─────┬────┬───────┬─────┬─────┐
│ (index) │ board                          │ state │ why │ ms   │ calls │ out │ in │ bytes │ bad │ not │
├─────────┼────────────────────────────────┼───────┼─────┼──────┼───────┼─────┼────┼───────┼─────┼─────┤
│ 0       │ 'wss://nos.lol'                │ 'on'  │ ''  │ 323  │ 1     │ 10  │ 83 │ 6692  │ 0   │ ''  │
│ 1       │ 'wss://relay.primal.net'       │ 'on'  │ ''  │ 259  │ 1     │ 24  │ 43 │ 22372 │ 0   │ ''  │
│ 2       │ 'wss://nostr.bitcoiner.social' │ 'on'  │ ''  │ 239  │ 1     │ 26  │ 79 │ 23909 │ 0   │ ''  │
│ 3       │ 'wss://offchain.pub'           │ 'on'  │ ''  │ 3919 │ 1     │ 12  │ 68 │ 7564  │ 0   │ ''  │
│ 4       │ 'wss://nostrelay.circum.space' │ 'on'  │ ''  │ 292  │ 1     │ 10  │ 72 │ 5930  │ 0   │ ''  │
│ 5       │ 'wss://relay.nostr.net'        │ 'on'  │ ''  │ 625  │ 1     │ 4   │ 20 │ 2562  │ 0   │ ''  │
│ 6       │ 'wss://nostr.mom'              │ 'off' │ ''  │ 577  │ 1     │ 2   │ 7  │ 1598  │ 0   │ ''  │
│ 7       │ 'wss://nostr.sathoarder.com'   │ 'off' │ ''  │ 0    │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 8       │ 'wss://nostr.azzamo.net'       │ 'off' │ ''  │ 0    │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 9       │ 'wss://relay.mostro.network'   │ 'off' │ ''  │ 0    │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 10      │ 'wss://relay.damus.io'         │ 'off' │ ''  │ 0    │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 11      │ 'wss://yabu.me'                │ 'off' │ ''  │ 0    │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
└─────────┴────────────────────────────────┴───────┴─────┴──────┴───────┴─────┴────┴───────┴─────┴─────┘
    the way out, ms: {"stun:stun.l.google.com:19302":12,"stun:stun.cloudflare.com:3478":10,"stun:global.stun.twilio.com:3478":50}
    at least one server shows the way out of the own network
world                170.5 s
    connected
    connected as well
    the lobby
    the game is in the list
    in the lobby
    the battle runs in both, five seconds long at least
    both compute the same
start 1              152.2 s
    connected
    connected as well
    the lobby
    the game is in the list
    in the lobby
    the battle runs in both, five seconds long at least
    both compute the same
start 2              147.3 s
    connected
    connected as well
    the lobby
    the game is in the list
    in the lobby
    the battle runs in both, five seconds long at least
    both compute the same
start 3              161.8 s
    3 of 3 battles began for everybody, seconds from the first page to the fifth second of the battle: 152.2 147.3 161.8
31 ok, 0 failed
```
