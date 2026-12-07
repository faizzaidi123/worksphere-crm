import React, { useState } from 'react';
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
import { DEAL_STAGES, DealStage } from '@worksphere/shared';
import {
  Search,
  Plus,
  DollarSign,
  Calendar,
  Building2,
  GripVertical,
  History,
  X,
  TrendingUp,
} from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api.js';
import { addToast, setQuickCreateModal, useAppDispatch } from '../store/index.js';
import { Avatar, StatusBadge } from '../components/Badge.js';

interface DealRecord {
  _id: string;
  title: string;
  value: number;
  stage: DealStage;
  probability: number;
  expectedCloseDate?: string;
  winLossReason?: string;
  notes?: string;
  customerId?: { _id: string; companyName: string; contactName: string };
  ownerId?: { _id: string; firstName: string; lastName: string };
  stageHistory?: Array<{
    fromStage?: string | null;
    toStage: string;
    changedAt: string;
    reason?: string;
  }>;
}

const STAGE_META: Record<DealStage, { label: string; accent: string }> = {
  NEW: { label: 'New', accent: 'border-t-sky-500' },
  QUALIFIED: { label: 'Qualified', accent: 'border-t-indigo-500' },
  PROPOSAL: { label: 'Proposal', accent: 'border-t-amber-500' },
  NEGOTIATION: { label: 'Negotiation', accent: 'border-t-orange-500' },
  WON: { label: 'Won', accent: 'border-t-emerald-500' },
  LOST: { label: 'Lost', accent: 'border-t-rose-500' },
};

