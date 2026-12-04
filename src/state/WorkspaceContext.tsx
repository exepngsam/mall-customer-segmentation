import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ClusteringPipelineResult,
  ColumnMapping,
  DatasetMetadata,
  DEFAULT_PREPROCESSING_CONFIG,
  DistanceMetric,
  HierarchicalLinkage,
  PreprocessedData,
  PreprocessingConfig,
  QualityReport,
  RawRow,
} from '../ml/types';
import { applyColumnMapping, parseCsvText } from '../ml/csvLoader';
import { generateSampleCsvString } from '../ml/sampleData';
import { assessDataQuality } from '../ml/quality';
import { preprocessDataset } from '../ml/preprocessing';
import { ClusteringClient } from '../ml/clusteringClient';

export interface PendingMappingState {
  fileName: string;
  headers: string[];
  rawObjectRows: Record<string, string>[];
  suggestedMapping: Partial<ColumnMapping>;
}

interface WorkspaceContextValue {
  isReady: boolean;
  rawRows: RawRow[];
  metadata: DatasetMetadata;
  qualityReport: QualityReport;
  preprocessingConfig: PreprocessingConfig;
  preprocessed: PreprocessedData;
  requestedK: number | null;
  linkage: HierarchicalLinkage;
  metric: DistanceMetric;
  activeAlgorithm: 'kmeans' | 'hierarchical';
  selectedClusterId: number | null;
  clusteringResult: ClusteringPipelineResult | null;
  isClustering: boolean;
  parseError: { error: string; nextStep?: string } | null;
  pendingMapping: PendingMappingState | null;

