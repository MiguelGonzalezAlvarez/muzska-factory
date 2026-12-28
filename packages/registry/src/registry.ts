import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  type ModelTag,
  ModelTagSchema,
  type ModelVersion,
  ModelVersionSchema,
  type MuzskaStyleDNA,
  MuzskaStyleDNASchema,
} from "@muzska/contracts";

export interface RegistryEvent {
  timestamp: string;
  action: "register" | "tag" | "promote" | "rollback";
  version: string;
  previousVersion: string | null;
  tag: ModelTag | null;
  reason?: string;
}

interface RegistryIndex {
  versions: string[];
  aliases: {
    "@champion": string | null;
    "@challenger": string | null;
  };
  history: RegistryEvent[];
}

function parseRegistryIndex(raw: unknown): RegistryIndex {
  if (typeof raw !== "object" || raw === null) {
    throw new Error("Invalid registry index: expected object");
  }
  const obj = raw as Record<string, unknown>;
  const versions = Array.isArray(obj.versions)
    ? obj.versions.filter((v): v is string => typeof v === "string")
    : [];
  const rawAliases =
    typeof obj.aliases === "object" && obj.aliases !== null
      ? (obj.aliases as Record<string, unknown>)
      : {};
  const champion = typeof rawAliases["@champion"] === "string" ? rawAliases["@champion"] : null;
  const challenger =
    typeof rawAliases["@challenger"] === "string" ? rawAliases["@challenger"] : null;
  const history = Array.isArray(obj.history) ? (obj.history as RegistryEvent[]) : [];

  return {
    versions,
    aliases: {
      "@champion": champion,
      "@challenger": challenger,
    },
    history,
  };
}

export interface RegisterModelInput {
  version?: string;
  description: string;
  styleDna: MuzskaStyleDNA;
  hyperparameters?: Record<string, string | number | boolean>;
  parentVersion?: string | null;
  tag?: ModelTag;
  createdAt?: string;
}

export interface PromotionResult {
  previousChampion: string | null;
  newChampion: string;
  promotedAt: string;
}

export interface RollbackResult {
  previousChampion: string | null;
  restoredChampion: string;
  rolledBackAt: string;
}

function atomicWriteJson(filePath: string, data: unknown): void {
  const tempPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tempPath, `${JSON.stringify(data, null, 2)}\n`, "utf-8");
  renameSync(tempPath, filePath);
}

function parseVersionNumber(version: string): number | null {
  const match = /^v(\d+)$/.exec(version);
  if (!match || !match[1]) {
    return null;
  }
  return Number.parseInt(match[1], 10);
}

export class ModelRegistry {
  public readonly baseDir: string;
  private readonly versionsDir: string;
  private readonly indexPath: string;

  constructor(baseDir: string = resolve(process.cwd(), "registry/models")) {
    this.baseDir = baseDir;
    this.versionsDir = join(this.baseDir, "versions");
    this.indexPath = join(this.baseDir, "index.json");
    mkdirSync(this.versionsDir, { recursive: true });
  }

  private readIndex(): RegistryIndex {
    if (!existsSync(this.indexPath)) {
      return {
        versions: [],
        aliases: {
          "@champion": null,
          "@challenger": null,
        },
        history: [],
      };
    }
    const raw = JSON.parse(readFileSync(this.indexPath, "utf-8")) as unknown;
    return parseRegistryIndex(raw);
  }

  private writeIndex(index: RegistryIndex): void {
    mkdirSync(this.baseDir, { recursive: true });
    atomicWriteJson(this.indexPath, parseRegistryIndex(index));
  }

  private getVersionPath(version: string): string {
    const safeVersion = version.replace(/[^a-zA-Z0-9._-]/g, "_");
    return join(this.versionsDir, `${safeVersion}.json`);
  }

  private readVersionFile(version: string): ModelVersion | null {
    const filePath = this.getVersionPath(version);
    if (!existsSync(filePath)) {
      return null;
    }
    const raw = JSON.parse(readFileSync(filePath, "utf-8")) as unknown;
    return ModelVersionSchema.parse(raw);
  }

  private writeVersionFile(model: ModelVersion): void {
    mkdirSync(this.versionsDir, { recursive: true });
    atomicWriteJson(this.getVersionPath(model.version), ModelVersionSchema.parse(model));
  }

  private nextVersionName(index: RegistryIndex): string {
    let maxVersion = 0;
    for (const v of index.versions) {
      const parsed = parseVersionNumber(v);
      if (parsed !== null && parsed > maxVersion) {
        maxVersion = parsed;
      }
    }
    return `v${maxVersion + 1}`;
  }

