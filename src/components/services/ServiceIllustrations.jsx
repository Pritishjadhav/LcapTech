import React from 'react';
import { motion } from 'framer-motion';

const EASE = [0.22, 1, 0.36, 1];

/**
 * 01 — Power BI & Analytics: Light-themed BI dashboard canvas with bars, spline trendline, and illustrative label.
 */
function PowerBIIllustration({ active, shouldReduceMotion }) {
  const animateLive = active && !shouldReduceMotion;
  const barHeights = [36, 52, 44, 68, 58, 80, 92];

  return (
    <svg
      viewBox="0 0 380 240"
      className="w-full h-auto select-none"
      role="img"
      aria-label="Power BI illustrative analytics dashboard visualization"
    >
      <defs>
        <linearGradient id="svc-pbi-bar" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1D4ED8" />
          <stop offset="100%" stopColor="#60A5FA" />
        </linearGradient>
        <linearGradient id="svc-pbi-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#06B6D4" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#06B6D4" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Outer dashboard frame */}
      <rect x="12" y="12" width="356" height="216" rx="12" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.2" />

      {/* Top toolbar */}
      <rect x="12" y="12" width="356" height="32" rx="12" fill="#F8FAFC" />
      <line x1="12" y1="44" x2="368" y2="44" stroke="#E2E8F0" strokeWidth="1" />
      <circle cx="28" cy="28" r="3.5" fill="#94A3B8" />
      <text x="40" y="31.5" fontSize="9.5" fontWeight="700" fill="#0F172A" fontFamily="Plus Jakarta Sans, sans-serif">
        Executive Analytics
      </text>
      <rect x="256" y="20" width="98" height="16" rx="8" fill="#EFF6FF" stroke="#BFDBFE" strokeWidth="0.8" />
      <text x="305" y="30.5" textAnchor="middle" fontSize="8" fontWeight="600" fill="#1D4ED8" fontFamily="Inter, sans-serif">
        Illustrative Demo
      </text>

      {/* Top KPI summary strips */}
      {[
        { x: 26, label: 'KPI Index', val: 'Q1–Q4', accent: '#1D4ED8' },
        { x: 138, label: 'Margin View', val: 'Live DAX', accent: '#06B6D4' },
        { x: 250, label: 'Governance', val: 'RLS Active', accent: '#0D9488' },
      ].map((kpi, idx) => (
        <motion.g
          key={kpi.label}
          initial={{ opacity: shouldReduceMotion ? 1 : 0, y: shouldReduceMotion ? 0 : 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: idx * 0.08, ease: EASE }}
        >
          <rect x={kpi.x} y="56" width="104" height="38" rx="8" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="1" />
          <circle cx={kpi.x + 12} cy="69" r="3" fill={kpi.accent} />
          <text x={kpi.x + 20} y="71.5" fontSize="8.5" fill="#64748B" fontFamily="Inter, sans-serif">
            {kpi.label}
          </text>
          <text x={kpi.x + 10} y="85" fontSize="10" fontWeight="700" fill="#0F172A" fontFamily="Plus Jakarta Sans, sans-serif">
            {kpi.val}
          </text>
        </motion.g>
      ))}

      {/* Main Chart Surface */}
      <rect x="26" y="104" width="328" height="110" rx="8" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
      {[128, 152, 176, 200].map((y) => (
        <line key={y} x1="40" y1={y} x2="340" y2={y} stroke="#F1F5F9" strokeWidth="1" />
      ))}

      {/* Animated Bars */}
      {barHeights.map((h, i) => {
        const x = 52 + i * 40;
        const barTop = 200 - h;
        return (
          <motion.rect
            key={i}
            x={x}
            width="18"
            rx="3"
            fill="url(#svc-pbi-bar)"
            opacity={i === barHeights.length - 1 ? 1 : 0.82}
            initial={{ y: shouldReduceMotion ? barTop : 200, height: shouldReduceMotion ? h : 0 }}
            animate={{ y: barTop, height: h }}
            transition={{ duration: 0.65, delay: 0.15 + i * 0.06, ease: EASE }}
          />
        );
      })}

      {/* Trend Line Area + Spline */}
      <motion.path
        d="M61 174 C101 156, 141 162, 181 138 C221 116, 261 124, 301 108 L301 200 L61 200 Z"
        fill="url(#svc-pbi-area)"
        initial={{ opacity: shouldReduceMotion ? 1 : 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.7, delay: 0.35, ease: EASE }}
      />
      <motion.path
        d="M61 174 C101 156, 141 162, 181 138 C221 116, 261 124, 301 108"
        fill="none"
        stroke="#06B6D4"
        strokeWidth="2.2"
        strokeLinecap="round"
        initial={{ pathLength: shouldReduceMotion ? 1 : 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.9, delay: 0.25, ease: EASE }}
      />
      {animateLive && (
        <motion.circle
          cx="301"
          cy="108"
          r="4"
          fill="#06B6D4"
          stroke="#FFFFFF"
          strokeWidth="1.5"
          initial={{ r: 3.5 }}
          animate={{ r: [3.5, 5.5, 3.5] }}
          transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
        />
      )}
    </svg>
  );
}

