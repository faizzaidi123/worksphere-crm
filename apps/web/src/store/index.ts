import { configureStore, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { TypedUseSelectorHook, useDispatch, useSelector } from 'react-redux';
import { Permission, UserRole } from '@worksphere/shared';

export interface AuthUser {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone?: string;
  avatarUrl?: string;
  isSuperAdmin?: boolean;
  notificationPreferences?: {
    emailNotifications: boolean;
    inAppNotifications: boolean;
    taskAssignments: boolean;
    dealUpdates: boolean;
    projectUpdates: boolean;
    dailyDigest: boolean;
  };
}

export interface AuthOrganization {
  id: string;
  name: string;
  slug: string;
  industry: string;
  size: string;
  website?: string;
  plan: string;
  currency: string;
  timezone: string;
}

export interface AuthMembership {
  id: string;
  role: UserRole;
  department: string;
  jobTitle: string;
  permissions: Permission[];
}

export interface OrgSummary {
  id: string;
  name: string;
  slug: string;
  role: UserRole;
}

interface AuthState {
  // Stored strictly in memory (never persisted to localStorage for security)
  accessToken: string | null;
  user: AuthUser | null;
  organization: AuthOrganization | null;
  membership: AuthMembership | null;
  organizations: OrgSummary[];
  isInitialized: boolean;
}

const initialAuthState: AuthState = {
  accessToken: null,
  user: null,
  organization: null,
  membership: null,
  organizations: [],
  isInitialized: false,
};

const authSlice = createSlice({
  name: 'auth',
  initialState: initialAuthState,
  reducers: {
    setSession(
      state,
      action: PayloadAction<{
        accessToken: string;
        user: AuthUser;
        organization: AuthOrganization;
        membership: AuthMembership;
        organizations?: OrgSummary[];
      }>
    ) {
      state.accessToken = action.payload.accessToken;
      state.user = action.payload.user;
      state.organization = action.payload.organization;
      state.membership = action.payload.membership;
      if (action.payload.organizations) {
        state.organizations = action.payload.organizations;
      }
      state.isInitialized = true;
    },
    updateSessionContext(
      state,
      action: PayloadAction<{
        user: AuthUser;
        organization: AuthOrganization;
        membership: AuthMembership;
        organizations?: OrgSummary[];
      }>
    ) {
      state.user = action.payload.user;
      state.organization = action.payload.organization;
      state.membership = action.payload.membership;
      if (action.payload.organizations) {
        state.organizations = action.payload.organizations;
      }
      state.isInitialized = true;
    },
    setAccessToken(state, action: PayloadAction<string>) {
      state.accessToken = action.payload;
    },
    clearSession(state) {
      state.accessToken = null;
      state.user = null;
      state.organization = null;
      state.membership = null;
      state.organizations = [];
      state.isInitialized = true;
    },
    setInitialized(state, action: PayloadAction<boolean>) {
      state.isInitialized = action.payload;
    },
  },
});

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message?: string;
}

export type QuickCreateType = 'LEAD' | 'CUSTOMER' | 'DEAL' | 'PROJECT' | 'TASK' | 'INVITE' | null;

interface UiState {
  theme: 'light' | 'dark';
  sidebarCollapsed: boolean;
  commandPaletteOpen: boolean;
  quickCreateModal: QuickCreateType;
  unreadNotificationsCount: number;
  toasts: ToastItem[];
}

const getInitialTheme = (): 'light' | 'dark' => {
  if (typeof window !== 'undefined') {
    const saved = window.localStorage.getItem('ws_theme');
    if (saved === 'dark' || saved === 'light') return saved;
  }
  return 'light';
};

const initialUiState: UiState = {
  theme: getInitialTheme(),
  sidebarCollapsed: false,
  commandPaletteOpen: false,
  quickCreateModal: null,
  unreadNotificationsCount: 0,
  toasts: [],
};

const uiSlice = createSlice({
  name: 'ui',
  initialState: initialUiState,
  reducers: {
    toggleTheme(state) {
      state.theme = state.theme === 'light' ? 'dark' : 'light';
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('ws_theme', state.theme);
      }
    },
    setSidebarCollapsed(state, action: PayloadAction<boolean>) {
      state.sidebarCollapsed = action.payload;
    },
    setCommandPaletteOpen(state, action: PayloadAction<boolean>) {
      state.commandPaletteOpen = action.payload;
    },
    setQuickCreateModal(state, action: PayloadAction<QuickCreateType>) {
      state.quickCreateModal = action.payload;
    },
    setUnreadNotificationsCount(state, action: PayloadAction<number>) {
      state.unreadNotificationsCount = Math.max(0, action.payload);
    },
    addToast(state, action: PayloadAction<Omit<ToastItem, 'id'>>) {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      state.toasts.push({ ...action.payload, id });
      if (state.toasts.length > 5) {
        state.toasts.shift();
      }
    },
    removeToast(state, action: PayloadAction<string>) {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload);
    },
  },
});

export const {
  setSession,
  updateSessionContext,
  setAccessToken,
  clearSession,
  setInitialized,
} = authSlice.actions;

export const {
  toggleTheme,
  setSidebarCollapsed,
  setCommandPaletteOpen,
  setQuickCreateModal,
  setUnreadNotificationsCount,
  addToast,
  removeToast,
} = uiSlice.actions;

export const store = configureStore({
  reducer: {
    auth: authSlice.reducer,
    ui: uiSlice.reducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export const useAppDispatch: () => AppDispatch = useDispatch;
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;
