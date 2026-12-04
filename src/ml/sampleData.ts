import { RawRow } from './types';

function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), t | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function normalSample(rng: () => number, mean: number, std: number): number {
  const u1 = Math.max(1e-9, rng());
  const u2 = rng();
  const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  return mean + z * std;
}

function clampInt(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

/**
 * Generates a deterministic 200-row seeded synthetic sample matching the
 * Mall_Customers.csv schema. Clearly flagged as sample data everywhere in the UI.
 */
export function generateSeededSampleRows(seed = 2025): RawRow[] {
  const rng = mulberry32(seed);
  const archetypes = [
    { count: 35, ageMean: 45, ageStd: 11, incMean: 26, incStd: 6, spendMean: 20, spendStd: 8, femaleProb: 0.6 },
    { count: 24, ageMean: 25, ageStd: 5, incMean: 26, incStd: 6, spendMean: 79, spendStd: 9, femaleProb: 0.58 },
    { count: 72, ageMean: 42, ageStd: 14, incMean: 55, incStd: 8, spendMean: 49, spendStd: 7, femaleProb: 0.59 },
    { count: 38, ageMean: 32, ageStd: 4, incMean: 86, incStd: 12, spendMean: 82, spendStd: 9, femaleProb: 0.55 },
    { count: 31, ageMean: 41, ageStd: 10, incMean: 88, incStd: 14, spendMean: 18, spendStd: 8, femaleProb: 0.45 },
  ];

  const generated: Array<{
    Gender: string;
    Age: number;
    income: number;
    spending: number;
  }> = [];

  for (const arch of archetypes) {
    for (let i = 0; i < arch.count; i++) {
      const gender = rng() < arch.femaleProb ? 'Female' : 'Male';
      const age = clampInt(normalSample(rng, arch.ageMean, arch.ageStd), 18, 70);
      const income = clampInt(normalSample(rng, arch.incMean, arch.incStd), 15, 137);
      const spending = clampInt(normalSample(rng, arch.spendMean, arch.spendStd), 1, 99);
      generated.push({ Gender: gender, Age: age, income, spending });
    }
  }

  // Deterministic Fisher-Yates shuffle by income-agnostic order so IDs aren't clustered
  for (let i = generated.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [generated[i], generated[j]] = [generated[j], generated[i]];
  }

  return generated.map((item, idx) => ({
    rowIndex: idx + 1,
    CustomerID: String(idx + 1),
    Gender: item.Gender,
    Age: String(item.Age),
    'Annual Income (k$)': String(item.income),
    'Spending Score (1-100)': String(item.spending),
  }));
}

export function generateSampleCsvString(seed = 2025): string {
  const rows = generateSeededSampleRows(seed);
  const header = 'CustomerID,Gender,Age,Annual Income (k$),Spending Score (1-100)';
  const lines = rows.map(
    (r) =>
      `${r.CustomerID},${r.Gender},${r.Age},${r['Annual Income (k$)']},${r['Spending Score (1-100)']}`
  );
  return [header, ...lines].join('\n');
}
