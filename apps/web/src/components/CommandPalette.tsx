import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Search,
  X,
  Users,
  Briefcase,
  FolderKanban,
  CheckSquare,
  Building2,
  UserCheck,
  ArrowRight,
} from 'lucide-react';
import { api } from '../services/api.js';
import { setCommandPaletteOpen, useAppDispatch, useAppSelector } from '../store/index.js';
import { StatusBadge } from './Badge.js';

export function CommandPalette() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const isOpen = useAppSelector((s) => s.ui.commandPaletteOpen);
  const [query, setQuery] = useState('');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        dispatch(setCommandPaletteOpen(!isOpen));
      } else if (e.key === 'Escape' && isOpen) {
        dispatch(setCommandPaletteOpen(false));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [dispatch, isOpen]);

  const { data, isFetching } = useQuery({
    queryKey: ['global-search', query],
    queryFn: async () => {
      const res = await api.get('/search', { params: { q: query } });
      return res.data.data;
    },
    enabled: isOpen && query.trim().length > 0,
  });

  if (!isOpen) return null;

  const go = (path: string) => {
    dispatch(setCommandPaletteOpen(false));
    setQuery('');
    navigate(path);
  };

  const results = data || {
    leads: [],
    customers: [],
    deals: [],
    projects: [],
    tasks: [],
    members: [],
  };

  const hasAnyResult =
    results.leads?.length > 0 ||
    results.customers?.length > 0 ||
    results.deals?.length > 0 ||
    results.projects?.length > 0 ||
    results.tasks?.length > 0 ||
    results.members?.length > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-slate-900/60 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Global workspace search"
        className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search leads, customers, deals, projects, tasks, or team members..."
            className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="text-xs text-slate-400 hover:text-slate-600"
            >
              Clear
            </button>
          )}
          <button
            onClick={() => dispatch(setCommandPaletteOpen(false))}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-3 space-y-4">
          {!query.trim() ? (
            <div className="py-4 px-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5 px-2">
                Quick Navigation
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { label: 'Executive Dashboard', path: '/dashboard' },
                  { label: 'CRM Leads & Customers', path: '/crm' },
                  { label: 'Sales Pipeline Kanban', path: '/pipeline' },
                  { label: 'Projects Portfolio', path: '/projects' },
                  { label: 'Tasks & Sprints', path: '/tasks' },
                  { label: 'Team & Workload', path: '/team' },
                  { label: 'Calendar Schedule', path: '/calendar' },
                  { label: 'Analytics & Reports', path: '/reports' },
                ].map((nav) => (
                  <button
                    key={nav.path}
                    onClick={() => go(nav.path)}
                    className="flex items-center justify-between px-3 py-2 rounded-xl text-left text-sm text-slate-700 dark:text-slate-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                  >
                    <span>{nav.label}</span>
                    <ArrowRight className="w-3.5 h-3.5 opacity-60" />
                  </button>
                ))}
              </div>
            </div>
          ) : isFetching ? (
            <div className="py-10 text-center text-sm text-slate-500">Searching workspace...</div>
          ) : !hasAnyResult ? (
            <div className="py-10 text-center text-sm text-slate-500">
              No matching records found for "{query}" in your organization.
            </div>
          ) : (
            <>
              {results.projects?.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 px-2 mb-1.5 flex items-center gap-1.5">
                    <FolderKanban className="w-3.5 h-3.5" /> Projects
                  </p>
                  {results.projects.map((p: { _id: string; name: string; code: string; status: string }) => (
                    <button
                      key={p._id}
                      onClick={() => go(`/projects/${p._id}`)}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/70 text-left"
                    >
                      <div>
                        <span className="text-xs font-mono text-indigo-600 dark:text-indigo-400 mr-2">
                          {p.code}
                        </span>
                        <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {p.name}
                        </span>
                      </div>
                      <StatusBadge value={p.status} />
                    </button>
                  ))}
                </div>
              )}

              {results.tasks?.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 px-2 mb-1.5 flex items-center gap-1.5">
                    <CheckSquare className="w-3.5 h-3.5" /> Tasks
                  </p>
                  {results.tasks.map((t: { _id: string; taskKey: string; title: string; status: string }) => (
                    <button
                      key={t._id}
                      onClick={() => go(`/tasks?taskId=${t._id}`)}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/70 text-left"
                    >
                      <div>
                        <span className="text-xs font-mono text-indigo-600 dark:text-indigo-400 mr-2">
                          {t.taskKey}
                        </span>
                        <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {t.title}
                        </span>
                      </div>
                      <StatusBadge value={t.status} />
                    </button>
                  ))}
                </div>
              )}

              {results.leads?.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 px-2 mb-1.5 flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5" /> Leads
                  </p>
                  {results.leads.map(
                    (l: {
                      _id: string;
                      firstName: string;
                      lastName: string;
                      company: string;
                      status: string;
                    }) => (
                      <button
                        key={l._id}
                        onClick={() => go(`/crm?leadId=${l._id}`)}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/70 text-left"
                      >
                        <div>
                          <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            {l.firstName} {l.lastName}
                          </span>
                          <span className="text-xs text-slate-500 ml-2">({l.company})</span>
                        </div>
                        <StatusBadge value={l.status} />
                      </button>
                    )
                  )}
                </div>
              )}

              {results.customers?.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 px-2 mb-1.5 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5" /> Customers
                  </p>
                  {results.customers.map(
                    (c: { _id: string; companyName: string; contactName: string; status: string }) => (
                      <button
                        key={c._id}
                        onClick={() => go(`/crm?tab=customers&customerId=${c._id}`)}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/70 text-left"
                      >
                        <div>
                          <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            {c.companyName}
                          </span>
                          <span className="text-xs text-slate-500 ml-2">{c.contactName}</span>
                        </div>
                        <StatusBadge value={c.status} />
                      </button>
                    )
                  )}
                </div>
              )}

              {results.deals?.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 px-2 mb-1.5 flex items-center gap-1.5">
                    <Briefcase className="w-3.5 h-3.5" /> Deals
                  </p>
                  {results.deals.map((d: { _id: string; title: string; value: number; stage: string }) => (
                    <button
                      key={d._id}
                      onClick={() => go('/pipeline')}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/70 text-left"
                    >
                      <div>
                        <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {d.title}
                        </span>
                        <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 ml-2">
                          ${Number(d.value || 0).toLocaleString()}
                        </span>
                      </div>
                      <StatusBadge value={d.stage} />
                    </button>
                  ))}
                </div>
              )}

              {results.members?.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 px-2 mb-1.5 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" /> Team Members
                  </p>
                  {results.members.map(
                    (m: { id: string; fullName: string; jobTitle: string; role: string }) => (
                      <button
                        key={m.id}
                        onClick={() => go('/team')}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/70 text-left"
                      >
                        <div>
                          <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            {m.fullName}
                          </span>
                          <span className="text-xs text-slate-500 ml-2">{m.jobTitle}</span>
                        </div>
                        <StatusBadge value={m.role} />
                      </button>
                    )
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