/**
 * 02 — Microsoft Fabric: Layered unified data architecture (Ingestion -> OneLake -> Transform -> Analytics).
 */
function MicrosoftFabricIllustration({ active, shouldReduceMotion }) {
  const animateLive = active && !shouldReduceMotion;
  const layers = [
    { y: 24, tag: '01 INGEST', title: 'Data Pipelines & Streaming', meta: 'ERP · CRM · APIs', fill: '#F8FAFC', stroke: '#CBD5E1', badge: '#EFF6FF', badgeText: '#1D4ED8' },
    { y: 74, tag: '02 STORAGE', title: 'Unified OneLake Foundation', meta: 'Delta Parquet · Zero Copy', fill: '#EFF6FF', stroke: '#93C5FD', badge: '#DBEAFE', badgeText: '#1E40AF' },
    { y: 124, tag: '03 TRANSFORM', title: 'Lakehouse & Spark Compute', meta: 'Medallion Silver / Gold', fill: '#ECFEFF', stroke: '#A5F3FC', badge: '#CFFAFE', badgeText: '#0E7490' },
    { y: 174, tag: '04 ANALYTICS', title: 'DirectLake Semantic Models', meta: 'Enterprise BI & AI Ready', fill: '#FFFFFF', stroke: '#CBD5E1', badge: '#EEF2FF', badgeText: '#1D4ED8' },
  ];

  return (
    <svg
      viewBox="0 0 380 240"
      className="w-full h-auto select-none"
      role="img"
      aria-label="Microsoft Fabric layered enterprise data architecture"
    >
      {/* Vertical backbone connectors */}
      {[110, 190, 270].map((cx, idx) => (
        <g key={cx}>
          <line x1={cx} y1="62" x2={cx} y2="174" stroke="#CBD5E1" strokeWidth="1.5" strokeDasharray="3 3" />
          {animateLive && (
            <motion.circle
              cx={cx}
              r="3"
              fill="#2563EB"
              initial={{ cy: 64, opacity: 0 }}
              animate={{ cy: [64, 174], opacity: [0, 1, 1, 0] }}
              transition={{
                duration: 3.2,
                delay: idx * 0.45,
                repeat: Infinity,
                ease: 'easeInOut',
                times: [0, 0.15, 0.85, 1],
              }}
            />
          )}
        </g>
      ))}

      {layers.map((layer, idx) => (
        <motion.g
          key={layer.tag}
          initial={{ opacity: shouldReduceMotion ? 1 : 0, y: shouldReduceMotion ? 0 : 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: idx * 0.1, ease: EASE }}
        >
          <rect x="22" y={layer.y} width="336" height="40" rx="10" fill={layer.fill} stroke={layer.stroke} strokeWidth="1.2" />
          <rect x="34" y={layer.y + 10} width="76" height="20" rx="6" fill={layer.badge} />
          <text
            x="72"
            y={layer.y + 23}
            textAnchor="middle"
            fontSize="8"
            fontWeight="700"
            fill={layer.badgeText}
            fontFamily="Inter, sans-serif"
          >
            {layer.tag}
          </text>
          <text
            x="122"
            y={layer.y + 18.5}
            fontSize="10"
            fontWeight="700"
            fill="#0F172A"
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            {layer.title}
          </text>
          <text x="122" y={layer.y + 30.5} fontSize="8.5" fill="#64748B" fontFamily="Inter, sans-serif">
            {layer.meta}
          </text>
          <circle cx="340" cy={layer.y + 20} r="4" fill={idx === 1 ? '#1D4ED8' : idx === 2 ? '#06B6D4' : '#94A3B8'} />
        </motion.g>
      ))}
    </svg>
  );
}

/**
 * 03 — Power Apps Development: Desktop portal + mobile companion application preview.
 */
