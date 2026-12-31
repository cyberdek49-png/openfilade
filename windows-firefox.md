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
