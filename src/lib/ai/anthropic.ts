import Anthropic from "@anthropic-ai/sdk";
import { AiProviderError, type AiCompletion, type AiProvider, type AiRequest } from "./provider";

function mapError(e: unknown): AiProviderError {
  const status = (e as { status?: number })?.status;
  if (status === 429 || status === 529 || (status !== undefined && status >= 500)) return new AiProviderError("The AI service is busy. Please try again in a moment.", true, status);
  if (status === 401 || status === 403) return new AiProviderError("AI service is not configured correctly.", false, status);
  if ((e as Error)?.name === "AbortError") return new AiProviderError("The request was cancelled.", false);
  return new AiProviderError("The AI service returned an error.", false, status);
}

export class AnthropicProvider implements AiProvider {
  readonly name = "anthropic";
  private client: Anthropic;
  constructor(apiKey: string) {
    this.client = new Anthropic({ apiKey, maxRetries: 0 }); // retries handled centrally in runAi
  }

  async complete(req: AiRequest): Promise<AiCompletion> {
    try {
      const res = await this.client.messages.create(
        { model: req.model, system: req.system, messages: req.messages, max_tokens: req.maxTokens, temperature: req.temperature ?? 0.4 },
        { signal: req.signal },
      );
      const text = res.content.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join("");
      return { text, usage: { inputTokens: res.usage.input_tokens, outputTokens: res.usage.output_tokens } };
    } catch (e) {
      throw mapError(e);
    }
  }

  async stream(req: AiRequest, onDelta: (t: string) => void): Promise<AiCompletion> {
    try {
      const stream = this.client.messages.stream(
        { model: req.model, system: req.system, messages: req.messages, max_tokens: req.maxTokens, temperature: req.temperature ?? 0.4 },
        { signal: req.signal },
      );
      stream.on("text", onDelta);
      const final = await stream.finalMessage();
      const text = final.content.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join("");
      return { text, usage: { inputTokens: final.usage.input_tokens, outputTokens: final.usage.output_tokens } };
    } catch (e) {
      throw mapError(e);
    }
  }
}
