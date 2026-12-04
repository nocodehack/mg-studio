---
name: mg-brief
description: Turn an idea into a director's brief for a HyperFrames motion-graphics film: the film in one line, real brand assets, a beat grid (one idea per beat, timed to the voice or to a BPM), the look in numbers, then BRIEF.md + mg/project.json that a fresh build session can follow without asking anything. Use when the creator starts a new MG film, says "brief", "plan the video", or gives a product link or a reference video.
---

# mg-brief

The brief is what keeps the build from guessing. A fresh session must be able to build the whole film from BRIEF.md alone.

## 1. Ask (how much depends on the creator)
Ask once: "Do you want to decide everything, give me the main points, or let me decide?" Then ask only what that level needs, in one message:
- the film in one line, and who it's for
- the product URL, and an optional reference video ("a film whose style you like")
- the length, the format (16:9 / 9:16 / 1:1), voice (record / generate / none), music BPM
- the words: a script, or "write it for me". Spoken or on-screen words the creator gives are LOCKED: never reword them.

## 2. Real assets, never drawn from memory
- Product URL: `npx hyperframes capture <url>` (screenshots, logo, colours, fonts) into `assets/`. App screens, logos and numbers in the film come from here or from files the creator gives.
- Reference video: take a frame every 0.5 s, then write `STYLE.md` in numbers only (palette hex, type sizes, easing, average shot length, how things enter and leave). Copy the grammar, never the design or the words.
- Voice: if there is a voice file, `npx hyperframes transcribe` gives word times. Beats and key changes land on words. Without voice, use the BPM grid (1 bar = 4 beats).

## 3. The beat grid
One row per beat: time range, ONE idea ("you do X, Y visibly changes"), the words, what the main element turns into, the source (real asset / screen capture / drawn).
- One main object carries the film and keeps turning into the next thing. No slide-after-slide cuts.
- Frame 0 is a finished picture. Last 1.5 s holds.
- Show the grid to the creator and get an OK before anyone builds.

## 4. Write the files
- `BRIEF.md`: the prompt a fresh session builds from (example: `references/brief-example.md`): product in two lines, format, grid, real asset folders, the look in one paragraph, the text rules (few words, nothing under 40 px at 1080p), "do not render", the defect self-check, "write NOTES.md".
- `mg/project.json`: name, round 1, width, height, fps, duration, bpm, and `beats[]` with `id, name, start, end, idea, words [[time, word]], source, morph, status: "planned"`. MG Studio (`mg-review`) reads it.
- For two looks, write the same brief twice with one different LOOK paragraph each. The creator picks by eye in MG Studio.
