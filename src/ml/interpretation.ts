import {
  AlgorithmMetrics,
  CorrelationMatrix,
  DescriptiveStats,
  GenderNumericalSummary,
  PreprocessedRecord,
  QualityReport,
  SegmentProfile,
  SegmentRecommendation,
} from './types';
import { computeMean, computeStd, quantileLinear } from './stats';

export function interpretHistogram(stat: DescriptiveStats): string {
  const skewHint =
    stat.mean - stat.median > 0.2 * stat.sampleStd
      ? 'right-skewed (upper tail extends higher than the median)'
      : stat.median - stat.mean > 0.2 * stat.sampleStd
        ? 'left-skewed (lower tail extends below the median)'
        : 'roughly symmetric around its centre';

  return `${stat.feature} spans ${stat.min.toFixed(0)} to ${stat.max.toFixed(0)} (mean ${stat.mean.toFixed(1)}, median ${stat.median.toFixed(1)}, SD ${stat.sampleStd.toFixed(1)}), appearing ${skewHint}.`;
}

export function interpretCorrelation(corr: CorrelationMatrix): string {
  const multi = corr.pairs.filter((p) => p.highMulticollinearity);
  const strongest = [...corr.pairs].sort((a, b) => Math.abs(b.r) - Math.abs(a.r))[0];

  const multiNote =
    multi.length > 0
      ? `Potential multicollinearity detected (|r| >= 0.70): ${multi.map((p) => `${p.a} vs ${p.b} (r = ${p.r.toFixed(2)})`).join('; ')}.`
      : 'No pair reaches the |r| >= 0.70 multicollinearity threshold, so numerical features contribute non-redundant variance.';

  if (!strongest) return multiNote;
  const strength =
    Math.abs(strongest.r) >= 0.5
      ? 'moderate-to-strong'
      : Math.abs(strongest.r) >= 0.25
        ? 'weak-to-moderate'
        : 'very weak';
  const dir = strongest.r >= 0 ? 'positive' : 'negative';

  return `The strongest linear association is ${strength} ${dir} between ${strongest.a} and ${strongest.b} (r = ${strongest.r.toFixed(2)}). ${multiNote} Correlation reflects linear co-variation only and does not imply causation.`;
}

export function interpretGenderDifferences(summaries: GenderNumericalSummary[]): string {
  const female = summaries.find((s) => s.gender === 'Female');
  const male = summaries.find((s) => s.gender === 'Male');
  if (!female || !male || female.count === 0 || male.count === 0) {
    return 'Insufficient data across both gender categories to compare group distributions.';
  }

  const incDiff = female.stats['Annual Income (k$)'].mean - male.stats['Annual Income (k$)'].mean;
  const spendDiff =
    female.stats['Spending Score (1-100)'].mean - male.stats['Spending Score (1-100)'].mean;

  const incNote =
    Math.abs(incDiff) < 2
      ? 'mean annual income is similar across both groups'
      : incDiff > 0
        ? `Female records show higher mean income by ${incDiff.toFixed(1)} k$`
        : `Male records show higher mean income by ${Math.abs(incDiff).toFixed(1)} k$`;

  const spendNote =
    Math.abs(spendDiff) < 2
      ? 'mean spending scores are nearly identical'
      : spendDiff > 0
        ? `Female records average ${spendDiff.toFixed(1)} points higher in spending score`
        : `Male records average ${Math.abs(spendDiff).toFixed(1)} points higher in spending score`;

  return `Female records account for ${female.count} and Male records for ${male.count}. Descriptively, ${incNote}, while ${spendNote}. No formal hypothesis test is reported here, so observed gaps are descriptive rather than statistically verified.`;
}

