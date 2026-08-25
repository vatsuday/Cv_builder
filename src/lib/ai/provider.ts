/* Provider abstraction: the rest of the app never imports an AI SDK directly. */

export type AiRole = "user" | "assistant";
export interface AiMessage { role: AiRole; content: string }

export interface AiRequest {
  model: string;
  system: string;
  messages: AiMessage[];
  maxTokens: number;
  temperature?: number;
  signal?: AbortSignal;
}

export interface AiUsage { inputTokens: number; outputTokens: number }
export interface AiCompletion { text: string; usage: AiUsage }

export interface AiProvider {
  readonly name: string;
  complete(req: AiRequest): Promise<AiCompletion>;
  /** Yields text deltas; resolves usage when the stream ends. */
  stream(req: AiRequest, onDelta: (text: string) => void): Promise<AiCompletion>;
}

export class AiProviderError extends Error {
  constructor(message: string, readonly retryable: boolean, readonly status?: number) {
    super(message);
  }
}

/** Rough token estimate for budgeting context (≈4 chars/token for English). */
export const estimateTokens = (s: string) => Math.ceil(s.length / 4);
