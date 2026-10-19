import { z } from "zod";
import { getContainer } from "@/server/container";
import { toHelpRequest } from "@/server/hint-request";
import { getCurrentUser, getLearnerProfile } from "@/server/session";

const bodySchema = z.object({
  kind: z.enum(["hint", "explain_error"]).default("hint"),
  sessionId: z.string().min(1).max(100),
  exerciseId: z.string().min(1).max(100),
  attempt: z.string().max(10_000).optional(),
  errorOutput: z.string().max(5_000).optional(),
});

/**
 * Streams help from Byte as plain text. Metadata travels in headers so the body can stream:
 * X-Hint-Id (for ratings), X-Hint-Level, X-Hint-Max-Level, X-Hint-Source ("ai" | "authored"), X-Hint-Has-More.
 */
export async function POST(request: Request): Promise<Response> {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not signed in" }, { status: 401 });
  const profile = await getLearnerProfile(user.id);
  if (!profile) return Response.json({ error: "Finish onboarding first" }, { status: 403 });

  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  const { kind, sessionId, exerciseId, attempt, errorOutput } = body.data;

  const { learning, tutoring } = getContainer();
  const context = await learning.requestHint.execute({ learnerId: user.id, sessionId, exerciseId, kind });
  if (!context.ok) return Response.json({ error: context.error.message }, { status: 409 });

  // If the learner leaves, the request is aborted and we stop paying for tokens nobody reads.
  const help = await tutoring.giveHelp.execute(
    toHelpRequest(context.value, profile, { kind, sessionId, attempt, errorOutput }),
    request.signal,
  );

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const chunk of help.chunks) controller.enqueue(encoder.encode(chunk));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Hint-Id": help.hintId,
      "X-Hint-Level": String(help.level),
      "X-Hint-Max-Level": String(help.maxLevel),
      "X-Hint-Source": help.source,
      "X-Hint-Has-More": String(help.hasMore),
    },
  });
}
