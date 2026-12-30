import React from 'react';

const WHATSAPP_NUMBER_DISPLAY = '01203940727';
const WHATSAPP_URL =
  'https://wa.me/201203940727?text=Hi%2C%20I%20have%20a%20question%20about%20Cadence%2090-Day%20English%20Studio.';

interface WhatsAppContactButtonProps {
  variant?: 'floating' | 'inline';
  aboveMobileNav?: boolean;
  hideOnMobile?: boolean;
}

const WhatsAppGlyph: React.FC<{ className?: string }> = ({ className = 'h-5 w-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    aria-hidden="true"
  >
    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2Zm5.79 14.01c-.24.68-1.42 1.31-1.95 1.39-.5.07-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.91-1.26-4.81-4.2-4.96-4.39-.14-.19-1.18-1.57-1.18-3s.75-2.13 1.01-2.42c.27-.29.58-.36.77-.36h.56c.18 0 .42-.07.66.5.24.58.82 2 .89 2.15.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.12.58.17.29.74 1.22 1.59 1.98 1.09.97 2.01 1.27 2.3 1.41.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.39-.24.65-.14.27.1 1.69.8 1.98.94.29.14.48.22.55.34.07.12.07.7-.17 1.38Z" />
  </svg>
);

export const WhatsAppContactButton: React.FC<WhatsAppContactButtonProps> = ({
  variant = 'floating',
  aboveMobileNav = false,
  hideOnMobile = false,
}) => {
  if (variant === 'inline') {
    return (
      <a
        href={WHATSAPP_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
      >
        <WhatsAppGlyph className="h-5 w-5 shrink-0" />
        <span>Contact Us on WhatsApp ({WHATSAPP_NUMBER_DISPLAY})</span>
      </a>
    );
  }

  return (
    <a
      href={WHATSAPP_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Contact us on WhatsApp (${WHATSAPP_NUMBER_DISPLAY})`}
      title={`Contact us on WhatsApp: ${WHATSAPP_NUMBER_DISPLAY}`}
      className={`fixed right-4 md:right-6 z-40 items-center justify-center gap-2 rounded-full bg-emerald-600 text-white shadow-lg transition-all hover:bg-emerald-700 hover:shadow-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 h-12 w-12 sm:h-11 sm:w-auto sm:px-4 ${
        aboveMobileNav ? 'bottom-20 md:bottom-6' : 'bottom-6'
      } ${hideOnMobile ? 'hidden md:inline-flex' : 'inline-flex'}`}
    >
      <WhatsAppGlyph className="h-5 w-5 shrink-0" />
      <span className="hidden sm:inline text-sm font-semibold whitespace-nowrap">
        Contact Us
      </span>
    </a>
  );
};
