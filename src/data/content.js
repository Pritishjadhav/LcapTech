/**
 * Central content & configuration store for LCAPTECH.
 * Edit text, lists, navigation links, and contact details here without touching components.
 */

export const SITE_INFO = {
  name: 'LCAPTECH',
  tagline: 'Low-Code. Real Impact.',
  location: 'Pune, India',
  email: 'info@lcaptech.com',
  phoneDisplay: '+91 7507774878',
  phoneHref: 'tel:+917507774878',
  address: 'Office no 237, The Capital, Pune Solapur Road, Hadapsar, Pune 411013',
  officeCoordinates: {
    lat: 18.50326,
    lng: 73.9252228,
  },
  responseTime: 'Within 24 hours',
  mapEmbedUrl:
    'https://www.google.com/maps/embed?origin=mfe&pb=!1m12!1m8!1m3!1d3783.5669440453312!2d73.9252228!3d18.50326!3m2!1i1024!2i768!4f13.1!2m1!1s18.50326,73.9252228!6i17',
  mapExternalUrl: 'https://www.google.com/maps/search/?api=1&query=18.50326,73.9252228',
  mapDirectionsUrl: 'https://www.google.com/maps/dir/?api=1&destination=18.50326,73.9252228',
};

export const NAV_LINKS = [
  { label: 'Services', href: '#services', id: 'services' },
  { label: 'Power BI', href: '#powerbi', id: 'powerbi' },
  { label: 'Mendix', href: '#mendix', id: 'mendix' },
  { label: 'Cyber Security', href: '#cyber-security', id: 'cyber-security' },
  { label: 'Enterprise AI', href: '#enterprise-ai', id: 'enterprise-ai' },
  { label: 'Industries', href: '#industries', id: 'industries' },
  { label: 'Customers', href: '#customers', id: 'customers' },
  { label: 'About', href: '#about', id: 'about' },
  { label: 'Process', href: '#process', id: 'process' },
  { label: 'Contact', href: '#contact', id: 'contact' },
];

export const SOLUTIONS_DROPDOWN_LINKS = [
  {
    label: 'Services Overview',
    description: 'Data, Analytics & Low-Code Delivery',
    href: '#services',
    id: 'services',
  },
  {
    label: 'Power BI & Fabric',
    description: 'Governed BI, OneLake & Direct Lake',
    href: '#powerbi',
    id: 'powerbi',
  },
  {
    label: 'Mendix Platform',
    description: 'Enterprise low-code & modernisation',
    href: '#mendix',
    id: 'mendix',
  },
  {
    label: 'Cyber Security',
    description: 'Cyber safety, ISO 27001 & DPDP readiness',
    href: '#cyber-security',
    id: 'cyber-security',
  },
  {
    label: 'Enterprise AI',
    description: '11-layer governed AI orchestration',
    href: '#enterprise-ai',
    id: 'enterprise-ai',
  },
];

export const HERO_CONTENT = {
  eyebrow: 'LOW-CODE. REAL IMPACT. • ONE ACCOUNTABLE PARTNER',
  headingLine1: 'Data. Security. AI.',
  headingLine2: 'Three ways we help growing enterprises',
  headingLine3: 'move faster — safely.',
  description:
    'LCAPTECH delivers governed analytics, low-code enterprise applications, cyber safety, audit readiness and intelligent AI orchestration through one accountable technology partner.',
  primaryCta: { label: 'Start Your Project', href: '#contact' },
  secondaryCta: { label: 'Explore Our Services', href: '#offerings' },
  trustPoints: ['Free discovery call', 'No obligation', 'Reply within 24 hours'],
  ecosystem: {
    coreLabel: 'LCAPTECH',
    coreSub: 'Connected Intelligence',
    modules: [
      {
        id: 'power-platform',
        name: 'Power Platform',
        role: 'Rapid enterprise apps & governed workflows',
        icon: 'Layers',
      },
      {
        id: 'power-bi',
        name: 'Power BI',
        role: 'Executive semantic models & decision intelligence',
        icon: 'BarChart3',
      },
      {
        id: 'microsoft-fabric',
        name: 'Microsoft Fabric',
        role: 'Unified OneLake data engineering & analytics',
        icon: 'Database',
      },
      {
        id: 'mendix',
        name: 'Mendix',
        role: 'Mission-critical multi-user enterprise apps',
        icon: 'Boxes',
      },
      {
        id: 'agentic-ai',
        name: 'Agentic AI',
        role: 'Autonomous agents augmenting business workflows',
        icon: 'Bot',
      },
    ],
  },
  capabilities: [
    {
      number: '01',
      title: 'Data, Analytics & Low-Code Delivery',
      href: '#services',
      icon: 'BarChart3',
    },
    {
      number: '02',
      title: 'Cyber Safety & Audit-Readiness',
      href: '#cyber-security',
      icon: 'ShieldCheck',
    },
    {
      number: '03',
      title: 'Enterprise AI Orchestration Platform',
      href: '#enterprise-ai',
      icon: 'Bot',
    },
  ],
};

