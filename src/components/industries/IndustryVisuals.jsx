import React from 'react';
import { motion } from 'framer-motion';

const EASE = [0.22, 1, 0.36, 1];

function ManufacturingVisual({ shouldReduceMotion }) {
  return (
    <svg
      viewBox="0 0 320 200"
      className="w-full h-auto select-none"
      role="img"
      aria-label="Modern manufacturing facility and digital inspection illustration"
    >
      <rect x="8" y="8" width="304" height="184" rx="10" fill="#FFFFFF" stroke="#E2E8F0" />
      {/* Bright architectural production hall */}
      <path d="M22 146 L22 68 L74 44 L74 68 L126 44 L126 68 L178 44 L178 146 Z" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.2" />
      {[34, 86, 138].map((x) => (
        <rect key={x} x={x} y="80" width="28" height="22" rx="3" fill="#EFF6FF" stroke="#93C5FD" strokeWidth="0.9" />
      ))}
      <line x1="22" y1="126" x2="178" y2="126" stroke="#1D4ED8" strokeWidth="2" />
      {[42, 78, 114, 150].map((cx) => (
        <rect key={cx} x={cx - 8} y="114" width="16" height="12" rx="2.5" fill="#DBEAFE" stroke="#1D4ED8" strokeWidth="0.9" />
      ))}

      {/* Overlapping Inspection Tablet UI */}
      <rect x="192" y="28" width="106" height="148" rx="10" fill="#FFFFFF" stroke="#1D4ED8" strokeWidth="1.3" />
      <rect x="202" y="40" width="86" height="24" rx="5" fill="#EFF6FF" />
      <text x="210" y="55" fontSize="8.5" fontWeight="700" fill="#1D4ED8" fontFamily="Plus Jakarta Sans, sans-serif">
        Line QA Status
      </text>
      <motion.path
        d="M206 106 L224 94 L244 98 L264 78 L282 82"
        fill="none"
        stroke="#06B6D4"
        strokeWidth="2"
        strokeLinecap="round"
        initial={{ pathLength: shouldReduceMotion ? 1 : 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.6, ease: EASE }}
      />
      {[124, 146].map((y, idx) => (
        <g key={y}>
          <rect x="202" y={y} width="86" height="16" rx="4" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="0.8" />
          <circle cx="212" cy={y + 8} r="3" fill={idx === 0 ? '#06B6D4' : '#1D4ED8'} />
          <rect x="220" y={y + 6} width="54" height="4" rx="2" fill="#CBD5E1" />
        </g>
      ))}
    </svg>
  );
}

function BankingVisual({ shouldReduceMotion }) {
  return (
    <svg
      viewBox="0 0 320 200"
      className="w-full h-auto select-none"
      role="img"
      aria-label="Banking and financial governance workspace illustration"
    >
      <rect x="8" y="8" width="304" height="184" rx="10" fill="#FFFFFF" stroke="#E2E8F0" />
      {/* Architectural columns + institution workspace */}
      <rect x="22" y="26" width="136" height="148" rx="8" fill="#F8FAFC" stroke="#CBD5E1" />
      <path d="M36 52 L90 32 L144 52 Z" fill="#EFF6FF" stroke="#93C5FD" strokeWidth="1" />
      {[46, 72, 98, 124].map((x) => (
        <rect key={x} x={x} y="58" width="10" height="46" rx="2" fill="#FFFFFF" stroke="#CBD5E1" />
      ))}
      <rect x="36" y="108" width="108" height="10" rx="2" fill="#E2E8F0" />
      <rect x="36" y="130" width="108" height="30" rx="5" fill="#EFF6FF" stroke="#BFDBFE" />
      <text x="90" y="148.5" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#1D4ED8" fontFamily="Plus Jakarta Sans, sans-serif">
        Governed Compliance
      </text>

      {/* Financial Workflow Ledger */}
      <rect x="172" y="26" width="126" height="148" rx="8" fill="#FFFFFF" stroke="#93C5FD" />
      <text x="184" y="46" fontSize="8.5" fontWeight="700" fill="#0F172A" fontFamily="Plus Jakarta Sans, sans-serif">
        Loan &amp; Audit Pipeline
      </text>
      {[60, 92, 124].map((y, idx) => (
        <motion.g
          key={y}
          initial={{ opacity: shouldReduceMotion ? 1 : 0, x: shouldReduceMotion ? 0 : 8 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.4, delay: idx * 0.08, ease: EASE }}
        >
          <rect x="184" y={y} width="102" height="24" rx="5" fill="#F8FAFC" stroke="#E2E8F0" />
          <rect x="192" y={y + 8} width="52" height="6" rx="3" fill="#CBD5E1" />
          <rect x="252" y={y + 6} width="26" height="12" rx="6" fill={idx === 2 ? '#ECFEFF' : '#EFF6FF'} />
        </motion.g>
      ))}
    </svg>
  );
}

