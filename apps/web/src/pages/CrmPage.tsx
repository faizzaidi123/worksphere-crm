import React, { useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CUSTOMER_STATUSES,
  DEAL_STAGES,
  LEAD_SOURCES,
  LEAD_STATUSES,
  PRIORITIES,
} from '@worksphere/shared';
import {
  Search,
  Plus,
  Download,
  Upload,
  UserCheck,
  Building2,
  Archive,
  ArrowRightLeft,
  Phone,
  Mail,
  Globe,
  MessageSquarePlus,
  X,
  Calendar,
  Edit3,
} from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api.js';
import { addToast, useAppDispatch } from '../store/index.js';
import { Avatar, StatusBadge } from '../components/Badge.js';

export function CrmPage() {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const activeTab = searchParams.get('tab') === 'customers' ? 'customers' : 'leads';

  // Lead filter states
  const [leadSearch, setLeadSearch] = useState('');
  const [leadStatus, setLeadStatus] = useState('');
  const [leadPriority, setLeadPriority] = useState('');
  const [leadSource, setLeadSource] = useState('');
  const [showArchivedLeads, setShowArchivedLeads] = useState(false);
  const [leadPage, setLeadPage] = useState(1);

  // Customer filter states
  const [custSearch, setCustSearch] = useState('');
  const [custStatus, setCustStatus] = useState('');

  // Modals & Drawers
  const [leadFormOpen, setLeadFormOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<Record<string, unknown> | null>(null);
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(
    searchParams.get('leadId')
  );
  const [convertingLead, setConvertingLead] = useState<Record<string, unknown> | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [csvImportText, setCsvImportText] = useState('');

  const [customerFormOpen, setCustomerFormOpen] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(
    searchParams.get('customerId')
  );
  const [interactionType, setInteractionType] = useState<'CALL' | 'EMAIL' | 'MEETING' | 'NOTE'>('CALL');
  const [interactionSummary, setInteractionSummary] = useState('');

  // Team members for assignment dropdowns
  const { data: membersData } = useQuery({
    queryKey: ['team', 'members'],
    queryFn: async () => {
      const res = await api.get('/team/members');
      return res.data.data;
    },
  });

  // Fetch Leads
  const { data: leadsResponse, isLoading: leadsLoading } = useQuery({
    queryKey: [
      'leads',
      {
        search: leadSearch,
        status: leadStatus,
        priority: leadPriority,
        source: leadSource,
        isArchived: showArchivedLeads,
        page: leadPage,
      },
    ],
    queryFn: async () => {
      const res = await api.get('/leads', {
        params: {
          search: leadSearch || undefined,
          status: leadStatus || undefined,
          priority: leadPriority || undefined,
          source: leadSource || undefined,
          isArchived: showArchivedLeads,
          page: leadPage,
          limit: 15,
        },
      });
      return res.data;
    },
    enabled: activeTab === 'leads',
  });

  // Fetch Single Lead Detail
  const { data: selectedLeadDetail } = useQuery({
    queryKey: ['leads', selectedLeadId],
    queryFn: async () => {
      const res = await api.get(`/leads/${selectedLeadId}`);
      return res.data.data;
    },
    enabled: Boolean(selectedLeadId),
  });

  // Fetch Customers
  const { data: customersResponse, isLoading: customersLoading } = useQuery({
    queryKey: ['customers', { search: custSearch, status: custStatus }],
    queryFn: async () => {
      const res = await api.get('/customers', {
        params: {
          search: custSearch || undefined,
          status: custStatus || undefined,
          limit: 50,
        },
      });
      return res.data;
    },
    enabled: activeTab === 'customers',
  });

  // Fetch Single Customer 360 Detail
  const { data: selectedCustomerDetail } = useQuery({
    queryKey: ['customers', selectedCustomerId],
    queryFn: async () => {
      const res = await api.get(`/customers/${selectedCustomerId}`);
      return res.data.data;
    },
    enabled: Boolean(selectedCustomerId),
  });

  // Lead Create/Edit form state
  const [leadFields, setLeadFields] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    company: '',
    jobTitle: '',
    source: 'WEBSITE',
    status: 'NEW',
    priority: 'MEDIUM',
    estimatedValue: '40000',
    assignedTo: '',
    followUpDate: '',
    notes: '',
  });

  const openLeadModal = (lead?: Record<string, unknown>) => {
    if (lead) {
      setEditingLead(lead);
      const assignedObj = lead.assignedTo as { _id?: string } | undefined;
      setLeadFields({
        firstName: String(lead.firstName || ''),
        lastName: String(lead.lastName || ''),
        email: String(lead.email || ''),
        phone: String(lead.phone || ''),
        company: String(lead.company || ''),
        jobTitle: String(lead.jobTitle || ''),
        source: String(lead.source || 'WEBSITE'),
        status: String(lead.status || 'NEW'),
        priority: String(lead.priority || 'MEDIUM'),
        estimatedValue: String(lead.estimatedValue || 0),
        assignedTo: assignedObj?._id || '',
        followUpDate: lead.followUpDate
          ? new Date(String(lead.followUpDate)).toISOString().slice(0, 10)
          : '',
        notes: String(lead.notes || ''),
      });
    } else {
      setEditingLead(null);
      setLeadFields({
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        company: '',
        jobTitle: '',
        source: 'WEBSITE',
        status: 'NEW',
        priority: 'MEDIUM',
        estimatedValue: '40000',
        assignedTo: membersData?.[0]?.userId || '',
        followUpDate: '',
        notes: '',
      });
    }
    setLeadFormOpen(true);
  };

  const saveLeadMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        ...leadFields,
        estimatedValue: Number(leadFields.estimatedValue) || 0,
        assignedTo: leadFields.assignedTo || null,
        followUpDate: leadFields.followUpDate || null,
      };
      if (editingLead?._id) {
        return api.patch(`/leads/${editingLead._id}`, payload);
      }
      return api.post('/leads', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      setLeadFormOpen(false);
      dispatch(
        addToast({
          type: 'success',
          title: editingLead ? 'Lead Updated' : 'Lead Created',
          message: `${leadFields.firstName} ${leadFields.lastName} (${leadFields.company}) saved.`,
        })
      );
    },
    onError: (err) => {
      dispatch(
        addToast({
          type: 'error',
          title: 'Could not save lead',
          message: getApiErrorMessage(err),
        })
      );
    },
  });

  const archiveLeadMutation = useMutation({
    mutationFn: async ({ id, isArchived }: { id: string; isArchived: boolean }) => {
      return api.patch(`/leads/${id}`, { isArchived });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      dispatch(
        addToast({
          type: 'info',
          title: 'Lead Archive Status Updated',
        })
      );
    },
  });

  // Convert Lead state
  const [convertFields, setConvertFields] = useState({
    createDeal: true,
    dealTitle: '',
    dealValue: '50000',
    dealStage: 'QUALIFIED',
  });

  const convertLeadMutation = useMutation({
    mutationFn: async () => {
      if (!convertingLead?._id) return;
      return api.post(`/leads/${convertingLead._id}/convert`, {
        createDeal: convertFields.createDeal,
        dealTitle: convertFields.dealTitle,
        dealValue: Number(convertFields.dealValue) || 0,
        dealStage: convertFields.dealStage,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      queryClient.invalidateQueries({ queryKey: ['deals'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      setConvertingLead(null);
      dispatch(
        addToast({
          type: 'success',
          title: 'Lead Converted to Customer!',
          message: 'Customer profile and sales pipeline opportunity created.',
        })
      );
    },
    onError: (err) => {
      dispatch(
        addToast({
          type: 'error',
          title: 'Conversion Failed',
          message: getApiErrorMessage(err),
        })
      );
    },
  });

  // Export Leads CSV
  const handleExportCsv = async () => {
    try {
      const res = await api.get('/leads/export', {
        params: { format: 'csv' },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'worksphere-leads.csv';
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      dispatch(
        addToast({
          type: 'error',
          title: 'Export failed',
          message: getApiErrorMessage(err),
        })
      );
    }
  };

  // Bulk Import Leads
  const importLeadsMutation = useMutation({
    mutationFn: async () => {
      const lines = csvImportText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      const parsedRows = lines.map((line) => {
        const parts = line.split(',').map((p) => p.replace(/^"|"$/g, '').trim());
        return {
          firstName: parts[0] || 'Imported',
          lastName: parts[1] || 'Lead',
          email: parts[2] || `lead${Date.now()}@company.demo`,
          company: parts[3] || 'Enterprise Prospect',
          source: 'WEBSITE',
          priority: (parts[4]?.toUpperCase() as 'HIGH') || 'MEDIUM',
          estimatedValue: Number(parts[5]) || 25000,
        };
      });
      return api.post('/leads/import', { leads: parsedRows });
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      setImportModalOpen(false);
      setCsvImportText('');
      dispatch(
        addToast({
          type: 'success',
          title: `Imported ${res.data.data.importedCount} Leads`,
          message:
            res.data.data.failedCount > 0
              ? `${res.data.data.failedCount} rows skipped due to validation.`
              : 'All rows validated and saved.',
        })
      );
    },
    onError: (err) => {
      dispatch(
        addToast({
          type: 'error',
          title: 'Import failed',
          message: getApiErrorMessage(err),
        })
      );
    },
  });

  // Customer create form
  const [customerFields, setCustomerFields] = useState({
    companyName: '',
    contactName: '',
    email: '',
    phone: '',
    website: '',
    industry: 'Technology',
    status: 'ACTIVE',
    annualRevenue: '95000',
    address: '',
    notes: '',
  });

  const createCustomerMutation = useMutation({
    mutationFn: async () => {
      return api.post('/customers', {
        ...customerFields,
        annualRevenue: Number(customerFields.annualRevenue) || 0,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      setCustomerFormOpen(false);
      dispatch(
        addToast({
          type: 'success',
          title: 'Customer Created',
          message: `${customerFields.companyName} added to customer directory.`,
        })
      );
    },
    onError: (err) => {
      dispatch(
        addToast({
          type: 'error',
          title: 'Failed to create customer',
          message: getApiErrorMessage(err),
        })
      );
    },
  });

  // Add Customer Interaction
  const addInteractionMutation = useMutation({
    mutationFn: async () => {
      return api.post(`/customers/${selectedCustomerId}/interactions`, {
        type: interactionType,
        summary: interactionSummary,
      });
    },
    onSuccess: () => {
      setInteractionSummary('');
      queryClient.invalidateQueries({ queryKey: ['customers', selectedCustomerId] });
      dispatch(
        addToast({
          type: 'success',
          title: 'Interaction Logged',
        })
      );
    },
  });

  const leads = leadsResponse?.data || [];
  const leadsMeta = leadsResponse?.meta || { page: 1, totalPages: 1, total: 0 };
  const customers = customersResponse?.data || [];

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            CRM — Customer & Lead Operations
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Manage inbound leads, follow-up reminders, lead-to-customer conversion, and 360°
            customer accounts.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
            <button
              onClick={() => setSearchParams({ tab: 'leads' })}
              className={`flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'leads'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" /> Leads
            </button>
            <button
              onClick={() => setSearchParams({ tab: 'customers' })}
              className={`flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'customers'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" /> Customers
            </button>
          </div>
        </div>
      </div>

      {/* LEADS TAB */}
      {activeTab === 'leads' && (
        <div className="space-y-4">
          {/* Filters & Actions Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative min-w-[220px] flex-1 max-w-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  value={leadSearch}
                  onChange={(e) => {
                    setLeadSearch(e.target.value);
                    setLeadPage(1);
                  }}
                  placeholder="Search leads by name, company, email..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
              </div>

              <select
                aria-label="Filter leads by status"
                value={leadStatus}
                onChange={(e) => {
                  setLeadStatus(e.target.value);
                  setLeadPage(1);
                }}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              >
                <option value="">All Statuses</option>
                {LEAD_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter leads by priority"
                value={leadPriority}
                onChange={(e) => {
                  setLeadPriority(e.target.value);
                  setLeadPage(1);
                }}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              >
                <option value="">All Priorities</option>
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter leads by source"
                value={leadSource}
                onChange={(e) => {
                  setLeadSource(e.target.value);
                  setLeadPage(1);
                }}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              >
                <option value="">All Sources</option>
                {LEAD_SOURCES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

              <button
                onClick={() => setShowArchivedLeads(!showArchivedLeads)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium ${
                  showArchivedLeads
                    ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                <Archive className="w-3.5 h-3.5" />
                {showArchivedLeads ? 'Showing Archived' : 'Archived'}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setImportModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium"
              >
                <Upload className="w-3.5 h-3.5" /> Import
              </button>
              <button
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium"
              >
                <Download className="w-3.5 h-3.5" /> Export CSV
              </button>
              <button
                onClick={() => openLeadModal()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" /> Add Lead
              </button>
            </div>
          </div>

          {/* Leads Table */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
            {leadsLoading ? (
              <div className="p-12 text-center text-sm text-slate-500">Loading leads...</div>
            ) : leads.length === 0 ? (
              <div className="p-12 text-center space-y-3">
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  No leads match the current filters
                </p>
                <button
                  onClick={() => openLeadModal()}
                  className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
                >
                  + Create First Lead
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50/50 dark:bg-slate-800/40">
                      <th className="py-3.5 px-4">Lead & Company</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4">Priority</th>
                      <th className="py-3.5 px-4">Source</th>
                      <th className="py-3.5 px-4">Est. Value</th>
                      <th className="py-3.5 px-4">Assigned To</th>
                      <th className="py-3.5 px-4">Follow-Up</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {leads.map((lead: Record<string, unknown>) => {
                      const assigned = lead.assignedTo as
                        | { firstName?: string; lastName?: string }
                        | undefined;
                      return (
                        <tr
                          key={String(lead._id)}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="py-3.5 px-4">
                            <button
                              onClick={() => setSelectedLeadId(String(lead._id))}
                              className="text-left group"
                            >
                              <p className="font-semibold text-slate-900 dark:text-white group-hover:text-indigo-600">
                                {String(lead.firstName)} {String(lead.lastName)}
                              </p>
                              <p className="text-slate-500">
                                {String(lead.company)} • {String(lead.email)}
                              </p>
                            </button>
                          </td>
                          <td className="py-3.5 px-4">
                            <StatusBadge value={String(lead.status)} />
                          </td>
                          <td className="py-3.5 px-4">
                            <StatusBadge value={String(lead.priority)} />
                          </td>
                          <td className="py-3.5 px-4 text-slate-600 dark:text-slate-400">
                            {String(lead.source)}
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white">
                            ${Number(lead.estimatedValue || 0).toLocaleString()}
                          </td>
                          <td className="py-3.5 px-4">
                            {assigned ? (
                              <div className="flex items-center gap-2">
                                <Avatar
                                  name={`${assigned.firstName} ${assigned.lastName}`}
                                  size="xs"
                                />
                                <span>
                                  {assigned.firstName} {assigned.lastName}
                                </span>
                              </div>
                            ) : (
                              <span className="text-slate-400">Unassigned</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-slate-500">
                            {lead.followUpDate ? (
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="w-3 h-3" />
                                {new Date(String(lead.followUpDate)).toLocaleDateString()}
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {lead.status !== 'CONVERTED' && (
                                <button
                                  onClick={() => {
                                    setConvertingLead(lead);
                                    setConvertFields({
                                      createDeal: true,
                                      dealTitle: `${lead.company} — Enterprise Opportunity`,
                                      dealValue: String(lead.estimatedValue || 45000),
                                      dealStage: 'QUALIFIED',
                                    });
                                  }}
                                  title="Convert Lead to Customer"
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 font-semibold text-[11px]"
                                >
                                  <ArrowRightLeft className="w-3 h-3" /> Convert
                                </button>
                              )}
                              <button
                                onClick={() => openLeadModal(lead)}
                                title="Edit Lead"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() =>
                                  archiveLeadMutation.mutate({
                                    id: String(lead._id),
                                    isArchived: !lead.isArchived,
                                  })
                                }
                                title={lead.isArchived ? 'Restore Lead' : 'Archive Lead'}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <Archive className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination Footer */}
            <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
              <span>
                Total leads: <strong>{leadsMeta.total}</strong>
              </span>
              <div className="flex items-center gap-2">
                <button
                  disabled={leadPage <= 1}
                  onClick={() => setLeadPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                >
                  Previous
                </button>
                <span>
                  Page {leadsMeta.page} of {leadsMeta.totalPages}
                </span>
                <button
                  disabled={leadPage >= leadsMeta.totalPages}
                  onClick={() => setLeadPage((p) => p + 1)}
                  className="px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CUSTOMERS TAB */}
      {activeTab === 'customers' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative min-w-[220px] flex-1 max-w-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  value={custSearch}
                  onChange={(e) => setCustSearch(e.target.value)}
                  placeholder="Search customer company, contact, industry..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
              </div>

              <select
                aria-label="Filter customers by status"
                value={custStatus}
                onChange={(e) => setCustStatus(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              >
                <option value="">All Account Statuses</option>
                {CUSTOMER_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={() => setCustomerFormOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" /> New Customer Account
            </button>
          </div>

          {customersLoading ? (
            <div className="p-12 text-center text-sm text-slate-500">Loading customers...</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {customers.map((cust: Record<string, unknown>) => {
                const owner = cust.ownerId as
                  | { firstName?: string; lastName?: string }
                  | undefined;
                return (
                  <div
                    key={String(cust._id)}
                    onClick={() => setSelectedCustomerId(String(cust._id))}
                    className="cursor-pointer p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-500 dark:hover:border-indigo-500 shadow-sm transition-all space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          {String(cust.companyName)}
                        </h3>
                        <p className="text-xs text-slate-500">{String(cust.industry)}</p>
                      </div>
                      <StatusBadge value={String(cust.status)} />
                    </div>

                    <div className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
                      <p className="font-medium text-slate-800 dark:text-slate-200">
                        Contact: {String(cust.contactName)}
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-slate-400" /> {String(cust.email)}
                      </p>
                      {Boolean(cust.phone) && (
                        <p className="flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-slate-400" /> {String(cust.phone)}
                        </p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">
                        ARR: ${Number(cust.annualRevenue || 0).toLocaleString()}
                      </span>
                      <span className="text-slate-500">
                        Owner: {owner ? `${owner.firstName} ${owner.lastName}` : 'Assigned'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Lead Modal */}
      {leadFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold">
                {editingLead ? 'Edit Lead Record' : 'Add New Lead'}
              </h3>
              <button onClick={() => setLeadFormOpen(false)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveLeadMutation.mutate();
              }}
              className="p-4 sm:p-6 space-y-4 max-h-[80vh] overflow-y-auto"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">First Name *</label>
                  <input
                    required
                    value={leadFields.firstName}
                    onChange={(e) => setLeadFields({ ...leadFields, firstName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Last Name *</label>
                  <input
                    required
                    value={leadFields.lastName}
                    onChange={(e) => setLeadFields({ ...leadFields, lastName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Email *</label>
                  <input
                    type="email"
                    required
                    value={leadFields.email}
                    onChange={(e) => setLeadFields({ ...leadFields, email: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Phone</label>
                  <input
                    value={leadFields.phone}
                    onChange={(e) => setLeadFields({ ...leadFields, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Company *</label>
                  <input
                    required
                    value={leadFields.company}
                    onChange={(e) => setLeadFields({ ...leadFields, company: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Job Title</label>
                  <input
                    value={leadFields.jobTitle}
                    onChange={(e) => setLeadFields({ ...leadFields, jobTitle: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Status</label>
                  <select
                    value={leadFields.status}
                    onChange={(e) => setLeadFields({ ...leadFields, status: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  >
                    {LEAD_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Priority</label>
                  <select
                    value={leadFields.priority}
                    onChange={(e) => setLeadFields({ ...leadFields, priority: e.target.value })}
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
                  <label className="block text-xs font-semibold mb-1">Source</label>
                  <select
                    value={leadFields.source}
                    onChange={(e) => setLeadFields({ ...leadFields, source: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  >
                    {LEAD_SOURCES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Estimated Value ($)</label>
                  <input
                    type="number"
                    min="0"
                    value={leadFields.estimatedValue}
                    onChange={(e) =>
                      setLeadFields({ ...leadFields, estimatedValue: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Assign Employee</label>
                  <select
                    value={leadFields.assignedTo}
                    onChange={(e) => setLeadFields({ ...leadFields, assignedTo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  >
                    <option value="">Auto-assign to me</option>
                    {(membersData || []).map(
                      (m: { userId: string; fullName: string; role: string }) => (
                        <option key={m.userId} value={m.userId}>
                          {m.fullName} ({m.role})
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Follow-Up Reminder</label>
                  <input
                    type="date"
                    value={leadFields.followUpDate}
                    onChange={(e) => setLeadFields({ ...leadFields, followUpDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Notes</label>
                <textarea
                  rows={3}
                  value={leadFields.notes}
                  onChange={(e) => setLeadFields({ ...leadFields, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setLeadFormOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-500"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saveLeadMutation.isPending}
                  className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
                >
                  {saveLeadMutation.isPending ? 'Saving...' : 'Save Lead'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Convert Lead to Customer Modal */}
      {convertingLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">
                Convert Lead: {String(convertingLead.firstName)} {String(convertingLead.lastName)}
              </h3>
              <button onClick={() => setConvertingLead(null)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              This will create a permanent Customer account for{' '}
              <strong>{String(convertingLead.company)}</strong> and optionally launch a Deal in the
              Sales Pipeline.
            </p>
            <div className="space-y-3">
              <label className="flex items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={convertFields.createDeal}
                  onChange={(e) =>
                    setConvertFields({ ...convertFields, createDeal: e.target.checked })
                  }
                />
                Also create a Sales Pipeline Deal
              </label>

              {convertFields.createDeal && (
                <>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Deal Title</label>
                    <input
                      value={convertFields.dealTitle}
                      onChange={(e) =>
                        setConvertFields({ ...convertFields, dealTitle: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold mb-1">Deal Value ($)</label>
                      <input
                        type="number"
                        value={convertFields.dealValue}
                        onChange={(e) =>
                          setConvertFields({ ...convertFields, dealValue: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Pipeline Stage</label>
                      <select
                        value={convertFields.dealStage}
                        onChange={(e) =>
                          setConvertFields({ ...convertFields, dealStage: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                      >
                        {DEAL_STAGES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                onClick={() => setConvertingLead(null)}
                className="px-4 py-2 rounded-xl text-xs text-slate-500"
              >
                Cancel
              </button>
              <button
                onClick={() => convertLeadMutation.mutate()}
                disabled={convertLeadMutation.isPending}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
              >
                {convertLeadMutation.isPending ? 'Converting...' : 'Confirm Conversion'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Import Leads Modal */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Bulk Import Leads (CSV Format)</h3>
              <button onClick={() => setImportModalOpen(false)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Enter one lead per line: <code>FirstName, LastName, Email, Company, Priority, Value</code>
            </p>
            <textarea
              rows={5}
              placeholder="Jane, Doe, jane.doe@acmecorp.com, Acme Corp, HIGH, 65000"
              value={csvImportText}
              onChange={(e) => setCsvImportText(e.target.value)}
              className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setImportModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs text-slate-500"
              >
                Cancel
              </button>
              <button
                onClick={() => importLeadsMutation.mutate()}
                disabled={!csvImportText.trim() || importLeadsMutation.isPending}
                className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold disabled:opacity-50"
              >
                Validate & Import
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lead Detail Drawer */}
      {selectedLeadId && selectedLeadDetail && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 h-full overflow-y-auto p-6 border-l border-slate-200 dark:border-slate-800 space-y-6">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    {selectedLeadDetail.firstName} {selectedLeadDetail.lastName}
                  </h2>
                  <StatusBadge value={selectedLeadDetail.status} />
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {selectedLeadDetail.jobTitle} at {selectedLeadDetail.company}
                </p>
              </div>
              <button onClick={() => setSelectedLeadId(null)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs">
              <div>
                <span className="text-slate-400 block">Email</span>
                <span className="font-medium">{selectedLeadDetail.email}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Phone</span>
                <span className="font-medium">{selectedLeadDetail.phone || '—'}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Estimated Value</span>
                <span className="font-bold text-emerald-600">
                  ${Number(selectedLeadDetail.estimatedValue || 0).toLocaleString()}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Source</span>
                <span className="font-medium">{selectedLeadDetail.source}</span>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Notes
              </h4>
              <p className="text-xs text-slate-700 dark:text-slate-300 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40">
                {selectedLeadDetail.notes || 'No notes recorded.'}
              </p>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Activity History
              </h4>
              <div className="space-y-2.5">
                {(selectedLeadDetail.activities || []).map(
                  (a: { _id: string; description: string; createdAt: string }) => (
                    <div
                      key={a._id}
                      className="text-xs p-3 rounded-xl border border-slate-100 dark:border-slate-800"
                    >
                      <p className="font-medium">{a.description}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {new Date(a.createdAt).toLocaleString()}
                      </p>
                    </div>
                  )
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* New Customer Modal */}
      {customerFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Create Customer Profile</h3>
              <button onClick={() => setCustomerFormOpen(false)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createCustomerMutation.mutate();
              }}
              className="space-y-3"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Company Name *</label>
                  <input
                    required
                    value={customerFields.companyName}
                    onChange={(e) =>
                      setCustomerFields({ ...customerFields, companyName: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Primary Contact *</label>
                  <input
                    required
                    value={customerFields.contactName}
                    onChange={(e) =>
                      setCustomerFields({ ...customerFields, contactName: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Email *</label>
                  <input
                    type="email"
                    required
                    value={customerFields.email}
                    onChange={(e) =>
                      setCustomerFields({ ...customerFields, email: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Phone</label>
                  <input
                    value={customerFields.phone}
                    onChange={(e) =>
                      setCustomerFields({ ...customerFields, phone: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Industry</label>
                  <input
                    value={customerFields.industry}
                    onChange={(e) =>
                      setCustomerFields({ ...customerFields, industry: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Status</label>
                  <select
                    value={customerFields.status}
                    onChange={(e) =>
                      setCustomerFields({ ...customerFields, status: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  >
                    {CUSTOMER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Annual Revenue ($)</label>
                  <input
                    type="number"
                    value={customerFields.annualRevenue}
                    onChange={(e) =>
                      setCustomerFields({ ...customerFields, annualRevenue: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setCustomerFormOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs text-slate-500"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
                >
                  Create Customer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Customer 360 Detail Drawer */}
      {selectedCustomerId && selectedCustomerDetail && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-sm">
          <div className="w-full max-w-xl bg-white dark:bg-slate-900 h-full overflow-y-auto p-6 border-l border-slate-200 dark:border-slate-800 space-y-6">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold">{selectedCustomerDetail.companyName}</h2>
                  <StatusBadge value={selectedCustomerDetail.status} />
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {selectedCustomerDetail.industry} • Contact: {selectedCustomerDetail.contactName}
                </p>
              </div>
              <button onClick={() => setSelectedCustomerId(null)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs">
              <div>
                <span className="text-slate-400 block">Email</span>
                <span className="font-medium">{selectedCustomerDetail.email}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Annual Revenue</span>
                <span className="font-bold text-emerald-600">
                  ${Number(selectedCustomerDetail.annualRevenue || 0).toLocaleString()}
                </span>
              </div>
              {selectedCustomerDetail.website && (
                <div className="col-span-2 flex items-center gap-1.5 text-indigo-600">
                  <Globe className="w-3.5 h-3.5" /> {selectedCustomerDetail.website}
                </div>
              )}
            </div>

            {/* Related Deals */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Related Pipeline Deals ({(selectedCustomerDetail.relatedDeals || []).length})
              </h4>
              <div className="space-y-2">
                {(selectedCustomerDetail.relatedDeals || []).map(
                  (d: { _id: string; title: string; value: number; stage: string }) => (
                    <div
                      key={d._id}
                      className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs"
                    >
                      <span className="font-semibold">{d.title}</span>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-emerald-600">
                          ${Number(d.value || 0).toLocaleString()}
                        </span>
                        <StatusBadge value={d.stage} />
                      </div>
                    </div>
                  )
                )}
              </div>
            </div>

            {/* Related Projects */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Related Projects ({(selectedCustomerDetail.relatedProjects || []).length})
              </h4>
              <div className="space-y-2">
                {(selectedCustomerDetail.relatedProjects || []).map(
                  (p: { _id: string; name: string; code: string; status: string; progress: number }) => (
                    <Link
                      key={p._id}
                      to={`/projects/${p._id}`}
                      className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 text-xs"
                    >
                      <span className="font-semibold">
                        [{p.code}] {p.name}
                      </span>
                      <div className="flex items-center gap-2">
                        <span>{p.progress}%</span>
                        <StatusBadge value={p.status} />
                      </div>
                    </Link>
                  )
                )}
              </div>
            </div>

            {/* Interaction History Logger */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Log Customer Interaction
              </h4>
              <div className="space-y-2">
                <div className="flex gap-2">
                  <select
                    value={interactionType}
                    onChange={(e) =>
                      setInteractionType(e.target.value as 'CALL' | 'EMAIL' | 'MEETING' | 'NOTE')
                    }
                    className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  >
                    <option value="CALL">Call</option>
                    <option value="MEETING">Meeting</option>
                    <option value="EMAIL">Email</option>
                    <option value="NOTE">Note</option>
                  </select>
                  <input
                    value={interactionSummary}
                    onChange={(e) => setInteractionSummary(e.target.value)}
                    placeholder="Record call outcomes, executive notes, or next steps..."
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                  <button
                    onClick={() => addInteractionMutation.mutate()}
                    disabled={!interactionSummary.trim() || addInteractionMutation.isPending}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold disabled:opacity-50"
                  >
                    <MessageSquarePlus className="w-3.5 h-3.5" /> Log
                  </button>
                </div>

                <div className="space-y-2 pt-2">
                  {(selectedCustomerDetail.interactions || []).map(
                    (item: {
                      _id?: string;
                      type: string;
                      summary: string;
                      createdAt: string;
                    }, idx: number) => (
                      <div
                        key={item._id || idx}
                        className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 text-xs"
                      >
                        <div className="flex items-center justify-between mb-1">
                          <StatusBadge value={item.type} />
                          <span className="text-[11px] text-slate-400">
                            {new Date(item.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-slate-700 dark:text-slate-300">{item.summary}</p>
                      </div>
                    )
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
