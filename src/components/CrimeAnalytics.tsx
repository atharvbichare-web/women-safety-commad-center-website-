import React, { useState } from 'react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell, 
  AreaChart, 
  Area
} from 'recharts';
import { CrimeRecord } from '../types';
import { apiService } from '../services/apiClient';

interface CrimeAnalyticsProps {
  crimeRecords: CrimeRecord[];
}

export const CrimeAnalytics: React.FC<CrimeAnalyticsProps> = ({ crimeRecords }) => {
  const [timeRange, setTimeRange] = useState<'30D' | '90D' | '1Y'>('30D');
  const trends = apiService.getTrendsAnalytics();

  const categoryData = [
    { name: 'Vehicle Theft', count: 184, color: '#38bdf8' },
    { name: 'Chain Snatching', count: 126, color: '#f59e0b' },
    { name: 'House Burglary', count: 98, color: '#8b5cf6' },
    { name: 'Women Safety', count: 112, color: '#ec4899' },
    { name: 'Assault / Brawl', count: 85, color: '#ef4444' },
    { name: 'Drunken Driving', count: 140, color: '#10b981' }
  ];

  const sectorRiskData = [
    { name: 'Ganeshpeth', incidents: 210, responseMin: 3.2 },
    { name: 'Gandhibagh', incidents: 195, responseMin: 4.1 },
    { name: 'Sitabuldi', incidents: 182, responseMin: 2.8 },
    { name: 'Kalamna APMC', incidents: 165, responseMin: 5.4 },
    { name: 'Mahal', incidents: 148, responseMin: 3.9 },
    { name: 'Sakkardara', incidents: 122, responseMin: 4.0 },
    { name: 'Sadar', incidents: 94, responseMin: 3.5 },
    { name: 'Dharampeth', incidents: 68, responseMin: 3.8 }
  ];

  return (
    <div className="p-4 sm:p-6 min-h-[calc(100vh-56px)] space-y-5 max-w-7xl mx-auto" style={{ background: 'var(--cc-base)', color: 'var(--cc-text-hi)' }}>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4" style={{ borderBottom: '1px solid var(--cc-border-lo)' }}>
        <div>
          <h2 className="text-base font-bold text-white tracking-wide">
            Crime Trends & Incident Analytics
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Historical incident aggregation across Nagpur Commissionerate
          </p>
        </div>

        {/* Time Selector */}
        <div className="flex p-1 rounded-xl text-xs" style={{ background: 'var(--cc-inset)', border: '1px solid var(--cc-border)' }}>
          {(['30D', '90D', '1Y'] as const).map(tr => (
            <button
              key={tr}
              onClick={() => setTimeRange(tr)}
              className="px-3 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer"
              style={timeRange === tr ? {
                background: 'var(--cc-signal)',
                color: 'var(--cc-text-inv)',
                fontWeight: 700,
              } : { color: 'var(--cc-text-lo)' }}
            >
              {tr === '30D' ? 'Last 30 Days' : tr === '90D' ? 'Last 90 Days' : 'Year 2026'}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="tactical-card p-5 tactical-card-hover space-y-1">
          <div className="text-xs font-semibold text-slate-400">Total Logged FIRs</div>
          <div className="text-2xl font-extrabold text-white tracking-tight">1,024</div>
          <div className="text-[11px] font-semibold text-emerald-400 pt-1">↓ 12% vs prior period</div>
        </div>

        <div className="tactical-card p-5 tactical-card-hover space-y-1">
          <div className="text-xs font-semibold text-slate-400">Avg PCR Response Time</div>
          <div className="text-2xl font-extrabold text-emerald-400 tracking-tight">4.2 min</div>
          <div className="text-[11px] font-semibold text-emerald-400 pt-1">Target: &lt; 5 min</div>
        </div>

        <div className="tactical-card p-5 tactical-card-hover space-y-1">
          <div className="text-xs font-semibold text-slate-400">SOS Resolution Rate</div>
          <div className="text-2xl font-extrabold text-emerald-400 tracking-tight">98.4%</div>
          <div className="text-[11px] text-slate-400 pt-1 font-mono">842 dispatched calls</div>
        </div>

        <div className="tactical-card p-5 tactical-card-hover space-y-1">
          <div className="text-xs font-semibold text-slate-400">Night Patrol Coverage</div>
          <div className="text-2xl font-extrabold text-amber-400 tracking-tight">94%</div>
          <div className="text-[11px] text-slate-400 pt-1 font-mono">14 active PCR beats</div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Hourly Trend */}
        <div className="tactical-card p-5 space-y-4">
          <div className="text-xs font-bold text-slate-200 tracking-wide">
            24-Hour Diurnal Incident Distribution
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trends.hourlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#222533" />
                <XAxis dataKey="hour" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#11131c', borderColor: '#222533', borderRadius: '12px', fontSize: '12px', color: '#fff' }} />
                <Area type="monotone" dataKey="count" stroke="#10b981" fill="#10b981" fillOpacity={0.2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Sector Breakdown */}
        <div className="tactical-card p-5 space-y-4">
          <div className="text-xs font-bold text-slate-200 tracking-wide">
            Incidents by Sector
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sectorRiskData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#222533" />
                <XAxis type="number" stroke="#64748b" fontSize={11} />
                <YAxis dataKey="name" type="category" stroke="#64748b" fontSize={11} width={95} />
                <Tooltip contentStyle={{ backgroundColor: '#11131c', borderColor: '#222533', borderRadius: '12px', fontSize: '12px', color: '#fff' }} />
                <Bar dataKey="incidents" fill="#10b981" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