  private syncVersionTags(index: RegistryIndex, version: string): ModelVersion {
    const model = this.readVersionFile(version);
    if (!model) {
      throw new Error(`Model version not found on disk: ${version}`);
    }
    const tags: ModelTag[] = [];
    if (index.aliases["@champion"] === version) {
      tags.push("@champion");
    }
    if (index.aliases["@challenger"] === version) {
      tags.push("@challenger");
    }
    if (tags.length === 0) {
      tags.push("@archived");
    }
    const updated: ModelVersion = { ...model, tags };
    this.writeVersionFile(updated);
    return updated;
  }

  public bootstrapFromPreset(
    presetPath: string = resolve(process.cwd(), "registry/presets/muzska_v1.json"),
    description = "Baseline Muzska89 Poniendo a Parir Style DNA v1",
  ): ModelVersion {
    const existingChampion = this.getChampion();
    if (existingChampion) {
      return existingChampion;
    }
    if (!existsSync(presetPath)) {
      throw new Error(`Style DNA preset not found: ${presetPath}`);
    }
    const raw = JSON.parse(readFileSync(presetPath, "utf-8")) as unknown;
    const styleDna = MuzskaStyleDNASchema.parse(raw);

    return this.register({
      version: styleDna.version || "v1",
      description,
      styleDna,
      hyperparameters: {
        targetWpm: styleDna.pacing.targetWpm,
        minDurationSeconds: styleDna.pacing.minDurationSeconds,
        minWordCount: styleDna.pacing.minWordCount,
        visualCueIntervalSeconds: styleDna.pacing.visualCueIntervalSeconds,
        maxPauseMs: styleDna.pacing.maxPauseMs,
      },
      tag: "@champion",
    });
  }

  public register(input: RegisterModelInput): ModelVersion {
    const index = this.readIndex();
    const version = input.version ?? this.nextVersionName(index);

    if (index.versions.includes(version)) {
      throw new Error(`Model version already exists: ${version}`);
    }

    const validatedStyle = MuzskaStyleDNASchema.parse({
      ...input.styleDna,
      version,
    });

    const createdAt = input.createdAt ?? new Date().toISOString();
    const initialTag: ModelTag =
      input.tag ?? (index.aliases["@champion"] === null ? "@champion" : "@challenger");

    const previousChampion = index.aliases["@champion"];
    const previousChallenger = index.aliases["@challenger"];

    const model: ModelVersion = ModelVersionSchema.parse({
      version,
      createdAt,
      description: input.description,
      tags: [initialTag],
      styleDna: validatedStyle,
      hyperparameters: input.hyperparameters ?? {},
      parentVersion: input.parentVersion ?? previousChampion,
    });

    this.writeVersionFile(model);
    index.versions.push(version);

    if (initialTag === "@champion") {
      index.aliases["@champion"] = version;
      if (previousChampion && previousChampion !== version) {
        this.syncVersionTags(index, previousChampion);
      }
    } else if (initialTag === "@challenger") {
      index.aliases["@challenger"] = version;
      if (previousChallenger && previousChallenger !== version) {
        this.syncVersionTags(index, previousChallenger);
      }
    }

    index.history.push({
      timestamp: createdAt,
      action: "register",
      version,
      previousVersion: previousChampion,
      tag: initialTag,
      reason: input.description,
    });

    this.writeIndex(index);
    return this.syncVersionTags(index, version);
  }

  public resolveTag(tag: ModelTag): string | null {
    const index = this.readIndex();
    if (tag === "@champion") {
      return index.aliases["@champion"];
    }
    if (tag === "@challenger") {
      return index.aliases["@challenger"];
    }
    const archived = this.listVersions().filter((v) => v.tags.includes("@archived"));
    const latest = archived.at(-1);
    return latest ? latest.version : null;
  }

  public getVersion(versionOrTag: string): ModelVersion | null {
    const parsedTag = ModelTagSchema.safeParse(versionOrTag);
    if (parsedTag.success) {
      const resolved = this.resolveTag(parsedTag.data);
      return resolved ? this.readVersionFile(resolved) : null;
    }
    return this.readVersionFile(versionOrTag);
  }

  public getChampion(): ModelVersion | null {
    return this.getVersion("@champion");
  }

  public getChallenger(): ModelVersion | null {
    return this.getVersion("@challenger");
  }