export const CORE_OFFERINGS_CONTENT = {
  eyebrow: 'OUR THREE CORE OFFERINGS',
  heading: 'One Accountable Partner Across Data, Security & AI.',
  subtitle:
    'Built with engineering rigour so growing enterprises can modernise operations, strengthen security, and scale AI responsibly.',
  items: [
    {
      id: 'data-low-code',
      number: '01',
      accent: 'blue',
      icon: 'BarChart3',
      title: 'Data, Analytics & Low-Code Delivery',
      description:
        'Power BI, Microsoft Fabric, Mendix, Power Apps & Power Automate — governed, high-performance analytics and enterprise apps built fast.',
      highlights: ['Power BI & Fabric', 'Power Apps & Automate', 'Mendix & Integration'],
      href: '#services',
      ctaLabel: 'Learn More',
    },
    {
      id: 'cyber-safety',
      number: '02',
      accent: 'amber',
      icon: 'ShieldCheck',
      title: 'Cyber Safety & Audit-Readiness',
      description:
        'For businesses up to 1,000 employees or endpoints. Find the IT gaps that lead to breaches, fix them at ground level, and walk into your audit prepared.',
      highlights: ['ISO/IEC 27001 Readiness', 'DPDP Act Readiness', 'CISM-Led Advisory'],
      href: '#cyber-security',
      ctaLabel: 'Learn More',
    },
    {
      id: 'enterprise-ai',
      number: '03',
      accent: 'purple',
      icon: 'Bot',
      title: 'Enterprise AI Orchestration Platform',
      description:
        'An intelligent, secure and cost-efficient AI ecosystem on a scalable 11-layer architecture — copilots, agents and workflows with governance built in.',
      highlights: ['11-Layer Architecture', 'Token Cost Optimisation', 'Centralised Governance'],
      href: '#enterprise-ai',
      ctaLabel: 'Learn More',
    },
  ],
};

export const STATS_CONTENT = {
  eyebrow: 'THE LCAPTECH ADVANTAGE',
  headingLine1: 'Engineered for Impact.',
  headingLine2: 'Designed for Scale.',
  description:
    'Accelerating digital transformation through intelligent applications, connected data, and enterprise automation.',
  modules: [
    {
      id: 'accelerated-delivery',
      number: '01',
      tag: 'Speed to Production',
      title: 'Accelerated Delivery',
      highlight: 'Weeks, Not Months',
      description:
        'Ship production-ready business applications dramatically faster through visual low-code engineering, reusable accelerators, and iterative agile releases.',
    },
    {
      id: 'cost-efficiency',
      number: '02',
      tag: 'Lean Architecture',
      title: 'Cost Efficiency',
      highlight: 'Lower Operational Overhead',
      description:
        'Reduce development complexity, eliminate heavy custom-code maintenance, and achieve predictable delivery economics across every release cycle.',
    },
    {
      id: 'agentic-ai',
      number: '03',
      tag: 'Intelligent Automation',
      title: 'Agentic AI',
      highlight: 'Augmented Decisions',
      description:
        'Orchestrate autonomous AI agents and event-driven workflows that connect directly to enterprise systems and remove manual bottlenecks.',
    },
    {
      id: 'built-to-scale',
      number: '04',
      tag: 'Enterprise Architecture',
      title: 'Built to Scale',
      highlight: 'Governed & Adaptable',
      description:
        'Modular cloud-ready solutions built with enterprise security, row-level governance, and multi-system extensibility as your organisation grows.',
    },
  ],
};

