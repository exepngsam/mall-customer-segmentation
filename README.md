<p align="center">
  <img src="docs/readme/hero-banner.svg" alt="Mall Customer Segmentation hero banner showing 200 sample customer points settling into 5 K-Means clusters across Annual Income and Spending Score." width="100%" />
</p>

<p align="center">
  Client-side unsupervised machine learning studio that turns mall customer CSV data into evaluated K-Means and hierarchical segments, EDA charts, and testable marketing hypotheses directly in the browser.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-5.7-FF5A1F?style=flat-square&labelColor=171717" alt="TypeScript 5.7" />
  <img src="https://img.shields.io/badge/React_19-Vite_6-5F5B55?style=flat-square&labelColor=171717" alt="React 19 and Vite 6" />
  <img src="https://img.shields.io/badge/Vitest-26_passed-3F6B4F?style=flat-square&labelColor=171717" alt="Vitest 26 passed" />
  <img src="https://img.shields.io/badge/Licence-TODO-5F5B55?style=flat-square&labelColor=171717" alt="Licence TODO" />
</p>

<p align="center">
  <a href="https://mall-customer-segmentation-two.vercel.app"><strong>Live Demo</strong></a> ·
  <a href="#quick-start"><strong>Quick Start</strong></a> ·
  <a href="#method"><strong>Method</strong></a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/divider-dark.svg" />
    <img src="docs/readme/divider-light.svg" alt="" width="100%" />
  </picture>
</p>

## Demo

<p align="center">
  <img src="docs/readme/demo.gif" alt="Screen recording of the running Mall Customer Segmentation app moving from the dark landing hero into the analytics workspace, changing cluster count k, and inspecting customer segments." width="100%" />
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/divider-dark.svg" />
    <img src="docs/readme/divider-light.svg" alt="" width="100%" />
  </picture>
</p>

## Problem & Objectives

Mall transaction datasets without purchase histories do not come with ground-truth customer labels. Treating all visitors as one average group hides distinct purchasing power and spending behaviour. This project frames segmentation strictly as **unsupervised learning** and keeps identifiers (`CustomerID`) outside all distance calculations.

- **01 Discover Patterns** — Audit data quality (`1.5 × IQR` outliers, duplicates, invalid ranges) and explore distributions, correlations, and gender differences.
- **02 Identify Segments** — Run K-Means (`k-means++`, seed 42) and Agglomerative Hierarchical Clustering (`ward`, `complete`, `average`, `single`) in a Web Worker.
- **03 Drive Decisions** — Compare internal validity indices, profile each cluster in standard-deviation units (`±0.5 SD`), and propose testable marketing hypotheses and KPIs.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/divider-dark.svg" />
    <img src="docs/readme/divider-light.svg" alt="" width="100%" />
  </picture>
</p>

## Features

- **100% Client-Side Privacy** — All CSV parsing, scaling, clustering, and D3 SVG rendering happen in your browser. No backend or third-party analytics.
- **CSV Import & Column Mapping** — Drag-and-drop CSV upload, header variant matching (including `Genre → Gender`), interactive manual mapping, and `Reset to Default`.
- **Automatic Sample Fallback** — When `public/data/Mall_Customers.csv` is absent, runs on a deterministic 200-row seeded sample (`seed = 2025`) with persistent `SAMPLE DATA – not real findings` banners.
- **Complete Academic EDA (§4.1–4.7)** — Searchable/sortable preview table, histograms, box plots, correlation heatmap (`|r| ≥ 0.70` multicollinearity flag), and `3 × 3` pair plot.
- **Interactive Preprocessing (§6)** — Drop or median/mode imputation, deduplication, optional outlier removal, optional Gender encoding (with distance warning), `StandardScaler` (`ddof=0`) or `Min-Max`, plus CSV export with cluster labels.
- **Dual-Algorithm Clustering & Evaluation (§7–8)** — Elbow WCSS curve, Silhouette sweep, interactive dendrogram with cut line, and equal-`k` comparison (`Silhouette`, `Davies-Bouldin`, `Calinski-Harabasz`, `ARI`).

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/divider-dark.svg" />
    <img src="docs/readme/divider-light.svg" alt="" width="100%" />
  </picture>
