const DEFAULT_RULES = [
  { grade: 'A+', minPercent: 91, maxPercent: 100, remark: 'Outstanding' },
  { grade: 'A', minPercent: 81, maxPercent: 90.99, remark: 'Excellent' },
  { grade: 'B+', minPercent: 71, maxPercent: 80.99, remark: 'Very Good' },
  { grade: 'B', minPercent: 61, maxPercent: 70.99, remark: 'Good' },
  { grade: 'C', minPercent: 51, maxPercent: 60.99, remark: 'Satisfactory' },
  { grade: 'D', minPercent: 33, maxPercent: 50.99, remark: 'Pass' },
  { grade: 'F', minPercent: 0, maxPercent: 32.99, remark: 'Needs Improvement' },
];

export function computeGrade(percentage, gradingRules = DEFAULT_RULES) {
  const rules = gradingRules?.length ? gradingRules : DEFAULT_RULES;
  const pct = Number(percentage) || 0;
  const match = rules.find((r) => pct >= r.minPercent && pct <= r.maxPercent);
  if (match) return match.grade;
  if (pct >= 91) return 'A+';
  if (pct < 33) return 'F';
  return 'D';
}

export function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

export function formatDateISO(date) {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
