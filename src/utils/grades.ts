import type { Subject } from '../types';

export interface SubjectGradeSummary {
  currentAverage: number | null; // Weighted average on graded assessments (on scale)
  evaluatedWeight: number;       // Sum of weights of graded assessments (%)
  totalDefinedWeight: number;    // Sum of all defined assessment weights (%)
  remainingWeight: number;       // 100 - evaluatedWeight
  neededAverageForTarget: number | null; // Avg grade needed on remainingWeight to reach targetGrade
  isOnTrack: boolean | null;
}

/**
 * Calculates a subject's current weighted grade based on graded assessments,
 * plus the average score needed on remaining assessments to hit targetGrade.
 */
export function calculateSubjectGrade(subject: Subject): SubjectGradeSummary {
  const totalDefinedWeight = subject.assessments.reduce((acc, a) => acc + (a.weight || 0), 0);
  const graded = subject.assessments.filter((a) => a.grade !== null && !Number.isNaN(a.grade));

  if (graded.length === 0) {
    return {
      currentAverage: null,
      evaluatedWeight: 0,
      totalDefinedWeight,
      remainingWeight: Math.max(0, 100 - 0),
      neededAverageForTarget: subject.targetGrade,
      isOnTrack: null,
    };
  }

  const evaluatedWeight = graded.reduce((acc, a) => acc + (a.weight || 0), 0);

  // If weights are provided (>0), compute weighted average; otherwise simple mean
  let currentAverage: number;
  if (evaluatedWeight > 0) {
    const weightedSum = graded.reduce((acc, a) => acc + (a.grade as number) * (a.weight || 0), 0);
    currentAverage = weightedSum / evaluatedWeight;
  } else {
    const sum = graded.reduce((acc, a) => acc + (a.grade as number), 0);
    currentAverage = sum / graded.length;
  }

  const remainingWeight = Math.max(0, 100 - evaluatedWeight);
  let neededAverageForTarget: number | null = null;
  if (remainingWeight > 0 && evaluatedWeight > 0) {
    const earnedPoints = graded.reduce(
      (acc, a) => acc + (a.grade as number) * ((a.weight || 0) / 100),
      0
    );
    neededAverageForTarget = (subject.targetGrade - earnedPoints) / (remainingWeight / 100);
  }

  return {
    currentAverage: Number(currentAverage.toFixed(2)),
    evaluatedWeight,
    totalDefinedWeight,
    remainingWeight,
    neededAverageForTarget:
      neededAverageForTarget !== null ? Number(neededAverageForTarget.toFixed(2)) : null,
    isOnTrack: currentAverage >= subject.targetGrade - 0.25,
  };
}

export interface OverallGPASummary {
  weightedAverage: number | null;
  gradedCredits: number;
  totalCredits: number;
  gradedSubjectCount: number;
  totalSubjectCount: number;
}

/**
 * Calculates overall academic GPA weighted by subject credits.
 */
export function calculateWeightedGPA(subjects: Subject[]): OverallGPASummary {
  const totalCredits = subjects.reduce((sum, s) => sum + (s.credits || 0), 0);
  let weightedSum = 0;
  let gradedCredits = 0;
  let gradedSubjectCount = 0;

  for (const subject of subjects) {
    const { currentAverage } = calculateSubjectGrade(subject);
    if (currentAverage !== null) {
      const credits = subject.credits > 0 ? subject.credits : 1;
      weightedSum += currentAverage * credits;
      gradedCredits += credits;
      gradedSubjectCount += 1;
    }
  }

  return {
    weightedAverage:
      gradedCredits > 0 ? Number((weightedSum / gradedCredits).toFixed(2)) : null,
    gradedCredits,
    totalCredits,
    gradedSubjectCount,
    totalSubjectCount: subjects.length,
  };
}
