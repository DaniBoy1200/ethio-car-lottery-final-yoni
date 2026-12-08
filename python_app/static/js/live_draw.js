(function (global) {
  var activeRunToken = 0;

  function sleep(ms) {
    return new Promise(function (resolve) {
      setTimeout(resolve, ms);
    });
  }

  function formatComboDisplay(digits) {
    if (!Array.isArray(digits)) return '';
    return digits.join(' - ');
  }

  function setReelStyle(idx, mode) {
    var box = document.getElementById('live-draw-reel-' + idx);
    var val = document.getElementById('live-draw-val-' + idx);
    var st = document.getElementById('live-draw-state-' + idx);
    if (!box || !val || !st) return;

    var baseBox = 'rounded-2xl border p-5 flex flex-col items-center justify-center text-center transition-all duration-300 min-h-[144px] ';
    if (mode === 'gold') {
      box.className = baseBox + 'border-amber-400 bg-gradient-to-b from-amber-400/25 via-amber-500/15 to-amber-600/20 ring-2 ring-amber-400/50 shadow-[0_0_30px_rgba(251,191,36,0.35)]';
      val.className = 'font-mono-tabular text-4xl sm:text-5xl font-extrabold tracking-tight text-amber-300 transition-colors duration-300';
      st.className = 'mt-2.5 text-[11px] font-bold uppercase tracking-wider text-amber-300';
    } else if (mode === 'spinning') {
      box.className = baseBox + 'border-emerald-500 bg-emerald-950/30 shadow-[0_0_20px_rgba(16,185,129,0.2)]';
      val.className = 'font-mono-tabular text-4xl sm:text-5xl font-extrabold tracking-tight text-emerald-300 transition-colors duration-150';
      st.className = 'mt-2.5 text-[11px] font-semibold text-emerald-400';
    } else if (mode === 'locked') {
      box.className = baseBox + 'border-emerald-600/80 bg-[#11151B]';
      val.className = 'font-mono-tabular text-4xl sm:text-5xl font-extrabold tracking-tight text-white transition-colors duration-300';
      st.className = 'mt-2.5 text-[11px] font-semibold text-emerald-400';
    } else {
      box.className = baseBox + 'border-zinc-800 bg-[#090B0E]';
      val.className = 'font-mono-tabular text-4xl sm:text-5xl font-extrabold tracking-tight text-zinc-500 transition-colors duration-300';
      st.className = 'mt-2.5 text-[11px] font-medium text-zinc-500';
    }
  }

  function resetReels(waitingText) {
    for (var i = 0; i < 4; i++) {
      var val = document.getElementById('live-draw-val-' + i);
      var st = document.getElementById('live-draw-state-' + i);
      if (val) val.textContent = '--';
      if (st) st.textContent = waitingText || 'Waiting';
      setReelStyle(i, 'idle');
    }
  }

  function formatComboBracket(digits) {
    if (!Array.isArray(digits)) return '';
    return '[' + digits.join(' - ') + ']';
  }

  function setStatusAlert(message, tone) {
    var el = document.getElementById('live-draw-status-alert');
    if (!el) return;
    if (!message) {
      el.classList.add('hidden');
      el.textContent = '';
      return;
    }
    el.textContent = message;
    el.classList.remove('hidden');
    if (tone === 'redraw') {
      el.className = 'rounded-xl border border-amber-500/70 bg-amber-500/15 px-5 py-3.5 text-sm font-semibold text-amber-300 text-center transition-all duration-300';
    } else if (tone === 'matched') {
      el.className = 'rounded-xl border border-emerald-400/70 bg-emerald-500/20 px-5 py-3.5 text-sm sm:text-base font-extrabold tracking-wide text-emerald-300 text-center transition-all duration-300';
    } else {
      el.className = 'rounded-xl border border-zinc-700 bg-[#11151B] px-5 py-3.5 text-sm font-medium text-zinc-300 text-center transition-all duration-300';
    }
  }

  function setRoundBanner(badgeText, labelText, hintText, tone) {
    var banner = document.getElementById('live-draw-round-banner');
    var badge = document.getElementById('live-draw-round-badge');
    var label = document.getElementById('live-draw-round-label');
    var hint = document.getElementById('live-draw-phase-hint');
    if (badge) badge.textContent = badgeText;
    if (label) label.textContent = labelText;
    if (hint) hint.textContent = hintText || '';

    if (!banner || !badge || !label) return;
    if (tone === 'official') {
      banner.className = 'rounded-xl border border-amber-400/70 bg-gradient-to-r from-amber-500/20 via-[#11151B] to-emerald-950/30 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors duration-300';
      badge.className = 'inline-flex items-center rounded-md border border-amber-400/60 bg-amber-500/20 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-amber-300 shrink-0';
      label.className = 'font-display text-base sm:text-lg font-extrabold text-amber-300';
    } else if (tone === 'redraw') {
      banner.className = 'rounded-xl border border-amber-500/60 bg-amber-950/20 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors duration-300';
      badge.className = 'inline-flex items-center rounded-md border border-amber-500/60 bg-amber-500/20 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-amber-300 shrink-0';
      label.className = 'font-display text-base sm:text-lg font-bold text-amber-200';
    } else if (tone === 'live') {
      banner.className = 'rounded-xl border border-emerald-500/40 bg-[#11151B] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors duration-300';
      badge.className = 'inline-flex items-center rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-emerald-300 shrink-0';
      label.className = 'font-display text-base sm:text-lg font-bold text-white';
    } else {
      banner.className = 'rounded-xl border border-zinc-800 bg-[#11151B] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors duration-300';
      badge.className = 'inline-flex items-center rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-zinc-300 shrink-0';
      label.className = 'font-display text-base sm:text-lg font-bold text-white';
    }
  }

  var currentLockedDigits = [null, null, null, null];

  function updatePoolStrip(spinningDigit, isMatched, labels) {
    var baseChip = 'rounded-lg border px-2 py-2 flex flex-col items-center justify-center text-center transition-all duration-150 ';
    for (var d = 0; d < 10; d++) {
      var chip = document.getElementById('pool-ball-chip-' + d);
      var st = document.getElementById('pool-ball-state-' + d);
      if (!chip || !st) continue;
      var isDrawn = currentLockedDigits.indexOf(d) !== -1;
      var isDrawing = !isDrawn && spinningDigit === d;
      if (isDrawn && isMatched) {
        chip.className = baseChip + 'border-amber-400 bg-amber-500/20 text-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.3)]';
        st.textContent = (labels && labels.ballDrawn) || 'Drawn';
      } else if (isDrawn) {
        chip.className = baseChip + 'border-emerald-500/80 bg-emerald-500/20 text-emerald-200';
        st.textContent = (labels && labels.ballDrawn) || 'Drawn';
      } else if (isDrawing) {
        chip.className = baseChip + 'border-emerald-400 bg-emerald-950/60 text-white ring-1 ring-emerald-400/60';
        st.textContent = (labels && labels.ballDrawing) || 'Drawing';
      } else {
        chip.className = baseChip + 'border-zinc-800 bg-[#11151B] text-zinc-400';
        st.textContent = (labels && labels.ballInDrum) || 'In Drum';
      }
    }
  }

  function sync3dMachine(patch) {
    if (global.EthioBallMachine3D && typeof global.EthioBallMachine3D.setState === 'function') {
      global.EthioBallMachine3D.setState(patch);
    }
  }

  async function spinSingleReel(idx, targetDigit, runToken, labels) {
    var valEl = document.getElementById('live-draw-val-' + idx);
    var stEl = document.getElementById('live-draw-state-' + idx);
    if (!valEl || !stEl) return false;

    setReelStyle(idx, 'spinning');
    stEl.textContent = labels.spinning || 'Spinning 0–9...';
    sync3dMachine({ phase: 'spinning', activeSlot: idx });

    var spinMs = 2200;
    var tickMs = 65;
    var elapsed = 0;
    var counter = Math.floor(Math.random() * 10);

    while (elapsed < spinMs) {
      if (runToken !== activeRunToken) return false;
      counter = (counter + 1) % 10;
      valEl.textContent = String(counter);
      sync3dMachine({ spinningDigit: counter });
      updatePoolStrip(counter, false, labels);
      await sleep(tickMs);
      elapsed += tickMs;
    }

    if (runToken !== activeRunToken) return false;
    valEl.textContent = String(targetDigit);
    setReelStyle(idx, 'locked');
    stEl.textContent = labels.locked || 'Locked In';
    currentLockedDigits[idx] = targetDigit;
    sync3dMachine({ spinningDigit: targetDigit, lockedDigits: currentLockedDigits });
    updatePoolStrip(null, false, labels);
    return true;
  }

  async function runSingleRound(roundNumber, digits, roundConfig, runToken, labels) {
    currentLockedDigits = [null, null, null, null];
    resetReels(labels.waiting);
    updatePoolStrip(null, false, labels);
    setStatusAlert('', 'idle');
    setRoundBanner(roundConfig.badge, roundConfig.label, labels.spinning, roundConfig.tone);
    sync3dMachine({
      phase: 'spinning',
      roundNumber: roundNumber,
      activeSlot: 0,
      spinningDigit: null,
      lockedDigits: currentLockedDigits,
      isMatched: false,
    });

    for (var i = 0; i < 4; i++) {
      if (runToken !== activeRunToken) return false;
      var ok = await spinSingleReel(i, digits[i], runToken, labels);
      if (!ok) return false;

      if (i < 3) {
        sync3dMachine({ phase: 'paused' });
        updatePoolStrip(null, false, labels);
        setRoundBanner(roundConfig.badge, roundConfig.label, labels.suspensePause || 'Suspense pause before next ball...', roundConfig.tone);
        await sleep(1200);
      }
    }
    sync3dMachine({ activeSlot: -1 });
    return runToken === activeRunToken;
  }

  function formatUnregisteredMsg(template, digits) {
    var tpl = template || 'Number {combo} is not among the 2,400 registered entries — drawing again...';
    return tpl.replace('{combo}', formatComboBracket(digits));
  }

  async function runThreeRoundDraw(drawData, labels, onComplete) {
    var runToken = ++activeRunToken;
    var winnerCard = document.getElementById('live-draw-winner-card');
    if (winnerCard) winnerCard.classList.add('hidden');
    setStatusAlert('', 'idle');

    var stageVehicleBadge = document.getElementById('portal-draw-stage-vehicle');
    if (stageVehicleBadge && drawData.vehicle) {
      stageVehicleBadge.textContent = drawData.vehicle;
    }

    var r1 = Array.isArray(drawData.round1Sequence) && drawData.round1Sequence.length === 4
      ? drawData.round1Sequence
      : [2, 9, 4, 7];
    var r2 = Array.isArray(drawData.round2Sequence) && drawData.round2Sequence.length === 4
      ? drawData.round2Sequence
      : [0, 1, 6, 3];
    var r3 = Array.isArray(drawData.round3Sequence) && drawData.round3Sequence.length === 4
      ? drawData.round3Sequence
      : [3, 7, 1, 0];

    var liveBadge = labels.liveRoundBadge || 'Live Draw';
    var redrawBadge = labels.redrawBadge || 'Unregistered · Redraw';
    var round1Title = labels.round1Label || 'Round 1 — Official Live Draw';
    var round2Title = labels.round2Label || 'Round 2 — Official Live Redraw';
    var round3Title = labels.round3Label || 'Round 3 — Official Live Draw (Final Match)';

    // Round 1 — Live Draw (Unregistered Number -> Automatic Redraw)
    var ok1 = await runSingleRound(
      1,
      r1,
      {
        badge: liveBadge,
        label: round1Title,
        tone: 'live',
      },
      runToken,
      labels
    );
    if (!ok1) return;
    var msg1 = formatUnregisteredMsg(labels.unregisteredStatus, r1);
    sync3dMachine({ phase: 'paused' });
    setRoundBanner(redrawBadge, round1Title, msg1, 'redraw');
    setStatusAlert(msg1, 'redraw');
    await sleep(2400);
    if (runToken !== activeRunToken) return;

    // Round 2 — Live Redraw (Unregistered Number -> Automatic Redraw)
    var ok2 = await runSingleRound(
      2,
      r2,
      {
        badge: liveBadge,
        label: round2Title,
        tone: 'live',
      },
      runToken,
      labels
    );
    if (!ok2) return;
    var msg2 = formatUnregisteredMsg(labels.unregisteredStatus, r2);
    sync3dMachine({ phase: 'paused' });
    setRoundBanner(redrawBadge, round2Title, msg2, 'redraw');
    setStatusAlert(msg2, 'redraw');
    await sleep(2400);
    if (runToken !== activeRunToken) return;

    // Round 3 — Official Verified Registered Participant Match
    var ok3 = await runSingleRound(
      3,
      r3,
      {
        badge: liveBadge,
        label: round3Title,
        tone: 'live',
      },
      runToken,
      labels
    );
    if (!ok3) return;

    sync3dMachine({ phase: 'matched', isMatched: true, lockedDigits: r3 });
    updatePoolStrip(null, true, labels);

    var matchedHeadline = labels.matchedHeadline || labels.officialBadge || 'REGISTERED TICKET MATCHED!';
    for (var g = 0; g < 4; g++) {
      setReelStyle(g, 'gold');
      var stEl = document.getElementById('live-draw-state-' + g);
      if (stEl) stEl.textContent = matchedHeadline;
    }
    var winnerName = drawData.participantName || drawData.winnerFullName || 'Verified Participant';
    setRoundBanner(
      matchedHeadline,
      matchedHeadline,
      winnerName + ' · ' + (drawData.winningTicketId || '') + ' · ' + (drawData.maskedPhone || '') + ' · ' + formatComboBracket(r3),
      'official'
    );
    setStatusAlert(matchedHeadline, 'matched');

    var winNameEl = document.getElementById('live-draw-win-name');
    var winComboEl = document.getElementById('live-draw-win-combo');
    var winTicketIdEl = document.getElementById('live-draw-win-ticket-id');
    var winPhoneEl = document.getElementById('live-draw-win-phone');
    var winVehicleEl = document.getElementById('live-draw-win-vehicle');
    var winRefEl = document.getElementById('live-draw-win-ref');

    if (winNameEl) winNameEl.textContent = winnerName;
    if (winComboEl) winComboEl.textContent = formatComboDisplay(r3);
    if (winTicketIdEl) winTicketIdEl.textContent = drawData.winningTicketId || 'TKT-00001';
    if (winPhoneEl) winPhoneEl.textContent = drawData.maskedPhone || '+251 9** *** ***';
    if (winVehicleEl) winVehicleEl.textContent = drawData.vehicle || '';
    if (winRefEl) winRefEl.textContent = drawData.drawId || '';
    if (winnerCard) winnerCard.classList.remove('hidden');

    if (typeof onComplete === 'function') onComplete(drawData);
  }

  async function runSingleSpinDraw(drawData, labels, onComplete) {
    var runToken = ++activeRunToken;
    var digits = Array.isArray(drawData.round3Sequence) ? drawData.round3Sequence : [];
    if (digits.length !== 4 || digits.some(function (digit) { return !Number.isInteger(digit) || digit < 0 || digit > 9; })) {
      throw new Error('The server returned an invalid four-digit winner number.');
    }

    var winnerCard = document.getElementById('live-draw-winner-card');
    if (winnerCard) winnerCard.classList.add('hidden');
    setStatusAlert('', 'idle');
    resetReels('Ready');
    currentLockedDigits = [];
    var stageVehicleBadge = document.getElementById('portal-draw-stage-vehicle');
    if (stageVehicleBadge) stageVehicleBadge.textContent = drawData.vehicle || 'Live 1-Spin Draw';
    setRoundBanner('ONE-SPIN GRAND DRAW', 'Guest / Witness Spin', 'Four reels · one locked paid ticket · five-second live reveal', 'live');
    sync3dMachine({ phase: 'spinning', roundNumber: 1, activeSlot: 0, isMatched: false });

    var rollingToggle = document.getElementById('draw-rolling-sound');
    var chimeToggle = document.getElementById('draw-celebration-sound');
    var AudioContextType = window.AudioContext || window.webkitAudioContext;
    var audioContext = AudioContextType ? new AudioContextType() : null;
    var oscillator = null;
    var gain = null;
    if (audioContext && rollingToggle && rollingToggle.checked) {
      if (audioContext.state === 'suspended') await audioContext.resume();
      oscillator = audioContext.createOscillator();
      gain = audioContext.createGain();
      oscillator.type = 'sawtooth';
      oscillator.frequency.value = 58;
      gain.gain.value = 0.025;
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start();
    }

    var spinning = true;
    var tick = 0;
    var timer = window.setInterval(function () {
      if (!spinning || runToken !== activeRunToken) return;
      tick = (tick + 1) % 10;
      for (var idx = 0; idx < 4; idx++) {
        var valEl = document.getElementById('live-draw-val-' + idx);
        if (valEl) valEl.textContent = String((tick + idx * 3) % 10);
        setReelStyle(idx, 'spinning');
      }
    }, 55);

    for (var reel = 0; reel < 4; reel++) {
      await sleep(1250);
      if (runToken !== activeRunToken) {
        spinning = false;
        window.clearInterval(timer);
        if (oscillator) oscillator.stop();
        if (audioContext) audioContext.close();
        return;
      }
      var digitEl = document.getElementById('live-draw-val-' + reel);
      var stateEl = document.getElementById('live-draw-state-' + reel);
      if (digitEl) digitEl.textContent = String(digits[reel]);
      if (stateEl) stateEl.textContent = 'LOCKED · ' + (reel + 1) + 'st digit';
      setReelStyle(reel, 'locked');
      currentLockedDigits.push(digits[reel]);
      sync3dMachine({
        phase: reel === 3 ? 'matched' : 'paused',
        roundNumber: 1,
        activeSlot: reel + 1,
        lockedDigits: currentLockedDigits.slice(),
        isMatched: reel === 3,
      });
    }
    spinning = false;
    window.clearInterval(timer);
    if (oscillator) oscillator.stop();
    if (audioContext && chimeToggle && chimeToggle.checked) {
      [660, 880, 1100].forEach(function (frequency, index) {
        var tone = audioContext.createOscillator();
        var volume = audioContext.createGain();
        tone.frequency.value = frequency;
        volume.gain.setValueAtTime(0.0001, audioContext.currentTime + index * 0.12);
        volume.gain.exponentialRampToValueAtTime(0.12, audioContext.currentTime + index * 0.12 + 0.03);
        volume.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + index * 0.12 + 0.3);
        tone.connect(volume);
        volume.connect(audioContext.destination);
        tone.start(audioContext.currentTime + index * 0.12);
        tone.stop(audioContext.currentTime + index * 0.12 + 0.32);
      });
    }
    if (audioContext) window.setTimeout(function () { audioContext.close(); }, 600);

    for (var gold = 0; gold < 4; gold++) {
      setReelStyle(gold, 'gold');
      var goldState = document.getElementById('live-draw-state-' + gold);
      if (goldState) goldState.textContent = 'OFFICIAL WINNING DIGIT';
    }
    updatePoolStrip(null, true, labels || {});
    setRoundBanner('OFFICIAL WINNER', 'ኦፊሴላዊ አሸናፊ', drawData.participantName + ' · ' + drawData.winningTicketId, 'official');
    setStatusAlert('CONFIRMED PAID TICKET · VERIFIED WINNER', 'matched');

    var text = function (id, value) {
      var element = document.getElementById(id);
      if (element) element.textContent = value || '';
    };
    text('live-draw-win-name', drawData.participantName);
    text('live-draw-win-combo', formatComboDisplay(digits));
    text('live-draw-win-ticket-id', drawData.winningTicketId);
    text('live-draw-win-phone', drawData.phoneNumber || drawData.maskedPhone);
    text('live-draw-win-city', drawData.winnerCity || 'Location pending confirmation');
    text('live-draw-win-vehicle', drawData.vehicle);
    text('live-draw-win-ref', drawData.drawId);
    text(
      'live-draw-audit-meta',
      'Locked pool: ' + Number(drawData.lockedParticipantCount).toLocaleString('en-US') +
        ' · Drawn: ' + (drawData.drawTimestamp || '') + ' · Operator: ' + (drawData.actorEmail || '')
    );
    var image = document.getElementById('live-draw-win-image');
    if (image && drawData.winnerImage) {
      image.src = drawData.winnerImage;
      image.alt = drawData.vehicle || 'Prize vehicle';
      image.classList.remove('hidden');
    }
    var callLink = document.getElementById('live-draw-call-winner');
    if (callLink) callLink.href = 'tel:' + String(drawData.phoneNumber || '').replace(/[^\d+]/g, '');
    document.querySelectorAll('.portal-winner-contact').forEach(function (element) {
      element.classList.remove('hidden');
    });
    if (winnerCard) winnerCard.classList.remove('hidden');
    if (typeof onComplete === 'function') onComplete(drawData);
  }

  function renderSpectatorState(drawData, labels) {
    var l = labels || {};
    var winnerCard = document.getElementById('live-draw-winner-card');
    var hasOfficial = Boolean(
      drawData &&
        drawData.officialDrawAvailable !== false &&
        Array.isArray(drawData.round3Sequence) &&
        drawData.round3Sequence.length === 4
    );

    if (!hasOfficial) {
      currentLockedDigits = [null, null, null, null];
      resetReels(l.waiting || 'Waiting');
      updatePoolStrip(null, false, l);
      sync3dMachine({
        phase: 'idle',
        roundNumber: 0,
        activeSlot: -1,
        spinningDigit: null,
        lockedDigits: [null, null, null, null],
        isMatched: false,
      });
      setRoundBanner(
        '0–9 × 4',
        l.waitingOperatorTitle || 'Waiting for Operator to Start Draw',
        l.waitingOperatorDesc || 'Only an authenticated Lottery Operator or Admin can start the official 3-round draw. Official verified results appear here automatically.',
        'idle'
      );
      setStatusAlert('', 'idle');
      if (winnerCard) winnerCard.classList.add('hidden');
      return;
    }

    var r3 = drawData.round3Sequence;
    currentLockedDigits = r3.slice();
    var matchedHeadline = l.matchedHeadline || l.officialBadge || 'REGISTERED TICKET MATCHED!';
    var officialBadge = l.officialResultBadge || 'Official Operator Draw Result';
    var winnerName = drawData.participantName || drawData.winnerFullName || 'Verified Participant';

    for (var i = 0; i < 4; i++) {
      var valEl = document.getElementById('live-draw-val-' + i);
      var stEl = document.getElementById('live-draw-state-' + i);
      if (valEl) valEl.textContent = String(r3[i]);
      if (stEl) stEl.textContent = matchedHeadline;
      setReelStyle(i, 'gold');
    }

    updatePoolStrip(null, true, l);
    sync3dMachine({
      phase: 'matched',
      roundNumber: 3,
      activeSlot: -1,
      spinningDigit: null,
      lockedDigits: r3,
      isMatched: true,
    });
    setRoundBanner(
      officialBadge,
      l.round3Label || matchedHeadline,
      winnerName + ' · ' + (drawData.winningTicketId || '') + ' · ' + (drawData.maskedPhone || '') + ' · ' + formatComboBracket(r3),
      'official'
    );
    setStatusAlert(
      matchedHeadline + ' — ' + winnerName + ' (' + (drawData.winningTicketId || '') + ') · ' + formatComboBracket(r3),
      'matched'
    );

    var winNameEl = document.getElementById('live-draw-win-name');
    var winComboEl = document.getElementById('live-draw-win-combo');
    var winTicketIdEl = document.getElementById('live-draw-win-ticket-id');
    var winPhoneEl = document.getElementById('live-draw-win-phone');
    var winVehicleEl = document.getElementById('live-draw-win-vehicle');
    var winRefEl = document.getElementById('live-draw-win-ref');

    if (winNameEl) winNameEl.textContent = winnerName;
    if (winComboEl) winComboEl.textContent = formatComboDisplay(r3);
    if (winTicketIdEl) winTicketIdEl.textContent = drawData.winningTicketId || 'TKT-00001';
    if (winPhoneEl) winPhoneEl.textContent = drawData.maskedPhone || '+251 9** *** ***';
    if (winVehicleEl) winVehicleEl.textContent = drawData.vehicle || '';
    if (winRefEl) winRefEl.textContent = drawData.drawId || '';
    if (winnerCard) winnerCard.classList.remove('hidden');
  }

  global.EthioLiveDraw = {
    runThreeRoundDraw: runThreeRoundDraw,
    runSingleSpinDraw: runSingleSpinDraw,
    resetReels: resetReels,
    renderSpectatorState: renderSpectatorState,
  };
})(window);
