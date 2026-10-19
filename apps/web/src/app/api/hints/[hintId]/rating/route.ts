import { z } from "zod";
import { getContainer } from "@/server/container";
import { getCurrentUser } from "@/server/session";

const bodySchema = z.object({ helpful: z.boolean() });

/** 👍/👎 on a hint. Lets us compare lesson hints and AI hints with real data. */
export async function POST(request: Request, { params }: { params: Promise<{ hintId: string }> }): Promise<Response> {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not signed in" }, { status: 401 });

  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Invalid request" }, { status: 400 });

  const { hintId } = await params;
  const result = await getContainer().tutoring.rateHint.execute({
    learnerId: user.id,
    hintId,
    helpful: body.data.helpful,
  });
  return result.ok ? new Response(null, { status: 204 }) : Response.json({ error: "Not found" }, { status: 404 });
}
