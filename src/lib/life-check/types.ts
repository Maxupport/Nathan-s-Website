export type Answer = number | null;
export type Dimension = { id: string; name: string; short: string; symbol: string };
export type Question = { id: string; dimension: string; title: string; options: string[] };
export type Letter = { grade: string; label: string; title?: string };
export type LifeReport = {
  version: string; copyVersion?: string; opening?: string; invitation?: string; closing?: string; overall: Letter; summary: string;
  dimensions: (Dimension & Letter & { action: string; estimated: boolean; answeredCount?: number; title?: string; prompt?: string; important: boolean; description: string })[];
  priority: string[]; strength: string[]; careerInvitation: boolean; sample?: boolean;
};
export type ImportantPreview = {
  version: string; copyVersion?: string;
  dimensions: (Omit<LifeReport['dimensions'][number], 'short'>)[];
};
