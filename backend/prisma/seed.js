import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

// Deterministic 64-dim pseudo-embedding for realistic seeded cosine similarity
function seededEmbedding(text, dims = 64) {
  const vec = new Array(dims).fill(0);
  const normalized = text.toLowerCase();
  for (let i = 0; i < normalized.length; i++) {
    const code = normalized.charCodeAt(i);
    const idx = (code * (i + 1)) % dims;
    vec[idx] += 1;
  }
  // Also boost semantic buckets for key HR topics
  const buckets = [
    ['payroll', 'salary', 'direct deposit', 'overtime', 'paycheck', 'bonus'],
    ['remote', 'wfh', 'hybrid', 'home office', 'stipend', 'vpn'],
    ['leave', 'pto', 'vacation', 'sick', 'parental', 'fmla', 'time off'],
    ['benefits', 'insurance', 'health', 'dental', '401k', 'enrollment'],
    ['harassment', 'conduct', 'compliance', 'ethics', 'safety', 'manager'],
    ['onboarding', 'laptop', 'badge', 'access', 'it', 'equipment'],
  ];
  buckets.forEach((keywords, bIdx) => {
    keywords.forEach((kw) => {
      if (normalized.includes(kw)) {
        vec[(bIdx * 9) % dims] += 5;
        vec[(bIdx * 9 + 1) % dims] += 3;
      }
    });
  });
  const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
  return vec.map((v) => Number((v / norm).toFixed(6)));
}

