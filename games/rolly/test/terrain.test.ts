import { Mesh, MeshBuilder, PhysicsAggregate, PhysicsShapeType, VertexBuffer } from "@babylonjs/core";
import { createHeadlessScene, runTicks } from "@g/testing";
import { describe, expect, it } from "vitest";
import { terrainGeometry } from "../src/sim/geometry";
import { BASE_Y, CORNER, PIT, ROUND, babylonHeightFieldData, sampleLevel } from "../src/sim/heights";
import { createOutline } from "../src/sim/outline";
import { PROFILE } from "../src/sim/patches";
import { cellCenter, parseLevel } from "../src/sim/level";
import { LEVELS } from "../src/sim/levels";
import { BALL_RADIUS } from "../src/sim/rules";
import { buildTerrain, createTerrain } from "../src/sim/terrain";
import { terrainColors } from "../src/view/colors";

/** A row of three blocks, west to east: tiers 1, 0, 0, so the first block has a drop on its east side. */
const STEP = parseLevel("step", ["100"], { col: 1, row: 0 });
// Block 0 spans x in [-3, -1], block 1 [-1, 1], block 2 [1, 3]; z spans [-1, 1].

const flat = createOutline(STEP, 0);
const height = (x: number, z: number, outline = flat) => outline.surfaceAt(x, z);

describe("horizontal edges", () => {
  it("is flat at the tier in the middle of a block", () => {
    expect(height(-2, 0)).toBe(1);
    expect(height(2, 0)).toBe(0);
  });

  it("rounds over the top of an edge above a drop, a full radius at the edge", () => {
    expect(height(-1 - ROUND, 0)).toBeCloseTo(1);
    const halfway = height(-1 - ROUND / 2, 0);
    expect(halfway).toBeLessThan(1);
    expect(halfway).toBeGreaterThan(1 - ROUND / 2);
    expect(height(-1, 0)).toBeCloseTo(1 - ROUND); // the wall stands here
  });

  it("curves up at the base of a wall", () => {
    expect(height(-1 + 1e-9, 0, flat)).toBeCloseTo(1 - ROUND); // on the edge, the higher side wins
    expect(flat.height(0, -1 + 0.01, 0)).toBeGreaterThan(ROUND * 0.6);
    expect(height(-1 + ROUND, 0)).toBeCloseTo(0);
  });

  it("drops to a pit beyond the island", () => {
    expect(height(-2, 1 - ROUND / 2)).toBeLessThan(1);
    expect(height(-2, 1.5)).toBe(PIT);
    expect(height(4.9, 0)).toBe(PIT);
  });
});

describe("exact normals", () => {
  const rounded = createOutline(STEP);
  it("faces up on flat ground, out at a lip's edge, and away from the wall at a fillet's foot", () => {
    expect(rounded.normal(1, -2, 0)).toEqual([-0, 1, -0]);
    const edge = rounded.normal(1, -1, 0); // block 0's east edge: the lip ends vertical, facing east
    expect(edge[0]).toBeGreaterThan(0.999);
    const foot = rounded.normal(0, -1 + 1e-6, 0); // tier 0 at the foot of that wall: the fillet faces east too
    expect(foot[0]).toBeGreaterThan(0.999);
    const corner = rounded.normal(0, -3 + CORNER - CORNER * Math.SQRT1_2, 1 - CORNER + CORNER * Math.SQRT1_2); // the island's rounded north-west corner
    expect(corner[0]).toBeCloseTo(-Math.SQRT1_2, 3);
    expect(corner[2]).toBeCloseTo(Math.SQRT1_2, 3);
  });

  it("matches the slope of the surface wherever it curves", () => {
    const h = 1e-4;
    for (const [m, x, z] of [[1, -1.1, 0], [1, -1.25, 0.3], [0, -0.85, 0], [0, -0.75, -0.2], [1, -2.3, 0.85], [0, 2.75, -0.75]] as const) {
      const dx = (rounded.height(m, x + h, z) - rounded.height(m, x - h, z)) / (2 * h);
      const dz = (rounded.height(m, x, z + h) - rounded.height(m, x, z - h)) / (2 * h);
      const length = Math.hypot(dx, 1, dz);
      const n = rounded.normal(m, x, z);
      expect(n[0], `${m} ${x} ${z}`).toBeCloseTo(-dx / length, 3);
      expect(n[1]).toBeCloseTo(1 / length, 3);
      expect(n[2]).toBeCloseTo(-dz / length, 3);
    }
  });
});

