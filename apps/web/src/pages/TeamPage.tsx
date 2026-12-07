import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Users,
  UserPlus,
  Shield,
  Mail,
  CheckCircle2,
  X,
  Plus,
  Copy,
  Trash2,
} from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api.js';
import { addToast, useAppDispatch, useAppSelector } from '../store/index.js';
import { Avatar, StatusBadge } from '../components/Badge.js';

export function TeamPage() {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const { membership } = useAppSelector((s) => s.auth);

  const [activeTab, setActiveTab] = useState<'EMPLOYEES' | 'TEAMS' | 'INVITATIONS'>('EMPLOYEES');
  const [search, setSearch] = useState('');
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [teamModalOpen, setTeamModalOpen] = useState(false);
  const [latestInviteLink, setLatestInviteLink] = useState('');

  const [inviteForm, setInviteForm] = useState({
    email: '',
    firstName: '',
    lastName: '',
    role: 'EMPLOYEE',
    department: 'Engineering',
    jobTitle: 'Full-Stack Engineer',
    teamId: '',
  });

  const [teamForm, setTeamForm] = useState({
    name: '',
    department: 'Engineering',
    description: '',
    color: '#4F46E5',
  });

  const { data: members = [], isLoading: membersLoading } = useQuery({
    queryKey: ['team', 'members', search],
    queryFn: async () => {
      const res = await api.get('/team/members', {
        params: { search: search || undefined },
      });
      return res.data.data;
    },
  });

  const { data: teams = [] } = useQuery({
    queryKey: ['team', 'teams'],
    queryFn: async () => {
      const res = await api.get('/team/teams');
      return res.data.data;
    },
  });

  const { data: invitations = [] } = useQuery({
    queryKey: ['invitations'],
    queryFn: async () => {
      const res = await api.get('/team/invitations');
      return res.data.data;
    },
  });

  const inviteMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post('/team/invitations', {
        ...inviteForm,
        teamId: inviteForm.teamId || null,
      });
      return res.data.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['invitations'] });
      if (data?.inviteUrl) {
        setLatestInviteLink(data.inviteUrl);
      }
      dispatch(
        addToast({
          type: 'success',
          title: 'Invitation Sent',
          message: `Invited ${inviteForm.email} as ${inviteForm.role}`,
        })
      );
      setInviteForm({ ...inviteForm, email: '', firstName: '', lastName: '' });
    },
    onError: (err) => {
      dispatch(
        addToast({
          type: 'error',
          title: 'Invitation failed',
          message: getApiErrorMessage(err),
        })
      );
    },
  });

  const createTeamMutation = useMutation({
    mutationFn: async () => {
      return api.post('/team/teams', teamForm);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team', 'teams'] });
      setTeamModalOpen(false);
      setTeamForm({ name: '', department: 'Engineering', description: '', color: '#4F46E5' });
      dispatch(addToast({ type: 'success', title: 'Team Created' }));
    },
    onError: (err) => {
      dispatch(
        addToast({
          type: 'error',
          title: 'Failed to create team',
          message: getApiErrorMessage(err),
        })
      );
    },
  });

  const updateMemberMutation = useMutation({
    mutationFn: async ({
      membershipId,
      updates,
    }: {
      membershipId: string;
      updates: Record<string, unknown>;
    }) => {
      return api.patch(`/team/members/${membershipId}`, updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team', 'members'] });
      dispatch(addToast({ type: 'success', title: 'Employee record updated' }));
    },
    onError: (err) => {
      dispatch(
        addToast({
          type: 'error',
          title: 'Could not update member',
          message: getApiErrorMessage(err),
        })
      );
    },
  });

  const revokeInviteMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/team/invitations/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invitations'] });
      dispatch(addToast({ type: 'info', title: 'Invitation Revoked' }));
    },
  });

  const isOrgAdmin =
    membership?.role === 'ORG_ADMIN' || membership?.role === 'SUPER_ADMIN';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Employee Directory, Teams & Workload
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Manage organization memberships, departments, RBAC roles, invitations, and task
            completion velocity.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setTeamModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" /> New Team
          </button>
          <button
            onClick={() => {
              setLatestInviteLink('');
              setInviteModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm"
          >
            <UserPlus className="w-3.5 h-3.5" /> Invite Employee
          </button>
        </div>
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
        <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
          <button
            onClick={() => setActiveTab('EMPLOYEES')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold ${
              activeTab === 'EMPLOYEES'
                ? 'bg-white dark:bg-slate-900 text-indigo-600 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Employees & Workload ({members.length})
          </button>
          <button
            onClick={() => setActiveTab('TEAMS')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold ${
              activeTab === 'TEAMS'
                ? 'bg-white dark:bg-slate-900 text-indigo-600 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Teams ({teams.length})
          </button>
          <button
            onClick={() => setActiveTab('INVITATIONS')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold ${
              activeTab === 'INVITATIONS'
                ? 'bg-white dark:bg-slate-900 text-indigo-600 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Invitations ({invitations.length})
          </button>
        </div>

        {activeTab === 'EMPLOYEES' && (
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search employees by name, email, department..."
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs w-full sm:w-64"
          />
        )}
      </div>

      {/* TAB 1: EMPLOYEES & WORKLOAD */}
      {activeTab === 'EMPLOYEES' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          {membersLoading ? (
            <div className="p-12 text-center text-sm text-slate-500">Loading employees...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50/50 dark:bg-slate-800/40">
                    <th className="py-3.5 px-4">Employee</th>
                    <th className="py-3.5 px-4">Department & Title</th>
                    <th className="py-3.5 px-4">Role</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4">Workload & Completion</th>
                    <th className="py-3.5 px-4 text-right">Access Control</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {members.map(
                    (m: {
                      membershipId: string;
                      userId: string;
                      fullName: string;
                      email: string;
                      role: string;
                      department: string;
                      jobTitle: string;
                      status: string;
                      workload: {
                        totalAssigned: number;
                        completed: number;
                        inProgress: number;
                        pending: number;
                        overdue: number;
                        completionRate: number;
                      };
                    }) => (
                      <tr
                        key={m.membershipId}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                      >
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <Avatar name={m.fullName} size="sm" />
                            <div>
                              <p className="font-bold text-slate-900 dark:text-white">
                                {m.fullName}
                              </p>
                              <p className="text-slate-500">{m.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-slate-800 dark:text-slate-200">
                            {m.jobTitle}
                          </p>
                          <p className="text-slate-500">{m.department}</p>
                        </td>
                        <td className="py-3.5 px-4">
                          {isOrgAdmin ? (
                            <select
                              aria-label={`Role for ${m.fullName}`}
                              value={m.role}
                              onChange={(e) =>
                                updateMemberMutation.mutate({
                                  membershipId: m.membershipId,
                                  updates: { role: e.target.value },
                                })
                              }
                              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
                            >
                              <option value="ORG_ADMIN">ORG_ADMIN</option>
                              <option value="MANAGER">MANAGER</option>
                              <option value="EMPLOYEE">EMPLOYEE</option>
                            </select>
                          ) : (
                            <StatusBadge value={m.role} />
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusBadge value={m.status} />
                        </td>
                        <td className="py-3.5 px-4 min-w-[200px]">
                          <div className="flex items-center justify-between text-[11px] mb-1">
                            <span>
                              <strong>{m.workload.completed}</strong>/{m.workload.totalAssigned}{' '}
                              done ({m.workload.inProgress} active)
                            </span>
                            <span className="font-bold text-indigo-600">
                              {m.workload.completionRate}%
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-emerald-500"
                              style={{ width: `${m.workload.completionRate}%` }}
                            />
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          {isOrgAdmin && (
                            <button
                              onClick={() =>
                                updateMemberMutation.mutate({
                                  membershipId: m.membershipId,
                                  updates: {
                                    status: m.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE',
                                  },
                                })
                              }
                              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium"
                            >
                              {m.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                            </button>
                          )}
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: TEAMS */}
      {activeTab === 'TEAMS' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {teams.map(
            (team: {
              _id: string;
              name: string;
              department: string;
              description: string;
              color: string;
              leadId?: { firstName: string; lastName: string };
              members: Array<{ _id: string; firstName: string; lastName: string }>;
            }) => (
              <div
                key={team._id}
                className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0"
                      style={{ backgroundColor: team.color || '#4F46E5' }}
                    />
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {team.name}
                      </h3>
                      <p className="text-xs text-slate-500">{team.department}</p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800">
                    {team.members?.length || 0} members
                  </span>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {team.description || 'Cross-functional product & operations team.'}
                </p>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                  <div className="flex -space-x-1.5">
                    {(team.members || []).map((m) => (
                      <Avatar
                        key={m._id}
                        name={`${m.firstName} ${m.lastName}`}
                        size="xs"
                        className="ring-2 ring-white dark:ring-slate-900"
                      />
                    ))}
                  </div>
                  {team.leadId && (
                    <span className="text-slate-500">
                      Lead: {team.leadId.firstName} {team.leadId.lastName}
                    </span>
                  )}
                </div>
              </div>
            )
          )}
        </div>
      )}

      {/* TAB 3: INVITATIONS */}
      {activeTab === 'INVITATIONS' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          {invitations.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-500">
              No pending or historical invitations found.
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50/50 dark:bg-slate-800/40">
                  <th className="py-3.5 px-4">Invitee Email</th>
                  <th className="py-3.5 px-4">Role & Department</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Accept Token / Link</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {invitations.map(
                  (inv: {
                    _id: string;
                    email: string;
                    role: string;
                    department: string;
                    status: string;
                    rawTokenPreview?: string;
                  }) => (
                    <tr key={inv._id}>
                      <td className="py-3.5 px-4 font-semibold">{inv.email}</td>
                      <td className="py-3.5 px-4">
                        <StatusBadge value={inv.role} />{' '}
                        <span className="ml-1.5 text-slate-500">{inv.department}</span>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge value={inv.status} />
                      </td>
                      <td className="py-3.5 px-4">
                        {inv.rawTokenPreview && inv.status === 'PENDING' ? (
                          <button
                            onClick={() => {
                              const url = `${window.location.origin}/accept-invitation?token=${inv.rawTokenPreview}`;
                              navigator.clipboard.writeText(url);
                              dispatch(
                                addToast({
                                  type: 'info',
                                  title: 'Invitation Link Copied',
                                  message: url,
                                })
                              );
                            }}
                            className="inline-flex items-center gap-1 text-indigo-600 hover:underline font-medium"
                          >
                            <Copy className="w-3.5 h-3.5" /> Copy Invite URL
                          </button>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {inv.status === 'PENDING' && (
                          <button
                            onClick={() => revokeInviteMutation.mutate(inv._id)}
                            className="text-rose-600 hover:underline inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Revoke
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Invite Employee Modal */}
      {inviteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Invite Employee to Organization</h3>
              <button onClick={() => setInviteModalOpen(false)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>

            {latestInviteLink && (
              <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs space-y-1.5">
                <p className="font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> Invitation Dispatched!
                </p>
                <p className="text-emerald-700 dark:text-emerald-300 break-all font-mono text-[11px]">
                  {latestInviteLink}
                </p>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                inviteMutation.mutate();
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-semibold mb-1">Work Email *</label>
                <input
                  type="email"
                  required
                  value={inviteForm.email}
                  onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">First Name</label>
                  <input
                    value={inviteForm.firstName}
                    onChange={(e) => setInviteForm({ ...inviteForm, firstName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Last Name</label>
                  <input
                    value={inviteForm.lastName}
                    onChange={(e) => setInviteForm({ ...inviteForm, lastName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Organization Role</label>
                  <select
                    value={inviteForm.role}
                    onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  >
                    <option value="EMPLOYEE">EMPLOYEE</option>
                    <option value="MANAGER">MANAGER</option>
                    {isOrgAdmin && <option value="ORG_ADMIN">ORG_ADMIN</option>}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Department</label>
                  <input
                    value={inviteForm.department}
                    onChange={(e) => setInviteForm({ ...inviteForm, department: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Job Title</label>
                  <input
                    value={inviteForm.jobTitle}
                    onChange={(e) => setInviteForm({ ...inviteForm, jobTitle: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Assign Team</label>
                  <select
                    value={inviteForm.teamId}
                    onChange={(e) => setInviteForm({ ...inviteForm, teamId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  >
                    <option value="">General Organization</option>
                    {teams.map((t: { _id: string; name: string }) => (
                      <option key={t._id} value={t._id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setInviteModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs text-slate-500"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={inviteMutation.isPending}
                  className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
                >
                  Send Invitation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Team Modal */}
      {teamModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Create New Team</h3>
              <button onClick={() => setTeamModalOpen(false)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createTeamMutation.mutate();
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-semibold mb-1">Team Name *</label>
                <input
                  required
                  placeholder="e.g. Cloud Security & DevOps"
                  value={teamForm.name}
                  onChange={(e) => setTeamForm({ ...teamForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Department</label>
                <input
                  value={teamForm.department}
                  onChange={(e) => setTeamForm({ ...teamForm, department: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Description</label>
                <textarea
                  rows={2}
                  value={teamForm.description}
                  onChange={(e) => setTeamForm({ ...teamForm, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setTeamModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs text-slate-500"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
                >
                  Create Team
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
