import React from 'react';
import { BarChart3, TrendingUp, PieChart } from 'lucide-react';

export interface ChartDataPoint {
  label: string;
  value: number;
  color?: string;
}

interface ChartRendererProps {
  title?: string;
  type?: 'bar' | 'line' | 'metric';
  data: ChartDataPoint[];
}

export const ChartRenderer: React.FC<ChartRendererProps> = ({
  title = 'Data Visualization',
  type = 'bar',
  data,
}) => {
  if (!data || data.length === 0) return null;

  const maxValue = Math.max(...data.map((d) => d.value), 1);

  return (
    <div className="my-3 p-4 rounded-2xl bg-white/5 border border-white/10 text-xs text-slate-200 space-y-3 font-sans shadow-md">
      <div className="flex items-center justify-between border-b border-white/5 pb-2">
        <div className="flex items-center gap-2">
          {type === 'bar' && <BarChart3 className="w-4 h-4 text-[#d97757]" />}
          {type === 'line' && <TrendingUp className="w-4 h-4 text-cyan-400" />}
          {type === 'metric' && <PieChart className="w-4 h-4 text-emerald-400" />}
          <span className="font-bold text-white tracking-tight">{title}</span>
        </div>
        <span className="text-[10px] text-slate-400 uppercase font-mono">{data.length} Points</span>
      </div>

      {/* SVG Bar Chart */}
      {type === 'bar' && (
        <div className="space-y-2 pt-1">
          {data.map((item, idx) => {
            const percentage = Math.round((item.value / maxValue) * 100);
            return (
              <div key={idx} className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-300 font-medium truncate max-w-[180px]">{item.label}</span>
                  <span className="font-mono font-bold text-white">{item.value.toLocaleString()}</span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#d97757] to-[#e89174] transition-all duration-500"
                    style={{ width: `${Math.max(4, percentage)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Metrics Grid */}
      {type === 'metric' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
          {data.map((item, idx) => (
            <div key={idx} className="p-2.5 rounded-xl bg-white/5 border border-white/5">
              <span className="text-[10px] text-slate-400 block truncate">{item.label}</span>
              <span className="text-lg font-black text-white block mt-0.5 font-mono">
                {item.value.toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