describe("vertical edges (corners seen from above)", () => {
  it("rounds a tier's outer corners with radius CORNER, and keeps them square at 0", () => {
    const rounded = createOutline(STEP);
    expect(CORNER).toBeGreaterThanOrEqual(0.5);
    expect(flat.tierAt(-2.9, 0.9)).toBe(1);
    expect(rounded.tierAt(-2.9, 0.9)).toBe(-1); // the island's corner is cut away
    expect(rounded.tierAt(-3 + CORNER, 0.9)).toBe(1); // the straight edge is untouched
    expect(rounded.tierAt(-1.1, 0.9)).toBe(0); // tier 1's corner over tier 0: rounded down to it
  });

  it("fills a tier's inner corners, but keeps blocks that touch only diagonally apart", () => {
    const ell = parseLevel("ell", ["11", "10"], { col: 0, row: 0 }); // tier 1 wraps the south-east block's corner at (0, 0)
    expect(createOutline(ell, 0).tierAt(0.1, -0.1)).toBe(0);
    expect(createOutline(ell).tierAt(0.1, -0.1)).toBe(1);
    const diagonal = createOutline(parseLevel("diag", ["10", "01"], { col: 0, row: 0 }));
    expect(diagonal.tierAt(0.1, 0.1)).toBe(0);
    expect(diagonal.tierAt(0.05, -0.3)).toBe(0); // tier 1's corner is rounded off
  });

  it("measures distance to the rounded outline, arcs included", () => {
    const rounded = createOutline(STEP);
    expect(rounded.distance(0, -3 + CORNER, 1 - CORNER)).toBeCloseTo(CORNER); // from the arc's centre: a full radius
    const centre = { x: -3 + CORNER, z: 1 - CORNER }; // the island's north-west arc
    const p = { x: centre.x - 0.1, z: centre.z + 0.1 }; // inside, towards the arc
    expect(rounded.distance(0, p.x, p.z)).toBeCloseTo(CORNER - Math.hypot(0.1, 0.1));
    expect(rounded.distance(0, -2, 0)).toBeCloseTo(1); // to the straight north and south edges
  });
});

describe("sampling", () => {
  it("covers the island and a one-block pit border, south row first", () => {
    const grid = sampleLevel(STEP, { perCell: 4 });
    expect([grid.numX, grid.numZ, grid.sizeX, grid.sizeZ]).toEqual([21, 13, 10, 6]);
    expect([grid.x(0), grid.x(20), grid.z(0), grid.z(12)]).toEqual([-5, 5, -3, 3]);
    expect(grid.heights[0]).toBe(PIT);
    expect(grid.heights[6 * 21 + 6]).toBe(1); // x = -2, z = 0: block 0's middle
  });

  it("hands Babylon its rows from max z down", () => {
    const level = parseLevel("t", ["1", "0"], { col: 0, row: 0 }); // north block is higher
    const grid = sampleLevel(level, { perCell: 4, corner: 0 }); // samples 0.5 apart, z from -4 to 4
    const data = babylonHeightFieldData(grid);
    const row = (r: number) => Array.from(data.subarray(r * grid.numX, (r + 1) * grid.numX));
    expect(row(0)).toEqual(Array.from(grid.heights.subarray((grid.numZ - 1) * grid.numX)));
    expect(Math.max(...row(6))).toBe(1); // z = 1: the middle of the north block
    expect(Math.max(...row(10))).toBe(0); // z = -1: the middle of the south block
  });
});

/** Is (x, z) under one of the mesh's upward-facing (top surface) triangles, seen from above? */
function covered(positions: number[], indices: number[], x: number, z: number): boolean {
  for (let t = 0; t < indices.length; t += 3) {
    const [p, q, r] = [indices[t]!, indices[t + 1]!, indices[t + 2]!].map((v) => [positions[v * 3]!, positions[v * 3 + 2]!]) as [number[], number[], number[]];
    if ([p, q, r].some((_, k) => positions[indices[t + k]! * 3 + 1] === BASE_Y)) continue; // a wall
    const side = (a: number[], b: number[]) => (b[0]! - a[0]!) * (z - a[1]!) - (b[1]! - a[1]!) * (x - a[0]!);
    const s1 = side(p, q);
    const s2 = side(q, r);
    const s3 = side(r, p);
    if ((s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0)) return true;
  }
  return false;
}

