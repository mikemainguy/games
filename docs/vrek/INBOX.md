# Vrek inbox

Only for agents **without** Vrek tools. Vrek is the source of truth for plans and guidance. You can't write to it, so record here what you would have recorded there. The next session with Vrek enters each entry into Vrek and clears this file.

Format: one entry per item, newest last.

```
## YYYY-MM-DD <issue | decision | question | finding | status>: <one-line title>
Relates to: <Vrek ids, if any>
<details: for a decision, what was chosen, what was rejected and why; for a question, the options and what changes under each>
```

<!-- entries below -->

## 2026-12-22 decision: Hen About Town gets phone controls behind `?touch`; the thumb-stick moves into @g/shell
Relates to: iss-r49y1st, dec-amwb649, pri-hdnyt8t, pri-84pepe6, dec-j3y1m43
The user asked to see phone controls for Hen About Town and For Punch. Hen is the second game with a thumb-stick, so `createThumbStick`, `createHoldButton` and `stickDeadZone` moved from For Punch into @g/shell (docs/framework/shell.md); For Punch now uses them, its behaviour and tests unchanged.
- Hen's stick is the controller's left stick (up walks, sideways turns, the camera stays behind her), with a per-axis dead zone (`controls.touch` in settings) so a straight walk doesn't drift into a turn. Flap is a hold button. Dragging the town turns the camera.
- Rejected for Hen: For Punch's screen-relative stick, because Hen's camera swings behind her heading, so walking the way the stick points on screen would keep turning the camera under the thumb.
- Shipped dark: Hen is live, so the controls show only with `?touch` (switches.touch), on any screen. The user decides when they become the default on touch screens; that change also adds "mobile" to game.json's platforms and removes the switch.

## 2026-12-22 question: Make Hen About Town's phone controls the default on touch screens?
Relates to: iss-r49y1st
After trying `?touch` on a phone: (a) yes: show them on `(pointer: coarse)` screens, add "mobile" to game.json, remove the switch; (b) not yet: change the stick (for example screen-relative, as For Punch's) first; (c) keep it dark.

## 2026-12-22 decision: Hen About Town's phone controls are the default on touch screens; `?touch` is gone
Relates to: iss-r49y1st, the 2026-12-22 question above (answered (a))
The user tried them and said "these seem good, how do we promote?" The stick and Flap button now show on `(pointer: coarse)` screens, game.json lists "mobile" (the portal's badge and "Plays on a computer, a phone"), and the `touch` switch is removed in this change (dec-j3y1m43).
