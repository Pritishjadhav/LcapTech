import React, { useId } from 'react';

/**
 * Official brand-colored SVG marks for Microsoft Power Platform, Power BI,
 * Microsoft Fabric, Mendix, Power Automate, and Power Apps.
 * Uses unique per-instance gradient IDs via useId() so logos never disappear
 * when another instance is inside a responsive display:none container.
 */

export function PowerPlatformLogo({ className = 'w-9 h-9' }) {
  const uid = useId();
  const g1 = `${uid}-pp-g1`;
  const g2 = `${uid}-pp-g2`;
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={g1} x1="4" y1="6" x2="18" y2="26" gradientUnits="userSpaceOnUse">
          <stop stopColor="#2BC7F4" />
          <stop offset="1" stopColor="#0078D4" />
        </linearGradient>
        <linearGradient id={g2} x1="12" y1="4" x2="28" y2="24" gradientUnits="userSpaceOnUse">
          <stop stopColor="#42E8B5" />
          <stop offset="1" stopColor="#0B827C" />
        </linearGradient>
      </defs>
      <path
        d="M5.5 16L13.5 6.5C14.3 5.5 15.8 5.5 16.6 6.5L21 11.8L12.6 22C11.8 23 10.3 23 9.5 22L5.5 17.2C4.9 16.5 4.9 16.7 5.5 16Z"
        fill={`url(#${g1})`}
      />
      <path
        d="M11 20.2L19.4 10C20.2 9 21.7 9 22.5 10L26.5 14.8C27.1 15.5 27.1 16.5 26.5 17.2L18.5 26.5C17.7 27.5 16.2 27.5 15.4 26.5L11 21.2C10.7 20.9 10.7 20.5 11 20.2Z"
        fill={`url(#${g2})`}
        fillOpacity="0.92"
      />
    </svg>
  );
}

export function PowerBILogo({ className = 'w-9 h-9' }) {
  const uid = useId();
  const g1 = `${uid}-pbi-g1`;
  const g2 = `${uid}-pbi-g2`;
  const g3 = `${uid}-pbi-g3`;
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={g1} x1="17" y1="3" x2="25" y2="29" gradientUnits="userSpaceOnUse">
          <stop stopColor="#E6AD10" />
          <stop offset="1" stopColor="#C87E0E" />
        </linearGradient>
        <linearGradient id={g2} x1="11" y1="10" x2="19" y2="29" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F6D751" />
          <stop offset="1" stopColor="#E6AD10" />
        </linearGradient>
        <linearGradient id={g3} x1="5" y1="16" x2="13" y2="29" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F9E381" />
          <stop offset="1" stopColor="#F6D751" />
        </linearGradient>
      </defs>
      <rect x="17.5" y="3.5" width="8.5" height="25" rx="1.75" fill={`url(#${g1})`} />
      <rect x="11.75" y="10" width="8.5" height="18.5" rx="1.75" fill={`url(#${g2})`} />
      <rect x="6" y="16.5" width="8.5" height="12" rx="1.75" fill={`url(#${g3})`} />
    </svg>
  );
}

export function MicrosoftFabricLogo({ className = 'w-9 h-9' }) {
  const uid = useId();
  const g1 = `${uid}-fab-g1`;
  const g2 = `${uid}-fab-g2`;
  const g3 = `${uid}-fab-g3`;
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={g1} x1="6" y1="5" x2="26" y2="16" gradientUnits="userSpaceOnUse">
          <stop stopColor="#35D0B4" />
          <stop offset="1" stopColor="#117865" />
        </linearGradient>
        <linearGradient id={g2} x1="5" y1="12" x2="25" y2="24" gradientUnits="userSpaceOnUse">
          <stop stopColor="#199B84" />
          <stop offset="1" stopColor="#0C5D4F" />
        </linearGradient>
        <linearGradient id={g3} x1="6" y1="19" x2="20" y2="28" gradientUnits="userSpaceOnUse">
          <stop stopColor="#22C5A5" />
          <stop offset="1" stopColor="#0E6B5B" />
        </linearGradient>
      </defs>
      <path
        d="M8.5 5.5H24.2C25.5 5.5 26.3 6.9 25.5 8L22.2 12.5H6.5C5.2 12.5 4.4 11.1 5.2 10L8.5 5.5Z"
        fill={`url(#${g1})`}
      />
      <path
        d="M7.5 12.5H20.8C22.1 12.5 22.9 13.9 22.1 15L18.8 19.5H5.5C4.2 19.5 3.4 18.1 4.2 17L7.5 12.5Z"
        fill={`url(#${g2})`}
      />
      <path
        d="M6.8 19.5H15.6C16.9 19.5 17.7 20.9 16.9 22L13.6 26.5H6.2C4.9 26.5 4.1 25.1 4.9 24L6.8 19.5Z"
        fill={`url(#${g3})`}
      />
    </svg>
  );
}

