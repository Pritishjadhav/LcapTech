import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Database,
  FileSpreadsheet,
  Globe,
  Layers,
  Lock,
  Pause,
  Play,
  Server,
  ShieldCheck,
  Sparkles,
  Table2,
  Users,
} from 'lucide-react';
import { MicrosoftFabricLogo, PowerBILogo } from '../ui/PlatformLogos';
import { useTheme } from '../../context/ThemeContext';

const STUDIO_EASE = [0.22, 1, 0.36, 1];

const CYCLE_PHASES = [
  { id: 'raw', label: '01 · Activating Fragmented Enterprise Sources', durationMs: 1300 },
  { id: 'ingest', label: '02 · Structuring Schemas via Power Query & ETL', durationMs: 1400 },
  { id: 'fabric', label: '03 · Illuminating OneLake & Semantic Governance', durationMs: 1500 },
  { id: 'bi', label: '04 · Populating Governed Power BI Intelligence', durationMs: 1800 },
  { id: 'hold', label: '05 · Connected End-to-End Intelligence Active', durationMs: 2200 },
];

const RAW_SOURCES = [
  { id: 'erp', name: 'ERP Systems', detail: 'SAP · Finance Ledger', icon: Server, tint: 'bg-[#FFFBEB] text-[#B45309] dark:bg-[#1C2B40] dark:text-[#FBBF24]' },
  { id: 'crm', name: 'CRM Platforms', detail: 'Accounts · Pipeline', icon: Users, tint: 'bg-[#EFF6FF] text-[#1D4ED8] dark:bg-[#1C2B40] dark:text-[#60A5FA]' },
  { id: 'sql', name: 'SQL Databases', detail: 'Core Operations DB', icon: Database, tint: 'bg-[#F8FAFC] text-[#0F172A] dark:bg-[#1C2B40] dark:text-[#F1F5F9]' },
  { id: 'excel', name: 'Excel Spreadsheets', detail: 'Regional Workbooks', icon: FileSpreadsheet, tint: 'bg-[#F0FDF9] text-[#0F766E] dark:bg-[#1C2B40] dark:text-[#34D399]' },
  { id: 'apis', name: 'Enterprise APIs', detail: 'REST · Telemetry Feeds', icon: Globe, tint: 'bg-[#ECFEFF] text-[#0E7490] dark:bg-[#1C2B40] dark:text-[#22D3EE]' },
];

const BAR_DATA = [
  { label: 'Q1', height: 42 },
  { label: 'Q2', height: 58 },
  { label: 'Q3', height: 74 },
  { label: 'Q4', height: 92 },
];

