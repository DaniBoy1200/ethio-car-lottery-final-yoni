import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Image as ImageIcon,
  Loader2,
  Lock,
  Search,
  ShieldCheck,
  Smartphone,
  Shuffle,
  Trash2,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import {
  CarLottery,
  CustomerProfile,
  MAX_PARTICIPANTS_PER_LOTTERY,
  PaymentChannel,
  PurchasedTicketRecord,
  TICKET_GRID_MAX,
  buildLotteryTicketGrid,
  formatCombinationBracket,
  formatTicketNumber3,
  getLotteryServiceFee,
  parseTicketNumber001To2000,
} from '../data/lotteries';
import { Language, TRANSLATIONS, formatCurrency } from '../i18n/translations';
import { auth } from '../lib/firebase';

interface TicketPurchaseModalProps {
  lang: Language;
  isOpen: boolean;
  lottery: CarLottery | null;
  allLotteries: CarLottery[];
  takenCombinations: string[];
  pendingCombinations: string[];
  takenTicketNumbers?: string[];
  pendingTicketNumbers?: string[];
  customerSession?: CustomerProfile | null;
  defaultAgentCode?: string;
  onSelectLottery: (lottery: CarLottery) => void;
  onClose: () => void;
  onRequireAuth?: (lottery?: CarLottery) => void;
  onOrderSubmitted?: (pendingOrder: PurchasedTicketRecord) => void;
  onRouteToTelebirr: (pendingOrder: PurchasedTicketRecord) => void;
  onOpenDashboard: () => void;
}

interface ReceivingAccounts {
  telebirr: {
    phone: string;
    recipientName: string;
  };
  cbe: ReceivingBankAccount;
  abyssinia: ReceivingBankAccount;
  awash: ReceivingBankAccount;
}

interface ReceivingBankAccount {
  accountNumber: string;
  recipientName: string;
}

const DEFAULT_RECEIVING_ACCOUNTS: ReceivingAccounts = {
  telebirr: {
    phone: '0901658287',
    recipientName: 'ተስፋዬ ጎርፉ',
  },
  cbe: {
    accountNumber: '1000697687778',
    recipientName: 'ተስፋዬ ጎርፉ',
  },
  abyssinia: {
    accountNumber: '246611057',
    recipientName: 'ተስፋዬ ጎርፉ',
  },
  awash: {
    accountNumber: '013201651026500',
    recipientName: 'ተስፋዬ ጎርፉ',
  },
};

type FlowStep = 'details' | 'payment' | 'confirmed';
const PAGE_SIZE = 40;
const TOTAL_TICKETS = TICKET_GRID_MAX;
const TICKET_RANGE_SIZE = 400;
const MAX_RECEIPT_BYTES = 10 * 1024 * 1024;
const ALLOWED_RECEIPT_TYPES = new Set(['image/png', 'image/jpeg']);
const COMMON_COUNTRIES = [
  'Ethiopia',
  'UAE',
  'Saudi Arabia',
  'USA',
  'UK',
  'Canada',
  'Kenya',
  'Germany',
  'Qatar',
  'South Africa',
];

type TicketCellStatus = 'available' | 'selected' | 'pending' | 'sold';

interface TicketCellProps {
  ticketNumber: string;
  combination: string;
  status: TicketCellStatus;
  statusTag: string;
  pendingError: string;
  soldError: string;
  highlighted: boolean;
  onToggle: (item: { combination: string; status: TicketCellStatus }) => void;
}

const TicketCell = React.memo(function TicketCell({
  ticketNumber,
  combination,
  status,
  statusTag,
  pendingError,
  soldError,
  highlighted,
  onToggle,
}: TicketCellProps) {
  const isSelected = status === 'selected';
  const isPending = status === 'pending';
  const isSold = status === 'sold';
  const isBlocked = isPending || isSold;
  const tileClasses = isSelected
    ? 'border-[#10B981] bg-[#10B981] text-zinc-950 shadow-sm cursor-pointer'
    : isPending
      ? 'border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300 opacity-85 cursor-not-allowed'
      : isSold
        ? 'border-red-900 bg-red-950/40 text-red-300/70 opacity-90 cursor-not-allowed'
        : 'border-zinc-700 bg-[#11151B] text-slate-800 dark:text-zinc-200 hover:border-zinc-500 hover:bg-zinc-800 cursor-pointer';

  return (
    <button
      type="button"
      data-ticket-number={ticketNumber}
      disabled={isBlocked}
      aria-disabled={isBlocked}
      aria-pressed={isSelected}
      onClick={() => onToggle({ combination, status })}
      title={
        isPending
          ? pendingError
          : isSold
            ? soldError
            : `#${ticketNumber}`
      }
      className={`min-h-10 w-full min-w-0 rounded-lg border px-0.5 py-1 text-center transition-colors flex items-center justify-center ${tileClasses} ${
        highlighted ? 'ring-2 ring-amber-300 ring-offset-2 ring-offset-[#090B0E]' : ''
      }`}
    >
      <span className={`font-mono-tabular text-[10px] sm:text-xs font-bold ${isSold ? 'line-through' : ''}`}>
        {ticketNumber}
      </span>
      <span className="sr-only">{statusTag}</span>
    </button>
  );
});

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getTelegramWebApp(): {
  requestContact?: (callback?: (ok: boolean, eventData?: unknown) => void) => void;
  onEvent?: (eventName: string, handler: (eventData: unknown) => void) => void;
  offEvent?: (eventName: string, handler: (eventData: unknown) => void) => void;
} | null {
  if (typeof window === 'undefined') return null;
  const tg = (window as unknown as { Telegram?: { WebApp?: unknown } }).Telegram?.WebApp;
  if (!tg || typeof tg !== 'object') return null;
  return tg as {
    requestContact?: (callback?: (ok: boolean, eventData?: unknown) => void) => void;
    onEvent?: (eventName: string, handler: (eventData: unknown) => void) => void;
    offEvent?: (eventName: string, handler: (eventData: unknown) => void) => void;
  };
}

