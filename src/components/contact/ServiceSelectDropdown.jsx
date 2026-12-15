import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  Bot,
  Briefcase,
  Check,
  ChevronDown,
  Link2,
  MessageCircle,
  Palette,
} from 'lucide-react';
import {
  MendixLogo,
  MicrosoftFabricLogo,
  PowerAppsLogo,
  PowerAutomateLogo,
  PowerBILogo,
  PowerPlatformLogo,
} from '../ui/PlatformLogos';

const DROPDOWN_EASE = [0.22, 1, 0.36, 1];

const SERVICE_ICON_MAP = {
  'Power BI & Analytics': () => <PowerBILogo className="w-4 h-4 shrink-0" />,
  'Microsoft Fabric Implementation': () => <MicrosoftFabricLogo className="w-4 h-4 shrink-0" />,
  'Power Apps Development': () => <PowerAppsLogo className="w-4 h-4 shrink-0" />,
  'Power Automate & Workflows': () => <PowerAutomateLogo className="w-4 h-4 shrink-0" />,
  'Mendix Development': () => <MendixLogo className="w-4 h-4 shrink-0" />,
  'Agentic AI': () => <Bot className="w-4 h-4 shrink-0 text-[#0891B2]" strokeWidth={2} />,
  'Integration & Migration': () => <Link2 className="w-4 h-4 shrink-0 text-[#1D4ED8]" strokeWidth={2} />,
  'UI/UX, Web & Graphic Design': () => <Palette className="w-4 h-4 shrink-0 text-[#7C3AED]" strokeWidth={2} />,
  'Full Power Platform Suite': () => <PowerPlatformLogo className="w-4 h-4 shrink-0" />,
  'Other / General Enquiry': () => <MessageCircle className="w-4 h-4 shrink-0 text-[#0F766E]" strokeWidth={2} />,
};

const renderDefaultIcon = () => (
  <Briefcase className="w-4 h-4 shrink-0 text-[#64748B]" strokeWidth={2} />
);

/**
 * Clean, solid-white accessible dropdown for Service of Interest.
 * Features single-line options, subtle blue hover state, blue checkmark,
 * keyboard navigation, smart upward fallback, and 320px scroll cap.
 */
