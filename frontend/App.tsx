import React, { useState, useEffect } from 'react';
import Layout from './components/Layout';
import Dashboard from './components/Dashboard';
import Analysis from './components/Analysis';
import Alerts from './components/Alerts';
import Reports from './components/Reports';
import { apiService } from './services/apiService';
import { MetricPoint, ModelStat, LogEntry, ScenarioStat, StatItem } from './types';
import { appConfig } from './config';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState('dashboard');

  // State for data
  const [timeSeriesData, setTimeSeriesData] = useState<MetricPoint[]>([]);
  const [modelStats, setModelStats] = useState<ModelStat[]>([]);
  const [scenarioStats, setScenarioStats] = useState<ScenarioStat[]>([]);
  const [recentLogs, setRecentLogs] = useState<LogEntry[]>([]);

  // Initialize Data
  useEffect(() => {
    const loadData = async () => {
      try {
        const [timeseries, models, scenarios, logs] = await Promise.all([
          apiService.getTimeSeriesData(),
          apiService.getModelStats(),
          apiService.getScenarioStats(),
          apiService.getRecentLogs(20)
        ]);

        setTimeSeriesData(timeseries);
        setModelStats(models);
        setScenarioStats(scenarios);
        setRecentLogs(logs);
      } catch (error) {
        console.error("Failed to load dashboard data", error);
      }
    };

    // Initial load
    loadData();

    // Poll for realtime updates
    const intervalId = setInterval(loadData, 2000);

    return () => clearInterval(intervalId);
  }, []);

  // --- Data Mapping Logic (Binding Generic Config to Real Data) ---
  const latestData = timeSeriesData[timeSeriesData.length - 1];
  const prevData = timeSeriesData.length > 1 ? timeSeriesData[timeSeriesData.length - 2] : null;

  const calculateTrend = (current: number, previous: number | null | undefined): string => {
    if (previous === null || previous === undefined || previous === 0) return '0%';
    const change = ((current - previous) / previous) * 100;
    return `${Math.abs(change).toFixed(1)}%`;
  };

  const getStatValue = (id: string): { value: string, trend: string, trendUp: boolean } => {
    if (!latestData) {
        return { value: '0', trend: '0%', trendUp: true };
    }

    switch(id) {
      case 'total_requests':
        return { 
            value: new Intl.NumberFormat('en-US', { notation: "compact", compactDisplay: "short" }).format(latestData.requests), 
            trend: calculateTrend(latestData.requests, prevData?.requests),
            trendUp: (latestData.requests >= (prevData?.requests || 0))
        };
      case 'avg_latency':
        return { 
            value: `${Math.round(latestData.avgLatencyP50)}ms`, 
            trend: calculateTrend(latestData.avgLatencyP50, prevData?.avgLatencyP50), 
            trendUp: (latestData.avgLatencyP50 <= (prevData?.avgLatencyP50 || latestData.avgLatencyP50)) // Lower latency is "Up" (Good)
        };
      case 'error_rate':
        const rate = latestData.requests > 0 ? (latestData.errors / latestData.requests * 100) : 0;
        const prevRate = (prevData && prevData.requests > 0) ? (prevData.errors / prevData.requests * 100) : 0;
        return { 
            value: `${rate.toFixed(2)}%`, 
            trend: calculateTrend(rate, prevRate),
            trendUp: rate <= prevRate // Lower error rate is "Up" (Good)
        };
      case 'input_tokens':
         const inputT = (latestData.tokenInput / 1000).toFixed(1) + 'k';
         const prevInputT = prevData ? prevData.tokenInput : 0;
        return { 
            value: inputT, 
            trend: calculateTrend(latestData.tokenInput, prevInputT), 
            trendUp: latestData.tokenInput >= prevInputT 
        };
      case 'output_tokens':
          const outputT = (latestData.tokenOutput / 1000).toFixed(1) + 'k';
          const prevOutputT = prevData ? prevData.tokenOutput : 0;
        return { 
            value: outputT, 
            trend: calculateTrend(latestData.tokenOutput, prevOutputT), 
            trendUp: latestData.tokenOutput >= prevOutputT
        };
      default:
        return { value: '0', trend: '0%', trendUp: true };
    }
  };

  const dashboardStats: StatItem[] = appConfig.dashboard.stats.map(statConfig => {
    const data = getStatValue(statConfig.id);
    return {
      config: statConfig,
      ...data
    };
  });

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return <Dashboard 
          stats={dashboardStats}
          timeSeriesData={timeSeriesData} 
          categoryStats={modelStats} 
          recentLogs={recentLogs} 
        />;
      case 'analysis':
        return <Analysis 
          config={appConfig.analysis}
          timeSeriesData={timeSeriesData} 
          dim1Stats={modelStats}
          dim2Stats={scenarioStats}
          dim1Options={modelStats.map(m => m[appConfig.analysis.keys.dim1])}
          dim2Options={scenarioStats.map(s => s[appConfig.analysis.keys.dim2])}
        />;
      case 'reports':
        return <Reports />;
      case 'alerts':
        return <Alerts config={appConfig.alerts} />;
      default:
        return <Dashboard 
          stats={dashboardStats}
          timeSeriesData={timeSeriesData} 
          categoryStats={modelStats} 
          recentLogs={recentLogs} 
        />;
    }
  };

  return (
    <Layout 
      activeTab={activeTab} 
      onTabChange={setActiveTab}
      config={appConfig}
    >
      {renderContent()}
    </Layout>
  );
};

export default App;
