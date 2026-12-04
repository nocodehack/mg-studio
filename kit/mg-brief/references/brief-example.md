Make a 30-second launch film for Clipper, a free desktop app that turns one long video (a stream, a podcast) into up to ten finished vertical Shorts: it finds the best moments, reframes them to 9:16 with face tracking, and adds word-by-word captions. Audience: streamers and YouTubers who never have time to cut clips.

Build it as a HyperFrames project in ./film (use the HyperFrames skill): 1920x1080, 30 fps, exactly 30 s, on a 120 BPM beat grid (1 bar = 2 s). Every key change lands on a beat.

Real assets only. The app's real screens are in ./project/ui (PNG captures), its UI code in ./project/app (app2.html, top.css), its fonts in ./project/fonts. Copy what you use into ./film/assets. Use them for any app UI and for the Clipper mark; never redraw the app from memory.

One main object carries the whole film and keeps turning into the next thing. No slide-after-slide cuts.
1. 0-4 s: a 2-hour stream: a long timeline bar, the timecode racing. Text: "2 hours of stream."
2. 4-8 s: the bar folds into Clipper's link field; a link is pasted, the button is pressed. Text: "Paste one link."
3. 8-14 s: the field becomes a waveform; Clipper marks the moments people replay. Text: "It finds the moments."
4. 14-18 s: one moment lifts out and the crop snaps to 9:16 around the face. Text: "Your face stays in frame."
5. 18-22 s: captions land word by word, on the beat. Text: "Captions, word by word."
6. 22-26 s: the one Short multiplies into ten. Text: "Ten Shorts. Ready to post."
7. 26-30 s: they collapse into the Clipper mark. Text: "Clipper. Free on your desktop." Hold the last 1.5 s.

Look: keynote dark. Near-black ground; the app's screens lit like product shots with soft depth; one accent colour from the product UI; calm, slow camera; generous empty space.

Text: few words, large and crisp; nothing under 40 px. Frame 0 is already a finished picture.
Sound: silent for now (music is added later), but keep the 120 BPM grid.

When done: run `npx hyperframes lint` and `npx hyperframes check` and fix what they flag. Take one snapshot sheet (a frame every second) and look at it once as if someone else made it; fix only defects: broken or empty frames, tiny or clipped text, holds over 1.5 s with nothing moving. Do not render a video. Write ./film/NOTES.md: what each beat shows, which assets it uses, and anything you could not do.
Do not open any browser window or preview on screen; never run "hyperframes preview" or a dev server. Do not ask questions.