export const TECH_STRIP_CONTENT = {
  eyebrow: 'OUR TECHNOLOGY ECOSYSTEM',
  headingLine1: 'Powerful Platforms.',
  headingLine2: 'Limitless Possibilities.',
  description:
    'Connecting industry-leading technologies to build intelligent applications, transform enterprise data, and automate complex business operations.',
  capabilities: [
    'Enterprise Application Development',
    'Connected Data & Analytics',
    'Intelligent Process Automation',
    'Scalable Digital Transformation',
  ],
  cta: { label: 'Explore Our Capabilities', href: '#services' },
  platforms: [
    {
      id: 'power-platform',
      name: 'Microsoft Power Platform',
      shortName: 'Power Platform',
      description: 'Connected business applications and automation.',
      href: '#services',
    },
    {
      id: 'power-bi',
      name: 'Microsoft Power BI',
      shortName: 'Power BI',
      description: 'Advanced business intelligence and interactive analytics.',
      href: '#powerbi',
    },
    {
      id: 'microsoft-fabric',
      name: 'Microsoft Fabric',
      shortName: 'Microsoft Fabric',
      description: 'Unified enterprise data and analytics infrastructure.',
      href: '#powerbi',
    },
    {
      id: 'mendix',
      name: 'Mendix',
      shortName: 'Mendix',
      description: 'Enterprise-grade low-code application development.',
      href: '#mendix',
    },
    {
      id: 'power-automate',
      name: 'Microsoft Power Automate',
      shortName: 'Power Automate',
      description: 'Intelligent workflow and process automation.',
      href: '#services',
    },
    {
      id: 'power-apps',
      name: 'Microsoft Power Apps',
      shortName: 'Power Apps',
      description: 'Custom business applications built with low-code technology.',
      href: '#services',
    },
  ],
};

export const SERVICES_CONTENT = {
  eyebrow: 'Offering 01 · Data, Analytics & Low-Code Delivery',
  headingLine1: 'From Raw Data',
  headingLine2: 'to Real Decisions.',
  heading: 'From Raw Data to Real Decisions.',
  subtitle:
    'We pair deep technical rigour — star-schema design, Direct Lake performance tuning, reconciliation-by-construction — with data science, AI, and low-code delivery.',
  ctaLabel: 'Explore Our Services',
  items: [
    {
      id: 'power-bi',
      title: 'Power BI & Analytics',
      icon: 'BarChart3',
      description:
        'Executive dashboards and governed enterprise reporting built on clean semantic models and high-performance DAX.',
      bullets: [
        'Executive dashboards and reports',
        'Advanced DAX and Power Query ETL',
        'Drillthrough and semantic modelling',
        'Row-level security and governance',
        'Performance optimisation and automatic refresh',
      ],
    },
    {
      id: 'microsoft-fabric',
      title: 'Microsoft Fabric',
      icon: 'Database',
      description:
        'Unified enterprise data platform on OneLake combining Lakehouse, Warehouse, Direct Lake, and real-time analytics.',
      bullets: [
        'OneLake architecture',
        'Lakehouse and Warehouse',
        'Direct Lake semantic models',
        'Dataflows Gen2 and pipelines',
        'Real-time analytics and workspace administration',
      ],
    },
    {
      id: 'data-modelling-performance',
      title: 'Data Modelling & Performance Engineering',
      icon: 'Cpu',
      description:
        'Reconciliation-by-construction and deep performance diagnostics so business metrics remain fast and trustworthy.',
      bullets: [
        'Star-schema design and SQL',
        'View-level business logic',
        'Data reconciliation',
        'DirectQuery optimisation',
        'DAX Studio performance tracing',
        'Materialised dimensions',
      ],
    },
    {
      id: 'power-apps',
      title: 'Power Apps & Power Automate',
      icon: 'Smartphone',
      description:
        'Custom canvas, model-driven, and mobile apps paired with automated workflows, reconciliation checks, and alerts.',
      bullets: [
        'Canvas, model-driven and mobile applications',
        'Approval, inspection and data-entry applications',
        'Workflow automation and notifications',
        'Microsoft 365 and third-party integrations',
        'Automated reconciliation, health checks and alerts',
      ],
    },
    {
      id: 'mendix',
      title: 'Mendix Development',
      icon: 'Layers',
      description:
        'Enterprise-grade low-code applications for complex business logic, legacy modernisation, and cloud scaling.',
      bullets: [
        'Enterprise low-code applications',
        'Complex business logic and workflows',
        'Legacy system modernisation',
        'CI/CD, DevOps and cloud scaling',
      ],
    },
    {
      id: 'integration-migration',
      title: 'Integration & Migration',
      icon: 'Link2',
      description:
        'Connect ERP, CRM, and cloud platforms so data and workflows move reliably across your enterprise.',
      bullets: [
        'SAP, Oracle and Salesforce',
        'Dynamics 365 and REST APIs',
        'Azure data and cloud services',
        'Data migration and modernisation',
      ],
    },
    {
      id: 'agentic-ai',
      title: 'Agentic AI, Data Science & Copilot',
      icon: 'Bot',
      description:
        'Governed AI agents, Fabric Data Agents, Copilot Studio skills, and predictive machine learning pipelines.',
      bullets: [
        'Fabric Data Agents & Copilot Studio',
        'AI agent development & LLM integration',
        'Prompt engineering, RAG & knowledge management',
        'Predictive modelling and machine learning',
        'AI monitoring and governance',
      ],
    },
    {
      id: 'ui-ux-design',
      title: 'UI/UX, Web & Graphic Design',
      icon: 'Palette',
      description:
        'Modern digital interfaces, responsive web experiences, and design systems built for clarity and adoption.',
      bullets: [
        'UI/UX Design & Prototyping',
        'Website Design & Development',
        'Responsive Web & Mobile Interfaces',
        'Brand Identity & Design Systems',
      ],
    },
  ],
};

