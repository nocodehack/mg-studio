<p align="center">
  <img src="docs/img/banner.png" alt="MG Studio: motion graphics with Claude Code. You direct, Claude animates." width="100%">
</p>

<p align="center">
  <b>Write one line. Get a finished motion graphics film, Apple keynote style, made by Claude Code on your own PC.</b><br>
  You fill a short brief, approve a storyboard, leave notes on the timeline. Claude does the animation. You stay the director.
</p>

<p align="center">
  <b><a href="#install">Install (2 minutes)</a></b> &nbsp;·&nbsp; <b><a href="https://guide.nocodehack.io/mg-studio/">Download page</a></b> &nbsp;·&nbsp; <b><a href="https://www.youtube.com/@nocodehack">Watch how it works</a></b>
</p>

<p align="center">
  <img src="docs/img/film.gif" width="720" alt="A 30 second launch film made in MG Studio"><br>
  <sub>This 30 second launch film was made in MG Studio: one brief, one storyboard, four rounds of notes. Rendered in 4K on a normal PC.</sub>
</p>

---

## Why it exists

Ask Claude for "a cool animation" and you get something cheap: fake logos, random icons, twenty ideas crammed into one prompt, and Claude telling you it looks great. MG Studio fixes the five mistakes behind that:

| The mistake | What MG Studio does instead |
|---|---|
| Claude can't see the picture in your head | You pick **reference films you like** and the exact seconds you like. Claude studies frame sheets of them before it plans anything. |
| One prompt for the whole video | The film is split into **beats, one idea each**. Claude builds them one at a time. |
| Fake content looks fake | **Your stuff**: your real logo, screenshots and colours go into the film. |
| Claude grades its own work | **You judge.** Approve, edit or rebuild each beat. Notes go on the exact second. |
| "Make it better" | Notes are pinned to the timeline, and **Rebuild this scene** touches only that scene. |

## How it works

<img src="docs/img/how.png" alt="Brief, Storyboard, Edit, Render, Schedule" width="100%">

### 1. Brief
Six cards: **the film** (one line, who it is for, your product link), **the look** (films you like, or one of hundreds of ready styles), **your stuff** (logo, screens, colours), **voice and words** (record, generate, or none; your script; captions; music; sound effects), **size and length** (16:9, 9:16, 1:1, fixed length or follow your script), and **Go**.

<img src="docs/img/brief.jpg" alt="The brief: six cards" width="100%">

### 2. Storyboard
Before Claude writes a single scene, MG Studio tells you which model will do it and what it will cost you. Then Claude plans the film as cards on a cork wall: what you see, what you hear, how it moves. Approve the ones you like, edit the text, redo a single card, add or delete beats, lock the ones you love.

<img src="docs/img/storyboard.jpg" alt="The storyboard: one card per beat" width="100%">

### 3. Edit
The film plays in the middle with a real timeline under it (picture, voice, music and SFX, notes). Drag over the part you don't like, type what to change, send your notes. Or ask Claude in the chat. **Rebuild this scene** and **Try another reference for this scene** redo one beat without touching the rest. Safe zone, 9:16 crop and phone size overlays, picture-in-picture, full screen, checks for broken frames and text that is too small, versions and undo.

<img src="docs/img/edit.jpg" alt="The editor: film, timeline, notes, chat" width="100%">

