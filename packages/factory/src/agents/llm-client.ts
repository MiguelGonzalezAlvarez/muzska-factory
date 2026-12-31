export type LlmFetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export type LlmProviderName = "gemini" | "openrouter" | "ollama" | "openai";

export interface TieredLlmOptions {
  geminiApiKey?: string;
  geminiModel?: string;
  openrouterApiKey?: string;
  openrouterModel?: string;
  ollamaHost?: string;
  ollamaModel?: string;
  enableOllama?: boolean;
  openaiApiKey?: string;
  fetchImpl?: LlmFetchLike;
  timeoutMs?: number;
  ollamaTimeoutMs?: number;
}

export interface LlmTextResult {
  provider: LlmProviderName;
  model: string;
  text: string;
}

export class TieredLlmClient {
  private readonly geminiApiKey?: string;
  private readonly geminiModel: string;
  private readonly openrouterApiKey?: string;
  private readonly openrouterModel: string;
  private readonly ollamaHost?: string;
  private readonly ollamaModel: string;
  private readonly openaiApiKey?: string;
  private readonly fetchImpl: LlmFetchLike;
  private readonly timeoutMs: number;
  private readonly ollamaTimeoutMs: number;

  constructor(options: TieredLlmOptions = {}) {
    this.geminiApiKey = options.geminiApiKey ?? process.env.GEMINI_API_KEY;
    this.geminiModel =
      options.geminiModel ?? process.env.GEMINI_MODEL?.trim() ?? "gemini-2.5-flash";
    this.openrouterApiKey = options.openrouterApiKey ?? process.env.OPENROUTER_API_KEY;
    this.openrouterModel =
      options.openrouterModel ??
      process.env.OPENROUTER_MODEL?.trim() ??
      "google/gemma-4-31b-it:free";
    const envOllama = process.env.OLLAMA_HOST?.trim();
    this.ollamaHost =
      options.ollamaHost ??
      (envOllama && envOllama.length > 0
        ? envOllama
        : options.enableOllama
          ? "http://127.0.0.1:11434"
          : undefined);
    this.ollamaModel = options.ollamaModel ?? process.env.OLLAMA_MODEL?.trim() ?? "gemma4:12b";
    this.openaiApiKey = options.openaiApiKey ?? process.env.OPENAI_API_KEY;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.ollamaTimeoutMs = options.ollamaTimeoutMs ?? 45_000;
  }

  public getConfiguredProviders(): LlmProviderName[] {
    const providers: LlmProviderName[] = [];
    if (this.geminiApiKey?.trim()) providers.push("gemini");
    if (this.openrouterApiKey?.trim()) providers.push("openrouter");
    if (this.ollamaHost?.trim()) providers.push("ollama");
    if (this.openaiApiKey?.trim()) providers.push("openai");
    return providers;
  }

  public async generateJson(prompt: string, systemPrompt: string): Promise<LlmTextResult | null> {
    if (this.geminiApiKey?.trim()) {
      const res = await this.tryGemini(prompt, this.geminiApiKey.trim());
      if (res) return res;
    }

    if (this.openrouterApiKey?.trim()) {
      const res = await this.tryOpenRouter(prompt, systemPrompt, this.openrouterApiKey.trim());
      if (res) return res;
    }

    if (this.ollamaHost?.trim()) {
      const res = await this.tryOllama(prompt, systemPrompt, this.ollamaHost.trim());
      if (res) return res;
    }

    if (this.openaiApiKey?.trim()) {
      const res = await this.tryOpenAI(prompt, systemPrompt, this.openaiApiKey.trim());
      if (res) return res;
    }

    return null;
  }

  private async tryGemini(prompt: string, apiKey: string): Promise<LlmTextResult | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.geminiModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const response = await this.fetchImpl(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.8 },
        }),
        signal: controller.signal,
      });
      if (!response.ok) return null;

      const data = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) return null;
      return { provider: "gemini", model: this.geminiModel, text };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  private async tryOpenRouter(
    prompt: string,
    systemPrompt: string,
    apiKey: string,
  ): Promise<LlmTextResult | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchImpl("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
          "HTTP-Referer": "https://github.com/MiguelGonzalezAlvarez/muzska-factory",
          "X-Title": "muzska-factory",
        },
        body: JSON.stringify({
          model: this.openrouterModel,
          temperature: 0.8,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: prompt },
          ],
        }),
        signal: controller.signal,
      });
      if (!response.ok) return null;

      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const text = data.choices?.[0]?.message?.content;
      if (!text) return null;
      return { provider: "openrouter", model: this.openrouterModel, text };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  private async tryOllama(
    prompt: string,
    systemPrompt: string,
    host: string,
  ): Promise<LlmTextResult | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.ollamaTimeoutMs);
    try {
      let base = host;
      while (base.endsWith("/")) {
        base = base.slice(0, -1);
      }
      const response = await this.fetchImpl(`${base}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: this.ollamaModel,
          format: "json",
          stream: false,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: prompt },
          ],
        }),
        signal: controller.signal,
      });
      if (!response.ok) return null;

      const data = (await response.json()) as {
        message?: { content?: string };
      };
      const text = data.message?.content;
      if (!text) return null;
      return { provider: "ollama", model: this.ollamaModel, text };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  private async tryOpenAI(
    prompt: string,
    systemPrompt: string,
    apiKey: string,
  ): Promise<LlmTextResult | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchImpl("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          response_format: { type: "json_object" },
          temperature: 0.8,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: prompt },
          ],
        }),
        signal: controller.signal,
      });
      if (!response.ok) return null;

      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const text = data.choices?.[0]?.message?.content;
      if (!text) return null;
      return { provider: "openai", model: "gpt-4o-mini", text };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
}