function PowerAppsIllustration({ active, shouldReduceMotion }) {
  const animateLive = active && !shouldReduceMotion;

  return (
    <svg
      viewBox="0 0 380 240"
      className="w-full h-auto select-none"
      role="img"
      aria-label="Power Apps desktop and mobile application interface preview"
    >
      {/* Desktop App Window */}
      <motion.g
        initial={{ opacity: shouldReduceMotion ? 1 : 0, x: shouldReduceMotion ? 0 : -10 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.55, ease: EASE }}
      >
        <rect x="16" y="22" width="256" height="184" rx="12" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
        <rect x="16" y="22" width="256" height="28" rx="12" fill="#F1F5F9" />
        <line x1="16" y1="50" x2="272" y2="50" stroke="#E2E8F0" strokeWidth="1" />
        <text x="30" y="39.5" fontSize="9.5" fontWeight="700" fill="#0F172A" fontFamily="Plus Jakarta Sans, sans-serif">
          Operations Portal
        </text>
        <rect x="196" y="29" width="62" height="14" rx="7" fill="#DBEAFE" />
        <text x="227" y="39" textAnchor="middle" fontSize="7.5" fontWeight="600" fill="#1D4ED8" fontFamily="Inter, sans-serif">
          Canvas UI
        </text>

        {/* Left Sidebar Nav inside desktop app */}
        <rect x="26" y="60" width="52" height="134" rx="6" fill="#F8FAFC" />
        {[72, 92, 112, 132].map((y, idx) => (
          <rect
            key={y}
            x="33"
            y={y}
            width="38"
            height="10"
            rx="3"
            fill={idx === 0 ? '#1D4ED8' : '#E2E8F0'}
          />
        ))}

        {/* Form & Table Cards inside desktop app */}
        <rect x="88" y="60" width="170" height="44" rx="7" fill="#EFF6FF" stroke="#BFDBFE" strokeWidth="1" />
        <text x="98" y="76" fontSize="9" fontWeight="700" fill="#0F172A" fontFamily="Plus Jakarta Sans, sans-serif">
          Dataverse Record Sync
        </text>
        <rect x="98" y="84" width="96" height="8" rx="4" fill="#BFDBFE" />
        <rect x="202" y="81" width="44" height="14" rx="7" fill="#1D4ED8" />

        {[114, 142, 170].map((y, idx) => (
          <g key={y}>
            <rect x="88" y={y} width="170" height="22" rx="5" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="0.9" />
            <circle cx="100" cy={y + 11} r="3.5" fill={idx === 0 ? '#06B6D4' : '#94A3B8'} />
            <rect x="112" y={y + 8} width="84" height="6" rx="3" fill="#CBD5E1" />
            <rect x="210" y={y + 6} width="38" height="10" rx="5" fill={idx === 0 ? '#ECFEFF' : '#E2E8F0'} />
          </g>
        ))}
      </motion.g>

      {/* Overlapping Mobile Device Preview */}
      <motion.g
        initial={{ opacity: shouldReduceMotion ? 1 : 0, y: shouldReduceMotion ? 0 : 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.16, ease: EASE }}
      >
        <rect x="248" y="42" width="114" height="184" rx="18" fill="#FFFFFF" stroke="#1D4ED8" strokeWidth="1.6" />
        <rect x="287" y="50" width="36" height="4" rx="2" fill="#CBD5E1" />
        <rect x="258" y="62" width="94" height="36" rx="8" fill="#EFF6FF" />
        <text x="266" y="77" fontSize="8.5" fontWeight="700" fill="#1D4ED8" fontFamily="Plus Jakarta Sans, sans-serif">
          Field Inspection
        </text>
        <rect x="266" y="84" width="60" height="6" rx="3" fill="#93C5FD" />

        <rect x="258" y="106" width="94" height="58" rx="8" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="1" />
        <rect x="266" y="116" width="76" height="8" rx="3" fill="#CBD5E1" />
        <rect x="266" y="130" width="58" height="8" rx="3" fill="#E2E8F0" />
        <rect x="266" y="144" width="68" height="8" rx="3" fill="#E2E8F0" />

        {/* Interactive submit button highlight */}
        <motion.rect
          x="258"
          y="174"
          width="94"
          height="26"
          rx="8"
          fill="#1D4ED8"
          animate={animateLive ? { opacity: [0.88, 1, 0.88] } : undefined}
          transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
        />
        <text x="305" y="190" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#FFFFFF" fontFamily="Inter, sans-serif">
          Submit Update
        </text>
      </motion.g>
    </svg>
  );
}

