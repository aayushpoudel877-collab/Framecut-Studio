# Caption Panel for Premiere Pro and After Effects

Seven panels that work in both apps on Windows:

- **Auto Edit** turns your clips or photos into a finished reel from 18 templates: it finds the best moments, cuts them to your song, and adds transitions, speed ramps, grade, sounds and captions.
- **Caption Panel** listens to your timeline and makes animated captions, word by word, in 44 styles. It understands Nepali, Hindi, English and about 95 other languages. You can paste your own script, change every colour, and put the words behind the person.
- **Transitions and Sounds** adds 42 transitions, each with a matching sound, and has 95 sound effects.
- **Effects** adds 72 effects: flashes, shakes, light leaks, VHS, grain, snow and frames, plus 21 movements that slide, pop, spin or float a single clip or logo.
- **Animated Graphics** adds 67 graphics you type your own words and numbers into: graphs that rise, fall or move up and down, counters, titles, lower thirds, arrows and pop-ups.
- **3D Carousel** turns your photos and videos into moving 3D cards, in 35 layouts.
- **Colour Grade** checks every frame of a clip, corrects each shot, and adds one of 14 looks.

Everything runs on your computer. There is no account and no limit. The internet is only needed for the install and for the first use of each speech model.

![The Caption Panel](docs/captions.png)
![Transitions and Sounds](docs/transitions.png)
![Auto Edit](docs/auto-edit.png)
![Effects](docs/effects.png)
![Animated Graphics](docs/graphics.png)
![3D Carousel](docs/carousel.png)
![Colour Grade](docs/grade.png)

> **Status:** tested outside Adobe, against stand-ins for both apps. It has not been run inside Premiere Pro or After Effects yet. Try it on a copy of a project first, and use Undo if something looks wrong.

## Install

You need Windows 10 or 11, and Premiere Pro or After Effects 2022 or newer.

1. On this page press **Code**, then **Download ZIP**. The repository is private, so sign in to GitHub first.
2. Right-click the ZIP and choose **Extract All**. Don't run the installer from inside the ZIP.
3. Close Premiere Pro and After Effects.
4. Open the extracted folder and double-click **Install.bat**. If Windows shows a blue warning, press **More info**, then **Run anyway**.
5. Wait for the green "Done" line. The first install can take a few minutes, because it downloads two free tools and the person finder.

The installer:

- copies the panels to `%APPDATA%\Adobe\CEP\extensions\com.captionpanel`
- installs the 22 caption fonts for your Windows user
- installs [ffmpeg](https://ffmpeg.org) and [uv](https://docs.astral.sh/uv/) if you don't have them
- downloads the person finder (176 MB), so that putting things behind a person works without internet
- turns on Adobe's `PlayerDebugMode` setting. Adobe apps normally load only panels signed for their store, and this setting allows others too. It applies to every panel, so only install panels you trust.

### Open it in Premiere Pro

1. Start Premiere Pro and open a project.
2. Choose **Window > Extensions**, then **Auto Edit**, **Caption Panel**, **Transitions and Sounds**, **Effects**, **Animated Graphics**, **3D Carousel** or **Colour Grade**. Newer versions may call the menu **Extensions (Legacy)**.
3. Drag the panel's tab next to your other panels to dock it.

### Open it in After Effects

1. Start After Effects and open a project.
2. Choose **Edit > Preferences > Scripting & Expressions** and turn on **Allow Scripts to Write Files and Access Network**.
3. For Nepali or Hindi text, choose **Edit > Preferences > Type**, set the text engine to **South Asian and Middle Eastern**, and restart. Without this the letters come out broken.
4. Choose **Window > Extensions**, then the panel you want.

## Make a reel with Auto Edit

1. Save your project first, so the panel knows where to keep its files.
2. Press **Add clips** and choose your videos and photos, or press **Use my timeline**.
3. Press **Add song** and choose a song you are allowed to use. Cuts land on its beat, and its biggest lift lands on the big moment of the template. Without a song the panel cuts to a steady beat and adds only sound effects.
4. Pick a template, and type a title if you want one.
5. Press **Make my edit** and watch the result in the panel. **Try another cut** picks different moments.
6. Press **Put on timeline**. You get a new sequence or composition where every shot, the text, the music, the sounds and the voice are separate. Your existing timelines are not touched.

The finished video is also saved as an MP4, in the `Auto-edit` folder next to your project.

| Type | Templates |
|---|---|
| Montage | Velocity, Smooth slow-mo, Beat sync, Attitude, Glow up, Soft cinematic, Mini vlog, Travel, Glitch hype, Memory rewind, Wedding film |
| Photos (3 or more) | Photo dump, Photo in a photo, Year recap |
| Talking | Bold business, High energy, Clean talk, Documentary talk |

Talking templates cut the pauses and fillers such as "um", zoom in on some cuts, and add captions. Set the language first, and check the captions before you post. To correct a word, delete the Captions clip and make new ones with the Caption Panel.

Slow motion looks best with footage filmed at 60 frames a second or more. The movement and colour are part of each shot, so to change them, make the edit again.

To use your own words, open **Use my own script** and paste it before you press **Make my edit**. The captions then use your exact spelling, and the pauses are still cut. Choose **Whole talk** under Length to keep everything. **Captions** can go behind the person here too.

## Make captions

1. Open your sequence or composition. Mute the music track, so that only the voice is heard.
2. Pick the language. For Nepali and Hindi keep the accuracy on **Best**. **Fast** is for English only.
3. Press **Listen to timeline**. The first time, it downloads the speech model you picked.
4. In **Words**, click a word to correct it. **Make key word** chooses the big word of a caption. **Roman letters** writes "yo" for "यो".
5. In **Styles**, pick a look. The colours are under the preview: a new colour keeps the glow, shine or 3D depth of the style, and the effect has a colour of its own. In **Adjust**, change the size, height, fonts, movement and layout.
6. Press **Add captions**.

| App | Add as | What you get |
|---|---|---|
| Premiere Pro | Styled clip | A see-through video on a track above your footage. It looks the same as the preview. To change it, delete it and add again. |
| Premiere Pro | Plain caption track | Premiere Pro's own captions, which you can edit but which have no style. |
| After Effects | Editable text layers | A composition with one text layer per word. Letter-by-letter movements become whole-word movements here, and Echo, Shine and Neon look simpler than the preview. |
| After Effects | Finished clip | The same see-through video as in Premiere Pro. |

Styled clips are saved in a `Captions` folder next to your project. Keep that folder with the project. A minute of vertical video takes roughly 400 MB.

### Use your own script

1. In **Words**, open **Use my own script** and paste what is said, in the same order.
2. Press **Put my script on the voice**. The panel listens, matches your words to the ones it hears, and places the rest using the pauses.

Your spelling is kept, in Nepali letters or Roman ones. To skip the speech model, set the accuracy to **Do not listen, use my script and the pauses**. That needs no download, but words inside a long sentence land less exactly. If the message says few words were matched, check that the script follows what is really said.

**Open .srt** brings in a subtitle file you already have, and **Save .srt** writes one.

### Put captions behind the person

In **Adjust**, set **Depth** to **Key word behind the person** or **All words behind the person**, and add the captions as a finished clip. The words move up to head height, unless you set a height yourself.

- **Key word** keeps the words above it in front of the person. Lines under it go behind too, so they never cover the face. Styles in **Follow** always go behind completely.
- It is the slowest part. On a laptop with built-in graphics, expect several times the length of the captions.
- Clips that move, zoom, turn or play faster are followed. In After Effects, 3D layers are read as flat, and layers with time remapping are skipped.
- People inside nested sequences or pre-compositions are not found. Add the captions inside the nested one.
- If you move, scale or cut the footage afterwards, add the captions again, because the cut-out follows the old position.
- If nobody is found, the captions are added in front and the panel tells you why.
- It works best with one clear person. Fine hair and fast hands can show a rough edge.

## Add transitions

1. Put the playhead near a cut. In Premiere Pro the two clips must touch on the same track. In After Effects one layer must end where the next one starts.
2. Hover over a transition to see it move. Click it to see it large and hear its sound.
3. Set the length, colours and sound.
4. Choose **Cut nearest the playhead** or **Every cut**, then press **Add transition**.

**Camera** transitions move the footage. In Premiere Pro they add Motion keyframes to the two clips, and they skip clips that already have some. In After Effects they add an adjustment layer. All the others put a short see-through clip over the cut.

Clips shorter than the transition are skipped, and the panel tells you how many.

## Add sounds

Open the **Sounds** tab, press **Play** to listen, and **Add at playhead** to use one. Sounds go on a free audio track, so your voice track is not touched.

## Add effects

1. Put the playhead where the effect should start.
2. Pick an effect, and set its length, strength, colours and sound.
3. Press **Add at playhead**.

**Movement** effects add Motion keyframes in Premiere Pro, and an adjustment layer in After Effects. **App effects** use the app's own effect. In Premiere Pro they go on the whole clip.

**Clip in**, **Clip out** and **Clip moving** move one clip over the others, such as a logo or a photo. In After Effects they move the selected layer. In Premiere Pro they move the top clip at the playhead. For an exit, put the playhead where it should start leaving. One clip can have both an entrance and an exit.

Strobe, police light and lightning effects flash quickly. Warn viewers, because flashing can trigger seizures in people with photosensitive epilepsy.

## Add animated graphics

1. Put the playhead where the graphic should start.
2. Pick one, then type your own text and numbers under the preview. Graphs and lists take one item per line, such as `Jan 20`.
3. Set the length, size, place, colours and font, then press **Add at playhead**.

Numbers are written the way you type them: `Rs. 1,25,000` counts up with the same commas, and Nepali digits stay Nepali. To change a graphic later, delete it and add it again. The clips are saved in a `Graphics` folder next to your project.

### Put it behind the person

Tick **Behind the person** before you press **Add at playhead**. It is in **Animated Graphics** and **Effects**. In **3D Carousel** set **Person** to **Cards stay behind them**. The person is cut out for you, the background stays see-through, and nothing has to be masked by hand.

Graphs, titles and carousels move up by themselves, so that they look out from behind the head. If you set **Down** yourself, your height is kept. The notes under "Put captions behind the person" apply here too. In **Effects** the tick box is hidden for effects that change the clip itself.

A carousel with **Background** set to a colour replaces the room behind the person.

## Make a 3D carousel

1. Press **Choose photos and videos** and pick up to 50. Until then the panel shows coloured cards.
2. Pick a layout. Set the speed, camera, card shape and material: photo only, white frame, glass, gold or silver.
3. Leave the background see-through to put it over footage, or choose a colour.
4. Press **Add at playhead**.

Videos play inside their cards without sound, and start again if they are shorter than the carousel.

### Put a person in the middle of the ring

1. Put the playhead over a clip with one person in it.
2. Pick a layout from **Rings** or **Spirals**, such as **Classic ring** or **Wide orbit**.
3. Set **Person** to **Cards go around them**. The preview shows a grey figure where the person will be.
4. Press **Add at playhead**.

The far cards pass behind the person and the near cards pass in front. The ring is made as wide as the person, sits under the chin so that the face stays clear, and follows the person if they move. **Zoom** makes the ring wider, and **Tilt** shows it more from above. Spirals pass in front of the face at times. **Inside the ring**, **Rolling wheel**, **Double spiral** and the layouts outside these two groups can only stay behind the person.

## Grade colours

1. Put the playhead on a clip, or choose **Every clip**.
2. Press **Check only** to see your own footage in every look. Drag the slider under the preview to compare before and after.
3. Pick a look and its strength, then press **Grade**.

The panel corrects white balance, brightness, contrast and colour strength for each shot, and watches faces while it does. It uses one correction per shot, because a new one for every frame would flicker.

The graded clip goes directly above the original and follows its position, size and rotation. Delete it to go back. Effects, masks and opacity on the original are not copied. Grade before you add transitions and effects, so that they apply to the graded picture. Photos and clips with changed speed are skipped.

## If something goes wrong

| Problem | Try this |
|---|---|
| The panel is not in the menu | Restart the app. Then run Install.bat again. If it is still missing, copy the folder `%APPDATA%\Adobe\CEP\extensions\com.captionpanel` into `C:\Program Files (x86)\Common Files\Adobe\CEP\extensions`. |
| "ffmpeg was not found" or "uv was not found" | Run Install.bat again. |
| "It is in front, because the person could not be found" | The message ends with the reason. Put the playhead over a clip with a person in it. If the person finder is missing, run Install.bat again with internet. |
| "No sound found" | Unmute the voice track. |
| "The sound is inside nested or offline clips" | Open the nested sequence and make the captions there, or relink the missing files. |
| Nepali words are wrong | Use **Best**, set the language to Nepali, and correct the rest in **Words**. |
| Nepali letters look broken in After Effects | See step 3 under "Open it in After Effects". |
| After Effects uses the wrong font | Restart After Effects after installing. |
| The captions have dark or white edges in Premiere Pro | Right-click the clip in the Project panel, choose **Modify > Interpret Footage**, and set the alpha to straight. |

To update, download the ZIP again and run Install.bat. To remove the panels, delete the folder `%APPDATA%\Adobe\CEP\extensions\com.captionpanel`.

## Good to know

- Adobe plans to turn off this type of panel by default in December 2028. Before then it will need a rewrite as a UXP plugin.
- Speed ramps are only in Auto Edit, because Premiere Pro does not let panels change time remapping on your own clips.
- No music is included. Use songs you have a licence for, or add a trending sound in the app when you post.
- The colour grade is automatic. It is a good start, but a difficult scene can still need your own corrections.

## Licences

The fonts are open source (SIL OFL or Apache 2.0), with each licence in `fonts/`. The sounds are CC0, which means free for any use. Their sources are in [sounds/CREDITS.md](sounds/CREDITS.md). The person finder is [U-2-Net](https://github.com/xuebinqin/U-2-Net) (Apache 2.0), downloaded from the [rembg](https://github.com/danielgatis/rembg) project.

## For developers

```
node test/check.js                                   # logic, data and host scripts
npx electron test/shell.js PPRO video.mp4 out        # Caption Panel outside Adobe (or AEFT)
npx electron test/shell.js PPRO video.mp4 out fx.html # or effects.html, graphics.html, carousel.html, grade.html, auto.html
```

Open `test/gallery.html`, `test/transitions.html`, `test/effects.html` and `test/graphics.html` (`?g`, `?c` or `?s`) in a browser to see everything at once. They need a local web server, for example `npx serve`.