export const POWERBI_FABRIC_CONTENT = {
  eyebrow: 'Power BI & Microsoft Fabric',
  headingLine1: 'From Raw Data.',
  headingLine2: 'To Real Intelligence.',
  heading: 'From Raw Data. To Real Intelligence.',
  description:
    'We transform fragmented enterprise data into connected, governed, and actionable intelligence through Microsoft Power BI and Microsoft Fabric.',
  cta: { label: 'Talk to a Data Expert', href: '#contact' },
};

export const MENDIX_CONTENT = {
  eyebrow: 'Mendix Platform',
  heading: 'Build Smarter. Scale Faster.',
  description:
    'Build secure, scalable enterprise applications with Mendix — from development and integration to cloud deployment.',
  cards: [
    {
      icon: 'Building2',
      title: 'Enterprise App Development',
      description:
        'Scalable business applications with advanced domain models and workflows.',
    },
    {
      icon: 'RefreshCw',
      title: 'Legacy Modernisation',
      description:
        'Transform outdated systems into modern, cloud-ready applications.',
    },
    {
      icon: 'Plug',
      title: 'System Integration',
      description:
        'Seamlessly connect SAP, Salesforce, Dynamics 365, and enterprise APIs.',
    },
    {
      icon: 'Cloud',
      title: 'Cloud Deployment',
      description:
        'Deploy across Mendix Cloud, Azure, AWS, and on-premise environments.',
    },
    {
      icon: 'Smartphone',
      title: 'Mobile & Web Apps',
      description:
        'Build responsive web and native mobile applications from a unified model.',
    },
    {
      icon: 'ShieldCheck',
      title: 'Security & Governance',
      description:
        'Enterprise-grade access control, audit trails, and secure architecture.',
    },
  ],
};

export const INDUSTRIES_CONTENT = {
  eyebrow: 'Industries We Serve',
  headingLine1: 'Different Industries.',
  headingLine2: 'One Digital Vision.',
  heading: 'Different Industries. One Digital Vision.',
  subtitle:
    'Industry-specific applications, intelligent analytics, and automation designed around real business challenges.',
  items: [
    {
      id: 'manufacturing',
      icon: 'Factory',
      title: 'Manufacturing',
      description: 'Smart production, quality management, and operational visibility.',
      solutions: [
        'Digital inspection applications',
        'Production dashboards',
        'Quality workflow automation',
      ],
    },
    {
      id: 'banking-finance',
      icon: 'Landmark',
      title: 'Banking & Finance',
      description: 'Secure financial operations and governed business processes.',
      solutions: [
        'Regulatory reporting',
        'Digital loan onboarding',
        'Audit and compliance workflows',
      ],
    },
    {
      id: 'retail-fmcg',
      icon: 'ShoppingBag',
      title: 'Retail & FMCG',
      description: 'Connected retail operations and actionable business intelligence.',
      solutions: [
        'Inventory visibility',
        'Distributor portals',
        'Store performance analytics',
      ],
    },
    {
      id: 'healthcare-pharma',
      icon: 'HeartPulse',
      title: 'Healthcare & Pharma',
      description: 'Connected healthcare workflows and efficient operational management.',
      solutions: [
        'Patient workflow applications',
        'Laboratory tracking',
        'Supply analytics',
      ],
    },
    {
      id: 'logistics-supply-chain',
      icon: 'Truck',
      title: 'Logistics & Supply Chain',
      description: 'Intelligent logistics and connected supply chain operations.',
      solutions: [
        'Fleet dispatch applications',
        'SLA monitoring',
        'Warehouse dashboards',
      ],
    },
    {
      id: 'education-public-sector',
      icon: 'GraduationCap',
      title: 'Education & Public Sector',
      description: 'Accessible digital services and streamlined administrative operations.',
      solutions: [
        'Digital admissions',
        'Citizen and student portals',
        'Grant management systems',
      ],
    },
  ],
};

