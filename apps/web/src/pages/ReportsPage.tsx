import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { Download, TrendingUp, Award, FolderCheck } from 'lucide-react';
import { api } from '../services/api.js';
import { StatusBadge } from '../components/Badge.js';

export function ReportsPage() {
  const { data: overview } = useQuery({
    queryKey: ['analytics', 'overview'],
    queryFn: async () => {
      const res = await api.get('/analytics/overview');
      return res.data.data;
    },
  });

  const { data: salesData } = useQuery({
    queryKey: ['analytics', 'sales'],
    queryFn: async () => {
      const res = await api.get('/analytics/sales');
      return res.data.data;
    },
  });

  const { data: projectsData } = useQuery({
    queryKey: ['analytics', 'projects'],
    queryFn: async () => {
      const res = await api.get('/analytics/projects');
      return res.data.data;
    },
  });

  const handleExportReport = () => {
    const payload = {
      generatedAt: new Date().toISOString(),
      kpis: overview?.kpis || {},
      salesByOwner: salesData?.byOwner || [],
      projectsByStatus: projectsData?.projectsByStatus || [],
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'worksphere-executive-report.json';
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Business Intelligence & Performance Reports
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Deep MongoDB aggregations across sales attribution, lead sources, and project delivery.
          </p>
        </div>

        <button
          onClick={handleExportReport}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm"
        >
          <Download className="w-4 h-4" /> Export Executive Report
        </button>
      </div>

      {/* Sales Performance by Owner Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-indigo-600" />
            <h2 className="text-sm font-bold">Sales Revenue Attribution by Deal Owner</h2>
          </div>

          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={salesData?.byOwner || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="ownerName" tick={{ fontSize: 11 }} />
                <YAxis
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => `$${Math.round(Number(v) / 1000)}k`}
                />
                <Tooltip
                  formatter={(v: number) => [`$${Number(v).toLocaleString()}`, '']}
                  contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="totalValue" name="Total Pipeline ($)" fill="#4F46E5" radius={[6, 6, 0, 0]} />
                <Bar dataKey="wonValue" name="Closed Won ($)" fill="#10B981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Lead Source Attribution */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-600" />
            <h2 className="text-sm font-bold">Inbound Lead Source Performance</h2>
          </div>

          <div className="space-y-2.5">
            {(overview?.charts?.leadsBySource || []).map(
              (src: { _id: string; count: number; value: number }) => (
                <div
                  key={src._id}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs"
                >
                  <div>
                    <span className="font-bold text-slate-900 dark:text-white">{src._id}</span>
                    <span className="text-slate-500 ml-2">({src.count} leads)</span>
                  </div>
                  <span className="font-bold text-emerald-600">
                    ${Number(src.value || 0).toLocaleString()} est.
                  </span>
                </div>
              )
            )}
          </div>
        </div>
      </div>

      {/* Project & Task Delivery Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <FolderCheck className="w-4 h-4 text-indigo-600" />
            <h2 className="text-sm font-bold">Tasks Completion by Priority Level</h2>
          </div>
          <div className="space-y-3">
            {(projectsData?.tasksByPriority || []).map(
              (p: { _id: string; total: number; completed: number }) => {
                const rate = p.total > 0 ? Math.round((p.completed / p.total) * 100) : 0;
                return (
                  <div key={p._id} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <StatusBadge value={p._id} />
                      <span>
                        {p.completed} / {p.total} completed ({rate}%)
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-indigo-600"
                        style={{ width: `${rate}%` }}
                      />
                    </div>
                  </div>
                );
              }
            )}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <h2 className="text-sm font-bold">Projects Portfolio Health Summary</h2>
          <div className="space-y-2.5">
            {(projectsData?.projectsByStatus || []).map(
              (s: { _id: string; count: number; avgProgress: number }) => (
                <div
                  key={s._id}
                  className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <StatusBadge value={s._id} />
                    <span className="font-semibold">{s.count} projects</span>
                  </div>
                  <span className="font-bold text-indigo-600">
                    Avg Progress: {Math.round(s.avgProgress || 0)}%
                  </span>
                </div>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
