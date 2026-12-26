# Caption Panel for Premiere Pro and After Effects

Ten panels that work in both apps on Windows:

- **Reel Editor** turns a raw talking video and its transcript into a finished reel, in ten styles: big words behind the head, cards, counters, icons, your pictures, zooms, music, sound effects and a last card with your contact details.
- **Auto Edit** turns your clips or photos into a finished reel from 18 templates: it finds the best moments, cuts them to your song, and adds transitions, speed ramps, grade, sounds and captions.
- **Caption Panel** listens to your timeline and makes animated captions, word by word, in 44 styles. It understands Nepali, Hindi, English and about 95 other languages. You can paste your own script, change every colour, add emoji, and put the words behind the person.
- **Transitions and Sounds** adds 42 transitions, each with a matching sound, and has 95 sound effects.
- **Effects** adds 72 effects: flashes, shakes, light leaks, VHS, grain, snow and frames, plus 21 movements that slide, pop, spin or float a single clip or logo. In After Effects it also has 22 animations that move your text letter by letter.
- **Animated Graphics** adds 67 graphics you type your own words and numbers into: graphs that rise, fall or move up and down, counters, titles, lower thirds, arrows and pop-ups.
- **3D Carousel** turns your photos and videos into moving 3D cards, in 53 layouts.
- **Auto Cutout** cuts out a person, pet or product in one click and has 70 looks: new backgrounds, outlines, clones, freeze frames, holograms and burns.
- **Glass and Shapes** puts one of 56 looks on a shape you draw: liquid glass, frosted glass, neon borders, gold, magnifiers, blurs and picture frames.
- **Colour Grade** checks every frame of a clip, corrects each shot, and adds one of 14 looks.

The buttons at the top of every panel open the other nine.

Everything runs on your computer. There is no account, no limit and no AI assistant: rules in the code choose the cuts, words, graphics and sounds. Two jobs use a small model on your PC. One finds the person in a picture, and you can switch **Behind the person** off. The other listens to speech, and you can use **Fit my script to the voice, no AI** instead. The internet is only needed for the install, for a speech model you did not download then, and for the first use of the pet and product finder (44 MB).

![Reel Editor](docs/reel.png)
![The Caption Panel](docs/captions.png)
![Transitions and Sounds](docs/transitions.png)
![Auto Edit](docs/auto-edit.png)
![Effects](docs/effects.png)
![Text animations in After Effects](docs/text.png)
![Animated Graphics](docs/graphics.png)
![3D Carousel](docs/carousel.png)
![Auto Cutout](docs/cutout.png)
![Glass and Shapes](docs/shapes.png)
![Colour Grade](docs/grade.png)

> **Status:** tested outside Adobe, against stand-ins for both apps. It has not been run inside Premiere Pro or After Effects yet. Try it on a copy of a project first, and use Undo if something looks wrong.

## Install

You need Windows 10 or 11, and Premiere Pro or After Effects 2022 or newer.

1. On this page press **Code**, then **Download ZIP**. The repository is private, so sign in to GitHub first.
2. Right-click the ZIP and choose **Extract All**. Don't run the installer from inside the ZIP.
3. Close Premiere Pro and After Effects.
4. Open the extracted folder and double-click **Install.bat**. If Windows shows a blue warning, press **More info**, then **Run anyway**.
5. Wait a few minutes. The first install downloads two free tools, the person finder and the script fitter.
6. At the end it asks if you want a speech model now. Type `1` for Nepali, or press **Enter** to skip it. If you skip it, the panel downloads one the first time you make captions without a script.
7. When you see the green "Done" line, press any key to close the window.

The installer:

