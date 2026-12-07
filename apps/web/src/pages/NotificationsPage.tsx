import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, Sliders } from 'lucide-react';
import { api } from '../services/api.js';
import {
  addToast,
  setUnreadNotificationsCount,
  useAppDispatch,
  useAppSelector,
} from '../store/index.js';
import { StatusBadge } from '../components/Badge.js';

export function NotificationsPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAppSelector((s) => s.auth);

  const [unreadOnly, setUnreadOnly] = useState(false);
  const [prefs, setPrefs] = useState({
    emailNotifications: user?.notificationPreferences?.emailNotifications ?? true,
    inAppNotifications: user?.notificationPreferences?.inAppNotifications ?? true,
    taskAssignments: user?.notificationPreferences?.taskAssignments ?? true,
    dealUpdates: user?.notificationPreferences?.dealUpdates ?? true,
    projectUpdates: user?.notificationPreferences?.projectUpdates ?? true,
    dailyDigest: user?.notificationPreferences?.dailyDigest ?? false,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['notifications', { unreadOnly }],
    queryFn: async () => {
      const res = await api.get('/notifications', {
        params: { unreadOnly, limit: 50 },
      });
      return res.data.data;
    },
  });

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => api.patch(`/notifications/${id}/read`),
    onSuccess: (res) => {
      dispatch(setUnreadNotificationsCount(res.data.data.unreadCount));
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: async () => api.post('/notifications/read-all'),
    onSuccess: () => {
      dispatch(setUnreadNotificationsCount(0));
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      dispatch(addToast({ type: 'success', title: 'All notifications marked as read' }));
    },
  });

  const savePrefsMutation = useMutation({
    mutationFn: async () => api.patch('/notifications/preferences', prefs),
    onSuccess: () => {
      dispatch(
        addToast({
          type: 'success',
          title: 'Notification Preferences Saved',
        })
      );
    },
  });

  const items = data?.items || [];
  const unreadCount = data?.unreadCount || 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Real-Time Notification Center
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Stay updated on task assignments, status changes, comments, and sales pipeline events.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setUnreadOnly(!unreadOnly)}
            className={`px-3.5 py-2 rounded-xl border text-xs font-semibold ${
              unreadOnly
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'border-slate-200 dark:border-slate-700'
            }`}
          >
            {unreadOnly ? 'Showing Unread Only' : `Filter Unread (${unreadCount})`}
          </button>

          {unreadCount > 0 && (
            <button
              onClick={() => markAllReadMutation.mutate()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white text-xs font-semibold"
            >
              <CheckCheck className="w-4 h-4" /> Mark All Read
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 8 Columns: Notification Stream */}
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          {isLoading ? (
            <div className="p-12 text-center text-xs text-slate-500">Loading notifications...</div>
          ) : items.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <Bell className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm font-semibold">No notifications to display</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map(
                (n: {
                  _id: string;
                  type: string;
                  title: string;
                  message: string;
                  link: string;
                  isRead: boolean;
                  createdAt: string;
                }) => (
                  <div
                    key={n._id}
                    className={`p-4 flex items-start justify-between gap-4 transition-colors ${
                      !n.isRead ? 'bg-indigo-50/40 dark:bg-indigo-950/20' : ''
                    }`}
                  >
                    <div className="space-y-1 flex-1">
                      <div className="flex items-center gap-2">
                        <StatusBadge value={n.type} />
                        <span className="text-[11px] text-slate-400">
                          {new Date(n.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <button
                        onClick={() => {
                          if (!n.isRead) markReadMutation.mutate(n._id);
                          navigate(n.link || '/dashboard');
                        }}
                        className="text-left block"
                      >
                        <p className="text-sm font-bold text-slate-900 dark:text-white hover:text-indigo-600">
                          {n.title}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                          {n.message}
                        </p>
                      </button>
                    </div>

                    {!n.isRead && (
                      <button
                        onClick={() => markReadMutation.mutate(n._id)}
                        className="text-xs font-semibold text-indigo-600 hover:underline shrink-0"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                )
              )}
            </div>
          )}
        </div>

        {/* Right 4 Columns: Notification Preferences */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4 h-fit">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-indigo-600" />
            <h2 className="text-sm font-bold">Delivery Preferences</h2>
          </div>

          <div className="space-y-3 text-xs">
            {[
              { key: 'inAppNotifications', label: 'Real-Time In-App Notifications' },
              { key: 'emailNotifications', label: 'Transactional Email Alerts' },
              { key: 'taskAssignments', label: 'Task Assignments & Comments' },
              { key: 'dealUpdates', label: 'Sales Pipeline Stage Changes' },
              { key: 'projectUpdates', label: 'Project Milestone Updates' },
              { key: 'dailyDigest', label: 'Daily Executive Summary Digest' },
            ].map((item) => {
              const k = item.key as keyof typeof prefs;
              return (
                <label
                  key={item.key}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 cursor-pointer"
                >
                  <span className="font-medium">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={prefs[k]}
                    onChange={(e) => setPrefs({ ...prefs, [k]: e.target.checked })}
                    className="w-4 h-4 accent-indigo-600"
                  />
                </label>
              );
            })}
          </div>

          <button
            onClick={() => savePrefsMutation.mutate()}
            disabled={savePrefsMutation.isPending}
            className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
          >
            {savePrefsMutation.isPending ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </div>
    </div>
  );
}