describe("geometry", () => {
  it("leaves no slit where a tier's corner meets a hole diagonally", () => {
    // Summit: the teal block at column 4, row 3 has its south-west corner at (0, -2), touching a hole diagonally.
    const summit = LEVELS[2]!;
    const { positions, indices } = terrainGeometry(sampleLevel(summit));
    expect(covered(positions, indices, -0.02, -2.02)).toBe(true); // the corner's sliver, once a slit
    expect(covered(positions, indices, -0.3, -2.3)).toBe(false); // the hole itself stays open
  });

  it("makes a quadrant of flat ground one quad, and lines up the rest with the blocks", () => {
    const steps = LEVELS[0]!;
    const { positions, indices } = terrainGeometry(sampleLevel(steps));
    let widest = 0;
    for (let t = 0; t < indices.length; t += 3) {
      const xs = [0, 1, 2].map((k) => positions[indices[t + k]! * 3]!);
      widest = Math.max(widest, Math.max(...xs) - Math.min(...xs));
    }
    expect(widest).toBeCloseTo(1); // a whole flat quadrant: half a block
    // Along a straight edge (block 0's east side, x = -1), the lip's vertices sit on lines parallel to it, at the profile steps.
    const step = terrainGeometry(sampleLevel(STEP));
    const xs = new Set<string>();
    for (let v = 0; v < step.positions.length; v += 3) {
      const [x, y, z] = [step.positions[v]!, step.positions[v + 1]!, step.positions[v + 2]!];
      if (x > -1 - ROUND - 1e-9 && x < -1 && y > 0.6 && Math.abs(z) < 1e-9) xs.add((x + 1).toFixed(4)); // the block's middle line: clear of its corners
    }
    expect([...xs].sort()).toEqual(PROFILE.slice(1).map((o) => (-o).toFixed(4)).sort());
  });

  it.each([0.3, 0.6, 0.9])("has no cracks: every open edge of the surface is flat or stands on a wall (corner %s)", (corner) => {
    const g = terrainGeometry(sampleLevel(LEVELS[2]!, { corner }));
    const at = (v: number) => [0, 1, 2].map((k) => g.positions[v * 3 + k]!.toFixed(5)).join(",");
    const uses = new Map<string, number>();
    const walls = new Set<string>();
    for (let t = 0; t < g.indices.length; t += 3) {
      const tri = [g.indices[t]!, g.indices[t + 1]!, g.indices[t + 2]!];
      const isWall = tri.some((v) => g.walls.has(v));
      for (let e = 0; e < 3; e++) {
        const id = [at(tri[e]!), at(tri[(e + 1) % 3]!)].sort().join("|");
        if (isWall) walls.add(id);
        else uses.set(id, (uses.get(id) ?? 0) + 1);
      }
    }
    const cracks = [...uses].filter(([id, n]) => {
      const [a, b] = id.split("|").map((p) => Number(p.split(",")[1]));
      return n === 1 && !walls.has(id) && !(a === b && Number.isInteger(a)); // a flat T-junction can't open a gap
    });
    expect(cracks).toEqual([]);
  });

  it.each([0.3, 0.6, 0.9])("stands every wall on an edge of the rounded shape, on every level (corner %s)", (corner) => {
    for (const level of LEVELS) {
      const grid = sampleLevel(level, { corner });
      const g = terrainGeometry(grid);
      const off = [...g.walls].filter((v) => grid.outline.distance(g.tiers[v]!, g.positions[v * 3]!, g.positions[v * 3 + 2]!) > 1e-6);
      expect(off, level.name).toEqual([]); // walls off an edge stuck up as spikes, or down through the ground
    }
  });

  it("gives every surface vertex the normal of the surface around it, on every level", () => {
    // Off-line normals (sampled across a block edge) showed as dark lines and stars on the ground.
    for (const level of LEVELS) {
      const grid = sampleLevel(level);
      const { outline: o } = grid;
      const g = terrainGeometry(grid);
      const h = 1e-4;
      let wrong = 0;
      let checked = 0;
      for (let v = 0; v < g.tiers.length; v++) {
        const [x, z, m] = [g.positions[v * 3]!, g.positions[v * 3 + 2]!, g.tiers[v]!];
        if (g.walls.has(v) || o.distance(m, x, z) < 1e-3 || (m < o.top && o.distance(m + 1, x, z) < 1e-3)) continue; // edges are vertical
        const dx = (o.height(m, x + h, z) - o.height(m, x - h, z)) / (2 * h);
        const dz = (o.height(m, x, z + h) - o.height(m, x, z - h)) / (2 * h);
        const length = Math.hypot(dx, 1, dz);
        checked++;
        if (Math.hypot(g.normals[v * 3]! + dx / length, g.normals[v * 3 + 1]! - 1 / length, g.normals[v * 3 + 2]! + dz / length) > 0.05) wrong++;
      }
      expect(wrong / checked, level.name).toBeLessThan(0.001); // a handful on creases, where two fillets meet and the slope really does jump
    }
  });

  it("covers every block in every level, out to its edges", () => {
    for (const level of LEVELS) {
      const grid = sampleLevel(level);
      const { positions, indices } = terrainGeometry(grid);
      for (const cell of level.cells) {
        const { x, z } = cellCenter(level, cell);
        for (const [dx, dz] of [[0, 0], [0.97, 0], [-0.97, 0], [0, 0.97], [0, -0.97]] as const) {
          expect(covered(positions, indices, x + dx, z + dz), `${level.name} ${cell.col},${cell.row}`).toBe(true);
        }
      }
    }
  });

  it("covers only solid ground, with walls down to the island's base", () => {
    const { positions, indices } = terrainGeometry(sampleLevel(STEP, { perCell: 4 }));
    const ys = positions.filter((_, i) => i % 3 === 1);
    expect(Math.min(...ys)).toBe(BASE_Y);
    expect(ys.some((y) => y <= PIT)).toBe(false);
    expect(indices.length % 3).toBe(0);
    expect(Math.max(...indices)).toBeLessThan(positions.length / 3);
  });

  it("has a top surface whose normals face up, walls that face out, and tier colours", async () => {
    const { scene, dispose } = await createHeadlessScene();
    const terrain = createTerrain(scene, STEP);
    const normals = terrain.mesh.getVerticesData(VertexBuffer.NormalKind)!;
    const positions = terrain.mesh.getVerticesData(VertexBuffer.PositionKind)!;
    const normalNear = (x: number, y: number, z: number) => {
      let best = 0;
      for (let v = 0; v < positions.length; v += 3) {
        if (Math.hypot(positions[v]! - x, positions[v + 1]! - y, positions[v + 2]! - z) < Math.hypot(positions[best]! - x, positions[best + 1]! - y, positions[best + 2]! - z)) best = v;
      }
      return [normals[best]!, normals[best + 1]!, normals[best + 2]!];
    };
    expect(normalNear(-2, 1, 0)[1]).toBeGreaterThan(0.99); // block 0's middle: up
    expect(normalNear(-1, 0.5, 0)[0]).toBeGreaterThan(0.9); // tier 1's east wall: east
    expect(normalNear(-3, -0.9, 0)[0]).toBeLessThan(-0.9); // the island's west wall: west
    expect(normalNear(2, -0.9, 1)[2]).toBeGreaterThan(0.9); // the north wall: north
    // A curved wall shades smoothly: its normal turns with the arc (here 45° at the north-west corner).
    const arc = normalNear(-3 + CORNER - CORNER / Math.SQRT2, 0, 1 - CORNER + CORNER / Math.SQRT2);
    expect(arc[0]).toBeCloseTo(-Math.SQRT1_2, 1);
    expect(arc[2]).toBeCloseTo(Math.SQRT1_2, 1);
    // Walls shade evenly top to bottom: each wall vertex's normal is level, so no streaks run down them.
    for (let v = 0; v < positions.length; v += 3) {
      if (positions[v + 1] === BASE_Y) expect(Math.abs(normals[v + 1]!)).toBeLessThan(0.01);
    }
    let walls = 0;
    for (let w = 0; w < positions.length; w += 3) {
      if (positions[w + 1] !== BASE_Y) continue;
      const [x, z] = [positions[w]!, positions[w + 2]!];
      let closest = Infinity; // over the vertices above this one at the top of the wall (a wall top and a lip edge share the spot)
      for (let v = 0; v < positions.length; v += 3) {
        if (positions[v] !== x || positions[v + 2] !== z || positions[v + 1] === BASE_Y) continue;
        closest = Math.min(closest, Math.hypot(normals[v]! - normals[w]!, normals[v + 1]! - normals[w + 1]!, normals[v + 2]! - normals[w + 2]!));
      }
      if (closest < Infinity) {
        walls++;
        expect(closest).toBeLessThan(0.01);
      }
    }
    expect(walls).toBeGreaterThan(20);
    const colors = terrainColors(terrain.tiers, positions, terrain.walls);
    expect(colors).toHaveLength((positions.length / 3) * 4);
    const wall = new Set([0]);
    expect(terrainColors([1], [-2, 0, 0], wall)[0]!).toBeLessThan(terrainColors([1], [-2, 1, 0], wall)[0]!); // walls darken downwards
    expect(terrainColors([1], [-2, 0.7, 0], new Set())).toEqual(terrainColors([1], [-2, 1, 0], new Set())); // a lip keeps its tier's colour
    terrain.dispose();
    expect(scene.meshes).toHaveLength(0);
    dispose();
  });
});

