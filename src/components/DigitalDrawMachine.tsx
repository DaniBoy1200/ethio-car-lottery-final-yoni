import React, { useEffect, useRef, useState } from 'react';

export interface LockedDrawParticipant {
  ticketId: string;
  combination: string;
  participantName: string;
  maskedPhone: string;
}

export interface LockedDrawPool {
  lockId: string;
  lotteryId: string;
  vehicle: string;
  lockedAt: string;
  lockedParticipantCount: number;
  participants: LockedDrawParticipant[];
}

export interface LiveDrawResult {
  drawId: string;
  lotteryId: string;
  vehicle: string;
  drawDate: string;
  drawTimestamp: string;
  winningCombination: string;
  winningTicketId: string;
  participantName: string;
  phoneNumber: string;
  maskedPhone: string;
  winnerCity: string;
  winnerImage: string;
  lockedParticipantCount: number;
  actorEmail: string;
  verificationHash?: string;
  round3Sequence?: [number, number, number, number];
}

interface DigitalDrawMachineProps {
  lotteryId: string;
  vehicle: string;
  image?: string;
  onLock: (lotteryId: string) => Promise<LockedDrawPool>;
  winnerCity: string;
  observer: string;
  onDraw: (lockId: string) => Promise<LiveDrawResult>;
  onBackup: (lockId: string) => Promise<LiveDrawResult>;
  onSendSms: (lockId: string, ticketId: string) => Promise<void>;
}

