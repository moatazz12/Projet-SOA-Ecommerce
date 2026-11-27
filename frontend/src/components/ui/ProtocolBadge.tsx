import React from 'react';

export type ProtocolType =
  | 'REST'
  | 'GraphQL'
  | 'gRPC'
  | 'SOAP'
  | 'RabbitMQ'
  | 'JWT'
  | 'Redis'
  | 'MongoDB'
  | 'Resilience4j';

const PROTOCOL_STYLES: Record<
  ProtocolType,
  { bg: string; border: string; text: string; dot: string; glyph: React.ReactNode }
> = {
  REST: {
    bg: 'bg-indigo-500/12',
    border: 'border-indigo-400/25',
    text: 'text-indigo-300',
    dot: 'bg-indigo-400',
    glyph: (
      <svg className="h-3 w-3" viewBox="0 0 16 16" fill="none">
        <path d="M3 5h10M3 8h7M3 11h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    ),
  },
  GraphQL: {
    bg: 'bg-fuchsia-500/12',
    border: 'border-fuchsia-400/30',
    text: 'text-fuchsia-300',
    dot: 'bg-fuchsia-400',
    glyph: (
      <svg className="h-3 w-3" viewBox="0 0 16 16" fill="none">
        <polygon points="8,1.5 14,5 14,11 8,14.5 2,11 2,5" stroke="currentColor" strokeWidth="1.4" />
        <circle cx="8" cy="8" r="1.8" fill="currentColor" />
      </svg>
    ),
  },
  gRPC: {
    bg: 'bg-cyan-500/12',
    border: 'border-cyan-400/30',
    text: 'text-cyan-300',
    dot: 'bg-cyan-400',
    glyph: (
      <svg className="h-3 w-3" viewBox="0 0 16 16" fill="none">
        <path d="M2 8h12M10 4l4 4-4 4M6 12L2 8l4-4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  SOAP: {
    bg: 'bg-amber-500/12',
    border: 'border-amber-400/30',
    text: 'text-amber-300',
    dot: 'bg-amber-400',
    glyph: (
      <svg className="h-3 w-3" viewBox="0 0 16 16" fill="none">
        <path d="M5 4L2 8l3 4M11 4l3 4-3 4M9.2 3l-2.4 10" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    ),
  },
  RabbitMQ: {
    bg: 'bg-orange-500/12',
    border: 'border-orange-400/30',
    text: 'text-orange-300',
    dot: 'bg-orange-400',
    glyph: (
      <svg className="h-3 w-3" viewBox="0 0 16 16" fill="none">
        <rect x="2" y="6" width="12" height="8" rx="2" stroke="currentColor" strokeWidth="1.4" />
        <path d="M5 6V2.5M11 6V2.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    ),
  },
  JWT: {
    bg: 'bg-emerald-500/12',
    border: 'border-emerald-400/30',
    text: 'text-emerald-300',
    dot: 'bg-emerald-400',
    glyph: (
      <svg className="h-3 w-3" viewBox="0 0 16 16" fill="none">
        <path d="M8 1.5l5.5 2.4v4.3c0 3.3-2.3 5.4-5.5 6.3-3.2-.9-5.5-3-5.5-6.3V3.9L8 1.5z" stroke="currentColor" strokeWidth="1.4" />
      </svg>
    ),
  },
  Redis: {
    bg: 'bg-rose-500/12',
    border: 'border-rose-400/30',
    text: 'text-rose-300',
    dot: 'bg-rose-400',
    glyph: (
      <svg className="h-3 w-3" viewBox="0 0 16 16" fill="none">
        <ellipse cx="8" cy="4.5" rx="5.5" ry="2.2" stroke="currentColor" strokeWidth="1.3" />
        <path d="M2.5 8c0 1.2 2.5 2.2 5.5 2.2s5.5-1 5.5-2.2M2.5 11.5c0 1.2 2.5 2.2 5.5 2.2s5.5-1 5.5-2.2" stroke="currentColor" strokeWidth="1.3" />
      </svg>
    ),
  },
  MongoDB: {
    bg: 'bg-emerald-500/12',
    border: 'border-emerald-400/30',
    text: 'text-emerald-300',
    dot: 'bg-emerald-400',
    glyph: (
      <svg className="h-3 w-3" viewBox="0 0 16 16" fill="none">
        <path d="M8 2c2.8 2.4 4 5.2 3.2 8.2-.6 2.1-2 3.2-3.2 3.8-1.2-.6-2.6-1.7-3.2-3.8C4 7.2 5.2 4.4 8 2z" stroke="currentColor" strokeWidth="1.4" />
      </svg>
    ),
  },
  Resilience4j: {
    bg: 'bg-sky-500/12',
    border: 'border-sky-400/30',
    text: 'text-sky-300',
    dot: 'bg-sky-400',
    glyph: (
      <svg className="h-3 w-3" viewBox="0 0 16 16" fill="none">
        <path d="M2 8h3l2-4.5 2.2 9L11.2 8H14" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
};

export const ProtocolBadge: React.FC<{
  protocol: ProtocolType;
  pulse?: boolean;
  className?: string;
}> = ({ protocol, pulse = false, className = '' }) => {
  const s = PROTOCOL_STYLES[protocol];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium tracking-tight ${s.bg} ${s.border} ${s.text} ${className}`}
    >
      {pulse ? (
        <span className="relative flex h-1.5 w-1.5">
          <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${s.dot}`} />
          <span className={`relative inline-flex h-1.5 w-1.5 rounded-full ${s.dot}`} />
        </span>
      ) : (
        s.glyph
      )}
      {protocol}
    </span>
  );
};
