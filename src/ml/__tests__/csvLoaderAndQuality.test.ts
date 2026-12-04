import { describe, expect, it } from 'vitest';
import { applyColumnMapping, parseCsvText } from '../csvLoader';
import { assessDataQuality } from '../quality';
import { generateSampleCsvString } from '../sampleData';

describe('csvLoader and data quality checks', () => {
  it('parses the 200-row seeded sample dataset cleanly', () => {
    const csv = generateSampleCsvString(2025);
    const parsed = parseCsvText(csv, { fileName: 'sample.csv', isSample: true });
    expect(parsed.ok).toBe(true);
    expect(parsed.rows).toHaveLength(200);
    expect(parsed.metadata?.isSample).toBe(true);

    const quality = assessDataQuality(parsed.rows!);
    expect(quality.totalRows).toBe(200);
    expect(quality.validForClusteringCount).toBe(200);
    expect(quality.exactDuplicateCount).toBe(0);
    expect(quality.duplicateIdCount).toBe(0);
  });

  it('accepts harmless header variants such as Genre for Gender', () => {
    const lines = ['customer_id,Genre,age,annual income,spending score'];
    for (let i = 1; i <= 12; i++) {
      lines.push(`${i},${i % 2 === 0 ? 'Female' : 'Male'},${20 + i},${30 + i * 2},${40 + i}`);
    }
    const parsed = parseCsvText(lines.join('\n'), { fileName: 'variants.csv', isSample: false });
    expect(parsed.ok).toBe(true);
    expect(parsed.metadata?.columnMapping.Gender).toBe('Genre');
    expect(parsed.rows).toHaveLength(12);
  });

  it('requests manual mapping when headers cannot be matched automatically', () => {
    const csv = 'c1,c2,c3,c4,c5\n1,Female,25,30,60\n2,Male,30,40,70';
    const parsed = parseCsvText(csv, { fileName: 'custom.csv', isSample: false });
    expect(parsed.ok).toBe(false);
    expect(parsed.needsColumnMapping).toBe(true);
    expect(parsed.headers).toEqual(['c1', 'c2', 'c3', 'c4', 'c5']);

    const mapped = applyColumnMapping(
      parsed.rawObjectRows!,
      {
        CustomerID: 'c1',
        Gender: 'c2',
        Age: 'c3',
        'Annual Income (k$)': 'c4',
        'Spending Score (1-100)': 'c5',
      },
      {
        fileName: 'custom.csv',
        isSample: false,
        sourceName: 'Uploaded',
        sourceUrl: '',
        accessDate: '',
        rawHeaders: parsed.headers!,
      }
    );
    expect(mapped.ok).toBe(true);
    expect(mapped.rows).toHaveLength(2);
  });

  it('rejects empty files and HTML payloads with clear next steps', () => {
    const emptyRes = parseCsvText('   ', { fileName: 'empty.csv', isSample: false });
    expect(emptyRes.ok).toBe(false);
    expect(emptyRes.nextStep).toBeTruthy();

    const htmlRes = parseCsvText('<!DOCTYPE html><html></html>', {
      fileName: 'bad.csv',
      isSample: false,
    });
    expect(htmlRes.ok).toBe(false);
    expect(htmlRes.error).toContain('HTML');
  });

  it('reports missing values, exact duplicates, duplicate IDs, invalid values, and <10 valid block', () => {
    const csv = [
      'CustomerID,Gender,Age,Annual Income (k$),Spending Score (1-100)',
      '1,Female,25,40,80',
      '1,Female,25,40,80', // exact duplicate + duplicate ID
      '1,Male,30,50,60', // duplicate ID only
      '4,fem,22.5,-5,150', // inconsistent gender, float age, negative income, score > 100
      '5,,30,45,50', // missing gender
    ].join('\n');

    const parsed = parseCsvText(csv, { fileName: 'dirty.csv', isSample: false });
    expect(parsed.ok).toBe(true);
    const quality = assessDataQuality(parsed.rows!);
    expect(quality.exactDuplicateCount).toBe(1);
    expect(quality.duplicateIdCount).toBe(1);
    expect(quality.duplicateIds[0].rows).toEqual([1, 2, 3]);
    expect(quality.inconsistentCategories).toHaveLength(1);
    expect(quality.invalidValues.length).toBeGreaterThanOrEqual(3);
    expect(quality.overallStatus).toBe('blocked');
    expect(quality.blockingReason).toContain('At least 10');
  });
});
