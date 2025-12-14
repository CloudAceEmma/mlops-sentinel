import { 
  LayoutDashboard, 
  Activity, 
  AlertTriangle, 
  ClipboardList,
  Zap,
  Clock,
  AlertOctagon,
  Layers,
  Mail,
  Hash,
  ArrowDownToLine,
  ArrowUpFromLine
} from 'lucide-react';
import { AppConfig } from './types';

export const appConfig: AppConfig = {
  branding: {
    name: "MLOps Sentinel",
    description: "Model Monitoring Platform",
    logo: Activity,
    workspace: "Production"
  },
  navigation: [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'analysis', label: 'Analysis', icon: Activity },
    { id: 'reports', label: 'Reports', icon: ClipboardList },
    { id: 'alerts', label: 'Alerts', icon: AlertTriangle },
  ],
  dashboard: {
    stats: [
      { 
        id: 'total_requests', 
        title: 'Requests (24h)', 
        icon: Zap, 
        color: 'bg-blue-500' 
      },
      { 
        id: 'avg_latency', 
        title: 'Avg Latency', 
        icon: Clock, 
        color: 'bg-amber-500' 
      },
      { 
        id: 'error_rate', 
        title: 'Error Rate', 
        icon: AlertOctagon, 
        color: 'bg-red-500' 
      },
      { 
        id: 'input_tokens', 
        title: 'Input Tokens', 
        icon: ArrowDownToLine, 
        color: 'bg-indigo-500' 
      },
      { 
        id: 'output_tokens', 
        title: 'Output Tokens', 
        icon: ArrowUpFromLine, 
        color: 'bg-emerald-500' 
      }
    ]
  },
  analysis: {
    dimension1: "Model",
    dimension2: "Scenario",
    metric1Label: "Tokens",
    metric2Label: "Latency",
    metric3Label: "Quality",
    keys: {
      dim1: "model",
      dim2: "scenario",
      metric1: "totalTokens",
      metric1Input: "tokenInput",   // Generic key for Input metric
      metric1Output: "tokenOutput", // Generic key for Output metric
      metric2: "avgLatency",
      metric3: "avgFeedback",
      volume: "totalCalls",
      errorRate: "errorRate",
      timestamp: "timestamp",
      tsMetric1Input: "tokenInput",
      tsMetric1Output: "tokenOutput",
      tsTrend2: "totalTokens"
    },
    filters: [
      {
        id: 'min_volume',
        label: 'Minimum Request Volume',
        keyRef: 'volume',
        operator: 'gte',
        min: 0,
        max: 20000,
        step: 100,
        defaultValue: 0,
        unit: 'calls',
        description: 'Filter out low-traffic entities to focus on significant data.',
        accentColor: 'accent-blue-600'
      },
      {
        id: 'max_error',
        label: 'Maximum Error Rate Threshold',
        keyRef: 'errorRate',
        operator: 'lte',
        min: 0,
        max: 100,
        step: 1,
        defaultValue: 100, // Default show everything up to 100%
        unit: '%',
        scale: 100, // Data is 0.01, UI is 1.0
        description: 'Hide entities with error rates higher than this threshold.',
        accentColor: 'accent-red-600'
      }
    ],
    trendChart2: {
      title: 'Daily Token Trend',
      keyRef: 'tsTrend2',
      icon: Layers,
      color: '#10B981',
      fillColor: '#D1FAE5',
      unit: ''
    }
  },
  alerts: {
    metrics: [
      { value: 'error_rate', label: 'Error Rate (%)' },
      { value: 'latency_p90', label: 'Latency P90 (ms)' },
      { value: 'latency_p50', label: 'Latency P50 (ms)' },
      { value: 'request_volume', label: 'Request Volume' },
    ],
    channels: [
      { 
        id: 'email', 
        label: 'Email', 
        icon: Mail, 
        activeColor: 'bg-blue-100 border-blue-300 text-blue-700',
        inactiveColor: 'bg-white border-gray-300 text-gray-400',
        iconColor: 'bg-gray-100 text-gray-600 border-gray-200' 
      },
      {
        id: 'slack', 
        label: 'Slack', 
        icon: Hash, 
        activeColor: 'bg-purple-100 border-purple-300 text-purple-700',
        inactiveColor: 'bg-white border-gray-300 text-gray-400',
        iconColor: 'bg-purple-50 text-purple-600 border-purple-100'
      }
    ]
  }
};