export const CYBER_SECURITY_CONTENT = {
  eyebrow: 'Offering 02 · Cyber Safety & Audit-Readiness',
  headingLine1: 'Fix First.',
  headingLine2: 'Then Certify.',
  description:
    'Practical cybersecurity and audit-readiness services for growing businesses with up to 1,000 employees or endpoints.',
  whyTitle: 'Why Cyber Safety Matters',
  risks: [
    {
      number: '01',
      title: 'Automated Cyberattacks',
      description:
        'Automated tools continuously scan the internet for weak passwords, exposed ports, and unpatched systems regardless of company size.',
    },
    {
      number: '02',
      title: 'Phishing & Ransomware Risks',
      description:
        'A single deceptive email or compromised credential can disrupt operations and lock critical business files.',
    },
    {
      number: '03',
      title: 'Data Protection & Downtime',
      description:
        'Uncontrolled gaps put customer and business data at risk, leading to costly downtime, missed orders, and regulatory exposure.',
    },
  ],
  standardsTitle: 'Standards & Security Coverage',
  standards: [
    {
      title: 'ISO/IEC 27001 Readiness',
      description: 'Structured preparation for information security management controls.',
    },
    {
      title: 'DPDP Act Readiness',
      description: 'Digital Personal Data Protection safeguards, breach reporting, and data handling.',
    },
    {
      title: 'IT Security Best Practices',
      description:
        'Access management, device security & patch management, backup & recovery readiness, email security, and staff cybersecurity awareness.',
    },
  ],
  processTitle: 'Four-Step Security Process',
  steps: [
    {
      number: '01',
      title: 'Gap Assessment',
      description: 'Review IT setup, people, and processes against a structured framework.',
    },
    {
      number: '02',
      title: 'Prioritised Fix Plan',
      description: 'Tailored action plan ranked by risk and practical business impact.',
    },
    {
      number: '03',
      title: 'Guided Implementation',
      description: 'Your team or IT vendor applies fixes while we guide and verify.',
    },
    {
      number: '04',
      title: 'Audit-Readiness Check',
      description: 'Controls, evidence, and documentation reviewed ahead of the formal audit.',
    },
  ],
  deliverablesTitle: 'What Customers Receive',
  deliverables: [
    {
      title: 'Risk-Rated Security Gap Report',
      description: 'Findings prioritised High, Medium, and Low with clear business impact.',
    },
    {
      title: 'Practical Action Plan',
      description: 'What to fix, who owns it, and in what sequence.',
    },
    {
      title: 'Audit Evidence Checklist',
      description: 'Exact artefacts and control evidence auditors look for, tracked to completion.',
    },
    {
      title: 'Staff Awareness Session',
      description: 'Practical training to spot phishing, social engineering, and payment fraud.',
    },
  ],
  advisorNote:
    'Led by a CISM-certified advisor with 15+ years of experience across IT operations, infrastructure, cybersecurity and governance, risk & compliance (GRC).',
  certificationDisclaimer:
    'LCAPTECH provides practical audit-readiness support; formal ISO certification is issued independently by an accredited certification body.',
  cta: {
    label: 'Book a Free Security Gap Discussion',
    href: '#contact',
  },
};

