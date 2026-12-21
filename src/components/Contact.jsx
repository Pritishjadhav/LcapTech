import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ArrowUpRight,
  Building2,
  Check,
  ExternalLink,
  Loader2,
  Mail,
  MessageSquareText,
  Navigation,
  Phone,
  Send,
  User,
} from 'lucide-react';
import { CONTACT_CONTENT, SITE_INFO } from '../data/content';
import {
  AnimatedClockIcon,
  AnimatedPinIcon,
  Envelope3DIcon,
  HeaderEnvelope3DShowcase,
  PaperPlane3DIcon,
  Phone3DIcon,
  WhatsAppOfficialIcon,
} from './contact/ContactIcons';
import { OfficeGoogleMap } from './contact/OfficeGoogleMap';
import { ServiceSelectDropdown } from './contact/ServiceSelectDropdown';

const CONTACT_EASE = [0.22, 1, 0.36, 1];
const VIEWPORT_ONCE = { once: true, amount: 0.16 };
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+\d\s().-]{7,24}$/;
const CONTACT_API_URL = `${(import.meta.env.VITE_API_URL || '').replace(/\/$/, '')}/api/contact`;
const DEFAULT_ERROR_MESSAGE =
  'Unable to send your message. Please try again or contact us directly at info@lcaptech.com.';

const WHATSAPP_PREFILL = encodeURIComponent(
  "Hello LCAPTECH team, I'd like to discuss a project enquiry."
);
const WHATSAPP_URL = `https://wa.me/917507774878?text=${WHATSAPP_PREFILL}`;
const DIRECTIONS_URL =
  SITE_INFO.mapDirectionsUrl ||
  'https://www.google.com/maps/dir/?api=1&destination=18.50326,73.9252228';

const INITIAL_VALUES = {
  name: '',
  email: '',
  company: '',
  phone: '',
  service: '',
  message: '',
  botcheck: '',
};

function validateField(name, value) {
  const trimmed = (value || '').trim();
  switch (name) {
    case 'name':
      if (!trimmed) return 'Please enter your full name.';
      if (trimmed.length < 2) return 'Full Name must be at least 2 characters.';
      if (trimmed.length > 120) return 'Full Name must not exceed 120 characters.';
      return '';
    case 'email':
      if (!trimmed) return 'Please enter your email address.';
      if (!EMAIL_REGEX.test(trimmed)) return 'Enter an email address in the format you@company.com.';
      if (trimmed.length > 180) return 'Email address must not exceed 180 characters.';
      return '';
    case 'company':
      if (!trimmed) return 'Please enter your company name.';
      if (trimmed.length < 2) return 'Company Name must be at least 2 characters.';
      if (trimmed.length > 150) return 'Company Name must not exceed 150 characters.';
      return '';
    case 'phone': {
      if (!trimmed) return 'Please enter your phone number.';
      const digits = trimmed.replace(/\D/g, '');
      if (!PHONE_REGEX.test(trimmed) || digits.length < 7 || digits.length > 18) {
        return 'Enter a valid phone number (7 to 18 digits).';
      }
      return '';
    }
    case 'service':
      if (!trimmed) return 'Please select a service of interest.';
      return '';
    case 'message':
      if (!trimmed) return 'Please enter your project description.';
      if (trimmed.length < 10) return 'Project Description must be at least 10 characters.';
      if (trimmed.length > 3000) return 'Project Description must not exceed 3000 characters.';
      return '';
    default:
      return '';
  }
}

/**
 * Refined Frosted Floating-Label Input with Active Blue Illumination & Validation Feedback.
 */