export function MendixLogo({ className = 'w-9 h-9' }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <rect x="2.5" y="2.5" width="27" height="27" rx="5.5" fill="#146FF4" />
      <path
        d="M8.2 21.5V13.6C8.2 11.4 9.8 10 11.9 10C13.3 10 14.4 10.6 15.1 11.7C15.8 10.6 17 10 18.4 10C20.5 10 22.1 11.4 22.1 13.6V21.5H19.4V14C19.4 12.9 18.8 12.3 17.8 12.3C16.8 12.3 16.2 13 16.2 14.1V21.5H13.5V14C13.5 12.9 12.9 12.3 11.9 12.3C10.9 12.3 10.3 13 10.3 14.1V21.5H8.2Z"
        fill="#FFFFFF"
      />
      <circle cx="24.2" cy="20.4" r="1.4" fill="#FFFFFF" />
    </svg>
  );
}

export function PowerAutomateLogo({ className = 'w-9 h-9' }) {
  const uid = useId();
  const g1 = `${uid}-pa-g1`;
  const g2 = `${uid}-pa-g2`;
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={g1} x1="4" y1="6" x2="22" y2="18" gradientUnits="userSpaceOnUse">
          <stop stopColor="#3FA9F5" />
          <stop offset="1" stopColor="#0066FF" />
        </linearGradient>
        <linearGradient id={g2} x1="8" y1="14" x2="28" y2="26" gradientUnits="userSpaceOnUse">
          <stop stopColor="#0066FF" />
          <stop offset="1" stopColor="#0044B8" />
        </linearGradient>
      </defs>
      <path
        d="M5 7.5C5 6.4 5.9 5.5 7 5.5H19.4C20.1 5.5 20.8 5.9 21.2 6.5L26.7 15.2C27.1 15.8 27.1 16.6 26.7 17.2L21.2 25.5C20.8 26.1 20.1 26.5 19.4 26.5H7C5.9 26.5 5 25.6 5 24.5L11.5 16L5 7.5Z"
        fill={`url(#${g2})`}
      />
      <path
        d="M5 7.5C5 6.4 5.9 5.5 7 5.5H19.4L12.8 16H5.2L5 7.5Z"
        fill={`url(#${g1})`}
      />
      <path
        d="M5 24.5L12.8 16H20.4L13.5 26.5H7C5.9 26.5 5 25.6 5 24.5Z"
        fill="#53B8FF"
        fillOpacity="0.88"
      />
    </svg>
  );
}

export function PowerAppsLogo({ className = 'w-9 h-9' }) {
  const uid = useId();
  const g1 = `${uid}-papp-g1`;
  const g2 = `${uid}-papp-g2`;
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={g1} x1="4" y1="6" x2="20" y2="26" gradientUnits="userSpaceOnUse">
          <stop stopColor="#A43FA4" />
          <stop offset="1" stopColor="#742774" />
        </linearGradient>
        <linearGradient id={g2} x1="12" y1="6" x2="28" y2="26" gradientUnits="userSpaceOnUse">
          <stop stopColor="#E175E1" />
          <stop offset="1" stopColor="#A43FA4" />
        </linearGradient>
      </defs>
      <path
        d="M14.2 5.4C15.1 4.5 16.5 4.5 17.4 5.4L26.6 14.6C27.5 15.5 27.5 16.9 26.6 17.8L17.4 27C16.5 27.9 15.1 27.9 14.2 27L5 17.8C4.1 16.9 4.1 15.5 5 14.6L14.2 5.4Z"
        fill={`url(#${g1})`}
      />
      <path
        d="M17.5 9.2C18.2 8.5 19.3 8.5 20 9.2L25.8 15C26.5 15.7 26.5 16.8 25.8 17.5L20 23.3C19.3 24 18.2 24 17.5 23.3L11.7 17.5C11 16.8 11 15.7 11.7 15L17.5 9.2Z"
        fill={`url(#${g2})`}
        fillOpacity="0.92"
      />
      <path
        d="M17.5 13L20.8 16.3L17.5 19.6L14.2 16.3L17.5 13Z"
        fill="#F5C2F5"
      />
    </svg>
  );
}

export const PLATFORM_LOGO_MAP = {
  'power-platform': PowerPlatformLogo,
  'power-bi': PowerBILogo,
  'microsoft-fabric': MicrosoftFabricLogo,
  mendix: MendixLogo,
  'power-automate': PowerAutomateLogo,
  'power-apps': PowerAppsLogo,
};
