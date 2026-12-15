import { Matrix, Quaternion, type Scene, type TransformNode, Vector3 } from "@babylonjs/core";
import type { LimbName, Tumble } from "../sim/tumble";
import type { AnimalModel } from "./animalModel";
import { SETTINGS } from "../settings";

/**
 * Her skeleton as a ragdoll while she tumbles (sim/tumble.ts): after the clips have posed her each frame, her
 * root follows her body (the rolling ball) and each of her bones that has a part turns as that part has turned
 * since the tumble began. Bones without a part keep what the clip gave them. Once she's up, the pose she lay in
 * blends back into her clips over RECOVER_MS.
 */

/** Which of her file's bones each part may turn: the nearest of them, when the tumble begins (so left is left). */
export const LIMB_BONES: Record<LimbName, string[]> = {
  neck: ["CHICKEN_-Neck"],
  head: ["CHICKEN_-Head"],
  wingL: ["CHICKEN_-L-UpperArm", "CHICKEN_-R-UpperArm"],
  wingR: ["CHICKEN_-L-UpperArm", "CHICKEN_-R-UpperArm"],
  legL: ["CHICKEN_-L-Thigh", "CHICKEN_-R-Thigh"],
  legR: ["CHICKEN_-L-Thigh", "CHICKEN_-R-Thigh"],
  tail: ["CHICKEN_-Tail"],
};
export const RECOVER_MS = SETTINGS.tumble.recoverMs;

/** How a part has turned since the tumble began: `now` after undoing `start`. */
export const turnSince = (now: Quaternion, start: Quaternion) => now.multiply(Quaternion.Inverse(start));

/** The local rotation that puts a bone at `world`, under a parent at `parentWorld`. */
export const localFor = (world: Quaternion, parentWorld: Quaternion) => Quaternion.Inverse(parentWorld).multiply(world);

const rotationOf = (m: Matrix) => {
  const r = new Quaternion();
  m.decompose(undefined, r);
  return r;
};
const worldRotation = (n: TransformNode | null) => (n ? rotationOf(n.computeWorldMatrix(true)) : Quaternion.Identity());

interface Bound {
  bone: TransformNode;
  part: TransformNode;
  partStart: Quaternion;
  boneStart: Quaternion;
}

export interface RagdollPose {
  /** Per frame, before the clips run: her tumble, if she's tumbling, and her body (the ball). */
  follow(tumble: Tumble | undefined, ball: TransformNode, ms: number): void;
  readonly active: boolean;
  dispose(): void;
}

export function createRagdollPose(scene: Scene, model: AnimalModel): RagdollPose {
  let tumble: Tumble | undefined;
  let ball: TransformNode | undefined;
  let bound: Bound[] = [];
  let rootFromBall = Matrix.Identity(); // her root in the ball's frame, as the tumble began
  let recovering = 0; // ms left blending back
  let lying = new Map<TransformNode, Quaternion>(); // the pose she lay in: bones' local rotations, and her root's
  let lyingRoot = { at: Vector3.Zero(), turn: Quaternion.Identity() };

  const begin = (t: Tumble, b: TransformNode) => {
    const root = model.root;
    rootFromBall = root.computeWorldMatrix(true).multiply(Matrix.Invert(b.computeWorldMatrix(true)));
    const taken = new Set<TransformNode>();
    bound = (Object.keys(LIMB_BONES) as LimbName[]).flatMap((name) => {
      const part = t.limbs[name];
      const near = LIMB_BONES[name]
        .map((n) => model.bone(n))
        .filter((n): n is TransformNode => !!n && !taken.has(n))
        .sort((a, c) => Vector3.Distance(a.getAbsolutePosition(), part.position) - Vector3.Distance(c.getAbsolutePosition(), part.position))[0];
      if (!near) return [];
      taken.add(near);
      return [{ bone: near, part, partStart: t.start[name], boneStart: worldRotation(near) }];
    });
    // Parents before children, so each bone is turned under its parent's new pose.
    const depth = (n: TransformNode): number => (n.parent ? 1 + depth(n.parent as TransformNode) : 0);
    bound.sort((a, c) => depth(a.bone) - depth(c.bone));
  };

  const pose = scene.onAfterAnimationsObservable.add(() => {
    const root = model.root;
    if (tumble && ball) {
      const at = new Vector3();
      const turn = new Quaternion();
      rootFromBall.multiply(ball.computeWorldMatrix(true)).decompose(undefined, turn, at);
      root.position.copyFrom(at);
      root.rotationQuaternion = turn;
      for (const b of bound) {
        const world = turnSince(b.part.rotationQuaternion ?? Quaternion.Identity(), b.partStart).multiply(b.boneStart);
        b.bone.rotationQuaternion = localFor(world, worldRotation(b.bone.parent as TransformNode | null));
      }
      return;
    }
    if (recovering <= 0) return;
    const k = 1 - recovering / RECOVER_MS; // 0 as she lay, 1 as her clips have her
    for (const [bone, from] of lying) if (bone.rotationQuaternion) bone.rotationQuaternion = Quaternion.Slerp(from, bone.rotationQuaternion, k);
    root.position.copyFrom(Vector3.Lerp(lyingRoot.at, root.position, k));
    root.rotationQuaternion = Quaternion.Slerp(lyingRoot.turn, Quaternion.FromEulerAngles(0, root.rotation.y, 0), k);
  });

  return {
    get active() {
      return !!tumble || recovering > 0;
    },
    follow(next, b, ms) {
      if (next && next !== tumble) begin(next, b);
      if (!next && tumble) {
        // Up again: remember how she lay, to blend from.
        lying = new Map(bound.map((x) => [x.bone, x.bone.rotationQuaternion!.clone()]));
        lyingRoot = { at: model.root.position.clone(), turn: (model.root.rotationQuaternion ?? Quaternion.Identity()).clone() };
        recovering = RECOVER_MS;
      } else if (!next) recovering = Math.max(0, recovering - ms);
      if (!next && recovering <= 0) model.root.rotationQuaternion = null; // back to her yaw (root.rotation.y)
      [tumble, ball] = [next, b];
    },
    dispose() {
      pose.remove();
    },
  };
}
