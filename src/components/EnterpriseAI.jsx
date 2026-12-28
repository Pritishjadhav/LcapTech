import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Layers,
  Sparkles,
} from 'lucide-react';
import { ENTERPRISE_AI_CONTENT } from '../data/content';
import { getIcon } from './ui/icons';

const AI_EASE = [0.22, 1, 0.36, 1];

export function EnterpriseAI() {
  const {
    eyebrow,
    headingLine1,
    headingLine2,
    description,
    useCasesTitle,
    useCases,
    benefitsTitle,
    benefitsNote,
    benefits,
    architectureTitle,
    architectureSubtitle,
    layers,
    roadmapTitle,
    roadmap,
  } = ENTERPRISE_AI_CONTENT;

  const shouldReduceMotion = useReducedMotion();
  const [selectedLayerCode, setSelectedLayerCode] = useState('L3');
  const [showAllLayers, setShowAllLayers] = useState(true);

  const selectedLayer =
    layers.find((layer) => layer.code === selectedLayerCode) || layers[0];

  const visibleLayers = showAllLayers ? layers : layers.slice(0, 5);

  return (
    <section
      id="enterprise-ai"
      aria-labelledby="enterprise-ai-heading"
      className="bg-[#F8FAFC] dark:bg-[#0F172A] py-14 md:py-20 border-t border-[#E2E8F0] dark:border-[#1E293B]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.5, ease: AI_EASE }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-end pb-8 md:pb-10 border-b border-[#E2E8F0] dark:border-[#1E293B]"
        >
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#DDD6FE] dark:border-[#7C3AED]/40 bg-[#F5F3FF] dark:bg-[#2E1065]/40 px-3 py-1 mb-3">
              <Bot className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C4B5FD]" aria-hidden="true" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6D28D9] dark:text-[#C4B5FD]">
                {eyebrow}
              </span>
            </div>
            <h2
              id="enterprise-ai-heading"
              className="font-heading text-3xl sm:text-4xl lg:text-[40px] font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] leading-[1.12]"
            >
              <span>{headingLine1} </span>
              <span className="text-[#7C3AED] dark:text-[#A78BFA]">{headingLine2}</span>
            </h2>
          </div>

          <div className="lg:col-span-5">
            <p className="text-sm sm:text-base text-[#475569] dark:text-[#CBD5E1] leading-relaxed lg:text-right">
              {description}
            </p>
          </div>
        </motion.div>

        {/* Six Compact Interactive Use Cases */}
        <div className="pt-8">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#6D28D9] dark:text-[#C4B5FD] mb-4">
            {useCasesTitle}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {useCases.map((uc) => {
              const Icon = getIcon(uc.icon);
              return (
                <div
                  key={uc.id}
                  className="group rounded-xl border border-[#E2E8F0] dark:border-[#243247] bg-[#FFFFFF] dark:bg-[#131D2E] p-4 hover:border-[#C4B5FD] dark:hover:border-[#8B5CF6]/60 transition-colors"
                >
                  <div className="flex items-start gap-3">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DDD6FE] dark:border-[#7C3AED]/40 bg-[#F5F3FF] dark:bg-[#2E1065]/50 text-[#7C3AED] dark:text-[#C4B5FD]">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="font-heading text-[14.5px] font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                        {uc.title}
                      </h3>
                      <p className="mt-1 text-[12.5px] leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
                        {uc.description}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Business Value Strip */}
        <div className="mt-6 rounded-2xl border border-[#DDD6FE]/80 dark:border-[#4C1D95]/60 bg-[#FFFFFF] dark:bg-[#131D2E] p-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#6D28D9] dark:text-[#C4B5FD]">
                {benefitsTitle}
              </p>
              <p className="mt-1 text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                {benefitsNote}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {benefits.map((b) => (
                <span
                  key={b}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD6FE] dark:border-[#5B21B6]/60 bg-[#F5F3FF] dark:bg-[#2E1065]/50 px-3 py-1 text-[12px] font-semibold text-[#5B21B6] dark:text-[#DDD6FE]"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#A78BFA]" aria-hidden="true" />
                  <span>{b}</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Interactive 11-Layer AI Architecture */}
        <div className="mt-8 rounded-2xl border border-[#E2E8F0] dark:border-[#243247] bg-[#FFFFFF] dark:bg-[#131D2E] p-5 sm:p-6 shadow-[0_10px_30px_-18px_rgba(15,23,42,0.12)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#F1F5F9] dark:border-[#1E293B]">
            <div>
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#7C3AED] dark:text-[#A78BFA]" aria-hidden="true" />
                <h3 className="font-heading text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                  {architectureTitle}
                </h3>
              </div>
              <p className="mt-0.5 text-[12.5px] text-[#64748B] dark:text-[#94A3B8]">
                {architectureSubtitle}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowAllLayers((prev) => !prev)}
              className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-lg border border-[#DDD6FE] dark:border-[#5B21B6]/60 bg-[#F5F3FF] dark:bg-[#2E1065]/50 px-3 py-1.5 text-xs font-semibold text-[#6D28D9] dark:text-[#DDD6FE] hover:bg-[#EDE9FE] dark:hover:bg-[#4C1D95]/60 transition-colors"
            >
              <span>{showAllLayers ? 'Compact View (L1–L5)' : 'Show All 11 Layers'}</span>
              {showAllLayers ? (
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Layer Stack (L1..L11) */}
            <div className="lg:col-span-7 space-y-1.5" role="list" aria-label="11-Layer AI Architecture">
              {visibleLayers.map((layer, idx) => {
                const isSelected = layer.code === selectedLayer.code;
                return (
                  <button
                    key={layer.code}
                    type="button"
                    onClick={() => setSelectedLayerCode(layer.code)}
                    onMouseEnter={() => setSelectedLayerCode(layer.code)}
                    aria-pressed={isSelected}
                    className={[
                      'w-full flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2 text-left transition-all duration-150',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]',
                      isSelected
                        ? 'border-[#7C3AED] dark:border-[#A78BFA] bg-[#F5F3FF] dark:bg-[#2E1065]/65 shadow-xs'
                        : 'border-[#E2E8F0] dark:border-[#243247] bg-[#F8FAFC] dark:bg-[#0F172A] hover:border-[#C4B5FD] dark:hover:border-[#7C3AED]/60',
                    ].join(' ')}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={[
                          'inline-flex h-6 w-8 shrink-0 items-center justify-center rounded-md font-mono text-[11px] font-bold',
                          isSelected
                            ? 'bg-[#7C3AED] text-white'
                            : 'bg-[#EDE9FE] text-[#6D28D9] dark:bg-[#1E293B] dark:text-[#C4B5FD]',
                        ].join(' ')}
                      >
                        {layer.code}
                      </span>
                      <span className="text-[13px] font-bold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                        {layer.component}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="hidden sm:inline text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                        {layer.purpose}
                      </span>
                      <span
                        className={`h-1.5 w-1.5 rounded-full transition-opacity ${
                          isSelected ? 'bg-[#7C3AED] dark:bg-[#A78BFA] opacity-100' : 'bg-[#CBD5E1] opacity-40'
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                    {idx < visibleLayers.length - 1 ? null : null}
                  </button>
                );
              })}
            </div>

            {/* Selected Layer Detail Card */}
            <div className="lg:col-span-5 lg:sticky lg:top-24">
              <AnimatePresence mode="wait">
                <motion.div
                  key={selectedLayer.code}
                  initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
                  transition={{ duration: shouldReduceMotion ? 0 : 0.18 }}
                  className="rounded-2xl border border-[#DDD6FE] dark:border-[#5B21B6]/60 bg-gradient-to-br from-[#F5F3FF] via-[#FFFFFF] to-[#F8FAFC] dark:from-[#1E1B4B]/60 dark:via-[#162235] dark:to-[#0F172A] p-5"
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#7C3AED] px-2.5 py-0.5 font-mono text-[11px] font-bold text-white">
                      {selectedLayer.code} · {selectedLayer.tier}
                    </span>
                    <Sparkles className="w-4 h-4 text-[#7C3AED] dark:text-[#C4B5FD]" aria-hidden="true" />
                  </div>

                  <h4 className="font-heading text-xl font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                    {selectedLayer.component}
                  </h4>
                  <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-[#6D28D9] dark:text-[#C4B5FD]">
                    {selectedLayer.purpose}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
                    {selectedLayer.detail}
                  </p>

                  <div className="mt-5 pt-3 border-t border-[#DDD6FE]/70 dark:border-[#312E81]/60 flex items-center justify-between text-[11.5px] text-[#64748B] dark:text-[#94A3B8]">
                    <span>Architecture Showcase</span>
                    <span>Layer {selectedLayer.code} of L11</span>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Strategic AI Roadmap */}
        <div className="mt-8">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#6D28D9] dark:text-[#C4B5FD] mb-4">
            {roadmapTitle}
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {roadmap.map((stage, idx) => (
              <div
                key={stage.step}
                className="relative rounded-xl border border-[#E2E8F0] dark:border-[#243247] bg-[#FFFFFF] dark:bg-[#131D2E] p-4 sm:p-5 flex items-start gap-3.5"
              >
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#7C3AED] text-xs font-bold text-white">
                  {stage.step}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-heading text-[15px] font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                      {stage.title}
                    </h4>
                    {idx < roadmap.length - 1 ? (
                      <ArrowRight className="hidden md:block w-4 h-4 text-[#A78BFA] shrink-0" aria-hidden="true" />
                    ) : null}
                  </div>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
                    {stage.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
