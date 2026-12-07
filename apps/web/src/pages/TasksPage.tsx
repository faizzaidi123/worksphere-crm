import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  DndContext,
  DragEndEvent,
  PointerSensor,
  useSensor,
  useSensors,
  useDroppable,
  useDraggable,
} from '@dnd-kit/core';
import { PRIORITIES, TASK_STATUSES, TaskStatus } from '@worksphere/shared';
import {
  Search,
  Plus,
  LayoutGrid,
  List as ListIcon,
  Calendar as CalendarIcon,
  GripVertical,
  MessageSquare,
  Paperclip,
  CheckSquare,
  CheckCircle2,
  Circle,
  X,
  Upload,
  Link2,
} from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api.js';
import { addToast, useAppDispatch } from '../store/index.js';
import { Avatar, StatusBadge } from '../components/Badge.js';

interface TaskRecord {
  _id: string;
  taskKey: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: string;
  dueDate?: string;
  labels: string[];
  subtasks: Array<{ _id?: string; title: string; completed: boolean }>;
  dependencies?: Array<{ _id: string; taskKey: string; title: string; status: string }>;
  projectId?: { _id: string; name: string; code: string };
  assignees: Array<{ _id: string; firstName: string; lastName: string }>;
  commentCount: number;
  attachmentCount: number;
}

function DraggableTaskCard({
  task,
  onSelect,
  onStatusChange,
}: {
  task: TaskRecord;
  onSelect: (taskId: string) => void;
  onStatusChange: (taskId: string, status: TaskStatus) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task._id,
    data: { task },
  });

  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined;

  const doneSubtasks = (task.subtasks || []).filter((s) => s.completed).length;
  const totalSubtasks = (task.subtasks || []).length;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:border-indigo-500/60 transition-all space-y-2.5 ${
        isDragging ? 'opacity-60 ring-2 ring-indigo-500 z-40' : ''
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-mono font-bold text-indigo-600 dark:text-indigo-400">
          {task.taskKey}
        </span>
        <div className="flex items-center gap-1">
          <StatusBadge value={task.priority} />
          <button
            {...listeners}
            {...attributes}
            aria-label={`Drag task ${task.taskKey}`}
            className="p-1 text-slate-400 hover:text-slate-600 cursor-grab"
          >
            <GripVertical className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <button
        onClick={() => onSelect(task._id)}
        className="text-left text-xs font-bold text-slate-900 dark:text-white hover:text-indigo-600 line-clamp-2 block"
      >
        {task.title}
      </button>

      {task.labels?.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {task.labels.slice(0, 3).map((lbl) => (
            <span
              key={lbl}
              className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] text-slate-600 dark:text-slate-400"
            >
              #{lbl}
            </span>
          ))}
        </div>
      )}

      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
        <div className="flex items-center gap-2">
          <div className="flex -space-x-1">
            {(task.assignees || []).slice(0, 3).map((a) => (
              <Avatar key={a._id} name={`${a.firstName} ${a.lastName}`} size="xs" />
            ))}
          </div>
          {totalSubtasks > 0 && (
            <span className="inline-flex items-center gap-0.5 text-[10px]">
              <CheckSquare className="w-3 h-3" /> {doneSubtasks}/{totalSubtasks}
            </span>
          )}
          {task.commentCount > 0 && (
            <span className="inline-flex items-center gap-0.5 text-[10px]">
              <MessageSquare className="w-3 h-3" /> {task.commentCount}
            </span>
          )}
        </div>

        <select
          aria-label={`Status for ${task.taskKey}`}
          value={task.status}
          onChange={(e) => onStatusChange(task._id, e.target.value as TaskStatus)}
          className="text-[10px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-1.5 py-0.5 font-medium"
        >
          {TASK_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

function DroppableTaskColumn({
  status,
  tasks,
  onSelectTask,
  onStatusChange,
}: {
  status: TaskStatus;
  tasks: TaskRecord[];
  onSelectTask: (taskId: string) => void;
  onStatusChange: (taskId: string, status: TaskStatus) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });

  return (
    <div
      ref={setNodeRef}
      data-testid={`task-column-${status}`}
      className={`flex flex-col rounded-2xl bg-slate-100/80 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800 p-3 min-h-[520px] transition-colors ${
        isOver ? 'ring-2 ring-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/30' : ''
      }`}
    >
      <div className="flex items-center justify-between px-1 pb-3 mb-2 border-b border-slate-200 dark:border-slate-800">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
          {status.replace('_', ' ')}
        </span>
        <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
          {tasks.length}
        </span>
      </div>
      <div className="flex-1 space-y-2.5">
        {tasks.map((task) => (
          <DraggableTaskCard
            key={task._id}
            task={task}
            onSelect={onSelectTask}
            onStatusChange={onStatusChange}
          />
        ))}
      </div>
    </div>
  );
}

