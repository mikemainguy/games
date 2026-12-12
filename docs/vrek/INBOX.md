# Vrek inbox

Only for agents **without** Vrek tools. Vrek is the source of truth for plans and guidance. You can't write to it, so record here what you would have recorded there. The next session with Vrek enters each entry into Vrek and clears this file.

Format: one entry per item, newest last.

```
## YYYY-MM-DD <issue | decision | question | finding | status>: <one-line title>
Relates to: <Vrek ids, if any>
<details: for a decision, what was chosen, what was rejected and why; for a question, the options and what changes under each>
```

<!-- entries below -->

## 2026-12-12 issue: Build For Punch (games/punch), a memorial game
Relates to: gol-9dr3g3a, gol-ya2ggcm
Open this as the game's issue (title "Build For Punch (games/punch)", tags game:punch, touches games/punch), then replace the placeholder `"vrekIssue": "iss-pending"` in games/punch/game.json with its id. It was scaffolded with `pnpm new-game punch --title "For Punch" --issue iss-pending` from a cloud session with no Vrek. Spec written 2026-12-12, which starts the spec-to-live clock.
The user asked for a game that's a memorial to Punch, the macaque at Ichikawa City Zoo who carried a plush orangutan and died on 2026-12-11. Done when: the SPEC.md must-haves (all built, status draft) are play-tested by the user, and it's live on the portal.

## 2026-12-12 decision: For Punch's monkeys are spheres in the sim with procedural macaque models drawn over them, and don't collide with each other
Relates to: dec-92zry1n, pri-1frjy3q
Chosen: each monkey is one dynamic sphere walked toward a target velocity with impulses; the view hides it and draws a model of primitives that follows its position and turns to face its velocity. Monkeys are in their own collision group and collide only with the terrain, so following friends never shove Punch off a ledge.
Rejected: capsule bodies with locked rotation (more tuning, no need), and the plugin's character controller (games use standard Babylon bodies; a sphere is enough here).
Also: the sim's enclosure wall is a tall invisible barrier (3 m, higher than any jump) and the view draws a low fence over it, so the camera sees over it.
