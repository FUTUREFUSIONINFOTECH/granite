import React from 'react';
import { Globe, Mail, MessageCircle } from 'lucide-react';
import { FUTURE_FUSION_CONTACT, FUTURE_FUSION_LOGO_IMAGE } from '../../data/seedData';

interface DeveloperContactProps {
  className?: string;
}

export const DeveloperContact: React.FC<DeveloperContactProps> = ({ className = '' }) => {
  return (
    <div
      className={`border-t border-[var(--sc-border)] bg-[var(--sc-surface-muted)]/60 px-4 sm:px-8 py-4 text-xs text-[var(--sc-ink-muted)] no-print shrink-0 ${className}`}
    >
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
        <a
          href={FUTURE_FUSION_CONTACT.website}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-3 shrink-0 group"
        >
          <div className="bg-white rounded-lg px-2.5 py-1.5 shadow-sm ring-1 ring-black/10 shrink-0">
            <img
              src={FUTURE_FUSION_LOGO_IMAGE}
              alt={FUTURE_FUSION_CONTACT.name}
              className="h-9 sm:h-10 w-auto object-contain block"
            />
          </div>
        </a>

        <div className="flex flex-col items-center md:items-end gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--sc-accent)]">
            For Contact
          </span>
          <div className="flex flex-wrap items-center justify-center md:justify-end gap-x-5 gap-y-2">
            <a
              href={`mailto:${FUTURE_FUSION_CONTACT.email}`}
              className="inline-flex items-center gap-1.5 text-[var(--sc-ink)] hover:text-[var(--sc-accent)] transition-colors"
            >
              <Mail className="w-3.5 h-3.5 text-[var(--sc-accent)] shrink-0" />
              <span className="text-[var(--sc-ink-muted)]">E-Mail:</span>
              <span className="font-medium">{FUTURE_FUSION_CONTACT.email}</span>
            </a>

            <a
              href={FUTURE_FUSION_CONTACT.whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[var(--sc-ink)] hover:text-[var(--sc-accent)] transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="text-[var(--sc-ink-muted)]">WhatsApp:</span>
              <span className="font-medium tabular-nums">{FUTURE_FUSION_CONTACT.whatsappDisplay}</span>
            </a>

            <a
              href={FUTURE_FUSION_CONTACT.website}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[var(--sc-ink)] hover:text-[var(--sc-accent)] transition-colors"
            >
              <Globe className="w-3.5 h-3.5 text-[var(--sc-accent)] shrink-0" />
              <span className="text-[var(--sc-ink-muted)]">Website:</span>
              <span className="font-medium">{FUTURE_FUSION_CONTACT.website}</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
