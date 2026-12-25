import { Color3, DynamicTexture, type Mesh, MeshBuilder, type Scene, StandardMaterial } from "@babylonjs/core";

/** Text can be drawn only where there's a canvas: in the browser, not in the headless tests. */
export const canDrawText = () => typeof document !== "undefined";

export interface Stencil {
  /** Redraws it with new text (an ice block's weight as it melts); the same text again does nothing. */
  set(text: string): void;
  dispose(): void;
}

/** The widest the text may be on the 256 px card, inside its border. */
const FIT = 204;

/**
 * Stencils `text` ("42 lbs") on a box's front and top faces, on a card that scales with it. `box` is a unit box
 * scaled to size, as a load's look is. The text shrinks to fit the card. Returns what to redraw and dispose (the
 * planes go with the box anyway).
 */
export function stencil(scene: Scene, box: Mesh, text: string): Stencil {
  const texture = new DynamicTexture(`${box.name} label`, { width: 256, height: 256 }, scene, true);
  const ctx = texture.getContext();
  let shown = "";
  const draw = (t: string) => {
    shown = t;
    ctx.fillStyle = "#ead9b4";
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = "#3b2414";
    ctx.lineWidth = 10;
    ctx.strokeRect(12, 12, 232, 232);
    let px = 96;
    ctx.font = `bold ${px}px sans-serif`;
    const wide = ctx.measureText(t).width;
    if (wide > FIT) px = Math.floor((px * FIT) / wide);
    texture.drawText(t, null, 128 + px * 0.35, `bold ${px}px sans-serif`, "#3b2414", null, true);
  };
  draw(text);
  const material = new StandardMaterial(`${box.name} label`, scene);
  material.diffuseTexture = texture;
  material.emissiveColor = new Color3(0.35, 0.35, 0.35);
  material.specularColor = Color3.Black();
  const card = (name: string) => {
    const plane = MeshBuilder.CreatePlane(`${box.name} ${name}`, { size: 0.82 }, scene);
    plane.parent = box;
    plane.material = material;
    plane.isPickable = false;
    return plane;
  };
  card("front label").position.z = -0.505;
  const top = card("top label");
  top.position.y = 0.505;
  top.rotation.x = Math.PI / 2;
  return {
    set(t) {
      if (t !== shown) draw(t);
    },
    dispose() {
      material.dispose();
      texture.dispose();
    },
  };
}
