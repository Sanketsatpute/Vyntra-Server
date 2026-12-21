import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { getModelToken } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'node:crypto';
import { User } from '../src/modules/users/schema/user.schema';
import { Label } from '../src/labels/schemas/label.schema';
import { TaskAttachment } from '../src/modules/attachments/schemas/task-attachment.schema';
import { OrganizationInvitation } from '../src/modules/organization-invitations/schemas/organization-invitation.schema';
import { Organization } from '../src/modules/organizations/schema/organizaions.schema';
import { OrganizationMember } from '../src/modules/organizations/schema/organization-member.schema';
import { Milestone } from '../src/modules/projects/schemas/milestone.schema';
import { Project } from '../src/modules/projects/schemas/project.schema';
import { OrganizationTaskCounter } from '../src/modules/tasks/schemas/organization-task-counter.schema';
import { TaskActivity } from '../src/modules/tasks/schemas/task-activity.schema';
import { TaskComment } from '../src/modules/tasks/schemas/task-comment.schema';
import { Task } from '../src/modules/tasks/schemas/task.schema';
import { Notification } from '../src/notifications/schemas/notification.schema';
import { SeedDemoModule } from './seed-demo.module';

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date();
const DATABASE_NAME = 'crm-db';
const ORGANIZATION_NAME = 'Aarohan Digital Systems Pvt. Ltd.';
const ORGANIZATION_SLUG = 'aarohan-digital-systems';
const EMAIL_DOMAIN = 'aarohandigital.in';