  setAccessDate: (date: string) => void;
  setPreprocessingConfig: React.Dispatch<React.SetStateAction<PreprocessingConfig>>;
  setRequestedK: (k: number | null) => void;
  setLinkage: (linkage: HierarchicalLinkage) => void;
  setMetric: (metric: DistanceMetric) => void;
  setActiveAlgorithm: (algo: 'kmeans' | 'hierarchical') => void;
  setSelectedClusterId: (id: number | null) => void;
  importCsvText: (csvText: string, fileName: string) => void;
  importCsvFile: (file: File) => Promise<void>;
  confirmManualMapping: (mapping: ColumnMapping) => void;
  cancelManualMapping: () => void;
  clearParseError: () => void;
  resetToDefault: () => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function buildInitialSampleState(): { rows: RawRow[]; metadata: DatasetMetadata } {
  const sampleCsv = generateSampleCsvString(2025);
  const parsed = parseCsvText(sampleCsv, {
    fileName: 'Sample_Mall_Customers.csv',
    isSample: true,
    sourceName: 'Seeded Synthetic Sample (Kaggle schema)',
    sourceUrl: 'https://www.kaggle.com/datasets/vjchoudhary7/customer-segmentation-tutorial-in-python',
    accessDate: '',
  });
  return {
    rows: parsed.rows ?? [],
    metadata: parsed.metadata!,
  };
}

export const WorkspaceProvider: React.FC<{
  children: React.ReactNode;
  initialClusteringResult?: ClusteringPipelineResult | null;
}> = ({ children, initialClusteringResult = null }) => {
  const initial = useMemo(() => buildInitialSampleState(), []);
  const [isReady, setIsReady] = useState(false);
  const [rawRows, setRawRows] = useState<RawRow[]>(initial.rows);
  const [metadata, setMetadata] = useState<DatasetMetadata>(initial.metadata);
  const [preprocessingConfig, setPreprocessingConfig] = useState<PreprocessingConfig>(
    DEFAULT_PREPROCESSING_CONFIG
  );
  const [requestedK, setRequestedK] = useState<number | null>(null);
  const [linkage, setLinkageState] = useState<HierarchicalLinkage>('ward');
  const [metric, setMetricState] = useState<DistanceMetric>('euclidean');
  const [activeAlgorithm, setActiveAlgorithm] = useState<'kmeans' | 'hierarchical'>('kmeans');
  const [selectedClusterId, setSelectedClusterId] = useState<number | null>(null);
  const [clusteringResult, setClusteringResult] = useState<ClusteringPipelineResult | null>(
    initialClusteringResult
  );
  const [isClustering, setIsClustering] = useState(false);
  const [parseError, setParseError] = useState<{ error: string; nextStep?: string } | null>(null);
  const [pendingMapping, setPendingMapping] = useState<PendingMappingState | null>(null);

  const clientRef = useRef<ClusteringClient | null>(null);
  const isSampleRef = useRef<boolean>(initial.metadata.isSample);
  isSampleRef.current = metadata.isSample;

  const loadDefaultDataset = useCallback(async (forceReset = false) => {
    setParseError(null);
    setPendingMapping(null);
    try {
      const resp = await fetch('./data/Mall_Customers.csv');
      if (resp.ok) {
        const text = await resp.text();
        const parsed = parseCsvText(text, {
          fileName: 'Mall_Customers.csv',
          isSample: false,
          sourceName: 'Kaggle — Mall Customer Segmentation Data',
          sourceUrl:
            'https://www.kaggle.com/datasets/vjchoudhary7/customer-segmentation-tutorial-in-python',
          accessDate: '',
        });
        if (parsed.ok && parsed.rows && parsed.metadata) {
          setRawRows(parsed.rows);
          setMetadata(parsed.metadata);
          setRequestedK(null);
          setSelectedClusterId(null);
          setIsReady(true);
          return;
        }
      }
    } catch {
      // Fall back silently to deterministic synthetic sample
    }
    if (forceReset || !isSampleRef.current) {
      const sample = buildInitialSampleState();
      setRawRows(sample.rows);
      setMetadata(sample.metadata);
      setRequestedK(null);
      setSelectedClusterId(null);
    }
    setIsReady(true);
  }, []);

  useEffect(() => {
    void loadDefaultDataset(false);
  }, [loadDefaultDataset]);

  useEffect(() => {
    const client = new ClusteringClient();
    clientRef.current = client;
    return () => {
      client.dispose();
      clientRef.current = null;
    };
  }, []);

  const qualityReport = useMemo(() => assessDataQuality(rawRows), [rawRows]);
  const preprocessed = useMemo(
    () => preprocessDataset(rawRows, preprocessingConfig),
    [rawRows, preprocessingConfig]
  );

  useEffect(() => {
    let cancelled = false;
    const client = clientRef.current;
    if (!client) return;

    setIsClustering(true);
    client
      .run({
        datasetHash: metadata.datasetHash,
        preprocessing: preprocessingConfig,
        preprocessed,
        requestedK,
        linkage,
        metric,
      })
      .then((res) => {
        if (!cancelled) {
          setClusteringResult(res);
          setIsClustering(false);
          setSelectedClusterId((prev) => (prev !== null && prev >= res.kmeans.k ? null : prev));
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setIsClustering(false);
          setClusteringResult({
            ok: false,
            error: err instanceof Error ? err.message : 'Clustering execution failed.',
            cacheKey: '',
            maxK: 2,
            suggestedK: 2,
            sweep: [],
            kmeans: {
              k: 2,
              labels: [],
              centroidsScaled: [],
              centroidsOriginal: [],
              wcss: 0,
              iterations: 0,
              clusterSizes: [],
            },
            hierarchical: {
              k: 2,
              linkage,
              metric,
              labels: [],
              clusterMeansOriginal: [],
              clusterSizes: [],
              dendrogram: { id: 0, height: 0, size: 0, leafIndices: [] },
              cutHeight: 0,
            },
            kmeansMetrics: {
              algorithm: 'kmeans',
              k: 2,
              silhouette: 0,
              daviesBouldin: 0,
              calinskiHarabasz: 0,
              clusterSizes: [],
            },
            hierarchicalMetrics: {
              algorithm: 'hierarchical',
              k: 2,
              silhouette: 0,
              daviesBouldin: 0,
              calinskiHarabasz: 0,
              clusterSizes: [],
            },
            adjustedRandIndex: 0,
            alignmentMap: [],
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    metadata.datasetHash,
    preprocessingConfig,
    preprocessed,
    requestedK,
    linkage,
    metric,
  ]);

  const setAccessDate = useCallback((date: string) => {
    setMetadata((prev) => ({ ...prev, accessDate: date }));
  }, []);

  const setLinkage = useCallback((nextLinkage: HierarchicalLinkage) => {
    setLinkageState(nextLinkage);
    if (nextLinkage === 'ward') {
      setMetricState('euclidean');
    }
  }, []);

  const setMetric = useCallback(
    (nextMetric: DistanceMetric) => {
      if (linkage === 'ward' && nextMetric !== 'euclidean') {
        return;
      }
      setMetricState(nextMetric);
    },
    [linkage]
  );

  const importCsvText = useCallback((csvText: string, fileName: string) => {
    setParseError(null);
    setPendingMapping(null);
    const parsed = parseCsvText(csvText, {
      fileName,
      isSample: false,
      sourceName: `Uploaded CSV (${fileName})`,
      sourceUrl: '',
      accessDate: new Date().toISOString().slice(0, 10),
    });

    if (parsed.ok && parsed.rows && parsed.metadata) {
      setRawRows(parsed.rows);
      setMetadata(parsed.metadata);
      setRequestedK(null);
      setSelectedClusterId(null);
      return;
    }

    if (parsed.needsColumnMapping && parsed.headers && parsed.rawObjectRows) {
      setPendingMapping({
        fileName,
        headers: parsed.headers,
        rawObjectRows: parsed.rawObjectRows,
        suggestedMapping: parsed.suggestedMapping ?? {},
      });
      return;
    }

    setParseError({
      error: parsed.error ?? 'Could not parse CSV file.',
      nextStep: parsed.nextStep,
    });
  }, []);

  const importCsvFile = useCallback(
    async (file: File) => {
      if (!file.name.toLowerCase().endsWith('.csv') && file.type && !file.type.includes('csv') && !file.type.includes('text')) {
        setParseError({
          error: `Unsupported file "${file.name}" (${file.type || 'unknown type'}).`,
          nextStep: 'Please upload a comma-separated .csv file.',
        });
        return;
      }
      const text = await file.text();
      importCsvText(text, file.name);
    },
    [importCsvText]
  );

  const confirmManualMapping = useCallback(
    (mapping: ColumnMapping) => {
      if (!pendingMapping) return;
      const mapped = applyColumnMapping(pendingMapping.rawObjectRows, mapping, {
        fileName: pendingMapping.fileName,
        isSample: false,
        sourceName: `Uploaded CSV (${pendingMapping.fileName})`,
        sourceUrl: '',
        accessDate: new Date().toISOString().slice(0, 10),
        rawHeaders: pendingMapping.headers,
      });

      if (mapped.ok && mapped.rows && mapped.metadata) {
        setRawRows(mapped.rows);
        setMetadata(mapped.metadata);
        setPendingMapping(null);
        setParseError(null);
        setRequestedK(null);
        setSelectedClusterId(null);
      } else {
        setParseError({
          error: mapped.error ?? 'Column mapping failed.',
          nextStep: mapped.nextStep,
        });
      }
    },
    [pendingMapping]
  );

  const cancelManualMapping = useCallback(() => {
    setPendingMapping(null);
  }, []);

  const clearParseError = useCallback(() => {
    setParseError(null);
  }, []);

  const value: WorkspaceContextValue = {
    isReady,
    rawRows,
    metadata,
    qualityReport,
    preprocessingConfig,
    preprocessed,
    requestedK,
    linkage,
    metric,
    activeAlgorithm,
    selectedClusterId,
    clusteringResult,
    isClustering,
    parseError,
    pendingMapping,
    setAccessDate,
    setPreprocessingConfig,
    setRequestedK,
    setLinkage,
    setMetric,
    setActiveAlgorithm,
    setSelectedClusterId,
    importCsvText,
    importCsvFile,
    confirmManualMapping,
    cancelManualMapping,
    clearParseError,
    resetToDefault: () => loadDefaultDataset(true),
  };

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
};

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used inside WorkspaceProvider');
  }
  return ctx;
}