export function summarizeQualityImpact(report: QualityReport): string[] {
  const findings: string[] = [];
  const totalMissing = report.missingByColumn.reduce((s, c) => s + c.missingCount, 0);

  if (totalMissing === 0) {
    findings.push('Zero missing cells detected across all 5 attributes; no row dropping or imputation alters sample size.');
  } else {
    findings.push(
      `${totalMissing} missing cell(s) found; dropping or imputing incomplete rows changes the effective sample size prior to scaling.`
    );
  }

  if (report.exactDuplicateCount > 0 || report.duplicateIdCount > 0) {
    findings.push(
      `Detected ${report.exactDuplicateCount} exact duplicate row(s) and ${report.duplicateIdCount} repeated CustomerID(s); removing exact duplicates prevents artificial weighting of identical points in centroid updates.`
    );
  } else {
    findings.push('All rows and CustomerIDs are unique with no exact duplicate distortion.');
  }

  const totalOutliers = report.outliers.reduce((s, o) => s + o.outlierCount, 0);
  if (totalOutliers > 0) {
    findings.push(
      `The 1.5 × IQR rule flagged ${totalOutliers} outlier value(s). Because K-Means centroids minimize squared distance, extreme points can pull centroids if removed or retained; keep them unless they represent data-entry errors.`
    );
  } else {
    findings.push('No values exceed the 1.5 × IQR fences on numerical attributes.');
  }

  return findings;
}

export function interpretEvaluationComparison(
  km: AlgorithmMetrics,
  hc: AlgorithmMetrics,
  ari: number
): string {
  const silDiff = km.silhouette - hc.silhouette;
  const dbDiff = km.daviesBouldin - hc.daviesBouldin; // lower is better
  const chDiff = km.calinskiHarabasz - hc.calinskiHarabasz;

  const silNote =
    Math.abs(silDiff) < 0.015
      ? `Silhouette scores are effectively tied (K-Means ${km.silhouette.toFixed(3)} vs Hierarchical ${hc.silhouette.toFixed(3)}).`
      : silDiff > 0
        ? `K-Means achieves higher cluster cohesion/separation on Silhouette (${km.silhouette.toFixed(3)} vs ${hc.silhouette.toFixed(3)}).`
        : `Hierarchical clustering achieves higher Silhouette (${hc.silhouette.toFixed(3)} vs ${km.silhouette.toFixed(3)}).`;

  const dbNote =
    Math.abs(dbDiff) < 0.03
      ? `Davies-Bouldin values are comparable (${km.daviesBouldin.toFixed(3)} vs ${hc.daviesBouldin.toFixed(3)}).`
      : dbDiff < 0
        ? `K-Means scores better (lower) on Davies-Bouldin (${km.daviesBouldin.toFixed(3)} vs ${hc.daviesBouldin.toFixed(3)}).`
        : `Hierarchical scores better (lower) on Davies-Bouldin (${hc.daviesBouldin.toFixed(3)} vs ${km.daviesBouldin.toFixed(3)}).`;

  const chNote =
    chDiff > 0
      ? `Calinski-Harabasz favours K-Means (${km.calinskiHarabasz.toFixed(1)} vs ${hc.calinskiHarabasz.toFixed(1)}).`
      : `Calinski-Harabasz favours Hierarchical (${hc.calinskiHarabasz.toFixed(1)} vs ${km.calinskiHarabasz.toFixed(1)}).`;

  const agreement =
    ari >= 0.8
      ? `strong agreement (ARI = ${ari.toFixed(3)})`
      : ari >= 0.5
        ? `moderate agreement (ARI = ${ari.toFixed(3)})`
        : `notable divergence (ARI = ${ari.toFixed(3)})`;

  return `${silNote} ${dbNote} ${chNote} Between-algorithm assignment overlap shows ${agreement}. These are internal geometric indices (not supervised accuracy) and should be weighed alongside cluster size balance and marketing interpretability.`;
}

function classifyZ(z: number): 'Higher' | 'Lower' | 'Average' {
  if (z >= 0.5) return 'Higher';
  if (z <= -0.5) return 'Lower';
  return 'Average';
}

function deriveFriendlyName(
  incLevel: 'Higher' | 'Lower' | 'Average',
  spendLevel: 'Higher' | 'Lower' | 'Average'
): string | null {
  if (incLevel === 'Higher' && spendLevel === 'Higher') return 'High-Income High-Spend';
  if (incLevel === 'Higher' && spendLevel === 'Lower') return 'Conservative High-Earners';
  if (incLevel === 'Lower' && spendLevel === 'Higher') return 'Aspirational Spenders';
  if (incLevel === 'Lower' && spendLevel === 'Lower') return 'Budget-Conscious';
  if (incLevel === 'Average' && spendLevel === 'Average') return 'Balanced Core';
  return null;
}

