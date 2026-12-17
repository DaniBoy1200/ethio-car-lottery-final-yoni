import React, { useState } from 'react';
import { ArrowRight, Car, Play, ShieldCheck } from 'lucide-react';
import { HERO_BANNER_IMAGE } from '../data/lotteries';
import { Language, TRANSLATIONS, formatCurrency } from '../i18n/translations';
import landCruiserImage from '../assets/images/car_land_cruiser_2024_1795673879265.jpg';
import tucsonImage from '../assets/images/car_hyundai_tucson_2024_1795673880237.jpg';
import mercedesImage from '../assets/images/car_mercedes_gle_2024_1795673880580.jpg';

interface HeroSectionProps {
  lang: Language;
  startingTicketPriceEtb: number;
  onViewLotteries: () => void;
  onWatchLiveDraw: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  lang,
  startingTicketPriceEtb,
  onViewLotteries,
  onWatchLiveDraw,
}) => {
  const [imgError, setImgError] = useState(false);
  const t = TRANSLATIONS[lang].hero;

  return (
    <section id="top" className="app-hero relative w-full max-w-full overflow-hidden bg-[#090B0E] text-white">
      <div className="relative min-h-[600px] lg:min-h-[680px] w-full max-w-full flex items-center">
        {!imgError ? (
          <img
            src={HERO_BANNER_IMAGE}
            alt="Luxury 2024 Toyota Land Cruiser and executive SUVs showcased in an architectural pavilion"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="absolute inset-0 h-full w-full max-w-full object-cover object-center"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#090B0E] via-[#111922] to-[#0D1A15] flex items-center justify-end pr-16">
            <Car className="h-48 w-48 text-zinc-800" aria-hidden="true" />
          </div>
        )}

        <div
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_76%_78%,rgba(245,158,11,0.2),transparent_38%)]"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#090B0E] via-[#090B0E]/90 to-[#090B0E]/45"
          aria-hidden="true"
        />
        <div
          className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#090B0E] to-transparent"
          aria-hidden="true"
        />

        <div className="pointer-events-none absolute bottom-5 right-4 z-[2] hidden w-[58%] items-end justify-center gap-1 sm:flex lg:bottom-8 lg:right-8" aria-hidden="true">
          <div className="absolute bottom-1 left-[12%] right-[12%] h-10 rounded-full bg-amber-400/20 blur-2xl" />
          <img src={landCruiserImage} alt="" className="relative h-40 w-[34%] object-contain drop-shadow-[0_12px_30px_rgba(245,158,11,0.18)] lg:h-56" />
          <img src={tucsonImage} alt="" className="relative z-10 h-48 w-[38%] object-contain drop-shadow-[0_12px_34px_rgba(250,204,21,0.2)] lg:h-64" />
          <img src={mercedesImage} alt="" className="relative h-40 w-[34%] object-contain drop-shadow-[0_12px_30px_rgba(245,158,11,0.18)] lg:h-56" />
        </div>

        <div className="app-hero-content relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <div className="max-w-2xl lg:max-w-[54%]">
            <p className="mb-5 inline-flex flex-wrap items-center gap-2 rounded-full border border-amber-300/25 bg-black/35 px-4 py-2 text-[11px] sm:text-xs font-semibold tracking-wide text-amber-100 shadow-[0_0_30px_rgba(245,158,11,0.1)] backdrop-blur-md">
              <ShieldCheck className="h-4 w-4 text-amber-300 shrink-0" aria-hidden="true" />
              <span>{t.badge1}</span>
              <span aria-hidden="true" className="text-amber-500/60">|</span>
              <span>{t.badge2}</span>
              <span aria-hidden="true" className="text-amber-500/60">|</span>
              <span>{t.badge3}</span>
            </p>

            <h1
              className="font-display font-bold tracking-tight text-white leading-[1.08] mb-5"
              style={{
                fontSize: 'clamp(2.4rem, 4.7vw, 4.5rem)',
                textWrap: 'balance',
              }}
            >
              {lang === 'en' ? (
                <>
                  Win Your <span className="bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-500 bg-clip-text text-transparent">Dream Car</span> for a Small Ticket Price
                </>
              ) : t.headline}
            </h1>

            <p className="text-base sm:text-lg text-zinc-300 leading-relaxed max-w-xl mb-8">
              {t.subheadline}
            </p>

            <div className="app-hero-actions flex flex-wrap items-center gap-4">
              <a
                href={`/lotteries?lang=${lang}`}
                onClick={(event) => {
                  event.preventDefault();
                  onViewLotteries();
                }}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#F59E0B] to-[#FACC15] px-6 py-3.5 text-sm sm:text-base font-bold text-[#11100B] shadow-[0_8px_30px_rgba(245,158,11,0.25)] transition-all duration-150 hover:brightness-110 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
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
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-400/25 bg-[#11151B]/80 px-6 py-3.5 text-sm sm:text-base font-semibold text-zinc-100 shadow-lg backdrop-blur-md transition-colors duration-150 hover:border-amber-300/45 hover:bg-[#191D24] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <Play className="h-4 w-4 text-amber-300" aria-hidden="true" />
                {t.watchLiveDraw}
              </a>
            </div>

            <div className="mt-10 pt-6 border-t border-zinc-800/80 grid grid-cols-1 sm:grid-cols-3 gap-5 sm:gap-8 max-w-2xl text-sm">
              <div>
                <p className="text-zinc-400 text-xs">{t.startingTicket}</p>
                <p className="font-mono-tabular text-base sm:text-lg font-semibold text-white mt-0.5 whitespace-nowrap">
                  {formatCurrency(startingTicketPriceEtb, lang)}
                </p>
              </div>
              <div>
                <p className="text-zinc-400 text-xs">{t.paymentGateway}</p>
                <p className="text-base sm:text-lg font-semibold text-amber-400 mt-0.5 whitespace-nowrap">
                  CBE &amp; Telebirr
                </p>
              </div>
              <div>
                <p className="text-zinc-400 text-xs">{t.serviceFee}</p>
                <p className="font-mono-tabular text-base sm:text-lg font-semibold text-emerald-400 mt-0.5 whitespace-nowrap">
                  {t.serviceFeeValue}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
