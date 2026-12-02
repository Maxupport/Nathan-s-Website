export type Answer = number | null;
export type Dimension = { id: string; name: string; short: string; symbol: string; action: string };
export type Question = { id: string; dimension: string; title: string; options: string[] };
export type Letter = { grade: string; label: string };
export type LifeReport = {
  version: string; overall: Letter; summary: string;
  dimensions: (Dimension & Letter & { estimated: boolean; answeredCount?: number; important: boolean; description: string })[];
  priority: string[]; strength: string[]; careerInvitation: boolean; sample?: boolean;
};