  public listVersions(): ModelVersion[] {
    const index = this.readIndex();
    const models: ModelVersion[] = [];
    for (const version of index.versions) {
      const model = this.readVersionFile(version);
      if (model) {
        models.push(model);
      }
    }
    return models.sort((a, b) => {
      const numA = parseVersionNumber(a.version);
      const numB = parseVersionNumber(b.version);
      if (numA !== null && numB !== null) {
        return numA - numB;
      }
      return a.createdAt.localeCompare(b.createdAt);
    });
  }

  public setTag(version: string, tag: ModelTag, reason?: string): ModelVersion {
    const index = this.readIndex();
    if (!index.versions.includes(version)) {
      throw new Error(`Cannot tag unknown model version: ${version}`);
    }

    const previousChampion = index.aliases["@champion"];
    const previousChallenger = index.aliases["@challenger"];

    if (tag === "@champion") {
      index.aliases["@champion"] = version;
      if (index.aliases["@challenger"] === version) {
        index.aliases["@challenger"] = null;
      }
    } else if (tag === "@challenger") {
      if (index.aliases["@champion"] === version) {
        throw new Error(
          `Version ${version} is already @champion; rollback or promote another version first.`,
        );
      }
      index.aliases["@challenger"] = version;
    } else if (tag === "@archived") {
      if (index.aliases["@champion"] === version) {
        index.aliases["@champion"] = null;
      }
      if (index.aliases["@challenger"] === version) {
        index.aliases["@challenger"] = null;
      }
    }

    const affected = new Set<string>([version]);
    if (previousChampion) affected.add(previousChampion);
    if (previousChallenger) affected.add(previousChallenger);

    for (const v of affected) {
      if (index.versions.includes(v)) {
        this.syncVersionTags(index, v);
      }
    }

    index.history.push({
      timestamp: new Date().toISOString(),
      action: "tag",
      version,
      previousVersion: tag === "@champion" ? previousChampion : previousChallenger,
      tag,
      reason,
    });

    this.writeIndex(index);
    const updated = this.readVersionFile(version);
    if (!updated) {
      throw new Error(`Failed to reload version ${version} after tagging`);
    }
    return updated;
  }

  public promote(challengerVersion?: string, reason?: string): PromotionResult {
    const index = this.readIndex();
    const targetVersion = challengerVersion ?? index.aliases["@challenger"];
    if (!targetVersion) {
      throw new Error("No @challenger version available to promote.");
    }
    if (!index.versions.includes(targetVersion)) {
      throw new Error(`Cannot promote unknown model version: ${targetVersion}`);
    }

    const previousChampion = index.aliases["@champion"];
    const promotedAt = new Date().toISOString();

    index.aliases["@champion"] = targetVersion;
    if (index.aliases["@challenger"] === targetVersion) {
      index.aliases["@challenger"] = null;
    }

    this.syncVersionTags(index, targetVersion);
    if (previousChampion && previousChampion !== targetVersion) {
      this.syncVersionTags(index, previousChampion);
    }

    index.history.push({
      timestamp: promotedAt,
      action: "promote",
      version: targetVersion,
      previousVersion: previousChampion,
      tag: "@champion",
      reason: reason ?? `Promoted ${targetVersion} to @champion`,
    });

    this.writeIndex(index);

    return {
      previousChampion,
      newChampion: targetVersion,
      promotedAt,
    };
  }

  public rollback(targetVersion: string, reason?: string): RollbackResult {
    const index = this.readIndex();
    if (!index.versions.includes(targetVersion)) {
      throw new Error(`Cannot rollback to unknown model version: ${targetVersion}`);
    }

    const previousChampion = index.aliases["@champion"];
    const rolledBackAt = new Date().toISOString();

    index.aliases["@champion"] = targetVersion;
    if (index.aliases["@challenger"] === targetVersion) {
      index.aliases["@challenger"] = null;
    }

    this.syncVersionTags(index, targetVersion);
    if (previousChampion && previousChampion !== targetVersion) {
      this.syncVersionTags(index, previousChampion);
    }

    index.history.push({
      timestamp: rolledBackAt,
      action: "rollback",
      version: targetVersion,
      previousVersion: previousChampion,
      tag: "@champion",
      reason:
        reason ?? `Rolled back @champion from ${previousChampion ?? "none"} to ${targetVersion}`,
    });

    this.writeIndex(index);

    return {
      previousChampion,
      restoredChampion: targetVersion,
      rolledBackAt,
    };
  }

  public getHistory(): RegistryEvent[] {
    return this.readIndex().history;
  }
}