// Deterministic pseudo-random generator: rerunning the script produces the
// same distribution while timestamps remain relative to the current date.
let randomState = 20261220;
function random(): number {
  randomState = (randomState * 1664525 + 1013904223) % 4294967296;
  return randomState / 4294967296;
}
function int(min: number, max: number): number {
  return Math.floor(random() * (max - min + 1)) + min;
}
function pick<T>(items: readonly T[]): T {
  return items[Math.floor(random() * items.length)];
}
function dateAgo(days: number): Date {
  return new Date(NOW.getTime() - days * DAY);
}
function dateFromNow(days: number): Date {
  return new Date(NOW.getTime() + days * DAY);
}
function dateBetweenAgo(minDays: number, maxDays: number): Date {
  return dateAgo(int(minDays, maxDays));
}
function dateBetweenDates(start: Date, end: Date = NOW): Date {
  const startMs = start.getTime();
  const endMs = Math.max(startMs, end.getTime());
  return new Date(startMs + Math.floor(random() * (endMs - startMs + 1)));
}
function slugify(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

const people = [
  'Aarav Deshmukh', 'Ananya Kulkarni', 'Rohan Mehta', 'Isha Shah',
  'Aditya Nair', 'Priya Iyer', 'Siddharth Joshi', 'Kavya Rao',
  'Arjun Malhotra', 'Neha Patil', 'Vedant Shah', 'Sneha Reddy',
  'Ishaan Kapoor', 'Meera Krishnan', 'Rahul Bhat', 'Aditi Menon',
  'Karan Chawla', 'Pooja Desai', 'Nikhil Sinha', 'Riya Mukherjee',
  'Varun Pillai', 'Tanvi Gokhale', 'Devansh Jain', 'Shreya Kulkarni',
  'Manav Gupta', 'Simran Kaur', 'Akash Verma', 'Diya Shetty',
  'Harsh Vora', 'Madhura Kulkarni', 'Pranav Rao', 'Sana Khan',
  'Yash Thakur', 'Anjali Nambiar', 'Omkar Jadhav', 'Nandini Bose',
  'Saurabh Tiwari', 'Ritika Das', 'Amitabh Sen', 'Mitali Deshpande',
];

const departments = [
  'Engineering', 'Product', 'Design', 'Quality Assurance',
  'Customer Success', 'Sales', 'Operations', 'Finance',
];

const projectSeeds = [
  {
    name: 'Customer Relationship Management Platform',
    description: 'Core CRM workflows covering account management, contact history, lead tracking, sales activities and customer lifecycle reporting.',
    priority: 'high',
  },
  {
    name: 'Partner and Vendor Onboarding',
    description: 'Standardise partner registration, document collection, verification, approval routing and onboarding communications.',
    priority: 'high',
  },
  {
    name: 'Subscription Billing and Invoicing',
    description: 'Improve subscription lifecycle handling, invoice generation, payment reconciliation, credit notes and renewal workflows.',
    priority: 'high',
  },
  {
    name: 'Customer Support Portal',
    description: 'Provide customers with a self-service portal for support requests, case status, knowledge articles and service updates.',
    priority: 'medium',
  },
  {
    name: 'Sales Pipeline and Forecasting',
    description: 'Introduce consistent opportunity stages, ownership rules, probability weighting and monthly revenue forecasting.',
    priority: 'high',
  },
  {
    name: 'Business Intelligence and MIS',
    description: 'Consolidate operational data into management dashboards, scheduled reports and exportable performance summaries.',
    priority: 'medium',
  },
  {
    name: 'Employee Self-Service Portal',
    description: 'Digitise employee profile updates, leave requests, internal approvals and HR policy acknowledgements.',
    priority: 'medium',
  },
  {
    name: 'Document Management and E-Sign',
    description: 'Centralise business documents with version history, access controls, audit trails and electronic signature workflows.',
    priority: 'high',
  },
  {
    name: 'Mobile Application Revamp',
    description: 'Improve mobile navigation, accessibility, offline handling, notification preferences and performance on mid-range devices.',
    priority: 'medium',
  },
  {
    name: 'Data Migration and Cleansing',
    description: 'Migrate legacy customer and transaction records, resolve duplicates, standardise fields and validate reconciliation totals.',
    priority: 'high',
  },
  {
    name: 'Identity and Access Management',
    description: 'Strengthen authentication, role-based permissions, session handling, account recovery and administrative auditability.',
    priority: 'high',
  },
  {
    name: 'Website Performance and SEO',
    description: 'Improve page load performance, technical SEO, structured metadata, accessibility and conversion tracking.',
    priority: 'medium',
  },
  {
    name: 'Customer Feedback and NPS',
    description: 'Collect customer feedback at key service touchpoints and provide actionable analysis to account and support teams.',
    priority: 'low',
  },
  {
    name: 'Procurement Approval Workflow',
    description: 'Manage purchase requests, vendor quotations, approval limits, purchase orders and invoice matching.',
    priority: 'medium',
  },
  {
    name: 'Audit Readiness and Compliance',
    description: 'Improve evidence collection, control ownership, access reviews, policy tracking and audit response turnaround.',
    priority: 'high',
  },
  {
    name: 'API Integration Hub',
    description: 'Create reusable integrations with payment providers, communication services, accounting systems and external data sources.',
    priority: 'high',
  },
  {
    name: 'Release Engineering and CI/CD',
    description: 'Standardise build pipelines, deployment approvals, environment configuration, rollback procedures and release notes.',
    priority: 'medium',
  },
  {
    name: 'Knowledge and Learning Centre',
    description: 'Build an internal knowledge base for operating procedures, product guidance, onboarding material and engineering runbooks.',
    priority: 'low',
  },
  {
    name: 'Regional Expansion Readiness',
    description: 'Prepare product configuration, customer support coverage, billing rules and reporting for additional Indian regions.',
    priority: 'medium',
  },
  {
    name: 'Cloud Infrastructure Optimisation',
    description: 'Review cloud utilisation, database performance, observability, backup policies and infrastructure operating costs.',
    priority: 'high',
  },
  {
    name: 'Lead Capture and Marketing Automation',
    description: 'Connect website lead forms with campaign attribution, lead assignment, follow-up reminders and sales qualification.',
    priority: 'medium',
  },
  {
    name: 'Quality Engineering Improvement',
    description: 'Expand automated regression coverage, improve defect triage, define release quality gates and reduce escaped defects.',
    priority: 'medium',
  },
] as const;

const labelSeeds = [
  ['Production Issue', '#DC2626'],
  ['Customer Request', '#2563EB'],
  ['Enhancement', '#7C3AED'],
  ['Technical Debt', '#64748B'],
  ['Security', '#B91C1C'],
  ['Performance', '#EA580C'],
  ['API', '#0891B2'],
  ['Frontend', '#0D9488'],
  ['Backend', '#4F46E5'],
  ['Database', '#475569'],
  ['Quality Assurance', '#16A34A'],
  ['UAT', '#CA8A04'],
  ['Release Blocker', '#BE123C'],
  ['Documentation', '#64748B'],
  ['Compliance', '#9333EA'],
  ['Research', '#0F766E'],
  ['Customer Success', '#0284C7'],
  ['Infrastructure', '#52525B'],
  ['Accessibility', '#A21CAF'],
  ['Reporting', '#0369A1'],
] as const;

const workItems = [
  ['Review business requirements with stakeholders', 'Confirm the latest requirement notes, acceptance criteria and dependencies with the business owner.'],
  ['Implement role-based access validation', 'Apply permission checks at the API boundary and verify access for each supported role.'],
  ['Resolve duplicate customer records', 'Identify duplicate customer profiles, define the surviving record and preserve relevant activity history.'],
  ['Add pagination to the records endpoint', 'Implement stable server-side pagination with validated page size, sorting and filter parameters.'],
  ['Improve dashboard query performance', 'Review aggregation stages, indexes and payload size against representative production-like data.'],
  ['Update customer onboarding validation', 'Validate mandatory registration fields and return field-level messages for incomplete submissions.'],
  ['Prepare UAT scenarios for business review', 'Document positive, negative and boundary scenarios and record expected outcomes for business testers.'],
  ['Fix date and timezone handling', 'Ensure dates are stored consistently and displayed in the user-selected business timezone.'],
  ['Add audit details to status changes', 'Record the actor, previous value, new value and timestamp for each material status transition.'],
  ['Review failed payment reconciliation', 'Compare gateway responses with internal payment entries and document unmatched transactions.'],
  ['Implement retry handling for external API calls', 'Add bounded retries, timeout handling and structured logs for transient integration failures.'],
  ['Update responsive layout for smaller screens', 'Check key workflows on common mobile viewport sizes and resolve overflow and navigation issues.'],
  ['Close defects raised during regression testing', 'Reproduce reported defects, identify root causes and attach verification notes after the fix.'],
  ['Prepare release notes and deployment checklist', 'Summarise customer-facing changes, migration steps, configuration updates and rollback considerations.'],
  ['Verify document upload restrictions', 'Validate supported file types, maximum file size and access permissions for uploaded documents.'],
  ['Review database indexes for high-volume collections', 'Check query patterns and execution plans before adding or modifying indexes.'],
  ['Add server-side filtering to the activity feed', 'Support date, actor and event filters without loading the complete activity history.'],
  ['Improve empty, loading and error states', 'Provide clear user feedback for first-use, slow network and failed request scenarios.'],
  ['Validate email notification templates', 'Check subject, recipient, links and content for assignment, reminder and status notifications.'],
  ['Complete security review for session handling', 'Review refresh-token rotation, expiry, logout behaviour and invalid-session responses.'],
  ['Prepare migration script for legacy customer data', 'Map source fields, normalise values and produce a reconciliation report after import.'],
  ['Review accessibility and keyboard navigation', 'Check focus order, labels, contrast and keyboard operation for critical forms and dialogs.'],
  ['Add export support for filtered reports', 'Ensure exported rows match active filters and include the correct date and currency formats.'],
  ['Investigate intermittent background job failures', 'Correlate job logs, retry history and downstream service responses to isolate the failure.'],
  ['Document API contract changes', 'Update endpoint documentation with request examples, response fields and error cases.'],
  ['Validate approval workflow edge cases', 'Test reassignment, cancellation, resubmission and approvals performed by delegated users.'],
  ['Optimise attachment listing and download flow', 'Reduce unnecessary metadata requests and verify authorised access to each stored object.'],
  ['Review production monitoring alerts', 'Tune thresholds and add context to alerts so the on-call engineer can identify the affected service.'],
  ['Coordinate business sign-off for the release', 'Share the UAT summary, outstanding issues and release recommendation with stakeholders.'],
  ['Clean up obsolete feature flags', 'Identify expired flags, confirm rollout completion and remove unused conditional paths safely.'],
  ['Improve search relevance for customer records', 'Review searchable fields, normalisation and result ranking for common business queries.'],
  ['Validate invoice totals and tax calculations', 'Compare line-level calculations, rounding behaviour and final invoice totals against approved examples.'],
  ['Add bulk update validation and reporting', 'Validate each submitted row and return a downloadable summary of successful and rejected updates.'],
  ['Review backup and restore procedure', 'Confirm backup retention, restore steps and recovery expectations with the infrastructure owner.'],
  ['Prepare handover notes for customer support', 'Summarise workflow changes, known limitations and troubleshooting steps for the support team.'],
  ['Resolve cross-browser layout inconsistencies', 'Reproduce reported issues and verify the updated interface in supported browsers.'],
];

const commentTemplates = [
  'I have completed the first pass and updated the ticket with the implementation details. Please review the acceptance criteria before we close it.',
  'The issue was reproducible with the existing customer data. I have added the root cause and the proposed correction to the task.',
  'We discussed this with the operations team. The current approach is acceptable, subject to the validation points listed above.',
  'The changes are available in the testing environment. Please verify the primary flow and the edge cases before sign-off.',
  'I have pushed the changes and added the relevant test coverage. The pipeline is running; I will share the result once it completes.',
  'There is a dependency on the API response contract. I have raised it with the backend team so we can avoid rework.',
  'The customer-facing wording needs confirmation from the product owner. The technical implementation is otherwise ready.',
  'I checked the records from the previous cycle and found a few exceptions. I have added them to the follow-up list.',
  'This can be taken up in the next maintenance window. It does not appear to block the current release.',
  'The fix has been verified locally. I will request QA verification after the build is deployed to the shared environment.',
  'Please retain the existing audit history while applying the update. We need the previous values for operational traceability.',
  'The revised estimate is two working days, assuming the integration team can provide the test credentials today.',
  'I have updated the documentation and included the steps required to reproduce the issue.',
  'The business team has confirmed the expected behaviour. We can proceed with the implementation as discussed.',
  'The latest build resolves the reported issue. I could not reproduce the problem after clearing the cached configuration.',
];

const milestoneNames = [
  'Requirements baseline approved',
  'Solution architecture signed off',
  'UX and workflow review completed',
  'Development sprint one completed',
  'Integration testing completed',
  'Business UAT commenced',
  'UAT observations resolved',
  'Security review signed off',
  'Release candidate approved',
  'Production deployment completed',
  'Post-release review completed',
  'Operational handover completed',
];

async function bootstrap() {
  let app: Awaited<ReturnType<typeof NestFactory.createApplicationContext>> | undefined;

  try {
    if (process.env.NODE_ENV !== 'development') {
      throw new Error('Refusing to seed: NODE_ENV must be set to development.');
    }
    if (process.env.CONFIRM_SEED_DATA !== 'YES') {
      throw new Error('Refusing to reset collections: set CONFIRM_SEED_DATA=YES in your .env file.');
    }

    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error('MONGODB_URI is missing. Add it to your .env file.');

    const parsedUri = new URL(uri);
    const databaseName = decodeURIComponent(parsedUri.pathname.replace(/^\//, '').split('?')[0]);
    if (databaseName !== DATABASE_NAME) {
      throw new Error(
        `Refusing to reset database "${databaseName || '(not specified)'}". ` +
        `This script is restricted to "${DATABASE_NAME}". Update MONGODB_URI to use /${DATABASE_NAME}.`,
      );
    }

    const adminEmail = (process.env.SEED_ADMIN_EMAIL || `aarav.deshmukh@${EMAIL_DOMAIN}`).trim().toLowerCase();
    const adminPassword = process.env.SEED_ADMIN_PASSWORD;
    const adminName = 'Aarav Deshmukh';
    if (!adminEmail.endsWith(`@${EMAIL_DOMAIN}`) || adminEmail.includes('demo')) {
      throw new Error(`SEED_ADMIN_EMAIL must use the configured company domain @${EMAIL_DOMAIN} and must not contain demo.`);
    }
    if (!adminPassword || adminPassword.length < 12) {
      throw new Error('Set SEED_ADMIN_PASSWORD in .env to a password of at least 12 characters.');
    }

    app = await NestFactory.createApplicationContext(SeedDemoModule, {
      logger: ['error', 'warn', 'log'],
    });

    const getModel = <T>(name: string) => app!.get<Model<T>>(getModelToken(name));
    const users = getModel<User>(User.name);
    const organizations:any = getModel<Organization>(Organization.name);
    const members = getModel<OrganizationMember>(OrganizationMember.name);
    const projects = getModel<Project>(Project.name);
    const milestones = getModel<Milestone>(Milestone.name);
    const tasks = getModel<Task>(Task.name);
    const counters = getModel<OrganizationTaskCounter>(OrganizationTaskCounter.name);
    const activities = getModel<TaskActivity>(TaskActivity.name);
    const comments = getModel<TaskComment>(TaskComment.name);
    const invitations = getModel<OrganizationInvitation>(OrganizationInvitation.name);
    const attachments = getModel<TaskAttachment>(TaskAttachment.name);
    const notifications = getModel<Notification>(Notification.name);
    const labels = getModel<Label>(Label.name);

    const connection = users.db;
    const actualDbName = connection.name;
    if (actualDbName !== DATABASE_NAME) {
      throw new Error(`Connected to unexpected database "${actualDbName}". Nothing was deleted.`);
    }

    console.log(`Connected to ${actualDbName}.`);
    console.log('Removing existing application records from this development database...');

    // Delete dependent collections first. This intentionally does not touch
    // unrelated collections in the same MongoDB database.
    await notifications.deleteMany({});
    await attachments.deleteMany({});
    await invitations.deleteMany({});
    await comments.deleteMany({});
    await activities.deleteMany({});
    await tasks.deleteMany({});
    await milestones.deleteMany({});
    await projects.deleteMany({});
    await labels.deleteMany({});
    await members.deleteMany({});
    await organizations.deleteMany({});
    await counters.deleteMany({});
    await users.deleteMany({});

    const passwordHash = await bcrypt.hash(adminPassword, 12);
    const uniquePeople = [adminName, ...people.filter((name) => name !== adminName)];
    const selectedPeople = uniquePeople.slice(0, 36);
    const userDocs:any = await users.insertMany(
      selectedPeople.map((fullName, index) => {
        const email = index === 0
          ? adminEmail
          : `${slugify(fullName).replace(/-/g, '.')}@${EMAIL_DOMAIN}`;
        const createdAt = index === 0 ? dateAgo(1600) : dateAgo(int(1000, 1400));
        return {
          fullName,
          email,
          passwordHash,
          isActive: true,
          refreshTokenHash: null,
          createdAt,
          updatedAt: dateAgo(int(0, 30)),
        };
      }),
    );
    const userIds = userDocs.map((user:any) => user._id);
    const adminId = userIds[0];

    const organization = await organizations.create({
      name: ORGANIZATION_NAME,
      slug: ORGANIZATION_SLUG,
      ownerId: adminId,
      isActive: true,
      createdAt: dateAgo(1500),
      updatedAt: dateAgo(12),
    });
    const organizationId = organization._id;

    const memberDocs = await members.insertMany(
      userIds.map((userId:any, index:any) => {
        const createdAt = dateAgo(int(900, 950));
        return {
          userId,
          organizationId,
          role: index === 0 ? 'owner' : index < 4 ? 'admin' : 'member',
          createdAt,
          updatedAt: dateBetweenDates(createdAt),
        };
      }),
    );

    for (const member of memberDocs) {
      const user = userDocs.find((item:any) => String(item._id) === String(member.userId));
      if (!user || member.createdAt.getTime() < user.createdAt.getTime() || member.createdAt.getTime() < organization.createdAt.getTime()) {
        throw new Error('Timeline validation failed: an organization membership predates its user account or organization.');
      }
    }

    const labelDocs = await labels.insertMany(
      labelSeeds.map(([name, color]) => {
        const createdAt = dateAgo(int(850, 870));
        return {
          organizationId,
          createdBy: adminId,
          name,
          normalizedName: name.toLowerCase(),
          color,
          createdAt,
          updatedAt: dateBetweenDates(createdAt),
        };
      }),
    );
    const labelIds = labelDocs.map((label) => label._id);

    const projectDocs = await projects.insertMany(
      projectSeeds.map((seed, index) => {
        const createdAt = dateAgo(int(250, 820));
        const startDate = new Date(createdAt.getTime() + int(7, 35) * DAY);
        const status = index % 11 === 0 ? 'archived'
          : index % 7 === 0 ? 'completed'
          : index % 5 === 0 ? 'planning'
          : 'active';
        const dueDate = status === 'completed'
          ? dateAgo(int(10, 90))
          : status === 'archived'
            ? dateAgo(int(30, 150))
            : dateFromNow(int(30, 300));
        if (dueDate.getTime() < startDate.getTime()) {
          // Keep project dates chronologically valid even for older records.
          dueDate.setTime(startDate.getTime() + 30 * DAY);
        }
        return {
          name: seed.name,
          description: seed.description,
          organizationId,
          createdBy: userIds[index % userIds.length],
          status,
          priority: seed.priority,
          startDate,
          dueDate,
          createdAt,
          updatedAt: dateBetweenDates(createdAt),
        };
      }),
    );

    for (const project of projectDocs) {
      const projectStartDate = new Date(project.startDate || project.createdAt);
      const projectDueDate = new Date(project.dueDate || projectStartDate);
      if (project.createdAt.getTime() > projectStartDate.getTime() || projectStartDate.getTime() > projectDueDate.getTime()) {
        throw new Error(`Timeline validation failed: project dates are out of order for ${project.name}.`);
      }
    }

    const milestoneDocs = await milestones.insertMany(
      Array.from({ length: 96 }, (_, index) => {
        const project = projectDocs[index % projectDocs.length];
        const milestoneWindowEnd = ['completed', 'archived'].includes(String(project.status))
          ? new Date(project.dueDate || NOW)
          : NOW;
        const createdAt = dateBetweenDates(project.createdAt, milestoneWindowEnd);
        const dueDate = new Date(createdAt.getTime() + int(14, 150) * DAY);
        const isPastDue = dueDate.getTime() < NOW.getTime();
        const status = project.status === 'completed'
          ? 'completed'
          : isPastDue
            ? (index % 3 === 0 ? 'completed' : 'overdue')
            : (index % 3 === 0 ? 'in_progress' : 'upcoming');
        return {
          organizationId,
          projectId: project._id,
          createdBy: userIds[index % userIds.length],
          name: `${pick(milestoneNames)}${index >= milestoneNames.length ? ` - ${Math.floor(index / milestoneNames.length) + 1}` : ''}`,
          description: `Delivery checkpoint for ${project.name}. The project owner will review evidence, dependencies and outstanding actions before sign-off.`,
          dueDate,
          status,
          createdAt,
          updatedAt: dateBetweenDates(createdAt),
        };
      }),
    );

    const projectById = new Map(projectDocs.map((project) => [String(project._id), project]));
    for (const milestone of milestoneDocs) {
      const project = projectById.get(String(milestone.projectId));
      if (!project || milestone.createdAt.getTime() < project.createdAt.getTime() || milestone.dueDate.getTime() < milestone.createdAt.getTime()) {
        throw new Error('Timeline validation failed: a milestone predates its project or has an invalid due date.');
      }
      if (project.status === 'completed' && milestone.status !== 'completed') {
        throw new Error(`Timeline validation failed: completed project ${project.name} contains an incomplete milestone.`);
      }
    }

    const parentTaskCount = 1800;
    const subtaskCount = 450;
    const parentTaskSeeds = Array.from({ length: parentTaskCount }, (_, index) => {
      const project = projectDocs[index % projectDocs.length];
      const [title, description] = workItems[index % workItems.length];
      const status = project.status === 'completed'
        ? 'done'
        : pick(['todo', 'in_progress', 'in_review', 'done'] as const);
      const projectDueDate = new Date(project.dueDate || NOW);
      const projectTaskWindowEnd = new Date(Math.min(NOW.getTime(), projectDueDate.getTime() - 7 * DAY));
      const createdAt = dateBetweenDates(project.createdAt, projectTaskWindowEnd);
      const proposedDueDate = new Date(createdAt.getTime() + int(7, 120) * DAY);
      const dueDate = proposedDueDate.getTime() > projectDueDate.getTime() ? projectDueDate : proposedDueDate;
      const assigneeIndex = index % 13 === 0 ? null : int(1, userIds.length - 1);
      const labelSelection = [
        labelIds[index % labelIds.length],
        labelIds[(index + 3) % labelIds.length],
      ];
      return {
        title: `${title}${index >= workItems.length ? ` - ${String(index + 1).padStart(4, '0')}` : ''}`,
        description: `${description} Project: ${project.name}. Coordinate with the relevant owner, update the task with findings and record any dependency before marking the work complete.`,
        organizationId,
        projectId: project._id,
        parentTaskId: null,
        createdBy: userIds[int(0, userIds.length - 1)],
        assigneeId: assigneeIndex === null ? null : userIds[assigneeIndex],
        labelIds: labelSelection,
        status,
        priority: pick(['low', 'medium', 'high'] as const),
        dueDate,
        completedAt: status === 'done' ? dateBetweenDates(createdAt) : null,
        createdAt,
        updatedAt: dateBetweenDates(createdAt),
      };
    });

    const insertedParents = await tasks.insertMany(
      parentTaskSeeds.map((task, index) => ({
        ...task,
        taskNumber: `TASK-${String(index + 1).padStart(5, '0')}`,
      })),
      { ordered: true },
    );

    const subtaskSeeds = Array.from({ length: subtaskCount }, (_, index) => {
      const parent:any = insertedParents[(index * 4) % insertedParents.length];
      const status = parent.status === 'done'
        ? 'done'
        : pick(['todo', 'in_progress', 'in_review', 'done'] as const);
      const parentDueDate = new Date(parent.dueDate || NOW);
      const latestValidCreation = parentDueDate.getTime() < NOW.getTime() ? parentDueDate : NOW;
      const createdAt = dateBetweenDates(parent.createdAt, latestValidCreation);
      return {
        title: pick([
          'Prepare implementation notes',
          'Add validation for mandatory fields',
          'Write unit tests for edge cases',
          'Review pull request and address comments',
          'Verify behaviour in the testing environment',
          'Update technical documentation',
          'Confirm business acceptance criteria',
          'Check audit log entries',
          'Validate responsive behaviour',
          'Complete regression verification',
        ]),
        description: `Follow-up work item under ${parent.title}. Complete the scoped activity and update the parent task with the outcome.`,
        organizationId,
        projectId: parent.projectId,
        parentTaskId: parent._id,
        createdBy: parent.createdBy,
        assigneeId: parent.assigneeId,
        labelIds: parent.labelIds,
        status,
        priority: parent.priority,
        dueDate: parentDueDate,
        completedAt: status === 'done' ? dateBetweenDates(createdAt) : null,
        createdAt,
        updatedAt: dateBetweenDates(createdAt),
        taskNumber: `TASK-${String(parentTaskCount + index + 1).padStart(5, '0')}`,
      };
    });
    const insertedSubtasks = await tasks.insertMany(subtaskSeeds, { ordered: true });
    const allTasks:any = [...insertedParents, ...insertedSubtasks];

    await counters.create({
      organizationId,
      sequence: parentTaskCount + subtaskCount,
    });

    const commentCount = 2400;
    const insertedComments:any = await comments.insertMany(
      Array.from({ length: commentCount }, (_, index) => {
        const task:any = allTasks[int(0, allTasks.length - 1)];
        const authorIndex = int(0, userIds.length - 1);
        const mention = index % 5 === 0
          ? [userIds[(authorIndex + int(1, userIds.length - 1)) % userIds.length]]
          : [];
        const createdAt = dateBetweenDates(task.createdAt);
        return {
          organizationId,
          taskId: task._id,
          authorId: userIds[authorIndex],
          content: pick(commentTemplates),
          mentionedUserIds: mention,
          createdAt,
          updatedAt: createdAt,
        };
      }),
      { ordered: true },
    );

    // Every task receives a creation event performed by its actual creator.
    // All subsequent events are generated after that task's creation time.
    // Status transitions follow the valid workflow and finish at task.status.
    const activityDocs: Array<Record<string, any>> = [];
    const latestActivityByTask = new Map<string, Date>();
    const statusPath: Record<string, string[]> = {
      todo: [],
      in_progress: ['in_progress'],
      in_review: ['in_progress', 'in_review'],
      done: ['in_progress', 'in_review', 'done'],
    };

    for (const task of allTasks) {
      const taskCreatedAt = new Date(task.createdAt);
      const taskKey = String(task._id);
      const taskEvents: Array<Record<string, any>> = [{
        organizationId,
        taskId: task._id,
        performedBy: task.createdBy,
        action: 'created',
        field: null,
        oldValue: null,
        newValue: task.title,
        createdAt: taskCreatedAt,
        updatedAt: taskCreatedAt,
      }];

      const transitions = statusPath[String(task.status)] || [];
      const finalStatus = transitions.length ? transitions[transitions.length - 1] : 'todo';
      if (finalStatus !== String(task.status)) {
        throw new Error(`Timeline validation failed: status history does not finish at the current status for ${task.taskNumber || task.title}.`);
      }
      let previousStatus = 'todo';
      const completionTime = task.status === 'done' && task.completedAt
        ? new Date(task.completedAt)
        : NOW;
      transitions.forEach((nextStatus, transitionIndex) => {
        const fraction = (transitionIndex + 1) / transitions.length;
        const transitionAt = new Date(
          taskCreatedAt.getTime() + Math.floor((completionTime.getTime() - taskCreatedAt.getTime()) * fraction),
        );
        taskEvents.push({
          organizationId,
          taskId: task._id,
          performedBy: task.assigneeId || task.createdBy,
          action: 'status_changed',
          field: 'status',
          oldValue: previousStatus,
          newValue: nextStatus,
          createdAt: transitionAt,
          updatedAt: transitionAt,
        });
        previousStatus = nextStatus;
      });

      const extraEventCount = int(1, 4);
      for (let eventIndex = 0; eventIndex < extraEventCount; eventIndex++) {
        const action:any = task.assigneeId && eventIndex === 0 ? 'assigned' : 'updated';
        const eventAt = dateBetweenDates(taskCreatedAt);
        const field = action === 'assigned' || action === 'unassigned'
          ? 'assigneeId'
          : pick(['title', 'description', 'priority', 'dueDate']);
        taskEvents.push({
          organizationId,
          taskId: task._id,
          performedBy: userIds[int(0, userIds.length - 1)],
          action,
          field,
          oldValue: action === 'assigned' ? null : 'Previous value',
          newValue: action === 'assigned' ? String(task.assigneeId) : 'Updated value',
          createdAt: eventAt,
          updatedAt: eventAt,
        });
      }

      taskEvents.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
      activityDocs.push(...taskEvents);
      const latestEvent = taskEvents[taskEvents.length - 1].createdAt;
      latestActivityByTask.set(taskKey, latestEvent);
    }

    for (const task of allTasks) {
      const project = projectById.get(String(task.projectId));
      const taskDueDate = new Date(task.dueDate || task.createdAt);
      if (!project || task.createdAt.getTime() < project.createdAt.getTime() || taskDueDate.getTime() < task.createdAt.getTime()) {
        throw new Error(`Timeline validation failed: task dates are out of order for ${task.taskNumber || task.title}.`);
      }
      if (task.completedAt && task.completedAt.getTime() < task.createdAt.getTime()) {
        throw new Error(`Timeline validation failed: completion predates creation for ${task.taskNumber || task.title}.`);
      }
      if (project.status === 'completed' && task.status !== 'done') {
        throw new Error(`Timeline validation failed: completed project ${project.name} contains an unfinished task.`);
      }
      if (task.parentTaskId) {
        const parent = allTasks.find((candidate:any) => String(candidate._id) === String(task.parentTaskId));
        if (!parent || task.createdAt.getTime() < parent.createdAt.getTime()) {
          throw new Error(`Timeline validation failed: subtask predates or has no parent (${task.taskNumber || task.title}).`);
        }
      }
    }

    // Hard validation: no task can have an activity before its creation, and
    // every task must have exactly one creation event by its creator.
    const taskById = new Map(allTasks.map((task:any) => [String(task._id), task]));
    const creationEvents = activityDocs.filter((event) => event.action === 'created');
    if (creationEvents.length !== allTasks.length) {
      throw new Error(`Timeline validation failed: expected ${allTasks.length} task creation events, found ${creationEvents.length}.`);
    }
    for (const event of activityDocs) {
      const task:any = taskById.get(String(event.taskId));
      if (!task) throw new Error('Timeline validation failed: activity references an unknown task.');
      if (event.createdAt.getTime() < new Date(task.createdAt).getTime()) {
        throw new Error(`Timeline validation failed: activity predates task ${task.taskNumber || task.title}.`);
      }
      if (event.action === 'created' && String(event.performedBy) !== String(task.createdBy)) {
        throw new Error(`Timeline validation failed: creation actor does not match creator for ${task.taskNumber || task.title}.`);
      }
    }
    for (const comment of insertedComments) {
      const task:any = taskById.get(String(comment.taskId));
      if (!task || comment.createdAt.getTime() < new Date(task.createdAt).getTime()) {
        throw new Error('Timeline validation failed: a comment predates its task or references a missing task.');
      }
    }

    await activities.insertMany(activityDocs, { ordered: true });
    await tasks.bulkWrite(
      allTasks.map((task:any) => ({
        updateOne: {
          filter: { _id: task._id },
          update: { $set: { updatedAt: latestActivityByTask.get(String(task._id)) || task.createdAt } },
        },
      })),
      { ordered: false },
    );

    type SeedNotificationType =
      | 'task_assigned'
      | 'task_reassigned'
      | 'task_updated'
      | 'task_status_changed'
      | 'user_mentioned'
      | 'task_deadline_reminder'
      | 'task_overdue'
      | 'milestone_deadline_reminder'
      | 'milestone_overdue';
    const notificationCount = 2400;
    const milestoneCandidates = milestoneDocs.filter((item) => item.status !== 'completed');
    const mentionComments = insertedComments.filter((item:any) => item.mentionedUserIds.length > 0);
    await notifications.insertMany(
      Array.from({ length: notificationCount }, (_, index) => {
        const isMilestone = index % 9 >= 7;
        const milestone = milestoneCandidates[index % milestoneCandidates.length];
        const comment = index % 9 === 4
          ? mentionComments[index % mentionComments.length]
          : null;
        const task = comment
          ? allTasks.find((item:any) => String(item._id) === String(comment.taskId))!
          : allTasks[int(0, allTasks.length - 1)];

        let type: SeedNotificationType;
        if (isMilestone) {
          type = milestone.status === 'overdue'
            ? 'milestone_overdue'
            : 'milestone_deadline_reminder';
        } else if (index % 9 === 5) {
          type = task.status !== 'done' && task.dueDate && task.dueDate.getTime() < NOW.getTime()
            ? 'task_overdue'
            : task.status === 'done' ? 'task_updated' : 'task_deadline_reminder';
        } else if (comment) {
          type = 'user_mentioned';
        } else if (!task.assigneeId) {
          type = pick(['task_updated', 'task_status_changed'] as const);
        } else {
          type = pick(['task_assigned', 'task_reassigned', 'task_updated', 'task_status_changed'] as const);
        }

        const isReminder = type.includes('reminder') || type.includes('overdue');
        const referencedCreatedAt = isMilestone
          ? new Date(milestone.createdAt)
          : new Date(comment?.createdAt || task.createdAt);
        const createdAt = dateBetweenDates(referencedCreatedAt);
        const recipientId = comment
          ? comment.mentionedUserIds[0]
          : (type === 'task_assigned' || type === 'task_reassigned') && task.assigneeId
            ? task.assigneeId
            : userIds[int(0, userIds.length - 1)];
        return {
          organizationId,
          recipientId,
          actorId: index % 9 === 0 ? null : userIds[int(0, userIds.length - 1)],
          taskId: isMilestone ? null : task._id,
          milestoneId: isMilestone ? milestone._id : null,
          commentId: comment?._id || null,
          type,
          message: isMilestone
            ? `${milestone.name} requires attention for ${projectDocs.find((project) => String(project._id) === String(milestone.projectId))?.name || 'the project'}.`
            : type === 'task_assigned'
              ? `You have been assigned: ${task.title}`
              : type === 'user_mentioned'
                ? `You were mentioned in a discussion about: ${task.title}`
                : `There is an update on: ${task.title}`,
          reminderKey: isReminder ? `${type}-${String(recipientId)}-${index}` : null,
          isRead: index % 4 === 0,
          readAt: index % 4 === 0 ? dateBetweenDates(createdAt) : null,
          createdAt,
          updatedAt: createdAt,
        };
      }),
      { ordered: true },
    );

    const inviteCount = 15;
    await invitations.insertMany(
      Array.from({ length: inviteCount }, (_, index) => {
        const inviteName = people[(index + 10) % people.length];
        const email = `candidate.${slugify(inviteName).replace(/-/g, '.')}@${EMAIL_DOMAIN}`;
        const createdAt = dateAgo(int(0, 45));
        return {
          organizationId,
          email,
          role: index % 4 === 0 ? 'admin' : 'member',
          tokenHash: createHash('sha256').update(randomBytes(32)).digest('hex'),
          invitedBy: adminId,
          expiresAt: new Date(createdAt.getTime() + int(7, 30) * DAY),
          status: 'pending',
          acceptedBy: null,
          acceptedAt: null,
          createdAt,
          updatedAt: dateBetweenDates(createdAt),
        };
      }),
      { ordered: true },
    );

    // Attachment metadata is not fabricated because storageKey must point to
    // an actual object/file for downloads and previews to work correctly.
    const totalTasks = insertedParents.length + insertedSubtasks.length;
    console.log('\nSeed completed successfully.');
    console.log(`Database: ${actualDbName}`);
    console.log(`Organization: ${ORGANIZATION_NAME}`);
    console.log(`Users: ${userDocs.length}`);
    console.log(`Organization members: ${userIds.length}`);
    console.log(`Projects: ${projectDocs.length}`);
    console.log(`Milestones: ${milestoneDocs.length}`);
    console.log(`Labels: ${labelDocs.length}`);
    console.log(`Tasks: ${totalTasks} (${insertedParents.length} parent tasks + ${insertedSubtasks.length} subtasks)`);
    console.log(`Comments: ${insertedComments.length}`);
    console.log(`Activities: ${activityDocs.length} (includes a creation event for every task)`);
    console.log(`Notifications: ${notificationCount}`);
    console.log(`Invitations: ${inviteCount}`);
    console.log('Attachments: 0 (real stored files are required)');
    console.log(`\nLogin email: ${adminEmail}`);
    console.log('Login password: value configured in SEED_ADMIN_PASSWORD');
  } catch (error) {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  } finally {
    await app?.close();
  }
}

void bootstrap();