describe("terrain cache", () => {
  it("builds a level's terrain once per corner radius, and gives each mesh its own copy", async () => {
    const level = parseLevel("cached", ["10", "01"], { col: 0, row: 0 });
    const first = buildTerrain(level);
    expect(buildTerrain(level)).toBe(first);
    expect(buildTerrain(level, 0.5)).not.toBe(first);
    expect(buildTerrain(parseLevel("cached", ["10", "01"], { col: 0, row: 0 }))).not.toBe(first); // keyed by the level itself, not its name

    const { scene, dispose } = await createHeadlessScene();
    const a = createTerrain(scene, level);
    const b = createTerrain(scene, level);
    const positions = a.mesh.getVerticesData(VertexBuffer.PositionKind)!;
    expect(Array.from(b.mesh.getVerticesData(VertexBuffer.PositionKind)!)).toEqual(Array.from(positions));
    expect(positions).not.toBe(first.geometry.positions);
    a.dispose();
    b.dispose();
    dispose();
  });
});

describe("physics matches the surface", () => {
  it.each(LEVELS.map((level) => [level.name, level] as const))("%s: a ball dropped on every block rests on its tier", async (_name, level) => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const terrain = createTerrain(scene, level);
    const balls = level.cells.map((cell) => {
      const ball = MeshBuilder.CreateSphere("ball", { diameter: BALL_RADIUS * 2 }, scene);
      const { x, z } = cellCenter(level, cell);
      ball.position.set(x, cell.height + 1, z);
      return { cell, ball, body: new PhysicsAggregate(ball, PhysicsShapeType.SPHERE, { mass: 1 }, scene) };
    });
    runTicks(90, () => physics.step());
    for (const { cell, ball } of balls) {
      expect(ball.position.y, `block ${cell.col},${cell.row}`).toBeCloseTo(cell.height + BALL_RADIUS, 1);
    }
    for (const { body } of balls) body.dispose();
    for (const mesh of [...scene.meshes]) if (mesh instanceof Mesh) mesh.dispose();
    terrain.dispose();
    dispose();
  });

  it("rolls a ball off a rounded lip, but not off a flat middle", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const terrain = createTerrain(scene, STEP);
    const drop = (x: number) => {
      const ball = MeshBuilder.CreateSphere("ball", { diameter: BALL_RADIUS * 2 }, scene);
      ball.position.set(x, terrain.grid.outline.surfaceAt(x, 0) + BALL_RADIUS + 0.01, 0);
      new PhysicsAggregate(ball, PhysicsShapeType.SPHERE, { mass: 1, friction: 0.9 }, scene);
      return ball;
    };
    const onLip = drop(-1 - ROUND / 3);
    const inMiddle = drop(-2.2);
    runTicks(120, () => physics.step());
    expect(onLip.position.x).toBeGreaterThan(-1); // rolled over the edge, east
    expect(onLip.position.y).toBeLessThan(0.6); // and down to tier 0
    expect(inMiddle.position.x).toBeCloseTo(-2.2, 1);
    terrain.dispose();
    dispose();
  });
});