function ZoneBridge({ active, accentColor = '#1D4ED8', shouldReduceMotion }) {
  return (
    <div
      aria-hidden="true"
      className="flex items-center justify-center py-0.5 lg:py-0"
    >
      {/* Mobile / Tablet vertical bridge */}
      <div className="relative h-6 w-px bg-[#E2E8F0] lg:hidden overflow-hidden">
        <motion.div
          className="absolute inset-x-0 top-0 h-1/2 rounded-full"
          style={{ background: `linear-gradient(to bottom, transparent, ${accentColor}, transparent)` }}
          animate={
            active && !shouldReduceMotion
              ? { y: ['-100%', '200%'], opacity: [0.3, 1, 0.3] }
              : { y: '40%', opacity: active ? 0.9 : 0.25 }
          }
          transition={{ duration: 1.4, repeat: active && !shouldReduceMotion ? Infinity : 0, ease: STUDIO_EASE }}
        />
      </div>

      {/* Desktop horizontal bridge */}
      <div className="hidden lg:flex flex-col items-center justify-center gap-6 w-full">
        {[0, 1, 2].map((track) => (
          <div key={track} className="relative w-full h-px bg-[#E2E8F0] overflow-hidden">
            <motion.div
              className="absolute inset-y-0 left-0 w-3/4 rounded-full"
              style={{ background: `linear-gradient(to right, transparent, ${accentColor}, transparent)` }}
              animate={
                active && !shouldReduceMotion
                  ? { x: ['-100%', '160%'], opacity: [0.25, 1, 0.25] }
                  : { x: '15%', opacity: active ? 0.85 : 0.2 }
              }
              transition={{
                duration: 1.5,
                delay: track * 0.14,
                repeat: active && !shouldReduceMotion ? Infinity : 0,
                ease: STUDIO_EASE,
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Integrated 3-zone Data Transformation Studio (Raw Data -> Fabric Processing -> Power BI).
 */
export function DataTransformationStudio({
  activeCapability,
  isInView,
  shouldReduceMotion,
}) {
  const [phaseIndex, setPhaseIndex] = useState(4);
  const [isPaused, setIsPaused] = useState(false);

  const animationsEnabled = isInView && !shouldReduceMotion && !isPaused;

  useEffect(() => {
    if (!animationsEnabled) {
      return undefined;
    }

    const currentDuration = CYCLE_PHASES[phaseIndex]?.durationMs ?? 1500;
    const timer = window.setTimeout(() => {
      setPhaseIndex((prev) => (prev + 1) % CYCLE_PHASES.length);
    }, currentDuration);

    return () => window.clearTimeout(timer);
  }, [animationsEnabled, phaseIndex]);

  const currentPhase = shouldReduceMotion ? 'hold' : CYCLE_PHASES[phaseIndex].id;

  const isRawHighlighted =
    !activeCapability && (currentPhase === 'raw' || currentPhase === 'hold');

  const isIngestBridgeActive =
    activeCapability === 'modelling' ||
    (!activeCapability && (currentPhase === 'ingest' || currentPhase === 'raw' || currentPhase === 'hold'));

  const isTransformHighlighted =
    activeCapability === 'modelling' ||
    (!activeCapability && (currentPhase === 'ingest' || currentPhase === 'hold'));

  const isFabricHighlighted =
    activeCapability === 'fabric' ||
    (!activeCapability && (currentPhase === 'fabric' || currentPhase === 'hold'));

  const isSemanticHighlighted =
    activeCapability === 'dax' ||
    activeCapability === 'fabric' ||
    (!activeCapability && (currentPhase === 'fabric' || currentPhase === 'hold'));

  const isGovernanceHighlighted =
    activeCapability === 'governance' ||
    (!activeCapability && (currentPhase === 'fabric' || currentPhase === 'hold'));

  const isBiBridgeActive =
    activeCapability === 'dax' ||
    activeCapability === 'fabric' ||
    (!activeCapability && (currentPhase === 'fabric' || currentPhase === 'bi' || currentPhase === 'hold'));

  const isDashboardHighlighted =
    activeCapability === 'dax' ||
    (!activeCapability && (currentPhase === 'bi' || currentPhase === 'hold'));

  const isTableOrganised =
    activeCapability === 'modelling' ||
    shouldReduceMotion ||
    currentPhase === 'ingest' ||
    currentPhase === 'fabric' ||
    currentPhase === 'bi' ||
    currentPhase === 'hold';

  const { isDark } = useTheme();

  const palette = isDark
    ? {
        rawBorderActive: '#60A5FA',
        rawBorderIdle: '#334155',
        rawBgActive: '#22334A',
        rawBgIdle: '#1B293D',
        etlBorderActive: '#60A5FA',
        etlBorderIdle: '#334155',
        etlBgActive: '#22334A',
        etlBgIdle: '#1B293D',
        etlBar1Active: '#60A5FA',
        etlBar1Idle: '#475569',
        etlBar2Active: '#38BDF8',
        etlBar2Idle: '#334155',
        fabricBorderActive: '#34D399',
        fabricBorderIdle: '#334155',
        fabricBgActive: '#19323C',
        fabricBgIdle: '#1B293D',
        tierBorderActive: '#34D399',
        tierBorderIdle: '#334155',
        tierBg: '#22334A',
        semBorderActive: '#60A5FA',
        semBorderIdle: '#334155',
        semBgActive: '#22334A',
        semBgIdle: '#1B293D',
        chartTick: '#94A3B8',
        chartDotStroke: '#111C2E',
      }
    : {
        rawBorderActive: '#93C5FD',
        rawBorderIdle: '#E2E8F0',
        rawBgActive: '#EFF6FF',
        rawBgIdle: '#F8FAFC',
        etlBorderActive: '#1D4ED8',
        etlBorderIdle: '#E2E8F0',
        etlBgActive: '#EFF6FF',
        etlBgIdle: '#F8FAFC',
        etlBar1Active: '#2563EB',
        etlBar1Idle: '#CBD5E1',
        etlBar2Active: '#60A5FA',
        etlBar2Idle: '#E2E8F0',
        fabricBorderActive: '#0D9488',
        fabricBorderIdle: '#E2E8F0',
        fabricBgActive: '#F0FDF9',
        fabricBgIdle: '#ECFEFF',
        tierBorderActive: '#14B8A6',
        tierBorderIdle: '#CBD5E1',
        tierBg: '#FFFFFF',
        semBorderActive: '#1D4ED8',
        semBorderIdle: '#E2E8F0',
        semBgActive: '#EFF6FF',
        semBgIdle: '#F8FAFC',
        chartTick: '#64748B',
        chartDotStroke: '#FFFFFF',
      };

  const statusText = activeCapability
    ? {
        modelling: 'Highlighted · Data Modelling & Power Query (ETL)',
        dax: 'Highlighted · Semantic Model, DAX Measures & Dashboard',
        fabric: 'Highlighted · Microsoft Fabric OneLake & Lakehouse Layers',
        governance: 'Highlighted · Row-Level Security, Labels & Governance',
      }[activeCapability]
    : shouldReduceMotion
      ? 'Connected End-to-End Architecture'
      : CYCLE_PHASES[phaseIndex].label;

  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-sm overflow-hidden">
      {/* Studio Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 sm:px-6 py-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            aria-hidden="true"
            className="inline-block h-2 w-2 rounded-full bg-[#1D4ED8] shrink-0"
          />
          <span className="text-xs font-semibold tracking-wide text-[#0F172A] truncate">
            {statusText}
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="inline-flex items-center rounded-full border border-[#E2E8F0] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#64748B]">
            Illustrative Demo
          </span>

          {!shouldReduceMotion && (
            <button
              type="button"
              onClick={() => setIsPaused((prev) => !prev)}
              aria-pressed={isPaused}
              aria-label={isPaused ? 'Resume transformation animation' : 'Pause transformation animation'}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white hover:border-[#1D4ED8]/40 hover:text-[#1D4ED8] px-2.5 py-1 text-[11px] font-semibold text-[#475569] transition-colors duration-250 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
            >
              {isPaused ? (
                <>
                  <Play className="w-3 h-3" aria-hidden="true" />
                  <span>Play</span>
                </>
              ) : (
                <>
                  <Pause className="w-3 h-3" aria-hidden="true" />
                  <span>Pause</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Main Three-Zone Studio Canvas */}
      <div className="p-4 sm:p-6 lg:p-7 bg-[#F8FAFC]/55 dark:bg-[#0B1220]">
        <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_24px_1.55fr_24px_1.3fr] gap-2 lg:gap-0 items-stretch">
          {/* ZONE 01 — RAW DATA SOURCES */}
          <div
            className={`rounded-xl border p-4 transition-all duration-300 ${
              isRawHighlighted
                ? 'border-[#1D4ED8]/45 bg-[#FFFFFF] dark:border-[#60A5FA]/50 dark:bg-[#111C2E] shadow-xs'
                : 'border-[#E2E8F0] bg-[#FFFFFF]/95 dark:border-[#334155] dark:bg-[#111C2E]'
            }`}
          >
            <div className="flex items-center justify-between mb-3.5">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#64748B]">
                  Zone 01
                </p>
                <h3 className="font-heading text-sm font-bold text-[#0F172A]">
                  Raw Enterprise Data
                </h3>
              </div>
              <span className="rounded-md bg-[#FFFBEB] border border-[#FDE68A] px-2 py-0.5 text-[10px] font-semibold text-[#B45309]">
                5 Sources
              </span>
            </div>

            <div className="space-y-2">
              {RAW_SOURCES.map((source, idx) => {
                const SourceIcon = source.icon;
                return (
                  <motion.div
                    key={source.id}
                    animate={{
                      borderColor: isRawHighlighted ? palette.rawBorderActive : palette.rawBorderIdle,
                      backgroundColor: isRawHighlighted ? palette.rawBgActive : palette.rawBgIdle,
                    }}
                    transition={{
                      duration: shouldReduceMotion ? 0 : 0.35,
                      delay: isRawHighlighted && !shouldReduceMotion ? idx * 0.06 : 0,
                      ease: STUDIO_EASE,
                    }}
                    className="flex items-center justify-between gap-2.5 rounded-lg border px-2.5 py-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        aria-hidden="true"
                        className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${source.tint}`}
                      >
                        <SourceIcon className="w-3.5 h-3.5" strokeWidth={1.9} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#0F172A] truncate">
                          {source.name}
                        </p>
                        <p className="text-[10.5px] text-[#64748B] truncate">
                          {source.detail}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1 shrink-0" aria-hidden="true">
                      <span className="h-1 w-4 rounded-full bg-[#CBD5E1]" />
                      <span className="h-1 w-2.5 rounded-full bg-[#93C5FD] ml-auto" />
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>

          <ZoneBridge
            active={isIngestBridgeActive && !isPaused}
            accentColor="#1D4ED8"
            shouldReduceMotion={shouldReduceMotion}
          />

          {/* ZONE 02 — INTELLIGENT DATA PROCESSING (MICROSOFT FABRIC) */}
          <div
            className={`rounded-xl border p-4 flex flex-col justify-between transition-all duration-300 ${
              isTransformHighlighted || isFabricHighlighted || isGovernanceHighlighted
                ? 'border-[#1D4ED8]/45 bg-[#FFFFFF] dark:border-[#60A5FA]/50 dark:bg-[#111C2E] shadow-xs'
                : 'border-[#E2E8F0] bg-[#FFFFFF] dark:border-[#334155] dark:bg-[#111C2E]'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-3.5">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0E7490]">
                  Zone 02
                </p>
                <h3 className="font-heading text-sm font-bold text-[#0F172A]">
                  Intelligent Data Processing
                </h3>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#CCFBF1] bg-[#F0FDF9] dark:border-[#34D399]/30 dark:bg-[#19323C] px-2.5 py-1">
                <MicrosoftFabricLogo className="w-4 h-4" />
                <span className="text-[11px] font-semibold text-[#0F766E] dark:text-[#34D399]">Microsoft Fabric</span>
              </div>
            </div>

            <div className="space-y-3">
              {/* Layer A: Power Query & ETL Transformation (Unstructured -> Structured Table) */}
              <motion.div
                animate={{
                  borderColor: isTransformHighlighted ? palette.etlBorderActive : palette.etlBorderIdle,
                  backgroundColor: isTransformHighlighted ? palette.etlBgActive : palette.etlBgIdle,
                }}
                transition={{ duration: 0.3, ease: STUDIO_EASE }}
                className="rounded-lg border p-3"
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <Table2 className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
                    <span className="text-xs font-bold text-[#0F172A]">
                      Power Query &amp; Schema ETL
                    </span>
                  </div>
                  <span className="text-[10.5px] font-medium text-[#1D4ED8]">
                    Ingest · Cleanse
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-1.5 rounded-md bg-white border border-[#E2E8F0] p-2">
                  {['ID Key', 'Region', 'Ledger', 'Status'].map((col, colIdx) => (
                    <div key={col} className="space-y-1">
                      <span className="block text-[9.5px] font-semibold text-[#64748B] truncate">
                        {col}
                      </span>
                      <motion.span
                        className="block h-1.5 rounded-full bg-[#93C5FD]"
                        animate={{
                          width: isTableOrganised ? '100%' : '56%',
                          backgroundColor: isTableOrganised ? palette.etlBar1Active : palette.etlBar1Idle,
                        }}
                        transition={{
                          duration: shouldReduceMotion ? 0 : 0.6,
                          delay: shouldReduceMotion ? 0 : colIdx * 0.06,
                          ease: STUDIO_EASE,
                        }}
                      />
                      <motion.span
                        className="block h-1.5 rounded-full bg-[#BFDBFE]"
                        animate={{
                          width: isTableOrganised ? '84%' : '44%',
                          backgroundColor: isTableOrganised ? palette.etlBar2Active : palette.etlBar2Idle,
                        }}
                        transition={{
                          duration: shouldReduceMotion ? 0 : 0.6,
                          delay: shouldReduceMotion ? 0 : 0.08 + colIdx * 0.06,
                          ease: STUDIO_EASE,
                        }}
                      />
                    </div>
                  ))}
                </div>
              </motion.div>

              {/* Layer B: OneLake & Lakehouse Architecture */}
              <motion.div
                animate={{
                  borderColor: isFabricHighlighted ? palette.fabricBorderActive : palette.fabricBorderIdle,
                  backgroundColor: isFabricHighlighted ? palette.fabricBgActive : palette.fabricBgIdle,
                }}
                transition={{ duration: 0.3, ease: STUDIO_EASE }}
                className="rounded-lg border p-3"
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <Layers className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                    <span className="text-xs font-bold text-[#0F172A]">
                      OneLake &amp; Lakehouse Architecture
                    </span>
                  </div>
                  <span className="text-[10.5px] font-medium text-[#0F766E]">
                    Unified Delta
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {[
                    { tier: 'Bronze', desc: 'Raw Ingest' },
                    { tier: 'Silver', desc: 'Conformed' },
                    { tier: 'Gold', desc: 'Analytics' },
                  ].map((item, idx) => (
                    <motion.div
                      key={item.tier}
                      animate={{
                        borderColor: isFabricHighlighted ? palette.tierBorderActive : palette.tierBorderIdle,
                        backgroundColor: palette.tierBg,
                      }}
                      transition={{
                        duration: shouldReduceMotion ? 0 : 0.35,
                        delay: isFabricHighlighted && !shouldReduceMotion ? idx * 0.09 : 0,
                        ease: STUDIO_EASE,
                      }}
                      className="rounded-md border px-2 py-1.5 text-center"
                    >
                      <p className="text-[10.5px] font-bold text-[#0F172A]">{item.tier}</p>
                      <p className="text-[9.5px] text-[#64748B]">{item.desc}</p>
                    </motion.div>
                  ))}
                </div>
              </motion.div>

              {/* Layer C: Semantic Modelling & Governance */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <motion.div
                  animate={{
                    borderColor: isSemanticHighlighted ? palette.semBorderActive : palette.semBorderIdle,
                    backgroundColor: isSemanticHighlighted ? palette.semBgActive : palette.semBgIdle,
                  }}
                  transition={{ duration: 0.3, ease: STUDIO_EASE }}
                  className="rounded-lg border px-3 py-2.5"
                >
                  <div className="flex items-center gap-1.5 mb-1">
                    <Sparkles className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
                    <span className="text-[11px] font-bold text-[#0F172A]">
                      Semantic Modelling
                    </span>
                  </div>
                  <p className="text-[10.5px] text-[#64748B] leading-snug">
                    Star schema &amp; DAX measures
                  </p>
                </motion.div>

                <motion.div
                  animate={{
                    borderColor: isGovernanceHighlighted ? palette.semBorderActive : palette.semBorderIdle,
                    backgroundColor: isGovernanceHighlighted ? palette.semBgActive : palette.semBgIdle,
                  }}
                  transition={{ duration: 0.3, ease: STUDIO_EASE }}
                  className="rounded-lg border px-3 py-2.5"
                >
                  <div className="flex items-center gap-1.5 mb-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
                    <span className="text-[11px] font-bold text-[#0F172A]">
                      Data Governance
                    </span>
                  </div>
                  <p className="text-[10.5px] text-[#64748B] leading-snug flex items-center gap-1">
                    <Lock className="w-3 h-3 text-[#64748B] shrink-0" aria-hidden="true" />
                    <span>RLS &amp; sensitivity labels</span>
                  </p>
                </motion.div>
              </div>
            </div>
          </div>

          <ZoneBridge
            active={isBiBridgeActive && !isPaused}
            accentColor="#06B6D4"
            shouldReduceMotion={shouldReduceMotion}
          />

          {/* ZONE 03 — BUSINESS INTELLIGENCE (POWER BI DASHBOARD) */}
          <div
            className={`rounded-xl border p-4 flex flex-col justify-between transition-all duration-300 ${
              isDashboardHighlighted
                ? 'border-[#1D4ED8]/50 bg-[#FFFFFF] dark:border-[#60A5FA]/50 dark:bg-[#111C2E] shadow-xs'
                : 'border-[#E2E8F0] bg-[#FFFFFF] dark:border-[#334155] dark:bg-[#111C2E]'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-3.5">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#B45309]">
                    Zone 03
                  </p>
                  <h3 className="font-heading text-sm font-bold text-[#0F172A]">
                    Business Intelligence
                  </h3>
                </div>
                <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] dark:border-[#FBBF24]/30 dark:bg-[#262420] px-2.5 py-1">
                  <PowerBILogo className="w-4 h-4" />
                  <span className="text-[11px] font-semibold text-[#92400E] dark:text-[#FBBF24]">Power BI</span>
                </div>
              </div>

              {/* Compact KPI Indicators */}
              <div className="grid grid-cols-3 gap-2 mb-3">
                {[
                  { label: 'Model Mode', value: 'DirectLake', accent: 'text-[#0F766E] bg-[#F0FDF9] dark:text-[#34D399] dark:bg-[#19323C]' },
                  { label: 'DAX Layer', value: 'Governed', accent: 'text-[#1D4ED8] bg-[#EFF6FF] dark:text-[#60A5FA] dark:bg-[#22334A]' },
                  { label: 'Access', value: 'RLS Ready', accent: 'text-[#92400E] bg-[#FFFBEB] dark:text-[#FBBF24] dark:bg-[#262420]' },
                ].map((kpi, idx) => (
                  <motion.div
                    key={kpi.label}
                    animate={{
                      opacity: isDashboardHighlighted || currentPhase === 'hold' ? 1 : 0.88,
                    }}
                    transition={{
                      duration: 0.4,
                      delay: shouldReduceMotion ? 0 : idx * 0.08,
                      ease: STUDIO_EASE,
                    }}
                    className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2"
                  >
                    <p className="text-[9.5px] font-medium text-[#64748B] truncate">
                      {kpi.label}
                    </p>
                    <span
                      className={`mt-1 inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${kpi.accent}`}
                    >
                      {kpi.value}
                    </span>
                  </motion.div>
                ))}
              </div>

              {/* Combined Bar + Smooth Line Chart Canvas */}
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]/80 p-3">
                <div className="flex items-center justify-between text-[10px] font-semibold text-[#64748B] mb-2">
                  <span>Executive Trend (Illustrative Sample)</span>
                  <span className="text-[#1D4ED8]">Live Sync</span>
                </div>

                <svg
                  viewBox="0 0 260 112"
                  className="w-full h-auto select-none"
                  role="img"
                  aria-label="Illustrative Power BI bar and spline chart visualization"
                >
                  <defs>
                    <linearGradient id="pbi-studio-bar" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#1D4ED8" />
                      <stop offset="100%" stopColor="#60A5FA" />
                    </linearGradient>
                    <linearGradient id="pbi-studio-amber" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#F59E0B" />
                      <stop offset="100%" stopColor="#FCD34D" />
                    </linearGradient>
                  </defs>

                  {[22, 46, 70, 94].map((y) => (
                    <line key={y} x1="8" y1={y} x2="252" y2={y} className="stroke-[#E2E8F0] dark:stroke-[#304158]" strokeWidth="1" />
                  ))}

                  {BAR_DATA.map((bar, idx) => {
                    const x = 24 + idx * 58;
                    const activeBar = isDashboardHighlighted || currentPhase === 'hold' || shouldReduceMotion;
                    const targetHeight = activeBar ? bar.height * 0.72 : bar.height * 0.42;
                    const targetY = 94 - targetHeight;

                    return (
                      <g key={bar.label}>
                        <motion.rect
                          x={x}
                          width="26"
                          rx="4"
                          fill={idx === BAR_DATA.length - 1 ? 'url(#pbi-studio-amber)' : 'url(#pbi-studio-bar)'}
                          initial={{ y: 94 - bar.height * 0.72, height: bar.height * 0.72 }}
                          animate={{ y: targetY, height: targetHeight }}
                          transition={{
                            duration: shouldReduceMotion ? 0 : 0.9,
                            delay: shouldReduceMotion ? 0 : idx * 0.1,
                            ease: STUDIO_EASE,
                          }}
                        />
                        <text
                          x={x + 13}
                          y="107"
                          textAnchor="middle"
                          fontSize="9"
                          fontWeight="600"
                          fill={palette.chartTick}
                          fontFamily="Inter, sans-serif"
                        >
                          {bar.label}
                        </text>
                      </g>
                    );
                  })}

                  <motion.path
                    d="M37 72 C76 58, 118 52, 154 40 C186 30, 206 24, 211 18"
                    fill="none"
                    stroke="#06B6D4"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    initial={{ pathLength: 1 }}
                    animate={{
                      pathLength:
                        isDashboardHighlighted || currentPhase === 'hold' || shouldReduceMotion ? 1 : 0.45,
                    }}
                    transition={{ duration: shouldReduceMotion ? 0 : 1.1, ease: STUDIO_EASE }}
                  />
                  <motion.circle
                    cx="211"
                    cy="18"
                    r="3.8"
                    fill="#06B6D4"
                    stroke={palette.chartDotStroke}
                    strokeWidth="1.5"
                    animate={{
                      scale: isDashboardHighlighted ? 1.18 : 1,
                    }}
                    transition={{ duration: 0.4, ease: STUDIO_EASE }}
                  />
                </svg>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
              <span className="text-[11px] font-medium text-[#475569]">
                Single governed version of truth
              </span>
              <span className="text-[10.5px] font-semibold text-[#1D4ED8]">
                Decision Ready
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
