import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
  AreaChart,
  Area,
} from 'recharts';
import {
  Users,
  Building2,
  Briefcase,
  DollarSign,
  FolderKanban,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Activity,
  ArrowUpRight,
} from 'lucide-react';
import { api } from '../services/api.js';
import { setQuickCreateModal, useAppDispatch, useAppSelector } from '../store/index.js';
import { StatusBadge } from '../components/Badge.js';

const CHART_COLORS = ['#4F46E5', '#10B981', '#F59E0B', '#6366F1', '#F43F5E', '#64748B'];

export function DashboardPage() {
  const dispatch = useAppDispatch();
  const { user, organization } = useAppSelector((s) => s.auth);
  const [daysFilter, setDaysFilter] = useState<number>(0);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['analytics', 'overview', daysFilter],
    queryFn: async () => {
      const res = await api.get('/analytics/overview', {
        params: daysFilter > 0 ? { days: daysFilter } : {},
      });
      return res.data.data;
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-14 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-28 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-80 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
          <div className="h-80 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-3">
        <p className="text-sm text-rose-600 font-medium">
          Unable to load dashboard analytics aggregations.
        </p>
        <button
          onClick={() => refetch()}
          className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
        >
          Retry Aggregation Query
        </button>
      </div>
    );
  }

  const { kpis, charts, recentActivities } = data;

  const kpiCards = [
    {
      label: 'Total Leads',
      value: kpis.totalLeads,
      sub: 'Active CRM funnel',
      icon: Users,
      color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 dark:text-indigo-400',
      link: '/crm',
    },
    {
      label: 'Active Customers',
      value: kpis.activeCustomers,
      sub: 'Retained accounts',
      icon: Building2,
      color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-400',
      link: '/crm?tab=customers',
    },
    {
      label: 'Open Deals',
      value: kpis.openDeals,
      sub: `${kpis.wonDealsCount || 0} deals won ($${Number(kpis.wonDealsValue || 0).toLocaleString()})`,
      icon: Briefcase,
      color: 'text-violet-600 bg-violet-50 dark:bg-violet-950/60 dark:text-violet-400',
      link: '/pipeline',
    },
    {
      label: 'Total Pipeline Value',
      value: `$${Number(kpis.totalPipelineValue || 0).toLocaleString()}`,
      sub: 'Active open deal valuation',
      icon: DollarSign,
      color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-400',
      link: '/pipeline',
    },
    {
      label: 'Active Projects',
      value: kpis.activeProjects,
      sub: 'In delivery & planning',
      icon: FolderKanban,
      color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 dark:text-indigo-400',
      link: '/projects',
    },
    {
      label: 'Pending Tasks',
      value: kpis.pendingTasks,
      sub: 'Open across sprints',
      icon: Clock,
      color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/60 dark:text-amber-400',
      link: '/tasks',
    },
    {
      label: 'Completed Tasks',
      value: kpis.completedTasks,
      sub: 'Verified & shipped',
      icon: CheckCircle2,
      color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-400',
      link: '/tasks',
    },
    {
      label: 'Overdue Tasks',
      value: kpis.overdueTasks,
      sub: kpis.overdueTasks > 0 ? 'Requires immediate attention' : 'All tasks on schedule',
      icon: AlertTriangle,
      color:
        kpis.overdueTasks > 0
          ? 'text-rose-600 bg-rose-50 dark:bg-rose-950/60 dark:text-rose-400'
          : 'text-slate-600 bg-slate-100 dark:bg-slate-800 dark:text-slate-400',
      link: '/tasks',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Executive Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Executive Command Center — {organization?.name}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Welcome back, {user?.firstName}. Real-time metrics aggregated directly from your tenant
            database.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter analytics timeframe"
            value={daysFilter}
            onChange={(e) => setDaysFilter(Number(e.target.value))}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium"
          >
            <option value={0}>All Time Records</option>
            <option value={90}>Last 90 Days</option>
            <option value={30}>Last 30 Days</option>
            <option value={7}>Last 7 Days</option>
          </select>

          <button
            onClick={() => dispatch(setQuickCreateModal('LEAD'))}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" /> Add Lead
          </button>

          <button
            onClick={() => dispatch(setQuickCreateModal('PROJECT'))}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" /> New Project
          </button>
        </div>
      </div>

      {/* 8 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              to={card.link}
              className="group p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-500/60 dark:hover:border-indigo-500/60 shadow-sm transition-all flex items-start justify-between"
            >
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {card.label}
                </p>
                <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1.5">
                  {card.value}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{card.sub}</p>
              </div>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${card.color}`}>
                <Icon className="w-5 h-5" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Row 1 Charts: Monthly Deal Performance & Pipeline Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Monthly Deal Performance
              </h2>
              <p className="text-xs text-slate-500">
                Pipeline generated vs. closed-won revenue by month
              </p>
            </div>
            <Link
              to="/pipeline"
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
            >
              Pipeline <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.monthlyDealPerformance}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => `$${Math.round(Number(v) / 1000)}k`}
                />
                <Tooltip
                  formatter={(val: number) => [`$${Number(val).toLocaleString()}`, '']}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #334155',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Area
                  type="monotone"
                  dataKey="pipelineValue"
                  name="Total Pipeline ($)"
                  stroke="#4F46E5"
                  fill="#4F46E5"
                  fillOpacity={0.15}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="wonValue"
                  name="Closed Won ($)"
                  stroke="#10B981"
                  fill="#10B981"
                  fillOpacity={0.2}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="mb-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Sales Pipeline Distribution
            </h2>
            <p className="text-xs text-slate-500">Total vs. probability-weighted value by stage</p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.pipelineDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="stage" tick={{ fontSize: 10 }} />
                <YAxis
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => `$${Math.round(Number(v) / 1000)}k`}
                />
                <Tooltip
                  formatter={(val: number) => [`$${Number(val).toLocaleString()}`, '']}
                  contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="totalValue" name="Stage Value" fill="#4F46E5" radius={[6, 6, 0, 0]} />
                <Bar
                  dataKey="weightedValue"
                  name="Weighted Forecast"
                  fill="#10B981"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 2 Charts: Lead Conversion Funnel & Tasks by Status */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="mb-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Lead Conversion Funnel
            </h2>
            <p className="text-xs text-slate-500">Lead volume across CRM lifecycle stages</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.leadConversionFunnel} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis dataKey="stage" type="category" width={95} tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={{ borderRadius: '12px', fontSize: '12px' }} />
                <Bar dataKey="count" name="Leads Count" fill="#6366F1" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="mb-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Tasks by Status</h2>
            <p className="text-xs text-slate-500">Execution distribution across workflow columns</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts.tasksByStatus}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={3}
                >
                  {(charts.tasksByStatus || []).map((_: unknown, index: number) => (
                    <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: '12px', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 3 Charts: Employee Workload, Project Completion Trends, and Live Activity Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Employee Workload */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="mb-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Employee Workload</h2>
            <p className="text-xs text-slate-500">Completed vs. active assigned tasks</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.employeeWorkload} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis dataKey="name" type="category" width={100} tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={{ borderRadius: '12px', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="completed" stackId="a" name="Done" fill="#10B981" />
                <Bar dataKey="inProgress" stackId="a" name="In Progress" fill="#4F46E5" />
                <Bar dataKey="pending" stackId="a" name="Todo" fill="#F59E0B" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Project Completion Trends */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Project Completion Trends
                </h2>
                <p className="text-xs text-slate-500">Real-time task progress by project</p>
              </div>
              <Link to="/projects" className="text-xs font-semibold text-indigo-600 hover:underline">
                View All
              </Link>
            </div>
            <div className="space-y-3.5">
              {(charts.projectCompletionTrends || []).map(
                (p: {
                  id: string;
                  name: string;
                  code: string;
                  status: string;
                  progress: number;
                }) => (
                  <Link
                    key={p.id}
                    to={`/projects/${p.id}`}
                    className="block p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-semibold text-slate-900 dark:text-white truncate">
                        <span className="font-mono text-indigo-600 dark:text-indigo-400 mr-1.5">
                          {p.code}
                        </span>
                        {p.name}
                      </span>
                      <span className="font-bold text-slate-700 dark:text-slate-300">
                        {p.progress}%
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-indigo-600 transition-all"
                        style={{ width: `${p.progress}%` }}
                      />
                    </div>
                  </Link>
                )
              )}
            </div>
          </div>
        </div>

        {/* Live Organization Activity Feed */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-indigo-600" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Recent Workspace Activity
              </h2>
            </div>
            <StatusBadge value="LIVE" />
          </div>
          <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
            {(recentActivities || []).length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">No recent activity yet.</p>
            ) : (
              (recentActivities || []).map(
                (act: {
                  _id: string;
                  description: string;
                  entityType: string;
                  createdAt: string;
                  actorId?: { firstName?: string; lastName?: string };
                }) => (
                  <div
                    key={act._id}
                    className="flex items-start gap-2.5 text-xs border-b border-slate-100 dark:border-slate-800 pb-2.5 last:border-0"
                  >
                    <div className="w-2 h-2 rounded-full bg-indigo-600 mt-1.5 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-slate-800 dark:text-slate-200 font-medium">
                        {act.description}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {act.actorId
                          ? `${act.actorId.firstName} ${act.actorId.lastName} • `
                          : ''}
                        {new Date(act.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                )
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
