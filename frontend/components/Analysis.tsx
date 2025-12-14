import React, { useState, useMemo } from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
  PieChart, Pie, Cell, ComposedChart, Line, AreaChart, Area, ReferenceLine
} from 'recharts';
import { Filter, BarChart3, AlertCircle, Zap, SlidersHorizontal, RefreshCcw, X, MousePointerClick, Star } from 'lucide-react';
import { MetricPoint, ModelStat, ScenarioStat, AnalysisConfig } from '../types';

interface AnalysisProps {
  timeSeriesData: MetricPoint[];
  dim1Stats: ModelStat[];    // Generic name for First Dimension (e.g. Models)
  dim2Stats: ScenarioStat[]; // Generic name for Second Dimension (e.g. Scenarios)
  config: AnalysisConfig;
  dim1Options: string[];
  dim2Options: string[];
}

const Analysis: React.FC<AnalysisProps> = ({ 
  timeSeriesData, 
  dim1Stats, 
  dim2Stats, 
  config,
  dim1Options,
  dim2Options
}) => {
  const { keys, filters, trendChart2 } = config;

  // Selection Filters (Drill Down)
  const [selectedDim1, setSelectedDim1] = useState<string>('All');
  const [selectedDim2, setSelectedDim2] = useState<string>('All');

  // Advanced Filters State (Dynamic)
  const [filterValues, setFilterValues] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    filters.forEach(f => initial[f.id] = f.defaultValue);
    return initial;
  });

  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];

  // Helper for dynamic key access
  const getValue = (obj: any, key: string) => obj[key];

  // Update a specific filter value
  const handleFilterChange = (id: string, value: number) => {
    setFilterValues(prev => ({ ...prev, [id]: value }));
  };

  // --- Filtering Logic ---

  // 1. Generic Filter Logic
  const checkFilters = (stat: any) => {
    return filters.every(filter => {
       const dataKey = keys[filter.keyRef];
       const rawValue = getValue(stat, dataKey);
       
       // Handle scaling (e.g. error rate 0.01 -> 1.0 for UI)
       const valueToCheck = filter.scale ? rawValue * filter.scale : rawValue;
       const threshold = filterValues[filter.id];
       
       if (filter.operator === 'gte') return valueToCheck >= threshold;
       if (filter.operator === 'lte') return valueToCheck <= threshold;
       return true;
    });
  };

  // Apply Advanced Numerical Filters (Reduce the dataset)
  const baseDim1Stats = useMemo(() => {
    return dim1Stats.filter(checkFilters);
  }, [dim1Stats, filterValues, keys, filters]);

  const baseDim2Stats = useMemo(() => {
    return dim2Stats.filter(checkFilters);
  }, [dim2Stats, filterValues, keys, filters]);

  // 2. Apply Dimensional Selections (Drill Down)
  const filteredDim1Stats = useMemo(() => {
    return selectedDim1 === 'All' 
      ? baseDim1Stats 
      : baseDim1Stats.filter(m => getValue(m, keys.dim1) === selectedDim1);
  }, [selectedDim1, baseDim1Stats, keys]);

  const filteredDim2Stats = useMemo(() => {
    return selectedDim2 === 'All' 
      ? baseDim2Stats 
      : baseDim2Stats.filter(s => getValue(s, keys.dim2) === selectedDim2);
  }, [selectedDim2, baseDim2Stats, keys]);

  // --- Data Transformation for Charts ---

  // Check if we should split metric 1 (e.g. into Input and Output)
  const hasSplitMetric1 = keys.metric1Input && keys.metric1Output;

  // Derived data for Efficiency Chart (Metric1 per Call)
  const efficiencyData = useMemo(() => filteredDim1Stats.map(stat => {
    const volume = getValue(stat, keys.volume) || 1; // Prevent div by zero
    
    const base = {
      name: getValue(stat, keys.dim1),
      metric2: getValue(stat, keys.metric2),
      raw: stat // Keep raw reference for clicks if needed
    };

    if (hasSplitMetric1 && keys.metric1Input && keys.metric1Output) {
       return {
         ...base,
         metric1InputPerCall: Math.round(getValue(stat, keys.metric1Input) / volume),
         metric1OutputPerCall: Math.round(getValue(stat, keys.metric1Output) / volume),
       };
    } else {
       return {
         ...base,
         metric1PerCall: Math.round(getValue(stat, keys.metric1) / volume),
       };
    }
  }), [filteredDim1Stats, keys, hasSplitMetric1]);

  // Derived data for Reliability (Error Rate vs Metric2)
  const reliabilityData = useMemo(() => filteredDim1Stats.map(stat => ({
    name: getValue(stat, keys.dim1),
    errorRate: (getValue(stat, keys.errorRate) * 100).toFixed(2),
    metric2: getValue(stat, keys.metric2)
  })), [filteredDim1Stats, keys]);

  // Derived data for Quality (Feedback Score)
  const qualityData = useMemo(() => filteredDim1Stats.map(stat => ({
    name: getValue(stat, keys.dim1),
    score: getValue(stat, keys.metric3) || 0
  })), [filteredDim1Stats, keys]);

  // --- Interactions (Drill Down) ---

  const handleDim1ChartClick = (state: any) => {
    if (state && state.activeLabel) {
      setSelectedDim1(state.activeLabel);
    }
  };

  const handleDim2ChartClick = (state: any) => {
    if (state && state.activeLabel) {
      setSelectedDim2(state.activeLabel);
    }
  };

  const handlePieClick = (data: any) => {
    const val = data[keys.dim2];
    if (val) setSelectedDim2(val);
  };

  const resetFilters = () => {
    setSelectedDim1('All');
    setSelectedDim2('All');
    const resetVals: Record<string, number> = {};
    filters.forEach(f => resetVals[f.id] = f.defaultValue);
    setFilterValues(resetVals);
  };

  const activeAdvancedFilterCount = filters.reduce((count, filter) => {
    return count + (filterValues[filter.id] !== filter.defaultValue ? 1 : 0);
  }, 0);

  const activeFilterCount = (selectedDim1 !== 'All' ? 1 : 0) + 
                            (selectedDim2 !== 'All' ? 1 : 0) + 
                            activeAdvancedFilterCount;
  
  const TrendIcon = trendChart2.icon;

  return (
    <div className="space-y-6">
      {/* Controls & Advanced Filters */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm sticky top-0 z-20">
        <div className="p-4 flex flex-wrap gap-4 items-center justify-between border-b border-gray-100">
          <div className="flex gap-4 items-center flex-wrap">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-gray-500" />
              <span className="text-sm font-medium text-gray-700">Filters:</span>
            </div>
            
            {/* Standard Dropdowns */}
            <select 
              className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block p-2 min-w-[140px]"
              value={selectedDim1}
              onChange={(e) => setSelectedDim1(e.target.value)}
            >
              <option value="All">All {config.dimension1}s</option>
              {dim1Options.map(m => <option key={m} value={m}>{m}</option>)}
            </select>

            <select 
              className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block p-2 min-w-[140px]"
              value={selectedDim2}
              onChange={(e) => setSelectedDim2(e.target.value)}
            >
               <option value="All">All {config.dimension2}s</option>
              {dim2Options.map(s => <option key={s} value={s}>{s}</option>)}
            </select>

            <div className="h-6 w-px bg-gray-300 mx-2 hidden sm:block"></div>

            {/* Advanced Toggle */}
            <button 
              onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
              className={`flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-lg transition-colors ${showAdvancedFilters || activeFilterCount > 0 ? 'bg-blue-50 text-blue-700 border border-blue-200' : 'bg-white text-gray-600 border border-gray-300 hover:bg-gray-50'}`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              Advanced
              {activeFilterCount > 0 && (
                <span className="bg-blue-600 text-white text-[10px] px-1.5 py-0.5 rounded-full ml-1">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {/* Reset */}
            {activeFilterCount > 0 && (
              <button 
                onClick={resetFilters}
                className="flex items-center gap-1 text-sm text-gray-500 hover:text-red-600 transition-colors"
              >
                <RefreshCcw className="w-3 h-3" />
                Reset
              </button>
            )}
          </div>

          <div className="text-sm text-gray-500 hidden md:block">
            Showing <span className="font-semibold text-gray-900">{filteredDim1Stats.length}</span> {config.dimension1}(s) & <span className="font-semibold text-gray-900">{filteredDim2Stats.length}</span> {config.dimension2}(s)
          </div>
        </div>

        {/* Advanced Filters Panel (Generic) */}
        {showAdvancedFilters && (
          <div className="p-4 bg-gray-50 border-b border-gray-200 grid grid-cols-1 md:grid-cols-2 gap-6 animate-in slide-in-from-top-2 duration-200">
            {filters.map(filter => (
              <div key={filter.id}>
                <label className="flex justify-between text-sm font-medium text-gray-700 mb-2">
                  <span>{filter.label}</span>
                  <span className="text-gray-500 bg-white px-2 rounded border">
                    {filter.operator === 'gte' ? '≥' : '≤'} {filterValues[filter.id]}{filter.unit}
                  </span>
                </label>
                <input 
                  type="range" 
                  min={filter.min} 
                  max={filter.max} 
                  step={filter.step} 
                  value={filterValues[filter.id]}
                  onChange={(e) => handleFilterChange(filter.id, Number(e.target.value))}
                  className={`w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer ${filter.accentColor}`}
                />
                <p className="text-xs text-gray-500 mt-1">{filter.description}</p>
              </div>
            ))}
          </div>
        )}
        
        {/* Active Filter Chips (Generic) */}
        {activeFilterCount > 0 && (
           <div className="px-4 py-2 bg-blue-50/50 flex flex-wrap gap-2 text-xs border-b border-blue-100">
             {selectedDim1 !== 'All' && (
               <span className="inline-flex items-center gap-1 px-2 py-1 bg-white border border-blue-200 text-blue-700 rounded-md shadow-sm">
                 {config.dimension1}: {selectedDim1} <X className="w-3 h-3 cursor-pointer hover:text-red-500" onClick={() => setSelectedDim1('All')} />
               </span>
             )}
             {selectedDim2 !== 'All' && (
               <span className="inline-flex items-center gap-1 px-2 py-1 bg-white border border-blue-200 text-blue-700 rounded-md shadow-sm">
                 {config.dimension2}: {selectedDim2} <X className="w-3 h-3 cursor-pointer hover:text-red-500" onClick={() => setSelectedDim2('All')} />
               </span>
             )}
             {filters.map(filter => {
                if (filterValues[filter.id] === filter.defaultValue) return null;
                return (
                   <span key={filter.id} className="inline-flex items-center gap-1 px-2 py-1 bg-white border border-gray-200 text-gray-700 rounded-md shadow-sm">
                     {filter.label}: {filter.operator === 'gte' ? '≥' : '≤'}{filterValues[filter.id]}{filter.unit} 
                     <X className="w-3 h-3 cursor-pointer hover:text-red-500" onClick={() => handleFilterChange(filter.id, filter.defaultValue)} />
                   </span>
                );
             })}
           </div>
        )}
      </div>

      {/* Row 1: Dimension 1 Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm relative group">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-blue-600" />
              <h3 className="text-lg font-semibold text-gray-800">{config.dimension1} Efficiency</h3>
            </div>
            {selectedDim1 === 'All' && <MousePointerClick className="w-4 h-4 text-gray-300 group-hover:text-blue-400 transition-colors animate-pulse" />}
          </div>
          <div className="h-80 cursor-pointer">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={efficiencyData} onClick={handleDim1ChartClick}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" scale="band" tick={{fontSize: 12}} />
                <YAxis yAxisId="left" orientation="left" stroke="#3B82F6" label={{ value: `${config.metric1Label}/Call`, angle: -90, position: 'insideLeft' }} />
                <YAxis yAxisId="right" orientation="right" stroke="#F59E0B" label={{ value: `${config.metric2Label} (ms)`, angle: 90, position: 'insideRight' }} />
                <Tooltip 
                  contentStyle={{borderRadius: '8px', border: '1px solid #e5e7eb', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'}}
                  cursor={{fill: '#f3f4f6'}}
                />
                <Legend />
                {hasSplitMetric1 ? (
                  <>
                     <Bar yAxisId="left" dataKey="metric1InputPerCall" stackId="a" fill="#6366F1" name="Avg Input Tokens" radius={[0, 0, 0, 0]} />
                     <Bar yAxisId="left" dataKey="metric1OutputPerCall" stackId="a" fill="#3B82F6" name="Avg Output Tokens" radius={[4, 4, 0, 0]} />
                  </>
                ) : (
                   <Bar yAxisId="left" dataKey="metric1PerCall" fill="#3B82F6" name={`Avg ${config.metric1Label}/Call`} barSize={30} radius={[4, 4, 0, 0]} />
                )}
                <Line yAxisId="right" type="monotone" dataKey="metric2" stroke="#F59E0B" strokeWidth={2} name={`Avg ${config.metric2Label}`} dot={{ r: 4 }} activeDot={{ r: 6 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          {selectedDim1 === 'All' && (
             <div className="absolute bottom-4 right-4 text-xs text-gray-400 opacity-0 group-hover:opacity-100 transition-opacity">
               Click bars to drill down
             </div>
          )}
        </div>

        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
           <div className="flex items-center gap-2 mb-6">
            <AlertCircle className="w-5 h-5 text-red-600" />
            <h3 className="text-lg font-semibold text-gray-800">Reliability Analysis</h3>
          </div>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={reliabilityData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} />
                <XAxis type="number" unit="%" />
                <YAxis dataKey="name" type="category" width={100} tick={{fontSize: 12}} />
                <Tooltip cursor={{fill: 'transparent'}} />
                <Legend />
                <Bar dataKey="errorRate" fill="#EF4444" name="Error Rate %" radius={[0, 4, 4, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
           <div className="flex items-center gap-2 mb-6">
            <Star className="w-5 h-5 text-yellow-500" />
            <h3 className="text-lg font-semibold text-gray-800">{config.metric3Label} Score</h3>
          </div>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={qualityData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{fontSize: 12}} />
                <YAxis domain={[-1, 1]} />
                <Tooltip cursor={{fill: 'transparent'}} />
                <Legend />
                <ReferenceLine y={0} stroke="#000" />
                <Bar dataKey="score" fill="#10B981" name="Avg Score" radius={[4, 4, 0, 0]} barSize={30}>
                  {
                    qualityData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.score >= 0 ? '#10B981' : '#EF4444'} />
                    ))
                  }
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 2: Dimension 2 Analysis */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-gray-200 shadow-sm relative group">
           <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <Zap className="w-5 h-5 text-purple-600" />
              <h3 className="text-lg font-semibold text-gray-800">{config.dimension2} Performance Breakdown</h3>
            </div>
            {selectedDim2 === 'All' && <MousePointerClick className="w-4 h-4 text-gray-300 group-hover:text-purple-400 transition-colors animate-pulse" />}
          </div>
          <div className="h-80 cursor-pointer">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={filteredDim2Stats} onClick={handleDim2ChartClick}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey={keys.dim2} tick={{fontSize: 11}} interval={0} />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey={keys.volume} fill="#8B5CF6" name="Total Calls" stackId="a" />
                <Bar dataKey={keys.metric2} fill="#F59E0B" name={`Avg ${config.metric2Label} (ms)`} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm relative group">
          <div className="flex justify-between items-center mb-4">
             <h3 className="text-lg font-semibold text-gray-800">Traffic by {config.dimension2}</h3>
             {selectedDim2 === 'All' && <MousePointerClick className="w-4 h-4 text-gray-300 group-hover:text-purple-400 transition-colors animate-pulse" />}
          </div>
          <div className="h-80 flex items-center justify-center cursor-pointer">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={filteredDim2Stats}
                  cx="50%"
                  cy="45%"
                  innerRadius={50}
                  outerRadius={70}
                  paddingAngle={5}
                  dataKey={keys.volume}
                  nameKey={keys.dim2}
                  onClick={handlePieClick}
                  cursor="pointer"
                >
                  {filteredDim2Stats.map((entry, index) => (
                    <Cell 
                      key={`cell-${index}`} 
                      fill={COLORS[index % COLORS.length]} 
                      strokeWidth={getValue(entry, keys.dim2) === selectedDim2 ? 2 : 0}
                      stroke="#000"
                    />
                  ))}
                </Pie>
                <Tooltip />
                <Legend 
                  layout="horizontal" 
                  verticalAlign="bottom" 
                  align="center"
                  wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
      
      {/* Row 3: System Wide Time Series */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Metric 1 Trend */}
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">{config.metric1Label} Consumption Trend</h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={timeSeriesData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey={keys.timestamp} />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey={keys.tsMetric1Input} stackId="a" fill="#6366F1" name={`Input ${config.metric1Label}`} />
                <Bar dataKey={keys.tsMetric1Output} stackId="a" fill="#3B82F6" name={`Output ${config.metric1Label}`} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Secondary Trend Chart (Generic) */}
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
             <TrendIcon className="w-5 h-5" style={{ color: trendChart2.color }} />
             <h3 className="text-lg font-semibold text-gray-800">{trendChart2.title}</h3>
          </div>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timeSeriesData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey={keys.timestamp} />
                <YAxis />
                <Tooltip />
                <Legend />
                <Area 
                  type="monotone" 
                  dataKey={keys[trendChart2.keyRef]} 
                  stroke={trendChart2.color} 
                  fill={trendChart2.fillColor} 
                  strokeWidth={2} 
                  name={`${trendChart2.title} ${trendChart2.unit ? `(${trendChart2.unit})` : ''}`} 
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Analysis;