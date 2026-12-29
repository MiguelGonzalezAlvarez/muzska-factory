import { afterEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MediaPipelineManifestSchema, VideoJobRequestSchema } from "@muzska/contracts";
import { buildOfflineResearchDossier } from "../src/adapters/firecrawl.ts";
import {
  DEFAULT_RENDER_TIMEOUT_MS,
  MediaEngineBridge,
  type SubprocessRunner,
  buildMediaManifest,
  parseReportedDuration,
} from "../src/adapters/media-bridge.ts";
import { DEFAULT_MUZSKA_STYLE_DNA, generateScript } from "../src/agents/scriptwriter.ts";

const tempDirs: string[] = [];

function createTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && existsSync(dir)) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe("parseReportedDuration (FAC-1)", () => {
  test("parses multi-line pretty-printed RenderReport JSON", () => {
    const pretty = JSON.stringify(
      {
        output_path: "/tmp/out.mp4",
        duration_seconds: 742.85,
        width: 1920,
        height: 1080,
      },
      null,
      2,
    );
    expect(parseReportedDuration(pretty)).toBe(742.85);
  });

  test("parses log-prefixed multi-line JSON and single-line JSON", () => {
    const logPrefixed = [
      "[media-engine] rendering 44 scenes...",
      "[media-engine] loudnorm complete (-14.1 LUFS)",
      "{",
      '  "outputPath": "/tmp/out.mp4",',
      '  "durationSeconds": 781.2',
      "}",
    ].join("\n");
    expect(parseReportedDuration(logPrefixed)).toBe(781.2);
    expect(parseReportedDuration('{"durationSeconds": 12.5}')).toBe(12.5);
    expect(parseReportedDuration("no duration here")).toBeNull();
  });
});

