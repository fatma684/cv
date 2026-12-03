import { scoreTone } from '@/lib/jobs';

export function ScoreBadge({ score, label, size = 'md' }: { score: number; label?: string; size?: 'md' | 'lg' }) {
  const dims = size === 'lg' ? 'h-20 w-20 rounded-2xl text-3xl' : 'h-[46px] w-[46px] rounded-xl text-base';
  return (
    <div
      className={`flex shrink-0 flex-col items-center justify-center font-mono font-semibold ${dims} ${scoreTone(score)}`}
      aria-label={`${score}/100 ${label ?? ''}`}
    >
      <span>{score}</span>
      {label && <span className="font-sans text-[10px] font-semibold uppercase tracking-wide">{label}</span>}
    </div>
  );
}
