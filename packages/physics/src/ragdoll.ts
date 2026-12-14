import { BallAndSocketConstraint, type Mesh, MeshBuilder, PhysicsAggregate, type PhysicsBody, PhysicsShapeType, Quaternion, type Scene, Vector3 } from "@babylonjs/core";
import { COLLISION_GROUPS } from "./groups";

/**
 * A ragdoll: sphere and capsule parts on ball joints, laid out from a list of specs in a rest pose. Each part hangs
 * from another part or from an anchor, a body the game already has, such as a character's own body or a hand. The
 * parts touch only the terrain, so they flop without pushing anything (groups.ts). What the ragdoll is for (being
 * carried, tumbling, getting up) is the game's.
 */

export type Triple = readonly [number, number, number];

export interface PartSpec<N extends string = string> {
  name: N;
  /** The part or anchor it hangs from; none for a root part, which hangs from nothing. */
  from?: string;
  shape: "sphere" | "capsule";
  /** Sphere: its radius. Capsule: its radius and full length (along its y). */
  radius: number;
  length?: number;
  mass: number;
  /** Its centre in the rest pose, and where it's jointed to `from` (in the rest pose too). */
  at: Triple;
  joint?: Triple;
}

export interface Anchor {
  body: PhysicsBody;
  /** Its centre in the rest pose. */
  at: Triple;
}

export interface RagdollOptions {
  /** Its parts' meshes are named `${prefix}-${part}`. */
  prefix: string;
  /** Where the rest pose goes: rest point `rest` lands on `origin`, the pose turned by `turn` about it. */
  origin: Vector3;
  rest?: Triple;
  turn?: Quaternion;
  anchors?: Readonly<Record<string, Anchor>>;
  /** Whether its meshes are drawn (a game drawing its model over them hides them). Default: drawn. */
  visible?: boolean;
  friction?: number;
  linearDamping?: number;
  angularDamping?: number;
  /** Each part's velocity to start with (a tumble starts moving). */
  velocity?: Vector3;
  /** Its collision groups: by default the ragdoll's own, touching only the terrain. */
  membership?: number;
  collides?: number;
}

export interface Ragdoll<N extends string = string> {
  readonly parts: Readonly<Record<N, Mesh>>;
  readonly bodies: Readonly<Record<N, PhysicsBody>>;
  dispose(): void;
}

const vec = ([x, y, z]: Triple) => new Vector3(x, y, z);

/** Where `world` is in `body`'s own frame: what a joint's pivot is given in. */
export function localPoint(body: PhysicsBody, world: Vector3): Vector3 {
  const node = body.transformNode;
  node.computeWorldMatrix(true);
  const rotation = node.absoluteRotationQuaternion ?? Quaternion.Identity();
  return world.subtract(node.getAbsolutePosition()).applyRotationQuaternion(Quaternion.Inverse(rotation));
}

/** Builds the parts standing in the rest pose, each jointed to its `from`: another part, or an anchor. */
export function createRagdoll<N extends string>(scene: Scene, specs: readonly PartSpec<N>[], options: RagdollOptions): Ragdoll<N> {
  const { prefix, origin, rest = [0, 0, 0], turn = Quaternion.Identity(), anchors = {}, visible = true } = options;
  const place = (p: Triple) => origin.add(vec(p).subtract(vec(rest)).applyRotationQuaternion(turn));
  const parts = {} as Record<N, Mesh>;
  const bodies = {} as Record<N, PhysicsBody>;
  const aggregates: PhysicsAggregate[] = [];
  const joints: BallAndSocketConstraint[] = [];
  const bodyOf = (name: string): PhysicsBody | undefined => (bodies as Record<string, PhysicsBody>)[name] ?? anchors[name]?.body;
  for (const spec of specs) {
    const name = `${prefix}-${spec.name}`;
    const mesh =
      spec.shape === "sphere"
        ? MeshBuilder.CreateSphere(name, { diameter: spec.radius * 2, segments: 8 }, scene)
        : MeshBuilder.CreateCapsule(name, { radius: spec.radius, height: spec.length ?? spec.radius * 2, tessellation: 8 }, scene);
    mesh.isVisible = visible;
    mesh.position.copyFrom(place(spec.at));
    mesh.rotationQuaternion = turn.clone();
    mesh.computeWorldMatrix(true);
    const type = spec.shape === "sphere" ? PhysicsShapeType.SPHERE : PhysicsShapeType.CAPSULE;
    const aggregate = new PhysicsAggregate(mesh, type, { mass: spec.mass, friction: options.friction ?? 0.8, restitution: 0 }, scene);
    aggregate.shape.filterMembershipMask = options.membership ?? COLLISION_GROUPS.ragdoll;
    aggregate.shape.filterCollideMask = options.collides ?? COLLISION_GROUPS.terrain;
    aggregate.body.setLinearDamping(options.linearDamping ?? 0.5);
    aggregate.body.setAngularDamping(options.angularDamping ?? 2.5);
    if (options.velocity) aggregate.body.setLinearVelocity(options.velocity);
    parts[spec.name] = mesh;
    bodies[spec.name] = aggregate.body;
    aggregates.push(aggregate);
  }
  // Every body first, then the joints, in the specs' order: the solver takes them in the order they're made.
  for (const spec of specs) {
    if (spec.from === undefined) continue;
    const from = bodyOf(spec.from);
    if (!from || from === bodies[spec.name]) throw new Error(`ragdoll part ${spec.name} hangs from ${spec.from}, which isn't a part or an anchor`);
    // Each part stands turned by `turn`, so its own frame is the rest pose's: a pivot is the joint less its centre,
    // exactly. An anchor can be turned any way, so its pivot comes from where the joint is in the world.
    const joint = spec.joint ?? spec.at;
    const parent = specs.find((p) => p.name === spec.from);
    const pivot = parent ? vec(joint).subtract(vec(parent.at)) : localPoint(from, place(joint));
    const ball = new BallAndSocketConstraint(pivot, vec(joint).subtract(vec(spec.at)), Vector3.Up(), Vector3.Up(), scene);
    from.addConstraint(bodies[spec.name], ball);
    joints.push(ball);
  }
  return {
    parts,
    bodies,
    dispose() {
      for (const j of joints) j.dispose();
      for (const a of aggregates) a.dispose();
      for (const m of Object.values<Mesh>(parts)) m.dispose();
    },
  };
}