export const TicketPurchaseModal: React.FC<TicketPurchaseModalProps> = ({
  lang,
  isOpen,
  lottery,
  allLotteries,
  takenCombinations,
  pendingCombinations,
  takenTicketNumbers = [],
  pendingTicketNumbers = [],
  customerSession = null,
  defaultAgentCode = '',
  onSelectLottery,
  onClose,
  onRequireAuth,
  onOrderSubmitted,
  onRouteToTelebirr,
  onOpenDashboard,
}) => {
  const [step, setStep] = useState<FlowStep>('details');
  const [participantName, setParticipantName] = useState('');
  const [country, setCountry] = useState('Ethiopia');
  const [phoneInput, setPhoneInput] = useState('+251 911 482 910');
  const [registrationToken, setRegistrationToken] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [telegramNotice, setTelegramNotice] = useState('');

  const [selectedTickets, setSelectedTickets] = useState<string[]>([]);
  const [targetQty, setTargetQty] = useState<number>(1);
  const [activePage, setActivePage] = useState<number>(1);
  const [highlightedTicket, setHighlightedTicket] = useState<string>('');
  const [ticketSearch, setTicketSearch] = useState('');
  const [ticketSearchOutOfRange, setTicketSearchOutOfRange] = useState(false);
  const [showTicketPicker, setShowTicketPicker] = useState<boolean>(true);
  const [remoteAvailability, setRemoteAvailability] = useState<{
    lotteryId: string;
    ticketsSold: number;
    takenCombinations: string[];
    pendingCombinations: string[];
    takenTicketNumbers: string[];
    pendingTicketNumbers: string[];
  } | null>(null);
  const [reservationSeconds, setReservationSeconds] = useState(600);

  const [receivingAccounts, setReceivingAccounts] = useState<ReceivingAccounts>(
    DEFAULT_RECEIVING_ACCOUNTS
  );
  const [copiedField, setCopiedField] = useState<
    'telebirr' | 'cbe' | 'abyssinia' | 'awash' | null
  >(null);
  const [paymentChannel, setPaymentChannel] = useState<PaymentChannel>('Telebirr');
  const [transactionRef, setTransactionRef] = useState('');
  const [agentCode, setAgentCode] = useState(defaultAgentCode);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string>('');
  const [isDragOver, setIsDragOver] = useState(false);
  const [senderAccountNumber, setSenderAccountNumber] = useState('');
  const [confirmedRecord, setConfirmedRecord] = useState<PurchasedTicketRecord | null>(
    null
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const highlightTimerRef = useRef<number | null>(null);
  const gridTouchStartRef = useRef<{ x: number; y: number } | null>(null);
  const t = TRANSLATIONS[lang].checkout;
  const speakGuide = (step: 'choose' | 'pay' | 'member') => {
    if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') return;
    const locale = lang === 'am' ? 'am-ET' : lang === 'om' ? 'om-ET' : 'en-US';
    const guides = {
      en: {
        choose: 'Choose Number: select an available ticket, or use Pick a Lucky Number for Me.',
        pay: 'Pay and Upload Receipt: enter buyer details, pay the exact ticket total, then upload a clear receipt.',
        member: 'Member List: open Members and Ticket History to find confirmed ticket holders.',
      },
      am: {
        choose: 'ቁጥር ይምረጡ፦ ነጻ የሆነ ትኬት ይምረጡ ወይም የዕድል ቁጥር ለእኔ ይምረጡ።',
        pay: 'ይክፈሉ እና ደረሰኝ ያስገቡ።',
        member: 'የአባላት ዝርዝር፦ የተረጋገጡ ተከፋዮችን ለማግኘት አባላት እና የትኬት ታሪክን ይክፈቱ።',
      },
      om: {
        choose: 'Lakkoofsa Filadhu: tikeetii qophaahee filadhu yookaan Lakkoofsa Eebbafamaa Naaf Filadhu.',
        pay: 'Kaffaliitii fi Ragaa Olkaaʻi: odeeffannoo bitataa guuti, kaffaltii sirrii kaffali, ragaa kaffaltii ifaa olkaaʻi.',
        member: 'Tarreeffama Miseensotaa: miseensa fi seenaa tikeetii banuudhaan tikeetii mirkanaaʼe argadhu.',
      },
    };
    const languageGroup = lang === 'am' ? 'am' : lang === 'om' ? 'om' : 'en';
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(guides[languageGroup][step]);
    utterance.lang = locale;
    utterance.rate = 0.92;
    window.speechSynthesis.speak(utterance);
  };

  const canUseTelegramContact = useMemo(() => {
    const tg = getTelegramWebApp();
    return Boolean(tg && typeof tg.requestContact === 'function');
  }, [isOpen]);

  const mergedTakenTicketNumbers = useMemo(() => {
    const set = new Set<string>();
    for (const raw of takenTicketNumbers) {
      const parsed = parseTicketNumber001To2000(raw);
      if (parsed) set.add(parsed);
    }
    if (remoteAvailability && remoteAvailability.lotteryId === lottery?.id) {
      for (const raw of remoteAvailability.takenTicketNumbers) {
        const parsed = parseTicketNumber001To2000(raw);
        if (parsed) set.add(parsed);
      }
    }
    return Array.from(set);
  }, [takenTicketNumbers, remoteAvailability, lottery?.id]);

  const mergedPendingTicketNumbers = useMemo(() => {
    const set = new Set<string>();
    for (const raw of pendingTicketNumbers) {
      const parsed = parseTicketNumber001To2000(raw);
      if (parsed) set.add(parsed);
    }
    if (remoteAvailability && remoteAvailability.lotteryId === lottery?.id) {
      for (const raw of remoteAvailability.pendingTicketNumbers) {
        const parsed = parseTicketNumber001To2000(raw);
        if (parsed) set.add(parsed);
      }
    }
    return Array.from(set);
  }, [pendingTicketNumbers, remoteAvailability, lottery?.id]);

  const prevIsOpenRef = useRef(false);
  useEffect(() => {
    if (isOpen && !prevIsOpenRef.current) {
      if (!customerSession) {
        onRequireAuth?.(lottery || undefined);
        return;
      }
      setStep('details');
      setParticipantName(customerSession.participantName || customerSession.fullName || '');
      setCountry(customerSession.country || 'Ethiopia');
      setPhoneInput(customerSession.phoneNumber || customerSession.phone || '+251 911 482 910');
      setRegistrationToken('');
      setErrorMsg('');
      setTelegramNotice('');
      setIsLoading(false);
      setReservationSeconds(600);
      setConfirmedRecord(null);
      setSelectedTickets([]);
      setTargetQty(1);
      setActivePage(1);
      setHighlightedTicket('');
      setTicketSearch('');
      setTicketSearchOutOfRange(false);
      setShowTicketPicker(true);
      setPaymentChannel('Telebirr');
      setTransactionRef('');
      setAgentCode(defaultAgentCode || '');
      setReceiptFile(null);
      setSenderAccountNumber('');
      setCopiedField(null);
      setIsDragOver(false);
    }
    if (!isOpen) {
      setSelectedTickets([]);
      setStep('details');
    }
    prevIsOpenRef.current = isOpen;
  }, [isOpen, customerSession?.id, defaultAgentCode, lottery, onRequireAuth]);

  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!receiptFile) {
      setReceiptPreviewUrl('');
      return;
    }
    const objectUrl = URL.createObjectURL(receiptFile);
    setReceiptPreviewUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [receiptFile]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    fetch('/api/telebirr/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data || !data.receivingAccounts) return;
        const tb = data.receivingAccounts.telebirr;
        const cbe = data.receivingAccounts.cbe;
        const abyssinia = data.receivingAccounts.abyssinia;
        const awash = data.receivingAccounts.awash;
        setReceivingAccounts({
          telebirr: {
            phone: String(tb?.phone || DEFAULT_RECEIVING_ACCOUNTS.telebirr.phone),
            recipientName: String(
              tb?.recipientName || DEFAULT_RECEIVING_ACCOUNTS.telebirr.recipientName
            ),
          },
          cbe: {
            accountNumber: String(
              cbe?.accountNumber || DEFAULT_RECEIVING_ACCOUNTS.cbe.accountNumber
            ),
            recipientName: String(
              cbe?.recipientName || DEFAULT_RECEIVING_ACCOUNTS.cbe.recipientName
            ),
          },
          abyssinia: {
            accountNumber: String(
              abyssinia?.accountNumber || DEFAULT_RECEIVING_ACCOUNTS.abyssinia.accountNumber
            ),
            recipientName: String(
              abyssinia?.recipientName || DEFAULT_RECEIVING_ACCOUNTS.abyssinia.recipientName
            ),
          },
          awash: {
            accountNumber: String(
              awash?.accountNumber || DEFAULT_RECEIVING_ACCOUNTS.awash.accountNumber
            ),
            recipientName: String(
              awash?.recipientName || DEFAULT_RECEIVING_ACCOUNTS.awash.recipientName
            ),
          },
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !lottery?.id) return;
    let cancelled = false;
    const loadAvailability = () => {
      fetch(
        `/api/lotteries/${encodeURIComponent(lottery.id)}/availability?page=${activePage}`
      )
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!cancelled && data && data.lotteryId === lottery.id) {
            setRemoteAvailability({
              lotteryId: String(data.lotteryId),
              ticketsSold: Number(data.ticketsSold ?? lottery.ticketsSold),
              takenCombinations: Array.isArray(data.takenCombinations)
                ? data.takenCombinations
                : [],
              pendingCombinations: Array.isArray(data.pendingCombinations)
                ? data.pendingCombinations
                : [],
              takenTicketNumbers: Array.isArray(data.takenTicketNumbers)
                ? data.takenTicketNumbers
                : [],
              pendingTicketNumbers: Array.isArray(data.pendingTicketNumbers)
                ? data.pendingTicketNumbers
                : [],
            });
          }
        })
        .catch(() => {});
    };
    loadAvailability();
    const timer = window.setInterval(loadAvailability, 10000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [isOpen, lottery?.id, lottery?.ticketsSold, activePage]);

  useEffect(() => {
    if (!isOpen || step === 'confirmed') return;
    const timer = window.setInterval(() => {
      setReservationSeconds((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isOpen, step]);

  const effectiveLottery = useMemo(() => {
    if (!lottery) return null;
    if (remoteAvailability && remoteAvailability.lotteryId === lottery.id) {
      return {
        ...lottery,
        ticketsSold: Math.max(lottery.ticketsSold, remoteAvailability.ticketsSold),
      };
    }
    return lottery;
  }, [lottery, remoteAvailability]);

  const ticketCatalog = useMemo(() => {
    if (!effectiveLottery) return [];
    return buildLotteryTicketGrid({
      lottery: effectiveLottery,
      takenTicketNumbers: mergedTakenTicketNumbers,
      pendingTicketNumbers: mergedPendingTicketNumbers,
      selectedTickets,
    });
  }, [
    effectiveLottery,
    mergedTakenTicketNumbers,
    mergedPendingTicketNumbers,
    selectedTickets,
  ]);

  const ticketNumberByCombo = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of ticketCatalog) {
      map.set(item.combination, item.ticketNumber);
    }
    return map;
  }, [ticketCatalog]);

  const totalTicketCount = Math.min(TOTAL_TICKETS, ticketCatalog.length);
  const totalTicketPages = Math.max(1, Math.ceil(totalTicketCount / PAGE_SIZE));
  const activePageStart = (activePage - 1) * PAGE_SIZE + 1;
  const activePageEnd = Math.min(
    totalTicketCount,
    activePage * PAGE_SIZE
  );
  const activePageItems = useMemo(
    () => ticketCatalog.slice(activePageStart - 1, activePageEnd),
    [ticketCatalog, activePageStart, activePageEnd]
  );
  const ticketRanges = useMemo(
    () =>
      Array.from(
        { length: Math.ceil(ticketCatalog.length / TICKET_RANGE_SIZE) },
        (_, index) => ({
          index,
          start: index * TICKET_RANGE_SIZE + 1,
          end: Math.min(totalTicketCount, (index + 1) * TICKET_RANGE_SIZE),
        })
      ),
    [totalTicketCount]
  );
  const searchedTicketNumber = /^\d{4}$/.test(ticketSearch) ? Number(ticketSearch) : 0;
  const activeRangeNumber = searchedTicketNumber >= activePageStart && searchedTicketNumber <= activePageEnd
    ? searchedTicketNumber
    : activePageEnd;
  const activeRangeIndex = Math.max(0, Math.floor((activeRangeNumber - 1) / TICKET_RANGE_SIZE));

  useEffect(() => {
    if (activePage > totalTicketPages) setActivePage(totalTicketPages);
  }, [activePage, totalTicketPages]);

  if (!isOpen || !effectiveLottery || !customerSession) return null;

  const effectiveParticipantCap = Math.min(
    effectiveLottery.totalTickets,
    MAX_PARTICIPANTS_PER_LOTTERY
  );
  const remainingParticipantSlots = Math.max(
    0,
    effectiveParticipantCap - effectiveLottery.ticketsSold
  );
  const maxAllowedQty = Math.max(1, remainingParticipantSlots);
  const qty = selectedTickets.length;
  const subtotal = qty * effectiveLottery.ticketPriceEtb;
  const perTicketFee = getLotteryServiceFee(effectiveLottery);
  const serviceFee = qty * perTicketFee;
  const totalPayable = subtotal + serviceFee;

  const chosenNumberIndices = selectedTickets.map(
    (combo) => ticketNumberByCombo.get(combo) || formatCombinationBracket(combo)
  );

  const formatReservation = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleShareTelegramPhone = () => {
    const tg = getTelegramWebApp();
    if (!tg || typeof tg.requestContact !== 'function') return;
    setErrorMsg('');
    setTelegramNotice('');

    const extractPhone = (payload: unknown): string => {
      if (!payload || typeof payload !== 'object') return '';
      const obj = payload as Record<string, unknown>;
      const directContact = obj.contact as Record<string, unknown> | undefined;
      const respUnsafe = obj.responseUnsafe as Record<string, unknown> | undefined;
      const nestedContact = respUnsafe?.contact as Record<string, unknown> | undefined;
      const rawPhone =
        directContact?.phone_number ||
        nestedContact?.phone_number ||
        obj.phone_number ||
        '';
      return typeof rawPhone === 'string' ? rawPhone.trim() : '';
    };

    const onContactEvent = (ev: unknown) => {
      const phone = extractPhone(ev);
      if (phone) {
        const normalized = phone.startsWith('+') ? phone : `+${phone}`;
        setPhoneInput(normalized);
        setTelegramNotice(t.telegramSharedOk);
      }
      if (typeof tg.offEvent === 'function') {
        tg.offEvent('contactRequested', onContactEvent);
      }
    };

    if (typeof tg.onEvent === 'function') {
      tg.onEvent('contactRequested', onContactEvent);
    }

    try {
      tg.requestContact((ok, ev) => {
        if (!ok) return;
        const phone = extractPhone(ev);
        if (phone) {
          const normalized = phone.startsWith('+') ? phone : `+${phone}`;
          setPhoneInput(normalized);
          setTelegramNotice(t.telegramSharedOk);
        }
      });
    } catch {
      if (typeof tg.offEvent === 'function') {
        tg.offEvent('contactRequested', onContactEvent);
      }
    }
  };

  const handleToggleGridTicket = useCallback((item: {
    combination: string;
    status: TicketCellStatus;
  }) => {
    if (item.status === 'pending') {
      setErrorMsg(t.pendingTicketErr);
      return;
    }
    if (item.status === 'sold') {
      setErrorMsg(t.soldTicketErr);
      return;
    }
    setErrorMsg('');
    if (selectedTickets.includes(item.combination)) {
      setSelectedTickets((prev) => prev.filter((c) => c !== item.combination));
      return;
    }
    if (selectedTickets.length + 1 > remainingParticipantSlots) {
      setErrorMsg(t.capReachedErr);
      return;
    }
    const nextLen = selectedTickets.length + 1;
    setSelectedTickets((prev) => [...prev, item.combination]);
    if (nextLen > targetQty) {
      setTargetQty(nextLen);
    }
  }, [selectedTickets, remainingParticipantSlots, targetQty, t]);

  const jumpToTicketNumber = useCallback((ticketNumber: string) => {
    const number = Number(ticketNumber);
    const page = Math.ceil(number / PAGE_SIZE);
    setActivePage(page);
    setHighlightedTicket(ticketNumber);
    if (highlightTimerRef.current) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(
      () => setHighlightedTicket(''),
      1400
    );
  }, []);

  const handleTicketLookup = useCallback((value: string) => {
    const trimmed = value.trim();
    if (!/^\d{1,4}$/.test(trimmed)) {
      setTicketSearchOutOfRange(true);
      return;
    }

    const number = Number(trimmed);
    const match = ticketCatalog.find((item) => Number(item.ticketNumber) === number);
    if (number < 1 || number > totalTicketCount || !match) {
      setTicketSearchOutOfRange(true);
      return;
    }

    setTicketSearch(formatTicketNumber3(number));
    setTicketSearchOutOfRange(false);
    jumpToTicketNumber(match.ticketNumber);
  }, [jumpToTicketNumber, ticketCatalog, totalTicketCount]);

  const handleGridTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    const touch = event.changedTouches[0];
    gridTouchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleGridTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    const start = gridTouchStartRef.current;
    const touch = event.changedTouches[0];
    gridTouchStartRef.current = null;
    if (!start || !touch) return;

    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) < 48 || Math.abs(deltaX) < Math.abs(deltaY)) return;

    setActivePage((page) => (
      deltaX < 0
        ? Math.min(totalTicketPages, page + 1)
        : Math.max(1, page - 1)
    ));
  };

  const handleQuickPick = (overrideCount?: number) => {
    setErrorMsg('');
    if (remainingParticipantSlots <= 0) {
      setErrorMsg(t.capReachedErr);
      return;
    }
    const desiredQty = overrideCount !== undefined
      ? Math.max(1, Math.min(overrideCount, maxAllowedQty))
      : 1;
    if (overrideCount !== undefined) {
      setTargetQty(desiredQty);
    }
    const availableItems = ticketCatalog.filter((item) => item.status === 'available');
    const needFullRefresh =
      overrideCount !== undefined || selectedTickets.length >= desiredQty;
    const baseSelection = needFullRefresh ? [] : [...selectedTickets];
    const needed = desiredQty - baseSelection.length;

    const candidatePool = needFullRefresh
      ? ticketCatalog.filter(
          (item) => item.status === 'available' || item.status === 'selected'
        )
      : availableItems;

    if (candidatePool.length < needed) {
      setErrorMsg(t.notEnoughAvailableErr);
      return;
    }

    const poolCopy = [...candidatePool];
    for (let i = poolCopy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = poolCopy[i];
      poolCopy[i] = poolCopy[j];
      poolCopy[j] = tmp;
    }

    const chosen = poolCopy.slice(0, needed).map((item) => item.combination);
    const nextSelected = [...baseSelection, ...chosen];
    setSelectedTickets(nextSelected);

    const firstChosenCombo = chosen[0] || nextSelected[0];
    if (firstChosenCombo) {
      const ticketNumber = ticketNumberByCombo.get(firstChosenCombo);
      if (ticketNumber) jumpToTicketNumber(ticketNumber);
    }
  };

  const handlePickRandomTicket = () => {
    setErrorMsg('');
    if (selectedTickets.length >= remainingParticipantSlots) {
      setErrorMsg(t.capReachedErr);
      return;
    }
    const availableItems = ticketCatalog.filter((item) => item.status === 'available');
    if (availableItems.length === 0) {
      setErrorMsg(t.notEnoughAvailableErr);
      return;
    }
    const chosen = availableItems[Math.floor(Math.random() * availableItems.length)];
    const nextLength = selectedTickets.length + 1;
    setSelectedTickets((previous) => [...previous, chosen.combination]);
    setTargetQty((previous) => Math.max(previous, nextLength));
    jumpToTicketNumber(chosen.ticketNumber);
  };

  const handleRemoveTicket = (combo: string) => {
    setErrorMsg('');
    setSelectedTickets((prev) => prev.filter((item) => item !== combo));
  };

  const handleContinueFromStep1 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (qty === 0) {
      setErrorMsg(t.selectTicketFirstErr);
      setShowTicketPicker(true);
      return;
    }
    const cleanName = participantName.trim();
    const cleanCountry = country.trim();
    if (cleanName.length < 2) {
      setErrorMsg(t.nameErr);
      return;
    }
    if (cleanCountry.length < 2) {
      setErrorMsg(TRANSLATIONS[lang].customerAuth.invalidCountryErr);
      return;
    }
    const cleanedPhone = phoneInput.replace(/\s+/g, '');
    if (!/^(\+251|0)[79]\d{8}$/.test(cleanedPhone)) {
      setErrorMsg(t.invalidPhoneErr);
      return;
    }

    setErrorMsg('');
    setIsLoading(true);
    try {
      const res = await fetch('/api/register-phone', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneNumber: phoneInput,
          participantName: cleanName,
          country: cleanCountry,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || 'Unable to register Ethiopian mobile number.');
      }
      setRegistrationToken(String(data.registrationToken || ''));
      if (data.phoneNumber) {
        setPhoneInput(String(data.phoneNumber));
      }
      if (data.participantName) {
        setParticipantName(String(data.participantName));
      }
      setStep('payment');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to register Ethiopian mobile number.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyAccount = async (
    field: 'telebirr' | 'cbe' | 'abyssinia' | 'awash',
    value: string
  ) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => {
        setCopiedField((cur) => (cur === field ? null : cur));
      }, 1800);
    } catch {
      setCopiedField(null);
    }
  };

  const validateAndAttachReceipt = (file: File | null | undefined) => {
    if (!file) return;
    const lowerName = file.name.toLowerCase();
    const mimeOk =
      ALLOWED_RECEIPT_TYPES.has(file.type) ||
      lowerName.endsWith('.png') ||
      lowerName.endsWith('.jpg') ||
      lowerName.endsWith('.jpeg');
    if (!mimeOk) {
      setErrorMsg(t.receiptInvalidTypeErr);
      return;
    }
    if (file.size <= 0 || file.size > MAX_RECEIPT_BYTES) {
      setErrorMsg(t.receiptTooLargeErr);
      return;
    }
    setErrorMsg('');
    setReceiptFile(file);
  };

  const handleSubmitPaymentProof = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanRef = transactionRef.trim();
    if (cleanRef.length < 3) {
      setErrorMsg(t.transactionRefRequiredErr);
      return;
    }
    if (!receiptFile) {
      setErrorMsg(t.receiptRequiredErr);
      return;
    }
    const cleanName = participantName.trim();
    if (cleanName.length < 2) {
      setErrorMsg(t.nameErr);
      return;
    }
    if (qty === 0) {
      setErrorMsg(t.selectTicketFirstErr);
      return;
    }

    setErrorMsg('');
    setIsLoading(true);
    try {
      const formData = new FormData();
      formData.append('lotteryId', effectiveLottery.id);
      formData.append('participantName', cleanName);
      formData.append('phoneNumber', phoneInput);
      formData.append('ticketNumbers', JSON.stringify(selectedTickets));
      formData.append('ticketIndexNumbers', JSON.stringify(chosenNumberIndices));
      formData.append('paymentChannel', paymentChannel);
      formData.append('transactionRef', cleanRef);
      formData.append('senderAccountNumber', senderAccountNumber.trim());
      formData.append('agentCode', agentCode.trim());
      formData.append('registrationToken', registrationToken);
      if (auth.currentUser?.uid) {
        formData.append('userId', auth.currentUser.uid);
      }
      formData.append('lang', lang);
      formData.append('paymentReceipt', receiptFile, receiptFile.name);

      const res = await fetch('/api/orders', {
        method: 'POST',
        credentials: 'same-origin',
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        onRequireAuth?.(effectiveLottery);
        return;
      }
      if (!res.ok) {
        throw new Error(data.detail || 'Order submission failed.');
      }
      const createdOrder = data as PurchasedTicketRecord;
      setConfirmedRecord(createdOrder);
      onOrderSubmitted?.(createdOrder);
      setStep('confirmed');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit payment proof.');
    } finally {
      setIsLoading(false);
    }
  };

  const stepOrder: { id: FlowStep; label: string; num: number }[] = [
    { id: 'details', label: t.step1Label, num: 1 },
    { id: 'payment', label: t.step2Label, num: 2 },
    { id: 'confirmed', label: t.step3Label, num: 3 },
  ];
  const currentStepNumber =
    step === 'details' ? 1 : step === 'payment' ? 2 : 3;
  const ticketPickerIsVisible =
    step === 'details' && (showTicketPicker || qty === 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby={ticketPickerIsVisible ? 'ticket-picker-title' : 'purchase-modal-title'}
    >
      <div className="relative flex h-[100dvh] max-h-[100dvh] w-full max-w-2xl flex-col overflow-hidden bg-white dark:bg-[#11151B] shadow-2xl sm:h-[calc(100dvh-2rem)] sm:rounded-2xl sm:border sm:border-slate-200 sm:dark:border-zinc-800">
        <div className="h-[3px] w-full bg-gradient-to-r from-emerald-600 via-amber-500 to-red-600" />

        {!ticketPickerIsVisible && (
        <>
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-zinc-800 px-6 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="purchase-modal-title"
                className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white"
              >
                {t.completeTitle}
              </h2>
              <span className="rounded-md bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 font-mono-tabular text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                {t.stepOfLabel.replace('{step}', String(currentStepNumber))}
              </span>
              <button
                type="button"
                onClick={() => speakGuide(step === 'details' ? 'choose' : step === 'payment' ? 'pay' : 'member')}
                className="rounded-full border border-emerald-500/40 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
                aria-label="Listen to step guidance"
              >
                🔊 Listen
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              {effectiveLottery.name} · {formatCurrency(effectiveLottery.ticketPriceEtb, lang)}{' '}
              {t.perTicket}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close purchase checkout"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 dark:border-zinc-800 text-slate-500 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-slate-100 dark:border-zinc-800/80 bg-slate-50 dark:bg-[#0D1015] px-6 py-3">
          <div className="grid grid-cols-3 gap-2 text-xs">
            {stepOrder.map((s) => {
              const isCurrent = s.id === step;
              const isDone = s.num < currentStepNumber || step === 'confirmed';

              return (
                <div
                  key={s.id}
                  className={`py-2 px-2 rounded-md text-center font-medium whitespace-nowrap truncate ${
                    isCurrent
                      ? 'bg-emerald-600 text-white'
                      : isDone
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-zinc-500'
                  }`}
                >
                  {s.label}
                </div>
              );
            })}
          </div>
        </div>
        </>
        )}

        <div className={`flex min-h-0 flex-1 flex-col ${
          ticketPickerIsVisible ? 'overflow-hidden p-2' : 'overflow-y-auto p-4 sm:p-6'
        }`}>
          {step === 'details' && !ticketPickerIsVisible && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-[#090B0E] p-3.5">
              <div className="text-xs text-slate-600 dark:text-zinc-400">
                {t.selectedVehicle}
              </div>
              <select
                value={effectiveLottery.id}
                onChange={(e) => {
                  const found = allLotteries.find((l) => l.id === e.target.value);
                  if (found) onSelectLottery(found);
                }}
                aria-label={t.selectedVehicle}
                className="rounded-md border border-slate-200 dark:border-zinc-700 bg-white dark:bg-[#11151B] px-3 py-1.5 text-sm font-medium text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none cursor-pointer"
              >
                {allLotteries.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} ({formatCurrency(item.ticketPriceEtb, lang)})
                  </option>
                ))}
              </select>
            </div>
          )}

          {errorMsg && !ticketPickerIsVisible && (
            <div
              role="alert"
              className="rounded-lg border border-red-300 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300"
            >
              {errorMsg}
            </div>
          )}

          {step === 'details' && (
            <form
              onSubmit={handleContinueFromStep1}
              className={`flex min-h-0 flex-1 flex-col ${ticketPickerIsVisible ? 'gap-0' : 'gap-4'}`}
            >
              {!showTicketPicker && qty > 0 && (
              <>
              {/* Step 1 Summary Card */}
              <div className="shrink-0 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-[#090B0E] p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                      {effectiveLottery.name}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-zinc-300">
                      <span>
                        {t.summaryTicketsCount}:{' '}
                        <strong className="font-mono-tabular text-slate-900 dark:text-white">
                          {qty}
                        </strong>
                      </span>
                      <span>
                        {t.capHint}:{' '}
                        <strong className="font-mono-tabular text-slate-900 dark:text-white">
                          {effectiveLottery.ticketsSold.toLocaleString('en-US')} /{' '}
                          {effectiveParticipantCap.toLocaleString('en-US')}
                        </strong>
                      </span>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="block text-[11px] text-slate-500 dark:text-zinc-400">
                      {t.exactTotalDueLabel}
                    </span>
                    <span className="font-mono-tabular text-lg font-bold text-emerald-600 dark:text-emerald-400">
                      {formatCurrency(totalPayable, lang)}
                    </span>
                    {qty > 0 && (
                      <div className="mt-0.5 space-y-0.5 font-mono-tabular text-[11px] text-slate-600 dark:text-zinc-400">
                        <div>
                          {t.baseSubtotalLabel}: {formatCurrency(subtotal, lang)}
                        </div>
                        <div className="text-amber-600 dark:text-amber-400">
                          {t.fixedServiceFeeLabel} ({perTicketFee} {t.serviceFeeRateNote}): +
                          {formatCurrency(serviceFee, lang)}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {qty > 0 && (
                  <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-300 flex items-center justify-between gap-2">
                    <span className="font-semibold">{t.fullPaymentWarningTitle}</span>
                    <span className="text-amber-700/90 dark:text-amber-200/80 hidden sm:inline">
                      {t.pendingHoldExpiryNote}
                    </span>
                  </div>
                )}

                <div className="border-t border-slate-200 dark:border-zinc-800 pt-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex-1 min-w-[200px]">
                    <span className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1.5">
                      {t.summaryChosenNumbers}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5 font-mono-tabular text-xs">
                      {qty === 0 ? (
                        <span className="text-slate-500 dark:text-zinc-400">
                          {t.noneSelected}
                        </span>
                      ) : (
                        selectedTickets.map((ticketNum) => {
                          return (
                            <span
                              key={ticketNum}
                              className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 font-semibold text-emerald-700 dark:text-emerald-300"
                            >
                              <span>#{ticketNum}</span>
                              <button
                                type="button"
                                onClick={() => handleRemoveTicket(ticketNum)}
                                aria-label={`Remove ${ticketNum}`}
                                className="hover:text-red-500 cursor-pointer leading-none ml-0.5"
                              >
                                ×
                              </button>
                            </span>
                          );
                        })
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right mr-1">
                      <span className="block text-[10px] text-slate-500 dark:text-zinc-400">
                        {t.holdLabel}
                      </span>
                      <span className="font-mono-tabular text-xs font-semibold text-amber-600 dark:text-amber-400">
                        {formatReservation(reservationSeconds)}
                      </span>
                    </div>
                    {qty > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowTicketPicker((v) => !v)}
                        className="rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-[#11151B] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:border-emerald-500 cursor-pointer"
                      >
                        {showTicketPicker ? t.hideTicketGrid : t.pickOrEditTickets}
                      </button>
                    )}
                  </div>
                </div>
              </div>
              </>
              )}

              {(showTicketPicker || qty === 0) && (
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-zinc-800 dark:bg-[#090B0E] sm:p-4">
                  <div className="shrink-0 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <h3
                        id="ticket-picker-title"
                        className="min-w-0 flex-1 font-display text-base font-bold leading-tight text-slate-900 dark:text-white"
                      >
                        {t.chooseTitle}
                      </h3>
                      <button
                        type="button"
                        onClick={() => handleQuickPick(targetQty)}
                        aria-label={t.shuffleTickets}
                        title={t.shuffleTickets}
                        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 text-xs font-semibold text-amber-700 dark:text-amber-300"
                      >
                        <Shuffle className="h-4 w-4" aria-hidden="true" />
                        <span>{t.shuffleTickets}</span>
                      </button>
                      <button
                        type="button"
                        onClick={onClose}
                        aria-label={t.closeTicketPicker}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-red-900 bg-red-950/60 text-xl font-semibold leading-none text-red-300"
                      >
                        ×
                      </button>
                    </div>
                    <p className="text-[11px] leading-4 text-slate-500 dark:text-zinc-400">
                      {(targetQty === 1 ? t.selectionProgressOne : t.selectionProgressMany)
                        .replace('{count}', String(targetQty))
                        .replace('{selected}', String(qty))}
                    </p>

                    <button
                      type="button"
                      onClick={handlePickRandomTicket}
                      aria-label={t.randomTicket}
                      className="inline-flex min-h-9 w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500"
                    >
                      <Zap className="h-4 w-4" aria-hidden="true" />
                      <span>{t.randomTicket}</span>
                    </button>

                    <div
                      className="flex items-center gap-3 overflow-x-auto whitespace-nowrap py-0.5 text-[10px] leading-none text-slate-600 dark:text-zinc-300"
                      aria-label={t.ticketStatusLegend}
                    >
                      <div className="flex shrink-0 items-center gap-1">
                        <span className="h-3 w-3 rounded-sm bg-[#10B981]" />
                        <span>{t.legendSelected}</span>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <span className="h-3 w-3 rounded-sm bg-amber-400" />
                        <span>{t.legendPending}</span>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <span className="h-3 w-3 rounded-sm bg-red-600" />
                        <span>{t.legendSold}</span>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <span className="h-3 w-3 rounded-sm border border-zinc-500 bg-zinc-900" />
                        <span>{t.legendAvailable}</span>
                      </div>
                    </div>

                    <div className="grid h-9 grid-cols-1 gap-1.5">
                      <label className="flex min-w-0 items-center gap-1.5 rounded-lg border border-slate-300 px-2 dark:border-zinc-700">
                        <Search className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                        <input
                          type="search"
                          inputMode="numeric"
                          maxLength={4}
                          value={ticketSearch}
                          aria-label={t.ticketSearchPlaceholder}
                          aria-invalid={ticketSearchOutOfRange}
                          placeholder={t.ticketSearchPlaceholder}
                          onChange={(event) => {
                            const nextValue = event.target.value.replace(/\D/g, '').slice(0, 4);
                            setTicketSearch(nextValue);
                            setTicketSearchOutOfRange(false);
                            if (nextValue.length === 4) handleTicketLookup(nextValue);
                          }}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                              event.preventDefault();
                              handleTicketLookup(ticketSearch);
                            }
                          }}
                          className="h-full min-w-0 flex-1 bg-transparent text-xs text-slate-900 outline-none placeholder:text-slate-400 dark:text-white dark:placeholder:text-zinc-500"
                        />
                      </label>
                    </div>
                    {ticketSearchOutOfRange && (
                      <p role="status" className="text-[10px] leading-3 text-rose-600 dark:text-rose-400">
                        {t.ticketSearchOutOfRange}
                      </p>
                    )}

                    <div
                      role="group"
                      aria-label={t.ticketRangeLabel}
                      className="flex min-w-0 flex-wrap items-center gap-1.5"
                    >
                      <span className="shrink-0 text-[10px] font-semibold text-slate-600 dark:text-zinc-300">
                        {t.ticketRangeLabel}:
                      </span>
                      {ticketRanges.map((range) => (
                        <button
                          key={range.index}
                          type="button"
                          onClick={() => {
                            setTicketSearch('');
                            setTicketSearchOutOfRange(false);
                            setActivePage(Math.floor((range.start - 1) / PAGE_SIZE) + 1);
                          }}
                          aria-label={`${formatTicketNumber3(range.start)}-${formatTicketNumber3(range.end)}`}
                          aria-current={activeRangeIndex === range.index ? 'true' : undefined}
                          className={`min-h-9 rounded-lg border px-3 font-mono-tabular text-[10px] font-semibold ${
                            activeRangeIndex === range.index
                              ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                              : 'border-slate-300 bg-white text-slate-600 dark:border-zinc-700 dark:bg-[#11151B] dark:text-zinc-300'
                          }`}
                        >
                          {formatTicketNumber3(range.start)}-{formatTicketNumber3(range.end)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div
                    onTouchStart={handleGridTouchStart}
                    onTouchEnd={handleGridTouchEnd}
                    className="mt-1 grid min-h-0 flex-1 touch-none grid-cols-8 grid-rows-[repeat(5,minmax(40px,1fr))] gap-1.5"
                  >
                    {activePageItems.map((item) => {
                      const statusTag =
                        item.status === 'selected'
                          ? t.statusSelectedTag
                          : item.status === 'pending'
                            ? t.statusPendingTag
                            : item.status === 'sold'
                              ? t.statusSoldTag
                              : t.statusAvailableTag;
                      return (
                        <TicketCell
                          key={item.ticketNumber}
                          ticketNumber={item.ticketNumber}
                          combination={item.combination}
                          status={item.status}
                          statusTag={statusTag}
                          pendingError={t.pendingTicketErr}
                          soldError={t.soldTicketErr}
                          highlighted={highlightedTicket === item.ticketNumber}
                          onToggle={handleToggleGridTicket}
                        />
                      );
                    })}
                  </div>

                  <div className="mt-1 shrink-0">
                    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1.5">
                      <button
                        type="button"
                        disabled={activePage <= 1}
                        onClick={() => setActivePage((page) => Math.max(1, page - 1))}
                        className="h-10 rounded-lg border border-slate-300 px-3 text-[11px] font-semibold text-slate-700 disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-200"
                      >
                        {t.pickerPrevious}
                      </button>
                      <span className="min-w-0 text-center font-mono-tabular text-[10px] text-slate-600 dark:text-zinc-300">
                        {t.pageRangeStatus
                          .replace('{page}', String(activePage))
                          .replace('{totalPages}', String(totalTicketPages))
                          .replace('{start}', formatTicketNumber3(activePageStart))
                          .replace('{end}', formatTicketNumber3(activePageEnd))}
                      </span>
                      <button
                        type="button"
                        disabled={activePage >= totalTicketPages}
                        onClick={() => setActivePage((page) => Math.min(totalTicketPages, page + 1))}
                        className="h-10 rounded-lg border border-slate-300 px-3 text-[11px] font-semibold text-slate-700 disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-200"
                      >
                        {t.pickerNext}
                      </button>
                    </div>
                  </div>
                  <div
                    className="mt-1 shrink-0 border-t border-slate-200 pt-1.5 dark:border-zinc-800"
                    style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 0.25rem)' }}
                  >
                    <button
                      type="button"
                      onClick={() => setShowTicketPicker(false)}
                      disabled={qty === 0}
                      className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 text-sm font-bold text-white transition-colors hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-950 font-mono-tabular text-xs text-amber-300">
                        {qty}
                      </span>
                      <span>{t.doneSelectingTickets}</span>
                    </button>
                  </div>
                </div>
              )}

              {!showTicketPicker && qty > 0 && (
              <>
              {/* Buyer Details Fields */}
              <div className="shrink-0 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0">
                      <Smartphone className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                      {t.buyerDetailsTitle}
                    </h3>
                  </div>
                  {customerSession && (
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{TRANSLATIONS[lang].customerAuth.autoFilledHint}</span>
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="checkout-participant-name"
                      className="block text-sm font-medium text-slate-700 dark:text-zinc-300 mb-1.5"
                    >
                      {t.fullNameLabel}
                    </label>
                    <input
                      id="checkout-participant-name"
                      type="text"
                      required
                      minLength={2}
                      maxLength={120}
                      value={participantName}
                      onChange={(e) => {
                        setParticipantName(e.target.value);
                        setErrorMsg('');
                      }}
                      placeholder={t.fullNameInputPlaceholder}
                      className="w-full rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-[#090B0E] px-4 py-3 text-sm text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label
                        htmlFor="ethio-phone"
                        className="block text-sm font-medium text-slate-700 dark:text-zinc-300"
                      >
                        {t.mobileLabel}
                      </label>
                      {canUseTelegramContact && (
                        <button
                          type="button"
                          onClick={handleShareTelegramPhone}
                          className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                        >
                          {t.sharePhoneBtn}
                        </button>
                      )}
                    </div>
                    <input
                      id="ethio-phone"
                      type="tel"
                      required
                      readOnly={Boolean(customerSession)}
                      value={phoneInput}
                      onChange={(e) => {
                        if (customerSession) return;
                        setPhoneInput(e.target.value);
                        setErrorMsg('');
                      }}
                      placeholder={t.phoneInputPlaceholder}
                      className={`w-full rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-[#090B0E] px-4 py-3 font-mono-tabular text-sm text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none ${
                        customerSession ? 'opacity-80 cursor-not-allowed' : ''
                      }`}
                    />
                    {customerSession && (
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                        {TRANSLATIONS[lang].customerAuth.accountPhoneLockedHint}
                      </p>
                    )}
                    {telegramNotice && (
                      <p className="mt-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                        {telegramNotice}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-country"
                      className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-zinc-300"
                    >
                      {TRANSLATIONS[lang].customerAuth.countryLabel}
                    </label>
                    <input
                      id="checkout-country"
                      type="text"
                      required
                      maxLength={80}
                      autoComplete="country-name"
                      list="checkout-country-options"
                      value={country}
                      onChange={(e) => {
                        setCountry(e.target.value);
                        setErrorMsg('');
                      }}
                      placeholder={TRANSLATIONS[lang].customerAuth.countryPlaceholder}
                      className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-zinc-700 dark:bg-[#090B0E] dark:text-white"
                    />
                    <datalist id="checkout-country-options">
                      {COMMON_COUNTRIES.map((countryOption) => (
                        <option key={countryOption} value={countryOption} />
                      ))}
                    </datalist>
                  </div>
                </div>
              </div>

              <div
                className="sticky bottom-0 z-20 shrink-0 border-t border-slate-200 bg-white/95 px-1 pt-3 backdrop-blur-sm dark:border-zinc-800 dark:bg-[#11151B]/95"
                style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
              >
                <div className="flex items-center gap-3">
                  <span className="shrink-0 font-mono-tabular text-xs font-semibold text-slate-600 dark:text-zinc-300">
                    {t.ticketsSelectedCount.replace('{count}', String(qty))}
                  </span>
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 min-h-[48px] px-5 py-3 text-sm font-semibold text-white transition-colors cursor-pointer"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>{t.registering}</span>
                      </>
                    ) : (
                      <>
                        <span>{t.continueNextBtn}</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </>
                    )}
                  </button>
                </div>
              </div>
              </>
              )}
            </form>
          )}

          {step === 'payment' && (
            <form onSubmit={handleSubmitPaymentProof} className="space-y-5">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 shrink-0">
                  <Building2 className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                    {t.paymentProofTitle}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-zinc-400">
                    {t.paymentProofDesc}
                  </p>
                </div>
              </div>

              {/* Order Payable Breakdown Banner */}
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-50 dark:bg-emerald-950/25 px-4 py-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-700 dark:text-zinc-300">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {effectiveLottery.name}
                    </span>{' '}
                    · {qty} {t.summaryTicketsCount.toLowerCase()} (
                    <span className="font-mono-tabular">
                      {chosenNumberIndices.join(', ')}
                    </span>
                    )
                  </div>
                  <div className="text-right">
                    <span className="block text-[10px] uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                      {t.exactTotalDueLabel}
                    </span>
                    <span className="font-mono-tabular text-base font-bold text-emerald-700 dark:text-emerald-300">
                      {formatCurrency(totalPayable, lang)}
                    </span>
                  </div>
                </div>
                <div className="border-t border-emerald-500/20 pt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular text-slate-600 dark:text-zinc-300">
                  <span>
                    {t.baseSubtotalLabel}: <strong>{formatCurrency(subtotal, lang)}</strong>
                  </span>
                  <span>
                    {t.fixedServiceFeeLabel} ({perTicketFee} {t.serviceFeeRateNote}):{' '}
                    <strong className="text-amber-700 dark:text-amber-300">
                      +{formatCurrency(serviceFee, lang)}
                    </strong>
                  </span>
                </div>
              </div>

              {/* Receiving Payment Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-[#090B0E] p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                      {t.telebirrReceiveTitle}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyAccount('telebirr', receivingAccounts.telebirr.phone)
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-zinc-700 bg-white dark:bg-[#11151B] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:border-emerald-500 cursor-pointer"
                    >
                      {copiedField === 'telebirr' ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                          <span>{t.copiedBtn}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{t.copyBtn}</span>
                        </>
                      )}
                    </button>
                  </div>
                  <div>
                    <span className="block text-[11px] text-slate-500 dark:text-zinc-400">
                      {t.mobileLabel}
                    </span>
                    <span className="font-mono-tabular text-base font-bold text-slate-900 dark:text-white">
                      {receivingAccounts.telebirr.phone}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-slate-500 dark:text-zinc-400">
                      {t.recipientNameLabel}
                    </span>
                    <span className="text-xs font-semibold text-slate-800 dark:text-zinc-200">
                      {receivingAccounts.telebirr.recipientName}
                    </span>
                  </div>
                </div>

                {([
                  ['cbe', t.cbeReceiveTitle, receivingAccounts.cbe],
                  ['abyssinia', t.abyssiniaReceiveTitle, receivingAccounts.abyssinia],
                  ['awash', t.awashReceiveTitle, receivingAccounts.awash],
                ] as const).map(([key, title, account]) => (
                  <div
                    key={key}
                    className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-[#090B0E] p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-400">
                        {title}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyAccount(key, account.accountNumber)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-zinc-700 bg-white dark:bg-[#11151B] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:border-emerald-500 cursor-pointer"
                      >
                        {copiedField === key ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                            <span>{t.copiedBtn}</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{t.copyBtn}</span>
                          </>
                        )}
                      </button>
                    </div>
                    <div>
                      <span className="block text-[11px] text-slate-500 dark:text-zinc-400">
                        {t.accountNumberLabel}
                      </span>
                      <span className="font-mono-tabular text-base font-bold text-slate-900 dark:text-white">
                        {account.accountNumber}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-slate-500 dark:text-zinc-400">
                        {t.recipientNameLabel}
                      </span>
                      <span className="text-xs font-semibold text-slate-800 dark:text-zinc-200">
                        {account.recipientName}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Proof of Payment Drag & Drop / File Upload */}
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                  {t.proofOfPaymentLabel}
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    validateAndAttachReceipt(file);
                    e.target.value = '';
                  }}
                />

                {!receiptFile ? (
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => fileInputRef.current?.click()}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        fileInputRef.current?.click();
                      }
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragOver(true);
                    }}
                    onDragLeave={() => setIsDragOver(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragOver(false);
                      const dropped = e.dataTransfer.files?.[0];
                      validateAndAttachReceipt(dropped);
                    }}
                    className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors cursor-pointer ${
                      isDragOver
                        ? 'border-emerald-500 bg-emerald-500/10'
                        : 'border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-[#090B0E] hover:border-emerald-500'
                    }`}
                  >
                    <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 mb-3">
                      <Upload className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {t.uploadReceiptCta}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                      {t.uploadReceiptHint}
                    </p>
                  </div>
                ) : (
                  <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/5 p-3.5 flex items-center gap-3.5">
                    {receiptPreviewUrl ? (
                      <img
                        src={receiptPreviewUrl}
                        alt={receiptFile.name}
                        className="h-16 w-16 rounded-lg object-cover border border-slate-200 dark:border-zinc-700 shrink-0"
                      />
                    ) : (
                      <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-slate-200 dark:bg-zinc-800 shrink-0">
                        <ImageIcon className="h-6 w-6 text-slate-500" aria-hidden="true" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {receiptFile.name}
                      </p>
                      <p className="font-mono-tabular text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                        {formatFileSize(receiptFile.size)}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="rounded-md border border-slate-300 dark:border-zinc-700 bg-white dark:bg-[#11151B] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:border-emerald-500 cursor-pointer"
                        >
                          {t.changeReceiptBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => setReceiptFile(null)}
                          className="inline-flex items-center gap-1 rounded-md border border-red-300 dark:border-red-900/60 px-2.5 py-1 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                          <span>{t.clearReceiptBtn}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Full Payment + Service Fee Approval Warning */}
              <div
                role="note"
                className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300"
              >
                <AlertTriangle
                  className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-semibold">{t.fullPaymentWarningTitle}</p>
                  <p className="mt-0.5 text-amber-700/90 dark:text-amber-200/80">
                    {t.fullPaymentWarningDesc}
                  </p>
                </div>
              </div>

              {/* Payment Channel & Required Transaction Reference */}
              <div className="space-y-4">
                <div>
                  <span className="block text-sm font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                    {t.paymentChannelLabel}
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    {(['Telebirr', 'CBE'] as const).map((channel) => {
                      const active = paymentChannel === channel;
                      return (
                        <button
                          key={channel}
                          type="button"
                          onClick={() => setPaymentChannel(channel)}
                          className={`rounded-lg border px-3.5 py-2.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'border-emerald-500 bg-emerald-600 text-white'
                              : 'border-slate-300 dark:border-zinc-700 bg-white dark:bg-[#090B0E] text-slate-700 dark:text-zinc-200 hover:border-emerald-500'
                          }`}
                        >
                          {channel === 'Telebirr' ? t.channelTelebirr : t.channelCbe}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="transaction-ref-input"
                      className="block text-sm font-medium text-slate-700 dark:text-zinc-300 mb-1.5"
                    >
                      {t.transactionRefLabel}
                    </label>
                    <input
                      id="transaction-ref-input"
                      type="text"
                      required
                      minLength={3}
                      maxLength={64}
                      value={transactionRef}
                      onChange={(e) => {
                        setTransactionRef(e.target.value);
                        setErrorMsg('');
                      }}
                      placeholder={t.transactionRefPlaceholder}
                      className="w-full rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-[#090B0E] px-4 py-3 font-mono-tabular text-sm text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
                    />
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                      {t.transactionRefHint}
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="sender-account-input"
                      className="block text-sm font-medium text-slate-700 dark:text-zinc-300 mb-1.5"
                    >
                      {t.senderAccountLabel}
                    </label>
                    <input
                      id="sender-account-input"
                      type="text"
                      maxLength={64}
                      value={senderAccountNumber}
                      onChange={(e) => setSenderAccountNumber(e.target.value)}
                      placeholder={t.senderAccountPlaceholder}
                      className="w-full rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-[#090B0E] px-4 py-3 font-mono-tabular text-sm text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
                    />
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                      {t.senderAccountReminder}
                    </p>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="agent-code-input"
                    className="block text-sm font-medium text-slate-700 dark:text-zinc-300 mb-1.5"
                  >
                    {t.agentCodeLabel}
                  </label>
                  <input
                    id="agent-code-input"
                    type="text"
                    maxLength={40}
                    value={agentCode}
                    onChange={(e) => setAgentCode(e.target.value)}
                    placeholder={t.agentCodePlaceholder}
                    className="w-full rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-[#090B0E] px-4 py-2.5 font-mono-tabular text-sm text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400">
                <Lock className="h-3.5 w-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
                <span>{t.securedNote}</span>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('');
                    setStep('details');
                  }}
                  disabled={isLoading}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-zinc-700 min-h-[48px] px-4 py-3 text-sm font-medium text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>{t.backBtn}</span>
                </button>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-70 min-h-[48px] px-5 py-3 text-sm font-semibold text-white transition-colors cursor-pointer"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>{t.submittingOrderReceipt}</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                      <span>{t.continueNextBtn}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {step === 'confirmed' && confirmedRecord && (
            <div className="space-y-5 text-center py-2">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
              </div>

              <div>
                <h3 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  {t.pendingApprovalTitle}
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-zinc-400 max-w-md mx-auto">
                  {t.pendingApprovalDesc}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-[#090B0E] p-5 text-left space-y-2.5 text-sm">
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500 dark:text-zinc-400">{t.participantLabel}</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {confirmedRecord.participantName}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500 dark:text-zinc-400">{t.orderRef}</span>
                  <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                    {confirmedRecord.id}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500 dark:text-zinc-400">{t.vehicleRaffle}</span>
                  <span className="font-medium text-slate-900 dark:text-white">
                    {confirmedRecord.carName}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500 dark:text-zinc-400">
                    {t.confirmedTickets}
                  </span>
                  <span className="font-mono-tabular font-semibold text-right text-amber-600 dark:text-amber-400">
                    {confirmedRecord.ticketNumbers.map(formatCombinationBracket).join(', ')}
                  </span>
                </div>
                {confirmedRecord.senderAccountNumber && (
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500 dark:text-zinc-400">
                      {t.senderAccountSummaryLabel}
                    </span>
                    <span className="font-mono-tabular text-slate-900 dark:text-white">
                      {confirmedRecord.senderAccountNumber}
                    </span>
                  </div>
                )}
                {confirmedRecord.receiptUrl && (
                  <div className="flex items-center justify-between gap-4 pt-1">
                    <span className="text-slate-500 dark:text-zinc-400">
                      {t.uploadedReceiptLabel}
                    </span>
                    <a
                      href={confirmedRecord.receiptUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 font-mono-tabular text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                    >
                      <img
                        src={confirmedRecord.receiptUrl}
                        alt={confirmedRecord.receiptFilename || 'Payment receipt'}
                        className="h-9 w-9 rounded object-cover border border-slate-300 dark:border-zinc-700"
                      />
                      <span className="truncate max-w-[160px]">
                        {confirmedRecord.receiptFilename || t.uploadedReceiptLabel}
                      </span>
                    </a>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-zinc-800">
                  <span className="font-medium text-slate-700 dark:text-zinc-300">
                    {t.totalPayable}
                  </span>
                  <span className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                    {formatCurrency(confirmedRecord.totalPaidEtb, lang)}
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenDashboard();
                  }}
                  className="flex-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 min-h-[48px] px-5 py-3 text-sm font-semibold text-white transition-colors cursor-pointer"
                >
                  {t.viewDashboard}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-slate-300 dark:border-zinc-700 min-h-[48px] px-5 py-3 text-sm font-medium text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  {t.backLotteries}
                </button>
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRouteToTelebirr(confirmedRecord);
                  }}
                  className="text-xs font-medium text-slate-500 dark:text-zinc-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:underline cursor-pointer"
                >
                  {t.openTelebirrCheckoutBtn} →
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