</p>

## Workflow

<p align="center">
  <img src="docs/readme/workflow.svg" alt="Eight-stage analytical pipeline: Data, Quality, Preprocessing, Scaling, Clustering, Evaluation, Segments, and Actions." width="100%" />
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/divider-dark.svg" />
    <img src="docs/readme/divider-light.svg" alt="" width="100%" />
  </picture>
</p>

## Dataset

- **Source**: [Mall Customer Segmentation Data (Kaggle)](https://www.kaggle.com/datasets/vjchoudhary7/customer-segmentation-tutorial-in-python)
- **Expected Schema**: `200` rows × `5` columns (`CustomerID`, `Gender`, `Age`, `Annual Income (k$)`, `Spending Score (1-100)`).
- **Target Variable**: **None.** There is no ground-truth label or dependent variable. Cluster IDs are generated outputs from unsupervised clustering.
- **Repository Data Status**: `public/data/Mall_Customers.csv` is not committed in this repository (`public/data/.gitkeep` only). Without the Kaggle CSV placed locally or uploaded in the UI, the application uses the deterministic seeded synthetic sample (`seed = 2025`, 200 rows) and marks all views and exports as sample data.

| Feature | Type | Category | Clustering Role |
|---|---|---|---|
| `CustomerID` | Integer | Identifier | Excluded (never clustered) |
| `Gender` | Categorical (`Female` / `Male`) | Demographic | Optional encoding (off by default) |
| `Age` | Integer (`18–70`) | Demographic | Optional (off by default) |
| `Annual Income (k$)` | Numerical | Financial | Included by default |
| `Spending Score (1-100)` | Numerical | Behavioural | Included by default |

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/divider-dark.svg" />
    <img src="docs/readme/divider-light.svg" alt="" width="100%" />
  </picture>
</p>

## Method

1. **Preprocessing & Scaling (`src/ml/preprocessing.ts`)**: Raw rows stay immutable. Invalid values (non-integer `Age`, negative income, scores outside `1–100`) are treated as missing. Default pipeline drops incomplete rows, removes exact duplicates, keeps `1.5 × IQR` outliers, excludes `Gender`, and scales `Annual Income (k$)` + `Spending Score (1-100)` with `StandardScaler` (`ddof = 0`, matching `scikit-learn`).
2. **Choosing `k`**: K-Means sweeps `k = 1 … min(10, distinctRows - 1)` for WCSS (Elbow) and `k = 2 … maxK` for mean Silhouette score, automatically suggesting the `k` with the highest Silhouette score (overridable in the UI).
3. **K-Means (`src/ml/kmeans.ts`)**: `k-means++` initialization, `10` restarts, max `300` iterations, convergence tolerance `1e-4`, fixed seed `42`, and empty-cluster rescue.
4. **Hierarchical Clustering (`src/ml/hierarchical.ts`)**: Agglomerative linkage (`ward`, `complete`, `average`, `single`) with `euclidean`, `manhattan`, or `cosine` distance (`ward` restricted to `euclidean` only; capped at `5,000` rows). Cluster IDs are aligned to K-Means by maximum assignment overlap (`src/ml/metrics.ts`).

<p align="center">
  <img src="docs/readme/kmeans-explainer.svg" alt="Looping K-Means convergence trace showing centroids and cluster assignments updating over 4 real iterations on the default sample dataset." width="100%" />
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/divider-dark.svg" />
    <img src="docs/readme/divider-light.svg" alt="" width="100%" />
  </picture>
</p>

## Results

> **Run settings**: Seeded synthetic sample (`seed = 2025`, 200 rows, 119 Female / 81 Male) · Features: `Annual Income (k$)` + `Spending Score (1-100)` · Scaling: `StandardScaler (ddof = 0)` · `k = 5` (highest silhouette across `k = 2..10`) · K-Means (`k-means++`, `nInit = 10`, `seed = 42`) vs Hierarchical (`ward`, `euclidean`). Generated via `scripts/generate-readme-assets.ts` ([computed-results.json](docs/readme/computed-results.json)).

### Equal-`k` Internal Evaluation (`k = 5`)

*(Internal geometric validity indices — not supervised classification accuracy.)*

| Algorithm | Silhouette (↑) | Davies-Bouldin (↓) | Calinski-Harabasz (↑) | Cluster Sizes (`C0 … C4`) |
|---|---:|---:|---:|---|
| **K-Means** (`k-means++`, seed 42) | **0.6068** | **0.5167** | **364.29** | `36 · 24 · 72 · 30 · 38` |
| **Hierarchical** (`ward`, `euclidean`) | 0.5966 | 0.5271 | 349.60 | `33 · 23 · 75 · 31 · 38` |

- **Adjusted Rand Index (K-Means vs Hierarchical Ward)**: **0.9286** (strong cross-algorithm agreement).

### Segment Profiles (`K-Means`, `k = 5`)

*(Rule-based naming compares each cluster mean to overall sample means: `±0.5 SD` threshold.)*

| Cluster | Count (Share) | Rule Name (`Friendly`) | Mean Age | Mean Income | Mean Score | Female % |
|---|---:|---|---:|---:|---:|---:|
| **C0** | 36 (18.0%) | Lower income · lower spending (*Budget-Conscious*) | 44.2 yrs | 26.5 k$ | 19.4 | 63.9% |
| **C1** | 24 (12.0%) | Lower income · higher spending (*Aspirational Spenders*) | 25.0 yrs | 27.9 k$ | 78.9 | 58.3% |
| **C2** | 72 (36.0%) | Average income · average spending (*Balanced Core*) | 41.6 yrs | 55.8 k$ | 49.0 | 59.7% |
| **C3** | 30 (15.0%) | Higher income · lower spending (*Conservative High-Earners*) | 41.8 yrs | 83.7 k$ | 17.5 | 50.0% |
| **C4** | 38 (19.0%) | Higher income · higher spending (*High-Income High-Spend*) | 31.8 yrs | 87.1 k$ | 83.2 | 63.2% |

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/divider-dark.svg" />
    <img src="docs/readme/divider-light.svg" alt="" width="100%" />
  </picture>
</p>

## Screenshots

<details>
  <summary>Application screenshots (Landing Hero, EDA, Clustering, Customer Segments)</summary>
  <br />
  <p><strong>Landing Hero (<code>#/</code>)</strong></p>
  <img src="docs/readme/screen-landing.png" alt="Dark full-viewport landing hero with SEGMENT navigation, metadata counts, and Explore the Data call to action." width="100%" />
  <br /><br />
  <p><strong>Exploratory Data Analysis (<code>#/workspace/eda</code>)</strong></p>
  <img src="docs/readme/screen-eda.png" alt="Exploratory Data Analysis workspace view displaying distribution histograms and gender bar chart." width="100%" />
  <br /><br />
  <p><strong>Clustering Workspace (<code>#/workspace/clustering</code>)</strong></p>
  <img src="docs/readme/screen-clustering.png" alt="Clustering workspace view showing parameter controls, WCSS Elbow curve, and Silhouette score sweep." width="100%" />
  <br /><br />
  <p><strong>Customer Segments Explorer (<code>#/workspace/segments</code>)</strong></p>
  <img src="docs/readme/screen-segments.png" alt="Customer Segments explorer showing cluster selection tabs, z-score population comparison, and gender mix." width="100%" />
</details>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/divider-dark.svg" />
    <img src="docs/readme/divider-light.svg" alt="" width="100%" />
  </picture>
</p>

## Tech Stack

- **Frontend**: React 19, TypeScript 5.7, Vite 6, Tailwind CSS v4, Lucide React, Hash Routing
- **Visualizations**: Custom responsive SVG charts built with `d3-scale` and `d3-shape`
- **Data & ML Engine**: Papa Parse + pure typed modules in `src/ml/` running off-thread in a Web Worker with result caching
- **Typography**: Self-hosted `Archivo` & `Outfit` (`@fontsource`); `Inter` via Google Fonts on the landing hero
- **Testing & Parity**: Vitest (`26` passing tests) cross-checked against Python `scikit-learn 1.9.1`, `scipy 1.18.0`, and `numpy 2.4.6` (`< 1e-10` tolerance)

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/divider-dark.svg" />
    <img src="docs/readme/divider-light.svg" alt="" width="100%" />
  </picture>
</p>

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. (Optional) Place the Kaggle CSV at public/data/Mall_Customers.csv
#    Without it, the app starts on the seeded 200-row sample dataset.

# 3. Start the local dev server
npm run dev

# 4. Run unit, scikit-learn parity, and render smoke tests
npm test

# 5. Build production static assets into dist/
npm run build
```

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/divider-dark.svg" />
    <img src="docs/readme/divider-light.svg" alt="" width="100%" />
  </picture>
</p>

## Project Structure

<details>
  <summary>Expand repository layout</summary>

```text
├── docs/readme/                  # Animated SVGs, demo GIF, screenshots, computed metrics JSON
├── public/data/                  # Optional drop-in location for Mall_Customers.csv
├── scripts/
│   ├── generate-readme-assets.ts # Computes real metrics & generates animated SVGs
│   └── record-demo-and-verify.py # Headless Chrome CDP recorder + SVG/GIF verification
├── src/
│   ├── ml/                       # Pure typed ML & stats engine + __tests__/ (Vitest + sklearn fixture)
│   ├── workers/                  # Web Worker + deterministic parameter cache
│   ├── state/                    # WorkspaceContext (CSV import, preprocessing, worker lifecycle)
│   ├── router/                   # Hash-based router with smooth editorial route veil
│   ├── components/
│   │   ├── charts/               # D3 SVG chart components + FigureCard wrapper
│   │   └── layout/               # Sidebar/drawer shell, SampleBanner, CsvImportPanel
│   ├── pages/
│   │   ├── LandingPage.tsx       # Dark full-viewport hero (route #/)
│   │   ├── MethodologyPage.tsx   # Warm editorial methodology story (route #/methodology)
│   │   └── workspace/            # 9 lazy-loaded workspace views (#/workspace/*)
│   └── styles/                   # Design tokens, typography, Tailwind, global & print CSS
├── index.html
├── package.json
└── vite.config.ts
```

</details>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/divider-dark.svg" />
    <img src="docs/readme/divider-light.svg" alt="" width="100%" />
  </picture>
</p>

## Limitations & Future Work

- **Small sample size (`200` rows)**: Cluster boundaries can shift if a few observations move or are filtered out.
- **Narrow feature space**: Only `Age`, `Gender`, `Annual Income`, and `Spending Score` exist; there is no purchase frequency, category affinity, or visit recency.
- **No revenue or loyalty claims**: `Spending Score (1-100)` is a mall-assigned index, not currency spent or customer lifetime value.
- **Future work**: Incorporate transaction-level RFM (Recency, Frequency, Monetary) features, test density-based (`DBSCAN`) or probabilistic (`GMM`) models, and validate segment marketing hypotheses via live A/B holdout tests.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/divider-dark.svg" />
    <img src="docs/readme/divider-light.svg" alt="" width="100%" />
  </picture>
</p>

## Author, Acknowledgements & Licence

- **Author**: `TODO: Add full author name` (GitHub: [@exepngsam](https://github.com/exepngsam))
- **College / Course**: `TODO: Add college/university name and course/module code`
- **Acknowledgements**: Kaggle *Mall Customer Segmentation Data* (`vjchoudhary7`); `scikit-learn` & `scipy` reference specifications used for parity verification; `d3-scale`, `d3-shape`, `Papa Parse`, and `Lucide`.
- **Licence**: `TODO: Add a LICENSE file (e.g., MIT) and declare "license" in package.json`
