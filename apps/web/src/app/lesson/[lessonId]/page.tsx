import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LessonPlayer } from "@/components/lesson/lesson-player";
import { getContainer } from "@/server/container";
import { requireLearner } from "@/server/session";

export const metadata: Metadata = { title: "Lesson" };

export default async function LessonPage({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await params;
  const { profile } = await requireLearner();

  const session = await getContainer().learning.startLesson.execute({ learnerId: profile.id, lessonId });
  if (!session.ok) redirect("/learn");

  return <LessonPlayer initial={session.value} gamificationMode={profile.gamificationMode} tutorName="Byte" />;
}
