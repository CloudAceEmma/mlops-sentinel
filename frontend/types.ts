import React from 'react';

// --- Domain Entities (MLOps Specific) ---
// Models and Scenarios are now dynamic strings from the backend

// --- Data Types ---
export interface MetricPoint {
  timestamp: string;
  requests: number;
  errors: number;
  avgLatencyP50: number;
  avgLatencyP90: number;
  tokenInput: number;
  tokenOutput: number;
  totalTokens: number;
  [key: string]: any;
}

export interface ModelStat {
  model: string; // Changed from enum to string for generic usage
  totalCalls: number;
  avgLatency: number;
  errorRate: number;
  tokenInput: number; // Added
  tokenOutput: number; // Added
  totalTokens: number;
  avgFeedback: number;
  [key: string]: any;
}

export interface ScenarioStat {
  scenario: string; // Changed from enum to string for generic usage
  totalCalls: number;
  avgLatency: number;
  errorRate: number;
  tokenInput: number; // Added
  tokenOutput: number; // Added
  totalTokens: number;
  [key: string]: any;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  model: string;
  scenario: string;
  latency: number;
  tokens: number;
  status: 'success' | 'error';
  errorType?: string | null;
  feedback?: 'positive' | 'negative' | null;
}

export interface AlertRule {
  id: string;
  name: string;
  metric: string;
  threshold: number;
  condition: '>' | '<';
  enabled: boolean;
  channels: string[]; // Generic string array
  severity: 'warning' | 'critical';
}

export interface ArchivedReport {
  id: string;
  name: string;
  date: string;
  type: 'Daily' | 'Weekly' | 'On-Demand';
  size: string;
  status: 'Ready' | 'Processing';
}

// --- Configuration Interfaces (Generic Dashboard) ---

export interface NavItemConfig {
  id: string;
  label: string;
  icon: React.ElementType;
}

export interface StatCardConfig {
  id: string;
  title: string;
  icon: React.ElementType;
  color: string; // Tailwind color class e.g. "bg-blue-500"
}

export interface DashboardConfig {
  stats: StatCardConfig[];
}

export interface AnalysisKeys {
  dim1: string;      // Key for Dimension 1 in stats objects (e.g. 'model')
  dim2: string;      // Key for Dimension 2 in stats objects (e.g. 'scenario')
  metric1: string;   // Key for Metric 1 (e.g. 'totalTokens')
  metric1Input?: string; // Optional Key for Input component of Metric 1
  metric1Output?: string; // Optional Key for Output component of Metric 1
  metric2: string;   // Key for Metric 2 (e.g. 'avgLatency')
  metric3: string;   // Key for Metric 3 (e.g. 'avgFeedback')
  volume: string;    // Key for Volume (e.g. 'totalCalls')
  errorRate: string; // Key for Error Rate (e.g. 'errorRate')
  timestamp: string; // Key for Timestamp in time series (e.g. 'timestamp')
  tsMetric1Input: string; // TimeSeries key for metric 1 input (e.g. 'tokenInput')
  tsMetric1Output: string; // TimeSeries key for metric 1 output (e.g. 'tokenOutput')
  tsTrend2: string; // Key for the second trend chart
  [key: string]: string | undefined;
}

export interface AnalysisFilter {
  id: string;
  label: string;
  keyRef: keyof AnalysisKeys; // Which data key from AnalysisKeys to filter on
  operator: 'gte' | 'lte';    // Greater than or Equal / Less than or Equal
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  unit?: string;
  scale?: number;             // Multiplier for data before comparison (e.g. 100 for %)
  description: string;
  accentColor: string;        // Tailwind color class for inputs (e.g. 'accent-blue-600')
}

export interface AnalysisTrendChartConfig {
  title: string;
  keyRef: keyof AnalysisKeys;
  icon: React.ElementType;
  color: string;      // Hex for stroke
  fillColor: string;  // Hex for fill
  unit: string;
}

export interface AnalysisConfig {
  dimension1: string; // e.g. "Model"
  dimension2: string; // e.g. "Scenario"
  metric1Label: string;    // e.g. "Tokens"
  metric2Label: string;    // e.g. "Latency"
  metric3Label: string;    // e.g. "Quality"
  keys: AnalysisKeys;
  filters: AnalysisFilter[];
  trendChart2: AnalysisTrendChartConfig;
}

export interface AlertMetricOption {
  value: string;
  label: string;
  unit?: string;
}

export interface AlertChannelOption {
  id: string;
  label: string;
  icon: React.ElementType;
  activeColor: string;   // e.g. "bg-blue-100 border-blue-300 text-blue-700"
  inactiveColor: string; // e.g. "bg-white border-gray-300 text-gray-400"
  iconColor: string;     // e.g. "bg-blue-50 text-blue-600 border-blue-100" (for display in table)
}

export interface AlertsConfig {
  metrics: AlertMetricOption[];
  channels: AlertChannelOption[];
}

export interface AppConfig {
  branding: {
    name: string;
    description: string;
    logo: React.ElementType;
    workspace: string;
  };
  navigation: NavItemConfig[];
  dashboard: DashboardConfig;
  analysis: AnalysisConfig;
  alerts: AlertsConfig;
}

export interface GlobalSettings {
  report_recipients: string;
  smtp_host?: string;
  smtp_port?: string;
  smtp_user?: string;
  smtp_password?: string;
  slack_webhook?: string;
}

// --- Component Props ---

export interface StatItem {
  config: StatCardConfig;
  value: string;
  trend?: string;
  trendUp?: boolean;
}