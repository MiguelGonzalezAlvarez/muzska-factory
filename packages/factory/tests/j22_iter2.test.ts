import { describe, expect, test } from "bun:test";
import { VideoJobRequestSchema } from "@muzska/contracts";
import { buildOfflineResearchDossier } from "../src/adapters/firecrawl.ts";
import { buildMediaManifest } from "../src/adapters/media-bridge.ts";
import { DEFAULT_MUZSKA_STYLE_DNA, generateScript } from "../src/agents/scriptwriter.ts";
import { parseCliArgs } from "../src/cli.ts";

describe("joyus22 Iteration 2 — Hero Overlay Tagging & OverlayRenderPolicy", () => {
  test("tags 3-6 hero overlays with templateId and engine: 'auto' and propagates overlayPolicy", async () => {
    const dossier = buildOfflineResearchDossier("Bloodborne", "videogame");
    const script = await generateScript(dossier, DEFAULT_MUZSKA_STYLE_DNA, {
      jobId: "j22-iter2-hero",
      forceDeterministic: true,
    });

    const allScenes = script.acts.flatMap((a) => a.scenes);
    const heroScenes = allScenes.filter(
      (s) =>
        s.hyperFrameOverlay.templateId !== undefined ||
        s.hyperFrameOverlay.engine === "hyperframes",
    );
    expect(heroScenes.length).toBeGreaterThanOrEqual(3);
    expect(heroScenes.length).toBeLessThanOrEqual(6);
    for (const hero of heroScenes) {
      expect(hero.hyperFrameOverlay.engine).toBe("auto");
      expect(hero.hyperFrameOverlay.templateId).toBeDefined();
    }

    const req = VideoJobRequestSchema.parse({
      title: "Bloodborne",
      mediaType: "videogame",
      dryRun: true,
    });
    const manifest = buildMediaManifest(script, req, DEFAULT_MUZSKA_STYLE_DNA, "/tmp/bb-hero.mp4");
    expect(manifest.overlayPolicy).toEqual({
      engine: "auto",
      maxHeroOverlays: 8,
    });

    const manifestHeroes = manifest.scenes.filter(
      (s) => s.hyperFrameOverlay.templateId !== undefined,
    );
    expect(manifestHeroes.length).toBe(heroScenes.length);

    const pillowManifest = buildMediaManifest(
      script,
      req,
      DEFAULT_MUZSKA_STYLE_DNA,
      "/tmp/bb-pillow.mp4",
      { overlayEngine: "pillow" },
    );
    expect(pillowManifest.overlayPolicy?.engine).toBe("pillow");
  });

  test("parses --overlay-engine CLI option and rejects invalid engines", () => {
    const parsed = parseCliArgs(["produce", "Dark Souls II", "--overlay-engine", "hyperframes"]);
    expect(parsed.command).toBe("produce");
    if (parsed.command === "produce") {
      expect(parsed.overlayEngine).toBe("hyperframes");
    }

    expect(() =>
      parseCliArgs(["produce", "Dark Souls II", "--overlay-engine", "remotion"]),
    ).toThrow();
  });
});