export function buildSegmentProfiles(
  records: PreprocessedRecord[],
  labels: number[],
  k: number,
  algorithmLabel: string
): SegmentProfile[] {
  const total = records.length;
  const allAges = records.map((r) => r.Age);
  const allInc = records.map((r) => r['Annual Income (k$)']);
  const allSpend = records.map((r) => r['Spending Score (1-100)']);

  const popAgeMean = computeMean(allAges);
  const popAgeStd = computeStd(allAges, 1) || 1;
  const popIncMean = computeMean(allInc);
  const popIncStd = computeStd(allInc, 1) || 1;
  const popSpendMean = computeMean(allSpend);
  const popSpendStd = computeStd(allSpend, 1) || 1;

  const rawProfiles = Array.from({ length: k }, (_, clusterId) => {
    const members = records.filter((_, i) => labels[i] === clusterId);
    const count = members.length;
    const sharePct = total > 0 ? (count / total) * 100 : 0;

    const ages = members.map((m) => m.Age).sort((a, b) => a - b);
    const incs = members.map((m) => m['Annual Income (k$)']).sort((a, b) => a - b);
    const spends = members.map((m) => m['Spending Score (1-100)']).sort((a, b) => a - b);

    const ageMean = count > 0 ? computeMean(ages) : 0;
    const incMean = count > 0 ? computeMean(incs) : 0;
    const spendMean = count > 0 ? computeMean(spends) : 0;

    const ageZ = (ageMean - popAgeMean) / popAgeStd;
    const incZ = (incMean - popIncMean) / popIncStd;
    const spendZ = (spendMean - popSpendMean) / popSpendStd;

    const incLevel = classifyZ(incZ);
    const spendLevel = classifyZ(spendZ);
    const ageLevel = classifyZ(ageZ);

    const femaleCount = members.filter((m) => m.Gender === 'Female').length;
    const maleCount = count - femaleCount;

    return {
      clusterId,
      count,
      sharePct,
      incLevel,
      spendLevel,
      ageLevel,
      baseRuleName: `${incLevel} income · ${spendLevel.toLowerCase()} spending`,
      friendlyName: deriveFriendlyName(incLevel, spendLevel),
      age: {
        mean: ageMean,
        median: count > 0 ? quantileLinear(ages, 0.5) : 0,
        zScore: ageZ,
      },
      income: {
        mean: incMean,
        median: count > 0 ? quantileLinear(incs, 0.5) : 0,
        zScore: incZ,
      },
      spending: {
        mean: spendMean,
        median: count > 0 ? quantileLinear(spends, 0.5) : 0,
        zScore: spendZ,
      },
      genderMix: {
        femaleCount,
        maleCount,
        femalePct: count > 0 ? (femaleCount / count) * 100 : 0,
        malePct: count > 0 ? (maleCount / count) * 100 : 0,
      },
      algorithmLabel,
    };
  });

  // Disambiguate identical (income, spending) names by appending age level
  const nameCounts = new Map<string, number>();
  for (const p of rawProfiles) {
    nameCounts.set(p.baseRuleName, (nameCounts.get(p.baseRuleName) ?? 0) + 1);
  }

  return rawProfiles.map((p) => {
    const duplicateBase = (nameCounts.get(p.baseRuleName) ?? 0) > 1;
    const ageQualifier =
      p.ageLevel === 'Higher'
        ? 'Older cohort'
        : p.ageLevel === 'Lower'
          ? 'Younger cohort'
          : 'Mid-age cohort';
    const ruleName = duplicateBase ? `${p.baseRuleName} · ${ageQualifier}` : p.baseRuleName;
    return {
      clusterId: p.clusterId,
      count: p.count,
      sharePct: p.sharePct,
      ruleName,
      friendlyName: p.friendlyName,
      age: p.age,
      income: p.income,
      spending: p.spending,
      genderMix: p.genderMix,
      algorithmLabel: p.algorithmLabel,
    };
  });
}

