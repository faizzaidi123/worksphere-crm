export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'WorkSphere — Enterprise CRM & Project Management API',
    version: '1.0.0',
    description:
      'Multi-tenant Business Operating System REST API with RBAC, JWT + Refresh-Token Rotation, CRM, Sales Pipeline, Project & Task Management, Real-Time Notifications, and MongoDB Analytics Aggregations.',
  },
  servers: [
    {
      url: '/api/v1',
      description: 'Version 1 REST API',
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    '/health': {
      get: {
        tags: ['System'],
        summary: 'Liveness & readiness health check',
        responses: { '200': { description: 'Service and database status' } },
      },
    },
    '/auth/register': {
      post: {
        tags: ['Authentication'],
        summary: 'Register a new organization and organization admin account',
        responses: { '201': { description: 'Organization registered and session initialized' } },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Authentication'],
        summary: 'Authenticate user and issue short-lived access token + HttpOnly refresh cookie',
        responses: { '200': { description: 'Login successful' } },
      },
    },
    '/auth/refresh': {
      post: {
        tags: ['Authentication'],
        summary: 'Rotate refresh token and issue new access token',
        responses: { '200': { description: 'Token rotated' } },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Authentication'],
        summary: 'Revoke refresh session and clear HttpOnly cookie',
        responses: { '200': { description: 'Logged out' } },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Authentication'],
        summary: 'Get current user profile, active organization, and permissions',
        responses: { '200': { description: 'Current session context' } },
      },
    },
    '/leads': {
      get: {
        tags: ['CRM - Leads'],
        summary: 'List tenant-scoped leads with search, filters, sorting, and pagination',
        responses: { '200': { description: 'Paginated leads list' } },
      },
      post: {
        tags: ['CRM - Leads'],
        summary: 'Create a new lead',
        responses: { '201': { description: 'Lead created' } },
      },
    },
    '/leads/{id}/convert': {
      post: {
        tags: ['CRM - Leads'],
        summary: 'Convert a qualified lead into a Customer and optional Sales Pipeline Deal',
        responses: { '200': { description: 'Lead converted' } },
      },
    },
    '/customers': {
      get: {
        tags: ['CRM - Customers'],
        summary: 'List tenant-scoped customer accounts',
        responses: { '200': { description: 'Paginated customer accounts' } },
      },
      post: {
        tags: ['CRM - Customers'],
        summary: 'Create customer profile',
        responses: { '201': { description: 'Customer created' } },
      },
    },
    '/deals': {
      get: {
        tags: ['Sales Pipeline'],
        summary: 'List sales pipeline deals across Kanban stages',
        responses: { '200': { description: 'Deals list' } },
      },
      post: {
        tags: ['Sales Pipeline'],
        summary: 'Create a new deal in the sales pipeline',
        responses: { '201': { description: 'Deal created' } },
      },
    },
    '/deals/{id}/stage': {
      patch: {
        tags: ['Sales Pipeline'],
        summary: 'Transition deal to a new Kanban stage with stage history & real-time broadcast',
        responses: { '200': { description: 'Deal stage updated' } },
      },
    },
    '/projects': {
      get: {
        tags: ['Projects'],
        summary: 'List projects with task statistics and milestone progress',
        responses: { '200': { description: 'Projects list' } },
      },
      post: {
        tags: ['Projects'],
        summary: 'Create a new project',
        responses: { '201': { description: 'Project created' } },
      },
    },
    '/tasks': {
      get: {
        tags: ['Tasks'],
        summary: 'List tasks for Kanban, List, and Calendar views',
        responses: { '200': { description: 'Tasks list' } },
      },
      post: {
        tags: ['Tasks'],
        summary: 'Create a new task and recalculate project progress',
        responses: { '201': { description: 'Task created' } },
      },
    },
    '/tasks/{id}/status': {
      patch: {
        tags: ['Tasks'],
        summary: 'Update task status (Kanban drag-and-drop) and notify assignees',
        responses: { '200': { description: 'Task status updated' } },
      },
    },
    '/team/members': {
      get: {
        tags: ['Team & Employees'],
        summary: 'List organization employees with workload metrics',
        responses: { '200': { description: 'Organization members' } },
      },
    },
    '/team/invitations': {
      post: {
        tags: ['Team & Employees'],
        summary: 'Invite an employee by email with organization role and department',
        responses: { '201': { description: 'Invitation sent' } },
      },
    },
    '/analytics/overview': {
      get: {
        tags: ['Analytics'],
        summary: 'Aggregate MongoDB KPI metrics and 6 business performance charts',
        responses: { '200': { description: 'Dashboard KPIs and chart series' } },
      },
    },
    '/search': {
      get: {
        tags: ['Global Search'],
        summary: 'Global search across leads, customers, deals, projects, tasks, and team members',
        responses: { '200': { description: 'Grouped search results' } },
      },
    },
  },
};

export function renderSwaggerHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>WorkSphere API Documentation — OpenAPI 3.0</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5.11.0/swagger-ui.css" />
  <style>body { margin: 0; background: #f8fafc; }</style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5.11.0/swagger-ui-bundle.js"></script>
  <script>
    window.onload = () => {
      window.ui = SwaggerUIBundle({
        url: '/api/v1/openapi.json',
        dom_id: '#swagger-ui',
        deepLinking: true,
      });
    };
  </script>
</body>
</html>`;
}
