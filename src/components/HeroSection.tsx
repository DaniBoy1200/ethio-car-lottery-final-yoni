import React from 'react';
import { ArrowRight, Crown, Play } from 'lucide-react';
import { Language, TRANSLATIONS } from '../i18n/translations';
import landCruiserImage from '../assets/images/car_land_cruiser_2024_1795673879265.jpg';
import tucsonImage from '../assets/images/car_hyundai_tucson_2024_1795673880237.jpg';
import mercedesImage from '../assets/images/car_mercedes_gle_2024_1795673880580.jpg';

interface HeroSectionProps {
  lang: Language;
  onViewLotteries: () => void;
  onWatchLiveDraw: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  lang,
  onViewLotteries,
  onWatchLiveDraw,
}) => {
  const t = TRANSLATIONS[lang].hero;

  return (
    <section id="top" className="app-hero relative isolate w-full overflow-hidden bg-[#070D19] text-white">
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_78%_48%,rgba(27,79,139,0.32),transparent_48%),radial-gradient(ellipse_at_64%_100%,rgba(245,158,11,0.12),transparent_35%)]"
        aria-hidden="true"
      />

      <div className="app-hero-art absolute inset-x-0 bottom-0 h-[44%] lg:inset-y-0 lg:left-auto lg:right-0 lg:h-full lg:w-[64%]" aria-hidden="true">
        <div className="app-hero-car-glow" />
        <img src={landCruiserImage} alt="" className="app-hero-car app-hero-car-main" />
        <img src={tucsonImage} alt="" className="app-hero-car app-hero-car-left" />
        <img src={mercedesImage} alt="" className="app-hero-car app-hero-car-right" />
      </div>

      <div className="app-hero-content relative z-10 mx-auto grid min-h-[610px] w-full max-w-7xl grid-cols-1 items-center px-4 py-16 sm:px-6 lg:min-h-[650px] lg:grid-cols-2 lg:px-8">
        <div className="app-hero-copy max-w-2xl pb-64 text-center lg:pb-0 lg:text-left">
          <Crown
            className="mx-auto mb-4 h-14 w-14 fill-amber-400/15 text-amber-300 drop-shadow-[0_0_22px_rgba(250,204,21,0.5)] lg:mx-0"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <h1 className="font-display text-balance text-4xl font-bold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
            {t.headline}
          </h1>

          <div className="app-hero-actions mt-8 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
            <a
              href={`/lotteries?lang=${lang}`}
              onClick={(event) => {
                event.preventDefault();
                onViewLotteries();
              }}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#F59E0B] to-[#FACC15] px-6 py-3 text-sm font-bold text-[#11100B] shadow-[0_8px_28px_rgba(245,158,11,0.24)] transition-all duration-150 hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              <span>{t.joinNow}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>

            <a
              href={`/live-draw?lang=${lang}`}
              onClick={(event) => {
                event.preventDefault();
                onWatchLiveDraw();
              }}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-amber-300/40 bg-[#0A1220]/85 px-6 py-3 text-sm font-semibold text-zinc-100 shadow-lg backdrop-blur transition-colors duration-150 hover:border-amber-300 hover:bg-[#111D30] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <Play className="h-4 w-4 fill-amber-300/20 text-amber-300" aria-hidden="true" />
              {t.watchLiveDraw}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};