export function buildSegmentRecommendations(profiles: SegmentProfile[]): SegmentRecommendation[] {
  return profiles.map((seg) => {
    const incZ = seg.income.zScore;
    const spendZ = seg.spending.zScore;
    const ageZ = seg.age.zScore;
    const evidence = `n = ${seg.count} (${seg.sharePct.toFixed(1)}% of active sample); mean income ${seg.income.mean.toFixed(1)} k$ (${incZ >= 0 ? '+' : ''}${incZ.toFixed(2)} SD), mean spending score ${seg.spending.mean.toFixed(1)} (${spendZ >= 0 ? '+' : ''}${spendZ.toFixed(2)} SD), mean age ${seg.age.mean.toFixed(1)} yrs.`;

    if (incZ >= 0.5 && spendZ >= 0.5) {
      return {
        clusterId: seg.clusterId,
        segmentName: seg.ruleName,
        evidence,
        hypothesisAction:
          'Hypothesis to test: early-access product previews and curated high-margin bundles may sustain engagement among customers combining high capacity and high spending score.',
        channelOrOffer: 'In-mall concierge previews, priority event invitations, curated seasonal lookbooks.',
        kpi: 'Campaign redemption rate & repeat mall-visit frequency over 60 days.',
        experiment: 'Split Cluster members 50/50 into early-access invite vs standard email newsletter and measure coupon/event check-in lift.',
      };
    }

    if (incZ >= 0.5 && spendZ <= -0.5) {
      return {
        clusterId: seg.clusterId,
        segmentName: seg.ruleName,
        evidence,
        hypothesisAction:
          'Hypothesis to test: quality-anchored incentives or experiential events may encourage higher conversion from high-income visitors who currently score low on mall spending.',
        channelOrOffer: 'Targeted experience vouchers (dining + retail bundles) via direct email or app push.',
        kpi: 'Voucher activation rate & cross-category basket count.',
        experiment: 'A/B test quality-assurance messaging vs experiential dining-plus-retail bundle over 4 weeks.',
      };
    }

    if (incZ <= -0.5 && spendZ >= 0.5) {
      return {
        clusterId: seg.clusterId,
        segmentName: seg.ruleName,
        evidence,
        hypothesisAction:
          'Hypothesis to test: time-limited promotional drops and accessible price-tier bundles may match the high engagement profile of lower-income, high-scoring visitors.',
        channelOrOffer: 'Short-window flash promotions, entry-tier bundle pricing, social/SMS alerts.',
        kpi: 'Promo click-to-redemption rate & promotion-period footfall share.',
        experiment: 'Randomized holdout test comparing 48-hour flash bundle alerts against a no-alert control group.',
      };
    }

    if (incZ <= -0.5 && spendZ <= -0.5) {
      return {
        clusterId: seg.clusterId,
        segmentName: seg.ruleName,
        evidence,
        hypothesisAction:
          'Hypothesis to test: value-focused essentials promotions and clear percentage-off discounts may increase participation from price-sensitive visitors.',
        channelOrOffer: 'Weekend value coupons, essential-goods multi-buy offers, mall directory flyers.',
        kpi: 'Coupon redemption rate & campaign cost per redemption.',
        experiment: 'Test tiered threshold discount (e.g., spend-and-save coupon) vs flat-item markdown over two weekend cycles.',
      };
    }

    const ageHint =
      ageZ <= -0.5
        ? 'Because this group skews younger than average, digital-first mobile offers are worth testing.'
        : ageZ >= 0.5
          ? 'Because this group skews older than average, clear print/email reminders and convenience perks are worth testing.'
          : 'Balanced demographic spread supports multi-channel broad-appeal testing.';

    return {
      clusterId: seg.clusterId,
      segmentName: seg.ruleName,
      evidence,
      hypothesisAction: `Hypothesis to test: cross-category seasonal promotions may shift mid-range visitors toward higher engagement. ${ageHint}`,
      channelOrOffer: 'Seasonal multi-store passport campaign, cross-category gift-with-purchase.',
      kpi: 'Multi-store participation rate & campaign engagement rate.',
      experiment: 'Compare multi-store passport challenge against single-category reminder across matched customer halves.',
    };
  });
}

export const DATASET_LIMITATIONS: string[] = [
  'Small sample size (200 records in the canonical dataset): cluster boundaries can shift noticeably if a few observations move or are removed.',
  'Limited feature space (only Age, Gender, Annual Income, and Spending Score): no transaction frequency, basket size, category affinity, or visit recency.',
  'Single-mall cross-sectional snapshot: patterns observed here cannot be generalized across regions, online channels, or seasons without fresh validation.',
  'Sensitivity to preprocessing and k: including Gender or changing scaling/k directly alters distance geometry and resulting segment assignments.',
  'Spending Score is a mall-assigned index (1–100), not actual currency spent, revenue, loyalty, or customer lifetime value.',
];
