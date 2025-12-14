import React, { useState } from 'react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Legend, LineChart, Line
} from 'recharts';
import { ArrowUpRight, ArrowDownRight, X } from 'lucide-react';
import { MetricPoint, ModelStat, LogEntry, StatItem } from '../types';
import { apiService } from '../services/apiService';

interface DashboardProps {
  stats: StatItem[];
  timeSeriesData: MetricPoint[];
  categoryStats: ModelStat[]; // Generic name for "ModelStats"
  recentLogs: LogEntry[];
}

const StatCard: React.FC<StatItem> = ({ config, value, trend, trendUp }) => {
  const Icon = config.icon;
  return (
    <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex justify-between items-start">
        <div>
          <p className="text-sm font-medium text-gray-500">{config.title}</p>
          <h3 className="text-2xl font-bold text-gray-900 mt-2">{value}</h3>
        </div>
        <div className={`p-3 rounded-lg ${config.color} bg-opacity-10`}>
          <Icon className={`w-6 h-6 ${config.color.replace('bg-', 'text-')}`} />
        </div>
      </div>
      {trend && (
        <div className="mt-4 flex items-center text-sm">
          {trendUp ? (
            <ArrowUpRight className="w-4 h-4 text-green-500 mr-1" />
          ) : (
            <ArrowDownRight className="w-4 h-4 text-red-500 mr-1" />
          )}
          <span className={trendUp ? 'text-green-600 font-medium' : 'text-red-600 font-medium'}>
            {trend}
          </span>
          <span className="text-gray-400 ml-2">vs last week</span>
        </div>
      )}
    </div>
  );
};

const Dashboard: React.FC<DashboardProps> = ({ stats, timeSeriesData, categoryStats, recentLogs }) => {
  const [showAllLogs, setShowAllLogs] = useState(false);
  const [logs, setLogs] = useState(recentLogs);

  // Sync logs state with prop updates
  React.useEffect(() => {
    setLogs(recentLogs);
  }, [recentLogs]);

  return (
    <div className="space-y-6">
      {/* Top Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
        {stats.map(stat => (
          <StatCard key={stat.config.id} {...stat} />
        ))}
      </div>

      {/* Main Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Traffic Trend */}
        <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Traffic & Error Volume</h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timeSeriesData}>
                <defs>
                  <linearGradient id="colorRequests" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#3B82F6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                <XAxis dataKey="timestamp" stroke="#9CA3AF" tick={{fill: '#6B7280'}} />
                <YAxis stroke="#9CA3AF" tick={{fill: '#6B7280'}} />
                <Tooltip 
                  contentStyle={{backgroundColor: '#fff', borderRadius: '8px', border: '1px solid #E5E7EB', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'}} 
                />
                <Legend />
                <Area type="monotone" dataKey="requests" stroke="#3B82F6" strokeWidth={2} fillOpacity={1} fill="url(#colorRequests)" name="Requests" />
                <Area type="monotone" dataKey="errors" stroke="#EF4444" strokeWidth={2} fillOpacity={1} fill="transparent" name="Errors" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Distribution by Category */}
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Volume by Category</h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryStats} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#E5E7EB"/>
                <XAxis type="number" hide />
                <YAxis dataKey="model" type="category" width={100} tick={{fontSize: 12, fill: '#4B5563'}} />
                <Tooltip 
                  cursor={{fill: 'transparent'}} 
                  formatter={(value) => new Intl.NumberFormat('en-US', { notation: "compact", compactDisplay: "short" }).format(Number(value))}
                />
                <Bar dataKey="totalTokens" fill="#8B5CF6" radius={[0, 4, 4, 0]} barSize={20} name="Volume" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Latency & Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Latency Trend (P50 vs P90)</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={timeSeriesData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                <XAxis dataKey="timestamp" stroke="#9CA3AF" />
                <YAxis stroke="#9CA3AF" />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="avgLatencyP90" stroke="#F59E0B" strokeWidth={2} name="P90 (ms)" dot={false} />
                <Line type="monotone" dataKey="avgLatencyP50" stroke="#6366F1" strokeWidth={2} name="P50 (ms)" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm flex flex-col">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold text-gray-800">Recent Activity</h3>
            <button 
              onClick={() => setShowAllLogs(true)}
              className="text-sm text-blue-600 hover:text-blue-800 font-medium cursor-pointer"
            >
              View All
            </button>
          </div>
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 text-gray-500 font-medium border-b border-gray-200">
                <tr>
                  <th className="py-3 px-4">Time</th>
                  <th className="py-3 px-4">Source</th>
                  <th className="py-3 px-4">Event</th>
                  <th className="py-3 px-4">Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {logs.filter(l => l.status === 'error').slice(0, 5).map(log => (
                  <tr key={log.id} className="hover:bg-gray-50/50">
                    <td className="py-3 px-4 text-gray-600">{log.timestamp.split(',')[1]}</td>
                    <td className="py-3 px-4 font-medium text-gray-800">{log.model}</td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800 capitalize">
                        {log.errorType || 'Unknown'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-gray-600">{log.latency}ms</td>
                  </tr>
                ))}
                {logs.filter(l => l.status === 'error').length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-gray-400">No recent errors detected.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Logs Modal */}
      {showAllLogs && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-5xl max-h-[80vh] flex flex-col">
            <div className="p-6 border-b border-gray-200 flex justify-between items-center">
              <h3 className="text-xl font-bold text-gray-900">All Recent Logs</h3>
              <button 
                onClick={() => setShowAllLogs(false)}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="flex-1 overflow-auto p-6">
              <table className="w-full text-sm text-left">
                <thead className="bg-gray-50 text-gray-500 font-medium border-b border-gray-200 sticky top-0">
                  <tr>
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-4">Source</th>
                    <th className="py-3 px-4">Scenario</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Latency</th>
                    <th className="py-3 px-4">Tokens</th>
                    <th className="py-3 px-4">Feedback</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {logs.map(log => (
                    <tr key={log.id} className="hover:bg-gray-50/50">
                      <td className="py-3 px-4 text-gray-600">{log.timestamp}</td>
                      <td className="py-3 px-4 font-medium text-gray-800">{log.model}</td>
                      <td className="py-3 px-4 text-gray-600">{log.scenario}</td>
                      <td className="py-3 px-4">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${
                          log.status === 'success' 
                            ? 'bg-green-100 text-green-800' 
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {log.status === 'error' ? log.errorType || 'Error' : 'Success'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-gray-600">{log.latency}ms</td>
                      <td className="py-3 px-4 text-gray-600">{log.tokens}</td>
                      <td className="py-3 px-4">
                        {log.feedback && (
                            <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium capitalize ${
                                log.feedback === 'positive' ? 'text-green-600 bg-green-50' : 'text-red-600 bg-red-50'
                            }`}>
                                {log.feedback}
                            </span>
                        )}
                        {!log.feedback && <span className="text-gray-400 text-xs">-</span>}
                      </td>
                    </tr>
                  ))}
                  {logs.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-gray-400">No logs available.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="p-4 border-t border-gray-200 bg-gray-50 rounded-b-xl flex justify-end">
              <button 
                onClick={() => setShowAllLogs(false)}
                className="px-4 py-2 bg-white border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;