function DraggableDealCard({
  deal,
  onSelect,
  onMoveStage,
}: {
  deal: DealRecord;
  onSelect: (deal: DealRecord) => void;
  onMoveStage: (dealId: string, nextStage: DealStage) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: deal._id,
    data: { deal },
  });

  const style = transform
    ? {
        transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
      }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:border-indigo-500/60 transition-all space-y-2.5 ${
        isDragging ? 'opacity-60 ring-2 ring-indigo-500 z-40' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <button
          onClick={() => onSelect(deal)}
          className="text-left text-xs font-bold text-slate-900 dark:text-white hover:text-indigo-600 line-clamp-2"
        >
          {deal.title}
        </button>
        <button
          {...listeners}
          {...attributes}
          aria-label={`Drag deal ${deal.title}`}
          className="p-1 text-slate-400 hover:text-slate-600 cursor-grab active:cursor-grabbing shrink-0"
        >
          <GripVertical className="w-3.5 h-3.5" />
        </button>
      </div>

      {deal.customerId && (
        <p className="text-[11px] text-slate-500 flex items-center gap-1 truncate">
          <Building2 className="w-3 h-3 shrink-0" />
          {deal.customerId.companyName}
        </p>
      )}

      <div className="flex items-center justify-between pt-1">
        <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
          ${Number(deal.value || 0).toLocaleString()}
        </span>
        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
          {deal.probability}% prob.
        </span>
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500">
        {deal.ownerId ? (
          <div className="flex items-center gap-1.5">
            <Avatar name={`${deal.ownerId.firstName} ${deal.ownerId.lastName}`} size="xs" />
            <span className="truncate max-w-[100px]">{deal.ownerId.firstName}</span>
          </div>
        ) : (
          <span>Unassigned</span>
        )}

        <select
          aria-label={`Change stage for ${deal.title}`}
          value={deal.stage}
          onChange={(e) => onMoveStage(deal._id, e.target.value as DealStage)}
          className="text-[10px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-1.5 py-0.5 font-medium"
        >
          {DEAL_STAGES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

function DroppableStageColumn({
  stage,
  deals,
  onSelectDeal,
  onMoveStage,
}: {
  stage: DealStage;
  deals: DealRecord[];
  onSelectDeal: (deal: DealRecord) => void;
  onMoveStage: (dealId: string, nextStage: DealStage) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: stage,
  });

  const stageTotal = deals.reduce((acc, d) => acc + (d.value || 0), 0);
  const meta = STAGE_META[stage];

  return (
    <div
      ref={setNodeRef}
      data-testid={`pipeline-column-${stage}`}
      className={`flex flex-col rounded-2xl bg-slate-100/80 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800 border-t-4 ${
        meta.accent
      } p-3 min-h-[540px] transition-colors ${
        isOver ? 'ring-2 ring-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/30' : ''
      }`}
    >
      <div className="flex items-center justify-between px-1 pb-3 mb-2 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
            {meta.label}
          </h3>
          <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            {deals.length}
          </span>
        </div>
        <span className="text-xs font-bold text-slate-600 dark:text-slate-400">
          ${stageTotal.toLocaleString()}
        </span>
      </div>

      <div className="flex-1 space-y-2.5">
        {deals.length === 0 ? (
          <div className="h-32 rounded-xl border border-dashed border-slate-300 dark:border-slate-800 flex items-center justify-center text-[11px] text-slate-400">
            Drop deals in {meta.label}
          </div>
        ) : (
          deals.map((deal) => (
            <DraggableDealCard
              key={deal._id}
              deal={deal}
              onSelect={onSelectDeal}
              onMoveStage={onMoveStage}
            />
          ))
        )}
      </div>
    </div>
  );
}

export function PipelinePage() {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [ownerFilter, setOwnerFilter] = useState('');
  const [selectedDeal, setSelectedDeal] = useState<DealRecord | null>(null);
  const [winLossReasonInput, setWinLossReasonInput] = useState('');

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    })
  );

  const { data: deals = [], isLoading } = useQuery<DealRecord[]>({
    queryKey: ['deals', { search, ownerId: ownerFilter }],
    queryFn: async () => {
      const res = await api.get('/deals', {
        params: {
          search: search || undefined,
          ownerId: ownerFilter || undefined,
        },
      });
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

  // Optimistic Deal Stage Mutation with automatic rollback on failure
  const stageMutation = useMutation({
    mutationFn: async ({
      dealId,
      stage,
      winLossReason,
    }: {
      dealId: string;
      stage: DealStage;
      winLossReason?: string;
    }) => {
      const res = await api.patch(`/deals/${dealId}/stage`, { stage, winLossReason });
      return res.data.data;
    },
    onMutate: async ({ dealId, stage }) => {
      await queryClient.cancelQueries({ queryKey: ['deals'] });
      const previousDeals = queryClient.getQueryData<DealRecord[]>([
        'deals',
        { search, ownerId: ownerFilter },
      ]);

      if (previousDeals) {
        queryClient.setQueryData<DealRecord[]>(
          ['deals', { search, ownerId: ownerFilter }],
          previousDeals.map((d) => (d._id === dealId ? { ...d, stage } : d))
        );
      }

      return { previousDeals };
    },
    onError: (err, _variables, context) => {
      // Restore previous UI state on failure
      if (context?.previousDeals) {
        queryClient.setQueryData(
          ['deals', { search, ownerId: ownerFilter }],
          context.previousDeals
        );
      }
      dispatch(
        addToast({
          type: 'error',
          title: 'Failed to update deal stage — Restored previous stage',
          message: getApiErrorMessage(err),
        })
      );
    },
    onSuccess: (updatedDeal) => {
      queryClient.invalidateQueries({ queryKey: ['deals'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      dispatch(
        addToast({
          type: 'success',
          title: `Deal moved to ${updatedDeal.stage}`,
          message: `${updatedDeal.title} ($${Number(updatedDeal.value).toLocaleString()})`,
        })
      );
    },
  });

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;

    const dealId = String(active.id);
    const targetStage = String(over.id) as DealStage;
    const currentDeal = deals.find((d) => d._id === dealId);

    if (currentDeal && currentDeal.stage !== targetStage && DEAL_STAGES.includes(targetStage)) {
      stageMutation.mutate({ dealId, stage: targetStage });
    }
  };

  const handleMoveStage = (dealId: string, nextStage: DealStage) => {
    stageMutation.mutate({ dealId, stage: nextStage });
  };

  const openDeals = deals.filter((d) => d.stage !== 'WON' && d.stage !== 'LOST');
  const openPipelineValue = openDeals.reduce((sum, d) => sum + (d.value || 0), 0);
  const weightedForecast = openDeals.reduce(
    (sum, d) => sum + Math.round(((d.value || 0) * (d.probability || 0)) / 100),
    0
  );
  const wonRevenue = deals
    .filter((d) => d.stage === 'WON')
    .reduce((sum, d) => sum + (d.value || 0), 0);

  return (
    <div className="space-y-6">
      {/* Header & Pipeline KPI Summary */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Sales Pipeline — Kanban Board
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Drag and drop opportunities across pipeline stages with real-time team synchronization.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto justify-between lg:justify-end">
          <div className="grid grid-cols-3 sm:flex items-center gap-3 sm:gap-6 px-3 sm:px-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700 text-xs w-full sm:w-auto">
            <div>
              <span className="text-slate-400 block text-[11px]">Open Pipeline</span>
              <span className="font-bold text-slate-900 dark:text-white">
                ${openPipelineValue.toLocaleString()}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[11px]">Weighted Forecast</span>
              <span className="font-bold text-indigo-600 dark:text-indigo-400">
                ${weightedForecast.toLocaleString()}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[11px]">Closed Won</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                ${wonRevenue.toLocaleString()}
              </span>
            </div>
          </div>

          <button
            onClick={() => dispatch(setQuickCreateModal('DEAL'))}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm w-full sm:w-auto"
          >
            <Plus className="w-4 h-4" /> New Deal
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter deals by title or notes..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
          />
        </div>

        <select
          aria-label="Filter deals by owner"
          value={ownerFilter}
          onChange={(e) => setOwnerFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
        >
          <option value="">All Deal Owners</option>
          {members.map((m: { userId: string; fullName: string }) => (
            <option key={m.userId} value={m.userId}>
              {m.fullName}
            </option>
          ))}
        </select>
      </div>

      {/* Kanban Board */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4 animate-pulse">
          {DEAL_STAGES.map((s) => (
            <div key={s} className="h-96 rounded-2xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      ) : (
        <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            {DEAL_STAGES.map((stage) => {
              const stageDeals = deals.filter((d) => d.stage === stage);
              return (
                <DroppableStageColumn
                  key={stage}
                  stage={stage}
                  deals={stageDeals}
                  onSelectDeal={(d) => {
                    setSelectedDeal(d);
                    setWinLossReasonInput(d.winLossReason || '');
                  }}
                  onMoveStage={handleMoveStage}
                />
              );
            })}
          </div>
        </DndContext>
      )}

      {/* Deal Detail & Stage History Drawer */}
      {selectedDeal && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 h-full overflow-y-auto p-6 border-l border-slate-200 dark:border-slate-800 space-y-6">
            <div className="flex items-start justify-between">
              <div>
                <StatusBadge value={selectedDeal.stage} />
                <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-2">
                  {selectedDeal.title}
                </h2>
                {selectedDeal.customerId && (
                  <p className="text-xs text-slate-500 mt-0.5">
                    Account: {selectedDeal.customerId.companyName}
                  </p>
                )}
              </div>
              <button onClick={() => setSelectedDeal(null)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs">
              <div>
                <span className="text-slate-400 block flex items-center gap-1">
                  <DollarSign className="w-3 h-3" /> Valuation
                </span>
                <span className="font-bold text-emerald-600 text-sm">
                  ${Number(selectedDeal.value || 0).toLocaleString()}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block flex items-center gap-1">
                  <TrendingUp className="w-3 h-3" /> Probability
                </span>
                <span className="font-bold text-sm">{selectedDeal.probability}%</span>
              </div>
              <div>
                <span className="text-slate-400 block flex items-center gap-1">
                  <Calendar className="w-3 h-3" /> Close Date
                </span>
                <span className="font-medium">
                  {selectedDeal.expectedCloseDate
                    ? new Date(selectedDeal.expectedCloseDate).toLocaleDateString()
                    : 'TBD'}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Move Pipeline Stage & Win/Loss Reason
              </label>
              <input
                value={winLossReasonInput}
                onChange={(e) => setWinLossReasonInput(e.target.value)}
                placeholder="Optional stage transition note or win/loss reason..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs mb-2.5"
              />
              <div className="flex flex-wrap gap-1.5">
                {DEAL_STAGES.map((st) => (
                  <button
                    key={st}
                    onClick={() => {
                      stageMutation.mutate({
                        dealId: selectedDeal._id,
                        stage: st,
                        winLossReason: winLossReasonInput,
                      });
                      setSelectedDeal({ ...selectedDeal, stage: st, winLossReason: winLossReasonInput });
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                      selectedDeal.stage === st
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" /> Stage Transition History
              </h4>
              <div className="space-y-2">
                {(selectedDeal.stageHistory || []).map((h, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">
                        {h.fromStage ? `${h.fromStage} → ${h.toStage}` : `Created in ${h.toStage}`}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {new Date(h.changedAt).toLocaleDateString()}
                      </span>
                    </div>
                    {h.reason && <p className="text-slate-500 mt-1">{h.reason}</p>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