describe("MediaEngineBridge", () => {
  test("defaults non-smoke render timeout to >= 900_000ms (FAC-2)", () => {
    const bridge = new MediaEngineBridge();
    expect(bridge.timeoutMs).toBeGreaterThanOrEqual(DEFAULT_RENDER_TIMEOUT_MS);
    expect(bridge.timeoutMs).toBeGreaterThanOrEqual(900_000);
  });

  test("builds valid MediaPipelineManifest and invokes uv run media-engine render", async () => {
    const tmp = createTempDir("muzska-bridge-");
    const fakeMediaDir = join(tmp, "media-engine");
    const manifestPath = join(tmp, "manifest.json");
    const outputPath = join(tmp, "out.mp4");
    const dossier = buildOfflineResearchDossier("Dark Souls II", "videogame");
    const script = await generateScript(dossier, DEFAULT_MUZSKA_STYLE_DNA, {
      jobId: "bridge-job-1",
      forceDeterministic: true,
    });
    const request = VideoJobRequestSchema.parse({
      title: "Dark Souls II",
      mediaType: "videogame",
      resolution: "1080p",
      dryRun: false,
    });

    const manifest = buildMediaManifest(script, request, DEFAULT_MUZSKA_STYLE_DNA, outputPath);
    expect(() => MediaPipelineManifestSchema.parse(manifest)).not.toThrow();
    expect(manifest.targetDurationSeconds).toBeGreaterThanOrEqual(720);
    expect(manifest.scenes.length).toBeGreaterThanOrEqual(35);
    // Captions are disabled by default (opt-in only) and breathing maxPauseMs >= 550
    expect(manifest.captions.enabled).toBe(false);
    expect(manifest.captions.burnIn).toBe(false);
    expect(manifest.voiceover.maxPauseMs).toBeGreaterThanOrEqual(550);
    expect(manifest.scenes[0]?.ttsNarration).toBeDefined();
    expect(manifest.scenes[0]?.ttsNarration).not.toContain("¡");
    expect(manifest.scenes[0]?.transitionIn).toBe("hard-cut");
    expect(manifest.scenes[0]?.visualEffect).toBe("bw-zoom");
    expect(manifest.scenes[1]?.transitionIn).toBe("flash-white");
    expect(manifest.scenes[1]?.visualEffect).toBe("explosion");

    // Opt-in captions enabled explicitly
    const captionedManifest = buildMediaManifest(
      script,
      request,
      DEFAULT_MUZSKA_STYLE_DNA,
      outputPath,
      { captions: true },
    );
    expect(captionedManifest.captions.enabled).toBe(true);
    expect(captionedManifest.captions.burnIn).toBe(true);

    mkdirSync(fakeMediaDir, { recursive: true });

    let capturedCmd: string[] = [];
    const mockRunner: SubprocessRunner = async (cmd) => {
      capturedCmd = cmd;
      writeFileSync(outputPath, "fake-mp4-bytes", "utf8");
      return {
        exitCode: 0,
        stdout: JSON.stringify({ output_path: outputPath, duration_seconds: 760.5 }, null, 2),
        stderr: "",
      };
    };

    const bridge = new MediaEngineBridge({
      mediaEngineDir: fakeMediaDir,
      runner: mockRunner,
    });

    const result = await bridge.render(manifest, manifestPath);
    expect(result.success).toBe(true);
    expect(result.durationSeconds).toBe(760.5);
    expect(existsSync(manifestPath)).toBe(true);
    expect(capturedCmd).toEqual([
      "uv",
      "run",
      "media-engine",
      "render",
      manifestPath,
      "--output",
      outputPath,
    ]);
  });

  test("rejects missing durationSeconds in non-smoke mode (FAC-1)", async () => {
    const tmp = createTempDir("muzska-bridge-nodur-");
    const fakeMediaDir = join(tmp, "media-engine");
    mkdirSync(fakeMediaDir, { recursive: true });

    const dossier = buildOfflineResearchDossier("Dark Souls II", "videogame");
    const script = await generateScript(dossier, DEFAULT_MUZSKA_STYLE_DNA, {
      jobId: "bridge-nodur",
      forceDeterministic: true,
    });
    const fullReq = VideoJobRequestSchema.parse({
      title: "Dark Souls II",
      mediaType: "videogame",
      dryRun: false,
    });
    const fullOut = join(tmp, "full.mp4");
    const fullManifest = buildMediaManifest(script, fullReq, DEFAULT_MUZSKA_STYLE_DNA, fullOut);

    const bridge = new MediaEngineBridge({
      mediaEngineDir: fakeMediaDir,
      runner: async () => {
        writeFileSync(fullOut, "mp4-bytes", "utf8");
        return { exitCode: 0, stdout: "render finished without json report", stderr: "" };
      },
    });

    await expect(bridge.render(fullManifest, join(tmp, "manifest.json"))).rejects.toThrow(
      "without reporting durationSeconds",
    );
  });

  test("adds --smoke flag in dry-run mode and rejects under-duration full renders", async () => {
    const tmp = createTempDir("muzska-bridge-smoke-");
    const fakeMediaDir = join(tmp, "media-engine");
    mkdirSync(fakeMediaDir, { recursive: true });

    const dossier = buildOfflineResearchDossier("Morbius", "movie");
    const script = await generateScript(dossier, DEFAULT_MUZSKA_STYLE_DNA, {
      jobId: "bridge-job-2",
      forceDeterministic: true,
    });

    // 1. Smoke mode succeeds with short duration and passes --smoke
    const smokeReq = VideoJobRequestSchema.parse({
      title: "Morbius",
      mediaType: "movie",
      dryRun: true,
    });
    const smokeOut = join(tmp, "smoke.mp4");
    const smokeManifest = buildMediaManifest(script, smokeReq, DEFAULT_MUZSKA_STYLE_DNA, smokeOut);

    let smokeCmd: string[] = [];
    const smokeBridge = new MediaEngineBridge({
      mediaEngineDir: fakeMediaDir,
      runner: async (cmd) => {
        smokeCmd = cmd;
        writeFileSync(smokeOut, "smoke-mp4", "utf8");
        return { exitCode: 0, stdout: '{"durationSeconds": 8.2}', stderr: "" };
      },
    });
    const smokeRes = await smokeBridge.render(smokeManifest, join(tmp, "smoke-manifest.json"));
    expect(smokeRes.smokeMode).toBe(true);
    expect(smokeRes.durationSeconds).toBe(8.2);
    expect(smokeCmd).toContain("--smoke");

    // 2. Non-smoke render returning < 720s must fail validation
    const fullReq = VideoJobRequestSchema.parse({
      title: "Morbius",
      mediaType: "movie",
      dryRun: false,
    });
    const fullOut = join(tmp, "full.mp4");
    const fullManifest = buildMediaManifest(script, fullReq, DEFAULT_MUZSKA_STYLE_DNA, fullOut);
    const shortBridge = new MediaEngineBridge({
      mediaEngineDir: fakeMediaDir,
      runner: async () => {
        writeFileSync(fullOut, "too-short-mp4", "utf8");
        return { exitCode: 0, stdout: '{"durationSeconds": 120}', stderr: "" };
      },
    });

    await expect(shortBridge.render(fullManifest, join(tmp, "full-manifest.json"))).rejects.toThrow(
      "below minimum required",
    );
  });

  test("propagates voiceProvider and voiceRef (and env vars) into media-manifest.json", async () => {
    const dossier = buildOfflineResearchDossier("Monster Hunter World", "videogame");
    const script = await generateScript(dossier, DEFAULT_MUZSKA_STYLE_DNA, {
      jobId: "voice-clone-job",
      forceDeterministic: true,
    });

    const req = VideoJobRequestSchema.parse({
      title: "Monster Hunter World",
      mediaType: "videogame",
      voiceProvider: "local-clone",
      voiceRef: "/tmp/user-voice-ref.wav",
      dryRun: false,
    });

    const manifest = buildMediaManifest(script, req, DEFAULT_MUZSKA_STYLE_DNA, "/tmp/out.mp4");
    expect(manifest.voiceover.provider).toBe("local-clone");
    expect(manifest.voiceover.voice).toBe("/tmp/user-voice-ref.wav");
    expect(manifest.voiceover.referenceAudioPath).toBe("/tmp/user-voice-ref.wav");

    const prevProvider = process.env.MUZSKA_VOICE_PROVIDER;
    const prevRef = process.env.MUZSKA_VOICE_REF_WAV;
    try {
      process.env.MUZSKA_VOICE_PROVIDER = "offline";
      process.env.MUZSKA_VOICE_REF_WAV = "/tmp/env-ref.wav";
      const envReq = VideoJobRequestSchema.parse({
        title: "Monster Hunter World",
        mediaType: "videogame",
        dryRun: false,
      });
      const envManifest = buildMediaManifest(
        script,
        envReq,
        DEFAULT_MUZSKA_STYLE_DNA,
        "/tmp/out2.mp4",
      );
      expect(envManifest.voiceover.provider).toBe("offline");
      expect(envManifest.voiceover.voice).toBe("/tmp/env-ref.wav");
      expect(envManifest.voiceover.referenceAudioPath).toBe("/tmp/env-ref.wav");
    } finally {
      if (prevProvider === undefined) {
        Reflect.deleteProperty(process.env, "MUZSKA_VOICE_PROVIDER");
      } else {
        process.env.MUZSKA_VOICE_PROVIDER = prevProvider;
      }
      if (prevRef === undefined) {
        Reflect.deleteProperty(process.env, "MUZSKA_VOICE_REF_WAV");
      } else {
        process.env.MUZSKA_VOICE_REF_WAV = prevRef;
      }
    }

    // Verify f5-spanish + voiceRefText (both inline and file path + env)
    const tmp = createTempDir("muzska-f5-reftext-");
    const refTextFile = join(tmp, "ref.txt");
    writeFileSync(refTextFile, "Hola, buenos días desde archivo.\n", "utf8");

    const f5FileReq = VideoJobRequestSchema.parse({
      title: "Monster Hunter World",
      mediaType: "videogame",
      voiceProvider: "f5-spanish",
      voiceRef: "/tmp/ref_f5.wav",
      voiceRefText: refTextFile,
      dryRun: false,
    });
    const f5FileManifest = buildMediaManifest(
      script,
      f5FileReq,
      DEFAULT_MUZSKA_STYLE_DNA,
      "/tmp/out-f5.mp4",
    );
    expect(f5FileManifest.voiceover.provider).toBe("f5-spanish");
    expect(f5FileManifest.voiceover.referenceText).toBe("Hola, buenos días desde archivo.");

    const prevRefText = process.env.MUZSKA_VOICE_REF_TEXT;
    try {
      process.env.MUZSKA_VOICE_REF_TEXT = "Texto inline por entorno.";
      const f5EnvReq = VideoJobRequestSchema.parse({
        title: "Monster Hunter World",
        mediaType: "videogame",
        voiceProvider: "f5-spanish",
        dryRun: false,
      });
      const f5EnvManifest = buildMediaManifest(
        script,
        f5EnvReq,
        DEFAULT_MUZSKA_STYLE_DNA,
        "/tmp/out-f5-env.mp4",
      );
      expect(f5EnvManifest.voiceover.referenceText).toBe("Texto inline por entorno.");
    } finally {
      if (prevRefText === undefined) {
        Reflect.deleteProperty(process.env, "MUZSKA_VOICE_REF_TEXT");
      } else {
        process.env.MUZSKA_VOICE_REF_TEXT = prevRefText;
      }
    }
  });
});
