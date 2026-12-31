# The game in real browsers on a Mac and on Windows

Checked 31 December 2026, 09:24 UTC, [this state of the source](https://github.com/cyberdek49-png/openfilade/tree/adbeb4501d2a9668f782ad006974fe366d34e40c), [the run](https://github.com/cyberdek49-png/openfilade/actions/runs/52934927952). The same on your computer: `node tools/build.mjs && node tools/test/realpage.mjs safari` in the folder `game`.

## safari

GitHub had no free computer for it. The next change tries again.

## chrome

GitHub had no free computer for it. The next change tries again.

## firefox

GitHub had no free computer for it. The next change tries again.

## Edge 159.0.4402.55 on Windows

AMD EPYC 7763 64-Core Processor                , 4 cores, 16 GB, win32 10.0.26100. Drawn by: ANGLE (Microsoft, Microsoft Basic Render Driver (0x0000008C) Direct3D11 vs_5_0 ps_5_0, D3D11). Window 1020 x 581.

| What | Result |
|---|---|
| The title stands | after 1.1 s |
| A battle, begun with the mouse, quality as the game chose it | **failed:** waited in vain: something to click for next |
| Shaders | 0, 0 do not compile  |
| Sounds | field.mp3 3.90 s, 2 channels, 44100 Hz, battle_1.mp3 120.00 s, 2 channels, 44100 Hz |
| The public page | its title stands after 2.3 s, everything fetched from the internet |
| The film on the first page | trailer_s.av1.mp4, 1920 x 1080, 6.0 s of it in 6 s, 0 of 569 pictures lost  |

No fault on the page.


![windows-edge_title.jpg](windows-edge_title.jpg)
![windows-edge_maps.jpg](windows-edge_maps.jpg)
![windows-edge_failed_battle.jpg](windows-edge_failed_battle.jpg)
![windows-edge_site.jpg](windows-edge_site.jpg)
![windows-edge_trailer.jpg](windows-edge_trailer.jpg)

## Chrome 159.0.8154.59 on Windows

AMD EPYC 7763 64-Core Processor                , 4 cores, 16 GB, win32 10.0.26100. Drawn by: ?. Window 1028 x 569.

| What | Result |
|---|---|
| The title stands | after 3.4 s |
| A battle, begun with the mouse, quality as the game chose it | **failed:** waited in vain: something to click for next |
| Shaders | 0, 0 do not compile  |
| Sounds | field.mp3 3.90 s, 2 channels, 44100 Hz, battle_1.mp3 120.00 s, 2 channels, 44100 Hz |
| The public page | its title stands after 2.4 s, everything fetched from the internet |
| The film on the first page | trailer_s.av1.mp4, 1920 x 1080, 6.0 s of it in 6 s, 0 of 563 pictures lost  |

No fault on the page.


![windows-chrome_title.jpg](windows-chrome_title.jpg)
![windows-chrome_maps.jpg](windows-chrome_maps.jpg)
![windows-chrome_failed_battle.jpg](windows-chrome_failed_battle.jpg)
![windows-chrome_site.jpg](windows-chrome_site.jpg)
![windows-chrome_trailer.jpg](windows-chrome_trailer.jpg)

## Firefox 162.0 on Windows

AMD EPYC 9V74 80-Core Processor                , 4 cores, 16 GB, win32 10.0.26100. Drawn by: ANGLE (Microsoft, Microsoft Basic Render Driver (0x0000008C) Direct3D11 vs_5_0 ps_5_0), or similar. Window 1024 x 768.

| What | Result |
|---|---|
| The title stands | after 5.9 s |
| A battle, begun with the mouse, quality as the game chose it | **failed:** waited in vain: something to click for next |
| Shaders | **failed:** waited in vain: the title |
| Sounds | field.mp3 3.90 s, 2 channels, 44100 Hz, battle_1.mp3 120.00 s, 2 channels, 44100 Hz |
| The public page | **failed:** waited in vain: the title of the public page |
| The film on the first page | trailer_s.av1.mp4, 1920 x 1080, 6.0 s of it in 6 s, 0 of 533 pictures lost  |

**3 faults on the page:**

- `shaders: error: THREE.WebGLRenderer: A WebGL context could not be created. Reason:  WebGL disabled, see about:support for why`
- `shaders: error: THREE.WebGLRenderer: THREE.WebGLRenderer: Error creating WebGL context.`
- `shaders: error: Error: THREE.WebGLRenderer: Error creating WebGL context.`

![windows-firefox_title.jpg](windows-firefox_title.jpg)
![windows-firefox_maps.jpg](windows-firefox_maps.jpg)
![windows-firefox_failed_battle.jpg](windows-firefox_failed_battle.jpg)
![windows-firefox_failed_shaders.jpg](windows-firefox_failed_shaders.jpg)
![windows-firefox_failed_public page.jpg](windows-firefox_failed_public page.jpg)
![windows-firefox_site.jpg](windows-firefox_site.jpg)
![windows-firefox_trailer.jpg](windows-firefox_trailer.jpg)

## Edge 159.0.4402.55 on Windows, started from the source with `npm run dev`

AMD EPYC 7763 64-Core Processor                , 4 cores, 16 GB, win32 10.0.26100. Drawn by: ANGLE (Microsoft, Microsoft Basic Render Driver (0x0000008C) Direct3D11 vs_5_0 ps_5_0, D3D11). Window 1020 x 581.

| What | Result |
|---|---|
| The title stands | after 2.3 s |
| A battle, begun with the mouse, quality as the game chose it | **failed:** waited in vain: something to click for next |

No fault on the page.


![windows-source_title.jpg](windows-source_title.jpg)
![windows-source_maps.jpg](windows-source_maps.jpg)
![windows-source_failed_battle.jpg](windows-source_failed_battle.jpg)

