import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { assessments, courses, results } from "@/lib/schema";
import { requireRole } from "@/lib/session";
import { listScopedStudents } from "@/lib/queries";
import { getRules, getStudentProgress } from "@/lib/progress";
import { allowRetake } from "@/lib/actions/staff";
import { GradeForm } from "@/components/staff/grade-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, PageHeader } from "@/components/ui/misc";
import { classLabel, formatDate, TOTAL_CLASSES } from "@/lib/utils";
import { ConfirmButton } from "@/components/ui/confirm-button";

export default async function TeacherGrading() {
  const user = await requireRole("TEACHER", "ADMIN");
  const mine = await listScopedStudents(user);
  const ids = mine.map((m) => m.student.id);
  const byId = new Map(mine.map((m) => [m.student.id, m]));
  const queue = ids.length
    ? await db.select({ r: results, a: assessments, c: courses }).from(results)
        .innerJoin(assessments, eq(assessments.id, results.assessmentId))
        .leftJoin(courses, eq(courses.id, assessments.courseId))
        .where(and(inArray(results.studentId, ids), eq(results.status, "submitted")))
    : [];
  const rules = await getRules();
  const failed = ids.length
    ? (await db.select({ r: results, a: assessments }).from(results)
        .innerJoin(assessments, eq(assessments.id, results.assessmentId))
        .where(and(inArray(results.studentId, ids), eq(results.status, "graded"))))
        .filter(({ r, a }) => r.score !== null && (r.score / a.maxScore) * 100 < rules.passMark)
    : [];
  // Written and oral exam: usually sat in person, so the teacher records ONE combined score here for anyone who has
  // reached the last class (works whether or not a written paper was also submitted in the app).
  const [exam] = await db.select().from(assessments).where(eq(assessments.kind, "EXAM"));
  const examCandidates = exam
    ? await Promise.all(
        mine.filter((m) => m.student.status === "active" && m.student.currentClass >= TOTAL_CLASSES)
          .map(async (m) => ({ m, p: await getStudentProgress(m.student.id, m.student.currentClass) }))
      )
    : [];
  const examReady = examCandidates.filter(({ p }) => p.classesCompleted === TOTAL_CLASSES || p.exam?.status === "graded");
  // Recently graded class work, so a mistyped score can be corrected (the change is recorded in the audit log).
  const recent = ids.length
    ? await db.select({ r: results, a: assessments, c: courses }).from(results)
        .innerJoin(assessments, eq(assessments.id, results.assessmentId))
        .leftJoin(courses, eq(courses.id, assessments.courseId))
        .where(and(inArray(results.studentId, ids), eq(results.status, "graded")))
        .orderBy(desc(results.gradedAt)).limit(30)
    : [];

  return (
    <>
      <PageHeader title="Grading" description="Submitted tests and assignments waiting for a score." />
      {queue.length === 0 ? <Empty>Nothing to grade right now.</Empty> : (
        <div className="space-y-4">
          {queue.map(({ r, a, c }) => (
            <Card key={r.id}>
              <CardHeader><CardTitle className="text-base">{byId.get(r.studentId)?.user.name} — {a.title}{c ? ` (${classLabel(c)})` : ""}</CardTitle><p className="text-xs text-gray-500">Submitted {formatDate(r.submittedAt)}</p></CardHeader>
              <CardContent className="space-y-3">
                <p className="whitespace-pre-wrap rounded-md bg-gray-50 p-3 text-sm">{r.submissionText ?? "(no text)"}</p>
                <GradeForm assessmentId={a.id} studentId={r.studentId} max={a.maxScore} />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      {failed.length > 0 && (
        <>
          <h2 className="mb-3 mt-10 text-lg font-semibold">Below pass mark ({rules.passMark}%)</h2>
          <Card><CardContent className="divide-y p-0">
            {failed.map(({ r, a }) => (
              <div key={r.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                <span className="flex-1"><b>{byId.get(r.studentId)?.user.name}</b> · {a.title} · {r.score}/{a.maxScore}</span>
                <form action={allowRetake}><input type="hidden" name="id" value={r.id} /><ConfirmButton size="sm" variant="outline" title="Allow a retake?" message={`${byId.get(r.studentId)?.user.name ?? "The student"}'s score of ${r.score}/${a.maxScore} for ${a.title} is cleared so they can submit again. The cleared score stays in the audit log.`} confirmLabel="Clear score and allow retake">Allow retake</ConfirmButton></form>
              </div>
            ))}
          </CardContent></Card>
        </>
      )}
      {exam && (
        <>
          <h2 className="mb-1 mt-10 text-lg font-semibold">Written &amp; oral exam</h2>
          <p className="mb-3 text-sm text-gray-500">For students who have finished all {TOTAL_CLASSES} classes. Enter one combined score out of {exam.maxScore} after the written paper and the oral.</p>
          {examReady.length === 0 ? <Empty>No student has finished all {TOTAL_CLASSES} classes yet.</Empty> : (
            <Card><CardContent className="divide-y p-0">
              {examReady.map(({ m, p }) => (
                <div key={m.student.id} className="space-y-2 px-5 py-4">
                  <p className="text-sm font-medium">{m.user.name} <span className="font-normal text-gray-500">{p.exam?.status === "graded" ? `· scored ${p.exam.score}/${exam.maxScore}` : p.exam?.status === "submitted" ? "· written paper submitted" : "· not scored yet"}</span></p>
                  <GradeForm assessmentId={exam.id} studentId={m.student.id} max={exam.maxScore} defaultScore={p.exam?.score} defaultFeedback={p.exam?.feedback} />
                </div>
              ))}
            </CardContent></Card>
          )}
        </>
      )}
      {recent.length > 0 && (
        <details className="mt-10 rounded-xl border border-gray-200 bg-white">
          <summary className="cursor-pointer px-5 py-4 text-sm font-semibold text-gray-900">Correct a score you already entered ({recent.length} most recent)</summary>
          <div className="divide-y border-t">
            {recent.map(({ r, a, c }) => (
              <div key={r.id} className="space-y-2 px-5 py-4">
                <p className="text-sm font-medium">{byId.get(r.studentId)?.user.name} <span className="font-normal text-gray-500">· {a.title}{c ? ` (${classLabel(c)})` : ""} · now {r.score}/{a.maxScore}</span></p>
                <GradeForm assessmentId={a.id} studentId={r.studentId} max={a.maxScore} defaultScore={r.score} defaultFeedback={r.feedback} />
              </div>
            ))}
          </div>
        </details>
      )}
    </>
  );
}
