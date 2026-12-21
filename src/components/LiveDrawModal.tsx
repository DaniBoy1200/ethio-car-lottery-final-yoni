import React from 'react';
import { X } from 'lucide-react';
import { DEFAULT_TWITCH_CHANNEL } from '../data/lotteries';

interface LiveDrawModalProps {
  isOpen: boolean;
  channel?: string;
  onClose: () => void;
}

export const LiveDrawModal: React.FC<LiveDrawModalProps> = ({
  isOpen,
  channel,
  onClose,
}) => {
  if (!isOpen) return null;

  const requestedChannel =
    channel?.trim().toLowerCase().replace(/^@/, '') || '';
  const cleanChannel = /^[a-z0-9_]{3,25}$/.test(requestedChannel)
    ? requestedChannel
    : DEFAULT_TWITCH_CHANNEL;
  const playerUrl = `https://player.twitch.tv/?channel=${encodeURIComponent(cleanChannel)}&parent=ethio-car-lottery-final-yoni.onrender.com&parent=localhost&muted=false`;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="live-draw-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl rounded-2xl border border-purple-500/40 bg-[#090B0E] p-4 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-r from-red-500 to-purple-500 animate-pulse" aria-hidden="true" />
            <h2 id="live-draw-modal-title" className="font-display text-lg font-bold text-white">
              Live Draw
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Live Draw"
            className="rounded-lg p-2 text-zinc-300 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <iframe
          src={playerUrl}
          title="Twitch live draw"
          className="aspect-video w-full rounded-xl"
          allow="autoplay; fullscreen"
          allowFullScreen
        />
        <a
          href={`https://www.twitch.tv/${encodeURIComponent(cleanChannel)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex text-sm font-semibold text-purple-300 hover:underline"
        >
          Watch on Twitch
        </a>
      </div>
    </div>
  );
};
