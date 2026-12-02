import type { Metadata } from "next";
import { CHILD_IDS, getPerson } from "@/config/family";
import { requireUser } from "@/lib/auth/dal";
import { mathDate } from "@/lib/math/model";
import { familyPopProgress } from "@/lib/math/store";
import { PopTheAnswer } from "@/components/math/PopTheAnswer";
import { finishPopChallenge, setBubbleDifficulty, submitPopAnswer } from "./actions";

export const metadata: Metadata = { title: "Pop the Answer" };

export default async function PopTheAnswerPage() {
  await requireUser();
  const progress = await familyPopProgress();
  const children = CHILD_IDS.map((id) => ({ ...getPerson(id), id }));
  return <PopTheAnswer childrenProfiles={children} initialProgress={progress} saveAnswer={submitPopAnswer} initialDay={mathDate()} finishChallenge={finishPopChallenge} adjustDifficulty={setBubbleDifficulty} />;
}
