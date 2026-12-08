import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, MapPin, Search, User } from 'lucide-react';
import {
  DrawRoundResultRecord,
  OfficialLiveDrawState,
  PrizeRecord,
  PurchasedTicketRecord,
  RecentWinner,
  SEEDED_DRAW_RESULTS,
  VerifiedParticipantEntry,
} from '../data/lotteries';
import { Language, TRANSLATIONS, formatCurrency } from '../i18n/translations';
import { LiveDrawStage, LiveMatchedWinner } from './LiveDrawStage';

interface RecentWinnersProps {
  lang: Language;
  winners: RecentWinner[];
  orders: PurchasedTicketRecord[];
  prizes?: PrizeRecord[];
  drawResults?: DrawRoundResultRecord[];
  officialDraw?: OfficialLiveDrawState | null;
  verifiedParticipants?: VerifiedParticipantEntry[];
}

export const RecentWinners: React.FC<RecentWinnersProps> = ({
  lang,
  winners,
  orders,
  prizes = [],
  drawResults = SEEDED_DRAW_RESULTS,
  officialDraw = null,
  verifiedParticipants = [],
}) => {
  const t = TRANSLATIONS[lang].winners;
  const lt = TRANSLATIONS[lang].liveDraw;
  const pt = TRANSLATIONS[lang].portal;
  const [resultsFilter, setResultsFilter] = useState<
    'all' | 'REGISTERED_MATCH' | 'UNREGISTERED_REDRAW'
  >('all');
  const [verifiedSearch, setVerifiedSearch] = useState('');

  const prizeStatusByTicketOrWinner = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of prizes) {
      if (p.winningTicketId) map.set(p.winningTicketId, p.claimStatus);
      if (p.drawId) map.set(p.drawId, p.claimStatus);
    }
    return map;
  }, [prizes]);

  const filteredVerified = useMemo(() => {
    const q = verifiedSearch.trim().toLowerCase();
    if (!q) return verifiedParticipants;
    return verifiedParticipants.filter(
      (entry) =>
        entry.ticketNumber.toLowerCase().includes(q) ||
        entry.maskedName.toLowerCase().includes(q) ||
        entry.carName.toLowerCase().includes(q) ||
        entry.maskedPhone.toLowerCase().includes(q)
    );
  }, [verifiedParticipants, verifiedSearch]);

  const liveMatchedWinner = useMemo<LiveMatchedWinner | null>(() => {
    if (
      !officialDraw ||
      officialDraw.officialDrawAvailable === false ||
      !officialDraw.drawId ||
      !Array.isArray(officialDraw.round3Sequence) ||
      officialDraw.round3Sequence.length !== 4
    ) {
      return null;
    }
    const seq = officialDraw.round3Sequence;
    return {
      participantName: officialDraw.participantName,
      winningCombo: `[${seq[0]} - ${seq[1]} - ${seq[2]} - ${seq[3]}]`,
      winningTicketId: officialDraw.winningTicketId,
      maskedPhone: officialDraw.maskedPhone,
      vehicle: officialDraw.vehicle,
      drawId: officialDraw.drawId,
      drawDate: officialDraw.drawDate,
    };
  }, [officialDraw]);

  const filteredResults = useMemo(() => {
    if (resultsFilter === 'all') return drawResults;
    return drawResults.filter((r) => r.outcomeStatus === resultsFilter);
  }, [drawResults, resultsFilter]);

  return (
    <section
      id="winners"
      className="py-16 sm:py-20 bg-slate-50 dark:bg-[#090B0E] border-b border-slate-200 dark:border-zinc-800/80"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-10">
          <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400 mb-2">
            {t.kicker}
          </p>
          <h2
            className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white"
            style={{ textWrap: 'balance' }}
          >
            {t.title}
          </h2>
          <p className="mt-3 text-base text-slate-600 dark:text-zinc-400 leading-relaxed">
            {t.subtitle}
          </p>
        </div>

        <div className="mb-12">
          <LiveDrawStage
            lang={lang}
            orders={orders}
            prizes={prizes}
            winners={winners}
            readOnly={true}
            officialDraw={officialDraw}
          />
        </div>

        {liveMatchedWinner && (
          <div className="mb-8 rounded-2xl border border-amber-400/70 bg-gradient-to-br from-amber-500/15 via-white to-emerald-50 dark:from-amber-500/15 dark:via-[#11151B] dark:to-emerald-950/30 p-6 shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-400/25 pb-3.5 mb-4">
              <div className="flex items-center gap-2.5">
                <Award className="h-5 w-5 text-amber-500 shrink-0" aria-hidden="true" />
                <span className="font-display text-base sm:text-lg font-extrabold text-amber-700 dark:text-amber-300">
                  {lt.matchedHeadline}
                </span>
              </div>
              <span className="font-mono-tabular text-xs font-semibold text-amber-700 dark:text-amber-300 border border-amber-400/40 bg-amber-500/10 rounded-md px-2.5 py-1">
                {liveMatchedWinner.drawId}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 text-sm">
              <div>
                <span className="block text-xs text-slate-500 dark:text-zinc-400">
                  {lt.winnerFullNameLabel}
                </span>
                <span className="mt-1 inline-block font-display text-base font-bold text-slate-900 dark:text-white">
                  {liveMatchedWinner.participantName}
                </span>
              </div>
              <div>
                <span className="block text-xs text-slate-500 dark:text-zinc-400">
                  {lt.winningComboLabel}
                </span>
                <span className="mt-1 inline-block font-mono-tabular text-base font-extrabold text-amber-600 dark:text-amber-300">
                  {liveMatchedWinner.winningCombo}
                </span>
              </div>
              <div>
                <span className="block text-xs text-slate-500 dark:text-zinc-400">
                  {lt.winningTicketIdLabel}
                </span>
                <span className="mt-1 inline-block font-mono-tabular text-base font-bold text-emerald-700 dark:text-emerald-400">
                  {liveMatchedWinner.winningTicketId}
                </span>
              </div>
              <div>
                <span className="block text-xs text-slate-500 dark:text-zinc-400">
                  {lt.maskedPhoneLabel}
                </span>
                <span className="mt-1 inline-block font-mono-tabular text-base font-semibold text-slate-800 dark:text-zinc-200">
                  {liveMatchedWinner.maskedPhone}
                </span>
              </div>
              <div>
                <span className="block text-xs text-slate-500 dark:text-zinc-400">
                  {lt.vehicleLabel}
                </span>
                <span className="mt-1 inline-block font-display text-base font-semibold text-slate-900 dark:text-white">
                  {liveMatchedWinner.vehicle}
                </span>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {winners.map((winner) => {
            const displayName = winner.participantName || winner.maskedName;
            return (
              <article
                key={winner.id}
                className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#11151B] p-6 flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div>
                  <div className="flex items-center gap-4 mb-5">
                    <div
                      className="relative flex h-14 w-14 items-center justify-center rounded-full border border-slate-200 dark:border-zinc-700 bg-gradient-to-br from-emerald-600/15 via-amber-500/15 to-red-600/15 text-slate-800 dark:text-zinc-100 shrink-0"
                      aria-label={`Protected winner portrait placeholder for ${displayName}`}
                    >
                      <User
                        className="h-6 w-6 text-emerald-700 dark:text-emerald-400"
                        aria-hidden="true"
                      />
                      <span className="sr-only">{winner.initials}</span>
                    </div>

                    <div>
                      <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                        {displayName}
                      </h3>
                      <p className="flex items-center gap-1 text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                        <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{winner.city}</span>
                      </p>
                      {winner.maskedPhone && (
                        <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                          {winner.maskedPhone}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-3 border-t border-slate-100 dark:border-zinc-800/80 pt-4">
                    <div>
                      <span className="block text-xs text-slate-500 dark:text-zinc-400">
                        {t.vehicleWon}
                      </span>
                      <span className="font-display text-base font-semibold text-slate-900 dark:text-white">
                        {t.wonPrefix} {winner.carWon}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs gap-2">
                      <div>
                        <span className="block text-slate-500 dark:text-zinc-500">
                          {t.winningTicket}
                        </span>
                        <span className="font-mono-tabular text-sm font-bold text-emerald-600 dark:text-emerald-400">
                          {t.ticketPrefix} {winner.ticketNumber}
                        </span>
                        {winner.winningTicketId && (
                          <span className="block font-mono-tabular text-[11px] text-amber-600 dark:text-amber-300 mt-0.5">
                            {winner.winningTicketId}
                          </span>
                        )}
                      </div>
                      <div className="text-right">
                        <span className="block text-slate-500 dark:text-zinc-500">
                          {t.drawDate}
                        </span>
                        <span className="text-slate-700 dark:text-zinc-300 font-medium">
                          {winner.drawDate}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-slate-100 dark:border-zinc-800/80 space-y-2 text-xs text-slate-500 dark:text-zinc-400">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5">
                      <Award className="h-3.5 w-3.5 text-amber-500 shrink-0" aria-hidden="true" />
                      <span>{formatCurrency(winner.prizeValueEtb, lang)}</span>
                    </span>
                    <span className="font-mono-tabular">{winner.auditRef}</span>
                  </div>
                  {(() => {
                    const claimStatus =
                      (winner.winningTicketId &&
                        prizeStatusByTicketOrWinner.get(winner.winningTicketId)) ||
                      (winner.auditRef && prizeStatusByTicketOrWinner.get(winner.auditRef)) ||
                      'Handed Over';
                    const isHandedOver = claimStatus === 'Handed Over';
                    const statusLabel =
                      claimStatus === 'Handed Over'
                        ? pt.claimHandedOver
                        : claimStatus === 'Assigned'
                        ? pt.claimAssigned
                        : pt.claimPending;
                    return (
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-[11px]">{pt.claimStatus}:</span>
                        <span
                          className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold border ${
                            isHandedOver
                              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                              : 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          <span>{statusLabel}</span>
                        </span>
                      </div>
                    );
                  })()}
                </div>
              </article>
            );
          })}
        </div>

        {/* Public Verified Participants List */}
        {verifiedParticipants.length > 0 && (
          <div className="mt-14 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mb-1">
                  {t.verifiedBadge}
                </p>
                <h3 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  {t.verifiedListTitle}
                </h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
                  {t.verifiedListSubtitle}
                </p>
              </div>
              <div className="relative w-full sm:w-80">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-zinc-500"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={verifiedSearch}
                  onChange={(e) => setVerifiedSearch(e.target.value)}
                  placeholder={t.searchParticipantsPlaceholder}
                  aria-label={t.searchParticipantsPlaceholder}
                  className="w-full rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#11151B] pl-9 pr-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            {filteredVerified.length === 0 ? (
              <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#11151B] p-6 text-center text-sm text-slate-500 dark:text-zinc-400">
                {t.noVerifiedParticipants}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-96 overflow-y-auto pr-1">
                {filteredVerified.slice(0, 60).map((entry) => (
                  <div
                    key={`${entry.orderId}-${entry.ticketNumber}`}
                    className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#11151B] px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
                        <span className="font-mono-tabular text-emerald-600 dark:text-emerald-400">
                          {t.ticketPrefix} #{entry.ticketNumber}
                        </span>{' '}
                        — {entry.maskedName}
                      </p>
                      <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                        {entry.maskedPhone} · {entry.carName}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 shrink-0">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      <span>{t.verifiedBadge}</span>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Previous Draws & Results History */}
        <div className="mt-14 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mb-1">
                {t.resultsKicker}
              </p>
              <h3 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                {t.resultsTitle}
              </h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
                {t.resultsSubtitle}
              </p>
            </div>

            <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#11151B] p-1 self-start sm:self-auto">
              {(
                [
                  { id: 'all', label: t.filterAll },
                  { id: 'REGISTERED_MATCH', label: t.filterMatched },
                  { id: 'UNREGISTERED_REDRAW', label: t.filterRedraw },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setResultsFilter(tab.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    resultsFilter === tab.id
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#11151B] overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-zinc-800 text-xs text-slate-500 dark:text-zinc-400">
                <tr>
                  <th className="py-3 px-5 font-medium">{t.colDrawId}</th>
                  <th className="py-3 px-4 font-medium">{t.colRound}</th>
                  <th className="py-3 px-4 font-medium">{lt.vehicleLabel}</th>
                  <th className="py-3 px-4 font-medium">{t.colNumbers}</th>
                  <th className="py-3 px-4 font-medium">{t.colOutcome}</th>
                  <th className="py-3 px-4 font-medium">{t.colTicketId}</th>
                  <th className="py-3 px-5 font-medium text-right">{t.colTime}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-zinc-800">
                {filteredResults.map((row) => {
                  const isMatch = row.outcomeStatus === 'REGISTERED_MATCH';
                  return (
                    <tr key={row.id}>
                      <td className="py-3 px-5 font-mono-tabular text-xs font-semibold text-slate-900 dark:text-white">
                        {row.drawId}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-xs font-semibold text-slate-700 dark:text-zinc-300">
                        R{row.roundNumber}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 dark:text-zinc-200">
                        {row.vehicle}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-xs font-bold text-amber-600 dark:text-amber-300">
                        {row.displayCombination}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                            isMatch
                              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {isMatch ? t.outcomeMatched : t.outcomeRedraw}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-xs text-slate-600 dark:text-zinc-300">
                        {row.winningTicketId ? (
                          <span>
                            {row.winningTicketId}
                            {row.participantName ? ` · ${row.participantName}` : ''}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-3 px-5 text-xs text-slate-500 dark:text-zinc-400 text-right whitespace-nowrap">
                        {row.timestampDisplay}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
};