function FloatingInput({
  id,
  name,
  type = 'text',
  label,
  required = false,
  icon: Icon,
  value,
  placeholder,
  error,
  touched,
  onChange,
  onBlur,
  ...inputProps
}) {
  const [focused, setFocused] = useState(false);
  const hasValue = Boolean(value && value.length > 0);
  const isFloating = focused || hasValue;
  const hasError = Boolean(error && touched);

  return (
    <div>
      <div
        className={`relative rounded-xl border bg-white/90 transition-all duration-200 ${
          hasError
            ? 'border-red-500 ring-2 ring-red-500/15 bg-red-50/30'
            : focused
              ? 'border-[#1D4ED8] ring-2 ring-[#1D4ED8]/15 shadow-[0_0_0_3px_rgba(29,78,216,0.08)]'
              : 'border-[#CBD5E1]/90 hover:border-[#93C5FD]'
        }`}
      >
        <Icon
          aria-hidden="true"
          className={`pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 transition-colors duration-200 ${
            hasError ? 'text-red-500' : focused ? 'text-[#1D4ED8]' : 'text-[#64748B]'
          }`}
        />

        <label
          htmlFor={id}
          className={`pointer-events-none absolute left-10 transition-all duration-200 ${
            isFloating
              ? `top-2 text-[11px] font-semibold tracking-wide ${
                  hasError ? 'text-red-600' : 'text-[#1D4ED8]'
                }`
              : 'top-1/2 -translate-y-1/2 text-sm font-medium text-[#64748B]'
          }`}
        >
          {label}
          {required && <span className="text-red-600 ml-0.5" aria-hidden="true">*</span>}
        </label>

        <input
          id={id}
          name={name}
          type={type}
          required={required}
          value={value}
          onChange={onChange}
          onFocus={() => setFocused(true)}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={error ? `${id}-error` : undefined}
          placeholder={focused && !hasValue ? placeholder : ''}
          className="w-full rounded-xl bg-transparent pl-10 pr-3.5 pt-6 pb-2 text-sm sm:text-[15px] font-medium text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none min-h-[54px]"
          {...inputProps}
        />
      </div>

      <AnimatePresence initial={false}>
        {error && (
          <motion.p
            id={`${id}-error`}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2 }}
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

export function Contact() {
  const { eyebrow, headingLine1, headingLine2, subtitle, serviceOptions } = CONTACT_CONTENT;
  const [values, setValues] = useState(INITIAL_VALUES);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [status, setStatus] = useState({ type: 'idle', message: '' });
  const [successModalOpen, setSuccessModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [emailHovered, setEmailHovered] = useState(false);
  const [messageFocused, setMessageFocused] = useState(false);

  const sectionRef = useRef(null);
  const formRef = useRef(null);
  const isInView = useInView(sectionRef, { amount: 0.1 });
  const shouldReduceMotion = useReducedMotion();
  const loop = isInView && !shouldReduceMotion;

  useEffect(() => {
    if (!successModalOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setSuccessModalOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [successModalOpen]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues((prev) => ({ ...prev, [name]: value }));

    if (errors[name]) {
      const nextErr = validateField(name, value);
      setErrors((prev) => ({ ...prev, [name]: nextErr }));
    }
  };

  const handleBlur = (e) => {
    const { name, value } = e.target;
    setTouched((prev) => ({ ...prev, [name]: true }));
    const fieldError = validateField(name, value);
    setErrors((prev) => ({ ...prev, [name]: fieldError }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    const fieldsToValidate = ['name', 'email', 'company', 'phone', 'service', 'message'];
    const nextErrors = {};
    const nextTouched = { ...touched };

    for (const field of fieldsToValidate) {
      nextTouched[field] = true;
      const err = validateField(field, values[field]);
      if (err) nextErrors[field] = err;
    }

    setTouched(nextTouched);
    setErrors(nextErrors);

    const firstInvalidKey = fieldsToValidate.find((f) => nextErrors[f]);
    if (firstInvalidKey) {
      const el = formRef.current?.querySelector(`[name="${firstInvalidKey}"]`);
      el?.focus();
      return;
    }

    setSubmitting(true);
    setStatus({ type: 'idle', message: '' });

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 15000);

    try {
      const response = await fetch(CONTACT_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        signal: controller.signal,
        body: JSON.stringify({
          name: values.name.trim(),
          email: values.email.trim(),
          company: values.company.trim(),
          phone: values.phone.trim(),
          service: values.service,
          message: values.message.trim(),
          botcheck: values.botcheck,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok || data.success !== true) {
        if (data.fieldErrors && typeof data.fieldErrors === 'object') {
          setErrors((prev) => ({ ...prev, ...data.fieldErrors }));
        }
        const errMsg =
          response.status === 429 && data.error
            ? data.error
            : response.status === 400 && data.error
              ? data.error
              : DEFAULT_ERROR_MESSAGE;
        setStatus({ type: 'error', message: errMsg });
        return;
      }

      setValues(INITIAL_VALUES);
      setErrors({});
      setTouched({});
      setStatus({ type: 'success', message: '' });
      setSuccessModalOpen(true);
    } catch {
      setStatus({ type: 'error', message: DEFAULT_ERROR_MESSAGE });
    } finally {
      window.clearTimeout(timeoutId);
      setSubmitting(false);
    }
  };

  return (
    <section
      id="contact"
      ref={sectionRef}
      aria-labelledby="contact-heading"
      className="relative scroll-mt-24 bg-gradient-to-b from-[#FFFFFF] via-[#F2F7FF] to-[#ECFEFF]/55 py-12 md:py-16"
    >
      {/* Flowing Translucent 3D Background Ribbons */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <svg
        viewBox="0 0 1440 540"
        preserveAspectRatio="none"
        className="h-full w-full select-none opacity-85"
      >
        <defs>
          <linearGradient id="contact-ribbon-a" x1="0" y1="0" x2="1" y2="0.4">
            <stop offset="0%" stopColor="#EFF6FF" stopOpacity="0.1" />
            <stop offset="50%" stopColor="#DBEAFE" stopOpacity="0.52" />
            <stop offset="100%" stopColor="#E0F7FA" stopOpacity="0.35" />
          </linearGradient>
          <linearGradient id="contact-ribbon-b" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.1" />
            <stop offset="55%" stopColor="#CFFAFE" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#DBEAFE" stopOpacity="0.28" />
          </linearGradient>
        </defs>

        <motion.path
          d="M -140 160 C 260 60, 680 260, 1120 120 C 1320 60, 1460 110, 1580 50 L 1580 560 L -140 560 Z"
          fill="url(#contact-ribbon-a)"
          animate={loop ? { y: [0, -10, 0] } : undefined}
          transition={{ duration: 9.2, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.path
          d="M -80 340 C 340 240, 740 410, 1180 270 C 1360 215, 1470 245, 1560 195 L 1560 560 L -80 560 Z"
          fill="url(#contact-ribbon-b)"
          animate={loop ? { y: [0, 8, 0] } : undefined}
          transition={{ duration: 10.6, repeat: Infinity, ease: 'easeInOut' }}
        />
      </svg>
      </div>

      {/* Soft ambient top-right halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[8%] top-8 h-64 w-80 rounded-full blur-3xl opacity-65"
        style={{
          background:
            'radial-gradient(circle, rgba(29,78,216,0.08) 0%, rgba(6,182,212,0.06) 50%, rgba(255,255,255,0) 78%)',
        }}
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Unique Asymmetric Heading Area: Editorial Left + 3D Glass Envelope Artwork Right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_ONCE}
            transition={{ duration: shouldReduceMotion ? 0 : 0.55, ease: CONTACT_EASE }}
            className="lg:col-span-7 text-left"
          >
            <div className="inline-flex items-center gap-2.5 mb-3">
              <span
                className="h-[2px] w-7 rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#06B6D4]"
                aria-hidden="true"
              />
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#1D4ED8]">
                {eyebrow}
              </p>
            </div>

            <h2
              id="contact-heading"
              className="font-heading text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight text-[#0F172A] leading-[1.12]"
            >
              <span className="block">{headingLine1}</span>
              <span className="block bg-gradient-to-r from-[#1D4ED8] via-[#2563EB] to-[#06B6D4] bg-clip-text text-transparent mt-1">
                {headingLine2}
              </span>
            </h2>

            <p className="mt-3.5 text-base sm:text-[17px] text-[#64748B] leading-relaxed max-w-xl">
              {subtitle}
            </p>
          </motion.div>

          <div className="lg:col-span-5 flex items-center justify-center lg:justify-end">
            <HeaderEnvelope3DShowcase
              active={isInView}
              shouldReduceMotion={Boolean(shouldReduceMotion)}
            />
          </div>
        </div>

        {/* Three Sculptural Asymmetric Contact Modules (Call, Email, WhatsApp) */}
        <div className="mt-7 grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-6">
          {/* Call Us Module */}
          <motion.a
            href={SITE_INFO.phoneHref}
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_ONCE}
            transition={{ duration: shouldReduceMotion ? 0 : 0.45, ease: CONTACT_EASE }}
            className="group relative overflow-hidden flex items-center justify-between gap-4 rounded-[24px] rounded-tr-[8px] border border-[#DBEAFE] bg-white/80 backdrop-blur-lg p-4 sm:p-5 shadow-[0_10px_28px_-14px_rgba(29,78,216,0.12)] transition-all duration-300 hover:-translate-y-1 hover:border-[#93C5FD] hover:shadow-[0_18px_36px_-14px_rgba(29,78,216,0.2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
          >
            {/* Moving subtle glass sheen on hover */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 -left-full w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/75 to-transparent transition-transform duration-700 group-hover:translate-x-[320%]"
            />
            <div className="relative z-10 flex items-center gap-3.5 min-w-0">
              <Phone3DIcon active={isInView} shouldReduceMotion={Boolean(shouldReduceMotion)} />
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#64748B]">
                  Call Us
                </p>
                <p className="mt-0.5 font-heading text-sm sm:text-base font-bold text-[#0F172A] group-hover:text-[#1D4ED8] transition-colors truncate">
                  {SITE_INFO.phoneDisplay}
                </p>
              </div>
            </div>
            <span
              aria-hidden="true"
              className="relative z-10 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[#1D4ED8] transition-all duration-300 group-hover:bg-[#1D4ED8] group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            >
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </motion.a>

          {/* Email Us Module */}
          <motion.a
            href={`mailto:${SITE_INFO.email}`}
            onMouseEnter={() => setEmailHovered(true)}
            onMouseLeave={() => setEmailHovered(false)}
            onFocus={() => setEmailHovered(true)}
            onBlur={() => setEmailHovered(false)}
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_ONCE}
            transition={{ duration: shouldReduceMotion ? 0 : 0.45, delay: 0.08, ease: CONTACT_EASE }}
            className="group relative overflow-hidden flex items-center justify-between gap-4 rounded-[24px] rounded-tl-[8px] rounded-br-[8px] border border-[#DBEAFE] bg-white/80 backdrop-blur-lg p-4 sm:p-5 shadow-[0_10px_28px_-14px_rgba(29,78,216,0.12)] transition-all duration-300 hover:-translate-y-1 hover:border-[#67E8F9] hover:shadow-[0_18px_36px_-14px_rgba(6,182,212,0.2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 -left-full w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/75 to-transparent transition-transform duration-700 group-hover:translate-x-[320%]"
            />
            <div className="relative z-10 flex items-center gap-3.5 min-w-0">
              <Envelope3DIcon
                hovered={emailHovered}
                active={isInView}
                shouldReduceMotion={Boolean(shouldReduceMotion)}
              />
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#64748B]">
                  Email Us
                </p>
                <p className="mt-0.5 font-heading text-sm sm:text-base font-bold text-[#0F172A] group-hover:text-[#1D4ED8] transition-colors truncate">
                  {SITE_INFO.email}
                </p>
              </div>
            </div>
            <span
              aria-hidden="true"
              className="relative z-10 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[#1D4ED8] transition-all duration-300 group-hover:bg-[#1D4ED8] group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            >
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </motion.a>

          {/* WhatsApp Module */}
          <motion.a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_ONCE}
            transition={{ duration: shouldReduceMotion ? 0 : 0.45, delay: 0.16, ease: CONTACT_EASE }}
            className="group relative overflow-hidden flex items-center justify-between gap-4 rounded-[24px] rounded-bl-[8px] border border-[#BBF7D0]/95 bg-white/80 backdrop-blur-lg p-4 sm:p-5 shadow-[0_10px_28px_-14px_rgba(37,211,102,0.15)] transition-all duration-300 hover:-translate-y-1 hover:border-[#4ADE80] hover:shadow-[0_18px_36px_-14px_rgba(37,211,102,0.22)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366]"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 -left-full w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/75 to-transparent transition-transform duration-700 group-hover:translate-x-[320%]"
            />
            <div className="relative z-10 flex items-center gap-3.5 min-w-0">
              <WhatsAppOfficialIcon active={isInView} shouldReduceMotion={Boolean(shouldReduceMotion)} />
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#64748B]">
                  WhatsApp
                </p>
                <p className="mt-0.5 font-heading text-sm sm:text-base font-bold text-[#0F172A] group-hover:text-[#15803D] transition-colors truncate">
                  Chat with Our Team
                </p>
              </div>
            </div>
            <span
              aria-hidden="true"
              className="relative z-10 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#DCFCE7] text-[#15803D] transition-all duration-300 group-hover:bg-[#25D366] group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            >
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </motion.a>
        </div>

        {/* Luxury Cohesive Workspace: Frosted Form (Left) & Integrated Location Experience (Right) */}
        <div className="mt-7 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-7 items-stretch">
          {/* Frosted-White Contact Form */}
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_ONCE}
            transition={{ duration: shouldReduceMotion ? 0 : 0.55, ease: CONTACT_EASE }}
            className="relative z-20 lg:col-span-7"
          >
            <div className="relative h-full rounded-[26px] border border-[#DBEAFE]/90 bg-[#FFFFFF]/88 backdrop-blur-xl p-6 sm:p-8 shadow-[0_20px_50px_-22px_rgba(29,78,216,0.14)]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-[#FFFFFF] to-transparent"
              />

              <div className="flex items-start justify-between gap-4 pb-5 mb-6 border-b border-[#E2E8F0]">
                <div>
                  <h3 className="font-heading text-xl font-bold text-[#0F172A]">
                    Start a Conversation
                  </h3>
                  <p className="mt-1 text-sm text-[#64748B]">
                    Share a few details and our Pune specialists will respond within 24 hours.
                  </p>
                </div>
                <PaperPlane3DIcon
                  active={isInView}
                  launched={status.type === 'success'}
                  shouldReduceMotion={Boolean(shouldReduceMotion)}
                />
              </div>

              <form
                ref={formRef}
                onSubmit={handleSubmit}
                noValidate
                aria-label="Project inquiry form"
                className="space-y-4 sm:space-y-5"
              >
                {/* Honeypot spam protection */}
                <div className="visually-hidden" aria-hidden="true">
                  <label htmlFor="botcheck">Leave this field empty</label>
                  <input
                    id="botcheck"
                    type="text"
                    name="botcheck"
                    tabIndex={-1}
                    autoComplete="off"
                    value={values.botcheck}
                    onChange={handleChange}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                  <FloatingInput
                    id="contact-name"
                    name="name"
                    type="text"
                    label="Full Name"
                    required
                    icon={User}
                    autoComplete="name"
                    value={values.name}
                    placeholder="e.g. Aarav Kulkarni"
                    error={errors.name}
                    touched={touched.name}
                    onChange={handleChange}
                    onBlur={handleBlur}
                  />

                  <FloatingInput
                    id="contact-email"
                    name="email"
                    type="email"
                    label="Email Address"
                    required
                    icon={Mail}
                    autoComplete="email"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={values.email}
                    placeholder="you@company.com"
                    error={errors.email}
                    touched={touched.email}
                    onChange={handleChange}
                    onBlur={handleBlur}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                  <FloatingInput
                    id="contact-company"
                    name="company"
                    type="text"
                    label="Company Name"
                    required
                    icon={Building2}
                    autoComplete="organization"
                    value={values.company}
                    placeholder="Your organisation"
                    error={errors.company}
                    touched={touched.company}
                    onChange={handleChange}
                    onBlur={handleBlur}
                  />

                  <FloatingInput
                    id="contact-phone"
                    name="phone"
                    type="tel"
                    inputMode="tel"
                    label="Phone Number"
                    required
                    icon={Phone}
                    autoComplete="tel"
                    value={values.phone}
                    placeholder="+91 98765 43210"
                    error={errors.phone}
                    touched={touched.phone}
                    onChange={handleChange}
                    onBlur={handleBlur}
                  />
                </div>

                {/* Custom Frosted Service of Interest Dropdown */}
                <ServiceSelectDropdown
                  id="contact-service"
                  options={serviceOptions}
                  value={values.service}
                  error={errors.service}
                  touched={touched.service}
                  onChange={handleChange}
                  onBlur={handleBlur}
                />

                {/* Project Description Textarea */}
                <div>
                  <div
                    className={`relative rounded-xl border bg-white/90 transition-all duration-200 ${
                      errors.message && touched.message
                        ? 'border-red-500 ring-2 ring-red-500/15 bg-red-50/30'
                        : messageFocused
                          ? 'border-[#1D4ED8] ring-2 ring-[#1D4ED8]/15 shadow-[0_0_0_3px_rgba(29,78,216,0.08)]'
                          : 'border-[#CBD5E1]/90 hover:border-[#93C5FD]'
                    }`}
                  >
                    <MessageSquareText
                      aria-hidden="true"
                      className={`pointer-events-none absolute left-3.5 top-4 w-4 h-4 transition-colors duration-200 ${
                        errors.message && touched.message
                          ? 'text-red-500'
                          : messageFocused
                            ? 'text-[#1D4ED8]'
                            : 'text-[#64748B]'
                      }`}
                    />
                    <label
                      htmlFor="contact-message"
                      className={`pointer-events-none absolute left-10 top-2.5 text-[11px] font-semibold tracking-wide transition-colors ${
                        errors.message && touched.message
                          ? 'text-red-600'
                          : messageFocused || values.message
                            ? 'text-[#1D4ED8]'
                            : 'text-[#64748B]'
                      }`}
                    >
                      Project Description
                      <span className="text-red-600 ml-0.5" aria-hidden="true">*</span>
                    </label>
                    <textarea
                      id="contact-message"
                      name="message"
                      rows={3}
                      required
                      maxLength={3000}
                      value={values.message}
                      onChange={handleChange}
                      onFocus={() => setMessageFocused(true)}
                      onBlur={(e) => {
                        setMessageFocused(false);
                        handleBlur(e);
                      }}
                      aria-invalid={errors.message ? 'true' : 'false'}
                      aria-describedby={errors.message ? 'contact-message-error' : undefined}
                      placeholder="Share your goals, current systems, or timeline..."
                      className="w-full rounded-xl bg-transparent pl-10 pr-4 pt-7 pb-3 text-sm sm:text-[15px] font-medium text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none resize-y min-h-[108px]"
                    />
                  </div>
                  <AnimatePresence initial={false}>
                    {errors.message && (
                      <motion.p
                        id="contact-message-error"
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.2 }}
                        className="mt-1.5 flex items-center gap-1.5 text-xs sm:text-sm text-red-600"
                      >
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{errors.message}</span>
                      </motion.p>
                    )}
                  </AnimatePresence>
                </div>

                {/* Gradient Submit Button + Free Consultation / No Obligations */}
                <div className="pt-1 flex flex-col sm:flex-row sm:items-center gap-4">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="group relative inline-flex w-full sm:w-auto items-center justify-center gap-3 overflow-hidden rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] hover:from-[#1E40AF] hover:to-[#1D4ED8] disabled:opacity-75 disabled:cursor-not-allowed px-7 py-3 text-sm sm:text-[15px] font-semibold text-white shadow-md shadow-[#1D4ED8]/25 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-[#1D4ED8]/30 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2"
                  >
                    {loop && !submitting && (
                      <motion.span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 left-0 w-16 -skew-x-12 bg-gradient-to-r from-transparent via-white/30 to-transparent"
                        animate={{ x: ['-140%', '420%'] }}
                        transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 3.5, ease: 'easeInOut' }}
                      />
                    )}
                    <span className="relative z-10">
                      {submitting ? 'Sending Message...' : 'Send Message'}
                    </span>
                    <span
                      aria-hidden="true"
                      className="relative z-10 inline-flex items-center justify-center transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    >
                      {submitting ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                    </span>
                  </button>

                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1.5 text-xs sm:text-[13px] font-medium text-[#64748B]">
                    <span className="inline-flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5 text-[#1D4ED8]" strokeWidth={2.5} aria-hidden="true" />
                      <span>Free Consultation</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5 text-[#06B6D4]" strokeWidth={2.5} aria-hidden="true" />
                      <span>No Obligations</span>
                    </span>
                  </div>
                </div>

                {/* Verified Backend Submission Error Feedback */}
                <div aria-live="polite">
                  <AnimatePresence mode="wait">
                    {status.type === 'error' && (
                      <motion.div
                        key="contact-error"
                        initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.3, ease: CONTACT_EASE }}
                        className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-900 flex items-start gap-3"
                      >
                        <AlertCircle
                          className="w-5 h-5 text-red-600 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <p className="font-medium leading-relaxed">
                          {status.message === DEFAULT_ERROR_MESSAGE ? (
                            <>
                              Unable to send your message. Please try again or contact us directly at{' '}
                              <a
                                href={`mailto:${SITE_INFO.email}`}
                                className="font-semibold text-[#1D4ED8] underline"
                              >
                                {SITE_INFO.email}
                              </a>
                              .
                            </>
                          ) : (
                            status.message
                          )}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </form>
            </div>
          </motion.div>

          {/* Integrated Office & Map Experience */}
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_ONCE}
            transition={{ duration: shouldReduceMotion ? 0 : 0.55, delay: 0.1, ease: CONTACT_EASE }}
            className="lg:col-span-5"
          >
            <div className="h-full overflow-hidden rounded-[26px] border border-[#DBEAFE]/90 bg-[#FFFFFF]/88 backdrop-blur-xl p-5 sm:p-6 shadow-[0_20px_50px_-22px_rgba(29,78,216,0.12)] flex flex-col justify-between gap-4">
              {/* Compact Office Info & Response Indicator */}
              <div className="space-y-4">
                <div className="flex items-start gap-3.5">
                  <AnimatedPinIcon
                    active={isInView}
                    shouldReduceMotion={Boolean(shouldReduceMotion)}
                  />
                  <div>
                    <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-[#64748B]">
                      Head Office · {SITE_INFO.location}
                    </h3>
                    <p className="mt-1 text-sm sm:text-[15px] font-semibold text-[#0F172A] leading-relaxed">
                      {SITE_INFO.address}
                    </p>
                  </div>
                </div>

                {/* Integrated Response-Time Pill */}
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#CFFAFE] bg-[#ECFEFF]/65 px-3.5 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <AnimatedClockIcon
                      active={isInView}
                      shouldReduceMotion={Boolean(shouldReduceMotion)}
                    />
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0E7490]">
                        Response Time
                      </p>
                      <p className="text-sm font-bold text-[#0F172A]">
                        {SITE_INFO.responseTime}
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold text-[#1D4ED8] bg-white/90 border border-[#DBEAFE] rounded-full px-2.5 py-0.5">
                    Business Hours
                  </span>
                </div>
              </div>

              {/* Rounded Interactive Google Map */}
              <OfficeGoogleMap />

              {/* Functional Map Actions Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                <a
                  href={DIRECTIONS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] hover:from-[#1E40AF] hover:to-[#1D4ED8] text-white px-4 py-2.5 text-xs sm:text-sm font-semibold shadow-sm shadow-[#1D4ED8]/20 transition-all duration-250 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
                >
                  <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Get Directions</span>
                </a>

                <a
                  href={SITE_INFO.mapExternalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-full border border-[#DBEAFE] bg-[#EFF6FF]/75 hover:bg-[#EFF6FF] hover:border-[#93C5FD] text-[#1D4ED8] px-4 py-2.5 text-xs sm:text-sm font-semibold transition-all duration-250 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
                >
                  <span>Open in Google Maps</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Animated Success Confirmation Modal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {successModalOpen && (
              <motion.div
                key="contact-success-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="contact-success-title"
                initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0 }}
                transition={{ duration: shouldReduceMotion ? 0 : 0.25 }}
                onClick={() => setSuccessModalOpen(false)}
                className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/45 dark:bg-[#020617]/70 backdrop-blur-sm"
              >
                <motion.div
                  initial={
                    shouldReduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.92, y: 12 }
                  }
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={
                    shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 8 }
                  }
                  transition={{ duration: shouldReduceMotion ? 0 : 0.3, ease: CONTACT_EASE }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-md rounded-3xl border border-[#DBEAFE] dark:border-[#1E293B] bg-white dark:bg-[#0F172A] p-7 sm:p-8 text-center shadow-[0_24px_60px_-15px_rgba(15,23,42,0.28)]"
                >
                  <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/70">
                    <svg
                      viewBox="0 0 52 52"
                      className="h-10 w-10 text-emerald-600 dark:text-emerald-400"
                      fill="none"
                      aria-hidden="true"
                    >
                      <motion.circle
                        cx="26"
                        cy="26"
                        r="22"
                        stroke="currentColor"
                        strokeWidth="3"
                        initial={shouldReduceMotion ? { pathLength: 1 } : { pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: shouldReduceMotion ? 0 : 0.45, ease: 'easeOut' }}
                      />
                      <motion.path
                        d="M16 26.5L22.5 33L36 19.5"
                        stroke="currentColor"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        initial={shouldReduceMotion ? { pathLength: 1 } : { pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{
                          duration: shouldReduceMotion ? 0 : 0.35,
                          delay: shouldReduceMotion ? 0 : 0.25,
                          ease: 'easeOut',
                        }}
                      />
                    </svg>
                  </div>

                  <h3
                    id="contact-success-title"
                    className="font-heading text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC]"
                  >
                    Message Sent Successfully!
                  </h3>
                  <p className="mt-2.5 text-sm sm:text-[15px] leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
                    Thank you for contacting LCAPTECH. Our team will get back to you within 24 hours on business days.
                  </p>

                  <button
                    type="button"
                    onClick={() => setSuccessModalOpen(false)}
                    className="mt-6 inline-flex w-full items-center justify-center rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] hover:from-[#1E40AF] hover:to-[#1D4ED8] px-6 py-3 text-sm font-semibold text-white shadow-md shadow-[#1D4ED8]/25 transition-all duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2"
                  >
                    Done
                  </button>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </section>
  );
}
