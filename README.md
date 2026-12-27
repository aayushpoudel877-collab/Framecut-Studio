# Framecut Studio

A standalone Windows x64 video editor built from [Caption Panel](https://github.com/aayushpoudel877-collab/caption-panel). This is an early preview.

**[Get Framecut-Setup.exe](https://github.com/aayushpoudel877-collab/Framecut-Studio/releases/latest/download/Framecut-Setup.exe)** · [Builds](https://github.com/aayushpoudel877-collab/Framecut-Studio/actions/workflows/studio.yml) · [Original Adobe panel guide](Adobe-panel.md)

Sign into GitHub with access to this private repository on the target Windows computer. Download and run the unsigned installer. It installs for the current user and adds a desktop shortcut. Windows may show an unknown publisher warning. The old Install.bat is only for Adobe extensions. No Adobe subscription or Python installation is needed for the standalone editor.

## First cut

1. Import files, then click a thumbnail to append it or drag it to a lane. H.264/AAC MP4, PNG, JPEG and WAV are good starting formats. Playback depends on Chromium codec support.
2. Scrub the ruler, drag a clip to move it or pull an edge to trim. Select a clip to adjust its start time, duration, volume, speed, framing, colour or fade. Overlap two layers for a dissolve. A positive end zoom pushes in.
3. Open Caption Panel. Transcribe the audible mix, fit pasted words to speech pauses, or load an SRT. Choose an animated style and correct words individually. Drag a caption block on its own lane to adjust timing. Captions use absolute timeline times. Finish picture edits first.
4. Choose a frame shape, short-edge resolution and frame rate. Export MP4 encodes H.264 video with AAC when audio is present. Export uses the same canvas as preview and can take a long time, especially at 2160p.
5. Save as a .framecut project to resume later. Keep original files at their existing local drive paths. The project references media and does not copy it. Open only trusted projects.

**Keys** · Space plays and pauses, S splits the selected clip, arrows step one frame, Delete removes, Ctrl+Z/Y undo and redo, Ctrl+S saves as.

## Caption Panel integration

The desktop app uses the original captions.js, script.js, styles.js, render.js, bundled fonts and transcribe.py. The first automatic transcript downloads Python, faster-whisper and the selected model using uv. Choose tiny for a smaller download. Audio is processed on the target computer. SRT and script timing work without model downloads.

## Scope and testing

The standalone app does not implement every CapCut Pro feature. The original Premiere Pro and After Effects extensions are preserved separately. Adobe-only operations such as layered reel generation, 3D carousel, cutouts and host-specific effects have not been ported. There is no cloud collaboration, stock catalogue, motion tracking, stabilizer or general keyframe editor. Long projects with many simultaneous inputs can hit resource or Windows command-line limits. There is no automatic project recovery.

The Windows workflow runs unit checks, packages the app, launches the packaged editor on a GitHub runner, splits a generated video, checks all 44 caption presets and speech-pause analysis, adds a Nepali caption, renders it and probes the resulting audio, video and duration before release. It does not validate model accuracy or run the installer on your computer.

## Development

Use Node 22, npm and uv on Windows. Run npm install, copy uv.exe into studio/ for packaging, then npm test and npm run dist. Use npm start to develop. See .github/workflows/studio.yml for the release build. Review the bundled FFmpeg, uv and font redistribution terms before public distribution.
