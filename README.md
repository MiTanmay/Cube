# CUBE

An offline voice assistant that lives on a pendrive. Plug it into a Windows laptop, double-click one file and talk to it. After the first setup, listening, thinking and speaking all happen on the laptop, without internet.

![CUBE answering](docs/cube-01-overview.jpg)

## What it does

- **Talks hands-free.** It notices when you finish a sentence, and stops when you interrupt it.
- **Controls the laptop.** Opens, closes and switches apps, clicks buttons by name, changes the volume, takes screenshots and records the screen.
- **Plays music.** Finds songs in your own Spotify. While something plays, it only reacts to "Hey Cube".
- **Writes.** Drafts messages and emails, and puts Arduino sketches into the Arduino app. It asks before anything is sent.
- **Builds simple CAD parts.** "Make a plate 80 by 50 by 6 with four 6 mm holes" gives a 3D model with dimensions.
- **Wakes up in style.** Ask "Hey Cube, you up?" and its blocks lock together on the beat of a song from your Spotify.

| Start-up scene | CAD by voice |
|---|---|
| ![Blocks locking together](docs/cube-02-assembly.jpg) | ![A plate with four holes](docs/cube-03-cad.jpg) |

The pictures come from a test run of the interface.

## How it works

| Part | Uses |
|---|---|
| Hearing | Parakeet Unified 0.6B through sherpa-onnx |
| Wake word | A small sherpa-onnx keyword model |
| Brain | MiniCPM5-2B through llama.cpp |
| Voice | Supertonic 3 through sherpa-onnx |
| Hands | PowerShell and C#, using Windows UI Automation and media controls |
| Face | Three.js in a Microsoft Edge app window |
| CAD | replicad and OpenCascade, compiled to WebAssembly |

## Run it

You need Windows 10 or 11, Microsoft Edge, 8 GB of memory and about 3.5 GB of free space.

1. Download this repository to a pendrive or a folder.
2. Double-click `1 SETUP.bat` once, with internet. It downloads the AI models and the programs that run them.
3. Double-click `2 START CUBE.bat`.

Optional: `4 FASTER START.bat` keeps a copy of the big files on your own laptop, so it starts sooner. `3 AUTO START.bat` starts CUBE when the pendrive is plugged in.

Every spoken command is listed in [docs/COMMANDS.txt](docs/COMMANDS.txt).

## Privacy

- Sound is processed on the laptop. The log `voice-log.txt` holds the words it heard and said. It stays on the drive, and git ignores it.
- An optional online brain can be switched on with your own key. Then the text of your questions goes to that service. Never upload `online-key.txt`.

## Known limits

- It mishears some words, especially names and short commands.
- Speed depends on the laptop and on how fast the pendrive reads.
- Clicking and Spotify control depend on how those apps are built, so an update can break them.

## Folders

```
app/    start-up, speech, laptop control
ui/     the window, the cube, CAD
src/    readable source of the bundled files in ui/
docs/   commands and pictures
```

## Credits

Idea, design direction and testing: [Tanmay Kagwade](https://github.com/MiTanmay). The code was written with Claude, an AI assistant by Anthropic.

Other people's work, each under its own licence: llama.cpp (MIT), sherpa-onnx (Apache-2.0), Three.js (MIT), ONNX Runtime Web (MIT), vad-web (ISC), replicad (MIT) and OpenCascade.js (LGPL-2.1). Supertonic 3 is by Supertone, under the OpenRAIL-M licence, and the recorded lines in `app/hello` were made with it. MiniCPM5 and Parakeet are downloaded from their publishers and follow their own terms.

CUBE is a personal student project. It is not connected to any of these companies, or to Spotify or Microsoft.
