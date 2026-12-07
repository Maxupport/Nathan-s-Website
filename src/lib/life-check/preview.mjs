// Project on the server before serialization. Never send the hidden four results,
// overall grade, or ranking to a visitor who has not requested their PDF.
export function importantPreview(fullReport, important) {
  if (!Array.isArray(important) || important.length !== 2 || new Set(important).size !== 2) throw new Error('請選擇兩個最在意的面向。');
  const selected = important.map(id => {
    const matches = fullReport.dimensions.filter(d => d.id === id);
    if (matches.length !== 1) throw new Error('找不到重要面向的結果。');
    const d = matches[0];
    return {
      id: d.id, name: d.name, symbol: d.symbol, grade: d.grade, label: d.label,
      important: true, estimated: d.estimated, answeredCount: d.answeredCount,
      title: d.title, description: d.description.split(/\n\s*\n/)[0], action: d.action,
    };
  });
  return {version: fullReport.version, copyVersion: fullReport.copyVersion, dimensions: selected};
}
