import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PRIORITIES, TASK_STATUSES } from '@worksphere/shared';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Plus,
  Users,
  Flag,
  Activity,
} from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api.js';
import { addToast, useAppDispatch } from '../store/index.js';
import { Avatar, StatusBadge } from '../components/Badge.js';

export function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();

  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState('HIGH');
  const [newMilestoneTitle, setNewMilestoneTitle] = useState('');

  const { data: project, isLoading } = useQuery({
    queryKey: ['projects', id],
    queryFn: async () => {
      const res = await api.get(`/projects/${id}`);
      return res.data.data;
    },
    enabled: Boolean(id),
  });

  const createTaskMutation = useMutation({
    mutationFn: async () => {
      return api.post('/tasks', {
        title: newTaskTitle,
        projectId: id,
        priority: newTaskPriority,
        status: 'TODO',
      });
    },
    onSuccess: () => {
      setNewTaskTitle('');
      queryClient.invalidateQueries({ queryKey: ['projects', id] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      dispatch(addToast({ type: 'success', title: 'Task added to project' }));
    },
    onError: (err) => {
      dispatch(
        addToast({
          type: 'error',
          title: 'Could not add task',
          message: getApiErrorMessage(err),
        })
      );
    },
  });

  const updateMilestonesMutation = useMutation({
    mutationFn: async (
      milestones: Array<{ _id?: string; title: string; completed: boolean; dueDate?: string | null }>
    ) => {
      return api.patch(`/projects/${id}`, { milestones });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', id] });
    },
  });

  const updateTaskStatusMutation = useMutation({
    mutationFn: async ({ taskId, status }: { taskId: string; status: string }) => {
      return api.patch(`/tasks/${taskId}/status`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', id] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });

  if (isLoading || !project) {
    return <div className="p-12 text-center text-sm text-slate-500">Loading project workspace...</div>;
  }

  const milestones = project.milestones || [];
  const tasks = project.tasks || [];
  const members = project.members || [];
  const activities = project.activities || [];

  const toggleMilestone = (idx: number) => {
    const updated = milestones.map(
      (m: { _id?: string; title: string; completed: boolean }, i: number) =>
        i === idx ? { ...m, completed: !m.completed } : m
    );
    updateMilestonesMutation.mutate(updated);
  };

  const addMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMilestoneTitle.trim()) return;
    updateMilestonesMutation.mutate([
      ...milestones,
      { title: newMilestoneTitle.trim(), completed: false },
    ]);
    setNewMilestoneTitle('');
  };

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Overview Card */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <Link
            to="/projects"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Projects Portfolio
          </Link>
          <div className="flex items-center gap-2">
            <StatusBadge value={project.priority} />
            <StatusBadge value={project.status} />
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400">
                {project.code}
              </span>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">{project.name}</h1>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 max-w-3xl">
              {project.description}
            </p>
          </div>

          <div className="min-w-[220px] p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                Overall Progress
              </span>
              <span className="font-bold text-indigo-600 dark:text-indigo-400">
                {project.progress}%
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all"
                style={{ width: `${project.progress}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 8 Columns: Project Tasks */}
        <div className="lg:col-span-8 space-y-4">
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Project Tasks ({tasks.length})
              </h2>
              <Link
                to={`/tasks?projectId=${project._id}`}
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                Open in Kanban / Calendar View →
              </Link>
            </div>

            {/* Quick Add Task Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newTaskTitle.trim()) return;
                createTaskMutation.mutate();
              }}
              className="flex gap-2"
            >
              <input
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Add a new task to this project..."
                className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
              <select
                value={newTaskPriority}
                onChange={(e) => setNewTaskPriority(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={createTaskMutation.isPending}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Add Task
              </button>
            </form>

            {/* Task Items */}
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {tasks.map(
                (t: {
                  _id: string;
                  taskKey: string;
                  title: string;
                  status: string;
                  priority: string;
                  dueDate?: string;
                }) => (
                  <div
                    key={t._id}
                    className="py-3 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400 shrink-0">
                        {t.taskKey}
                      </span>
                      <Link
                        to={`/tasks?taskId=${t._id}`}
                        className={`font-medium truncate hover:text-indigo-600 ${
                          t.status === 'DONE' ? 'line-through text-slate-400' : ''
                        }`}
                      >
                        {t.title}
                      </Link>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <StatusBadge value={t.priority} />
                      <select
                        value={t.status}
                        onChange={(e) =>
                          updateTaskStatusMutation.mutate({
                            taskId: t._id,
                            status: e.target.value,
                          })
                        }
                        className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-semibold"
                      >
                        {TASK_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )
              )}
            </div>
          </div>
        </div>

        {/* Right 4 Columns: Milestones, Team Members & Activity */}
        <div className="lg:col-span-4 space-y-6">
          {/* Milestones */}
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Flag className="w-4 h-4 text-indigo-600" /> Milestones ({milestones.length})
            </h3>
            <div className="space-y-2">
              {milestones.map(
                (m: { _id?: string; title: string; completed: boolean }, idx: number) => (
                  <button
                    key={m._id || idx}
                    onClick={() => toggleMilestone(idx)}
                    className="w-full flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 text-left text-xs"
                  >
                    {m.completed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <span className={m.completed ? 'line-through text-slate-400' : 'font-medium'}>
                      {m.title}
                    </span>
                  </button>
                )
              )}
            </div>
            <form onSubmit={addMilestone} className="flex gap-2">
              <input
                value={newMilestoneTitle}
                onChange={(e) => setNewMilestoneTitle(e.target.value)}
                placeholder="New milestone..."
                className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white text-xs font-semibold"
              >
                Add
              </button>
            </form>
          </div>

          {/* Project Team */}
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-600" /> Project Squad ({members.length})
            </h3>
            <div className="space-y-2">
              {members.map((m: { _id: string; firstName: string; lastName: string; email: string }) => (
                <div key={m._id} className="flex items-center gap-2.5 text-xs">
                  <Avatar name={`${m.firstName} ${m.lastName}`} size="xs" />
                  <div>
                    <p className="font-semibold">
                      {m.firstName} {m.lastName}
                    </p>
                    <p className="text-[11px] text-slate-500">{m.email}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Project Activity */}
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Activity className="w-4 h-4 text-indigo-600" /> Activity History
            </h3>
            <div className="space-y-2.5 max-h-52 overflow-y-auto">
              {activities.map((a: { _id: string; description: string; createdAt: string }) => (
                <div key={a._id} className="text-xs border-b border-slate-100 dark:border-slate-800 pb-2">
                  <p className="font-medium">{a.description}</p>
                  <p className="text-[11px] text-slate-400">
                    {new Date(a.createdAt).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