async function main() {
  console.log('Seeding WorkZen database...');

  // Clean existing data in dependency order
  await prisma.auditLog.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.knowledgeGap.deleteMany();
  await prisma.aIExecution.deleteMany();
  await prisma.approval.deleteMany();
  await prisma.ticketEmbedding.deleteMany();
  await prisma.ticketMessage.deleteMany();
  await prisma.ticket.deleteMany();
  await prisma.issueCluster.deleteMany();
  await prisma.policyChunk.deleteMany();
  await prisma.policy.deleteMany();
  await prisma.user.deleteMany();
  await prisma.department.deleteMany();
  await prisma.organization.deleteMany();

  const org = await prisma.organization.create({
    data: {
      name: 'ApexNova Technologies',
      slug: 'apexnova',
      industry: 'Enterprise Cloud & AI',
      plan: 'ENTERPRISE',
    },
  });

  const [engDept, hrDept, finDept, opsDept] = await Promise.all([
    prisma.department.create({
      data: {
        organizationId: org.id,
        name: 'Engineering',
        code: 'ENG',
        description: 'Product engineering, infrastructure, and platform teams',
        headEmail: 'eng-lead@apexnova.io',
      },
    }),
    prisma.department.create({
      data: {
        organizationId: org.id,
        name: 'People & HR',
        code: 'HR',
        description: 'People operations, talent, payroll, and workplace experience',
        headEmail: 'hr-lead@apexnova.io',
      },
    }),
    prisma.department.create({
      data: {
        organizationId: org.id,
        name: 'Finance & Payroll',
        code: 'FIN',
        description: 'Payroll processing, reimbursements, and benefits administration',
        headEmail: 'fin-lead@apexnova.io',
      },
    }),
    prisma.department.create({
      data: {
        organizationId: org.id,
        name: 'IT & Workplace Ops',
        code: 'OPS',
        description: 'Equipment provisioning, security access, and facilities',
        headEmail: 'ops-lead@apexnova.io',
      },
    }),
  ]);

  const passwordHash = await bcrypt.hash('WorkZen@2026', 10);

  const [employee1, employee2, employee3, hrUser, adminUser] = await Promise.all([
    prisma.user.create({
      data: {
        organizationId: org.id,
        departmentId: engDept.id,
        email: 'employee@workzen.ai',
        passwordHash,
        fullName: 'Cameron Williamson',
        role: 'EMPLOYEE',
        jobTitle: 'Senior Product Engineer',
        location: 'San Francisco, CA',
        avatarUrl: 'https://api.dicebear.com/9.x/avataaars/svg?seed=Cameron',
      },
    }),
    prisma.user.create({
      data: {
        organizationId: org.id,
        departmentId: engDept.id,
        email: 'savannah@workzen.ai',
        passwordHash,
        fullName: 'Savannah Nguyen',
        role: 'EMPLOYEE',
        jobTitle: 'Frontend Architect',
        location: 'Austin, TX',
        avatarUrl: 'https://api.dicebear.com/9.x/avataaars/svg?seed=Savannah',
      },
    }),
    prisma.user.create({
      data: {
        organizationId: org.id,
        departmentId: opsDept.id,
        email: 'marcus@workzen.ai',
        passwordHash,
        fullName: 'Marcus Vance',
        role: 'EMPLOYEE',
        jobTitle: 'Cloud Operations Specialist',
        location: 'Seattle, WA',
        avatarUrl: 'https://api.dicebear.com/9.x/avataaars/svg?seed=Marcus',
      },
    }),
    prisma.user.create({
      data: {
        organizationId: org.id,
        departmentId: hrDept.id,
        email: 'hr@workzen.ai',
        passwordHash,
        fullName: 'Elena Rostova',
        role: 'HR',
        jobTitle: 'Senior People Partner',
        location: 'New York, NY',
        avatarUrl: 'https://api.dicebear.com/9.x/avataaars/svg?seed=Elena',
      },
    }),
    prisma.user.create({
      data: {
        organizationId: org.id,
        departmentId: hrDept.id,
        email: 'admin@workzen.ai',
        passwordHash,
        fullName: 'David Chen',
        role: 'ADMIN',
        jobTitle: 'VP of People & Operations',
        location: 'San Francisco, CA',
        avatarUrl: 'https://api.dicebear.com/9.x/avataaars/svg?seed=David',
      },
    }),
  ]);

  // Policies & Chunks
  const policiesData = [
    {
      title: 'Hybrid & Remote Work Policy 2026',
      category: 'Remote Work',
      version: '2.4',
      summary: 'Guidelines for hybrid schedules, remote work stipends, and VPN security.',
      content:
        'Section 1: Hybrid Eligibility. Full-time employees in good standing may work remotely up to 3 days per week with manager approval. Section 2: Home Office Stipend. All remote and hybrid employees receive a one-time $1,000 ergonomic equipment stipend and $75/month internet reimbursement submitted via Expensify by the 25th of each month. Section 3: Core Collaboration Hours. Employees must be available between 10:00 AM and 3:00 PM in their home office timezone.',
    },
    {
      title: 'Payroll, Overtime & Direct Deposit Policy',
      category: 'Payroll',
      version: '3.1',
      summary: 'Bi-weekly payroll schedule, direct deposit changes, and overtime calculation.',
      content:
        'Section 1: Pay Cycle. Payroll is processed bi-weekly on Fridays. Changes to direct deposit routing must be submitted at least 5 business days before the next pay run via the Payroll Portal. Section 2: Overtime & On-Call Compensation. Non-exempt employees receive 1.5x base hourly rate for hours above 40/week. Exempt engineering on-call rotations qualify for a $350/week on-call stipend or 1 comp day per weekend rotation. Section 3: Missing Pay Discrepancies. Payroll discrepancies reported before Wednesday 5 PM are corrected via off-cycle ACH within 48 hours.',
    },
    {
      title: 'Annual Leave, PTO & Parental Leave Policy',
      category: 'Leave & PTO',
      version: '2.0',
      summary: 'Flexible PTO, sick leave, and 16-week paid parental leave guidelines.',
      content:
        'Section 1: Flexible PTO. Salaried employees enjoy flexible PTO; requests of 5+ consecutive days require 2 weeks advance notice in WorkZen. Section 2: Sick & Wellness Leave. Up to 10 paid sick/mental-health days per year with no doctor note required for absences under 3 days. Section 3: Parental Leave. Primary and secondary caregivers receive 16 weeks of 100% paid parental leave within 12 months of birth or adoption.',
    },
    {
      title: 'Health Benefits & 401(k) Enrollment Guide',
      category: 'Benefits',
      version: '4.0',
      summary: 'Medical, dental, vision coverage tiers and 4% 401(k) employer match.',
      content:
        'Section 1: Coverage Tiers. ApexNova covers 90% of employee medical/dental/vision premiums and 75% for dependents. Section 2: Qualifying Life Events. Marriage, birth, or loss of other coverage opens a 30-day Special Enrollment window. Section 3: 401(k) Match. Employer matches 100% of employee contributions up to 4% of eligible compensation with immediate vesting.',
    },
  ];

  for (const p of policiesData) {
    const policy = await prisma.policy.create({
      data: {
        organizationId: org.id,
        title: p.title,
        category: p.category,
        version: p.version,
        summary: p.summary,
        content: p.content,
        uploadedBy: adminUser.fullName,
      },
    });
    const sentences = p.content.split(/(?=Section \d+:)/g).filter(Boolean);
    for (let idx = 0; idx < sentences.length; idx++) {
      const chunkText = sentences[idx].trim();
      await prisma.policyChunk.create({
        data: {
          policyId: policy.id,
          chunkIndex: idx,
          content: chunkText,
          tokenCount: Math.ceil(chunkText.split(/\s+/).length * 1.3),
          embedding: seededEmbedding(chunkText),
        },
      });
    }
  }

  // Issue Clusters for WorkZen AI Issue Radar
  const [clusterPayroll, clusterStipend, clusterOnboarding] = await Promise.all([
    prisma.issueCluster.create({
      data: {
        organizationId: org.id,
        title: 'Q4 On-Call & Overtime Payroll Sync Delays',
        category: 'Payroll',
        severity: 'CRITICAL',
        ticketCount: 3,
        trendDelta: 68.4,
        rootCause:
          'PagerDuty on-call rotation logs are not automatically syncing to the bi-weekly ADP/Workday payroll export after the November timezone switch.',
        preventiveAction:
          'Enable automated PagerDuty-to-Payroll webhook validation 72 hours before each pay run and issue an FAQ memo to Engineering.',
        evidenceSummary:
          '3 engineering tickets in the last 7 days cite missing on-call stipends or delayed overtime adjustments.',
        status: 'ACTIVE',
      },
    }),
    prisma.issueCluster.create({
      data: {
        organizationId: org.id,
        title: 'Home Office Stipend Reimbursement Confusion',
        category: 'Remote Work',
        severity: 'HIGH',
        ticketCount: 2,
        trendDelta: 35.0,
        rootCause:
          'New remote hires are submitting monitor and desk receipts under Travel Expenses instead of the Wellness/WFH Stipend code, causing auto-rejections.',
        preventiveAction:
          'Update Expensify category labels and add an automated onboarding checklist reminder in Week 1.',
        evidenceSummary:
          '2 tickets from Austin & San Francisco teams reporting rejected ergonomic desk claims.',
        status: 'ACTIVE',
      },
    }),
    prisma.issueCluster.create({
      data: {
        organizationId: org.id,
        title: 'Okta SSO & VPN Provisioning Lag for New Transfers',
        category: 'IT & Access',
        severity: 'MEDIUM',
        ticketCount: 1,
        trendDelta: 12.5,
        rootCause:
          'Department transfer workflows do not automatically trigger Okta group re-provisioning for internal engineering moves.',
        preventiveAction:
          'Connect WorkZen department change events to IT Ops Okta provisioning queue.',
        evidenceSummary: '1 high-priority access request delayed 48+ hours.',
        status: 'MONITORING',
      },
    }),
  ]);

  // Seed Tickets
  const t1 = await prisma.ticket.create({
    data: {
      organizationId: org.id,
      departmentId: finDept.id,
      requesterId: employee1.id,
      assigneeId: hrUser.id,
      ticketNumber: 'WZ-1041',
      title: 'Missing On-Call Stipend on November Bi-Weekly Paycheck',
      description:
        'Hi HR team, I completed a 7-day primary on-call rotation for the Platform team from Nov 4–11, but the $350 on-call stipend is missing from my latest paycheck. Can you please check and process an off-cycle adjustment?',
      category: 'Payroll',
      intent: 'PAYROLL_DISCREPANCY',
      status: 'AWAITING_APPROVAL',
      priority: 'HIGH',
      aiConfidence: 0.94,
      aiSummary:
        'Employee reports missing $350 engineering on-call stipend for Nov 4–11 rotation. Matches Payroll Policy Section 2 & 3 (48h off-cycle ACH).',
      aiSuggestedReply:
        'Hi Cameron, thank you for flagging this. Per our Payroll & Overtime Policy (Section 2 & 3), exempt engineering on-call rotations qualify for a $350/week stipend, and discrepancies reported before Wednesday 5 PM are resolved via off-cycle ACH within 48 hours. I have verified your rotation log and queued the $350 adjustment for this week’s off-cycle run.',
      issueClusterId: clusterPayroll.id,
      estimatedMinutesSaved: 35,
    },
  });

  const t2 = await prisma.ticket.create({
    data: {
      organizationId: org.id,
      departmentId: finDept.id,
      requesterId: employee2.id,
      assigneeId: hrUser.id,
      ticketNumber: 'WZ-1042',
      title: 'On-Call Rotation Compensation Not Reflected in Payslip',
      description:
        'My recent weekend on-call shift for Frontend Infra is not showing up in my payslip breakdown. Is there a delay with the PagerDuty payroll export?',
      category: 'Payroll',
      intent: 'PAYROLL_DISCREPANCY',
      status: 'DUPLICATE',
      priority: 'HIGH',
      aiConfidence: 0.91,
      isDuplicate: true,
      duplicateOfId: t1.id,
      duplicateScore: 0.89,
      aiSummary:
        'Semantic duplicate of WZ-1041 (89% similarity). Same root cause: PagerDuty-to-payroll export sync lag.',
      aiSuggestedReply:
        'Hi Savannah, we identified that this is linked to an active payroll sync issue (WZ-1041) affecting November on-call rotations. Finance is batch-processing all affected stipends via off-cycle ACH within 48 hours.',
      issueClusterId: clusterPayroll.id,
      estimatedMinutesSaved: 25,
    },
  });

  const t3 = await prisma.ticket.create({
    data: {
      organizationId: org.id,
      departmentId: hrDept.id,
      requesterId: employee3.id,
      assigneeId: hrUser.id,
      ticketNumber: 'WZ-1043',
      title: 'Home Office Ergonomic Desk Reimbursement Rejected',
      description:
        'I submitted a $640 receipt for an ergonomic standing desk under my $1,000 remote stipend, but Expensify auto-rejected it. How should I re-submit?',
      category: 'Remote Work',
      intent: 'STIPEND_REIMBURSEMENT',
      status: 'IN_REVIEW',
      priority: 'MEDIUM',
      aiConfidence: 0.92,
      aiSummary:
        'Remote employee had $640 standing desk claim auto-rejected due to expense code mismatch.',
      aiSuggestedReply:
        'Hi Marcus, under the Hybrid & Remote Work Policy (Section 2), your $640 ergonomic desk qualifies under the $1,000 one-time Home Office Stipend. Please re-submit in Expensify using category code "WFH-EQUIP-2026" before the 25th of the month.',
      issueClusterId: clusterStipend.id,
      estimatedMinutesSaved: 20,
    },
  });

  const t4 = await prisma.ticket.create({
    data: {
      organizationId: org.id,
      departmentId: hrDept.id,
      requesterId: employee1.id,
      assigneeId: hrUser.id,
      ticketNumber: 'WZ-1044',
      title: 'Parental Leave Planning & 16-Week Split Schedule Question',
      description:
        'We are expecting our first child in March. Can I split my 16-week paid parental leave into two 8-week blocks within the first 12 months?',
      category: 'Leave & PTO',
      intent: 'LEAVE_INQUIRY',
      status: 'OPEN',
      priority: 'MEDIUM',
      aiConfidence: 0.88,
      aiSummary:
        'Employee asking about splitting 16-week paid parental leave into two blocks.',
      aiSuggestedReply:
        'Congratulations Cameron! Per our Annual Leave & Parental Leave Policy (Section 3), you receive 16 weeks of 100% paid parental leave within 12 months of birth. Intermittent or split blocks can be arranged with your manager and People Partner—I have attached the Parental Leave Planning form to get started.',
      estimatedMinutesSaved: 30,
    },
  });

  const t5 = await prisma.ticket.create({
    data: {
      organizationId: org.id,
      departmentId: opsDept.id,
      requesterId: employee2.id,
      assigneeId: hrUser.id,
      ticketNumber: 'WZ-1045',
      title: 'Okta Staging Access Missing After Team Transfer',
      description:
        'Since transferring to the Core Platform group on Monday, my Okta dashboard still shows my old permissions and I cannot access staging.',
      category: 'IT & Access',
      intent: 'ACCESS_PROVISIONING',
      status: 'RESOLVED',
      priority: 'HIGH',
      aiConfidence: 0.95,
      aiSummary: 'Post-transfer Okta group sync issue resolved by IT Ops.',
      aiSuggestedReply:
        'Your Okta groups have been resynced to Core Platform Engineering. Please refresh your SSO session.',
      issueClusterId: clusterOnboarding.id,
      resolvedAt: new Date(Date.now() - 1000 * 60 * 60 * 18),
      estimatedMinutesSaved: 25,
    },
  });

  // Embeddings for all seeded tickets
  for (const t of [t1, t2, t3, t4, t5]) {
    await prisma.ticketEmbedding.create({
      data: {
        ticketId: t.id,
        model: 'text-embedding-004',
        dimensions: 64,
        vector: seededEmbedding(`${t.title} ${t.description}`),
      },
    });
  }

  // Messages
  await prisma.ticketMessage.createMany({
    data: [
      {
        ticketId: t1.id,
        senderId: employee1.id,
        senderRole: 'EMPLOYEE',
        content: t1.description,
      },
      {
        ticketId: t1.id,
        senderRole: 'AI_COPILOT',
        content:
          'Smart Triage classified this as Payroll (HIGH priority, 94% confidence) and matched Payroll Policy Sections 2 & 3. Drafted off-cycle ACH resolution for HR approval.',
        citations: [
          { policy: 'Payroll, Overtime & Direct Deposit Policy', section: 'Section 2 & 3' },
        ],
      },
      {
        ticketId: t3.id,
        senderId: employee3.id,
        senderRole: 'EMPLOYEE',
        content: t3.description,
      },
      {
        ticketId: t5.id,
        senderId: employee2.id,
        senderRole: 'EMPLOYEE',
        content: t5.description,
      },
      {
        ticketId: t5.id,
        senderId: hrUser.id,
        senderRole: 'HR',
        content:
          'Your Okta groups have been resynced to Core Platform Engineering. Please refresh your SSO session and let us know if you need anything else!',
      },
    ],
  });

  // Pending Human Approval for t1
  await prisma.approval.create({
    data: {
      ticketId: t1.id,
      proposedAction: 'Approve $350 off-cycle ACH payroll adjustment for Cameron Williamson',
      proposedReply: t1.aiSuggestedReply,
      policyReferences: [
        { title: 'Payroll, Overtime & Direct Deposit Policy', section: 'Section 2 & 3' },
      ],
      status: 'PENDING',
    },
  });

  // AI Executions (Decision Timeline)
  await prisma.aIExecution.createMany({
    data: [
      {
        ticketId: t1.id,
        workflowName: 'TicketResolutionGraph',
        stepName: 'SmartTriageNode',
        provider: 'gemini',
        model: 'gemini-2.5-flash-lite',
        status: 'SUCCESS',
        latencyMs: 312,
        inputSummary: 'Classify category, priority, department, and intent',
        outputData: { category: 'Payroll', priority: 'HIGH', intent: 'PAYROLL_DISCREPANCY' },
      },
      {
        ticketId: t1.id,
        workflowName: 'TicketResolutionGraph',
        stepName: 'SemanticDuplicateNode',
        provider: 'gemini',
        model: 'text-embedding-004',
        status: 'SUCCESS',
        latencyMs: 145,
        inputSummary: 'pgvector cosine similarity scan across active tickets',
        outputData: { isDuplicate: false, highestSimilarity: 0.41 },
      },
      {
        ticketId: t1.id,
        workflowName: 'TicketResolutionGraph',
        stepName: 'PolicyRAGNode',
        provider: 'gemini',
        model: 'gemini-2.5-flash-lite',
        status: 'SUCCESS',
        latencyMs: 420,
        inputSummary: 'Retrieve relevant HR policy chunks',
        citations: [
          { policy: 'Payroll, Overtime & Direct Deposit Policy', score: 0.93 },
        ],
      },
      {
        ticketId: t1.id,
        workflowName: 'TicketResolutionGraph',
        stepName: 'HumanApprovalGate',
        provider: 'langgraph',
        model: 'human-in-the-loop',
        status: 'SUCCESS',
        latencyMs: 18,
        inputSummary: 'Paused for HR approval on payroll adjustment',
        outputData: { approvalStatus: 'PENDING' },
      },
    ],
  });

  // Knowledge Gaps
  await prisma.knowledgeGap.createMany({
    data: [
      {
        organizationId: org.id,
        topic: 'AI Tooling & Cursor/Copilot Reimbursement',
        sampleQuestion: 'Can I expense a personal AI coding assistant subscription under the learning budget?',
        askCount: 14,
        avgConfidence: 0.28,
        status: 'OPEN',
      },
      {
        organizationId: org.id,
        topic: 'International Work-From-Anywhere (30-Day Rule)',
        sampleQuestion: 'What tax and visa approvals are needed to work remotely from Europe for 3 weeks?',
        askCount: 9,
        avgConfidence: 0.34,
        status: 'OPEN',
      },
      {
        organizationId: org.id,
        topic: 'EV Charging & Commuter Pre-Tax Benefit',
        sampleQuestion: 'Does the commuter benefit cover home EV charging or only public transit?',
        askCount: 6,
        avgConfidence: 0.39,
        status: 'POLICY_DRAFTED',
      },
    ],
  });

  // Notifications
  await prisma.notification.createMany({
    data: [
      {
        organizationId: org.id,
        userId: hrUser.id,
        title: 'Proactive Radar Alert: +68% Spike in Payroll Tickets',
        message: '3 related tickets detected around Q4 On-Call & Overtime Payroll Sync Delays.',
        type: 'AI_RADAR',
        link: '/hr/radar',
      },
      {
        organizationId: org.id,
        userId: hrUser.id,
        title: 'Approval Required: WZ-1041',
        message: 'AI Resolution Copilot drafted a $350 off-cycle payroll adjustment.',
        type: 'APPROVAL',
        link: '/hr/workspace',
      },
      {
        organizationId: org.id,
        userId: employee1.id,
        title: 'Ticket WZ-1041 Update',
        message: 'Your payroll inquiry is awaiting final HR approval.',
        type: 'INFO',
        link: '/employee',
      },
    ],
  });

  // Audit Logs
  await prisma.auditLog.createMany({
    data: [
      {
        organizationId: org.id,
        userId: adminUser.id,
        action: 'POLICY_PUBLISHED',
        resource: 'Policy',
        details: { title: 'Hybrid & Remote Work Policy 2026', version: '2.4' },
      },
      {
        organizationId: org.id,
        userId: hrUser.id,
        action: 'TICKET_RESOLVED',
        resource: 'Ticket',
        resourceId: t5.id,
        details: { ticketNumber: 'WZ-1045' },
      },
    ],
  });

  console.log('WorkZen seed completed successfully!');
  console.log('Demo Accounts (Password: WorkZen@2026):');
  console.log('  Employee: employee@workzen.ai');
  console.log('  HR:       hr@workzen.ai');
  console.log('  Admin:    admin@workzen.ai');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
