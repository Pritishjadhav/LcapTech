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
  address: 'Office no 237, The Capital, Pune Solapur Road, Hadapsar, Pune 411028',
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
  { label: 'Industries', href: '#industries', id: 'industries' },
  { label: 'About', href: '#about', id: 'about' },
  { label: 'Process', href: '#process', id: 'process' },
  { label: 'Contact', href: '#contact', id: 'contact' },
];

export const HERO_CONTENT = {
  eyebrow: 'ENTERPRISE TECHNOLOGY • INTELLIGENT AUTOMATION',
  headingLine1: 'Build Faster.',
  headingLine2: 'Decide Smarter.',
  headingLine3: 'Transform Boldly.',
  description:
    'LCAPTECH is your specialized partner for Microsoft Power Platform, Power BI, Microsoft Fabric, and Mendix, delivering enterprise-grade applications, analytics, and automation without the overhead of traditional development.',
  primaryCta: { label: 'Start Your Project', href: '#contact' },
  secondaryCta: { label: 'Explore Our Services', href: '#services' },
  trustPoints: ['Free consultation', 'No obligation', 'Reply within 24 hours'],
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
    { number: '01', title: 'Low-Code Development', icon: 'Layers' },
    { number: '02', title: 'Data & Analytics', icon: 'BarChart3' },
    { number: '03', title: 'Intelligent Automation', icon: 'Zap' },
    { number: '04', title: 'Enterprise AI', icon: 'Bot' },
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
  eyebrow: 'What We Do',
  headingLine1: 'Engineering Solutions.',
  headingLine2: 'Transforming Enterprises.',
  heading: 'Engineering Solutions. Transforming Enterprises.',
  subtitle:
    'From strategy and architecture to development and deployment, we deliver intelligent technology solutions designed for modern enterprises.',
  ctaLabel: 'Explore Our Services',
  items: [
    {
      id: 'power-bi',
      title: 'Power BI & Analytics',
      icon: 'BarChart3',
      description:
        'Actionable dashboards and enterprise reporting that turn raw data into executive-ready insights.',
      bullets: [
        'Dashboard & Report Development',
        'Advanced DAX & Power Query (ETL)',
        'Row-Level Security & Data Governance',
        'ERP, CRM, SQL & API Integration',
        'Performance Optimization & Auto Refresh',
        'Financial, Sales & Operations Analytics',
      ],
    },
    {
      id: 'microsoft-fabric',
      title: 'Microsoft Fabric',
      icon: 'Database',
      description:
        'Modern data platform implementation unifying your analytics, data engineering, and BI on OneLake.',
      bullets: [
        'Fabric Workspace Setup & Admin',
        'OneLake Architecture Design',
        'Lakehouse & Data Warehouse Implementation',
        'Data Pipelines & Dataflows Gen2',
        'Semantic Models & Enterprise Reporting',
        'Real-Time Analytics & Monitoring',
      ],
    },
    {
      id: 'power-apps',
      title: 'Power Apps Development',
      icon: 'Smartphone',
      description:
        'Custom business applications (canvas, model-driven, mobile and web) built in record time.',
      bullets: [
        'Canvas Apps & Model-Driven Apps',
        'Mobile & Web-Based Applications',
        'SharePoint, Dataverse & SQL Integration',
        'Approval, Inspection & Data Entry Apps',
        'Digital Forms & Workflow Applications',
        'Low-Code Business Process Automation',
      ],
    },
    {
      id: 'power-automate',
      title: 'Power Automate',
      icon: 'Zap',
      description:
        'Eliminate repetitive tasks and integrate systems with intelligent, event-driven workflow automation.',
      bullets: [
        'Workflow Automation & Optimization',
        'Approval Workflows & Notifications',
        'Automated Data Synchronization',
        'MS365 & Third-Party Integration',
        'Document Management Automation',
        'Email, Teams & SharePoint Automation',
      ],
    },
    {
      id: 'mendix',
      title: 'Mendix Development',
      icon: 'Layers',
      description:
        'Enterprise-grade low-code applications for complex business logic and multi-system integrations.',
      bullets: [
        'Mendix App Architecture & Development',
        'Complex Business Logic & Workflows',
        'Legacy System Modernization',
        'Microservices & API Integration',
        'CI/CD & DevOps for Mendix',
        'Cloud Deployment & Scaling',
      ],
    },
    {
      id: 'agentic-ai',
      title: 'Agentic AI',
      icon: 'Bot',
      description:
        'Intelligent AI agents that automate tasks, augment decisions, and drive business outcomes across your enterprise.',
      bullets: [
        'AI Agent Design & Development',
        'LLM Integration & Prompt Engineering',
        'Workflow Automation with AI Agents',
        'RAG & Knowledge Management',
        'AI-Powered Decision Support',
        'Monitoring, Governance & Ethical AI',
      ],
    },
    {
      id: 'integration-migration',
      title: 'Integration & Migration',
      icon: 'Link2',
      description:
        'Connecting your enterprise ecosystem so data and processes flow without friction or silos.',
      bullets: [
        'SAP, Oracle & Salesforce Connectivity',
        'Dynamics 365 & REST API Integration',
        'Azure Data & Cloud Services',
        'SharePoint & Dataverse Architecture',
        'Data Migration & Modernization',
        'Enterprise Process Automation',
      ],
    },
    {
      id: 'ui-ux-design',
      title: 'UI/UX, Web & Graphic Design',
      icon: 'Palette',
      description:
        'Creating visually stunning digital experiences that combine user-centered design, brand identity, and modern web aesthetics.',
      bullets: [
        'UI/UX Design & Prototyping',
        'Website Design & Development',
        'Responsive Web & Mobile Interfaces',
        'Brand Identity & Visual Design',
        'Graphic Design & Marketing Collateral',
        'Design Systems & User Experience Optimization',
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
  steps: [
    {
      number: '01',
      title: 'Data Modelling & Power Query (ETL)',
      description:
        'Star schemas, incremental refresh, and M-code transformations that make your data reliable and fast.',
    },
    {
      number: '02',
      title: 'Advanced DAX & Performance Optimisation',
      description:
        'Complex calculations, time intelligence, and measure optimisation for lightning-fast reports at scale.',
    },
    {
      number: '03',
      title: 'Microsoft Fabric, OneLake to Insight',
      description:
        'Lakehouse architecture, Gen2 Dataflows, real-time analytics, and enterprise semantic models on one unified platform.',
    },
    {
      number: '04',
      title: 'RLS, Governance & Security',
      description:
        'Row-level security, workspace governance, sensitivity labels, and capacity management for compliant deployments.',
    },
  ],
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

export const WHY_US_CONTENT = {
  eyebrow: 'The LCAPTECH Difference',
  headingLine1: 'Specialised by Design.',
  headingLine2: 'Driven by Impact.',
  heading: 'Specialised by Design. Driven by Impact.',
  description:
    'We combine deep low-code expertise, modern data platforms, and business-first thinking to deliver scalable enterprise solutions.',
  statementLine1: 'Deep Expertise.',
  statementLine2: 'Real Business Impact.',
  cards: [
    {
      number: '01',
      icon: 'Target',
      title: 'Low-Code Specialisation',
      description:
        'Dedicated expertise across Power Platform, Mendix, and Microsoft Fabric.',
    },
    {
      number: '02',
      icon: 'Zap',
      title: 'Accelerated Delivery',
      description:
        'Reusable components and streamlined development for faster implementation.',
    },
    {
      number: '03',
      icon: 'BadgeCheck',
      title: 'Enterprise-Grade Quality',
      description:
        'Security, governance, performance, and scalability built into every solution.',
    },
    {
      number: '04',
      icon: 'Handshake',
      title: 'End-to-End Partnership',
      description:
        'Complete support from strategy and architecture to deployment and beyond.',
    },
    {
      number: '05',
      icon: 'Lightbulb',
      title: 'Business-First Thinking',
      description:
        'Technology aligned with meaningful business outcomes.',
    },
    {
      number: '06',
      icon: 'Globe',
      title: 'Global Delivery, Local Insight',
      description:
        'Enterprise technology expertise delivered from Pune, India, to businesses worldwide.',
    },
  ],
};

export const PROCESS_CONTENT = {
  eyebrow: 'How We Work',
  headingPrefix: 'From Vision to',
  headingAccent: 'Value.',
  heading: 'From Vision to Value.',
  subtitle:
    'A structured delivery approach that transforms business requirements into scalable enterprise solutions.',
  steps: [
    {
      number: '01',
      id: 'discovery',
      title: 'Discovery',
      description:
        'Understand requirements, business challenges, and stakeholder goals.',
    },
    {
      number: '02',
      id: 'architecture',
      title: 'Architecture',
      description:
        'Design the solution, data models, and technical blueprint.',
    },
    {
      number: '03',
      id: 'build-test',
      title: 'Build & Test',
      description:
        'Develop, validate, and refine through agile delivery cycles.',
    },
    {
      number: '04',
      id: 'deploy',
      title: 'Deploy',
      description:
        'Launch securely with governance, training, and documentation.',
    },
    {
      number: '05',
      id: 'support-grow',
      title: 'Support & Grow',
      description:
        'Continuously optimise, enhance, and scale your solution.',
    },
  ],
};

export const CTA_BAND_CONTENT = {
  eyebrow: 'The Future Starts Here',
  headingLine1: 'Think Beyond.',
  headingLine2Prefix: 'Build',
  headingLine2Accent: 'Extraordinary.',
  heading: 'Think Beyond. Build Extraordinary.',
  subheading: 'Transform ambitious ideas into intelligent digital solutions.',
  trustItems: ['Free consultation', 'No obligations'],
  buttonLabel: "Let's Build Together",
  buttonHref: '#contact',
};

export const CONTACT_CONTENT = {
  eyebrow: "Let's Connect",
  headingLine1: 'Great Conversations.',
  headingLine2: 'Extraordinary Possibilities.',
  heading: 'Great Conversations. Extraordinary Possibilities.',
  subtitle:
    "Tell us your vision. Together, we'll transform it into powerful digital solutions.",
  serviceOptions: [
    'Power BI & Analytics',
    'Microsoft Fabric Implementation',
    'Power Apps Development',
    'Power Automate & Workflows',
    'Mendix Development',
    'Agentic AI',
    'Integration & Migration',
    'UI/UX, Web & Graphic Design',
    'Full Power Platform Suite',
    'Other / General Enquiry',
  ],
};

export const FOOTER_CONTENT = {
  description:
    'Specialising in Microsoft Power Platform, Power BI, Microsoft Fabric & Mendix.',
  socials: [
    { label: 'LinkedIn', href: '#linkedin', icon: 'Linkedin' },
    { label: 'X (Twitter)', href: '#twitter', icon: 'Twitter' },
    { label: 'GitHub', href: '#github', icon: 'Github' },
    { label: 'YouTube', href: '#youtube', icon: 'Youtube' },
  ],
  serviceLinks: [
    { label: 'Power BI & Analytics', href: '#services' },
    { label: 'Microsoft Fabric', href: '#services' },
    { label: 'Power Apps', href: '#services' },
    { label: 'Power Automate', href: '#services' },
    { label: 'Mendix', href: '#services' },
    { label: 'Agentic AI', href: '#services' },
    { label: 'Integration & Migration', href: '#services' },
    { label: 'UI/UX & Web Design', href: '#services' },
  ],
  companyLinks: [
    { label: 'Home', href: '#home' },
    { label: 'About', href: '#about' },
    { label: 'Industries', href: '#industries' },
    { label: 'Process', href: '#process' },
    { label: 'Contact', href: '#contact' },
  ],
};

