import type { Level } from "./types";

/**
 * Day 1, and the template for the rest: copy this file to level-2.ts, change what you like, and list it in
 * src/levels/index.ts. The town is the same every day: Mill Road (with the crosswalk and signal at x = 0) runs
 * east–west through z = 0, Elm Lane through z = 33; the farm and coop are south, Barnaby's block between the roads,
 * Gertrude's pond (x 18 to 26, z 44 to 52) north of Elm Lane. Town spans x −60 to 60 and z −42 to 58.
 */
export const level1: Level = {
  intro: {
    title: "Hen About Town",
    text: "It's a busy morning in Puddleford. Mabel the hen has errands to run, three lost chicks to bring home, and roads to cross.",
  },

  start: { x: -10, z: -15, facing: 0 }, // outside her coop, facing north towards the road
  coop: { x: -10, z: -21.6 },

  characters: [
    { id: "barnaby", name: "Barnaby", kind: "rooster", at: { x: -20, z: 11.5 }, facing: 180 }, // at his gate, across Mill Road
    { id: "gertrude", name: "Gertrude", kind: "goose", at: { x: 16.5, z: 44 }, facing: 180 }, // by her pond, across Elm Lane
  ],

  chicks: [
    { x: 6, z: 12 }, // a front yard
    { x: -12, z: 37 }, // the far side of Elm Lane
    { x: 27, z: 41 }, // by the pond
  ],

  errands: [
    {
      item: "letter",
      to: "barnaby",
      words: { item: "the letter", to: "Barnaby the rooster", way: "across Mill Road" },
      reply: "Barnaby: “A letter! From my cousin in Henley, I bet. Be a dear and take this seed to Gertrude, over Elm Lane.”",
    },
    {
      item: "seed",
      to: "gertrude",
      words: { item: "the bag of seed", to: "Gertrude the goose", way: "across Elm Lane, by the pond" },
      reply: "Gertrude: “Seed! Honk! I mean: thank you. Take this plum pie home, Mabel. Mind the traffic.”",
    },
    {
      item: "pie",
      to: "coop",
      words: { item: "the plum pie", to: "your coop", way: "back over both roads" },
      reply: "Home with a plum pie. What a morning.",
    },
  ],

  end: { title: "A good day in Puddleford", line: "Every errand run, every chick home." },

  // This day's own tuning, on top of src/settings.ts. For example:
  // settings: { traffic: { millRoad: { gap: [1.5, 4] } }, flight: { flaps: 2 } },
};