- copies the panels to `%APPDATA%\Adobe\CEP\extensions\com.captionpanel`
- installs the 26 caption fonts for your Windows user
- installs [ffmpeg](https://ffmpeg.org) and [uv](https://docs.astral.sh/uv/) if you don't have them
- downloads the person finder and the script fitter (about 200 MB together), so that both work without internet
- downloads a speech model if you ask for one (0.5 to 1.6 GB), so that captions work without internet too
- turns on Adobe's `PlayerDebugMode` setting. Adobe apps normally load only panels signed for their store, and this setting allows others too. It applies to every panel, so only install panels you trust.

### Open it in Premiere Pro

1. Start Premiere Pro and open a project.
2. Choose **Window > Extensions**, then the panel you want. Newer versions may call the menu **Extensions (Legacy)**.
3. Drag the panel's tab next to your other panels to dock it.

### Open it in After Effects

1. Start After Effects and open a project.
2. Choose **Edit > Preferences > Scripting & Expressions** and turn on **Allow Scripts to Write Files and Access Network**.
3. For Nepali or Hindi text, choose **Edit > Preferences > Type**, set the text engine to **South Asian and Middle Eastern**, and restart. Without this the letters come out broken.
4. Choose **Window > Extensions**, then the panel you want.

## Find a look quickly

Eight of the panels have a row of buttons above their looks. The Reel Editor and Colour Grade don't need one.

- Press the star next to a look's name to keep it in **Favourites**.
- **Recent** has the last 12 looks you used. It appears after the first one.
- **Play all** plays every preview at once.
- **Search** finds a look by its name.

## Make a finished reel from a raw video and its transcript

This is the **Reel Editor**. It is made for one person talking to the camera.

1. Save your project first, so the panel knows where to keep its files.
2. Press **Add raw video**, or **Use my timeline**. Several files are joined in the order you choose them.
3. In **Transcript**, paste what is said, in the same order, or open a .txt, .srt or .vtt file. Put stars around a word to make it the big one: `this is *free*`.
4. In **Style**, pick one of the ten styles. You can change its colours under the preview.
5. In **Pictures and brand**, add pictures and videos to show, your logo and your contact details. You can leave all of this empty.
6. Press **Make the edit** and watch the result in the panel.
7. Press **Put on timeline**. You get a new sequence or composition where every shot, every word or graphic, the logo, the voice, the music and the sounds are clips of their own. Your existing timelines are not touched.

The finished video is also saved as an MP4, in the `Reel Editor` folder next to your project.

To check the edit before it is made, press **Plan the edit**. Every phrase is a row in **Plan**, where you can change its words, how they are shown and the graphic that comes with it. Click a time to see that phrase on your own video. Your choices stay when you pick another style.

This is what the panel does by itself:

- It cuts pauses and fillers such as "um", zooms in on some cuts, and keeps the face in place.
- It puts words on the chest, a big word behind the head, or a card over the full screen.
- It counts numbers up, and draws a line when something rises or falls.
- It builds a list when you name three or more things, and step cards for "first", "second" and "then".
- It shows an icon or app logo for words it knows, in Nepali and English.
- It shows your picture when its file name is said, so call it `malta.jpg` or `visa.png`. The others are spread over the video.
- It adds a button when you ask people to follow, comment, call or save.
- It grades the colours, adds music that gets quieter under the voice, and gives cuts, big words and cards their own sound.
- It ends with your name, contact lines and button, if you filled them in.

| Style | What it looks like |
|---|---|
| Teal and gold | Soft grey words with one big italic word, dials and charts |
| Orange tech | Capitals in a dark pill with the spoken word in orange, glass cards |
| Yellow retro | Thick yellow capitals, brush script and old computer windows |
| Clean white | Tiny captions and one tall white word |
| Neon alert | Glowing green words, red when something is wrong |
| Gold story | White serif words, app tiles and gold cards |
| Purple glow | One or two round words with a purple glow, counters and diagrams |
| Navy and sky | Navy and sky words with a white edge, made for education and office videos |
| Orange and sky glow | Two colours with a glow, small app tiles, logo and topic always on screen |
| Crimson travel | Tall crimson capitals, with pictures of the places you name behind the person |

Good to know:

- The transcript has to match what is said, in the same order. If the message says few words were matched, check that first.
- If one word comes a little early or late, move its clip on the timeline.
- The movement and colour are part of each shot, so to change them, make the edit again.
- On a laptop with built-in graphics, a 47-second video took about 3 minutes to make.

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
| Premiere Pro | Styled clip | A see-through video on a track above your footage. It looks the same as the preview. **Change clip** opens it again. |
| Premiere Pro | Plain caption track | Premiere Pro's own captions, which you can edit but which have no style. |
| After Effects | Editable text layers | A composition with one text layer per word. Letter-by-letter movements become whole-word movements here, and Echo, Shine and Neon look simpler than the preview. |
| After Effects | Finished clip | The same see-through video as in Premiere Pro. |

Styled clips are saved in a `Captions` folder next to your project. Keep that folder with the project. A minute of vertical video takes roughly 400 MB.

### Use your own script

1. In **Words**, open **Use my own script** and paste what is said, in the same order.
2. Press **Put my script on the voice**. The panel listens, matches your words to the ones it hears, and places the rest using the pauses.

Your spelling is kept, in Nepali letters or Roman ones. To skip the speech model, set the accuracy to **Fit my script to the voice, no AI**. A plain computer voice reads your script, and the panel lines the two recordings up by their sound. In a test with seven English videos, 95 of 100 words landed within 0.3 seconds of where a speech model heard them. Nepali could not be measured, so check those captions. If the message says few words were matched, check that the script follows what is really said.

**Open .srt** brings in a subtitle file you already have, and **Save .srt** writes one.

### Add emoji

In **Adjust**, set **Emoji** to **Above the words** or **Under the words**. The panel then picks an emoji for the words it knows, in English and Nepali, and never the same one twice in a row.

To choose one yourself, type it after a word, in **Words** or in your script: `save money 💰`. Emoji in your script also work in **Auto Edit**. The Reel Editor leaves them out, because it has its own icons.

In After Effects, emoji are only in the finished clip. The editable text layers don't have them.

### Put captions behind the person

In **Adjust**, set **Depth** to **Key word behind the person** or **All words behind the person**, and add the captions as a finished clip. The words move up to head height, unless you set a height yourself.

- **Key word** keeps the words above it in front of the person. Lines under it go behind too, so they never cover the face. Styles in **Follow** always go behind completely.
- It is the slowest part. On a laptop with built-in graphics, expect several times the length of the captions.
- Clips that move, zoom, turn or play faster are followed. In After Effects, 3D layers are read as flat, and layers with time remapping are skipped.
- People inside nested sequences or pre-compositions are not found. Add the captions inside the nested one.
- If you move, scale or cut the footage afterwards, open the captions with **Change clip** and press **Update clip**, because the cut-out follows the old position.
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

### Animate text letter by letter (After Effects)

1. Select one or more text layers. If nothing is selected, the panel takes the top text layer at the playhead.
2. Put the playhead where the text should start moving.
3. Open **Effects**, press **Text**, and pick one of the 22 animations, such as **Typewriter**, **Words rise**, **Blur to sharp** or **Wave**.
4. Choose **Comes in** or **Goes out**, and whether it moves by **Letters**, **Words** or **Lines**. Then press **Add at playhead**.

One text can have an animation that comes in, one that goes out and one that repeats. A new one of the same kind takes the place of the old one. They are normal After Effects text animators, so you can change their settings on the layer. **Take text animation off** removes the ones from this panel and leaves your own.

Nepali and Hindi text moves word by word, because the joined letters would come apart. Premiere Pro does not let panels animate the letters of its titles, so use the titles in **Animated Graphics** there.

## Add animated graphics

1. Put the playhead where the graphic should start.
2. Pick one, then type your own text and numbers under the preview. Graphs and lists take one item per line, such as `Jan 20`.
3. Set the length, size, place, colours and font, then press **Add at playhead**.

Numbers are written the way you type them: `Rs. 1,25,000` counts up with the same commas, and Nepali digits stay Nepali. The clips are saved in a `Graphics` folder next to your project.

### Use templates you already have

Above the graphics, press **Choose a .mogrt file** in Premiere Pro or **Choose an .aep file** in After Effects. The template goes on the timeline at the playhead, on a free track above your footage.

- In Premiere Pro, select it and change its words and colours in **Properties**, or in **Essential Graphics > Edit** in older versions.
- In After Effects, the panel adds the main composition of the project. Double-click its layer to open it.

### Put it behind the person

Tick **Behind the person** before you press **Add at playhead**. It is in **Animated Graphics**, **Effects** and **Glass and Shapes**. In **3D Carousel** set **Person** to **Cards stay behind them**. The person is cut out for you, the background stays see-through, and nothing has to be masked by hand.

Graphs, titles and carousels move up by themselves, so that they look out from behind the head. If you set **Down** yourself, your height is kept. The notes under "Put captions behind the person" apply here too. In **Effects** the tick box is hidden for effects that change the clip itself.

A carousel with **Background** set to a colour replaces the room behind the person.

## Make a 3D carousel

1. Press **Choose photos and videos** and pick up to 50. Until then the panel shows coloured cards.
2. Pick a layout. Set the speed, camera and card shape. **Cards** can be the photo only, or have a frame in your colour, glass, gold or silver.
3. Under the preview, set the corners, curve, thickness, shine, side light and focus blur of the cards.
4. Leave the background see-through to put it over footage, or choose a colour.
5. Press **Add at playhead**.

Videos play inside their cards without sound, and start again if they are shorter than the carousel. In the list of your files, **Starts at** sets the second a video starts from.

### Put a person in the middle of the ring

1. Put the playhead over a clip with one person in it.
2. Pick one of these: Classic ring, Tight ring, Wide orbit, Tilted orbit, Saturn, Wavy ring, Turning cube, Close orbit, Crown, Two rings, Spiral stairs, Tall spiral or Wide spiral.
3. Set **Person** to **Cards go around them**. The preview shows a grey figure where the person will be.
4. Press **Add at playhead**.

The far cards pass behind the person and the near cards pass in front. The ring is made as wide as the person, sits under the chin so that the face stays clear, and follows the person if they move. **Zoom** makes the ring wider, and **Tilt** shows it more from above. Spirals pass in front of the face at times. **Two rings** needs a person you can see down to the knees, because its lower ring is around the legs. With the other layouts, the cards can only stay behind the person.

## Cut out a person, pet or product

1. Put the playhead on the clip, and press **My frame** to see your own picture in the preview and in every look.
2. Pick a look. Its settings and colours are under the preview.
3. Choose **Person** or **Pet or product**, and which part to do: this clip, from the playhead, or the whole video.
4. Press **Cut out**.

| Group | What it does |
|---|---|
| Background | Removes the background, blurs it, takes out its colour, or puts a colour, your own picture or a moving pattern there |
| Outline | A sticker edge, neon, fire, torn paper, scribbles or a shadow around the body |
| Person | Echo trail, clones, freeze frame, hologram, gold, comic, burn in and burn away |
| Next clip | The person from the next clip slides, pops, zooms or swings in just before the cut |

You get a see-through clip above your own. Keep your clip where it is, unless the look is **Remove background**: that one switches your clip off, so that you can put any background below.

- Things the person holds or sits on, such as a chair, can be cut out with them.
- **Pet or product** works best with one clear subject. If several animals move around, it can miss some of them.
- **Freeze frame** stops the picture and lets the sound go on.
- **Blur the person** and **Pixelate the person** can miss a frame. If you use them to hide someone, look at every frame before you post.

## Put glass and other looks on your shapes

In After Effects:

1. Draw a rectangle, a circle or any other shape, or type a text, and leave that layer selected.
2. Open **Glass and Shapes** and pick a look.
3. Press **Put on my shape**.

The look is built from After Effects' own effects, on layers you can edit. Move, resize or animate your shape and the look follows. You can select several shapes at once. **Remove look** gives you your plain shape back. If nothing is selected, the panel adds a shape for you.

In Premiere Pro, panels cannot read a shape you drew there. Draw it in the panel instead: drag in the preview to place it, and drag its edge to resize it. **Add at playhead** makes a see-through clip from the picture under it. If you change that picture, open the clip with **Change clip** and press **Update clip**.

| Group | Looks |
|---|---|
| Glass | Liquid, clear, frosted, dark, coloured, gradient, rainbow edge, ribbed, water, ice, pixel, bubble |
| Border | Neon, running light, draw on, rainbow line, dashes, electric, hand drawn, corner marks and more |
| Card | Moving gradient, glow, soft 3D, clay, gold, silver, hologram, sticker, paper, highlighter and more |
| Lens | Magnifier, blur, pixels, black bar, spotlight, X-ray, night vision, old film, glitch, pencil sketch and more |
| Picture | Your picture or video inside the shape, with or without a frame |

- For the smoothest glass in After Effects, set the project to 16 bits per channel in **File > Project Settings > Color**.
- If you hide a face or a number plate with **Blur area**, **Pixel area** or **Black bar**, look at every frame before you post.

## Change a clip later

Clips from Captions, Transitions, Effects, Animated Graphics, 3D Carousel and Auto Cutout can be opened again, with all their words, colours and settings. In Premiere Pro this also works for Glass and Shapes. In After Effects those looks stay on your shape and are changed there.

1. Put the playhead on the clip, or select it.
2. Open the panel that made it and press **Change clip**.
3. Change what you like, then press **Update clip**. The new clip takes the place of the old one, so your cuts, position and keyframes stay.
4. Press **Stop changing** when you are done. The panel goes back to what you had open before.

- A transition that is on every cut changes on every cut. If you copied a clip on the timeline, the copies change too. To change only one, add it as a new clip.
- The sound that came with the clip stays as it is.
- The settings are in a small `.json` file beside each clip, with the same name. Keep the two together. Clips made before this version do not have one.
- The old video files stay in the folder. Delete them when the project is finished, if you need the space.

## Grade colours

1. Put the playhead on a clip, or choose **Every clip**.
2. Press **Check only** to see your own footage in every look. Drag the slider under the preview to compare before and after.
3. Pick a look and its strength, then press **Grade**.

The panel corrects white balance, brightness, contrast and colour strength for each shot, and watches faces while it does. It uses one correction per shot, because a new one for every frame would flicker.

The graded clip goes directly above the original and follows its position, size and rotation. Delete it to go back. Effects, masks and opacity on the original are not copied. Grade before you add transitions and effects, so that they apply to the graded picture. Photos and clips with changed speed are skipped.

## If something goes wrong

When a message is red, press **Copy details** beside it and paste the text where you ask for help. It has the version, the app, the message and the place in the code. It is only copied, never sent, and your Windows user name is left out.

| Problem | Try this |
|---|---|
| The panel is not in the menu | Restart the app. Then run Install.bat again. If it is still missing, copy the folder `%APPDATA%\Adobe\CEP\extensions\com.captionpanel` into `C:\Program Files (x86)\Common Files\Adobe\CEP\extensions`. |
| "ffmpeg was not found" or "uv was not found" | Run Install.bat again. |
| "It is in front, because the person could not be found" | The message ends with the reason. Put the playhead over a clip with a person in it. If the person finder is missing, run Install.bat again with internet. |
| "Few words were matched" | Check that the script follows what is really said, in the same order, and that no music is louder than the voice. |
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
- The Reel Editor comes with ten free music tracks. For other songs, use ones you have a licence for, or add a trending sound in the app when you post.
- The colour grade is automatic. It is a good start, but a difficult scene can still need your own corrections.

## Licences

The fonts are open source (SIL OFL or Apache 2.0), with each licence in `fonts/`. The sounds and the music are CC0, which means free for any use. Their sources are in [sounds/CREDITS.md](sounds/CREDITS.md) and [music/CREDITS.md](music/CREDITS.md). The icons are from [Lucide](https://lucide.dev) (ISC, see `LICENSE-lucide.txt`) and [Simple Icons](https://simpleicons.org) (CC0). App logos belong to their owners. The emoji come from the emoji font in Windows.

The installer downloads these, and they are not part of this repository: [Robust Video Matting](https://github.com/PeterL1n/RobustVideoMatting) (GPL-3.0) and [U-2-Net](https://github.com/xuebinqin/U-2-Net) (Apache 2.0, from the [rembg](https://github.com/danielgatis/rembg) project) find the person, and [eSpeak NG](https://github.com/espeak-ng/espeak-ng) (GPL-3.0) reads the script.

## For developers

```
node test/check.js                                    # logic, data and host scripts
node test/shapes-check.js                             # every shape look and cutout, built in a stand-in for After Effects
npx electron test/reel-check.js                       # every kind of moment in the ten Reel Editor styles
npx electron test/shell.js PPRO video.mp4 out         # Caption Panel outside Adobe (or AEFT)
npx electron test/shell.js PPRO video.mp4 out fx.html # or another page: reel, auto, effects, graphics, carousel, cutout, shapes, grade
```

Open `test/gallery.html`, `test/transitions.html`, `test/effects.html` and `test/graphics.html` (`?g`, `?c` or `?s`) in a browser to see everything at once. They need a local web server, for example `npx serve`.
