import { MetricPoint, ModelStat, LogEntry, ScenarioStat, ArchivedReport, AlertRule, GlobalSettings } from '../types';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

async function fetchJson<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, options);
  if (!response.ok) {
    throw new Error(`Failed to fetch ${endpoint}: ${response.statusText}`);
  }
  return response.json();
}

export const apiService = {
  getTimeSeriesData: () => fetchJson<MetricPoint[]>('/api/timeseries'),
  getModelStats: () => fetchJson<ModelStat[]>('/api/stats/models'),
  getScenarioStats: () => fetchJson<ScenarioStat[]>('/api/stats/scenarios'),
  getRecentLogs: (limit: number = 20) => fetchJson<LogEntry[]>(`/api/logs/recent?limit=${limit}`),

  // Reports
  getReports: () => fetchJson<ArchivedReport[]>('/api/reports'),
  generateReport: (type: string) => fetchJson<ArchivedReport>(`/api/reports/generate?type=${type}`, { method: 'POST' }),
  getReportDownloadUrl: (id: string) => `${API_BASE_URL}/api/reports/download/${id}`,

  // Alerts
  getAlerts: () => fetchJson<AlertRule[]>('/api/alerts'),
  createAlert: (rule: Omit<AlertRule, 'id'>) => fetchJson<AlertRule>('/api/alerts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(rule)
  }),
  updateAlert: (id: string, rule: Omit<AlertRule, 'id'>) => fetchJson<AlertRule>(`/api/alerts/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(rule)
  }),
  deleteAlert: (id: string) => fetchJson<{status: string}>(`/api/alerts/${id}`, { method: 'DELETE' }),
  toggleAlert: (id: string) => fetchJson<{status: string}>(`/api/alerts/${id}/toggle`, { method: 'PUT' }),

  // Settings
  getSettings: () => fetchJson<GlobalSettings>('/api/settings'),
  saveSettings: (settings: GlobalSettings) => fetchJson<GlobalSettings>('/api/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings)
  })
};
