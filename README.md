# Does the multiplayer work on the real relays?

- The newest source: **Not everything**, the log says what. 10 of 10 battles between two new pages began for everybody.
- A battle that people fight moves the front, newest source: **Yes.**

Checked 31 December 2026, 09:46 UTC, [the run](https://github.com/cyberdek49-png/openfilade/actions/runs/52938030690). Two browsers that know nothing of each other meet in the hall, talk, open a game and fight. Earlier results: [history.tsv](history.tsv).

```
== the newest source, all boards, without the 3D picture, attempt 1
    connected (2.7 s)
    the second one sees the first (1 s)
    what is said in the hall arrives (0.3 s)
    the game is in the list of the other (0 s)
    one click takes him in (2.5 s)
    direct lines between all of them (0 s)
    ways [["direct"],["direct"]] [{"pair":["host","host"],"rtt":0.001,"sent":3,"got":3,"out":616,"in":97}]
    the battle runs (13.2 s)
  FAILED  60 s of battle, ticks a second: 18.3 18.4
    frames over the lines 564, over the boards 0
    all compute the same
┌─────────┬────────────────────────────────┬───────┬─────┬─────┬───────┬─────┬────┬───────┬─────┬─────┐
│ (index) │ board                          │ state │ why │ ms  │ calls │ out │ in │ bytes │ bad │ not │
├─────────┼────────────────────────────────┼───────┼─────┼─────┼───────┼─────┼────┼───────┼─────┼─────┤
│ 0       │ 'wss://nos.lol'                │ 'on'  │ ''  │ 231 │ 1     │ 18  │ 22 │ 14859 │ 0   │ ''  │
│ 1       │ 'wss://relay.primal.net'       │ 'on'  │ ''  │ 146 │ 1     │ 30  │ 37 │ 27786 │ 0   │ ''  │
│ 2       │ 'wss://nostr.bitcoiner.social' │ 'on'  │ ''  │ 77  │ 1     │ 30  │ 37 │ 29496 │ 0   │ ''  │
│ 3       │ 'wss://offchain.pub'           │ 'on'  │ ''  │ 111 │ 1     │ 24  │ 40 │ 22762 │ 0   │ ''  │
│ 4       │ 'wss://nostrelay.circum.space' │ 'on'  │ ''  │ 130 │ 1     │ 28  │ 37 │ 23170 │ 0   │ ''  │
│ 5       │ 'wss://relay.nostr.net'        │ 'off' │ ''  │ 0   │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 6       │ 'wss://nostr.mom'              │ 'off' │ ''  │ 0   │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 7       │ 'wss://nostr.sathoarder.com'   │ 'off' │ ''  │ 0   │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 8       │ 'wss://nostr.azzamo.net'       │ 'off' │ ''  │ 0   │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 9       │ 'wss://relay.mostro.network'   │ 'off' │ ''  │ 0   │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 10      │ 'wss://relay.damus.io'         │ 'off' │ ''  │ 0   │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 11      │ 'wss://yabu.me'                │ 'off' │ ''  │ 0   │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
└─────────┴────────────────────────────────┴───────┴─────┴─────┴───────┴─────┴────┴───────┴─────┴─────┘
┌─────────┬────────────────────────────────┬───────┬─────┬──────┬───────┬─────┬────┬───────┬─────┬─────┐
│ (index) │ board                          │ state │ why │ ms   │ calls │ out │ in │ bytes │ bad │ not │
├─────────┼────────────────────────────────┼───────┼─────┼──────┼───────┼─────┼────┼───────┼─────┼─────┤
│ 0       │ 'wss://nos.lol'                │ 'on'  │ ''  │ 1246 │ 1     │ 10  │ 27 │ 7407  │ 0   │ ''  │
│ 1       │ 'wss://relay.primal.net'       │ 'on'  │ ''  │ 138  │ 1     │ 25  │ 40 │ 19500 │ 0   │ ''  │
│ 2       │ 'wss://nostr.bitcoiner.social' │ 'on'  │ ''  │ 48   │ 1     │ 25  │ 40 │ 16786 │ 0   │ ''  │
│ 3       │ 'wss://offchain.pub'           │ 'on'  │ ''  │ 1104 │ 1     │ 24  │ 39 │ 26041 │ 0   │ ''  │
│ 4       │ 'wss://nostrelay.circum.space' │ 'on'  │ ''  │ 165  │ 1     │ 24  │ 47 │ 26923 │ 0   │ ''  │
│ 5       │ 'wss://relay.nostr.net'        │ 'off' │ ''  │ 0    │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 6       │ 'wss://nostr.mom'              │ 'off' │ ''  │ 0    │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 7       │ 'wss://nostr.sathoarder.com'   │ 'off' │ ''  │ 0    │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 8       │ 'wss://nostr.azzamo.net'       │ 'off' │ ''  │ 0    │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 9       │ 'wss://relay.mostro.network'   │ 'off' │ ''  │ 0    │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 10      │ 'wss://relay.damus.io'         │ 'off' │ ''  │ 0    │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 11      │ 'wss://yabu.me'                │ 'off' │ ''  │ 0    │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
└─────────┴────────────────────────────────┴───────┴─────┴──────┴───────┴─────┴────┴───────┴─────┴─────┘
    the way out, ms: {"stun:stun.l.google.com:19302":14,"stun:stun.cloudflare.com:3478":9,"stun:global.stun.twilio.com:3478":9}
    at least one server shows the way out of the own network
    page 0
      Ada: state on, line on , pass yes, game battle Ada in, Bo in, tick 1194, now 09:18:37.067
      09:16:46.173  the page was busy for 1.3 s
      09:16:47.521  connecting 
      09:16:47.701  board nostr.bitcoiner.social answers
      09:16:47.734  on 
      09:16:47.840  board offchain.pub answers
      09:16:47.927  board nostrelay.circum.space answers
      09:16:47.940  board nos.lol answers
      09:16:48.309  the page was busy for 2.6 s
      09:16:48.311  board relay.primal.net answers
      09:16:53.991  line connecting 
      09:16:53.994  the hub knows this page: battle 0, room 0
      09:16:53.994  line on 
      09:16:56.765  line to Bo stands
      09:16:57.419  the page was busy for 20.9 s
      09:17:18.329  this page stood still for 20 s
      09:17:18.354  the page was busy for 1.1 s
      09:17:20.478  the game: count
      09:17:23.877  start, place 0
      09:17:24.830  the page was busy for 1.0 s: f 287 ms
      09:17:25.904  the page was busy for 2.7 s: f 298 ms
      09:17:28.772  the page was busy for 5.2 s
      09:17:41.830  the page was busy for 1.1 s
      09:17:45.586  the page was busy for 1.6 s
      09:17:47.335  the page was busy for 1.3 s
      09:17:49.169  the page was busy for 1.9 s
      09:17:51.753  the page was busy for 1.0 s
    page 1
      Bo: state on, line on , pass yes, game battle Ada in, Bo in, tick 1194, now 09:18:37.070
      09:16:48.181  the page was busy for 3.0 s: http://127.0.0.1:46125/game.js 2951 ms
      09:16:51.830  connecting 
      09:16:52.014  board nostr.bitcoiner.social answers
      09:16:52.057  on 
      09:16:52.139  board offchain.pub answers
      09:16:52.255  board nostrelay.circum.space answers
      09:16:52.257  board nos.lol answers
      09:16:52.510  board relay.primal.net answers
      09:16:55.357  line connecting 
      09:16:55.681  the hub knows this page: battle 0, room 0
      09:16:55.682  line on 
      09:16:56.765  line to Ada stands
      09:16:56.966  the page was busy for 21.0 s
      09:17:17.978  this page stood still for 20 s
      09:17:18.025  the page was busy for 1.4 s
      09:17:20.509  the game: count
      09:17:23.844  start, place 1
      09:17:24.824  the page was busy for 1.1 s: f 341 ms
      09:17:25.915  the page was busy for 2.6 s: f 312 ms
      09:17:28.781  the page was busy for 2.8 s
      09:17:31.564  the page was busy for 2.4 s
      09:17:41.822  the page was busy for 1.1 s
      09:17:45.586  the page was busy for 1.6 s
      09:17:47.335  the page was busy for 1.3 s
      09:17:49.171  the page was busy for 1.9 s
      09:17:51.753  the page was busy for 1.0 s
world                125.1 s, browser 1944 MB, a page stood still for 21.0 s
    connected
    connected as well
    the lobby
    the game is in the list
    in the lobby
    the battle runs in both, five seconds long at least
    both compute the same
start 1              67.2 s, browser 1807 MB, a page stood still for 22.4 s
    connected
    connected as well
    the lobby
    the game is in the list
    in the lobby
    the battle runs in both, five seconds long at least
    both compute the same
start 2              66.9 s, browser 1682 MB, a page stood still for 21.8 s
    connected
    connected as well
    the lobby
    the game is in the list
    in the lobby
    the battle runs in both, five seconds long at least
    both compute the same
start 3              68.2 s, browser 1682 MB, a page stood still for 21.3 s
    connected
    connected as well
    the lobby
    the game is in the list
    in the lobby
    the battle runs in both, five seconds long at least
    both compute the same
start 4              69.3 s, browser 1686 MB, a page stood still for 20.7 s
    connected
    connected as well
    the lobby
    the game is in the list
    in the lobby
    the battle runs in both, five seconds long at least
    both compute the same
start 5              69.8 s, browser 1687 MB, a page stood still for 22.6 s
    connected
    connected as well
    the lobby
    the game is in the list
    in the lobby
    the battle runs in both, five seconds long at least
    both compute the same
start 6              65.0 s, browser 1681 MB, a page stood still for 19.9 s
    connected
    connected as well
    the lobby
    the game is in the list
    in the lobby
    the battle runs in both, five seconds long at least
    both compute the same
start 7              67.5 s, browser 1707 MB, a page stood still for 20.9 s
    connected
    connected as well
    the lobby
    the game is in the list
    in the lobby
    the battle runs in both, five seconds long at least
    both compute the same
start 8              65.6 s, browser 1707 MB, a page stood still for 21.7 s
    connected
    connected as well
    the lobby
    the game is in the list
    in the lobby
    the battle runs in both, five seconds long at least
    both compute the same
start 9              71.8 s, browser 1674 MB, a page stood still for 22.7 s
    connected
    connected as well
    the lobby
    the game is in the list
    in the lobby
    the battle runs in both, five seconds long at least
    both compute the same
start 10             68.9 s, browser 1694 MB, a page stood still for 21.5 s
    10 of 10 battles began for everybody, seconds from the first page to the fifth second of the battle: 67.2 66.9 68.2 69.3 69.8 65 67.5 65.6 71.8 68.9
    two homes without a direct way: connected
    connected as well
    the lobby
    the game is in the list
    in the lobby over the boards (1.5 s)
    what is said there arrives (0.3 s)
    the battle runs in both (35.2 s)
┌─────────┬──────┬────────────────────────────────┬───────────────────┬────────────┐
│ (index) │ page │ board                          │ messages a second │ complaints │
├─────────┼──────┼────────────────────────────────┼───────────────────┼────────────┤
│ 0       │ 'A'  │ 'wss://nos.lol'                │ 0.9               │ 0          │
│ 1       │ 'A'  │ 'wss://relay.primal.net'       │ 0.9               │ 0          │
│ 2       │ 'A'  │ 'wss://nostr.bitcoiner.social' │ 0.95              │ 0          │
│ 3       │ 'A'  │ 'wss://offchain.pub'           │ 0.95              │ 0          │
│ 4       │ 'A'  │ 'wss://nostrelay.circum.space' │ 0.95              │ 0          │
│ 5       │ 'A'  │ 'wss://relay.nostr.net'        │ 0.9               │ 0          │
│ 6       │ 'A'  │ 'wss://nostr.mom'              │ 0.9               │ 0          │
│ 7       │ 'A'  │ 'wss://nostr.sathoarder.com'   │ 0.95              │ 0          │
│ 8       │ 'B'  │ 'wss://nos.lol'                │ 0.8               │ 0          │
│ 9       │ 'B'  │ 'wss://relay.primal.net'       │ 0.85              │ 0          │
│ 10      │ 'B'  │ 'wss://nostr.bitcoiner.social' │ 0.85              │ 0          │
│ 11      │ 'B'  │ 'wss://offchain.pub'           │ 0.85              │ 0          │
│ 12      │ 'B'  │ 'wss://nostrelay.circum.space' │ 0.85              │ 0          │
│ 13      │ 'B'  │ 'wss://relay.nostr.net'        │ 0.85              │ 0          │
│ 14      │ 'B'  │ 'wss://nostr.mom'              │ 0.8               │ 0          │
│ 15      │ 'B'  │ 'wss://nostr.sathoarder.com'   │ 0.85              │ 0          │
└─────────┴──────┴────────────────────────────────┴───────────────────┴────────────┘
    all of it over the boards: 140 frames of the host in 20 s
    ticks a second: 20.2 20.0
    one page writes at most 0.95 messages a second to one board
    an order takes 378 ms for the host, 1046 ms for the guest
    both compute the same
walled               97.1 s, browser 1778 MB, a page stood still for 20.7 s
    a board hung up: WebSocket connection to 'wss://relay.nostr.net/' failed: WebSocket is closed before the connection is established. (3 times)
    a board hung up: WebSocket connection to 'wss://relay.nostr.net/' failed: WebSocket is closed before the connection is established. (3 times)
    a board hung up: WebSocket connection to 'wss://relay.nostr.net/' failed: WebSocket is closed before the connection is established. (1 times)
91 ok, 1 failed
== the newest source, all boards, without the 3D picture, attempt 2
    connected (2.6 s)
    the second one sees the first (1.5 s)
    what is said in the hall arrives (0.4 s)
    the game is in the list of the other (0 s)
    one click takes him in (1.8 s)
    direct lines between all of them (0.2 s)
    ways [["direct"],["direct"]] [{"pair":["host","host"],"rtt":0.002,"sent":1,"got":1,"out":299,"in":27}]
    the battle runs (18 s)
  FAILED  60 s of battle, ticks a second: 14.5 14.4
    frames over the lines 476, over the boards 0
    all compute the same
┌─────────┬────────────────────────────────┬───────┬────────┬─────┬───────┬─────┬────┬───────┬─────┬─────┐
│ (index) │ board                          │ state │ why    │ ms  │ calls │ out │ in │ bytes │ bad │ not │
├─────────┼────────────────────────────────┼───────┼────────┼─────┼───────┼─────┼────┼───────┼─────┼─────┤
│ 0       │ 'wss://nos.lol'                │ 'on'  │ ''     │ 240 │ 1     │ 28  │ 22 │ 27708 │ 0   │ ''  │
│ 1       │ 'wss://relay.primal.net'       │ 'on'  │ ''     │ 140 │ 1     │ 28  │ 36 │ 30078 │ 0   │ ''  │
│ 2       │ 'wss://nostr.bitcoiner.social' │ 'off' │ 'slow' │ 74  │ 1     │ 8   │ 12 │ 7973  │ 1   │ ''  │
│ 3       │ 'wss://offchain.pub'           │ 'on'  │ ''     │ 56  │ 1     │ 28  │ 41 │ 21621 │ 0   │ ''  │
│ 4       │ 'wss://nostrelay.circum.space' │ 'on'  │ ''     │ 108 │ 1     │ 28  │ 37 │ 20077 │ 0   │ ''  │
│ 5       │ 'wss://relay.nostr.net'        │ 'on'  │ ''     │ 351 │ 1     │ 7   │ 4  │ 7136  │ 0   │ ''  │
│ 6       │ 'wss://nostr.mom'              │ 'off' │ ''     │ 159 │ 1     │ 4   │ 4  │ 4303  │ 0   │ ''  │
│ 7       │ 'wss://nostr.sathoarder.com'   │ 'off' │ ''     │ 158 │ 1     │ 4   │ 4  │ 3615  │ 0   │ ''  │
│ 8       │ 'wss://nostr.azzamo.net'       │ 'off' │ ''     │ 0   │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 9       │ 'wss://relay.mostro.network'   │ 'off' │ ''     │ 0   │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 10      │ 'wss://relay.damus.io'         │ 'off' │ ''     │ 0   │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 11      │ 'wss://yabu.me'                │ 'off' │ ''     │ 0   │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
└─────────┴────────────────────────────────┴───────┴────────┴─────┴───────┴─────┴────┴───────┴─────┴─────┘
┌─────────┬────────────────────────────────┬───────┬─────┬──────┬───────┬─────┬────┬───────┬─────┬─────┐
│ (index) │ board                          │ state │ why │ ms   │ calls │ out │ in │ bytes │ bad │ not │
├─────────┼────────────────────────────────┼───────┼─────┼──────┼───────┼─────┼────┼───────┼─────┼─────┤
│ 0       │ 'wss://nos.lol'                │ 'on'  │ ''  │ 1177 │ 1     │ 10  │ 38 │ 8460  │ 0   │ ''  │
│ 1       │ 'wss://relay.primal.net'       │ 'on'  │ ''  │ 1155 │ 1     │ 24  │ 38 │ 26345 │ 0   │ ''  │
│ 2       │ 'wss://nostr.bitcoiner.social' │ 'on'  │ ''  │ 98   │ 1     │ 25  │ 23 │ 17282 │ 0   │ ''  │
│ 3       │ 'wss://offchain.pub'           │ 'on'  │ ''  │ 1096 │ 1     │ 25  │ 41 │ 17724 │ 0   │ ''  │
│ 4       │ 'wss://nostrelay.circum.space' │ 'on'  │ ''  │ 1132 │ 1     │ 25  │ 38 │ 25372 │ 0   │ ''  │
│ 5       │ 'wss://relay.nostr.net'        │ 'off' │ ''  │ 0    │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 6       │ 'wss://nostr.mom'              │ 'off' │ ''  │ 0    │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 7       │ 'wss://nostr.sathoarder.com'   │ 'off' │ ''  │ 0    │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 8       │ 'wss://nostr.azzamo.net'       │ 'off' │ ''  │ 0    │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 9       │ 'wss://relay.mostro.network'   │ 'off' │ ''  │ 0    │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 10      │ 'wss://relay.damus.io'         │ 'off' │ ''  │ 0    │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
│ 11      │ 'wss://yabu.me'                │ 'off' │ ''  │ 0    │ 0     │ 0   │ 0  │ 0     │ 0   │ ''  │
└─────────┴────────────────────────────────┴───────┴─────┴──────┴───────┴─────┴────┴───────┴─────┴─────┘
    the way out, ms: {"stun:stun.l.google.com:19302":10,"stun:stun.cloudflare.com:3478":11,"stun:global.stun.twilio.com:3478":10}
    at least one server shows the way out of the own network
    page 0
      Ada: state on, line on , pass yes, game battle Ada in, Bo in, tick 939, now 09:33:43.459
      09:31:49.768  the page was busy for 1.2 s
      09:31:51.034  connecting 
      09:31:51.197  board nostr.bitcoiner.social answers
      09:31:51.248  on 
      09:31:51.324  board offchain.pub answers
      09:31:51.415  board nostrelay.circum.space answers
      09:31:51.442  board nos.lol answers
      09:31:51.773  the page was busy for 2.0 s
      09:31:51.806  board relay.primal.net answers
      09:31:57.293  line connecting 
      09:31:57.296  the hub knows this page: battle 0, room 0
      09:31:57.296  line on 
      09:31:59.656  line to Bo stands
      09:31:59.909  the page was busy for 21.4 s
      09:32:00.056  board nostr.bitcoiner.social complains: rate-limited: too many events from your address (retry in 17 s)
      09:32:21.322  this page stood still for 20 s
      09:32:21.712  board nostr.mom answers
      09:32:21.722  board nostr.sathoarder.com answers
      09:32:21.911  board relay.nostr.net answers
      09:32:22.071  the game: count
      09:32:25.424  start, place 0
      09:32:26.627  the page was busy for 3.0 s: f 271 ms, f 383 ms
      09:32:29.647  the page was busy for 9.7 s
      09:32:39.319  the page was busy for 1.1 s
      09:32:40.370  the page was busy for 1.4 s
      09:32:45.202  the page was busy for 1.3 s
      09:32:46.733  the page was busy for 1.9 s
      09:32:50.417  the page was busy for 2.2 s
      09:32:53.450  the page was busy for 2.6 s
    page 1
      Bo: state on, line on , pass yes, game battle Ada in, Bo in, tick 939, now 09:33:43.462
      09:31:51.636  the page was busy for 2.3 s: http://127.0.0.1:36793/game.js 2263 ms
      09:31:54.544  connecting 
      09:31:54.742  board nostr.bitcoiner.social answers
      09:31:54.790  on 
      09:31:54.877  board offchain.pub answers
      09:31:54.965  board nostrelay.circum.space answers
      09:31:54.981  board nos.lol answers
      09:31:55.240  board relay.primal.net answers
      09:31:58.376  line connecting 
      09:31:58.686  the hub knows this page: battle 0, room 0
      09:31:58.687  line on 
      09:31:59.656  line to Ada stands
      09:31:59.903  the page was busy for 21.4 s
      09:32:21.326  this page stood still for 20 s
      09:32:22.105  the game: count
      09:32:25.397  start, place 1
      09:32:26.617  the page was busy for 3.0 s: f 371 ms, f 350 ms
      09:32:29.764  the page was busy for 6.0 s
      09:32:35.768  the page was busy for 3.4 s
      09:32:39.218  the page was busy for 1.1 s
      09:32:40.344  the page was busy for 1.4 s
      09:32:45.201  the page was busy for 1.3 s
      09:32:46.733  the page was busy for 1.9 s
      09:32:50.416  the page was busy for 2.2 s
      09:32:53.450  the page was busy for 2.6 s
world                127.9 s, browser 1942 MB, a page stood still for 21.4 s
    connected
    connected as well
    the lobby
    the game is in the list
    in the lobby
    the battle runs in both, five seconds long at least
    both compute the same
start 1              55.9 s, browser 1848 MB, a page stood still for 17.1 s
    connected
    connected as well
    the lobby
    the game is in the list
    in the lobby
    the battle runs in both, five seconds long at least
    both compute the same
start 2              66.2 s, browser 1874 MB, a page stood still for 22.0 s
    connected
    connected as well
    the lobby
    the game is in the list
    in the lobby
    the battle runs in both, five seconds long at least
    both compute the same
start 3              69.2 s, browser 1698 MB, a page stood still for 21.2 s
    connected
    connected as well
    the lobby
    the game is in the list
    in the lobby
    the battle runs in both, five seconds long at least
    both compute the same
start 4              56.8 s, browser 1693 MB, a page stood still for 17.4 s
    connected
    connected as well
    the lobby
    the game is in the list
    in the lobby
    the battle runs in both, five seconds long at least
    both compute the same
start 5              65.2 s, browser 1698 MB, a page stood still for 21.2 s
    connected
    connected as well
    the lobby
    the game is in the list
    in the lobby
    the battle runs in both, five seconds long at least
    both compute the same
start 6              66.5 s, browser 1713 MB, a page stood still for 21.6 s
    connected
    connected as well
    the lobby
    the game is in the list
    in the lobby
    the battle runs in both, five seconds long at least
    both compute the same
start 7              69.0 s, browser 1681 MB, a page stood still for 21.9 s
    connected
    connected as well
    the lobby
    the game is in the list
    in the lobby
    the battle runs in both, five seconds long at least
    both compute the same
start 8              69.4 s, browser 1716 MB, a page stood still for 21.3 s
    connected
    connected as well
    the lobby
    the game is in the list
    in the lobby
    the battle runs in both, five seconds long at least
    both compute the same
start 9              67.0 s, browser 1716 MB, a page stood still for 20.5 s
    connected
    connected as well
    the lobby
    the game is in the list
    in the lobby
    the battle runs in both, five seconds long at least
    both compute the same
start 10             67.8 s, browser 1701 MB, a page stood still for 21.9 s
    10 of 10 battles began for everybody, seconds from the first page to the fifth second of the battle: 55.9 66.2 69.2 56.8 65.2 66.5 69 69.4 67 67.8
    two homes without a direct way: connected
    connected as well
    the lobby
    the game is in the list
    in the lobby over the boards (1.7 s)
    what is said there arrives (0.2 s)
    the battle runs in both (41.3 s)
┌─────────┬──────┬────────────────────────────────┬───────────────────┬────────────┐
│ (index) │ page │ board                          │ messages a second │ complaints │
├─────────┼──────┼────────────────────────────────┼───────────────────┼────────────┤
│ 0       │ 'A'  │ 'wss://nos.lol'                │ 0.85              │ 0          │
│ 1       │ 'A'  │ 'wss://relay.primal.net'       │ 0.85              │ 0          │
│ 2       │ 'A'  │ 'wss://nostr.bitcoiner.social' │ 0.85              │ 0          │
│ 3       │ 'A'  │ 'wss://offchain.pub'           │ 0.85              │ 0          │
│ 4       │ 'A'  │ 'wss://nostrelay.circum.space' │ 0.85              │ 0          │
│ 5       │ 'A'  │ 'wss://relay.nostr.net'        │ 0.9               │ 0          │
│ 6       │ 'A'  │ 'wss://nostr.mom'              │ 0.9               │ 0          │
│ 7       │ 'A'  │ 'wss://nostr.sathoarder.com'   │ 0.85              │ 0          │
│ 8       │ 'B'  │ 'wss://nos.lol'                │ 0.85              │ 0          │
│ 9       │ 'B'  │ 'wss://relay.primal.net'       │ 0.85              │ 0          │
│ 10      │ 'B'  │ 'wss://nostr.bitcoiner.social' │ 0.8               │ 0          │
│ 11      │ 'B'  │ 'wss://offchain.pub'           │ 0.85              │ 0          │
│ 12      │ 'B'  │ 'wss://nostrelay.circum.space' │ 0.8               │ 0          │
│ 13      │ 'B'  │ 'wss://relay.nostr.net'        │ 0.85              │ 0          │
│ 14      │ 'B'  │ 'wss://nostr.mom'              │ 0.8               │ 0          │
│ 15      │ 'B'  │ 'wss://nostr.sathoarder.com'   │ 0.85              │ 0          │
└─────────┴──────┴────────────────────────────────┴───────────────────┴────────────┘
    all of it over the boards: 137 frames of the host in 20 s
  FAILED  ticks a second: 16.8 16.9
    one page writes at most 0.9 messages a second to one board
    an order takes 481 ms for the host, 1418 ms for the guest
    both compute the same
    page 0
      Eve: state on, line on , pass yes, game battle Eve in, Gus in, tick 723, now 09:46:18.045
      09:44:50.322  the page was busy for 1.3 s
      09:44:52.256  connecting 
      09:44:52.533  board nostr.bitcoiner.social answers
      09:44:52.594  on 
      09:44:52.666  board offchain.pub answers
      09:44:52.673  board nostrelay.circum.space answers
      09:44:52.692  board nos.lol answers
      09:44:52.935  board relay.primal.net answers
      09:44:55.044  line connecting 
      09:44:55.048  the hub knows this page: battle 0, room 0
      09:44:55.048  line on 
      09:44:58.021  the page was busy for 22.3 s
      09:45:20.344  this page stood still for 21 s
      09:45:20.747  board nostr.mom answers
      09:45:20.765  board nostr.sathoarder.com answers
      09:45:20.929  board relay.nostr.net answers
      09:45:21.385  the game: count
      09:45:25.231  start, place 0
      09:45:26.257  the page was busy for 2.5 s: f 311 ms, f 389 ms
      09:45:28.837  the page was busy for 4.3 s
      09:45:33.147  the page was busy for 2.9 s
      09:45:36.032  the page was busy for 2.2 s
      09:45:41.786  the page was busy for 1.0 s
      09:45:43.719  the page was busy for 1.5 s
      09:45:45.969  the page was busy for 2.2 s
      09:45:49.004  the page was busy for 2.0 s
      09:45:51.770  the page was busy for 2.5 s
    page 1
      Gus: state on, line on , pass yes, game battle Eve in, Gus in, tick 714, now 09:46:18.048
      09:44:50.185  the page was busy for 1.4 s: http://127.0.0.1:36793/game.js 1443 ms
      09:44:53.147  connecting 
      09:44:53.351  board nostr.bitcoiner.social answers
      09:44:53.381  on 
      09:44:53.476  board offchain.pub answers
      09:44:53.583  board nostrelay.circum.space answers
      09:44:53.586  board nos.lol answers
      09:44:53.649  board relay.primal.net answers
      09:44:55.944  line connecting 
      09:44:56.511  the hub knows this page: battle 0, room 0
      09:44:56.511  line on 
      09:44:58.942  the page was busy for 2.2 s
      09:45:01.160  the page was busy for 20.2 s
      09:45:07.617  board nostr.mom answers
      09:45:07.638  board nostr.sathoarder.com answers
      09:45:07.815  board relay.nostr.net answers
      09:45:21.506  the game: count
      09:45:25.031  start, place 1
      09:45:26.240  the page was busy for 2.5 s: f 353 ms, f 380 ms
      09:45:28.821  the page was busy for 4.3 s
      09:45:33.120  the page was busy for 2.9 s
      09:45:36.018  the page was busy for 2.7 s
      09:45:41.792  the page was busy for 1.0 s
      09:45:43.720  the page was busy for 1.5 s
      09:45:45.969  the page was busy for 2.3 s
      09:45:49.003  the page was busy for 2.0 s
      09:45:51.769  the page was busy for 2.5 s
walled               101.7 s, browser 1780 MB, a page stood still for 22.3 s
    a board hung up: WebSocket connection to 'wss://relay.nostr.net/' failed: WebSocket is closed before the connection is established. (3 times)
    a board hung up: WebSocket connection to 'wss://relay.nostr.net/' failed: WebSocket is closed before the connection is established. (3 times)
90 ok, 2 failed

               total        used        free      shared  buff/cache   available
Mem:           15983        1010       12840          48        2489       14973

== results, profiles, alliances, maps, talk and letters at full size on the real boards
two battles of four people who do not exist, 1.2 KB and 1.6 KB, on 12 boards
Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

Exception in PromiseRejectCallback:
file:///home/runner/work/openfilade/openfilade/game/tools/test/world_real.mjs:17
function line(url, first, on) { return new Promise(r => { let s, t; const end = why => { clearTimeout(t); try { s?.close(); } catch { /* never open */ } r(why); }; t = setTimeout(() => end('silent'), 14000); try { s = new WebSocket(url); } catch { end('address'); return; } s.onerror = () => end('closed'); s.onclose = () => end('closed'); s.onopen = () => first(s); s.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (on(d)) end(''); }; }); }
                                                                                                                                                         ^

RangeError: Maximum call stack size exceeded

      nos.lol                        562 ms  keeps 2 of 2  
        at full size: profile, alliance, map, talk, result, report, letter, motion
      relay.primal.net               712 ms  keeps 2 of 2  
        at full size: profile, alliance, map, talk, result, report, letter, motion
      nostr.bitcoiner.social         366 ms  keeps 2 of 2  
        at full size: profile, alliance, map, talk, result, report, letter, motion
      offchain.pub                   406 ms  keeps 2 of 2  
        at full size: profile, alliance, map, talk, result, report, letter, motion
      nostrelay.circum.space         655 ms  keeps 2 of 2  
        at full size: profile, alliance, map, talk, result, report, letter, motion
      relay.nostr.net                985 ms  keeps 2 of 2  
        at full size: profile, alliance, map, talk, result, report, letter, motion
      nostr.mom                      739 ms  keeps 2 of 2  
        at full size: profile, alliance, map, talk, result, report, letter, motion
      nostr.sathoarder.com           848 ms  keeps 2 of 2  
        at full size: profile, alliance, map, talk, result, report, letter, motion
      nostr.azzamo.net               832 ms  keeps 2 of 2  
        at full size: profile, alliance, map, talk, result, report, letter, motion
      relay.mostro.network           712 ms  keeps 2 of 2  
        at full size: profile, alliance, map, talk, result, report, letter, motion
      relay.damus.io                  no     keeps 0 of 2 closed 
        at full size: NOT profile, NOT alliance, NOT map, NOT talk, NOT result, NOT report, NOT letter, NOT motion
      yabu.me                        802 ms  keeps 0 of 2  result 1: blocked: Country US not allowed; result 2: blocked: Country US not allowed
        at full size: NOT profile (blocked: Country US not allowed), NOT alliance (blocked: Country US not allowed), NOT map (blocked: Country US not allowed), NOT talk (blocked: Country US not allowed), NOT result (blocked: Country US not allowed), NOT report (blocked: Country US not allowed), NOT letter (blocked: Country US not allowed), NOT motion (blocked: Country US not allowed)
      days for which a board still has something, all notes / our own results (0 = nothing older than a week): nos.lol 365/0, relay.primal.net 365/0, nostr.bitcoiner.social 365/0, offchain.pub 365/0, nostrelay.circum.space 365/0, relay.nostr.net 365/0, nostr.mom 30/0, nostr.sathoarder.com 365/0, nostr.azzamo.net 30/0, relay.mostro.network 365/0, relay.damus.io 0/0, yabu.me 365/0
    10 of 12 boards keep the results of battles and hand them out again
    7 of 12 boards keep what is said in the hall of an alliance and find it for fifty members at once; not nostr.bitcoiner.social (1 of 2), offchain.pub (1 of 2), relay.mostro.network (replaced: have newer event), relay.damus.io (0 of 2), yabu.me (blocked: Country US not allowed)
      testbqgtas0b: season 2026-12, day 1 is open, no file yet
      boards: 10 of 12 have told all (nostr.mom closed, relay.damus.io closed), 3 results in 8.2 s
      boards that hold less than half of the battles, so they prove nothing: yabu.me
      results: 2 are true, 0 left for next time, refused: shape 1; 8 signatures
      the front: 2026-12 day 31, 2 battles, 4 people, sectors 32 : 24 : 19, closed up to day 30
      written: 9 KB, until 2026-12-31 09:17 UTC, in 9 s
    the referee has written how the world stands
    he has found the battles: 2 in this season of the test world, all four people are in it
    season 2026-12, day 31
5 ok, 0 failed
== two people enter the war and fight eight minutes for a sector, newest source, real boards, attempt 1
    Ada is in the war (5.5 s, the work of a newcomer included)
    a battle for Wadi Barq is open (hold, held by army 0, grip 10)
    one against one
    Boris is in the war (6.5 s, the work of a newcomer included)
    Boris of the other army sees it on his map
    one press takes him in
    each of them stands on the side of his own army
    the battle runs for Ada
    the battle runs for Boris
    a witness sits beside it
    and he knows for which sector it is
      minute 0.9 of the battle after 56.1 s, signed by 0 of 0 | 0 of 0, missing 0 | 0
      minute 2.0 of the battle after 120.1 s, signed by 0 of 0 | 0 of 0, missing 0 | 0
      minute 3.0 of the battle after 184.2 s, signed by 0 of 0 | 0 of 0, missing 0 | 0
      minute 4.1 of the battle after 248.3 s, signed by 0 of 0 | 0 of 0, missing 0 | 0
      minute 5.2 of the battle after 312.3 s, signed by 0 of 0 | 0 of 0, missing 0 | 0
      minute 6.3 of the battle after 376.4 s, signed by 0 of 0 | 0 of 0, missing 0 | 0
      minute 7.3 of the battle after 440.4 s, signed by 0 of 0 | 0 of 0, missing 0 | 0
    both compute the same
    more than eight minutes of battle in 496.5 s, 62 orders each
    it is over for Ada
    it is over for Boris
      {"id":"wY1WW91t_SwE5PWEKlDsCM","why":"","front":42,"missing":[],"ends":true,"signed":2,"of":2,"sent":true,"done":true,"short":false,"brief":false,"fail":"","from":0,"names":[],"sector":"Wadi Barq","brought":{"id":"wY1WW91t_SwE5PWEKlDsCM","at":1798709195,"points":21,"rating":12,"won":1,"weight":1,"fresh":1,"known":0,"humans":true,"people":2,"minutes":8,"front":{"sector":42,"by":80,"fell":false,"army":0}}}
    both have signed, the result is on the boards 0.0 s after the end
      testu819a35r: season 2026-12, day 1 is open, no file yet
      boards: 11 of 12 have told all (relay.damus.io closed), 1 results in 8.3 s
      boards that hold less than half of the battles, so they prove nothing: relay.nostr.net, nostr.mom, nostr.sathoarder.com, nostr.azzamo.net, relay.mostro.network, yabu.me
      results: 1 are true, 0 left for next time, refused: none; 3 signatures
      the front: 2026-12 day 31, 1 battles, 2 people, sectors 31 : 24 : 20, closed up to day 30
      written: 8 KB, until 2026-12-31 09:42 UTC, in 9 s
    the referee has found the battle on the boards: both people are in his books
      the winner {"p":21,"r":1012,"s":0,"a":0,"n":1,"w":1,"d":0,"t":1,"q":0,"l":0,"f":69051} 
      the loser {"p":11,"r":988,"s":0,"a":1,"n":1,"w":0,"d":0,"t":1,"q":0,"l":0,"f":178737}
    Wadi Barq: before the battle army 0 held it with a grip of 10, after it army 0 with 90. The front has moved
18 ok, 0 failed

               total        used        free      shared  buff/cache   available
Mem:           15983        1029       12742          49        2570       14954
```
