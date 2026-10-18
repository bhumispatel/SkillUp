import { z } from "zod";
import { getContainer } from "@/server/container";
import { toHintRequest } from "@/server/hint-request";
import { getCurrentUser, getLearnerProfile } from "@/server/session";

const bodySchema = z.object({
  sessionId: z.string().min(1),
  exerciseId: z.string().min(1),
  attempt: z.string().max(10_000).optional(),
  errorOutput: z.string().max(10_000).optional(),
});

/** Streams a hint from Byte, the tutor, as plain text. Level and source travel in headers. */
export async function POST(request: Request): Promise<Response> {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not signed in" }, { status: 401 });
  const profile = await getLearnerProfile(user.id);
  if (!profile) return Response.json({ error: "Finish onboarding first" }, { status: 403 });

  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Invalid request" }, { status: 400 });

  const { learning, tutoring } = getContainer();
  const context = await learning.requestHint.execute({
    learnerId: user.id,
    sessionId: body.data.sessionId,
    exerciseId: body.data.exerciseId,
  });
  if (!context.ok) return Response.json({ error: context.error.message }, { status: 409 });

  const hint = await tutoring.giveHint.execute(toHintRequest(context.value, profile, body.data));

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const chunk of hint.chunks) controller.enqueue(encoder.encode(chunk));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Hint-Level": String(hint.level),
      "X-Hint-Source": hint.source,
    },
  });
}