/**
 * 04 — Power Automate: Trigger -> Condition branch -> Approval & Sync actions.
 */
function PowerAutomateIllustration({ active, shouldReduceMotion }) {
  const animateLive = active && !shouldReduceMotion;

  return (
    <svg
      viewBox="0 0 380 240"
      className="w-full h-auto select-none"
      role="img"
      aria-label="Power Automate trigger condition approval and action workflow"
    >
      {/* Connector Paths */}
      <path d="M190 56 L190 88" stroke="#CBD5E1" strokeWidth="1.8" />
      <path d="M190 124 L190 140 L98 140 L98 164" fill="none" stroke="#CBD5E1" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M190 124 L190 140 L282 140 L282 164" fill="none" stroke="#CBD5E1" strokeWidth="1.8" strokeLinejoin="round" />

      {animateLive && (
        <motion.path
          d="M190 56 L190 140 L98 140 L98 164"
          fill="none"
          stroke="#2563EB"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: [0, 1, 1], opacity: [0, 1, 0] }}
          transition={{ duration: 3.4, repeat: Infinity, ease: EASE, times: [0, 0.7, 1] }}
        />
      )}

      {/* Trigger Node */}
      <motion.g
        initial={{ opacity: shouldReduceMotion ? 1 : 0, y: shouldReduceMotion ? 0 : -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: EASE }}
      >
        <rect x="104" y="18" width="172" height="38" rx="9" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="1.3" />
        <rect x="114" y="28" width="18" height="18" rx="5" fill="#EFF6FF" />
        <circle cx="123" cy="37" r="4" fill="#1D4ED8" />
        <text x="140" y="34" fontSize="9.5" fontWeight="700" fill="#0F172A" fontFamily="Plus Jakarta Sans, sans-serif">
          Trigger: Invoice Received
        </text>
        <text x="140" y="46" fontSize="8" fill="#64748B" fontFamily="Inter, sans-serif">
          SharePoint &amp; Email Webhook
        </text>
      </motion.g>

      {/* Condition Node */}
      <motion.g
        initial={{ opacity: shouldReduceMotion ? 1 : 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.45, delay: 0.12, ease: EASE }}
      >
        <rect x="116" y="88" width="148" height="36" rx="9" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="1.3" />
        <text x="190" y="104" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#1E40AF" fontFamily="Plus Jakarta Sans, sans-serif">
          Condition: Policy Check
        </text>
        <text x="190" y="116" textAnchor="middle" fontSize="8" fill="#475569" fontFamily="Inter, sans-serif">
          Validate rules &amp; thresholds
        </text>
      </motion.g>

      {/* Left Branch: Approved */}
      <motion.g
        initial={{ opacity: shouldReduceMotion ? 1 : 0, y: shouldReduceMotion ? 0 : 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.2, ease: EASE }}
      >
        <rect x="26" y="164" width="144" height="54" rx="10" fill="#ECFEFF" stroke="#06B6D4" strokeWidth="1.2" />
        <text x="40" y="182" fontSize="8" fontWeight="700" fill="#0E7490" fontFamily="Inter, sans-serif">
          IF TRUE · AUTO-ROUTE
        </text>
        <text x="40" y="196" fontSize="9.5" fontWeight="700" fill="#0F172A" fontFamily="Plus Jakarta Sans, sans-serif">
          Approve &amp; Sync ERP
        </text>
        <text x="40" y="208" fontSize="8" fill="#64748B" fontFamily="Inter, sans-serif">
          Teams confirmation sent
        </text>
      </motion.g>

      {/* Right Branch: Escalation */}
      <motion.g
        initial={{ opacity: shouldReduceMotion ? 1 : 0, y: shouldReduceMotion ? 0 : 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.28, ease: EASE }}
      >
        <rect x="210" y="164" width="144" height="54" rx="10" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
        <text x="224" y="182" fontSize="8" fontWeight="700" fill="#1D4ED8" fontFamily="Inter, sans-serif">
          IF FALSE · ESCALATE
        </text>
        <text x="224" y="196" fontSize="9.5" fontWeight="700" fill="#0F172A" fontFamily="Plus Jakarta Sans, sans-serif">
          Manager Review
        </text>
        <text x="224" y="208" fontSize="8" fill="#64748B" fontFamily="Inter, sans-serif">
          Audit log &amp; SLA alert
        </text>
      </motion.g>
    </svg>
  );
}

/**
 * 05 — Mendix Development: Visual application modeling studio with Domain Model, Microflow & Live Preview.
 */