export function ServiceSelectDropdown({
  id = 'contact-service',
  options,
  value,
  error,
  touched,
  onChange,
  onBlur,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [hoveredIndex, setHoveredIndex] = useState(null);
  const [activeIndex, setActiveIndex] = useState(() => {
    const idx = options.indexOf(value);
    return idx >= 0 ? idx : 0;
  });
  const [openUpward, setOpenUpward] = useState(false);

  const shouldReduceMotion = useReducedMotion();
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const optionRefs = useRef([]);
  const listboxId = useId();

  const hasValue = Boolean(value);
  const hasError = Boolean(error && touched);
  const renderSelectedIcon = value
    ? SERVICE_ICON_MAP[value] ?? renderDefaultIcon
    : null;

  const updatePlacement = () => {
    if (!triggerRef.current || typeof window === 'undefined') return;
    const rect = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    // Prefer opening below whenever sufficient space (332px) is available
    setOpenUpward(spaceBelow < 332 && spaceAbove > spaceBelow);
  };

  const closeMenu = (notifyBlur = false) => {
    setIsOpen(false);
    setHoveredIndex(null);
    if (notifyBlur) {
      onBlur?.({ target: { name: 'service', value } });
    }
  };

  const openMenu = () => {
    updatePlacement();
    const idx = options.indexOf(value);
    setActiveIndex(idx >= 0 ? idx : 0);
    setIsOpen(true);
  };

  const handleSelect = (option) => {
    onChange?.({ target: { name: 'service', value: option } });
    setIsOpen(false);
    setHoveredIndex(null);
    triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!isOpen) return undefined;

    const handlePointerDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        closeMenu(true);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeMenu(true);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', updatePlacement);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', updatePlacement);
    };
  }, [isOpen, value]);

  useEffect(() => {
    if (!isOpen) return;
    const node = optionRefs.current[activeIndex];
    if (node && typeof node.scrollIntoView === 'function') {
      node.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex, isOpen]);

  const handleTriggerKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        openMenu();
      } else {
        setActiveIndex((prev) => (prev + 1) % options.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        openMenu();
      } else {
        setActiveIndex((prev) => (prev - 1 + options.length) % options.length);
      }
    } else if (e.key === 'Home' && isOpen) {
      e.preventDefault();
      setActiveIndex(0);
    } else if (e.key === 'End' && isOpen) {
      e.preventDefault();
      setActiveIndex(options.length - 1);
    } else if ((e.key === 'Enter' || e.key === ' ') && isOpen) {
      e.preventDefault();
      const chosen = options[activeIndex];
      if (chosen) handleSelect(chosen);
    } else if (e.key === 'Tab' && isOpen) {
      closeMenu(true);
    }
  };

  const highlightIdx = hoveredIndex !== null ? hoveredIndex : activeIndex;

  return (
    <div ref={containerRef} className={`relative ${isOpen ? 'z-50' : 'z-10'}`}>
      {/* Solid White Trigger Input */}
      <button
        ref={triggerRef}
        id={id}
        name="service"
        type="button"
        role="combobox"
        aria-label={value ? `Service of Interest: ${value}` : 'Service of Interest'}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-activedescendant={isOpen ? `${listboxId}-opt-${activeIndex}` : undefined}
        aria-invalid={error ? 'true' : 'false'}
        aria-describedby={error ? `${id}-error` : undefined}
        onClick={() => (isOpen ? closeMenu(true) : openMenu())}
        onKeyDown={handleTriggerKeyDown}
        onBlur={(e) => {
          if (!isOpen && !containerRef.current?.contains(e.relatedTarget)) {
            onBlur?.({ target: { name: 'service', value } });
          }
        }}
        style={{ backgroundColor: '#FFFFFF' }}
        className={`relative w-full text-left rounded-[12px] border bg-[#FFFFFF] pl-10 pr-10 pt-6 pb-2 min-h-[54px] transition-colors duration-150 focus:outline-none ${
          hasError
            ? 'border-red-500 ring-2 ring-red-500/15'
            : isOpen
              ? 'border-[#1D4ED8] ring-2 ring-[#1D4ED8]/15'
              : 'border-[#CBD5E1] hover:border-[#94A3B8] focus-visible:border-[#1D4ED8] focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/15'
        }`}
      >
        {/* Left Icon */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center"
        >
          {renderSelectedIcon ? (
            renderSelectedIcon()
          ) : (
            <Briefcase
              className={`w-4 h-4 transition-colors duration-150 ${
                hasError ? 'text-red-500' : isOpen ? 'text-[#1D4ED8]' : 'text-[#64748B]'
              }`}
            />
          )}
        </span>

        {/* Floating Label */}
        <span
          className={`pointer-events-none absolute left-10 transition-all duration-150 ${
            isOpen || hasValue
              ? `top-2 text-[11px] font-semibold tracking-wide ${
                  hasError ? 'text-red-600' : 'text-[#1D4ED8]'
                }`
              : 'top-1/2 -translate-y-1/2 text-sm font-medium text-[#64748B]'
          }`}
        >
          Service of Interest <span className="text-red-600" aria-hidden="true">*</span>
        </span>

        {/* Selected Value */}
        <span
          className={`block truncate text-sm sm:text-[15px] font-medium ${
            hasValue ? 'text-[#0F172A]' : 'text-transparent'
          }`}
        >
          {value || 'Select a service...'}
        </span>

        {/* 180° Rotating Chevron */}
        <motion.span
          aria-hidden="true"
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.18, ease: DROPDOWN_EASE }}
          className={`pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 inline-flex ${
            isOpen ? 'text-[#1D4ED8]' : 'text-[#64748B]'
          }`}
        >
          <ChevronDown className="w-4 h-4" />
        </motion.span>
      </button>

      {/* Solid 100% Opaque White Dropdown Menu */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            id={listboxId}
            role="listbox"
            aria-label="Services of interest"
            initial={
              shouldReduceMotion
                ? { opacity: 1 }
                : { opacity: 0, y: openUpward ? 4 : -4 }
            }
            animate={{ opacity: 1, y: 0 }}
            exit={
              shouldReduceMotion
                ? { opacity: 0 }
                : { opacity: 0, y: openUpward ? 4 : -4 }
            }
            transition={{ duration: shouldReduceMotion ? 0 : 0.17, ease: DROPDOWN_EASE }}
            style={{ backgroundColor: '#FFFFFF' }}
            className={`absolute inset-x-0 z-50 rounded-[12px] border border-[#E2E8F0] bg-[#FFFFFF] shadow-[0_14px_34px_-10px_rgba(15,23,42,0.14),0_4px_12px_-4px_rgba(15,23,42,0.06)] overflow-hidden ${
              openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
            }`}
          >
            <style>{`
              .lcap-service-scroll::-webkit-scrollbar { width: 5px; }
              .lcap-service-scroll::-webkit-scrollbar-track { background: #FFFFFF; }
              .lcap-service-scroll::-webkit-scrollbar-thumb {
                background-color: #CBD5E1;
                border-radius: 9999px;
              }
              .lcap-service-scroll::-webkit-scrollbar-thumb:hover {
                background-color: #94A3B8;
              }
            `}</style>

            <ul
              className="lcap-service-scroll max-h-[320px] overflow-y-auto p-1.5 bg-[#FFFFFF]"
              style={{ scrollbarWidth: 'thin', scrollbarColor: '#CBD5E1 #FFFFFF' }}
            >
              {options.map((option, idx) => {
                const renderIcon = SERVICE_ICON_MAP[option] ?? renderDefaultIcon;
                const isSelected = value === option;
                const isHighlighted = highlightIdx === idx;

                return (
                  <li
                    key={option}
                    id={`${listboxId}-opt-${idx}`}
                    ref={(el) => {
                      optionRefs.current[idx] = el;
                    }}
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => {
                      setHoveredIndex(idx);
                      setActiveIndex(idx);
                    }}
                    onMouseLeave={() => setHoveredIndex(null)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleSelect(option)}
                    className={`flex items-center justify-between gap-3 rounded-[8px] px-3 py-2.5 cursor-pointer select-none transition-colors duration-100 ${
                      isSelected || isHighlighted
                        ? 'bg-[#EFF6FF]'
                        : 'bg-[#FFFFFF] hover:bg-[#EFF6FF]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {renderIcon()}
                      <span
                        className={`text-sm truncate ${
                          isSelected
                            ? 'font-semibold text-[#1D4ED8]'
                            : 'font-medium text-[#0F172A]'
                        }`}
                      >
                        {option}
                      </span>
                    </div>

                    {isSelected && (
                      <Check
                        className="w-4 h-4 shrink-0 text-[#1D4ED8]"
                        strokeWidth={2.5}
                        aria-hidden="true"
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Inline Validation Error */}
      <AnimatePresence initial={false}>
        {error && (
          <motion.p
            id={`${id}-error`}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className="mt-1.5 flex items-center gap-1.5 text-xs sm:text-sm text-red-600"
          >
            <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
