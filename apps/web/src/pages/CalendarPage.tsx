import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  CheckSquare,
  Briefcase,
  UserCheck,
} from 'lucide-react';
import { api } from '../services/api.js';
import { StatusBadge } from '../components/Badge.js';

export function CalendarPage() {
  const [viewDate, setViewDate] = useState(() => new Date());

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfWeek = new Date(year, month, 1).getDay();

  const { data: tasks = [] } = useQuery({
    queryKey: ['tasks'],
    queryFn: async () => {
      const res = await api.get('/tasks');
      return res.data.data;
    },
  });

  const { data: deals = [] } = useQuery({
    queryKey: ['deals'],
    queryFn: async () => {
      const res = await api.get('/deals');
      return res.data.data;
    },
  });

  const { data: leadsResponse } = useQuery({
    queryKey: ['leads', 'calendar'],
    queryFn: async () => {
      const res = await api.get('/leads', { params: { limit: 50 } });
      return res.data;
    },
  });

  const leads = leadsResponse?.data || [];

  const prevMonth = () => setViewDate(new Date(year, month - 1, 1));
  const nextMonth = () => setViewDate(new Date(year, month + 1, 1));

  const blankDays = Array.from({ length: firstDayOfWeek }, (_, i) => i);
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Organization Master Calendar
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Unified schedule of task deadlines, sales deal close dates, and lead follow-up
            reminders.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={prevMonth}
            aria-label="Previous month"
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-sm font-bold min-w-[140px] text-center">
            {viewDate.toLocaleString('default', { month: 'long', year: 'numeric' })}
          </span>
          <button
            onClick={nextMonth}
            aria-label="Next month"
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-xs px-2">
        <span className="inline-flex items-center gap-1.5 font-medium text-indigo-600 dark:text-indigo-400">
          <CheckSquare className="w-3.5 h-3.5" /> Project Tasks
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium text-emerald-600 dark:text-emerald-400">
          <Briefcase className="w-3.5 h-3.5" /> Deal Closing Dates
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium text-amber-600 dark:text-amber-400">
          <UserCheck className="w-3.5 h-3.5" /> Lead Follow-Ups
        </span>
      </div>

      {/* Calendar Grid */}
      <div className="bg-white dark:bg-slate-900 p-3 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-x-auto">
        <div className="min-w-[680px]">
          <div className="grid grid-cols-7 gap-2 mb-2 text-center text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2">
          {blankDays.map((b) => (
            <div
              key={`blank-${b}`}
              className="min-h-[120px] rounded-xl bg-slate-50/30 dark:bg-slate-900/20"
            />
          ))}

          {days.map((day) => {
            const matchDate = (dateStr?: string) => {
              if (!dateStr) return false;
              const d = new Date(dateStr);
              return (
                d.getFullYear() === year && d.getMonth() === month && d.getDate() === day
              );
            };

            const dayTasks = tasks.filter((t: { dueDate?: string }) => matchDate(t.dueDate));
            const dayDeals = deals.filter((d: { expectedCloseDate?: string }) =>
              matchDate(d.expectedCloseDate)
            );
            const dayLeads = leads.filter((l: { followUpDate?: string }) =>
              matchDate(l.followUpDate)
            );

            const today = new Date();
            const isToday =
              today.getFullYear() === year &&
              today.getMonth() === month &&
              today.getDate() === day;

            return (
              <div
                key={day}
                className={`min-h-[120px] p-2 rounded-xl border ${
                  isToday
                    ? 'border-indigo-500 bg-indigo-50/20 dark:bg-indigo-950/20'
                    : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/50'
                } space-y-1`}
              >
                <div className="flex items-center justify-between text-xs font-bold">
                  <span
                    className={
                      isToday
                        ? 'w-6 h-6 rounded-full bg-indigo-600 text-white flex items-center justify-center'
                        : 'text-slate-500'
                    }
                  >
                    {day}
                  </span>
                </div>

                <div className="space-y-1">
                  {dayTasks.map((t: { _id: string; taskKey: string; title: string }) => (
                    <Link
                      key={t._id}
                      to={`/tasks?taskId=${t._id}`}
                      className="block px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 text-[10px] font-medium truncate"
                    >
                      {t.taskKey}: {t.title}
                    </Link>
                  ))}
                  {dayDeals.map((d: { _id: string; title: string; value: number }) => (
                    <Link
                      key={d._id}
                      to="/pipeline"
                      className="block px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 text-[10px] font-medium truncate"
                    >
                      Deal: {d.title}
                    </Link>
                  ))}
                  {dayLeads.map(
                    (l: { _id: string; firstName: string; lastName: string; company: string }) => (
                      <Link
                        key={l._id}
                        to={`/crm?leadId=${l._id}`}
                        className="block px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 text-[10px] font-medium truncate"
                      >
                        Follow-up: {l.company}
                      </Link>
                    )
                  )}
                </div>
              </div>
            );
          })}
          </div>
        </div>
      </div>
    </div>
  );
}