function MendixIllustration({ active, shouldReduceMotion }) {
  const animateLive = active && !shouldReduceMotion;

  return (
    <svg
      viewBox="0 0 380 240"
      className="w-full h-auto select-none"
      role="img"
      aria-label="Mendix visual application development workspace"
    >
      {/* IDE Frame */}
      <rect x="12" y="14" width="356" height="212" rx="12" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
      <rect x="12" y="14" width="356" height="30" rx="12" fill="#F8FAFC" />
      <line x1="12" y1="44" x2="368" y2="44" stroke="#E2E8F0" strokeWidth="1" />
      <text x="26" y="32.5" fontSize="9.5" fontWeight="700" fill="#0F172A" fontFamily="Plus Jakarta Sans, sans-serif">
        Mendix Studio Pro Workspace
      </text>
      <rect x="292" y="21" width="64" height="16" rx="8" fill="#EFF6FF" />
      <text x="324" y="31.5" textAnchor="middle" fontSize="7.5" fontWeight="600" fill="#1D4ED8" fontFamily="Inter, sans-serif">
        1-Click Cloud
      </text>

      {/* Left Modular Palette */}
      <rect x="22" y="54" width="76" height="160" rx="8" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="1" />
      <text x="32" y="70" fontSize="8" fontWeight="700" fill="#64748B" fontFamily="Inter, sans-serif">
        MODULES
      </text>
      {['Domain Model', 'Microflows', 'REST APIs', 'UI Widgets'].map((item, idx) => (
        <g key={item}>
          <rect
            x="28"
            y={80 + idx * 30}
            width="64"
            height="22"
            rx="5"
            fill={idx === 1 ? '#EFF6FF' : '#FFFFFF'}
            stroke={idx === 1 ? '#93C5FD' : '#E2E8F0'}
            strokeWidth="1"
          />
          <text
            x="60"
            y={94 + idx * 30}
            textAnchor="middle"
            fontSize="7.5"
            fontWeight="600"
            fill={idx === 1 ? '#1D4ED8' : '#475569'}
            fontFamily="Inter, sans-serif"
          >
            {item}
          </text>
        </g>
      ))}

      {/* Center Microflow Canvas */}
      <rect x="108" y="54" width="150" height="160" rx="8" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
      <text x="118" y="70" fontSize="8" fontWeight="700" fill="#64748B" fontFamily="Inter, sans-serif">
        MICROFLOW LOGIC
      </text>
      <line x1="140" y1="104" x2="226" y2="104" stroke="#93C5FD" strokeWidth="1.6" />
      <line x1="183" y1="104" x2="183" y2="152" stroke="#93C5FD" strokeWidth="1.6" />

      <circle cx="132" cy="104" r="9" fill="#DBEAFE" stroke="#1D4ED8" strokeWidth="1.4" />
      <rect x="158" y="90" width="50" height="28" rx="6" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="1.3" />
      <text x="183" y="107" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#1D4ED8" fontFamily="Inter, sans-serif">
        Validate
      </text>
      <circle cx="234" cy="104" r="9" fill="#ECFEFF" stroke="#06B6D4" strokeWidth="1.4" />

      <rect x="134" y="152" width="98" height="36" rx="7" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
      <text x="183" y="168" textAnchor="middle" fontSize="8" fontWeight="700" fill="#0F172A" fontFamily="Inter, sans-serif">
        Commit Entity
      </text>
      <text x="183" y="180" textAnchor="middle" fontSize="7.5" fill="#64748B" fontFamily="Inter, sans-serif">
        Role-based access
      </text>

      {animateLive && (
        <motion.circle
          cx="183"
          cy="104"
          r="5"
          fill="#06B6D4"
          animate={{ cx: [132, 183, 234], opacity: [0.3, 1, 0.3] }}
          transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
        />
      )}

      {/* Right Live App Preview */}
      <rect x="268" y="54" width="90" height="160" rx="8" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
      <text x="278" y="70" fontSize="8" fontWeight="700" fill="#64748B" fontFamily="Inter, sans-serif">
        LIVE BUILD
      </text>
      <rect x="276" y="80" width="74" height="32" rx="6" fill="#1D4ED8" />
      <rect x="284" y="90" width="44" height="5" rx="2.5" fill="#FFFFFF" opacity="0.9" />
      <rect x="284" y="99" width="32" height="4" rx="2" fill="#BFDBFE" />

      <rect x="276" y="120" width="74" height="38" rx="6" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
      <rect x="284" y="130" width="54" height="5" rx="2.5" fill="#CBD5E1" />
      <rect x="284" y="140" width="38" height="5" rx="2.5" fill="#E2E8F0" />

      <rect x="276" y="166" width="74" height="38" rx="6" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
      <rect x="284" y="176" width="48" height="5" rx="2.5" fill="#CBD5E1" />
      <rect x="284" y="186" width="56" height="5" rx="2.5" fill="#93C5FD" />
    </svg>
  );
}

