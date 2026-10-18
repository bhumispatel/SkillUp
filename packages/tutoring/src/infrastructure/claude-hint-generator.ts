import Anthropic from "@anthropic-ai/sdk";
import type { HintGenerator } from "../application/ports";
import type { HintRequest } from "../domain/hint";
import { renderHintRequest, TUTOR_SYSTEM_PROMPT } from "./tutor-prompt";

export const DEFAULT_TUTOR_MODEL = "claude-opus-5-5";

/**
 * Streams hints from Claude. Errors and refusals are thrown so the GiveHint use case can fall
 * back to the authored hint.
 */
export class ClaudeHintGenerator implements HintGenerator {
  readonly #client: Anthropic;

  constructor(
    apiKey: string,
    private readonly model: string = DEFAULT_TUTOR_MODEL,
  ) {
    this.#client = new Anthropic({ apiKey, timeout: 30_000, maxRetries: 1 });
  }

  async *generate(request: HintRequest): AsyncIterable<string> {
    const stream = this.#client.beta.messages.stream({
      model: this.model,
      max_tokens: 4000,
      // Hints are short, chat-style answers: low effort keeps them fast and cheap.
      output_config: { effort: "low" },
      // Server-side fallback: if the model declines for policy reasons, the API retries on a fallback model.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: TUTOR_SYSTEM_PROMPT,
      messages: [{ role: "user", content: renderHintRequest(request) }],
    });

    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        yield event.delta.text;
      }
    }

    const message = await stream.finalMessage();
    if (message.stop_reason === "refusal") {
      throw new Error(`Tutor request was declined (${message.stop_details?.category ?? "unknown"})`);
    }
  }
}
