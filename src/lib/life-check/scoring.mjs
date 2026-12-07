import { dimensions, questions, VERSION } from './content.mjs';
import { reportActions } from './report-actions.mjs';

const bands = [
  [90, 'A+', '高度滿足'], [80, 'A', '相當滿足'], [70, 'A−', '大致滿足'],
  [60, 'B+', '整體尚可，部分值得調整'], [50, 'B', '滿足與不滿足並存'],
  [40, 'B−', '有較明顯的期待落差'], [30, 'C+', '多項需要尚未被滿足'],
  [20, 'C', '滿足程度偏低'], [0, 'C−', '值得優先照顧']
];
export function grade(score) {
  if (!Number.isFinite(score) || score < 0 || score > 100) throw new Error('Invalid score');
  const [, letter, label] = bands.find(([min]) => score >= min);
  return { grade: letter, label };
}
export function validate(answers, important) {
  if (!Array.isArray(answers) || answers.length !== questions.length || answers.some(a => a !== null && (!Number.isInteger(a) || a < 0 || a > 3))) throw new Error('請完成題目，或選擇暫不回答。');
  if (!Array.isArray(important) || important.length !== 2 || new Set(important).size !== 2 || important.some(id => !dimensions.some(d => d.id === id))) throw new Error('請選擇兩個最在意的面向。');
}
export function evaluate(answers, important) {
  validate(answers, important);
  const scores = dimensions.map(d => {
    const selected = questions.flatMap((q, i) => q.dimension === d.id && answers[i] !== null ? [answers[i]] : []);
    const score = selected.length ? selected.reduce((a, b) => a + b, 0) / selected.length / 3 * 100 : null;
    return { ...d, score, answered: selected.length, weight: important.includes(d.id) ? 1.5 : 1 };
  });
  const valid = scores.filter(d => d.score !== null);
  if (valid.length < 4) throw new Error('至少回答四個面向，才能整理完整結果。請返回補答。');
  const total = valid.reduce((s, d) => s + d.score * d.weight, 0) / valid.reduce((s, d) => s + d.weight, 0);
  const ranked = [...valid].sort((a, b) => a.score - b.score || b.weight - a.weight);
  const priority = ranked.filter(d => d.score < 60).slice(0, 2);
  const strength = [...valid].sort((a,b) => b.score-a.score).filter(d => d.score >= 60).slice(0, 1);
  const career = valid.find(d => d.id === 'career');
  const careerInvitation = Boolean(career && (career.score < 50 || (career.score < 60 && career.weight > 1)));
  const summary = priority.length
    ? `你的回答顯示，${priority.map(d => `「${d.name}」`).join('和')}的現況與期待還有一些距離。可以先從其中一件你希望改變的小事開始，不必一次整理好所有事情。`
    : '你目前多數生活面向大致符合期待。可以回頭看看，是哪些人、選擇與日常安排，支持著現在的你。';
  return { total, scores, priority, strength, careerInvitation, summary };
}
// Only grade labels and curated prose leave the server; raw scores remain internal.
export function report(answers, important) {
  const result = evaluate(answers, important);
  return {
    version: VERSION, overall: grade(result.total), summary: result.summary,
    dimensions: result.scores.map(({ score, answered, weight, ...d }) => ({
      ...d, action: reportActions[d.id], ...(score === null ? { grade: '—', label: '尚未作答' } : grade(score)),
      estimated: answered > 0 && answered < 3, answeredCount: answered, important: weight > 1,
      description: score === null ? '這次未提供答案，因此不推測你的狀態。' : score < 40 ? `你對${d.name}的回答反映出一些尚未被滿足的需要。可以先辨認自己最在意的部分，再思考能得到哪些支持。` : score < 70 ? `你對${d.name}有些滿足，也有希望調整的地方。留意哪些需要已被照顧，哪些期待還想多留一點空間。` : `你目前對${d.name}大致感到滿足。可以想想，哪些條件讓你覺得踏實，又有哪些值得繼續保留。`
    })),
    priority: result.priority.map(d => d.id), strength: result.strength.map(d => d.id), careerInvitation: result.careerInvitation
  };
}
