/** Смысловые тона: один словарь для бейджей, плашек и статусов. */
export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

/* Классы записаны целиком — так Tailwind находит их при сканировании исходников. */

export const toneSoft: Record<Tone, string> = {
  neutral: 'bg-slate-100 text-slate-700 ring-slate-200',
  info: 'bg-brand-50 text-brand-800 ring-brand-200',
  success: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  warning: 'bg-amber-50 text-amber-900 ring-amber-300',
  danger: 'bg-rose-50 text-rose-800 ring-rose-200',
};

export const toneDot: Record<Tone, string> = {
  neutral: 'bg-slate-400',
  info: 'bg-brand-600',
  success: 'bg-emerald-600',
  warning: 'bg-amber-500',
  danger: 'bg-rose-600',
};

export const toneIcon: Record<Tone, string> = {
  neutral: 'text-slate-500',
  info: 'text-brand-600',
  success: 'text-emerald-600',
  warning: 'text-amber-600',
  danger: 'text-rose-600',
};

export const tonePanel: Record<Tone, string> = {
  neutral: 'border-slate-200 bg-slate-50',
  info: 'border-brand-200 bg-brand-50',
  success: 'border-emerald-200 bg-emerald-50',
  warning: 'border-amber-300 bg-amber-50',
  danger: 'border-rose-200 bg-rose-50',
};
