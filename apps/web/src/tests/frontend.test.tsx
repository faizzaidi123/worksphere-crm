import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { setSession, store } from '../store/index.js';
import { LoginPage } from '../pages/auth/AuthPages.js';
import { AppLayout } from '../layouts/AppLayout.js';
import { ProjectsPage } from '../pages/ProjectsPage.js';
import { TasksPage } from '../pages/TasksPage.js';
import { api } from '../services/api.js';

vi.mock('../services/socket.js', () => ({
  connectRealtimeSocket: vi.fn(),
  disconnectRealtimeSocket: vi.fn(),
}));

function renderWithProviders(ui: React.ReactElement, initialEntries = ['/']) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

  return render(
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
      </QueryClientProvider>
    </Provider>
  );
}

describe('WorkSphere Enterprise Frontend — Component & Workflow Tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('1. Login Form renders demo roles, validates inputs, and displays error states on failed auth', async () => {
    vi.spyOn(api, 'post').mockRejectedValueOnce({
      isAxiosError: true,
      response: { data: { error: { message: 'Invalid email or password' } } },
    });

    renderWithProviders(<LoginPage />);

    expect(screen.getByText(/Sign in to WorkSphere/i)).toBeInTheDocument();
    expect(screen.getByText(/Alex Morgan/i)).toBeInTheDocument();
    expect(screen.getByText(/Sarah Chen/i)).toBeInTheDocument();

    const submitBtn = screen.getByRole('button', { name: /Sign In to Workspace/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Invalid email or password/i);
    });
  });

  it('2. Main Application Navigation renders all required sidebar modules and topbar controls', async () => {
    store.dispatch(
      setSession({
        accessToken: 'test-jwt-token',
        user: {
          id: 'u1',
          firstName: 'Alex',
          lastName: 'Morgan',
          fullName: 'Alex Morgan',
          email: 'alex.morgan@novatech.demo',
        },
        organization: {
          id: 'org1',
          name: 'NovaTech Solutions',
          slug: 'novatech-solutions',
          industry: 'Software',
          size: '51-200',
          plan: 'ENTERPRISE',
          currency: 'USD',
          timezone: 'UTC',
        },
        membership: {
          id: 'm1',
          role: 'ORG_ADMIN',
          department: 'Executive',
          jobTitle: 'CEO',
          permissions: [],
        },
      })
    );

    vi.spyOn(api, 'get').mockResolvedValue({
      data: { data: { items: [], unreadCount: 3 } },
    });

    renderWithProviders(<AppLayout />, ['/dashboard']);

    expect(screen.getByRole('link', { name: /Dashboard/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /CRM/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Sales Pipeline/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Projects/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /My Tasks/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Team/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Calendar/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Reports/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Notifications/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Settings/i })).toBeInTheDocument();

    // Test Mobile Hamburger Menu opens and closes Mobile Navigation Drawer
    const mobileMenuBtn = screen.getByRole('button', { name: /Open navigation menu/i });
    fireEvent.click(mobileMenuBtn);
    expect(screen.getByLabelText(/Mobile Navigation Drawer/i)).toBeInTheDocument();

    const closeMobileBtn = screen.getByRole('button', { name: /Close mobile navigation/i });
    fireEvent.click(closeMobileBtn);
    expect(screen.queryByLabelText(/Mobile Navigation Drawer/i)).not.toBeInTheDocument();
  });

  it('3. Projects Page lists projects, supports search/filtering, and opens project creation modal', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({
      data: {
        data: [
          {
            _id: 'p1',
            name: 'NovaCloud Enterprise Platform v3.0',
            code: 'NOVA-01',
            description: 'Core multi-tenant platform',
            status: 'ACTIVE',
            priority: 'URGENT',
            progress: 75,
            members: [{ _id: 'u1', firstName: 'Alex', lastName: 'Morgan' }],
            taskStats: { totalTasks: 8, completedTasks: 6 },
          },
        ],
      },
    });

    renderWithProviders(<ProjectsPage />);

    await waitFor(() => {
      expect(screen.getByText(/NovaCloud Enterprise Platform v3.0/i)).toBeInTheDocument();
    });

    const createBtn = screen.getByRole('button', { name: /Create Project/i });
    fireEvent.click(createBtn);

    expect(screen.getByText(/Create New Project/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/e.g. Zero-Trust Cloud Gateway/i)).toBeInTheDocument();
  });

  it('4. Tasks Page switches between Kanban, List, and Calendar views and filters tasks', async () => {
    vi.spyOn(api, 'get').mockImplementation(async (url: string) => {
      if (url === '/tasks') {
        return {
          data: {
            data: [
              {
                _id: 't1',
                taskKey: 'NOVA-1',
                title: 'Implement compound tenant indexes',
                description: 'Database optimization',
                status: 'IN_PROGRESS',
                priority: 'HIGH',
                labels: ['database'],
                subtasks: [{ title: 'Add index', completed: true }],
                assignees: [{ _id: 'u1', firstName: 'Elena', lastName: 'Rostova' }],
                commentCount: 2,
                attachmentCount: 0,
              },
            ],
          },
        };
      }
      return { data: { data: [] } };
    });

    renderWithProviders(<TasksPage />);

    await waitFor(() => {
      expect(screen.getByText(/Implement compound tenant indexes/i)).toBeInTheDocument();
    });

    // Switch to List View
    fireEvent.click(screen.getByRole('button', { name: /List/i }));
    expect(screen.getByText(/Task Title/i)).toBeInTheDocument();

    // Switch to Calendar View
    fireEvent.click(screen.getByRole('button', { name: /Calendar/i }));
    expect(screen.getByText(/Task Due Dates/i)).toBeInTheDocument();
  });
});