function RetailVisual({ shouldReduceMotion }) {
  return (
    <svg
      viewBox="0 0 320 200"
      className="w-full h-auto select-none"
      role="img"
      aria-label="Modern retail operations and store analytics illustration"
    >
      <rect x="8" y="8" width="304" height="184" rx="10" fill="#FFFFFF" stroke="#E2E8F0" />
      {/* Storefront / Distribution Shelf Frame */}
      <rect x="22" y="26" width="142" height="148" rx="8" fill="#F8FAFC" stroke="#CBD5E1" />
      <rect x="34" y="38" width="118" height="24" rx="5" fill="#EFF6FF" stroke="#BFDBFE" />
      <text x="93" y="53" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#1D4ED8" fontFamily="Plus Jakarta Sans, sans-serif">
        Multi-Store Inventory
      </text>
      {[72, 104, 136].map((y, idx) => (
        <g key={y}>
          <rect x="34" y={y} width="118" height="22" rx="4" fill="#FFFFFF" stroke="#E2E8F0" />
          <motion.rect
            x="42"
            y={y + 7}
            height="8"
            rx="4"
            fill={idx === 0 ? '#1D4ED8' : idx === 1 ? '#06B6D4' : '#60A5FA'}
            initial={{ width: shouldReduceMotion ? 74 : 20 }}
            animate={{ width: idx === 0 ? 84 : idx === 1 ? 68 : 92 }}
            transition={{ duration: 0.55, delay: idx * 0.08, ease: EASE }}
          />
        </g>
      ))}

      {/* Store Performance Panel */}
      <rect x="176" y="26" width="122" height="148" rx="8" fill="#FFFFFF" stroke="#93C5FD" />
      <text x="188" y="45" fontSize="8.5" fontWeight="700" fill="#0F172A" fontFamily="Plus Jakarta Sans, sans-serif">
        Distributor Sync
      </text>
      {[42, 64, 52, 76].map((h, i) => (
        <rect
          key={i}
          x={192 + i * 24}
          y={136 - h}
          width="14"
          height={h}
          rx="3"
          fill={i === 3 ? '#06B6D4' : '#1D4ED8'}
          opacity={i === 3 ? 1 : 0.85}
        />
      ))}
      <line x1="186" y1="136" x2="288" y2="136" stroke="#E2E8F0" />
      <rect x="188" y="148" width="98" height="14" rx="4" fill="#EFF6FF" />
    </svg>
  );
}

function HealthcareVisual({ shouldReduceMotion }) {
  return (
    <svg
      viewBox="0 0 320 200"
      className="w-full h-auto select-none"
      role="img"
      aria-label="Healthcare and laboratory operational environment illustration"
    >
      <rect x="8" y="8" width="304" height="184" rx="10" fill="#FFFFFF" stroke="#E2E8F0" />
      <rect x="22" y="24" width="150" height="152" rx="8" fill="#F8FAFC" stroke="#CBD5E1" />
      {/* Clean clinical symbol + lab trace */}
      <rect x="36" y="38" width="36" height="36" rx="8" fill="#ECFEFF" stroke="#67E8F9" />
      <path d="M54 47 V65 M45 56 H63" stroke="#0E7490" strokeWidth="2.8" strokeLinecap="round" />
      <text x="82" y="53" fontSize="9" fontWeight="700" fill="#0F172A" fontFamily="Plus Jakarta Sans, sans-serif">
        Clinical Care Hub
      </text>
      <text x="82" y="66" fontSize="8" fill="#64748B" fontFamily="Inter, sans-serif">
        Lab &amp; Workflow Sync
      </text>

      <rect x="34" y="88" width="126" height="72" rx="7" fill="#FFFFFF" stroke="#E2E8F0" />
      <motion.path
        d="M44 126 H68 L78 104 L90 144 L102 114 L112 126 H148"
        fill="none"
        stroke="#06B6D4"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: shouldReduceMotion ? 1 : 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.65, ease: EASE }}
      />

      {/* Right Lab Tracking Matrix */}
      <rect x="184" y="24" width="114" height="152" rx="8" fill="#FFFFFF" stroke="#93C5FD" />
      <text x="196" y="44" fontSize="8.5" fontWeight="700" fill="#1D4ED8" fontFamily="Plus Jakarta Sans, sans-serif">
        Sample Tracking
      </text>
      {[58, 92, 126].map((y, idx) => (
        <g key={y}>
          <rect x="196" y={y} width="90" height="24" rx="5" fill="#EFF6FF" stroke="#DBEAFE" />
          <circle cx="208" cy={y + 12} r="3.5" fill={idx === 1 ? '#06B6D4' : '#1D4ED8'} />
          <rect x="218" y={y + 9} width="56" height="5" rx="2.5" fill="#93C5FD" />
        </g>
      ))}
    </svg>
  );
}