/**
 * 06 — Agentic AI: Intelligent task-processing interface (Analysis -> Decisioning -> Execution -> Verified Result).
 */
function AgenticAIIllustration({ active, shouldReduceMotion }) {
  const animateLive = active && !shouldReduceMotion;
  const steps = [
    { y: 60, num: '01', label: 'Request Analysis', sub: 'Parse intent, context & constraints', bg: '#F8FAFC', stroke: '#CBD5E1', status: 'Parsed' },
    { y: 102, num: '02', label: 'Policy & Decisioning', sub: 'Select tools & verify enterprise rules', bg: '#EFF6FF', stroke: '#93C5FD', status: 'Scoped' },
    { y: 144, num: '03', label: 'Autonomous Execution', sub: 'Invoke Copilot & API connectors', bg: '#ECFEFF', stroke: '#67E8F9', status: 'Synced' },
    { y: 186, num: '04', label: 'Human-Verified Outcome', sub: 'Audit trail & approval complete', bg: '#FFFFFF', stroke: '#1D4ED8', status: 'Verified' },
  ];

  return (
    <svg
      viewBox="0 0 380 240"
      className="w-full h-auto select-none"
      role="img"
      aria-label="Agentic AI task-processing pipeline interface"
    >
      <rect x="14" y="14" width="352" height="218" rx="12" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
      {/* Header Prompt Bar */}
      <rect x="24" y="24" width="332" height="26" rx="7" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="1" />
      <circle cx="38" cy="37" r="4" fill="#1D4ED8" />
      <text x="48" y="40" fontSize="8.5" fontWeight="600" fill="#0F172A" fontFamily="Inter, sans-serif">
        Task: Reconcile supplier exceptions &amp; draft ERP update
      </text>

      {steps.map((step, idx) => (
        <motion.g
          key={step.num}
          initial={{ opacity: shouldReduceMotion ? 1 : 0, x: shouldReduceMotion ? 0 : -8 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.45, delay: 0.08 + idx * 0.1, ease: EASE }}
        >
          <rect x="24" y={step.y} width="332" height="34" rx="8" fill={step.bg} stroke={step.stroke} strokeWidth="1" />
          <text x="36" y={step.y + 20.5} fontSize="9" fontWeight="800" fill="#1D4ED8" fontFamily="Plus Jakarta Sans, sans-serif">
            {step.num}
          </text>
          <text x="58" y={step.y + 15.5} fontSize="9.5" fontWeight="700" fill="#0F172A" fontFamily="Plus Jakarta Sans, sans-serif">
            {step.label}
          </text>
          <text x="58" y={step.y + 27} fontSize="7.8" fill="#64748B" fontFamily="Inter, sans-serif">
            {step.sub}
          </text>

          {/* Right pill status */}
          <motion.rect
            x="286"
            y={step.y + 9}
            width="58"
            height="16"
            rx="8"
            fill={idx === 3 ? '#1D4ED8' : '#FFFFFF'}
            stroke={idx === 3 ? '#1D4ED8' : '#CBD5E1'}
            strokeWidth="0.9"
            animate={
              animateLive
                ? { opacity: [0.7, 1, 0.7] }
                : undefined
            }
            transition={{ duration: 3.2, delay: idx * 0.55, repeat: Infinity, ease: 'easeInOut' }}
          />
          <text
            x="315"
            y={step.y + 19.5}
            textAnchor="middle"
            fontSize="7.5"
            fontWeight="700"
            fill={idx === 3 ? '#FFFFFF' : '#1E40AF'}
            fontFamily="Inter, sans-serif"
          >
            {step.status}
          </text>
        </motion.g>
      ))}
    </svg>
  );
}

/**
 * 07 — Integration & Migration: Legacy systems -> Transformation Bridge -> Modern Cloud Platforms.
 */
