# Sounds

The studio's sound effects. Every one is cut from a real recording on
[Freesound](https://freesound.org), published under
[Creative Commons 0](https://creativecommons.org/publicdomain/zero/1.0/):
free to use, including commercially, with no credit required. The licence on
each page below was checked on 22 December 2026.

| Files                                             | Recording                                                                                           | By              |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------- | --------------- |
| `tap`                                             | [Button Click](https://freesound.org/people/DeWildAshDev/sounds/858919/)                            | DeWildAshDev    |
| `switch`                                          | [Light Switch Click On and Off](https://freesound.org/people/SomeoneCool15/sounds/423512/)          | SomeoneCool15   |
| `paper-1`                                         | [Single Page Turn](https://freesound.org/people/esperantist/sounds/885858/)                         | esperantist     |
| `paper-2`                                         | [page turn sound effect](https://freesound.org/people/stumpbutt/sounds/431871/)                     | stumpbutt       |
| `paper-3`                                         | [turn_paper_sheet](https://freesound.org/people/vibe_crc/sounds/59879/)                             | vibe_crc        |
| `hologram`                                        | [pling, a wine glass](https://freesound.org/people/Leonardmedia.nl/sounds/627794/)                  | Leonardmedia.nl |
| `lamp-on`, `lamp-off`                             | [lamp click_on_off](https://freesound.org/people/simosco/sounds/235540/)                            | simosco         |
| `tv-on`, `tv-off`                                 | [On/Off Button, a CRT television](https://freesound.org/people/Fission9/sounds/693859/)             | Fission9        |
| `tv-warm`, `tv-static`                            | [vintage TV static noise](https://freesound.org/people/oliwoli/sounds/633174/)                      | oliwoli         |
| `cartridge-lift`, `cartridge-in`, `cartridge-out` | [Putting & pulling cartridges from Famicom](https://freesound.org/people/Huminaatio/sounds/159342/) | Huminaatio      |
| `disc-in`, `disc-out`                             | [cd tray opens closed & cd spins up](https://freesound.org/people/thefirecrowd/sounds/203108/)      | thefirecrowd    |
| `disc-seat`, `disc-down`                          | [disc from case to cd player and press play_2](https://freesound.org/people/lartti/sounds/505382/)  | lartti          |
| `disc-spin`                                       | [Discman motors start/stop/seek and open/close](https://freesound.org/people/unfa/sounds/211406/)   | unfa            |
| `mug-up`                                          | [Ceramic_Mug_Cup](https://freesound.org/people/Jamitch2/sounds/344704/)                             | Jamitch2        |
| `mug-down`                                        | [Cup set Down](https://freesound.org/people/aldenroth2/sounds/272022/)                              | aldenroth2      |
| `sip`                                             | [Drinking water from a glass](https://freesound.org/people/seenms/sounds/422263/)                   | seenms          |
| `thunder-1`                                       | [Distant Thunder 2](https://freesound.org/people/Fission9/sounds/581123/)                           | Fission9        |
| `thunder-2`                                       | [Distant Thunder](https://freesound.org/people/sarson/sounds/195522/)                               | sarson          |
| `step-wood-1` to `step-wood-6`                    | [Shoe footsteps on Wood](https://freesound.org/people/Noted451/sounds/582202/)                      | Noted451        |
| `step-rug-1` to `step-rug-6`                      | [Footsteps Carpet](https://freesound.org/people/LewisEmmott5/sounds/732573/)                        | LewisEmmott5    |
| `rain`                                            | [Stereo Interior Rain on Window (loopable)](https://freesound.org/people/AderuMoro/sounds/845591/)  | AderuMoro       |

## Changing a sound

- **Louder, softer or later:** edit its entry in
  `src/components/console/sound-clips.ts`. `gain: 1.4` is louder, `gain: 0.7`
  is softer and `at` delays it.
- **Swapping one:** replace the MP3 with another of the same name, then update
  the table above.
- **Cutting a recording differently:** save the Freesound previews in a folder
  by number, such as `272022.mp3`, edit the times in
  `scripts/studio-sounds.mjs`, and run
  `node scripts/studio-sounds.mjs path/to/that/folder`.
