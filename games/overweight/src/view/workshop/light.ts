import {
  type Camera,
  Color3,
  DefaultRenderingPipeline,
  DirectionalLight,
  HemisphericLight,
  ImageProcessingConfiguration,
  SSAO2RenderingPipeline,
  type Scene,
  ShadowGenerator,
  Vector3,
} from "@babylonjs/core";

export interface WorkshopLightOptions {
  /** Soft shadows from the lamp. Default true. */
  shadows?: boolean;
  /** Ambient occlusion, tone mapping, bloom and a vignette. Default true; tests turn it off. */
  post?: boolean;
}

export interface WorkshopLight {
  readonly lamp: DirectionalLight;
  readonly shadows?: ShadowGenerator;
  dispose(): void;
}

/** Names that never cast: what lies flat on something else, and what glows. */
const NO_SHADOW = /label|snow|cloth|night|glass|flame|sign|band|cut /;

/**
 * Lamplight for the dollhouse: a warm key lamp from above the open front, casting soft shadows into the room so
 * loads sit on what holds them; a dim fill so the shadows aren't black; and, if `post`, contact shadows in the
 * corners (SSAO), ACES tone mapping, a little bloom on what glows, and a vignette.
 */
export function lightWorkshop(scene: Scene, camera: Camera, { shadows = true, post = true }: WorkshopLightOptions = {}): WorkshopLight {
  scene.clearColor.set(0.06, 0.04, 0.05, 1);
  const fill = new HemisphericLight("fill", new Vector3(0.1, 1, -0.4), scene);
  fill.intensity = 0.55;
  fill.diffuse = new Color3(1, 0.88, 0.74);
  fill.groundColor = new Color3(0.32, 0.2, 0.16);
  const lamp = new DirectionalLight("lamp", new Vector3(0.35, -1, 0.6), scene);
  lamp.position = new Vector3(-4, 12, -8);
  lamp.intensity = 2.4;
  lamp.diffuse = new Color3(1, 0.9, 0.76);
  let generator: ShadowGenerator | undefined;
  if (shadows) {
    generator = new ShadowGenerator(2048, lamp);
    generator.usePercentageCloserFiltering = true;
    generator.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
    generator.bias = 0.0015;
    generator.normalBias = 0.015;
    generator.getShadowMap()!.renderListPredicate = (m) => m.isVisible && m.isEnabled() && !NO_SHADOW.test(m.name);
  }
  const extras: { dispose(): void }[] = [];
  if (post) {
    if (SSAO2RenderingPipeline.IsSupported) {
      const ssao = new SSAO2RenderingPipeline("contact", scene, { ssaoRatio: 0.5, blurRatio: 1 }, [camera]);
      Object.assign(ssao, { radius: 1.0, totalStrength: 1.1, samples: 16, maxZ: 60, expensiveBlur: true });
      extras.push(ssao);
    }
    const pipeline = new DefaultRenderingPipeline("workshop", true, scene, [camera]);
    pipeline.imageProcessingEnabled = true;
    const ip = pipeline.imageProcessing;
    ip.toneMappingEnabled = true;
    ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
    ip.exposure = 1.25;
    ip.contrast = 1.12;
    ip.vignetteEnabled = true;
    ip.vignetteWeight = 2.2;
    ip.vignetteColor.set(0.08, 0.04, 0.03, 0);
    pipeline.bloomEnabled = true;
    pipeline.bloomThreshold = 0.8;
    pipeline.bloomWeight = 0.35;
    pipeline.bloomKernel = 48;
    pipeline.fxaaEnabled = true;
    extras.push(pipeline);
  }
  return {
    lamp,
    shadows: generator,
    dispose() {
      for (const e of extras) e.dispose();
      generator?.dispose();
      lamp.dispose();
      fill.dispose();
    },
  };
}