function IntegrationMigrationIllustration({ active, shouldReduceMotion }) {
  const animateLive = active && !shouldReduceMotion;
  const sources = [
    { y: 46, label: 'SAP / Legacy ERP' },
    { y: 102, label: 'On-Prem SQL Server' },
    { y: 158, label: 'Excel & Flat Files' },
  ];
  const targets = [
    { y: 46, label: 'Microsoft Dataverse' },
    { y: 102, label: 'Microsoft Fabric' },
    { y: 158, label: 'Cloud REST APIs' },
  ];

  return (
    <svg
      viewBox="0 0 380 240"
      className="w-full h-auto select-none"
      role="img"
      aria-label="Enterprise system integration and data migration architecture"
    >
      {/* Connector curves from Legacy to Bridge to Modern */}
      {[64, 120, 176].map((y, idx) => (
        <g key={y}>
          <path d={`M124 ${y} C144 ${y}, 148 120, 162 120`} fill="none" stroke="#CBD5E1" strokeWidth="1.5" />
          <path d={`M218 120 C232 120, 236 ${y}, 256 ${y}`} fill="none" stroke="#93C5FD" strokeWidth="1.5" />
          {animateLive && (
            <motion.circle
              r="3"
              fill="#06B6D4"
              animate={{ cx: [126, 190, 254], cy: [y, 120, y], opacity: [0, 1, 0] }}
              transition={{ duration: 3, delay: idx * 0.5, repeat: Infinity, ease: 'easeInOut' }}
            />
          )}
        </g>
      ))}

      {/* Source Column */}
      <text x="68" y="30" textAnchor="middle" fontSize="8" fontWeight="700" fill="#64748B" fontFamily="Inter, sans-serif">
        LEGACY SOURCES
      </text>
      {sources.map((src) => (
        <g key={src.label}>
          <rect x="14" y={src.y} width="110" height="36" rx="8" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.1" />
          <text x="69" y={src.y + 21} textAnchor="middle" fontSize="8.5" fontWeight="600" fill="#475569" fontFamily="Inter, sans-serif">
            {src.label}
          </text>
        </g>
      ))}

      {/* Center Transformation Bridge */}
      <motion.g
        initial={{ opacity: shouldReduceMotion ? 1 : 0, scale: shouldReduceMotion ? 1 : 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5, ease: EASE }}
      >
        <rect x="160" y="72" width="60" height="96" rx="12" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="1.4" />
        <text x="190" y="108" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#1D4ED8" fontFamily="Plus Jakarta Sans, sans-serif">
          Schema
        </text>
        <text x="190" y="121" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#1D4ED8" fontFamily="Plus Jakarta Sans, sans-serif">
          &amp; API
        </text>
        <text x="190" y="134" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#1D4ED8" fontFamily="Plus Jakarta Sans, sans-serif">
          Bridge
        </text>
      </motion.g>

      {/* Target Column */}
      <text x="311" y="30" textAnchor="middle" fontSize="8" fontWeight="700" fill="#1D4ED8" fontFamily="Inter, sans-serif">
        MODERN STACK
      </text>
      {targets.map((tgt) => (
        <g key={tgt.label}>
          <rect x="256" y={tgt.y} width="110" height="36" rx="8" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="1.2" />
          <text x="311" y={tgt.y + 21} textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#0F172A" fontFamily="Inter, sans-serif">
            {tgt.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

/**
 * 08 — UI/UX, Web & Graphic Design: Design workspace with typography, swatches, wireframe & responsive preview.
 */
function UiUxDesignIllustration({ active, shouldReduceMotion }) {
  const animateLive = active && !shouldReduceMotion;

  return (
    <svg
      viewBox="0 0 380 240"
      className="w-full h-auto select-none"
      role="img"
      aria-label="UI UX web and design system workspace"
    >
      {/* Typography Specimen Card */}
      <motion.g
        initial={{ opacity: shouldReduceMotion ? 1 : 0, y: shouldReduceMotion ? 0 : 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: EASE }}
      >
        <rect x="16" y="18" width="132" height="96" rx="10" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.1" />
        <text x="28" y="36" fontSize="7.8" fontWeight="700" fill="#64748B" fontFamily="Inter, sans-serif">
          TYPOGRAPHY
        </text>
        <text x="28" y="72" fontSize="28" fontWeight="800" fill="#0F172A" fontFamily="Plus Jakarta Sans, sans-serif">
          Aa
        </text>
        <text x="74" y="64" fontSize="8.5" fontWeight="700" fill="#1D4ED8" fontFamily="Plus Jakarta Sans, sans-serif">
          Plus Jakarta
        </text>
        <text x="74" y="76" fontSize="8" fill="#64748B" fontFamily="Inter, sans-serif">
          Scale &amp; Hierarchy
        </text>
        <rect x="28" y="90" width="106" height="10" rx="4" fill="#F1F5F9" />
      </motion.g>

      {/* Colour System Swatches */}
      <motion.g
        initial={{ opacity: shouldReduceMotion ? 1 : 0, y: shouldReduceMotion ? 0 : 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.1, ease: EASE }}
      >
        <rect x="16" y="124" width="132" height="96" rx="10" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="1.1" />
        <text x="28" y="142" fontSize="7.8" fontWeight="700" fill="#64748B" fontFamily="Inter, sans-serif">
          DESIGN TOKENS
        </text>
        {[
          { x: 28, fill: '#0F172A' },
          { x: 56, fill: '#1D4ED8' },
          { x: 84, fill: '#06B6D4' },
          { x: 112, fill: '#DBEAFE' },
        ].map((swatch) => (
          <rect key={swatch.x} x={swatch.x} y="152" width="22" height="22" rx="6" fill={swatch.fill} stroke="#CBD5E1" strokeWidth="0.6" />
        ))}
        <rect x="28" y="186" width="106" height="18" rx="6" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="0.9" />
        <text x="81" y="198" textAnchor="middle" fontSize="7.8" fontWeight="600" fill="#475569" fontFamily="Inter, sans-serif">
          WCAG AA Contrast
        </text>
      </motion.g>

      {/* Responsive Wireframe & Browser Canvas */}
      <motion.g
        initial={{ opacity: shouldReduceMotion ? 1 : 0, x: shouldReduceMotion ? 0 : 10 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.55, delay: 0.16, ease: EASE }}
      >
        <rect x="160" y="18" width="204" height="168" rx="12" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="1.3" />
        <rect x="160" y="18" width="204" height="24" rx="12" fill="#EFF6FF" />
        <circle cx="174" cy="30" r="3" fill="#93C5FD" />
        <circle cx="184" cy="30" r="3" fill="#60A5FA" />
        <text x="200" y="33" fontSize="8" fontWeight="700" fill="#1E40AF" fontFamily="Inter, sans-serif">
          Responsive Prototype
        </text>

        {/* Hero wireframe block */}
        <rect x="174" y="54" width="176" height="44" rx="7" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="1" />
        <rect x="184" y="64" width="76" height="8" rx="3" fill="#0F172A" />
        <rect x="184" y="77" width="108" height="5" rx="2.5" fill="#94A3B8" />
        <rect x="308" y="66" width="32" height="18" rx="5" fill="#1D4ED8" />

        {/* Two component wireframe cards */}
        <rect x="174" y="108" width="84" height="62" rx="7" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
        <rect x="182" y="118" width="44" height="6" rx="3" fill="#1D4ED8" />
        <rect x="182" y="130" width="64" height="5" rx="2.5" fill="#CBD5E1" />
        <rect x="182" y="140" width="52" height="5" rx="2.5" fill="#E2E8F0" />

        <rect x="266" y="108" width="84" height="62" rx="7" fill="#ECFEFF" stroke="#A5F3FC" strokeWidth="1" />
        <rect x="274" y="118" width="48" height="6" rx="3" fill="#0E7490" />
        <rect x="274" y="130" width="64" height="5" rx="2.5" fill="#99F6E4" />
        <rect x="274" y="140" width="46" height="5" rx="2.5" fill="#A5F3FC" />

        {/* Mobile overlay card bottom-right */}
        <motion.g
          animate={animateLive ? { y: [0, -2, 0] } : undefined}
          transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
        >
          <rect x="292" y="148" width="68" height="78" rx="10" fill="#FFFFFF" stroke="#1D4ED8" strokeWidth="1.4" />
          <rect x="302" y="158" width="48" height="14" rx="4" fill="#EFF6FF" />
          <rect x="302" y="178" width="48" height="6" rx="3" fill="#CBD5E1" />
          <rect x="302" y="188" width="36" height="6" rx="3" fill="#E2E8F0" />
          <rect x="302" y="202" width="48" height="12" rx="6" fill="#1D4ED8" />
        </motion.g>
      </motion.g>
    </svg>
  );
}

export const SERVICE_ILLUSTRATION_MAP = {
  'power-bi': PowerBIIllustration,
  'microsoft-fabric': MicrosoftFabricIllustration,
  'power-apps': PowerAppsIllustration,
  'power-automate': PowerAutomateIllustration,
  'mendix': MendixIllustration,
  'agentic-ai': AgenticAIIllustration,
  'integration-migration': IntegrationMigrationIllustration,
  'ui-ux-design': UiUxDesignIllustration,
};