const spinDurationPerReel = 1250;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function downloadParticipants(pool: LockedDrawPool) {
  const rows = [
    ['Ticket ID', 'Participant', 'Phone', 'Ticket Number'],
    ...pool.participants.map((person) => [
      person.ticketId,
      person.participantName,
      person.maskedPhone,
      person.combination,
    ]),
  ];
  const csv = rows
    .map((row) => row.map((field) => `"${field.replace(/"/g, '""')}"`).join(','))
    .join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `locked-participants-${pool.lotteryId}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export const DigitalDrawMachine: React.FC<DigitalDrawMachineProps> = ({
  lotteryId,
  vehicle,
  image,
  onLock,
  winnerCity,
  observer,
  onDraw,
  onBackup,
  onSendSms,
}) => {
  const [pool, setPool] = useState<LockedDrawPool | null>(null);
  const [result, setResult] = useState<LiveDrawResult | null>(null);
  const [digits, setDigits] = useState<[number, number, number, number]>([0, 0, 0, 0]);
  const [lockedReels, setLockedReels] = useState(0);
  const [rollingSound, setRollingSound] = useState(true);
  const [celebrationSound, setCelebrationSound] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showWinner, setShowWinner] = useState(false);
  const [backupUsed, setBackupUsed] = useState(false);
  const [smsSent, setSmsSent] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    setPool(null);
    setResult(null);
    setDigits([0, 0, 0, 0]);
    setLockedReels(0);
    setShowWinner(false);
    setBackupUsed(false);
    setSmsSent(false);
    setError('');
  }, [lotteryId]);

  useEffect(
    () => () => {
      void audioContextRef.current?.close();
    },
    []
  );

  const lockPool = async () => {
    setBusy(true);
    setError('');
    try {
      const locked = await onLock(lotteryId);
      if (!locked.lockId || !Array.isArray(locked.participants)) {
        throw new Error('The server returned an invalid locked participant list.');
      }
      setPool(locked);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to lock the ticket pool.');
    } finally {
      setBusy(false);
    }
  };

  const playSounds = async (): Promise<{
    context: AudioContext | null;
    oscillator: OscillatorNode | null;
  }> => {
    if (!rollingSound && !celebrationSound) return { context: null, oscillator: null };
    const context = new AudioContext();
    audioContextRef.current = context;
    if (context.state === 'suspended') await context.resume();
    if (!rollingSound) return { context, oscillator: null };
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'sawtooth';
    oscillator.frequency.value = 58;
    gain.gain.value = 0.025;
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    return { context, oscillator };
  };

  const playChime = (context: AudioContext | null) => {
    if (!context || !celebrationSound) return;
    [660, 880, 1100].forEach((frequency, index) => {
      const tone = context.createOscillator();
      const gain = context.createGain();
      const start = context.currentTime + index * 0.12;
      tone.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.3);
      tone.connect(gain);
      gain.connect(context.destination);
      tone.start(start);
      tone.stop(start + 0.32);
    });
  };

  const animateWinner = async (winner: LiveDrawResult) => {
    const raw = winner.winningCombination.replace(/[^\d]/g, '');
    const finalDigits =
      winner.round3Sequence?.length === 4
        ? winner.round3Sequence
        : (raw.slice(-4).split('').map(Number) as [number, number, number, number]);
    if (finalDigits.length !== 4) throw new Error('The server returned an invalid winning ticket number.');
    setShowWinner(false);
    setDigits([0, 0, 0, 0]);
    setLockedReels(0);
    const { context, oscillator } = await playSounds();
    let ticking = true;
    let stoppedReels = 0;
    let tick = 0;
    const interval = window.setInterval(() => {
      if (!ticking) return;
      tick = (tick + 1) % 10;
      setDigits((current) =>
        current.map((_, index) =>
          index >= stoppedReels ? (tick + index * 3) % 10 : current[index]
        ) as [number, number, number, number]
      );
    }, 55);

    for (let reel = 0; reel < 4; reel += 1) {
      await wait(spinDurationPerReel);
      setDigits((current) => {
        const next = [...current] as [number, number, number, number];
        next[reel] = finalDigits[reel];
        return next;
      });
      setLockedReels(reel + 1);
      stoppedReels = reel + 1;
    }
    ticking = false;
    window.clearInterval(interval);
    oscillator?.stop();
    playChime(context);
    if (context) {
      window.setTimeout(() => {
        void context.close();
        if (audioContextRef.current === context) audioContextRef.current = null;
      }, 600);
    }
    setResult(winner);
    setShowWinner(true);
  };

  const spin = async () => {
    if (!pool || busy) return;
    setBusy(true);
    setError('');
    try {
      const winner = await onDraw(pool.lockId);
      await animateWinner(winner);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to execute the official draw.');
    } finally {
      setBusy(false);
    }
  };

  const chooseBackup = async () => {
    if (!pool || busy || backupUsed) return;
    setBusy(true);
    setError('');
    try {
      const winner = await onBackup(pool.lockId);
      setShowWinner(false);
      await animateWinner(winner);
      setBackupUsed(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to select a backup winner.');
    } finally {
      setBusy(false);
    }
  };

  const winnerPhone = result?.phoneNumber || '';
  const sendWinnerSms = async () => {
    if (!pool || !result || busy || smsSent) return;
    setBusy(true);
    setError('');
    try {
      await onSendSms(pool.lockId, result.winningTicketId);
      setSmsSent(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to send winner SMS.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-5 rounded-2xl border border-slate-200 bg-[#0B0E14] p-5 text-white shadow-xl dark:border-zinc-800 sm:p-7">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-amber-400">
            Digital Draw Engine · 1-Spin Grand Draw
          </p>
          <h3 className="mt-1 font-display text-2xl font-black">{vehicle}</h3>
        </div>
        <span className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-200">
          Confirmed paid tickets only
        </span>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {digits.map((digit, index) => (
          <div
            key={index}
            className={`rounded-2xl border p-4 text-center shadow-[0_0_24px_rgba(16,185,129,0.12)] ${
              index < lockedReels
                ? 'border-amber-400 bg-amber-500/10 text-amber-300'
                : busy
                  ? 'border-emerald-400 bg-emerald-950/30 text-emerald-300'
                  : 'border-zinc-700 bg-[#090B0E] text-white'
            }`}
          >
            <span className="block text-[10px] uppercase tracking-widest text-zinc-500">
              Reel {index + 1}
            </span>
            <span className="font-mono-tabular text-6xl font-black tabular-nums sm:text-7xl">
              {digit}
            </span>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-800 bg-[#090B0E] p-4">
        <div className="flex flex-wrap gap-5 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={rollingSound}
              onChange={(event) => setRollingSound(event.target.checked)}
            />
            Rolling drum sound
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={celebrationSound}
              onChange={(event) => setCelebrationSound(event.target.checked)}
            />
            Celebration chime
          </label>
        </div>
        <span className="text-xs text-zinc-400">1st digit → 2nd digit → 3rd digit → 4th digit</span>
      </div>

      {!pool ? (
        <button
          type="button"
          disabled={busy || !lotteryId}
          onClick={lockPool}
          className="w-full rounded-xl bg-emerald-600 px-5 py-4 text-base font-black text-white hover:bg-emerald-500 disabled:opacity-50"
        >
          Step 1: Lock Ticket Pool &amp; Show Participant Board
        </button>
      ) : (
        <div className="space-y-4 rounded-xl border border-emerald-500/40 bg-emerald-950/20 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="font-display text-xl font-black text-emerald-300">
                {pool.lockedParticipantCount.toLocaleString()} Confirmed Tickets
              </h4>
              <p className="mt-1 text-xs text-zinc-400">
                Locked {new Date(pool.lockedAt).toLocaleString()} · Locked pool is frozen for this draw.
              </p>
            </div>
            <button
              type="button"
              onClick={() => downloadParticipants(pool)}
              className="rounded-lg border border-zinc-600 px-3 py-2 text-xs font-semibold hover:border-emerald-400"
            >
              Export Locked List (CSV)
            </button>
          </div>
          <div className="max-h-64 overflow-auto rounded-lg border border-zinc-800">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-[#11151B] text-zinc-400">
                <tr>
                  <th className="p-2">Ticket ID</th>
                  <th className="p-2">Participant</th>
                  <th className="p-2">Phone</th>
                  <th className="p-2">Number</th>
                </tr>
              </thead>
              <tbody>
                {pool.participants.map((person) => (
                  <tr key={person.ticketId} className="border-t border-zinc-800 text-zinc-200">
                    <td className="p-2 font-mono">{person.ticketId}</td>
                    <td className="p-2">{person.participantName}</td>
                    <td className="p-2">{person.maskedPhone}</td>
                    <td className="p-2 font-mono">{person.combination}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button
            type="button"
            disabled={busy || Boolean(result)}
            onClick={spin}
            className="w-full rounded-xl bg-amber-400 px-5 py-5 text-lg font-black uppercase tracking-wide text-zinc-950 shadow-[0_0_24px_rgba(251,191,36,0.25)] hover:bg-amber-300 disabled:opacity-50"
          >
            {busy ? 'Official Draw in Progress…' : 'Guest / Witness: Press to Spin'}
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200">
          {error}
        </p>
      )}

      {result && (
        <div
          className={`${
            showWinner ? 'fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-[#070A0F] p-4 sm:p-8' : 'hidden'
          }`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="official-winner-title"
        >
          <div className="w-full max-w-6xl space-y-6 rounded-3xl border-2 border-amber-400/70 bg-gradient-to-br from-amber-500/20 via-[#11151B] to-emerald-950/40 p-5 shadow-[0_0_80px_rgba(251,191,36,0.25)] sm:p-10">
            <header className="flex flex-wrap items-center justify-between gap-4 border-b border-amber-400/20 pb-4">
              <h2 id="official-winner-title" style={{ fontSize: 'clamp(1.5rem, 4vw, 3rem)' }} className="font-display font-black text-amber-300">
                OFFICIAL WINNER / ኦፊሴላዊ አሸናፊ
              </h2>
              <span className="font-mono text-sm text-amber-200">{result.drawId}</span>
            </header>
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_2fr]">
              {result.winnerImage || image ? (
                <img
                  src={result.winnerImage || image}
                  alt={result.vehicle}
                  className="max-h-80 w-full rounded-2xl border border-amber-400/40 object-cover"
                />
              ) : null}
              <div className="space-y-5">
                <div>
                  <p className="text-xs uppercase tracking-widest text-zinc-400">Winner's Full Name</p>
                  <p style={{ fontSize: 'clamp(2rem, 5.5vw, 4.5rem)', overflowWrap: 'anywhere' }} className="mt-1 font-display font-black text-white">
                    {result.participantName}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-widest text-zinc-400">Winning Ticket</p>
                  <p style={{ fontSize: 'clamp(2.5rem, 8vw, 6rem)' }} className="mt-1 font-mono font-black text-amber-300">
                    {result.winningCombination}
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold text-emerald-300">
                    {result.winningTicketId}
                  </p>
                </div>
                <p className="text-lg font-semibold text-white">{result.winnerCity}</p>
                <p className="font-display text-xl text-white">{result.vehicle}</p>
                <div className="rounded-xl border border-zinc-700 bg-black/20 p-4">
                  <p className="text-xs text-zinc-400">Winner phone · operator view</p>
                  <p className="mt-1 font-mono text-xl font-bold text-white">{winnerPhone}</p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <a
                    href={`tel:${winnerPhone.replace(/[^\d+]/g, '')}`}
                    className="rounded-xl bg-emerald-500 px-5 py-3 font-bold text-zinc-950"
                  >
                    Call Winner Live
                  </a>
                  <button
                    type="button"
                    onClick={() => void sendWinnerSms()}
                    disabled={busy || smsSent}
                    className="rounded-xl border border-zinc-600 px-5 py-3 font-bold text-white disabled:opacity-50"
                  >
                    {smsSent ? 'Winner SMS Sent' : 'Send Winner SMS'}
                  </button>
                  <button
                    type="button"
                    disabled={busy || backupUsed}
                    onClick={() => void chooseBackup()}
                    className="rounded-xl border border-amber-400/60 px-5 py-3 font-bold text-amber-200 disabled:opacity-50"
                  >
                    Draw Backup Winner
                  </button>
                </div>
                {error && (
                  <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200">
                    {error}
                  </p>
                )}
              </div>
            </div>
            <footer className="border-t border-amber-400/20 pt-3 text-xs text-zinc-400">
              Locked tickets: {result.lockedParticipantCount.toLocaleString()} · Drawn: {result.drawTimestamp} · Operator/admin: {result.actorEmail} · Witness: {observer} · {winnerCity}
            </footer>
            <button
              type="button"
              onClick={() => setShowWinner(false)}
              className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-200"
            >
              Close Winner Card
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