export const ENTERPRISE_AI_CONTENT = {
  eyebrow: 'Offering 03 · Enterprise AI Orchestration Platform',
  headingLine1: 'Smarter AI. Greater Value.',
  headingLine2: 'Lower Token Cost.',
  description:
    'A scalable, governed enterprise AI ecosystem designed to improve engineering, operations and business workflows while optimising AI costs.',
  useCasesTitle: 'Key AI Use Cases',
  useCases: [
    {
      id: 'engineering-copilot',
      icon: 'Cpu',
      title: 'Engineering Copilot',
      description: 'Answers grounded in technical specifications, designs and procedures.',
    },
    {
      id: 'defect-investigation',
      icon: 'SearchCheck',
      title: 'Defect Investigation Assistant',
      description: 'Faster root-cause analysis across engineering and operational data sources.',
    },
    {
      id: 'predictive-maintenance',
      icon: 'Activity',
      title: 'Predictive Maintenance',
      description: 'Anticipate equipment issues and anomalies before unplanned downtime.',
    },
    {
      id: 'analytics-copilot',
      icon: 'BarChart3',
      title: 'Analytics Copilot',
      description: 'Natural-language access to governed business data and semantic models.',
    },
    {
      id: 'customer-support',
      icon: 'Headset',
      title: 'Customer Support Assistant',
      description: 'Faster and more consistent responses for customer and internal support teams.',
    },
    {
      id: 'documentation-assistant',
      icon: 'FileText',
      title: 'Documentation Assistant',
      description: 'Create, search and maintain technical and operational content cleanly.',
    },
  ],
  benefitsTitle: 'Platform Design Objectives',
  benefitsNote:
    'Designed to support measurable efficiency gains across governed enterprise deployments; actual outcomes vary by scope and data readiness.',
  benefits: [
    'Lower AI token costs',
    'Higher productivity',
    'Faster issue resolution',
    'Enterprise readiness',
    'Centralised governance',
    'Reusable AI agents and workflows',
  ],
  architectureTitle: '11-Layer Governed AI Architecture',
  architectureSubtitle:
    'Select any layer to inspect its role in the enterprise AI orchestration stack.',
  layers: [
    {
      code: 'L1',
      component: 'Business Applications',
      purpose: 'Enterprise copilots',
      detail: 'Role-specific copilots for engineering, operations, customer support, and leadership.',
      tier: 'Experience',
    },
    {
      code: 'L2',
      component: 'API Gateway',
      purpose: 'Secure access and integration',
      detail: 'Authenticated, rate-limited entry point connecting enterprise portals and apps.',
      tier: 'Experience',
    },
    {
      code: 'L3',
      component: 'Optimization Engine',
      purpose: 'Token optimisation and intelligent routing',
      detail: 'Routes requests to right-sized models and trims context to curb unnecessary token spend.',
      tier: 'Orchestration',
    },
    {
      code: 'L4',
      component: 'Workflow Orchestration',
      purpose: 'Complex workflow automation',
      detail: 'Multi-step reasoning chains, approvals, fallbacks, and human-in-the-loop checkpoints.',
      tier: 'Orchestration',
    },
    {
      code: 'L5',
      component: 'Agent Registry',
      purpose: 'Specialised AI agents',
      detail: 'Catalogued, versioned agents built for domain tasks and reused across teams.',
      tier: 'Orchestration',
    },
    {
      code: 'L6',
      component: 'Tool Registry',
      purpose: 'Approved tools and analytics',
      detail: 'Governed connectors to Power BI, Fabric Data Agents, ERP/CRM APIs, and internal tools.',
      tier: 'Orchestration',
    },
    {
      code: 'L7',
      component: 'Knowledge & Memory',
      purpose: 'Enterprise knowledge and data',
      detail: 'RAG indexing, semantic search, and structured enterprise context with access boundaries.',
      tier: 'Data & Models',
    },
    {
      code: 'L8',
      component: 'Model Gateway',
      purpose: 'Multi-model execution',
      detail: 'Unified abstraction across cloud and private LLMs without vendor lock-in.',
      tier: 'Data & Models',
    },
    {
      code: 'L9',
      component: 'Persistence & Events',
      purpose: 'Storage and event management',
      detail: 'Durable state, conversation history, audit trails, and event-driven triggers.',
      tier: 'Data & Models',
    },
    {
      code: 'L10',
      component: 'Observability',
      purpose: 'Performance and cost monitoring',
      detail: 'Real-time tracking of latency, token consumption, evaluation quality, and usage.',
      tier: 'Control',
    },
    {
      code: 'L11',
      component: 'Security & Governance',
      purpose: 'Compliance and control',
      detail: 'Role-based access, PII protection, prompt guardrails, and enterprise compliance policies.',
      tier: 'Control',
    },
  ],
  roadmapTitle: 'Strategic AI Roadmap',
  roadmap: [
    {
      step: '01',
      title: 'Knowledge Copilot',
      description: 'Start with internal productivity and grounded knowledge retrieval as a quick win.',
    },
    {
      step: '02',
      title: 'Operations Intelligence',
      description: 'Expand specialised agents across engineering, quality, and operations workflows.',
    },
    {
      step: '03',
      title: 'Enterprise AI Ecosystem',
      description: 'Scale governed, reusable, cost-optimised AI orchestration across the organisation.',
    },
  ],
};

