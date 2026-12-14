# @g/audio

Game sound on Babylon's `AudioEngineV2` (iss-9jynndh). View-side only: sim code never plays sound.

## Use

```ts
import { createGameSound, createMusic } from "@g/audio";

const sound = await createGameSound(); // undefined without Web Audio: play on in silence
const music = sound && (await createMusic(sound.engine, assets.url("theme.mp3"))); // undefined if it can't load
if (sound && music) sound.whenUnlocked(() => music.play());

// in the start button's click or key handler: browsers allow sound only after one
void sound?.unlock();
// every frame: suspends all sound while paused, resumes after (cheap when nothing changed)
sound?.setRunning(started && !paused);
```

- **`createGameSound()`** makes the engine with Babylon's own unmute button turned off, since games unlock from their start button. `whenUnlocked(start)` runs `start` on the first unlock: start loops and music there. Game sounds go on `sound.engine` (spatial buses, `createSoundAsync` and so on).
- **`createMusic(engine, url, { volume })`** loads a track (default volume 0.3, not spatial) that loops with no gap. MP3 pads the music with silence at both ends. Apple's encoder (Logic, iTunes) records the padding in an `iTunSMPB` tag, which `readEncoderGap` reads. `loopSpan` then loops over the music alone in whatever the browser decoded: Chrome keeps the padding and starts the music `priming + 529` samples in (measured exactly on two tracks), while Safari trims it. A track without the tag loops whole. So export from Logic as MP3 and the loop is seamless with no per-track numbers.
- **Loading without blocking the start:** a game can create the sound in the background (Punch does). If the player starts first, call `unlock()` once it's ready: Babylon resumes on their next key or click.

Who uses it: Hen About Town (traffic engines in spatial voices, in `games/hen-about-town/src/audio/`, and its theme) and Punch (its theme). The spatial engine voices stay in Hen About Town until a second game needs them.
