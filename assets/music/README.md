# Pyrewake score library

Open **Audition music** in the Dev Menu (`?dev&music`) to listen, scrub and loop these six cues. The player loads the selected recording on demand. The composer-posted releases and their license links were checked on December 4, 2026.

| Track and composer | File | Suggested placement | Length | License |
|---|---|---|---|---|
| [Colossal Boss Battle Theme](https://opengameart.org/content/colossal-boss-battle-theme) by Matthew Pablo, released in the ZIP as “Blackmoor Colossus” | `blackmoor-colossus-loop.ogg` | The First Ember after the phase change. Massed choir, orchestral brass and heavy percussion. This is the composer's loop with vocals. | 1:58 | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| [The Final Battle](https://opengameart.org/content/the-final-battle) by skrjablin | `the-final-battle.ogg` | The Unburned or a CC0 alternative for The First Ember. Dramatic orchestral combat. The composer notes an audible pause at the repeat. | 2:26 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| [Col Legno](https://opengameart.org/content/col-legno) by Jan Schupke (Vehicle) | `col-legno.mp3` | A set-piece fight or a short escalation during the Hanged King's phase transition. An orchestral action cue. | 1:12 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| [Cathedral](https://opengameart.org/content/cathedral-0) by Umplix | `cathedral.mp3` | A quiet cutscene in the Waiting House or a somber post-fight scene. Organ and choir colors. | 1:12 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| [Cathedral in the forest (ambient loop)](https://opengameart.org/content/cathedral-in-the-forest-ambient-loop) by congusbongus | `cathedral-in-the-forest.ogg` | Hill Road or the approach to the Waiting House. Bells and sustained pads, delivered as a seamless loop. | 2:17 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| [EmptyCity: Background Music](https://opengameart.org/content/emptycity-background-music) by yd | `empty-city.ogg` | Burning Street passages between encounters, with enough space for footsteps and environmental effects. A dark loop written for exploring a ruined city. | 1:40 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |

CC0 permits copying, editing and distributing the five recordings in commercial games without attribution. The credits above are included as a courtesy. The Matthew Pablo track's CC BY 3.0 release permits commercial use and redistribution with attribution. The composer requests a name and website credit for games. If used, retain the track title, credit, source and license links in the shipped credits and note any further edits.

> “Colossal Boss Battle Theme” (“Blackmoor Colossus,” vocal loop) — Music by Matthew Pablo, [matthewpablo.com](https://www.matthewpablo.com/). [Source](https://opengameart.org/content/colossal-boss-battle-theme), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Level adjusted and encoded to Ogg Vorbis for Pyrewake.

The [composer's services page](https://www.matthewpablo.com/services/) gives the credit format. The license for this particular recording appears on the OpenGameArt release. The source pages give no assurance about automated Content ID matches, and playback on upload platforms was not checked.

## Audio and provenance

FFmpeg decoded all six files end to end. They are 44.1 kHz stereo. The author-supplied loop for “Blackmoor Colossus” is an Ogg Vorbis encode of `Colossal Boss Battle Theme/Blackmoor Colossus Loop.wav` from the ZIP, with −6.6 dB gain. “Cathedral” and “Col Legno” are 192 kbit/s MP3 encodes of their WAVs, using +3.3 and −4 dB gain respectively. These three edits brought the tracks to about −18 LUFS integrated. The other three are byte-for-byte copies, and no cue was rearranged. Source masters and page snapshots were also saved locally under `assets_src/music/score-sources/`.

| Local recording | Author's download | Integrated loudness | SHA-256 of local recording |
|---|---|---|---|
| `blackmoor-colossus-loop.ogg` | [ZIP](https://opengameart.org/sites/default/files/Colossal%20Boss%20Battle%20Theme_0.zip) | −18.0 LUFS | `0e1b5a233cf32d4ebf1bc5778811cc22a13d77e1de54117c5d57ac4479e7353d` |
| `the-final-battle.ogg` | [OGG](https://opengameart.org/sites/default/files/the_final_battle.ogg) | −13.8 LUFS | `401fa62b9ed9bb2eea5821bdbe245e3eb991a89ecd1509c3742f7b5393b0df1c` |
| `col-legno.mp3` | [WAV](https://opengameart.org/sites/default/files/Vehicle%20-%20OGA%20-%20Col%20Legno.wav) | −18.0 LUFS | `369d45ed6f7e3f836262f518400771cc7f10d17523d4ebf01f2f757d00689737` |
| `cathedral.mp3` | [WAV](https://opengameart.org/sites/default/files/cathedral.wav) | −18.0 LUFS | `948f24823c2f0c79086977c943d350dc4dad317e9164c569ee278f67fc4e963a` |
| `cathedral-in-the-forest.ogg` | [OGG](https://opengameart.org/sites/default/files/forest_2_0.ogg) | −14.0 LUFS | `b9e05a1fcd5869b63193515e2a9c1bd578906a78e628e307f19527d387262593` |
| `empty-city.ogg` | [OGG](https://opengameart.org/sites/default/files/EmptyCity.ogg) | −29.7 LUFS | `10cdeb8e7ede29f8afeedaec23f16297752a89aac36c37b06a0262b5190efaad` |