export const CUSTOMERS_CONTENT = {
  eyebrow: 'Our Customers',
  heading: 'Trusted by Global Enterprises',
  subtitle:
    'From manufacturing and semiconductors to insurance, our specialists embed with client teams to deliver analytics, automation, and AI that run in production every day.',
  items: [
    {
      id: 'cummins-india',
      name: 'Cummins India',
      industry: 'Engine & Power Manufacturing · India',
      metric: '10+',
      metricLabel: 'specialists deployed',
      accent: 'blue',
      highlights: [
        'Power BI development and report automation',
        'AI chatbots for self-service analytics',
        'Predictive analytics and machine learning',
      ],
      tags: ['Power BI', 'Automation', 'AI Chatbots', 'Data Science'],
    },
    {
      id: 'onto-innovation',
      name: 'Onto Innovation',
      industry: 'Semiconductor Technology · USA',
      metric: '2+',
      metricLabel: 'specialists deployed',
      accent: 'purple',
      highlights: [
        'Enterprise AI orchestration platform',
        'Fabric Data Agents and automated reporting',
        'Conversational analytics chatbots',
      ],
      tags: ['Enterprise AI', 'Fabric Data Agents', 'Chatbots', 'Fabric'],
    },
    {
      id: 'safe-insurance',
      name: 'Safe Insurance Company',
      industry: 'Insurance',
      metric: 'Active',
      metricLabel: 'migration programme',
      accent: 'amber',
      highlights: [
        'Tableau to Power BI migration',
        'Report rebuilding and semantic model design',
        'Migrated report validation',
      ],
      tags: ['Tableau Migration', 'Power BI', 'Semantic Models'],
    },
  ],
};

export const WHY_US_CONTENT = {
  eyebrow: 'Why LCAPTECH',
  headingLine1: 'One Accountable Partner.',
  headingLine2: 'Built for Real Impact.',
  heading: 'One Accountable Partner. Built for Real Impact.',
  description:
    'We turn scattered enterprise data, manual processes, security gaps, and AI ambitions into governed, production-ready systems — without traditional development bloat.',
  statementLine1: 'Deep Expertise.',
  statementLine2: 'Real Business Impact.',
  benchmarkNote:
    'Low-code benchmarks such as 10× faster application delivery and up to 70% cost reduction vs. traditional custom development vary by engagement scope and complexity.',
  cards: [
    {
      number: '01',
      icon: 'Handshake',
      title: 'One Accountable Partner',
      description:
        'Unified delivery across data, security, and AI instead of juggling disconnected vendors.',
    },
    {
      number: '02',
      icon: 'BarChart3',
      title: 'Deep Microsoft & Low-Code Expertise',
      description:
        'Specialised engineering across Power BI, Microsoft Fabric, Power Platform, and Mendix.',
    },
    {
      number: '03',
      icon: 'Zap',
      title: 'Low-Code Speed, Enterprise Rigour',
      description:
        'Rapid delivery backed by star-schema modelling, CI/CD, and performance tuning.',
    },
    {
      number: '04',
      icon: 'ShieldCheck',
      title: 'Practical Cyber Improvements',
      description:
        'Root-cause IT fixes and audit-readiness evidence — not paper-only compliance.',
    },
    {
      number: '05',
      icon: 'Layers',
      title: 'Governed, Scalable Architecture',
      description:
        'Row-level security, reusable agents, and modular platforms designed to grow cleanly.',
    },
    {
      number: '06',
      icon: 'Bot',
      title: 'Faster Business Decisions',
      description:
        'Intelligent automation and AI-driven solutions that cut firefighting and accelerate execution.',
    },
  ],
};