### 4. Render
A fast test draft first, then **Final render 4K**. Rendering happens on your PC with [HyperFrames](https://github.com/heygen-com/hyperframes) and costs **nothing** from your Claude limit. Need it vertical? **Make another size** re-lays out every scene. Editing elsewhere? The **hand-off pack** gives you a transparent overlay, the full sound mix, every sound as its own file, and captions, for CapCut, Premiere, DaVinci or Final Cut.

### 5. Schedule
A calendar for your finished films. Drag a video onto a day, tick your accounts (YouTube, TikTok, Instagram, X, LinkedIn, Facebook, Pinterest and more), write one caption or one per platform, and MG Studio schedules it through your own Blotato account. Drafts work without any account.

<img src="docs/img/schedule.jpg" alt="The schedule calendar" width="100%">

## You always know what it costs

MG Studio is free. The animation is done by **Claude Code** (a paid Claude plan; Pro works) or **Codex** (your ChatGPT plan). So the app is honest about your limits:

- **Usage** in the top bar: what each stage of this film used (storyboard, build, edits) as a share of your **weekly** and **5-hour** limits, on the plan you pick (Pro, Max 5x, Max 20x), plus time and API-equivalent dollars. Read from each job's own log, not guessed.
- **Before every job**: an estimate, and the model and effort it will run on. Change them per stage (for example Opus for the storyboard, Sonnet for small fixes), or switch the whole job to Codex.
- **Free fixes**: Edit text fixes a typo without Claude. Checks run on your PC. Renders never touch your limit.

<img src="docs/img/usage.jpg" alt="Usage per stage on your plan" width="100%">

## Install

**One line with Claude Code:** open Claude Code in any folder and paste:

```
Install MG Studio from https://github.com/nocodehack/mg-studio : clone it, check I have Node.js 22+ and Chrome, then start it and open http://127.0.0.1:4400
```

Or by hand:

**You need:** Windows 10 or 11 (macOS and Linux should work but are not tested yet), [Node.js 22+](https://nodejs.org), Google Chrome, and **one** AI engine:
- [Claude Code](https://docs.anthropic.com/en/docs/claude-code) on a paid Claude plan: `npm install -g @anthropic-ai/claude-code`, then run `claude` once and log in.
- or [Codex CLI](https://github.com/openai/codex) on a ChatGPT plan: `npm install -g @openai/codex`, then `codex login`.

**Then:**
1. Click **Code > Download ZIP** above (or `git clone https://github.com/nocodehack/mg-studio`) and unzip it anywhere.
2. Double-click **`Start MG Studio.cmd`** (macOS/Linux: `sh start.sh`). Your browser opens on `http://127.0.0.1:4400`.
3. Open **Tools > Setup check**. It lists what is missing (FFmpeg, the speech model, music) and the exact command or button to fix each one.

Your films are saved in a folder called `mg-studio` in your user folder. On the first run the app downloads the style library (a minute or two, in the background).

**Optional extras**, each with your own account and key, which never leaves your PC except to that service:
- **ElevenLabs**: generate the voice inside the brief.
- **Music**: automatic background music (one click in Setup check installs it).
- **Blotato**: schedule your films to social media from the calendar.
- **yt-dlp**: use a YouTube link as a reference film.

## Updates

The bell in the top right tells you when a new version is out. Updates come from GitHub, then the [website](https://guide.nocodehack.io/mg-studio/), then [GitLab](https://gitlab.com/nocodehack.io/mg-studio), and are **signed**: the app only installs a release whose signature matches the public key shipped with it, and keeps a backup of the old version.

## Languages

English, French, Spanish, Russian and Turkish (picker in the top bar).

## Styles and credits

The ready-made styles come from two public libraries of Claude motion graphics: [prompt-motion.com](https://prompt-motion.com) and [cliptalk.pro](https://www.cliptalk.pro/claude-motion-graphics). MG Studio does not ship their content: your copy fetches the list from those sites the first time it runs, and links every style back to its page and its creator. Each prompt and video belongs to the person who made it.

Rendering, captions, transcription and the player are [HyperFrames](https://github.com/heygen-com/hyperframes) by HeyGen.

## Privacy

Everything runs on your PC: your projects, renders and keys stay there. The only things sent out are what you ask for: your prompts to Claude or Codex, and your own requests to ElevenLabs, Blotato or the music service. **Report a bug** sends your message, the app version and a contact only if you type one, to the maker's inbox.

## FAQ

**Is it really free?** The app is. Claude Code or Codex need their usual paid plan, and MG Studio shows exactly how much of it each film uses.

**Do I need After Effects or any design skill?** No. You describe, pick references and leave notes. Claude writes the animation code, HyperFrames renders it.

**Can I use Codex without Claude at all?** Yes. Pick Codex in the job window once; Setup check then treats Claude as optional.

**Can I edit the film somewhere else?** Yes: the hand-off pack (transparent overlay, sound mix, separate sounds, captions) opens in CapCut, Premiere, DaVinci and Final Cut.

**Where do I report a bug?** The **Report a bug** tab at the bottom of the app, or [open an issue](https://github.com/nocodehack/mg-studio/issues).

## License

Apache 2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE). Made by [NoCodeHack](https://www.youtube.com/@nocodehack).