export function TasksPage() {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();

  const [viewMode, setViewMode] = useState<'KANBAN' | 'LIST' | 'CALENDAR'>('KANBAN');
  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState(searchParams.get('projectId') || '');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [myTasksOnly, setMyTasksOnly] = useState(false);

  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(
    searchParams.get('taskId')
  );
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  );

  const { data: projects = [] } = useQuery({
    queryKey: ['projects'],
    queryFn: async () => {
      const res = await api.get('/projects');
      return res.data.data;
    },
  });

  const { data: members = [] } = useQuery({
    queryKey: ['team', 'members'],
    queryFn: async () => {
      const res = await api.get('/team/members');
      return res.data.data;
    },
  });

  const { data: tasks = [], isLoading } = useQuery<TaskRecord[]>({
    queryKey: [
      'tasks',
      {
        search,
        projectId: projectFilter,
        priority: priorityFilter,
        myTasks: myTasksOnly,
      },
    ],
    queryFn: async () => {
      const res = await api.get('/tasks', {
        params: {
          search: search || undefined,
          projectId: projectFilter || undefined,
          priority: priorityFilter || undefined,
          myTasks: myTasksOnly || undefined,
        },
      });
      return res.data.data;
    },
  });

  const { data: selectedTaskDetail } = useQuery({
    queryKey: ['tasks', selectedTaskId],
    queryFn: async () => {
      const res = await api.get(`/tasks/${selectedTaskId}`);
      return res.data.data;
    },
    enabled: Boolean(selectedTaskId),
  });

  // Optimistic task status mutation
  const statusMutation = useMutation({
    mutationFn: async ({ taskId, status }: { taskId: string; status: TaskStatus }) => {
      const res = await api.patch(`/tasks/${taskId}/status`, { status });
      return res.data.data;
    },
    onMutate: async ({ taskId, status }) => {
      const queryKey = [
        'tasks',
        { search, projectId: projectFilter, priority: priorityFilter, myTasks: myTasksOnly },
      ];
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<TaskRecord[]>(queryKey);
      if (previous) {
        queryClient.setQueryData<TaskRecord[]>(
          queryKey,
          previous.map((t) => (t._id === taskId ? { ...t, status } : t))
        );
      }
      return { previous, queryKey };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(ctx.queryKey, ctx.previous);
      }
      dispatch(
        addToast({
          type: 'error',
          title: 'Failed to update task status',
          message: getApiErrorMessage(err),
        })
      );
    },
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      dispatch(
        addToast({
          type: 'success',
          title: `${updated.taskKey} → ${updated.status}`,
        })
      );
    },
  });

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;
    const taskId = String(active.id);
    const targetStatus = String(over.id) as TaskStatus;
    const current = tasks.find((t) => t._id === taskId);
    if (current && current.status !== targetStatus && TASK_STATUSES.includes(targetStatus)) {
      statusMutation.mutate({ taskId, status: targetStatus });
    }
  };

  // Create Task state
  const [newTaskForm, setNewTaskForm] = useState({
    title: '',
    description: '',
    projectId: '',
    status: 'TODO',
    priority: 'HIGH',
    assigneeId: '',
    dueDate: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
    labels: 'feature, sprint',
    dependencyId: '',
  });

  const createTaskMutation = useMutation({
    mutationFn: async () => {
      const targetProj = newTaskForm.projectId || projectFilter || projects?.[0]?._id;
      return api.post('/tasks', {
        title: newTaskForm.title,
        description: newTaskForm.description,
        projectId: targetProj,
        status: newTaskForm.status,
        priority: newTaskForm.priority,
        assignees: newTaskForm.assigneeId ? [newTaskForm.assigneeId] : [],
        dueDate: newTaskForm.dueDate || null,
        labels: newTaskForm.labels
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        dependencies: newTaskForm.dependencyId ? [newTaskForm.dependencyId] : [],
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setCreateModalOpen(false);
      setNewTaskForm({ ...newTaskForm, title: '', description: '' });
      dispatch(addToast({ type: 'success', title: 'Task Created & Assigned' }));
    },
    onError: (err) => {
      dispatch(
        addToast({
          type: 'error',
          title: 'Could not create task',
          message: getApiErrorMessage(err),
        })
      );
    },
  });

  // Update subtasks on selected task
  const updateSubtasksMutation = useMutation({
    mutationFn: async (
      subtasks: Array<{ _id?: string; title: string; completed: boolean }>
    ) => {
      return api.patch(`/tasks/${selectedTaskId}`, { subtasks });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', selectedTaskId] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });

  // Add comment to task
  const addCommentMutation = useMutation({
    mutationFn: async () => {
      return api.post(`/tasks/${selectedTaskId}/comments`, { content: commentText });
    },
    onSuccess: () => {
      setCommentText('');
      queryClient.invalidateQueries({ queryKey: ['tasks', selectedTaskId] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      dispatch(addToast({ type: 'success', title: 'Comment posted' }));
    },
  });

  // Upload attachment to task (Max 70 MB)
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedTaskId) return;
    const maxBytes = 70 * 1024 * 1024; // 70 MB
    if (file.size > maxBytes) {
      dispatch(
        addToast({
          type: 'error',
          title: 'File exceeds 70 MB limit',
          message: 'Please select a file up to 70 MB.',
        })
      );
      return;
    }
    const formData = new FormData();
    formData.append('file', file);
    try {
      await api.post(`/tasks/${selectedTaskId}/attachments`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      queryClient.invalidateQueries({ queryKey: ['tasks', selectedTaskId] });
      dispatch(addToast({ type: 'success', title: 'Attachment Uploaded (Max 70 MB)' }));
    } catch (err) {
      dispatch(
        addToast({
          type: 'error',
          title: 'Upload failed',
          message: getApiErrorMessage(err),
        })
      );
    }
  };

  // Build Calendar View days for current month
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const calendarDays = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  return (
    <div className="space-y-6">
      {/* Header & View Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Task Orchestration & Sprint Workspace
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Switch seamlessly between Kanban board, filterable table list, and due-date calendar.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {/* 3-View Toggle */}
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
            <button
              onClick={() => setViewMode('KANBAN')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                viewMode === 'KANBAN'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" /> Kanban
            </button>
            <button
              onClick={() => setViewMode('LIST')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                viewMode === 'LIST'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <ListIcon className="w-3.5 h-3.5" /> List
            </button>
            <button
              onClick={() => setViewMode('CALENDAR')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                viewMode === 'CALENDAR'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <CalendarIcon className="w-3.5 h-3.5" /> Calendar
            </button>
          </div>

          <button
            onClick={() => setCreateModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm"
          >
            <Plus className="w-4 h-4" /> New Task
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-wrap items-center gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks by key, title, label..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
          />
        </div>

        <select
          aria-label="Filter tasks by project"
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
        >
          <option value="">All Projects</option>
          {projects.map((p: { _id: string; name: string; code: string }) => (
            <option key={p._id} value={p._id}>
              [{p.code}] {p.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter tasks by priority"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
        >
          <option value="">All Priorities</option>
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>

        <button
          onClick={() => setMyTasksOnly(!myTasksOnly)}
          className={`px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors ${
            myTasksOnly
              ? 'bg-indigo-600 text-white border-indigo-600'
              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
          }`}
        >
          Assigned to Me
        </button>
      </div>

      {/* VIEW 1: KANBAN VIEW */}
      {viewMode === 'KANBAN' && (
        <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {TASK_STATUSES.map((st) => (
              <DroppableTaskColumn
                key={st}
                status={st}
                tasks={tasks.filter((t) => t.status === st)}
                onSelectTask={(id) => setSelectedTaskId(id)}
                onStatusChange={(taskId, status) => statusMutation.mutate({ taskId, status })}
              />
            ))}
          </div>
        </DndContext>
      )}

      {/* VIEW 2: LIST VIEW */}
      {viewMode === 'LIST' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          {isLoading ? (
            <div className="p-12 text-center text-sm text-slate-500">Loading tasks...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50/50 dark:bg-slate-800/40">
                    <th className="py-3.5 px-4">Key</th>
                    <th className="py-3.5 px-4">Task Title</th>
                    <th className="py-3.5 px-4">Project</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4">Priority</th>
                    <th className="py-3.5 px-4">Assignees</th>
                    <th className="py-3.5 px-4">Due Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {tasks.map((task) => (
                    <tr
                      key={task._id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-mono font-bold text-indigo-600 dark:text-indigo-400">
                        {task.taskKey}
                      </td>
                      <td className="py-3.5 px-4">
                        <button
                          onClick={() => setSelectedTaskId(task._id)}
                          className="font-semibold text-slate-900 dark:text-white hover:text-indigo-600 text-left"
                        >
                          {task.title}
                        </button>
                      </td>
                      <td className="py-3.5 px-4 text-slate-500">
                        {task.projectId?.name || '—'}
                      </td>
                      <td className="py-3.5 px-4">
                        <select
                          value={task.status}
                          onChange={(e) =>
                            statusMutation.mutate({
                              taskId: task._id,
                              status: e.target.value as TaskStatus,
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
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge value={task.priority} />
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center -space-x-1">
                          {(task.assignees || []).map((a) => (
                            <Avatar key={a._id} name={`${a.firstName} ${a.lastName}`} size="xs" />
                          ))}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-500">
                        {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* VIEW 3: CALENDAR VIEW */}
      {viewMode === 'CALENDAR' && (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">
              {now.toLocaleString('default', { month: 'long', year: 'numeric' })} — Task Due Dates
            </h2>
            <span className="text-xs text-slate-500">
              Click any scheduled task pill to inspect details
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5">
            {calendarDays.map((day) => {
              const dayTasks = tasks.filter((t) => {
                if (!t.dueDate) return false;
                const d = new Date(t.dueDate);
                return d.getDate() === day && d.getMonth() === currentMonth;
              });
              const isToday = day === now.getDate();

              return (
                <div
                  key={day}
                  className={`min-h-[115px] p-2.5 rounded-xl border ${
                    isToday
                      ? 'border-indigo-500 bg-indigo-50/20 dark:bg-indigo-950/20'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                    <span className={isToday ? 'text-indigo-600' : 'text-slate-500'}>{day}</span>
                    {dayTasks.length > 0 && (
                      <span className="text-[10px] px-1.5 rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
                        {dayTasks.length}
                      </span>
                    )}
                  </div>
                  <div className="space-y-1">
                    {dayTasks.map((t) => (
                      <button
                        key={t._id}
                        onClick={() => setSelectedTaskId(t._id)}
                        className="w-full text-left px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-indigo-500 text-[10px] font-medium truncate block"
                      >
                        <span className="font-mono text-indigo-600 mr-1">{t.taskKey}</span>
                        {t.title}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Create Task Modal */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Create Project Task</h3>
              <button onClick={() => setCreateModalOpen(false)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createTaskMutation.mutate();
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-semibold mb-1">Task Title *</label>
                <input
                  required
                  value={newTaskForm.title}
                  onChange={(e) => setNewTaskForm({ ...newTaskForm, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Description</label>
                <textarea
                  rows={3}
                  value={newTaskForm.description}
                  onChange={(e) => setNewTaskForm({ ...newTaskForm, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Project *</label>
                  <select
                    value={newTaskForm.projectId || projectFilter || projects?.[0]?._id || ''}
                    onChange={(e) => setNewTaskForm({ ...newTaskForm, projectId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  >
                    {projects.map((p: { _id: string; name: string; code: string }) => (
                      <option key={p._id} value={p._id}>
                        [{p.code}] {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Assign Employee</label>
                  <select
                    value={newTaskForm.assigneeId}
                    onChange={(e) => setNewTaskForm({ ...newTaskForm, assigneeId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  >
                    <option value="">Unassigned</option>
                    {members.map((m: { userId: string; fullName: string }) => (
                      <option key={m.userId} value={m.userId}>
                        {m.fullName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Status</label>
                  <select
                    value={newTaskForm.status}
                    onChange={(e) => setNewTaskForm({ ...newTaskForm, status: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  >
                    {TASK_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Priority</label>
                  <select
                    value={newTaskForm.priority}
                    onChange={(e) => setNewTaskForm({ ...newTaskForm, priority: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Due Date</label>
                  <input
                    type="date"
                    value={newTaskForm.dueDate}
                    onChange={(e) => setNewTaskForm({ ...newTaskForm, dueDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Depends On Task (Optional Dependency)
                </label>
                <select
                  value={newTaskForm.dependencyId}
                  onChange={(e) => setNewTaskForm({ ...newTaskForm, dependencyId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                >
                  <option value="">No prerequisite dependency</option>
                  {tasks.slice(0, 20).map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.taskKey} — {t.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs text-slate-500"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createTaskMutation.isPending}
                  className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
                >
                  Create Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Task Detail Drawer (Subtasks, Dependencies, Comments, Attachments, Activity) */}
      {selectedTaskId && selectedTaskDetail && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-sm">
          <div className="w-full max-w-xl bg-white dark:bg-slate-900 h-full overflow-y-auto p-6 border-l border-slate-200 dark:border-slate-800 space-y-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold text-indigo-600">
                    {selectedTaskDetail.taskKey}
                  </span>
                  <StatusBadge value={selectedTaskDetail.priority} />
                  <StatusBadge value={selectedTaskDetail.status} />
                </div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-1.5">
                  {selectedTaskDetail.title}
                </h2>
              </div>
              <button onClick={() => setSelectedTaskId(null)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
              {selectedTaskDetail.description || 'No description provided.'}
            </p>

            {/* Quick Status Switcher */}
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-2">
                Workflow Status
              </span>
              <div className="flex flex-wrap gap-1.5">
                {TASK_STATUSES.map((st) => (
                  <button
                    key={st}
                    onClick={() => {
                      statusMutation.mutate({ taskId: selectedTaskDetail._id, status: st });
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                      selectedTaskDetail.status === st
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {st.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>

            {/* Subtasks Checklist */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Subtasks ({(selectedTaskDetail.subtasks || []).length})
              </h4>
              <div className="space-y-1.5 mb-2.5">
                {(selectedTaskDetail.subtasks || []).map(
                  (sub: { _id?: string; title: string; completed: boolean }, idx: number) => (
                    <button
                      key={sub._id || idx}
                      onClick={() => {
                        const updated = selectedTaskDetail.subtasks.map(
                          (item: { title: string; completed: boolean }, i: number) =>
                            i === idx ? { ...item, completed: !item.completed } : item
                        );
                        updateSubtasksMutation.mutate(updated);
                      }}
                      className="w-full flex items-center gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs text-left"
                    >
                      {sub.completed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      ) : (
                        <Circle className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <span className={sub.completed ? 'line-through text-slate-400' : ''}>
                        {sub.title}
                      </span>
                    </button>
                  )
                )}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newSubtaskTitle.trim()) return;
                  updateSubtasksMutation.mutate([
                    ...(selectedTaskDetail.subtasks || []),
                    { title: newSubtaskTitle.trim(), completed: false },
                  ]);
                  setNewSubtaskTitle('');
                }}
                className="flex gap-2"
              >
                <input
                  value={newSubtaskTitle}
                  onChange={(e) => setNewSubtaskTitle(e.target.value)}
                  placeholder="Add subtask item..."
                  className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white text-xs font-semibold"
                >
                  Add
                </button>
              </form>
            </div>

            {/* Dependencies */}
            {(selectedTaskDetail.dependencies || []).length > 0 && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5" /> Task Dependencies
                </h4>
                <div className="space-y-1.5">
                  {selectedTaskDetail.dependencies.map(
                    (dep: { _id: string; taskKey: string; title: string; status: string }) => (
                      <div
                        key={dep._id}
                        className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-xs"
                      >
                        <span>
                          <strong className="font-mono text-indigo-600 mr-1.5">
                            {dep.taskKey}
                          </strong>
                          {dep.title}
                        </span>
                        <StatusBadge value={dep.status} />
                      </div>
                    )
                  )}
                </div>
              </div>
            )}

            {/* File Attachments */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Paperclip className="w-3.5 h-3.5" /> Attachments (
                  {(selectedTaskDetail.attachments || []).length})
                </h4>
                <label className="cursor-pointer inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline">
                  <Upload className="w-3.5 h-3.5" /> Upload File (Max 70 MB)
                  <input type="file" onChange={handleFileUpload} className="hidden" />
                </label>
              </div>
              <div className="space-y-1.5">
                {(selectedTaskDetail.attachments || []).map(
                  (att: { _id: string; originalName: string; sizeBytes: number; url: string }) => (
                    <a
                      key={att._id}
                      href={att.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs hover:border-indigo-500"
                    >
                      <span className="font-medium truncate">{att.originalName}</span>
                      <span className="text-slate-400">
                        {Math.max(1, Math.round(att.sizeBytes / 1024))} KB
                      </span>
                    </a>
                  )
                )}
              </div>
            </div>

            {/* Comments Thread */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5" /> Collaboration Comments (
                {(selectedTaskDetail.comments || []).length})
              </h4>
              <div className="space-y-2.5 mb-3">
                {(selectedTaskDetail.comments || []).map(
                  (c: {
                    _id: string;
                    content: string;
                    createdAt: string;
                    authorId?: { firstName?: string; lastName?: string };
                  }) => (
                    <div
                      key={c._id}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold">
                          {c.authorId ? `${c.authorId.firstName} ${c.authorId.lastName}` : 'Member'}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {new Date(c.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-300">{c.content}</p>
                    </div>
                  )
                )}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!commentText.trim()) return;
                  addCommentMutation.mutate();
                }}
                className="flex gap-2"
              >
                <input
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write a comment..."
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                />
                <button
                  type="submit"
                  disabled={addCommentMutation.isPending}
                  className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
                >
                  Post
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
