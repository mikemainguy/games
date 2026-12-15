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
    { id: "corvin", name: "Corvin", kind: "raven", at: { x: -28, z: 24 } }, // past Barnaby's house, minding his shiny things
    { id: "billy", name: "Billy", kind: "goat", at: { x: 16, z: -20 }, facing: 0, wander: 12 }, // roaming the farm, east of the coop
    { id: "rusty", name: "Rusty", kind: "fox", at: { x: 40, z: 42 }, facing: 270 }, // lurking by the pond, eyeing the chicks
  ],

  // The western pack (src/levels/buildingKinds.ts): fronts face south, to the roads, unless `facing` says.
  buildings: [
    { name: "Barnaby's store", kind: "store", at: { x: -20, z: 18 } },
    { name: "the hotel", kind: "hotel", at: { x: 0, z: 20 } },
    { name: "the bank", kind: "bank", at: { x: 22, z: 19 } },
    { name: "the saloon", kind: "saloon", at: { x: 42, z: 20 } },
    { name: "the sheriff's office", kind: "sheriff", at: { x: -42, z: 19 } },
    // North of Elm Lane.
    { name: "Gertrude's cottage", kind: "cottage", at: { x: 32, z: 52 } },
    { name: "the blacksmith's", kind: "blacksmith", at: { x: -20, z: 49 } },
    { name: "the church", kind: "church", at: { x: 0, z: 51 } },
    // Out on the farm.
    { name: "the windmill", kind: "windmill", at: { x: -28, z: -22 } },
    { name: "the water tower", kind: "water-tower", at: { x: -36, z: -32 } },
    { name: "the barn", kind: "barn", at: { x: 32, z: -31 }, facing: 0 },
  ],

  chicks: [
    { x: 6, z: 12 }, // a front yard
    { x: -12, z: 37 }, // the far side of Elm Lane
    { x: 27, z: 41 }, // by the pond
  ],

  // What to carry. Each says where it starts (from) and where it goes (to): a character's id, "coop", "mabel"
  // (from only: in her beak), a spot { x, z }, or (from only) a list of spots and ids mixed, one picked each day. `after` keeps an
  // item back till another is delivered: Barnaby gives the seed for the letter, Gertrude the megaphone for the seed.
  // The can and the mug are out from the start. Kinds: letter, seed, can, megaphone, mug.
  items: [
    {
      id: "letter",
      kind: "letter",
      name: "the letter",
      from: "mabel",
      to: "barnaby",
      deliver: "Take the letter to Barnaby the rooster, across Mill Road.",
      deliveryLine: "Barnaby: “A letter! From my cousin in Henley, I bet.”",
    },
    {
      id: "seed",
      kind: "seed",
      name: "the bag of seed",
      from: "barnaby",
      after: "letter",
      to: "gertrude",
      deliver: "Take the bag of seed to Gertrude the goose, across Elm Lane, by the pond.",
      pickupLine: "Barnaby: “Be a dear and take this seed to Gertrude, over Elm Lane.”",
      deliveryLine: "Gertrude: “Seed! Honk! I mean: thank you.”",
    },
    {
      id: "megaphone",
      kind: "megaphone",
      name: "Barnaby's megaphone",
      from: "gertrude",
      after: "seed",
      to: "barnaby",
      deliver: "Take Barnaby's megaphone back to him, across Elm Lane.",
      pickupLine: "Gertrude: “Barnaby left his megaphone by the pond. Would you take it back?”",
      deliveryLine: "Barnaby: “My megaphone! Now the whole town will hear me crow.”",
    },
    {
      id: "can",
      kind: "can",
      name: "the tin can",
      from: "corvin",
      to: "billy",
      deliver: "Take the tin can to Billy the goat, out on the farm past your coop.",
      pickupLine: "Corvin: “Caw. Shiny, but not shiny enough. Billy the goat will eat it.”",
      deliveryLine: "Billy: “A can! Crunchy on the outside, crunchy on the inside.”",
    },
    {
      id: "mug",
      kind: "mug",
      name: "your coffee mug",
      from: [
        { x: 8, z: -16 }, // east of the coop
        { x: -24, z: -12 }, // by the farm fence, west
        { x: 6, z: -30 }, // out in the field
      ],
      to: "coop",
      find: "Your coffee mug's gone walkabout. Find it, somewhere on the farm.",
      deliver: "Take your coffee mug home to the coop.",
      pickupLine: "There it is: your coffee mug!",
      deliveryLine: "Home with your mug. Time for a cup.",
    },
  ],

  // Feathers: with one in her beak, a flight goes twice as high (over the traffic?), but she can't carry anything.
  feathers: [
    { x: -9, z: 7 }, // by Mill Road, near Barnaby's
  ],

  end: { title: "A good day in Puddleford", line: "Every errand run, every chick home." },

  // This day's own tuning, on top of src/settings.ts. For example:
  // settings: { traffic: { millRoad: { gap: [1.5, 4] } }, flight: { flaps: 2 } },
};