export const PROCESS_CONTENT = {
  eyebrow: 'Delivery Process',
  headingPrefix: 'Assess. Model. Build.',
  headingAccent: 'Automate. Scale.',
  heading: 'Assess. Model. Build. Automate. Scale.',
  subtitle:
    'A disciplined five-step delivery model that turns fragmented data and manual workflows into governed platforms.',
  quickWinTitle: 'Quick-Win Assessment',
  quickWinDescription:
    'Have a slow report or manual business process? Share one workflow — we will show how a governed Fabric model, Power BI, and automation can fix it.',
  quickWinCta: { label: 'Request Quick-Win Assessment', href: '#contact' },
  steps: [
    {
      number: '01',
      id: 'assess',
      title: 'Assess',
      description: 'Audit data sources, bottlenecks, pain points, and target KPIs.',
    },
    {
      number: '02',
      id: 'model',
      title: 'Model',
      description: 'Design star schemas and a governed semantic model in Fabric.',
    },
    {
      number: '03',
      id: 'build',
      title: 'Build',
      description: 'Deliver high-performance reports, low-code apps, and AI agents.',
    },
    {
      number: '04',
      id: 'automate',
      title: 'Automate',
      description: 'Configure workflows, reconciliation checks, and automated alerts.',
    },
    {
      number: '05',
      id: 'scale',
      title: 'Scale',
      description: 'Drive adoption, performance tuning, and enterprise expansion.',
    },
  ],
};

export const CTA_BAND_CONTENT = {
  eyebrow: 'Free Discovery Consultation',
  headingLine1: "Let's Start with a",
  headingLine2Prefix: 'Free Discovery',
  headingLine2Accent: 'Conversation.',
  heading: "Let's Start with a Free Discovery Conversation",
  subheading:
    'A short, no-obligation call to understand your data, security, and AI priorities — and where the quickest wins are.',
  steps: [
    {
      number: '01',
      title: 'Free Discussion',
      description: 'Understand your business, goals and current setup.',
    },
    {
      number: '02',
      title: 'Scope & Quote',
      description: 'A clear proposal based on your size and priorities.',
    },
    {
      number: '03',
      title: 'Delivery Begins',
      description: 'Fast, accountable delivery with visible progress.',
    },
  ],
  contactPerson: 'Vijay',
  websiteDisplay: 'https://www.lcaptech.com/',
  trustItems: ['Free discussion', 'No obligation'],
  buttonLabel: 'Book Free Discovery Call',
  buttonHref: '#contact',
};

export const CONTACT_CONTENT = {
  eyebrow: "Let's Connect",
  headingLine1: 'Great Conversations.',
  headingLine2: 'Extraordinary Possibilities.',
  heading: 'Great Conversations. Extraordinary Possibilities.',
  subtitle:
    "Tell us your vision. Together, we'll transform it into governed data, security, and AI solutions.",
  serviceOptions: [
    'Data, Analytics & Low-Code Delivery',
    'Power BI & Analytics',
    'Microsoft Fabric Implementation',
    'Power Apps Development',
    'Power Automate & Workflows',
    'Mendix Development',
    'Cyber Safety & Audit-Readiness',
    'ISO/IEC 27001 Readiness',
    'DPDP Act Readiness',
    'Enterprise AI Orchestration',
    'AI Agents & Copilot',
    'Data Science & Machine Learning',
    'Predictive Maintenance',
    'Integration & Migration',
    'UI/UX, Web & Graphic Design',
    'Full Power Platform Suite',
    'Other / General Enquiry',
  ],
};

export const FOOTER_CONTENT = {
  description:
    'Governed analytics & low-code apps, practical cyber safety & audit readiness, and Enterprise AI Orchestration.',
  socials: [
    { label: 'LinkedIn', href: '#linkedin', icon: 'Linkedin' },
    { label: 'X (Twitter)', href: '#twitter', icon: 'Twitter' },
    { label: 'GitHub', href: '#github', icon: 'Github' },
    { label: 'YouTube', href: '#youtube', icon: 'Youtube' },
  ],
  serviceLinks: [
    { label: 'Data, Analytics & Low-Code', href: '#services' },
    { label: 'Power BI & Microsoft Fabric', href: '#powerbi' },
    { label: 'Mendix Development', href: '#mendix' },
    { label: 'Cyber Safety & Audit-Readiness', href: '#cyber-security' },
    { label: 'Enterprise AI Orchestration', href: '#enterprise-ai' },
    { label: 'Integration & Migration', href: '#services' },
    { label: 'UI/UX & Web Design', href: '#services' },
  ],
  companyLinks: [
    { label: 'Home', href: '#home' },
    { label: 'Core Offerings', href: '#offerings' },
    { label: 'Customers', href: '#customers' },
    { label: 'Industries', href: '#industries' },
    { label: 'About Us', href: '#about' },
    { label: 'Delivery Process', href: '#process' },
    { label: 'Contact', href: '#contact' },
  ],
};