function LogisticsVisual({ shouldReduceMotion }) {
  return (
    <svg
      viewBox="0 0 320 200"
      className="w-full h-auto select-none"
      role="img"
      aria-label="Organised warehouse and fleet dispatch supply chain illustration"
    >
      <rect x="8" y="8" width="304" height="184" rx="10" fill="#FFFFFF" stroke="#E2E8F0" />
      {/* Route & Dispatch Map Canvas */}
      <rect x="22" y="24" width="166" height="152" rx="8" fill="#F8FAFC" stroke="#CBD5E1" />
      <motion.path
        d="M40 142 C72 138, 86 72, 118 76 C144 80, 146 50, 170 46"
        fill="none"
        stroke="#1D4ED8"
        strokeWidth="2.2"
        strokeLinecap="round"
        initial={{ pathLength: shouldReduceMotion ? 1 : 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.65, ease: EASE }}
      />
      {[
        { cx: 40, cy: 142, label: 'Hub A' },
        { cx: 118, cy: 76, label: 'Cross-Dock' },
        { cx: 170, cy: 46, label: 'Delivery' },
      ].map((pt) => (
        <g key={pt.label}>
          <circle cx={pt.cx} cy={pt.cy} r="5.5" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="1.6" />
          <text x={pt.cx} y={pt.cy + 16} textAnchor="middle" fontSize="7.5" fontWeight="600" fill="#475569" fontFamily="Inter, sans-serif">
            {pt.label}
          </text>
        </g>
      ))}

      {/* Warehouse Bay Rack Matrix */}
      <rect x="200" y="24" width="98" height="152" rx="8" fill="#FFFFFF" stroke="#93C5FD" />
      <text x="210" y="42" fontSize="8.5" fontWeight="700" fill="#0F172A" fontFamily="Plus Jakarta Sans, sans-serif">
        Warehouse SLA
      </text>
      <g>
        {[0, 1, 2].map((row) =>
          [0, 1, 2].map((col) => (
            <rect
              key={`${row}-${col}`}
              x={212 + col * 26}
              y={56 + row * 28}
              width="20"
              height="20"
              rx="4"
              fill={(row + col) % 2 === 0 ? '#EFF6FF' : '#ECFEFF'}
              stroke="#BFDBFE"
            />
          ))
        )}
      </g>
      <rect x="212" y="146" width="74" height="16" rx="4" fill="#1D4ED8" />
    </svg>
  );
}

function EducationVisual({ shouldReduceMotion }) {
  return (
    <svg
      viewBox="0 0 320 200"
      className="w-full h-auto select-none"
      role="img"
      aria-label="Academic campus and public service digital portal illustration"
    >
      <rect x="8" y="8" width="304" height="184" rx="10" fill="#FFFFFF" stroke="#E2E8F0" />
      {/* Campus / Institutional Architecture */}
      <rect x="22" y="24" width="136" height="152" rx="8" fill="#F8FAFC" stroke="#CBD5E1" />
      <path d="M36 62 L90 36 L144 62 Z" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="1.2" />
      <rect x="44" y="66" width="92" height="58" rx="4" fill="#FFFFFF" stroke="#CBD5E1" />
      {[56, 84, 112].map((x) => (
        <rect key={x} x={x} y="76" width="12" height="36" rx="2" fill="#EFF6FF" stroke="#93C5FD" />
      ))}
      <rect x="36" y="136" width="108" height="24" rx="5" fill="#ECFEFF" stroke="#A5F3FC" />
      <text x="90" y="151" textAnchor="middle" fontSize="8" fontWeight="700" fill="#0E7490" fontFamily="Plus Jakarta Sans, sans-serif">
        Citizen &amp; Student Hub
      </text>

      {/* Admissions & Grant Portal */}
      <rect x="172" y="24" width="126" height="152" rx="8" fill="#FFFFFF" stroke="#93C5FD" />
      <text x="184" y="44" fontSize="8.5" fontWeight="700" fill="#0F172A" fontFamily="Plus Jakarta Sans, sans-serif">
        Digital Admissions
      </text>
      {[58, 92, 126].map((y, idx) => (
        <motion.g
          key={y}
          initial={{ opacity: shouldReduceMotion ? 1 : 0, y: shouldReduceMotion ? 0 : 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: idx * 0.08, ease: EASE }}
        >
          <rect x="184" y={y} width="102" height="24" rx="5" fill="#F8FAFC" stroke="#E2E8F0" />
          <circle cx="196" cy={y + 12} r="4" fill={idx === 2 ? '#06B6D4' : '#1D4ED8'} />
          <rect x="208" y={y + 9} width="66" height="5" rx="2.5" fill="#CBD5E1" />
        </motion.g>
      ))}
    </svg>
  );
}

export const INDUSTRY_VISUAL_MAP = {
  'manufacturing': ManufacturingVisual,
  'banking-finance': BankingVisual,
  'retail-fmcg': RetailVisual,
  'healthcare-pharma': HealthcareVisual,
  'logistics-supply-chain': LogisticsVisual,
  'education-public-sector': EducationVisual,
};

