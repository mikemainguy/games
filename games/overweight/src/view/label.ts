import { Color3, DynamicTexture, type Mesh, MeshBuilder, type Scene, StandardMaterial } from "@babylonjs/core";

/** Text can be drawn only where there's a canvas: in the browser, not in the headless tests. */
export const canDrawText = () => typeof document !== "undefined";

/**
 * Stencils `text` ("19 kg") on a box's front and top faces, on a card that scales with it. `box` is a unit box
 * scaled to size, as a load's look is. Returns what to dispose (the planes go with the box anyway).
 */
export function stencil(scene: Scene, box: Mesh, text: string): { dispose(): void } {
  const texture = new DynamicTexture(`${box.name} label`, { width: 256, height: 256 }, scene, true);
  const ctx = texture.getContext();
  ctx.fillStyle = "#ead9b4";
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = "#3b2414";
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 232, 232);
  texture.drawText(text, null, 160, `bold ${text.length > 4 ? 76 : 96}px sans-serif`, "#3b2414", null, true);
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
    dispose() {
      material.dispose();
      texture.dispose();
    },
  };
}
