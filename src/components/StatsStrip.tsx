import React, { useEffect, useRef, useState } from 'react';
import { CalendarDays, Coins, Trophy, Users, type LucideIcon } from 'lucide-react';
import { Language, TRANSLATIONS } from '../i18n/translations';

interface StatsStripProps {
  lang: Language;
  nextDrawDate: string;
  registeredMembersCount: number;
}

interface StatCard {
  label: string;
  Icon: LucideIcon;
  target?: number;
  suffix?: string;
  value?: string;
}

function AnimatedCounter({ target, suffix }: { target: number; suffix: string }) {
  const [value, setValue] = useState(0);
  const [hasStarted, setHasStarted] = useState(false);
  const ref = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setValue(target);
      setHasStarted(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !hasStarted) {
          setHasStarted(true);
        }
      },
      { threshold: 0.2 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [hasStarted, target]);

  useEffect(() => {
    if (!hasStarted) return;
    let rafId = 0;
    const duration = 1100;
    const start = performance.now();

    const step = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [hasStarted, target]);

  return (
    <span ref={ref} className="font-mono-tabular">
      {value.toLocaleString('en-US')}
      {suffix}
    </span>
  );
}

export const StatsStrip: React.FC<StatsStripProps> = ({
  lang,
  nextDrawDate,
  registeredMembersCount,
}) => {
  const t = TRANSLATIONS[lang].stats;
  const currency = TRANSLATIONS[lang].currency;

  const stats: StatCard[] = [
    { label: t.membersLabel, Icon: Users, target: registeredMembersCount },
    { label: t.carsLabel, Icon: Trophy, target: 2 },
    { label: t.prizeLabel, Icon: Coins, target: 1_000_000, suffix: ` ${currency}` },
    { label: t.nextDrawLabel, Icon: CalendarDays, value: nextDrawDate },
  ];

  return (
    <section
      aria-label="Platform Statistics"
      className="relative z-10 -mt-7 bg-[#070D19] px-4 pb-10 sm:px-6 lg:-mt-10 lg:px-8"
    >
      <div className="app-stats-grid mx-auto grid max-w-7xl grid-cols-1 gap-3 lg:grid-cols-4">
        {stats.map((stat) => (
          <article
            key={stat.label}
            className="group relative overflow-hidden rounded-xl border border-amber-300/30 bg-gradient-to-br from-[#101B2B] via-[#0B1422] to-[#090E18] px-5 py-5 shadow-[0_14px_36px_rgba(0,0,0,0.24)] transition-colors hover:border-amber-300/60"
          >
            <div
              className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-blue-500/10 blur-2xl transition-colors group-hover:bg-amber-400/10"
              aria-hidden="true"
            />
            <stat.Icon
              className="mb-4 h-6 w-6 text-amber-300"
              strokeWidth={1.8}
              aria-hidden="true"
            />
            <p className="font-display text-2xl font-bold tracking-tight text-amber-300 sm:text-3xl">
              {stat.target !== undefined ? (
                <AnimatedCounter target={stat.target} suffix={stat.suffix ?? ''} />
              ) : (
                stat.value
              )}
            </p>
            <p className="mt-2 text-sm font-medium leading-snug text-zinc-300">
              {stat.label}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
};
