import bcrypt from 'bcryptjs';
import {
  ActivityLog,
  AuditLog,
  Comment,
  Customer,
  Deal,
  Invitation,
  Lead,
  Notification,
  Organization,
  OrganizationMembership,
  Project,
  Task,
  Team,
  User,
} from '../models/index.js';
import { logger } from './logger.js';

export const DEMO_PASSWORD = 'Password123!';

export async function seedDemoEnvironment(forceReset = false): Promise<{ seeded: boolean }> {
  const existingOrg = await Organization.findOne({ slug: 'novatech-solutions' });
  if (existingOrg && !forceReset) {
    return { seeded: false };
  }

  if (forceReset) {
    await Promise.all([
      Organization.deleteMany({}),
      User.deleteMany({}),
      OrganizationMembership.deleteMany({}),
      Team.deleteMany({}),
      Invitation.deleteMany({}),
      Lead.deleteMany({}),
      Customer.deleteMany({}),
      Deal.deleteMany({}),
      Project.deleteMany({}),
      Task.deleteMany({}),
      Comment.deleteMany({}),
      Notification.deleteMany({}),
      ActivityLog.deleteMany({}),
      AuditLog.deleteMany({}),
    ]);
  }

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  // 1 Org Admin + 2 Managers + 5 Employees = 8 Users in NovaTech Solutions
  const usersData = [
    {
      firstName: 'Alex',
      lastName: 'Morgan',
      email: 'alex.morgan@novatech.demo',
      role: 'ORG_ADMIN' as const,
      department: 'Executive',
      jobTitle: 'Chief Executive Officer',
      isSuperAdmin: true,
    },
    {
      firstName: 'Sarah',
      lastName: 'Chen',
      email: 'sarah.chen@novatech.demo',
      role: 'MANAGER' as const,
      department: 'Engineering',
      jobTitle: 'VP of Engineering & Delivery',
      isSuperAdmin: false,
    },
    {
      firstName: 'Marcus',
      lastName: 'Vance',
      email: 'marcus.vance@novatech.demo',
      role: 'MANAGER' as const,
      department: 'Sales',
      jobTitle: 'Director of Revenue & Growth',
      isSuperAdmin: false,
    },
    {
      firstName: 'Elena',
      lastName: 'Rostova',
      email: 'elena.rostova@novatech.demo',
      role: 'EMPLOYEE' as const,
      department: 'Engineering',
      jobTitle: 'Staff Full-Stack Engineer',
      isSuperAdmin: false,
    },
    {
      firstName: 'David',
      lastName: 'Kim',
      email: 'david.kim@novatech.demo',
      role: 'EMPLOYEE' as const,
      department: 'Sales',
      jobTitle: 'Senior Enterprise Account Executive',
      isSuperAdmin: false,
    },
    {
      firstName: 'Priya',
      lastName: 'Patel',
      email: 'priya.patel@novatech.demo',
      role: 'EMPLOYEE' as const,
      department: 'Design',
      jobTitle: 'Lead Product Designer',
      isSuperAdmin: false,
    },
    {
      firstName: 'James',
      lastName: 'Wilson',
      email: 'james.wilson@novatech.demo',
      role: 'EMPLOYEE' as const,
      department: 'Engineering',
      jobTitle: 'Cloud Solutions Architect',
      isSuperAdmin: false,
    },
    {
      firstName: 'Hanna',
      lastName: 'Lindqvist',
      email: 'hanna.lindqvist@novatech.demo',
      role: 'EMPLOYEE' as const,
      department: 'Customer Success',
      jobTitle: 'Enterprise Success Specialist',
      isSuperAdmin: false,
    },
  ];

  const createdUsers = await User.insertMany(
    usersData.map((u) => ({
      firstName: u.firstName,
      lastName: u.lastName,
      email: u.email,
      passwordHash,
      isEmailVerified: true,
      isSuperAdmin: u.isSuperAdmin,
      lastLoginAt: new Date(),
    }))
  );

  const [adminUser, sarahManager, marcusManager, elenaEmp, davidEmp, priyaEmp, jamesEmp, hannaEmp] =
    createdUsers;

  const novaTech = await Organization.create({
    name: 'NovaTech Solutions',
    slug: 'novatech-solutions',
    industry: 'Enterprise Cloud & AI Software',
    size: '51-200',
    website: 'https://novatech-solutions.demo',
    timezone: 'America/New_York',
    currency: 'USD',
    status: 'ACTIVE',
    plan: 'ENTERPRISE',
    ownerId: adminUser._id,
  });

  // Create 3 Teams
  const [engTeam, revenueTeam, productTeam] = await Team.insertMany([
    {
      organizationId: novaTech._id,
      name: 'Platform Engineering',
      department: 'Engineering',
      description: 'Core infrastructure, API platform, and security engineering squad',
      color: '#4F46E5',
      leadId: sarahManager._id,
      members: [sarahManager._id, elenaEmp._id, jamesEmp._id],
    },
    {
      organizationId: novaTech._id,
      name: 'Enterprise Revenue & CS',
      department: 'Sales',
      description: 'B2B enterprise pipeline acquisition and customer onboarding',
      color: '#10B981',
      leadId: marcusManager._id,
      members: [marcusManager._id, davidEmp._id, hannaEmp._id],
    },
    {
      organizationId: novaTech._id,
      name: 'Product Experience',
      department: 'Design',
      description: 'Design system, UX research, and product workflows',
      color: '#F59E0B',
      leadId: priyaEmp._id,
      members: [adminUser._id, sarahManager._id, priyaEmp._id],
    },
  ]);

  // Create 8 Memberships
  await OrganizationMembership.insertMany(
    createdUsers.map((user, idx) => {
      const meta = usersData[idx];
      const teamIds =
        meta.department === 'Engineering'
          ? [engTeam._id]
          : meta.department === 'Sales' || meta.department === 'Customer Success'
          ? [revenueTeam._id]
          : [productTeam._id];
      return {
        organizationId: novaTech._id,
        userId: user._id,
        role: meta.role,
        department: meta.department,
        jobTitle: meta.jobTitle,
        status: 'ACTIVE',
        teamIds,
        invitedBy: adminUser._id,
      };
    })
  );

  // Create 10 Customers
  const customersSeed = [
    {
      companyName: 'Meridian Financial Group',
      contactName: 'Claire Sterling',
      email: 'c.sterling@meridianfin.demo',
      phone: '+1 (212) 555-0141',
      website: 'https://meridianfin.demo',
      industry: 'Financial Services',
      status: 'ACTIVE' as const,
      ownerId: marcusManager._id,
      annualRevenue: 145000,
      address: '350 Madison Ave, New York, NY',
      tags: ['Enterprise', 'FinTech', 'SOC2'],
    },
    {
      companyName: 'Aether BioLabs',
      contactName: 'Dr. Julian Vance',
      email: 'jvance@aetherbiolabs.demo',
      phone: '+1 (617) 555-0182',
      website: 'https://aetherbiolabs.demo',
      industry: 'Biotechnology',
      status: 'ACTIVE' as const,
      ownerId: davidEmp._id,
      annualRevenue: 98000,
      address: '400 Kendall Sq, Cambridge, MA',
      tags: ['Healthcare', 'Annual'],
    },
    {
      companyName: 'Helios Logistics Corp',
      contactName: 'Robert Thorne',
      email: 'rthorne@helioslogistics.demo',
      phone: '+1 (312) 555-0193',
      website: 'https://helioslogistics.demo',
      industry: 'Supply Chain & Logistics',
      status: 'ACTIVE' as const,
      ownerId: hannaEmp._id,
      annualRevenue: 112000,
      address: '200 Wacker Dr, Chicago, IL',
      tags: ['Logistics', 'Multi-Region'],
    },
    {
      companyName: 'Stratos Cloud Media',
      contactName: 'Natalie Brooks',
      email: 'nbrooks@stratosmedia.demo',
      phone: '+1 (415) 555-0114',
      website: 'https://stratosmedia.demo',
      industry: 'Digital Media',
      status: 'ONBOARDING' as const,
      ownerId: davidEmp._id,
      annualRevenue: 64000,
      address: '500 Howard St, San Francisco, CA',
      tags: ['High-Growth', 'Q4'],
    },
    {
      companyName: 'Vanguard Retail Systems',
      contactName: 'Kenneth Cole',
      email: 'kcole@vanguardretail.demo',
      phone: '+1 (206) 555-0175',
      website: 'https://vanguardretail.demo',
      industry: 'E-Commerce & Retail',
      status: 'ACTIVE' as const,
      ownerId: marcusManager._id,
      annualRevenue: 185000,
      address: '1200 Pine St, Seattle, WA',
      tags: ['Enterprise', 'Retail'],
    },
    {
      companyName: 'Quantum Grid Energy',
      contactName: 'Samantha Reyes',
      email: 'sreyes@quantumgrid.demo',
      phone: '+1 (713) 555-0166',
      website: 'https://quantumgrid.demo',
      industry: 'Clean Energy',
      status: 'ACTIVE' as const,
      ownerId: hannaEmp._id,
      annualRevenue: 132000,
      address: '800 Capitol St, Houston, TX',
      tags: ['Energy', 'Strategic'],
    },
    {
      companyName: 'Cobalt CyberSecurity',
      contactName: 'Victor Mercer',
      email: 'vmercer@cobaltcyber.demo',
      phone: '+1 (512) 555-0157',
      website: 'https://cobaltcyber.demo',
      industry: 'Cybersecurity',
      status: 'ACTIVE' as const,
      ownerId: davidEmp._id,
      annualRevenue: 89000,
      address: '600 Congress Ave, Austin, TX',
      tags: ['Security', 'Partner'],
    },
    {
      companyName: 'Lumina EdTech Global',
      contactName: 'Grace Holloway',
      email: 'gholloway@luminaed.demo',
      phone: '+1 (303) 555-0128',
      website: 'https://luminaed.demo',
      industry: 'Education Technology',
      status: 'AT_RISK' as const,
      ownerId: hannaEmp._id,
      annualRevenue: 45000,
      address: '1700 Lincoln St, Denver, CO',
      tags: ['Renewal-Due', 'EdTech'],
    },
    {
      companyName: 'Orion Aerospace Dynamics',
      contactName: 'Col. Arthur Pendelton',
      email: 'apendelton@orionaero.demo',
      phone: '+1 (703) 555-0139',
      website: 'https://orionaero.demo',
      industry: 'Aerospace & Defense',
      status: 'ACTIVE' as const,
      ownerId: marcusManager._id,
      annualRevenue: 240000,
      address: '1900 Reston Pkwy, Reston, VA',
      tags: ['Enterprise', 'Mission-Critical'],
    },
    {
      companyName: 'Pulse Health Network',
      contactName: 'Dr. Maya Lin',
      email: 'mlin@pulsehealth.demo',
      phone: '+1 (404) 555-0140',
      website: 'https://pulsehealth.demo',
      industry: 'Healthcare IT',
      status: 'ONBOARDING' as const,
      ownerId: hannaEmp._id,
      annualRevenue: 76000,
      address: '1100 Peachtree St, Atlanta, GA',
      tags: ['Healthcare', 'HIPAA'],
    },
  ];

  const createdCustomers = await Customer.insertMany(
    customersSeed.map((c) => ({
      ...c,
      organizationId: novaTech._id,
      createdBy: adminUser._id,
      notes: `Strategic enterprise account managed by NovaTech Revenue & CS team.`,
      interactions: [
        {
          type: 'MEETING',
          summary: `Quarterly executive business review completed with ${c.contactName}.`,
          loggedBy: c.ownerId,
          createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
        },
      ],
    }))
  );

  // Create 20 Leads
  const leadCompanies = [
    ['Liam', 'OConnor', 'Apex FinServe', 'VP of Operations', 'WEBSITE', 'NEW', 'HIGH', 45000],
    ['Sophia', 'Martinez', 'Velox Mobility', 'CTO', 'LINKEDIN', 'QUALIFIED', 'URGENT', 85000],
    ['Noah', ' Takahashi', 'Kuro Cloud Systems', 'Head of IT', 'REFERRAL', 'CONTACTED', 'HIGH', 62000],
    ['Olivia', 'Bennett', 'Verdant AgriTech', 'COO', 'CONFERENCE', 'QUALIFIED', 'MEDIUM', 38000],
    ['Ethan', 'Chambers', 'Silverline Media', 'Director of Engineering', 'WEBSITE', 'NURTURING', 'MEDIUM', 29000],
    ['Ava', 'Kowalski', 'Nordic Freight Labs', 'VP Supply Chain', 'PARTNER', 'QUALIFIED', 'HIGH', 94000],
    ['Lucas', 'Moreau', 'Lumiere Luxury Retail', 'Digital Director', 'COLD_OUTREACH', 'CONTACTED', 'MEDIUM', 51000],
    ['Mia', 'ramirez', 'Solstice Solar Corp', 'Chief Information Officer', 'LINKEDIN', 'NEW', 'HIGH', 72000],
    ['Benjamin', 'Foster', 'Ironclad LegalTech', 'Founder', 'REFERRAL', 'CONVERTED', 'HIGH', 68000],
    ['Charlotte', 'Dupont', 'Aurelia Hospitality', 'VP Guest Experience', 'ADVERTISEMENT', 'CONTACTED', 'LOW', 24000],
    ['Henry', 'Lindstrom', 'Borealis Mining AI', 'Head of Automation', 'CONFERENCE', 'QUALIFIED', 'URGENT', 120000],
    ['Amelia', 'chen', 'Zenith Robotics', 'VP Engineering', 'WEBSITE', 'NURTURING', 'HIGH', 95000],
    ['Alexander', 'Grant', 'Crestview Capital', 'Managing Director', 'REFERRAL', 'QUALIFIED', 'HIGH', 110000],
    ['Harper', 'Sullivan', 'BlueWave Marine', 'Operations Lead', 'COLD_OUTREACH', 'NEW', 'LOW', 19000],
    ['Daniel', 'Mendoza', 'TerraForma Construction', 'IT Director', 'WEBSITE', 'CONTACTED', 'MEDIUM', 42000],
    ['Evelyn', 'Park', 'NexGen Genomics', 'Head of Bioinformatics', 'PARTNER', 'QUALIFIED', 'URGENT', 135000],
    ['Matthew', 'Dubois', 'Veloce Motorsports', 'Telemetry Lead', 'LINKEDIN', 'NURTURING', 'MEDIUM', 54000],
    ['Abigail', 'Vargas', 'Sierra Hospitality Group', 'VP Procurement', 'ADVERTISEMENT', 'UNQUALIFIED', 'LOW', 15000],
    ['Sebastian', 'Klein', 'Alpen Precision Mfg', 'Plant Director', 'CONFERENCE', 'CONVERTED', 'HIGH', 88000],
    ['Chloe', 'Anderson', 'Prism Analytics', 'CEO', 'REFERRAL', 'NEW', 'HIGH', 67000],
  ] as const;

  const salesAssignees = [marcusManager._id, davidEmp._id, hannaEmp._id];

  await Lead.insertMany(
    leadCompanies.map((item, idx) => {
      const [firstName, lastName, company, jobTitle, source, status, priority, estimatedValue] =
        item;
      return {
        organizationId: novaTech._id,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: `${firstName.toLowerCase().trim()}.${lastName.toLowerCase().trim()}@${company
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '')}.demo`,
        phone: `+1 (555) 234-${String(1000 + idx)}`,
        company,
        jobTitle,
        source,
        status,
        priority,
        estimatedValue,
        assignedTo: salesAssignees[idx % salesAssignees.length],
        followUpDate: new Date(Date.now() + ((idx % 10) - 2) * 24 * 60 * 60 * 1000),
        tags: [source.toLowerCase(), priority.toLowerCase(), '2026-pipeline'],
        notes: `Inbound enterprise inquiry for WorkSphere platform consolidation at ${company}.`,
        createdBy: marcusManager._id,
        ...(status === 'CONVERTED'
          ? {
              convertedAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
              convertedCustomerId: createdCustomers[idx % createdCustomers.length]._id,
            }
          : {}),
      };
    })
  );

  // Create 12 Deals across all 6 stages and several months for analytics charts
  const dealsSeed = [
    {
      title: 'Meridian Global Core Banking Migration',
      value: 145000,
      stage: 'WON' as const,
      probability: 100,
      customerIdx: 0,
      ownerId: marcusManager._id,
      monthsAgo: 3,
    },
    {
      title: 'Aether BioLabs Research Data Governance',
      value: 98000,
      stage: 'WON' as const,
      probability: 100,
      customerIdx: 1,
      ownerId: davidEmp._id,
      monthsAgo: 2,
    },
    {
      title: 'Vanguard Retail Omnichannel Analytics',
      value: 185000,
      stage: 'WON' as const,
      probability: 100,
      customerIdx: 4,
      ownerId: marcusManager._id,
      monthsAgo: 1,
    },
    {
      title: 'Orion Aerospace Mission Control Suite',
      value: 240000,
      stage: 'NEGOTIATION' as const,
      probability: 80,
      customerIdx: 8,
      ownerId: marcusManager._id,
      monthsAgo: 1,
    },
    {
      title: 'Helios Logistics Fleet Telemetry Expansion',
      value: 112000,
      stage: 'NEGOTIATION' as const,
      probability: 80,
      customerIdx: 2,
      ownerId: davidEmp._id,
      monthsAgo: 0,
    },
    {
      title: 'Quantum Grid Smart Metering Platform',
      value: 132000,
      stage: 'PROPOSAL' as const,
      probability: 60,
      customerIdx: 5,
      ownerId: davidEmp._id,
      monthsAgo: 0,
    },
    {
      title: 'Cobalt Cyber Zero-Trust SIEM Integration',
      value: 89000,
      stage: 'PROPOSAL' as const,
      probability: 60,
      customerIdx: 6,
      ownerId: marcusManager._id,
      monthsAgo: 0,
    },
    {
      title: 'Pulse Health HIPAA Patient Portal',
      value: 76000,
      stage: 'QUALIFIED' as const,
      probability: 35,
      customerIdx: 9,
      ownerId: hannaEmp._id,
      monthsAgo: 0,
    },
    {
      title: 'Stratos Cloud Multi-CDN Orchestrator',
      value: 64000,
      stage: 'QUALIFIED' as const,
      probability: 35,
      customerIdx: 3,
      ownerId: davidEmp._id,
      monthsAgo: 0,
    },
    {
      title: 'Lumina EdTech Campus Licensing Renewal',
      value: 45000,
      stage: 'NEW' as const,
      probability: 15,
      customerIdx: 7,
      ownerId: hannaEmp._id,
      monthsAgo: 0,
    },
    {
      title: 'Meridian Wealth AI Copilot Add-On',
      value: 68000,
      stage: 'NEW' as const,
      probability: 15,
      customerIdx: 0,
      ownerId: davidEmp._id,
      monthsAgo: 0,
    },
    {
      title: 'Legacy ERP On-Premises Replacement',
      value: 52000,
      stage: 'LOST' as const,
      probability: 0,
      customerIdx: 7,
      ownerId: davidEmp._id,
      monthsAgo: 2,
    },
  ];

  await Deal.insertMany(
    dealsSeed.map((d, idx) => {
      const createdAt = new Date();
      createdAt.setMonth(createdAt.getMonth() - d.monthsAgo);
      return {
        organizationId: novaTech._id,
        title: d.title,
        value: d.value,
        currency: 'USD',
        stage: d.stage,
        probability: d.probability,
        order: idx,
        customerId: createdCustomers[d.customerIdx]._id,
        ownerId: d.ownerId,
        expectedCloseDate: new Date(Date.now() + (idx + 5) * 3 * 24 * 60 * 60 * 1000),
        closedAt: d.stage === 'WON' || d.stage === 'LOST' ? createdAt : null,
        winLossReason:
          d.stage === 'WON'
            ? 'Strong technical architecture fit and executive alignment'
            : d.stage === 'LOST'
            ? 'Prospect deferred budget to next fiscal year'
            : '',
        notes: `Enterprise contract opportunity for ${createdCustomers[d.customerIdx].companyName}.`,
        tags: ['Enterprise', d.stage.toLowerCase()],
        stageHistory: [
          {
            fromStage: null,
            toStage: d.stage,
            changedBy: d.ownerId,
            changedAt: createdAt,
            reason: 'Initial pipeline placement',
          },
        ],
        createdBy: d.ownerId,
        createdAt,
        updatedAt: createdAt,
      };
    })
  );

  // Create 5 Projects
  const projectsSeed = [
    {
      name: 'NovaCloud Enterprise Platform v3.0',
      code: 'NOVA-01',
      description:
        'Next-generation multi-region SaaS infrastructure upgrade with zero-downtime tenant isolation and real-time event streaming.',
      status: 'ACTIVE' as const,
      priority: 'URGENT' as const,
      ownerId: sarahManager._id,
      customerId: createdCustomers[0]._id,
      teamId: engTeam._id,
      members: [sarahManager._id, elenaEmp._id, jamesEmp._id, priyaEmp._id],
      budget: 220000,
      milestones: [
        { title: 'Architecture & Security Review', completed: true, dueDate: new Date(Date.now() - 15 * 86400000) },
        { title: 'Multi-Tenant Data Isolation Engine', completed: true, dueDate: new Date(Date.now() - 5 * 86400000) },
        { title: 'Real-Time Telemetry & Analytics GA', completed: false, dueDate: new Date(Date.now() + 14 * 86400000) },
      ],
    },
    {
      name: 'Meridian FinTech SOC2 & Zero-Trust Portal',
      code: 'MFIN-02',
      description:
        'Dedicated compliance dashboard, RBAC policy engine, and automated audit trail exporter for Meridian Financial Group.',
      status: 'ACTIVE' as const,
      priority: 'HIGH' as const,
      ownerId: elenaEmp._id,
      customerId: createdCustomers[0]._id,
      teamId: engTeam._id,
      members: [sarahManager._id, elenaEmp._id, jamesEmp._id],
      budget: 145000,
      milestones: [
        { title: 'JWT Refresh Rotation & Audit Schema', completed: true, dueDate: new Date(Date.now() - 10 * 86400000) },
        { title: 'Penetration Testing Sign-off', completed: false, dueDate: new Date(Date.now() + 10 * 86400000) },
      ],
    },
    {
      name: 'WorkSphere Design System & Accessibility 2.0',
      code: 'DSYS-03',
      description:
        'Unified enterprise component library with WCAG AA keyboard navigation, dark mode tokens, and interactive Kanban primitives.',
      status: 'ACTIVE' as const,
      priority: 'HIGH' as const,
      ownerId: priyaEmp._id,
      customerId: createdCustomers[4]._id,
      teamId: productTeam._id,
      members: [priyaEmp._id, elenaEmp._id, adminUser._id],
      budget: 85000,
      milestones: [
        { title: 'Design Tokens & Dark Theme Palette', completed: true, dueDate: new Date(Date.now() - 20 * 86400000) },
        { title: 'Interactive Data Visualizations', completed: true, dueDate: new Date(Date.now() - 3 * 86400000) },
      ],
    },
    {
      name: 'Orion Aerospace Real-Time Telemetry Hub',
      code: 'ORIO-04',
      description:
        'Low-latency WebSocket event ingestion pipeline and executive command dashboard for Orion Aerospace.',
      status: 'PLANNING' as const,
      priority: 'MEDIUM' as const,
      ownerId: jamesEmp._id,
      customerId: createdCustomers[8]._id,
      teamId: engTeam._id,
      members: [jamesEmp._id, sarahManager._id, hannaEmp._id],
      budget: 190000,
      milestones: [
        { title: 'Technical Discovery & RFC', completed: true, dueDate: new Date(Date.now() - 2 * 86400000) },
        { title: 'Load Testing Benchmark', completed: false, dueDate: new Date(Date.now() + 25 * 86400000) },
      ],
    },
    {
      name: 'Enterprise Customer Onboarding Automation',
      code: 'CSOP-05',
      description:
        'Automated CRM lead-to-customer provisioning workflow, transactional email templates, and SLA tracking.',
      status: 'COMPLETED' as const,
      priority: 'MEDIUM' as const,
      ownerId: marcusManager._id,
      customerId: createdCustomers[2]._id,
      teamId: revenueTeam._id,
      members: [marcusManager._id, davidEmp._id, hannaEmp._id],
      budget: 64000,
      milestones: [
        { title: 'CRM Lead Conversion Pipeline', completed: true, dueDate: new Date(Date.now() - 18 * 86400000) },
        { title: 'Customer 360 Health Playbooks', completed: true, dueDate: new Date(Date.now() - 4 * 86400000) },
      ],
    },
  ];

  const createdProjects = await Project.insertMany(
    projectsSeed.map((p) => ({
      ...p,
      organizationId: novaTech._id,
      startDate: new Date(Date.now() - 30 * 86400000),
      dueDate: new Date(Date.now() + 30 * 86400000),
      progress: 50,
      tags: ['Enterprise', '2026'],
      createdBy: adminUser._id,
    }))
  );

  // Create 30 Tasks (6 per project across all 5 statuses)
  const taskBlueprints = [
    ['Implement compound tenant indexes on MongoDB collections', 'DONE', 'HIGH', 0, -6],
    ['Configure JWT access token & HttpOnly refresh rotation', 'DONE', 'URGENT', 0, -4],
    ['Build real-time Socket.IO room authorization middleware', 'IN_PROGRESS', 'HIGH', 0, 2],
    ['Optimize MongoDB $facet aggregation pipeline for dashboard KPIs', 'IN_REVIEW', 'HIGH', 0, 1],
    ['Add rate limiter and strict CORS origin allowlist validation', 'TODO', 'MEDIUM', 0, 5],
    ['Write automated tenant isolation integration test suite', 'BACKLOG', 'MEDIUM', 0, 9],

    ['Audit RBAC permission enforcement across CRM endpoints', 'DONE', 'URGENT', 1, -5],
    ['Build security audit log exporter with actor attribution', 'DONE', 'HIGH', 1, -2],
    ['Implement failed login lockout and refresh token reuse detection', 'IN_PROGRESS', 'URGENT', 1, 1],
    ['Verify OWASP security headers and CSP configuration', 'IN_REVIEW', 'MEDIUM', 1, -1], // overdue!
    ['Configure automated session family revocation alert', 'TODO', 'HIGH', 1, 4],
    ['Prepare SOC2 Type II compliance evidence package', 'BACKLOG', 'LOW', 1, 12],

    ['Design semantic light/dark mode Indigo & Slate color tokens', 'DONE', 'HIGH', 2, -8],
    ['Build drag-and-drop Sales Pipeline Kanban board with @dnd-kit', 'DONE', 'HIGH', 2, -3],
    ['Implement accessible global command search dialog (Ctrl+K)', 'DONE', 'MEDIUM', 2, -1],
    ['Create responsive Recharts analytics widgets and empty states', 'IN_PROGRESS', 'HIGH', 2, 3],
    ['Polish Task Calendar view with interactive due-date badges', 'IN_REVIEW', 'MEDIUM', 2, 0],
    ['Conduct keyboard accessibility pass on modal dialogs', 'TODO', 'LOW', 2, 7],

    ['Architect WebSocket event schema for mission telemetry', 'DONE', 'HIGH', 3, -3],
    ['Benchmark horizontal scaling with Redis pub/sub adapter', 'IN_PROGRESS', 'HIGH', 3, 4],
    ['Provision multi-stage Docker production build containers', 'TODO', 'MEDIUM', 3, -2], // overdue!
    ['Implement health and readiness probes for load balancer', 'IN_REVIEW', 'MEDIUM', 3, 2],
    ['Configure Multer attachment validation and storage limits', 'BACKLOG', 'LOW', 3, 10],
    ['Draft disaster recovery and MongoDB Atlas backup runbook', 'BACKLOG', 'MEDIUM', 3, 14],

    ['Automate one-click Lead to Customer & Deal conversion', 'DONE', 'HIGH', 4, -12],
    ['Build CSV bulk lead importer with Zod row validation', 'DONE', 'MEDIUM', 4, -9],
    ['Integrate customer interaction timeline and related deals view', 'DONE', 'HIGH', 4, -7],
    ['Configure transactional email outbox for employee invitations', 'DONE', 'MEDIUM', 4, -5],
    ['Launch employee workload and completion rate dashboard', 'DONE', 'HIGH', 4, -2],
    ['Publish executive sales velocity and win/loss report', 'IN_PROGRESS', 'MEDIUM', 4, 3],
  ] as const;

  const taskAssigneesPool = [
    elenaEmp._id,
    jamesEmp._id,
    priyaEmp._id,
    davidEmp._id,
    hannaEmp._id,
    sarahManager._id,
    marcusManager._id,
  ];

  const createdTasks = await Task.insertMany(
    taskBlueprints.map((item, idx) => {
      const [title, status, priority, projIdx, dueOffsetDays] = item;
      const project = createdProjects[projIdx];
      const prefix = project.code.split('-')[0];
      const primaryAssignee = taskAssigneesPool[idx % taskAssigneesPool.length];
      const secondaryAssignee = taskAssigneesPool[(idx + 2) % taskAssigneesPool.length];

      return {
        organizationId: novaTech._id,
        projectId: project._id,
        taskKey: `${prefix}-${idx + 1}`,
        title,
        description: `Deliver production implementation and verification for: ${title}. Ensure strict multi-tenant scoping and automated test coverage.`,
        status,
        priority,
        order: idx,
        assignees: [primaryAssignee, secondaryAssignee],
        reporterId: sarahManager._id,
        dueDate: new Date(Date.now() + dueOffsetDays * 86400000),
        completedAt: status === 'DONE' ? new Date(Date.now() - 2 * 86400000) : null,
        estimatedHours: 4 + (idx % 12),
        labels: [project.code.toLowerCase(), priority.toLowerCase()],
        subtasks: [
          { title: 'Technical implementation & validation', completed: status === 'DONE' || status === 'IN_REVIEW' },
          { title: 'Peer review & integration tests', completed: status === 'DONE' },
        ],
        commentCount: 1,
        attachmentCount: 0,
      };
    })
  );

  // Recalculate progress on each project
  for (const project of createdProjects) {
    const projTasks = createdTasks.filter((t) => String(t.projectId) === String(project._id));
    const done = projTasks.filter((t) => t.status === 'DONE').length;
    project.progress = projTasks.length > 0 ? Math.round((done / projTasks.length) * 100) : 0;
    await project.save();
  }

  // Create initial task comments
  await Comment.insertMany(
    createdTasks.slice(0, 8).map((t, i) => ({
      organizationId: novaTech._id,
      entityType: 'TASK',
      entityId: t._id,
      authorId: i % 2 === 0 ? sarahManager._id : elenaEmp._id,
      content: `Verified implementation details for ${t.taskKey}. Ready for final review and staging verification.`,
    }))
  );

  // Create notifications for demo users
  await Notification.insertMany([
    {
      organizationId: novaTech._id,
      recipientId: adminUser._id,
      actorId: marcusManager._id,
      type: 'DEAL_STAGE_CHANGED',
      title: 'Deal Won: Vanguard Retail ($185,000)',
      message: 'Marcus Vance closed Vanguard Retail Omnichannel Analytics as WON ($185,000).',
      link: '/pipeline',
      isRead: false,
    },
    {
      organizationId: novaTech._id,
      recipientId: adminUser._id,
      actorId: sarahManager._id,
      type: 'TASK_STATUS_CHANGED',
      title: 'NOVA-4 moved to In Review',
      message: 'Sarah Chen moved "Optimize MongoDB $facet aggregation pipeline" to IN_REVIEW.',
      link: '/tasks',
      isRead: false,
    },
    {
      organizationId: novaTech._id,
      recipientId: adminUser._id,
      actorId: elenaEmp._id,
      type: 'PROJECT_UPDATED',
      title: 'Milestone Completed on NovaCloud v3.0',
      message: 'Elena Rostova completed milestone "Multi-Tenant Data Isolation Engine".',
      link: `/projects/${createdProjects[0]._id}`,
      isRead: true,
    },
  ]);

  // Create Activity Logs
  await ActivityLog.insertMany([
    {
      organizationId: novaTech._id,
      actorId: marcusManager._id,
      entityType: 'DEAL',
      entityId: createdCustomers[4]._id,
      action: 'DEAL_STAGE_CHANGED',
      description: 'Closed deal "Vanguard Retail Omnichannel Analytics" ($185,000) as WON',
    },
    {
      organizationId: novaTech._id,
      actorId: sarahManager._id,
      entityType: 'PROJECT',
      entityId: createdProjects[0]._id,
      action: 'PROJECT_UPDATED',
      description: 'Updated milestone progress on NovaCloud Enterprise Platform v3.0',
    },
    {
      organizationId: novaTech._id,
      actorId: elenaEmp._id,
      entityType: 'TASK',
      entityId: createdTasks[1]._id,
      action: 'TASK_STATUS_CHANGED',
      description: 'Completed task NOVA-2: Configure JWT access token & HttpOnly refresh rotation',
    },
    {
      organizationId: novaTech._id,
      actorId: davidEmp._id,
      entityType: 'LEAD',
      entityId: createdCustomers[1]._id,
      action: 'LEAD_CONVERTED',
      description: 'Converted enterprise lead Benjamin Foster (Ironclad LegalTech) to Customer',
    },
  ]);

  // Seed second isolated tenant organization (Apex Dynamics) to prove strict tenant isolation
  const apexAdmin = await User.create({
    firstName: 'Victor',
    lastName: 'Stone',
    email: 'victor.stone@apexdynamics.demo',
    passwordHash,
    isEmailVerified: true,
  });

  const apexOrg = await Organization.create({
    name: 'Apex Dynamics',
    slug: 'apex-dynamics',
    industry: 'Robotics & Industrial Automation',
    size: '11-50',
    ownerId: apexAdmin._id,
  });

  await OrganizationMembership.create({
    organizationId: apexOrg._id,
    userId: apexAdmin._id,
    role: 'ORG_ADMIN',
    department: 'Executive',
    jobTitle: 'Managing Director',
    status: 'ACTIVE',
  });

  await Lead.create({
    organizationId: apexOrg._id,
    firstName: 'Isolated',
    lastName: 'TenantLead',
    email: 'isolated@apexdynamics.demo',
    company: 'Apex Confidential Corp',
    source: 'WEBSITE',
    status: 'NEW',
    priority: 'HIGH',
    estimatedValue: 99000,
    createdBy: apexAdmin._id,
  });

  logger.info('Seeded NovaTech Solutions demo environment (8 users, 20 leads, 10 customers, 12 deals, 5 projects, 30 tasks)');
  return { seeded: true };
}
