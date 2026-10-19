import { describe, expect, it } from "vitest";
import { type GenerationEvent, HelpGenerationError } from "../application/ports";
import { codeRequest } from "../testing/fixtures";
import { anonymousUserId, ClaudeHelpGenerator, DEFAULT_TUTOR_MODEL } from "./claude-help-generator";
import { renderHelpRequest, TUTOR_SYSTEM_PROMPT } from "./tutor-prompt";

/**
 * Exercises the real Anthropic SDK against a fake HTTP layer that replays the Messages API's
 * server-sent events — no network, no API key.
 */
const sse = (events: object[]) =>
  events.map((e) => `event: ${(e as { type: string }).type}\ndata: ${JSON.stringify(e)}\n\n`).join("");

const streamOf = (text: string, stop: { reason: string; details?: object } = { reason: "end_turn" }) =>
  sse([
    {
      type: "message_start",
      message: {
        id: "msg_1",
        type: "message",
        role: "assistant",
        model: "claude-haiku-5-5",
        content: [],
        stop_reason: null,
        stop_sequence: null,
        usage: { input_tokens: 412, output_tokens: 1 },
      },
    },
    { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
    ...text.split(" ").map((word, i) => ({
      type: "content_block_delta",
      index: 0,
      delta: { type: "text_delta", text: i === 0 ? word : ` ${word}` },
    })),
    { type: "content_block_stop", index: 0 },
    {
      type: "message_delta",
      delta: { stop_reason: stop.reason, stop_sequence: null, stop_details: stop.details ?? null },
      usage: { output_tokens: 37 },
    },
    { type: "message_stop" },
  ]);

const fakeApi = (respond: () => Response) => {
  const requests: Array<{ url: string; body: Record<string, unknown>; headers: Headers }> = [];
  const fetch = async (url: string | URL | Request, init?: RequestInit) => {
    if (init?.signal?.aborted) throw new DOMException("aborted", "AbortError");
    requests.push({ url: String(url), body: JSON.parse(String(init?.body)), headers: new Headers(init?.headers) });
    return respond();
  };
  return { fetch: fetch as typeof globalThis.fetch, requests };
};

const ok = (body: string) => new Response(body, { status: 200, headers: { "content-type": "text/event-stream" } });
const apiError = (status: number, type: string) =>
  new Response(JSON.stringify({ type: "error", error: { type, message: type } }), {
    status,
    headers: { "content-type": "application/json" },
  });

const run = async (generator: ClaudeHelpGenerator, signal?: AbortSignal) => {
  const events: GenerationEvent[] = [];
  for await (const event of generator.generate(codeRequest(), signal)) events.push(event);
  return events;
};

const failureOf = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error("expected a failure");
};

describe("ClaudeHelpGenerator", () => {
  it("sends a lean, cheap request and streams the answer with its usage", async () => {
    const api = fakeApi(() => ok(streamOf("What does your function return?")));
    const generator = new ClaudeHelpGenerator({ apiKey: "test-key", fetch: api.fetch, maxRetries: 0 });

    const events = await run(generator);

    expect(
      events
        .filter((e) => e.type === "text")
        .map((e) => (e.type === "text" ? e.text : ""))
        .join(""),
    ).toBe("What does your function return?");
    expect(events.at(-1)).toMatchObject({
      type: "done",
      usage: { model: "claude-haiku-5-5", inputTokens: 412, outputTokens: 37 },
    });

    const [request] = api.requests;
    expect(request?.url).toContain("/v1/messages");
    expect(request?.body).toMatchObject({
      model: DEFAULT_TUTOR_MODEL,
      max_tokens: 1024,
      output_config: { effort: "low" },
      system: TUTOR_SYSTEM_PROMPT,
      stream: true,
      messages: [{ role: "user", content: renderHelpRequest(codeRequest()) }],
      metadata: { user_id: anonymousUserId("learner-1") },
    });
    // Unsupported or unneeded on Haiku 5.5: sampling params, fallbacks, betas, prefill.
    expect(request?.body).not.toHaveProperty("temperature");
    expect(request?.body).not.toHaveProperty("fallbacks");
    expect(request?.headers.get("anthropic-beta")).toBeNull();
    expect(request?.headers.get("x-api-key")).toBe("test-key");
  });

  it("never sends the learner's real id", () => {
    expect(anonymousUserId("learner-1")).not.toContain("learner-1");
    expect(anonymousUserId("learner-1")).toBe(anonymousUserId("learner-1"));
    expect(anonymousUserId("learner-1")).not.toBe(anonymousUserId("learner-2"));
  });

  it("treats a refusal or a cut-off answer as a failure", async () => {
    const refused = new ClaudeHelpGenerator({
      apiKey: "k",
      maxRetries: 0,
      fetch: fakeApi(() => ok(streamOf("", { reason: "refusal", details: { type: "refusal", category: "cyber" } })))
        .fetch,
    });
    const truncated = new ClaudeHelpGenerator({
      apiKey: "k",
      maxRetries: 0,
      fetch: fakeApi(() => ok(streamOf("Half an", { reason: "max_tokens" }))).fetch,
    });

    expect(await failureOf(run(refused))).toMatchObject({ reason: "refused" });
    expect(await failureOf(run(truncated))).toMatchObject({ reason: "truncated" });
  });

  it.each([
    [401, "authentication_error", "misconfigured"],
    [404, "not_found_error", "misconfigured"],
    [429, "rate_limit_error", "rate_limited"],
    [529, "overloaded_error", "unavailable"],
    [400, "invalid_request_error", "api_error"],
  ])("maps HTTP %i (%s) to %s", async (status, type, reason) => {
    const generator = new ClaudeHelpGenerator({
      apiKey: "k",
      maxRetries: 0,
      fetch: fakeApi(() => apiError(status, type)).fetch,
    });
    const error = await failureOf(run(generator));
    expect(error).toBeInstanceOf(HelpGenerationError);
    expect(error).toMatchObject({ reason });
  });

  it("reports a cancelled request as aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const generator = new ClaudeHelpGenerator({ apiKey: "k", maxRetries: 0, fetch: fakeApi(() => ok("")).fetch });
    expect(await failureOf(run(generator, controller.signal))).toMatchObject({ reason: "aborted" });
  });
});

describe("tutor prompt", () => {
  it("wraps learner input as data and states the task", () => {
    const hint = renderHelpRequest(codeRequest());
    expect(hint).toContain("Task: give hint level 3 of 4.");
    expect(hint).toContain("<learner_attempt>\ndef add(a, b):\n    print(a + b)\n</learner_attempt>");
    expect(hint).not.toContain("<error_output>");

    const explain = renderHelpRequest(codeRequest({ kind: "explain_error", errorOutput: "TypeError: boom" }));
    expect(explain).toContain("Task: explain the error");
    expect(explain).toContain("<error_output>\nTypeError: boom\n</error_output>");
  });

  it("keeps the system prompt free of per-request data", () => {
    expect(TUTOR_SYSTEM_PROMPT).not.toMatch(/learner-1|\d{4}-\d{2}-\d{2}/);
  });
});
