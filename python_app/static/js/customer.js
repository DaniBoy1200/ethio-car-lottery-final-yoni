(function () {
  var bootEl = document.getElementById('app-boot-data');
  var boot = bootEl ? JSON.parse(bootEl.textContent || '{}') : {};
  var lang = (boot.lang === 'am' || boot.lang === 'om') ? boot.lang : 'en';
  var serverRenderedLang = lang;
  var LANG_STORAGE_KEY = 'ethio_car_lottery_lang';
  var customerPushI18n = {
    en: {
      title: 'Free notifications',
      banner: 'Get free draw and ticket alerts on this device.',
      allow: 'Allow notifications',
      notNow: 'Not now',
      turnOff: 'Turn notifications off',
      on: 'Notifications are on for this device.',
      off: 'Notifications are off for this device.',
      denied: 'Notifications are blocked by your browser.',
      deniedHint: 'To re-enable them, allow notifications for this site in your browser or device settings.',
      iphoneHint: 'On iPhone: tap Share, then Add to Home Screen, then open the app and allow notifications.',
      unsupported: 'This browser does not support Web Push notifications.',
      subscribing: 'Enabling notifications...',
      subscribeError: 'Could not enable notifications. Please try again.',
      unsubscribeError: 'Could not turn notifications off. Please try again.',
      maxDevices: 'A customer can enable notifications on up to 5 devices.',
      rateLimited: 'Too many requests. Please try again later.',
      notConfigured: 'Push notifications are not configured.',
      openNotification: 'Open link',
    },
    am: {
      title: 'ነፃ ማሳወቂያዎች',
      banner: 'የዕጣ እና የቲኬት ማሳወቂያዎችን በዚህ መሣሪያ በነፃ ይቀበሉ።',
      allow: 'ማሳወቂያዎችን ፍቀድ',
      notNow: 'አሁን አይደለም',
      turnOff: 'ማሳወቂያዎችን አጥፋ',
      on: 'በዚህ መሣሪያ ላይ ማሳወቂያዎች በርተዋል።',
      off: 'በዚህ መሣሪያ ላይ ማሳወቂያዎች ጠፍተዋል።',
      denied: 'በአሳሽዎ ውስጥ ማሳወቂያዎች ታግደዋል።',
      deniedHint: 'እንደገና ለማንቃት በአሳሽ ወይም በመሣሪያ ቅንብሮች ውስጥ ለዚህ ድረ-ገጽ ማሳወቂያዎችን ይፍቀዱ።',
      iphoneHint: 'በiPhone ላይ፦ Share ንካ፣ Add to Home Screen ምረጥ፣ ከዚያ መተግበሪያውን ከፍተህ ማሳወቂያዎችን ፍቀድ።',
      unsupported: 'ይህ አሳሽ የድር ፑሽ ማሳወቂያዎችን አይደግፍም።',
      subscribing: 'ማሳወቂያዎችን በማንቃት ላይ...',
      subscribeError: 'ማሳወቂያዎችን ማንቃት አልተቻለም። እንደገና ይሞክሩ።',
      unsubscribeError: 'ማሳወቂያዎችን ማጥፋት አልተቻለም። እንደገና ይሞክሩ።',
      maxDevices: 'አንድ ደንበኛ እስከ 5 መሣሪያዎች ላይ ማሳወቂያ ማንቃት ይችላል።',
      rateLimited: 'ብዙ ጥያቄዎች ተልከዋል። ቆይተው እንደገና ይሞክሩ።',
      notConfigured: 'የፑሽ ማሳወቂያዎች አልተዋቀሩም።',
      openNotification: 'አገናኙን ክፈት',
    },
    om: {
      title: 'Beeksisa bilisaa',
      banner: 'Beeksisa carraa fi tikeetii bilisaan meeshaa kana irratti argadhaa.',
      allow: 'Beeksisa hayyami',
      notNow: 'Amma miti',
      turnOff: 'Beeksisa cufi',
      on: 'Beeksisni meeshaa kana irratti banameera.',
      off: 'Beeksisni meeshaa kana irratti cufameera.',
      denied: 'Beeksisni biraawzari keessan keessatti dhoorkameera.',
      deniedHint: 'Irra deebi’anii hayyamuuf, qindaa’ina biraawzarii ykn meeshaa keessan keessatti marsariitii kanaaf beeksisa hayyamaa.',
      iphoneHint: 'iPhone irratti: Share tuqaa, Add to Home Screen filadhaa, appii banaatii beeksisa hayyamaa.',
      unsupported: 'Biraawzari kun beeksisa Web Push hin deeggaru.',
      subscribing: 'Beeksisa banuu irratti...',
      subscribeError: 'Beeksisa banuun hin danda’amne. Maaloo irra deebi’aa yaalaa.',
      unsubscribeError: 'Beeksisa cufuun hin danda’amne. Maaloo irra deebi’aa yaalaa.',
      maxDevices: 'Maamiltoonni meeshaalee 5 irratti hanga beeksisa banuu danda’u.',
      rateLimited: 'Gaaffii baay’een ergame. Maaloo booda irra deebi’aa yaalaa.',
      notConfigured: 'Beeksisni Push hin qindaa’in.',
      openNotification: 'Geessituu bani',
    },
  };

  function customerPushText(key, selectedLang) {
    var dictionary = customerPushI18n[selectedLang || lang] || customerPushI18n.en;
    return dictionary[key] || customerPushI18n.en[key] || key;
  }

  function applyCustomerPushLanguage(selectedLang) {
    document.querySelectorAll('[data-customer-push-i18n]').forEach(function (element) {
      element.textContent = customerPushText(
        element.getAttribute('data-customer-push-i18n'),
        selectedLang
      );
    });
    document.querySelectorAll('[data-customer-push-key]').forEach(function (element) {
      element.textContent = customerPushText(
        element.getAttribute('data-customer-push-key'),
        selectedLang
      );
    });
  }

  var specialDrawI18n = {
    en: {
      label: 'SPECIAL DRAW',
      subtitle: 'Amazing prizes waiting for you',
      discover: 'Discover our lucky winners',
      viewWinners: 'VIEW WINNERS',
      grandPrize: 'Grand prize',
      prize: 'Prize:',
      titleSuffix: 'LUCKY WINNERS!',
      firstMedal: 'First place medal',
      secondMedal: 'Second place medal',
      thirdMedal: 'Third place medal'
    },
    am: {
      label: 'ልዩ ዕጣ',
      subtitle: 'አስደናቂ ሽልማቶች ይጠብቁዎታል',
      discover: 'እድለኛ አሸናፊዎቻችንን ያግኙ',
      viewWinners: 'አሸናፊዎችን ይመልከቱ',
      grandPrize: 'ዋና ሽልማት',
      prize: 'ሽልማት፦',
      titleSuffix: 'እድለኛ አሸናፊዎች!',
      firstMedal: 'የመጀመሪያ ደረጃ ሜዳሊያ',
      secondMedal: 'የሁለተኛ ደረጃ ሜዳሊያ',
      thirdMedal: 'የሶስተኛ ደረጃ ሜዳሊያ'
    },
    om: {
      label: 'SPECIAL DRAW',
      subtitle: 'Badhaasni dinqisiisaan isin eeggata',
      discover: 'Mo’attoota carraa keenya argadhaa',
      viewWinners: 'MO’ATTOOTA ILAALI',
      grandPrize: 'Badhaasa guddaa',
      prize: 'Badhaasa:',
      titleSuffix: 'MO’ATTOOTA CARAA!',
      firstMedal: 'Meedaaliyaa sadarkaa jalqabaa',
      secondMedal: 'Meedaaliyaa sadarkaa lammaffaa',
      thirdMedal: 'Meedaaliyaa sadarkaa sadaffaa'
    }
  };
  var customerLotteriesForPrizes = [];

  function specialDrawText(key, selectedLang) {
    var dictionary = specialDrawI18n[selectedLang] || specialDrawI18n.en;
    return dictionary[key] || specialDrawI18n.en[key] || key;
  }

  function clearElement(element) {
    while (element.firstChild) element.removeChild(element.firstChild);
  }

  function formatPrizeAmount(amountEtb) {
    var amount = Number(amountEtb);
    return Number.isFinite(amount) && amount > 0
      ? new Intl.NumberFormat('en-US').format(amount) + ' ETB'
      : '';
  }

  function renderSpecialDraw(target, lottery, selectedLang, compact) {
    if (!target) return;
    clearElement(target);
    if (!lottery || String(lottery.status || 'active').toLowerCase() !== 'active') return;
    var prizeConfiguration = lottery.prizeConfiguration || {};
    var prizes = Array.isArray(prizeConfiguration.prizes) ? prizeConfiguration.prizes : [];
    var banner = lottery.specialDrawBanner;
    var hasBanner = banner && Array.isArray(banner.prizes) && banner.prizes.length >= 2;
    if (!hasBanner && prizes.length !== 1) return;

    if (!hasBanner) {
      var single = document.createElement('p');
      single.className = 'special-draw-grand-prize';
      var singleLabel = document.createElement('strong');
      singleLabel.textContent = specialDrawText('grandPrize', selectedLang) + ': ';
      single.appendChild(singleLabel);
      var singlePrize = prizes[0];
      var singleName = document.createElement('span');
      singleName.textContent = String(singlePrize.name || '');
      single.appendChild(singleName);
      var singleAmount = formatPrizeAmount(singlePrize.amountEtb);
      if (singleAmount) {
        var amount = document.createElement('span');
        amount.className = 'special-draw-prize-amount';
        amount.textContent = ' · ' + singleAmount;
        single.appendChild(amount);
      }
      target.appendChild(single);
      return;
    }

    var section = document.createElement('section');
    section.className = 'special-draw-banner' + (compact ? ' is-compact' : '');
    section.setAttribute('aria-label', specialDrawText('subtitle', selectedLang));
    var content = document.createElement('div');
    content.className = 'special-draw-banner__content';
    if (banner.showSpecialLabel) {
      var label = document.createElement('p');
      label.className = 'special-draw-banner__label';
      label.textContent = specialDrawText('label', selectedLang);
      content.appendChild(label);
    }

    var title = document.createElement('h2');
    title.className = 'special-draw-banner__title';
    title.textContent = String(banner.title || '').trim() ||
      banner.prizes.length + ' ' + specialDrawText('titleSuffix', selectedLang);
    content.appendChild(title);

    var subtitle = document.createElement('p');
    subtitle.className = 'special-draw-banner__subtitle';
    subtitle.textContent = specialDrawText('subtitle', selectedLang);
    content.appendChild(subtitle);

    var list = document.createElement('ol');
    list.className = 'special-draw-banner__prizes';
    banner.prizes.slice().sort(function (a, b) {
      return Number(a.rank || 0) - Number(b.rank || 0);
    }).forEach(function (prize) {
      var row = document.createElement('li');
      row.className = 'special-draw-banner__prize';
      var rank = Number(prize.rank || 0);
      var badge = document.createElement('span');
      badge.className = 'special-draw-banner__medal';
      badge.setAttribute('role', 'img');
      if (rank === 1 || rank === 2 || rank === 3) {
        badge.textContent = rank === 1 ? '🥇' : rank === 2 ? '🥈' : '🥉';
        badge.setAttribute('aria-label', specialDrawText(
          rank === 1 ? 'firstMedal' : rank === 2 ? 'secondMedal' : 'thirdMedal',
          selectedLang
        ));
      } else {
        badge.textContent = String(rank);
        badge.setAttribute('aria-label', rank + '.');
      }
      row.appendChild(badge);

      var detail = document.createElement('div');
      detail.className = 'special-draw-banner__prize-detail';
      var name = document.createElement('strong');
      name.className = 'special-draw-banner__prize-name';
      name.textContent = String(prize.name || '');
      detail.appendChild(name);
      var amountText = prize.kind === 'cash' ? formatPrizeAmount(prize.amountEtb) : '';
      var normalizedName = String(prize.name || '').replace(/,/g, '').toLowerCase();
      var normalizedAmount = amountText.replace(/,/g, '').toLowerCase();
      if (amountText && normalizedName !== normalizedAmount) {
        var amountNode = document.createElement('span');
        amountNode.className = 'special-draw-banner__prize-amount';
        amountNode.textContent = amountText;
        detail.appendChild(amountNode);
      }
      if (prize.label) {
        var prizeLabel = document.createElement('span');
        prizeLabel.className = 'special-draw-banner__prize-label';
        prizeLabel.textContent = String(prize.label);
        detail.appendChild(prizeLabel);
      }
      row.appendChild(detail);
      list.appendChild(row);
    });
    content.appendChild(list);

    var winnersLink = document.createElement('div');
    winnersLink.className = 'special-draw-banner__winners';
    var discover = document.createElement('span');
    discover.textContent = specialDrawText('discover', selectedLang);
    winnersLink.appendChild(discover);
    var link = document.createElement('a');
    link.href = '/winners?lang=' + encodeURIComponent(selectedLang);
    link.textContent = specialDrawText('viewWinners', selectedLang);
    winnersLink.appendChild(link);
    content.appendChild(winnersLink);
    section.appendChild(content);

    var imageCard = document.createElement('div');
    imageCard.className = 'special-draw-banner__image-card';
    var image = document.createElement('img');
    image.src = String(lottery.image || '');
    image.alt = String(lottery.name || '');
    image.loading = 'lazy';
    imageCard.appendChild(image);
    section.appendChild(imageCard);
    target.appendChild(section);
  }

  function applySpecialDrawLanguage(selectedLang) {
    document.querySelectorAll('[data-special-draw-prize-label]').forEach(function (element) {
      element.textContent = specialDrawText('prize', selectedLang);
    });
    var featured = document.querySelector('[data-special-draw-featured]');
    if (featured && customerLotteriesForPrizes.length) {
      renderSpecialDraw(featured, customerLotteriesForPrizes[0], selectedLang, true);
    }
    document.querySelectorAll('[data-special-draw-lottery]').forEach(function (element) {
      var lotteryId = element.getAttribute('data-special-draw-lottery');
      var lottery = customerLotteriesForPrizes.find(function (item) {
        return String(item.id || '') === lotteryId;
      });
      renderSpecialDraw(element, lottery, selectedLang, false);
    });
  }

  applyCustomerPushLanguage(lang);
  var isHomeHero = Boolean(document.querySelector('[data-home-hero]'));
  if (isHomeHero) {
    try {
      var savedHeroLanguage = localStorage.getItem(LANG_STORAGE_KEY);
      if (savedHeroLanguage === 'en' || savedHeroLanguage === 'am' || savedHeroLanguage === 'om') {
        lang = savedHeroLanguage;
      }
    } catch (_) {}
  }
  var currency = boot.currency || (lang === 'am' ? 'ብር' : 'ETB');
  var liveDrawModal = document.getElementById('live-draw-modal');
  if (liveDrawModal) {
    var closeLiveDraw = function () {
      liveDrawModal.classList.add('hidden');
      document.body.style.overflow = '';
    };
    document.querySelectorAll('[data-open-live-draw]').forEach(function (button) {
      button.addEventListener('click', function () {
        liveDrawModal.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
      });
    });
    document.querySelectorAll('[data-close-live-draw]').forEach(function (button) {
      button.addEventListener('click', closeLiveDraw);
    });
    liveDrawModal.addEventListener('click', function (event) {
      if (event.target === liveDrawModal) closeLiveDraw();
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !liveDrawModal.classList.contains('hidden')) {
        closeLiveDraw();
      }
    });
  }
  function speakCustomerGuide(step) {
    if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
      showCheckoutError('Audio guidance is not supported by this browser.');
      return;
    }
    var lang = String(boot.lang || document.documentElement.lang || 'en').toLower();
    var locale = lang.indexOf('am') === 0 ? 'am-ET' : lang.indexOf('om') === 0 ? 'om-ET' : 'en-US';
    var guides = {
      en: {
        choose: 'Choose Number: select an available ticket, or use Pick a Lucky Number for Me.',
        pay: 'Pay and Upload Receipt: enter buyer details, pay the exact ticket total, then upload a clear receipt.',
        member: 'Member List: open Members and Ticket History to find confirmed ticket holders.'
      },
      am: {
        choose: 'ቁጥር ይምረጡ፦ ነጻ የሆነ ትኬት ይምረጡ ወይም የዕድል ቁጥር ለእኔ ይምረጡ።',
        pay: 'ይክፈሉ እና ደረሰኝ ያስገቡ፦ የገዢውን መረጃ ይሙሉ፣ ትክክለኛውን ድምር ይክፈሉ፣ ከዚያ ግልጽ ደረሰኝ ይስቀሉ።',
        member: 'የአባላት ዝርዝር፦ የተረጋገጡ ተከፋዮችን ለማግኘት አባላት እና የትኬት ታሪክን ይክፈቱ።'
      },
      om: {
        choose: 'Lakkoofsa Filadhu: tikeetii qophaahee filadhu yookaan Lakkoofsa Eebbafamaa Naaf Filadhu.',
        pay: 'Kaffaliitii fi Ragaa Olkaaʻi: odeeffannoo bitataa guuti, kaffaltii sirrii kaffali, ragaa kaffaltii ifaa olkaaʻi.',
        member: 'Tarreeffama Miseensotaa: miseensa fi seenaa tikeetii banuudhaan tikeetii mirkanaaʼe argadhu.'
      }
    };
    var languageGroup = lang.indexOf('am') === 0 ? 'am' : lang.indexOf('om') === 0 ? 'om' : 'en';
    window.speechSynthesis.cancel();
    var utterance = new SpeechSynthesisUtterance(guides[languageGroup][step]);
    utterance.lang = locale;
    utterance.rate = 0.92;
    window.speechSynthesis.speak(utterance);
  }
  var lotteries = Array.isArray(boot.lotteries) ? boot.lotteries : [];
  lotteries = lotteries.filter(function (lottery) {
    return String(lottery.operatorEmail || '').trim().length > 0 &&
      (lottery.status || 'active') === 'active';
  });
  customerLotteriesForPrizes = lotteries;
  applySpecialDrawLanguage(lang);
  var activeLotteryCounter = document.querySelector('[data-platform-stat="active-lotteries"]');
  if (activeLotteryCounter) {
    activeLotteryCounter.setAttribute('data-counter-target', String(lotteries.length));
    activeLotteryCounter.textContent = String(lotteries.length);
  }
  var visibleLotteryIds = new Set(lotteries.map(function (lottery) { return lottery.id; }));
  var lotteryCardsGrid = document.getElementById('lottery-cards-grid');
  var isLotteryListing = boot.activeSection === 'lotteries';
  if (isLotteryListing && lotteryCardsGrid) {
    lotteryCardsGrid.querySelectorAll('.lottery-card').forEach(function (card) {
      if (!visibleLotteryIds.has(card.getAttribute('data-lottery-id'))) card.remove();
    });
  }
  document.querySelectorAll('[data-open-checkout]').forEach(function (button) {
    if (visibleLotteryIds.has(button.getAttribute('data-open-checkout'))) return;
    if (lotteries.length > 0) {
      button.setAttribute('data-open-checkout', lotteries[0].id);
    } else {
      button.remove();
    }
  });
  var checkoutLotterySelect = document.getElementById('checkout-lottery-select');
  if (checkoutLotterySelect) {
    Array.from(checkoutLotterySelect.options).forEach(function (option) {
      if (!visibleLotteryIds.has(option.value)) option.remove();
    });
  }
  var t = boot.t || {};
  var takenMap = boot.takenCombinations || {};
  var pendingMap = boot.pendingCombinations || {};
  var takenTicketNumsMap = boot.takenTicketNumbers || {};
  var pendingTicketNumsMap = boot.pendingTicketNumbers || {};
  var maxParticipantsCap = Number(boot.maxParticipants || 100000);
  var TICKET_GRID_MAX = 100000;
  var SAVED_STORAGE_KEY = 'ethio_car_lottery_saved';
  var homeHeroTranslations = {
    en: {
      headline: 'Could you be our next car winner?',
      joinNow: 'Join Now',
      watchLiveDraw: 'Watch Live Draw',
      watchRecordedDraw: 'Watch the live draw',
      membersLabel: 'Total Participants',
      carsLabel: 'Luxury Cars Awarded',
      prizeLabel: 'Prize Distributed',
      nextDrawLabel: 'Next Draw Date'
    },
    am: {
      headline: 'በትንሽ የቲኬት ዋጋ የሕልምዎን መኪና ያሸንፉ',
      joinNow: 'አሁን ይቀላቀሉ',
      watchLiveDraw: 'የቀጥታ ዕጣውን ይመልከቱ',
      watchRecordedDraw: 'የቀጥታ ስርጭቱን ይመልከቱ',
      membersLabel: 'ጠቅላላ ተሳታፊዎች',
      carsLabel: 'የቅንጦት መኪኖች ተሸልመዋል',
      prizeLabel: 'የተሰራጨ ሽልማት',
      nextDrawLabel: 'ቀጣይ የዕጣ ቀን'
    },
    om: {
      headline: "Gatii Tikeetii Xiqqaadhaan Konkolaataa Abjuu Keessanii Mo'adhaa",
      joinNow: 'Amma Hirmaadhaa',
      watchLiveDraw: 'Carraa Kallattii Hordofaa',
      watchRecordedDraw: 'Tamsaasa kallattii ilaali',
      membersLabel: 'Hirmaattota Waliigalaa',
      carsLabel: 'Konkolaattota Qananii Badhaafaman',
      prizeLabel: 'Badhaasa Raabsame',
      nextDrawLabel: 'Guyyaa Carraa Itti Aanu'
    }
  };

  function setLanguage(nextLang) {
    if (!isHomeHero) return false;
    var selectedLang = homeHeroTranslations[nextLang] ? nextLang : 'en';
    var strings = homeHeroTranslations[selectedLang];
    lang = selectedLang;
    document.documentElement.lang = selectedLang;
    applyCustomerPushLanguage(selectedLang);
    applySpecialDrawLanguage(selectedLang);
    var homeHero = document.querySelector('[data-home-hero]');
    if (homeHero) homeHero.setAttribute('data-home-language', selectedLang);
    var languageLabel = document.querySelector('[data-home-language-label]');
    if (languageLabel) languageLabel.textContent = selectedLang.toUpperCase();

    document.querySelectorAll('[data-i18n]').forEach(function (element) {
      var key = element.getAttribute('data-i18n');
      if (!key || key === 'headline' || !Object.prototype.hasOwnProperty.call(strings, key)) return;
      element.textContent = strings[key];
    });
    var headline = document.querySelector('[data-i18n="headline"]');
    if (headline) {
      headline.textContent = strings.headline;
      headline.setAttribute('aria-label', strings.headline);
    }

    document.querySelectorAll('[data-toggle-lang]').forEach(function (button) {
      button.setAttribute('aria-pressed', button.getAttribute('data-toggle-lang') === selectedLang ? 'true' : 'false');
    });
    document.querySelectorAll('a[href*="lang="]').forEach(function (link) {
      var url = new URL(link.getAttribute('href'), window.location.href);
      if (url.origin !== window.location.origin || !url.searchParams.has('lang')) return;
      url.searchParams.set('lang', selectedLang);
      link.setAttribute('href', url.pathname + url.search + url.hash);
    });
    var currentUrl = new URL(window.location.href);
    currentUrl.searchParams.set('lang', selectedLang);
    window.history.replaceState({}, '', currentUrl.pathname + currentUrl.search + currentUrl.hash);

    try {
      localStorage.setItem(LANG_STORAGE_KEY, selectedLang);
      document.cookie = LANG_STORAGE_KEY + '=' + selectedLang + '; path=/; max-age=31536000; SameSite=Lax';
    } catch (_) {}
    return true;
  }
  if (isHomeHero) {
    window.setLanguage = setLanguage;
    setLanguage(lang);
    if (lang !== serverRenderedLang) window.location.reload();
  }
  var memberRoundSearchInput = document.querySelector('[data-member-round-search]');
  var memberRoundSearchEmpty = document.querySelector('[data-member-round-search-empty]');

  function applyMemberRoundSearch() {
    var query = memberRoundSearchInput ? memberRoundSearchInput.value.trim().toLowerCase() : '';
    var visibleCount = 0;
    document.querySelectorAll('[data-member-round-card]').forEach(function (card) {
      var haystack = (card.getAttribute('data-member-card-search') || '').toLowerCase();
      var matches = !query || haystack.indexOf(query) !== -1;
      card.classList.toggle('hidden', !matches);
      if (matches) visibleCount += 1;
    });
    if (memberRoundSearchEmpty) {
      memberRoundSearchEmpty.classList.toggle('hidden', !query || visibleCount > 0);
    }
  }

  if (memberRoundSearchInput) {
    memberRoundSearchInput.addEventListener('input', applyMemberRoundSearch);
  }

  document.querySelectorAll('[data-open-member-directory]').forEach(function (button) {
    button.addEventListener('click', function () {
      var lotteryId = button.getAttribute('data-open-member-directory');
      var modal = document.querySelector('[data-member-directory-modal="' + lotteryId + '"]');
      if (!modal) return;
      modal.classList.remove('hidden');
      var search = modal.querySelector('[data-member-search]');
      if (search) {
        search.value = memberRoundSearchInput ? memberRoundSearchInput.value : '';
        search.dispatchEvent(new Event('input', { bubbles: true }));
        search.focus();
      }
    });
  });

  document.querySelectorAll('[data-member-directory-modal]').forEach(function (modal) {
    var closeButtons = modal.querySelectorAll('[data-close-member-directory]');
    var search = modal.querySelector('[data-member-search]');
    var rows = modal.querySelectorAll('[data-member-directory-row]');
    var empty = modal.querySelector('[data-member-search-empty]');

    function closeDirectory() {
      modal.classList.add('hidden');
    }

    closeButtons.forEach(function (button) {
      button.addEventListener('click', closeDirectory);
    });
    modal.addEventListener('click', function (event) {
      if (event.target === modal) closeDirectory();
    });
    if (search) {
      search.addEventListener('input', function () {
        var query = search.value.trim().toLowerCase();
        var visibleCount = 0;
        rows.forEach(function (row) {
          var matches = !query || (row.getAttribute('data-member-search') || '').indexOf(query) !== -1;
          row.classList.toggle('hidden', !matches);
          if (matches) visibleCount += 1;
        });
        if (empty) empty.classList.toggle('hidden', visibleCount > 0);
      });
    }
  });

  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return;
    document.querySelectorAll('[data-member-directory-modal]').forEach(function (modal) {
      modal.classList.add('hidden');
    });
  });

  function formatCurrency(amount) {
    return Math.round(Number(amount) || 0).toLocaleString('en-US') + ' ' + currency;
  }

  function formatTicketNumber3(index) {
    var n = Math.max(1, Math.floor(Number(index || 1)));
    return String(n).padStart(4, '0');
  }

  function parseTicketNumber001To2000(raw) {
    var trimmed = String(raw || '').trim().replace(/^#/, '');
    if (!/^\d{1,4}$/.test(trimmed)) return '';
    var n = Number(trimmed);
    if (!Number.isInteger(n) || n < 1 || n > TICKET_GRID_MAX) return '';
    return formatTicketNumber3(n);
  }

  function formatComboDisplay(combo) {
    var tNum = parseTicketNumber001To2000(combo);
    if (tNum) return '#' + tNum;
    var cleaned = String(combo || '').replace(/^\[|\]$/g, '').trim();
    var parts = cleaned.split(/[\s,\-]+/).filter(Boolean);
    return parts.length === 4 ? '[' + parts.join(' - ') + ']' : cleaned;
  }

  // Persist language across tabs and sync with cookie
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
    document.cookie = LANG_STORAGE_KEY + '=' + lang + '; path=/; max-age=31536000; SameSite=Lax';
  } catch (_) {}

  window.addEventListener('storage', function (e) {
    if (e.key === LANG_STORAGE_KEY && (e.newValue === 'en' || e.newValue === 'am' || e.newValue === 'om') && e.newValue !== lang) {
      if (isHomeHero) {
        setLanguage(e.newValue);
        if (e.newValue !== serverRenderedLang) window.location.reload();
        return;
      }
      var u = new URL(window.location.href);
      u.searchParams.set('lang', e.newValue);
      applyCustomerPushLanguage(e.newValue);
      applySpecialDrawLanguage(e.newValue);
      window.location.href = u.toString();
    }
  });

  document.querySelectorAll('[data-toggle-lang]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var nextLang = btn.getAttribute('data-toggle-lang') || 'en';
      if (isHomeHero) {
        setLanguage(nextLang);
        if (nextLang !== serverRenderedLang) window.location.reload();
        return;
      }
      try {
        localStorage.setItem(LANG_STORAGE_KEY, nextLang);
        document.cookie = LANG_STORAGE_KEY + '=' + nextLang + '; path=/; max-age=31536000; SameSite=Lax';
      } catch (_) {}
      applyCustomerPushLanguage(nextLang);
      applySpecialDrawLanguage(nextLang);
      var u = new URL(window.location.href);
      u.searchParams.set('lang', nextLang);
      window.location.href = u.toString();
    });
  });

  // Dismiss unauthorized banner
  var dismissUnauth = document.getElementById('dismiss-unauthorized-btn');
  var unauthBanner = document.getElementById('unauthorized-banner');
  if (dismissUnauth && unauthBanner) {
    dismissUnauth.addEventListener('click', function () {
      unauthBanner.classList.add('hidden');
      try {
        var u = new URL(window.location.href);
        u.searchParams.delete('unauthorized');
        window.history.replaceState({}, '', u.toString());
      } catch (_) {}
    });
  }

  // Mobile Menu Drawer
  var mobileMenuBtn = document.getElementById('mobile-menu-btn');
  var mobileDrawer = document.getElementById('mobile-menu-drawer');
  var mobileIconOpen = document.getElementById('mobile-icon-open');
  var mobileIconClose = document.getElementById('mobile-icon-close');
  if (mobileMenuBtn && mobileDrawer) {
    mobileMenuBtn.addEventListener('click', function () {
      var isHidden = mobileDrawer.classList.toggle('hidden');
      mobileMenuBtn.setAttribute('aria-expanded', isHidden ? 'false' : 'true');
      if (mobileIconOpen) mobileIconOpen.classList.toggle('hidden', !isHidden);
      if (mobileIconClose) mobileIconClose.classList.toggle('hidden', isHidden);
    });
  }

  // Policy Modal (Privacy / Terms)
  var policyModal = document.getElementById('policy-modal');
  var policyTitle = document.getElementById('policy-modal-title');
  var policyBody = document.getElementById('policy-modal-body');
  var closePolicyBtn = document.getElementById('close-policy-modal');

  document.querySelectorAll('[data-open-policy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (!policyModal || !policyTitle || !policyBody) return;
      var kind = btn.getAttribute('data-open-policy');
      var ft = t.footer || {};
      var paragraphs = kind === 'privacy'
        ? (Array.isArray(ft.privacyParagraphs) ? ft.privacyParagraphs : [
            'Yoni Car Ekub collects only the mobile number and identity details required to verify ticket ownership, send SMS draw notifications, and complete legal vehicle title transfers.',
            'Published winner announcements mask full names (e.g., A***** M.) to protect personal privacy while displaying the winning city and ticket number for public auditability.'
          ])
        : (Array.isArray(ft.termsParagraphs) ? ft.termsParagraphs : [
            'Participants must be 18+ and hold a verified Ethiopian mobile number (+251) with an active Telebirr account.',
            'Once confirmed via Telebirr, ticket numbers are locked into the public draw ledger and cannot be refunded or transferred. Winners must present matching government-issued ID within 30 days of draw date.'
          ]);
      policyTitle.textContent = kind === 'privacy' ? (ft.privacy || 'Privacy Policy') : (ft.terms || 'Terms & Conditions');
      while (policyBody.firstChild) {
        policyBody.removeChild(policyBody.firstChild);
      }
      paragraphs.forEach(function (text) {
        var pEl = document.createElement('p');
        pEl.textContent = String(text || '');
        policyBody.appendChild(pEl);
      });
      policyModal.classList.remove('hidden');
    });
  });

  if (closePolicyBtn && policyModal) {
    closePolicyBtn.addEventListener('click', function () {
      policyModal.classList.add('hidden');
    });
    policyModal.addEventListener('click', function (e) {
      if (e.target === policyModal) policyModal.classList.add('hidden');
    });
  }

  // Smooth Scroll triggers
  document.querySelectorAll('[data-scroll-to]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var targetId = btn.getAttribute('data-scroll-to');
      var el = targetId ? document.getElementById(targetId) : null;
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    });
  });

  if (boot.activeSection === 'live-draw') {
    var focusEl = document.getElementById('live-draw-stage');
    if (focusEl) {
      window.requestAnimationFrame(function () {
        focusEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }

  // Animated Counters
  var prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('[data-counter-target]').forEach(function (el) {
    var target = Number(el.getAttribute('data-counter-target') || '0');
    var suffix = el.getAttribute('data-counter-suffix') || '';
    if (prefersReduced) {
      el.textContent = target.toLocaleString('en-US') + suffix;
      return;
    }
    var started = false;
    var observer = new IntersectionObserver(
      function (entries) {
        if (entries[0] && entries[0].isIntersecting && !started) {
          started = true;
          observer.disconnect();
          var duration = 1100;
          var start = performance.now();
          function step(now) {
            var progress = Math.min((now - start) / duration, 1);
            var eased = 1 - Math.pow(1 - progress, 3);
            var val = Math.round(target * eased);
            el.textContent = val.toLocaleString('en-US') + suffix;
            if (progress < 1) requestAnimationFrame(step);
          }
          requestAnimationFrame(step);
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(el);
  });

  // Live Countdowns
  var lt = t.lotteries || {};
  function updateCountdowns() {
    var now = Date.now();
    document.querySelectorAll('[data-countdown]').forEach(function (wrap) {
      var iso = wrap.getAttribute('data-countdown');
      var textEl = wrap.querySelector('.countdown-text');
      if (!iso || !textEl) return;
      var diff = new Date(iso).getTime() - now;
      if (isNaN(diff) || diff <= 0) {
        textEl.textContent = lt.drawClosed || 'Draw Closed';
        textEl.className = 'countdown-text font-mono-tabular text-xs font-medium text-red-600 dark:text-red-400';
        return;
      }
      var days = Math.floor(diff / (1000 * 60 * 60 * 24));
      var hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      var mins = Math.floor((diff / (1000 * 60)) % 60);
      var secs = Math.floor((diff / 1000) % 60);
      var pad = function (n) {
        return String(n).padStart(2, '0');
      };
      textEl.textContent =
        pad(days) + (lt.days || 'd') + ' : ' +
        pad(hours) + (lt.hours || 'h') + ' : ' +
        pad(mins) + (lt.mins || 'm') + ' : ' +
        pad(secs) + (lt.secs || 's');
    });
  }
  updateCountdowns();
  setInterval(updateCountdowns, 1000);

  // Saved Vehicles Bookmarks
  var savedIds = ['land-cruiser-2024'];
  try {
    var storedSaved = localStorage.getItem(SAVED_STORAGE_KEY);
    if (storedSaved) {
      var parsedSaved = JSON.parse(storedSaved);
      if (Array.isArray(parsedSaved)) savedIds = parsedSaved;
    }
  } catch (_) {}

  function syncSavedUI() {
    document.querySelectorAll('[data-toggle-save]').forEach(function (btn) {
      var id = btn.getAttribute('data-toggle-save');
      var isSaved = savedIds.indexOf(id) !== -1;
      var svg = btn.querySelector('svg');
      if (svg) {
        svg.classList.toggle('fill-amber-400', isSaved);
        svg.classList.toggle('text-amber-400', isSaved);
        svg.classList.toggle('text-white', !isSaved);
      }
    });

    var savedCountEl = document.getElementById('dash-count-saved');
    var savedGrid = document.getElementById('dash-saved-grid');
    var savedEmpty = document.getElementById('dash-saved-empty');
    var savedCars = lotteries.filter(function (c) {
      return savedIds.indexOf(c.id) !== -1;
    });
    if (savedCountEl) savedCountEl.textContent = String(savedCars.length);
    if (savedGrid && savedEmpty) {
      while (savedGrid.firstChild) {
        savedGrid.removeChild(savedGrid.firstChild);
      }
      if (savedCars.length === 0) {
        savedEmpty.classList.remove('hidden');
      } else {
        savedEmpty.classList.add('hidden');
        var dt = t.dashboard || {};
        var removeLabel = dt.remove || 'Remove';
        var joinLabel = lt.joinRaffle || 'Buy Ticket';

        savedCars.forEach(function (car) {
          var row = document.createElement('div');
          row.className = 'rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#090B0E] p-4 flex items-center justify-between gap-4';

          var info = document.createElement('div');
          var titleEl = document.createElement('h3');
          titleEl.className = 'font-display font-semibold text-slate-900 dark:text-white';
          titleEl.textContent = String(car.name || '');
          var metaEl = document.createElement('p');
          metaEl.className = 'font-mono-tabular text-xs text-emerald-600 dark:text-emerald-400 mt-0.5';
          metaEl.textContent = formatCurrency(car.ticketPriceEtb) + ' · ' + String(car.drawDateDisplay || '');
          info.appendChild(titleEl);
          info.appendChild(metaEl);

          var actions = document.createElement('div');
          actions.className = 'flex items-center gap-2 shrink-0';

          var unsaveBtn = document.createElement('button');
          unsaveBtn.type = 'button';
          unsaveBtn.className = 'rounded-lg border border-slate-200 dark:border-zinc-700 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white cursor-pointer';
          unsaveBtn.textContent = removeLabel;
          unsaveBtn.addEventListener('click', function () {
            toggleSave(car.id);
          });

          var joinBtn = document.createElement('button');
          joinBtn.type = 'button';
          joinBtn.className = 'rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer';
          joinBtn.textContent = joinLabel;
          joinBtn.addEventListener('click', function () {
            openCheckout(car.id);
          });

          actions.appendChild(unsaveBtn);
          actions.appendChild(joinBtn);
          row.appendChild(info);
          row.appendChild(actions);
          savedGrid.appendChild(row);
        });
      }
    }
  }

  function toggleSave(id) {
    if (!id) return;
    var idx = savedIds.indexOf(id);
    if (idx !== -1) savedIds.splice(idx, 1);
    else savedIds.push(id);
    try {
      localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(savedIds));
    } catch (_) {}
    syncSavedUI();
  }

  document.querySelectorAll('[data-toggle-save]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      toggleSave(btn.getAttribute('data-toggle-save'));
    });
  });

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  syncSavedUI();

  // Active Lotteries Search, Filter, Sort
  var searchInput = document.getElementById('lottery-search-input');
  var sortSelect = document.getElementById('lottery-sort-select');
  var filterBtns = document.querySelectorAll('[data-lottery-filter]');
  var gridEl = isLotteryListing ? document.getElementById('lottery-cards-grid') : null;
  var emptyStateEl = document.getElementById('lottery-empty-state');
  var resetFiltersBtn = document.getElementById('reset-lottery-filters-btn');
  var activeFilter = 'all';

  function applyLotteryFilterAndSort() {
    if (!gridEl) return;
    var cards = Array.prototype.slice.call(gridEl.querySelectorAll('.lottery-card'));
    var q = searchInput ? searchInput.value.trim().toLowerCase() : '';
    var sortBy = sortSelect ? sortSelect.value : 'draw-soonest';

    var visibleCount = 0;
    cards.forEach(function (card) {
      var name = (card.getAttribute('data-name') || '').toLowerCase();
      var trim = (card.getAttribute('data-trim') || '').toLowerCase();
      var category = card.getAttribute('data-category') || '';
      var price = Number(card.getAttribute('data-price') || '0');
      var ratio = Number(card.getAttribute('data-ratio') || '0');

      var matchesQ = !q || name.indexOf(q) !== -1 || trim.indexOf(q) !== -1 || category.toLowerCase().indexOf(q) !== -1;
      var matchesFilter = true;
      if (activeFilter === 'under-400') matchesFilter = price < 400;
      else if (activeFilter === 'closing-soon') matchesFilter = ratio >= 0.75;
      else if (activeFilter === 'flagship') matchesFilter = category.toLowerCase().indexOf('suv') !== -1;

      var show = matchesQ && matchesFilter;
      card.classList.toggle('hidden', !show);
      if (show) visibleCount += 1;
    });

    cards.sort(function (a, b) {
      if (sortBy === 'draw-soonest') {
        return new Date(a.getAttribute('data-draw-iso')).getTime() - new Date(b.getAttribute('data-draw-iso')).getTime();
      }
      if (sortBy === 'progress-high') {
        return Number(b.getAttribute('data-ratio')) - Number(a.getAttribute('data-ratio'));
      }
      return Number(a.getAttribute('data-price')) - Number(b.getAttribute('data-price'));
    });
    cards.forEach(function (c) {
      gridEl.appendChild(c);
    });

    if (emptyStateEl) emptyStateEl.classList.toggle('hidden', visibleCount > 0);
    gridEl.classList.toggle('hidden', visibleCount === 0);
    gridEl.classList.toggle('lg:grid-cols-2', visibleCount > 1);
    gridEl.classList.toggle('lg:max-w-none', visibleCount !== 1);
    gridEl.classList.toggle('max-w-2xl', visibleCount <= 1);
  }

  if (searchInput) searchInput.addEventListener('input', applyLotteryFilterAndSort);
  if (sortSelect) sortSelect.addEventListener('change', applyLotteryFilterAndSort);
  filterBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      activeFilter = btn.getAttribute('data-lottery-filter') || 'all';
      filterBtns.forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('bg-white', on);
        b.classList.toggle('dark:bg-zinc-800', on);
        b.classList.toggle('text-slate-900', on);
        b.classList.toggle('dark:text-white', on);
        b.classList.toggle('shadow-sm', on);
        b.classList.toggle('text-slate-600', !on);
        b.classList.toggle('dark:text-zinc-400', !on);
      });
      applyLotteryFilterAndSort();
    });
  });
  if (resetFiltersBtn) {
    resetFiltersBtn.addEventListener('click', function () {
      if (searchInput) searchInput.value = '';
      var allBtn = document.querySelector('[data-lottery-filter="all"]');
      if (allBtn) allBtn.click();
    });
  }

  if (lotteries.length === 0 && lotteryCardsGrid) {
    lotteryCardsGrid.classList.add('hidden');
  }

  var lotterySignature = JSON.stringify(lotteries.map(function (lottery) {
    return [
      lottery.id,
      lottery.name,
      lottery.trim,
      lottery.category,
      lottery.status,
      lottery.ticketPriceEtb,
      lottery.totalTickets,
      lottery.ticketsSold,
      lottery.carModelYear,
      lottery.drawDateIso,
      lottery.image,
    ];
  }));
  window.setInterval(async function () {
    try {
      var res = await fetch('/api/state', { cache: 'no-store', credentials: 'same-origin' });
      if (!res.ok) return;
      var data = await res.json();
      var latest = Array.isArray(data.lotteries) ? data.lotteries.filter(function (lottery) {
        return String(lottery.operatorEmail || '').trim().length > 0 &&
          (lottery.status || 'active') === 'active';
      }) : [];
      var latestSignature = JSON.stringify(latest.map(function (lottery) {
        return [
          lottery.id,
          lottery.name,
          lottery.trim,
          lottery.category,
          lottery.status,
          lottery.ticketPriceEtb,
          lottery.totalTickets,
          lottery.ticketsSold,
          lottery.carModelYear,
          lottery.drawDateIso,
          lottery.image,
        ];
      }));
      if (latestSignature !== lotterySignature) {
        window.location.reload();
      }
    } catch (_) {}
  }, 15000);

  // Transparent Rules Audit Log Toggle
  var toggleAuditBtn = document.getElementById('toggle-audit-btn');
  var auditPanel = document.getElementById('audit-log-panel');
  var auditLabel = document.getElementById('toggle-audit-label');
  var chevDown = document.getElementById('toggle-audit-chev-down');
  var chevUp = document.getElementById('toggle-audit-chev-up');
  if (toggleAuditBtn && auditPanel) {
    toggleAuditBtn.addEventListener('click', function () {
      var isHidden = auditPanel.classList.toggle('hidden');
      if (auditLabel) {
        auditLabel.textContent = isHidden
          ? auditLabel.getAttribute('data-show-text')
          : auditLabel.getAttribute('data-hide-text');
      }
      if (chevDown) chevDown.classList.toggle('hidden', !isHidden);
      if (chevUp) chevUp.classList.toggle('hidden', isHidden);
    });
  }

  // Dashboard Tabs
  var dashTabBtns = document.querySelectorAll('[data-dash-tab]');
  var dashPanels = {
    tickets: document.getElementById('dash-panel-tickets'),
    payments: document.getElementById('dash-panel-payments'),
    saved: document.getElementById('dash-panel-saved'),
  };
  dashTabBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var target = btn.getAttribute('data-dash-tab');
      dashTabBtns.forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('bg-emerald-600', on);
        b.classList.toggle('text-white', on);
        b.classList.toggle('text-slate-600', !on);
        b.classList.toggle('dark:text-zinc-400', !on);
      });
      Object.keys(dashPanels).forEach(function (k) {
        if (dashPanels[k]) dashPanels[k].classList.toggle('hidden', k !== target);
      });
    });
  });

  // FAQ Accordion
  document.querySelectorAll('[data-faq-btn]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = btn.getAttribute('data-faq-btn');
      var body = document.querySelector('[data-faq-body="' + id + '"]');
      var wasOpen = btn.getAttribute('aria-expanded') === 'true';

      document.querySelectorAll('[data-faq-btn]').forEach(function (other) {
        var oid = other.getAttribute('data-faq-btn');
        var obody = document.querySelector('[data-faq-body="' + oid + '"]');
        var ochev = other.querySelector('.faq-chevron');
        other.setAttribute('aria-expanded', 'false');
        if (obody) obody.classList.add('hidden');
        if (ochev) {
          ochev.classList.remove('rotate-180', 'text-emerald-600', 'dark:text-emerald-400');
          ochev.classList.add('text-slate-500', 'dark:text-zinc-400');
        }
      });

      if (!wasOpen && body) {
        btn.setAttribute('aria-expanded', 'true');
        body.classList.remove('hidden');
        var chev = btn.querySelector('.faq-chevron');
        if (chev) {
          chev.classList.add('rotate-180', 'text-emerald-600', 'dark:text-emerald-400');
          chev.classList.remove('text-slate-500', 'dark:text-zinc-400');
        }
      }
    });
  });

  // Contact Form -> POST /api/contact
  var contactForm = document.getElementById('contact-form');
  var contactErrBox = document.getElementById('contact-error-box');
  var contactSuccessBox = document.getElementById('contact-success-box');
  var contactSuccessMeta = document.getElementById('contact-success-meta');
  var contactResetBtn = document.getElementById('contact-reset-btn');
  var contactSubmitBtn = document.getElementById('contact-submit-btn');
  var contactSubmitLabel = document.getElementById('contact-submit-label');
  var ct = t.contact || {};

  if (contactForm) {
    contactForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      var fullName = document.getElementById('contact-name').value.trim();
      var phone = document.getElementById('contact-phone').value.trim();
      var email = document.getElementById('contact-email').value.trim();
      var message = document.getElementById('contact-message').value.trim();

      function showContactErr(msg) {
        if (!contactErrBox) return;
        contactErrBox.textContent = msg;
        contactErrBox.classList.remove('hidden');
      }

      if (fullName.length < 2 || phone.length < 6 || !email || message.length < 2) {
        showContactErr(ct.validationErr || 'Please complete all required fields.');
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showContactErr(ct.emailErr || 'Please enter a valid email address.');
        return;
      }

      if (contactErrBox) contactErrBox.classList.add('hidden');
      if (contactSubmitBtn) contactSubmitBtn.disabled = true;
      if (contactSubmitLabel) contactSubmitLabel.textContent = ct.sending || 'Sending...';

      try {
        var res = await fetch('/api/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fullName: fullName, phone: phone, email: email, message: message }),
        });
        if (!res.ok) {
          var errData = await res.json().catch(function () { return {}; });
          throw new Error(errData.detail || 'Submission failed.');
        }
        contactForm.classList.add('hidden');
        if (contactSuccessMeta) contactSuccessMeta.textContent = fullName + ' (' + email + ' · ' + phone + ')';
        if (contactSuccessBox) contactSuccessBox.classList.remove('hidden');
      } catch (err) {
        showContactErr(err.message);
      } finally {
        if (contactSubmitBtn) contactSubmitBtn.disabled = false;
        if (contactSubmitLabel) contactSubmitLabel.textContent = ct.sendMessage || 'Send Message';
      }
    });
  }

  if (contactResetBtn && contactForm && contactSuccessBox) {
    contactResetBtn.addEventListener('click', function () {
      contactForm.reset();
      contactSuccessBox.classList.add('hidden');
      contactForm.classList.remove('hidden');
    });
  }

  // -------------------------------------------------------------------------
  // 3-Step "Complete Your Purchase" Checkout Modal
  // -------------------------------------------------------------------------
  var modal = document.getElementById('checkout-modal');
  var closeCheckoutBtn = document.getElementById('close-checkout-btn');
  var lotterySelect = document.getElementById('checkout-lottery-select');
  var errorBox = document.getElementById('checkout-error-box');
  var vehicleBar = document.getElementById('checkout-vehicle-bar');
  var stepCounterEl = document.getElementById('checkout-step-counter');
  var ticketPickerPanel = document.getElementById('ticket-picker-panel');
  var togglePickerBtn = document.getElementById('toggle-ticket-picker-btn');

  var stepPanels = {
    details: document.getElementById('buyer-details-form'),
    payment: document.getElementById('payment-proof-form'),
    confirmed: document.getElementById('checkout-step-confirmed'),
  };

  var GRID_PAGE_SIZE = 40;
  var RANGE_SIZE = 400;
  var MAX_RECEIPT_BYTES = 10 * 1024 * 1024;

  function formatFileSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  }

  function hashString32(input) {
    var str = String(input || 'ethio-car');
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h;
  }

  function createGridStatusSvg(status) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'h-3 w-3 shrink-0');

    if (status === 'selected') {
      var path = document.createElementNS(ns, 'path');
      path.setAttribute('d', 'M20 6 9 17l-5-5');
      svg.appendChild(path);
      return svg;
    }
    if (status === 'pending') {
      var circleP = document.createElementNS(ns, 'circle');
      circleP.setAttribute('cx', '12');
      circleP.setAttribute('cy', '12');
      circleP.setAttribute('r', '10');
      var polyP = document.createElementNS(ns, 'polyline');
      polyP.setAttribute('points', '12 6 12 12 16 14');
      svg.appendChild(circleP);
      svg.appendChild(polyP);
      return svg;
    }
    if (status === 'sold') {
      var circleS = document.createElementNS(ns, 'circle');
      circleS.setAttribute('cx', '12');
      circleS.setAttribute('cy', '12');
      circleS.setAttribute('r', '10');
      var pathS = document.createElementNS(ns, 'path');
      pathS.setAttribute('d', 'm4.9 4.9 14.2 14.2');
      svg.appendChild(circleS);
      svg.appendChild(pathS);
      return svg;
    }
    return null;
  }

  var initialAgentCode = '';
  try {
    var urlParams = new URLSearchParams(window.location.search);
    var urlRef = (urlParams.get('ref') || urlParams.get('agent') || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
    if (urlRef) {
      sessionStorage.setItem('yoni_ref_code', urlRef);
      initialAgentCode = urlRef;
    } else {
      initialAgentCode = (sessionStorage.getItem('yoni_ref_code') || '').trim();
    }
  } catch (_) {}

  var checkoutState = {
    lottery: lotteries[0] || null,
    step: 'details',
    selectedTickets: [],
    targetQty: 1,
    gridFilter: 'all',
    exactSearch: '',
    digitSuffix: 'all',
    gridPage: 1,
    rangeStart: 1,
    showTicketPicker: true,
    holdSeconds: 600,
    holdInterval: null,
    availabilityInterval: null,
    participantName: '',
    phone: '+251 911 482 910',
    registrationToken: '',
    receiptFile: null,
    receiptPreviewUrl: '',
    senderAccountNumber: '',
    paymentChannel: 'Telebirr',
    transactionRef: '',
    agentCode: initialAgentCode,
    receivingAccounts: boot.receivingAccounts || {
      telebirr: { phone: '0901658287', recipientName: 'ተስፋዬ ጎርፉ' },
      cbe: { accountNumber: '1000697687778', recipientName: 'ተስፋዬ ጎርፉ' },
      abyssinia: { accountNumber: '246611057', recipientName: 'ተስፋዬ ጎርፉ' },
      awash: { accountNumber: '013201651026500', recipientName: 'ተስፋዬ ጎርፉ' },
    },
  };

  var co = t.checkout || {};
  var step1NameInput = document.getElementById('checkout-participant-name');
  var step1PhoneInput = document.getElementById('ethio-phone');
  var step1CountryInput = document.getElementById('checkout-country');
  var senderAccountInput = document.getElementById('sender-account-input');
  var channelButtons = document.querySelectorAll('[data-payment-channel]');

  function syncPaymentChannelUI() {
    channelButtons.forEach(function (btn) {
      var ch = btn.getAttribute('data-payment-channel');
      var active = ch === checkoutState.paymentChannel;
      btn.classList.toggle('border-emerald-500', active);
      btn.classList.toggle('bg-emerald-600', active);
      btn.classList.toggle('text-white', active);
      btn.classList.toggle('border-slate-300', !active);
      btn.classList.toggle('dark:border-zinc-700', !active);
      btn.classList.toggle('bg-white', !active);
      btn.classList.toggle('dark:bg-[#090B0E]', !active);
      btn.classList.toggle('text-slate-700', !active);
      btn.classList.toggle('dark:text-zinc-300', !active);
    });
  }
  channelButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      checkoutState.paymentChannel = btn.getAttribute('data-payment-channel') === 'CBE' ? 'CBE' : 'Telebirr';
      syncPaymentChannelUI();
    });
  });

  if (step1NameInput) {
    step1NameInput.addEventListener('input', function () {
      checkoutState.participantName = step1NameInput.value.trim();
      showCheckoutError('');
    });
  }
  if (step1PhoneInput) {
    step1PhoneInput.addEventListener('input', function () {
      checkoutState.phone = step1PhoneInput.value.trim();
      showCheckoutError('');
    });
  }
  if (senderAccountInput) {
    senderAccountInput.addEventListener('input', function () {
      checkoutState.senderAccountNumber = senderAccountInput.value.trim();
    });
  }

  function getTakenTicketNumberSet(lotteryId) {
    var list = (takenTicketNumsMap && takenTicketNumsMap[lotteryId]) || [];
    var set = {};
    for (var i = 0; i < list.length; i++) {
      var k = parseTicketNumber001To2000(list[i]);
      if (k) set[k] = true;
    }
    return set;
  }

  function getPendingTicketNumberSet(lotteryId) {
    var list = (pendingTicketNumsMap && pendingTicketNumsMap[lotteryId]) || [];
    var set = {};
    for (var i = 0; i < list.length; i++) {
      var k = parseTicketNumber001To2000(list[i]);
      if (k) set[k] = true;
    }
    return set;
  }

  function getLotteryRemainingSlots(lottery) {
    if (!lottery) return 0;
    var cap = Math.min(Number(lottery.totalTickets || maxParticipantsCap), maxParticipantsCap);
    var sold = Number(lottery.ticketsSold || 0);
    return Math.max(0, cap - sold);
  }

  function getMaxAllowedQty(lottery) {
    return Math.max(1, getLotteryRemainingSlots(lottery));
  }

  function computeGridSoldTicketNumbers(lottery, realPaidSet, pendingSet) {
    var cap = Math.min(Math.max(1, Number(lottery.totalTickets || maxParticipantsCap)), maxParticipantsCap);
    var gridTotal = Math.min(cap, TICKET_GRID_MAX);
    var ticketsSold = Math.min(cap, Math.max(0, Number(lottery.ticketsSold || 0)));
    var remainingCap = Math.max(0, cap - ticketsSold);
    var maxSoldInGrid = Math.max(0, gridTotal - Math.min(gridTotal, remainingCap));
    var scaledTarget = Math.min(maxSoldInGrid, Math.round((ticketsSold / cap) * gridTotal));
    var realPaidKeys = Object.keys(realPaidSet);
    var preSoldNeeded = Math.max(0, scaledTarget - realPaidKeys.length);

    var soldSet = {};
    realPaidKeys.forEach(function (k) { soldSet[k] = true; });
    if (preSoldNeeded <= 0) return soldSet;

    var openPool = [];
    for (var i = 1; i <= gridTotal; i++) {
      var label = formatTicketNumber3(i);
      if (!realPaidSet[label] && !pendingSet[label]) {
        openPool.push(label);
      }
    }
    var remLen = openPool.length;
    if (remLen === 0) return soldSet;

    var count = Math.min(remLen, preSoldNeeded);
    var seed = hashString32(lottery.id || 'ethio-car') % remLen;
    for (var j = 0; j < remLen; j++) {
      if (Math.floor(((j + 1) * count) / remLen) > Math.floor((j * count) / remLen)) {
        soldSet[openPool[(seed + j) % remLen]] = true;
      }
    }
    return soldSet;
  }

  function buildTicketGridCatalog() {
    var lottery = checkoutState.lottery;
    if (!lottery) return [];

    var cap = Math.min(Math.max(1, Number(lottery.totalTickets || maxParticipantsCap)), maxParticipantsCap);
    var gridTotal = Math.min(cap, TICKET_GRID_MAX);
    var realPaidSet = getTakenTicketNumberSet(lottery.id);
    var pendingSet = getPendingTicketNumberSet(lottery.id);
    var soldSet = computeGridSoldTicketNumbers(lottery, realPaidSet, pendingSet);

    var selectedSet = {};
    checkoutState.selectedTickets.forEach(function (num) {
      var k = parseTicketNumber001To2000(num);
      if (k) selectedSet[k] = true;
    });

    var catalog = [];
    for (var idx = 1; idx <= gridTotal; idx++) {
      var label = formatTicketNumber3(idx);
      var status = 'available';
      if (pendingSet[label]) {
        status = 'pending';
      } else if (soldSet[label]) {
        status = 'sold';
      } else if (selectedSet[label]) {
        status = 'selected';
      }
      catalog.push({
        index: idx,
        ticketNumber: label,
        combination: label,
        display: label,
        status: status,
      });
    }
    return catalog;
  }

  function renderPoolCapacity() {
    var capEl = document.getElementById('checkout-pool-capacity');
    if (!capEl || !checkoutState.lottery) return;
    var cap = Math.min(Number(checkoutState.lottery.totalTickets || maxParticipantsCap), maxParticipantsCap);
    var sold = Number(checkoutState.lottery.ticketsSold || 0);
    capEl.textContent = sold.toLocaleString('en-US') + ' / ' + cap.toLocaleString('en-US');
  }

  function syncStepperAndFilterUI() {
    var maxQty = getMaxAllowedQty(checkoutState.lottery);
    if (checkoutState.targetQty > maxQty) checkoutState.targetQty = maxQty;
    if (checkoutState.targetQty < 1) checkoutState.targetQty = 1;

    var qtyValEl = document.getElementById('qty-value');
    var minusBtn = document.getElementById('qty-minus-btn');
    var plusBtn = document.getElementById('qty-plus-btn');
    var quickPickLabel = document.getElementById('quick-pick-label');
    var pickerSubtitle = document.getElementById('ticket-picker-subtitle');

    if (qtyValEl) qtyValEl.textContent = String(checkoutState.targetQty);
    if (minusBtn) minusBtn.disabled = checkoutState.targetQty <= 1;
    if (plusBtn) plusBtn.disabled = checkoutState.targetQty >= maxQty;
    if (quickPickLabel) {
      quickPickLabel.textContent = (co.shuffleTickets || 'Shuffle') + ' (' + checkoutState.targetQty + ')';
    }
    if (pickerSubtitle) {
      pickerSubtitle.textContent = (co.selectionProgress || 'Select {max} number ({selected}/{max} selected)')
        .replace(/\{max\}/g, String(checkoutState.targetQty))
        .replace(/\{selected\}/g, String(checkoutState.selectedTickets.length));
    }
    var selectedCountEl = document.getElementById('step1-selected-count');
    if (selectedCountEl) selectedCountEl.textContent = String(checkoutState.selectedTickets.length);

    var allFilterBtn = document.getElementById('grid-filter-all');
    var availFilterBtn = document.getElementById('grid-filter-avail');
    if (allFilterBtn) {
      var isAll = checkoutState.gridFilter === 'all';
      allFilterBtn.className =
        'rounded-md px-2.5 py-2 font-medium transition-colors cursor-pointer ' +
        (isAll
          ? 'bg-slate-900 text-white dark:bg-zinc-800 dark:text-white'
          : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white');
    }
    if (availFilterBtn) {
      var isAvail = checkoutState.gridFilter === 'available';
      availFilterBtn.className =
        'rounded-md px-2.5 py-2 font-medium transition-colors cursor-pointer ' +
        (isAvail
          ? 'bg-emerald-600 text-white'
          : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white');
    }

    var shouldShowPicker = checkoutState.showTicketPicker;
    if (ticketPickerPanel) {
      ticketPickerPanel.classList.toggle('hidden', !shouldShowPicker);
    }
    if (togglePickerBtn) {
      togglePickerBtn.classList.toggle('hidden', checkoutState.selectedTickets.length === 0);
      togglePickerBtn.textContent = shouldShowPicker
        ? co.hideTicketGrid || 'Done Selecting Tickets'
        : co.pickOrEditTickets || 'Select / Change Tickets';
    }
  }

  function handleToggleGridTicket(item) {
    if (!item || !checkoutState.lottery) return;
    if (item.status === 'pending') {
      showCheckoutError(co.pendingTicketErr || 'This ticket is currently pending payment and cannot be selected.');
      return;
    }
    if (item.status === 'sold') {
      showCheckoutError(co.soldTicketErr || 'This ticket is already sold and cannot be selected.');
      return;
    }
    showCheckoutError('');
    var idx = checkoutState.selectedTickets.indexOf(item.combination);
    if (idx !== -1) {
      checkoutState.selectedTickets.splice(idx, 1);
      renderTicketGridAndSummary();
      return;
    }
    var remaining = getLotteryRemainingSlots(checkoutState.lottery);
    if (checkoutState.selectedTickets.length + 1 > remaining) {
      showCheckoutError(co.capReachedErr || 'Maximum participant capacity (2,000) reached for this lottery.');
      return;
    }
    checkoutState.selectedTickets.push(item.combination);
    if (checkoutState.selectedTickets.length > checkoutState.targetQty) {
      checkoutState.targetQty = checkoutState.selectedTickets.length;
    }
    renderTicketGridAndSummary();
  }

  function setGridPage(page) {
    var totalPages = Math.max(1, Math.ceil(buildTicketGridCatalog().length / GRID_PAGE_SIZE));
    checkoutState.gridPage = Math.max(1, Math.min(totalPages, Math.floor(Number(page) || 1)));
    var firstTicketIndex = (checkoutState.gridPage - 1) * GRID_PAGE_SIZE + 1;
    checkoutState.rangeStart = Math.floor((firstTicketIndex - 1) / RANGE_SIZE) * RANGE_SIZE + 1;
  }

  function renderTicketGrid(catalog) {
    var gridContainer = document.getElementById('ticket-grid-container');
    var gridEmptyEl = document.getElementById('ticket-grid-empty');
    var rangeTabsEl = document.getElementById('ticket-range-tabs');
    var pageInfoEl = document.getElementById('grid-page-info');
    var prevBtn = document.getElementById('grid-prev-btn');
    var nextBtn = document.getElementById('grid-next-btn');
    if (!gridContainer) return [];

    var totalPages = Math.max(1, Math.ceil(catalog.length / GRID_PAGE_SIZE));
    checkoutState.gridPage = Math.max(1, Math.min(totalPages, checkoutState.gridPage));
    var pageStartIndex = (checkoutState.gridPage - 1) * GRID_PAGE_SIZE + 1;
    var pageEndIndex = Math.min(catalog.length, checkoutState.gridPage * GRID_PAGE_SIZE);
    checkoutState.rangeStart = Math.floor((pageStartIndex - 1) / RANGE_SIZE) * RANGE_SIZE + 1;
    var selectedRangeEnd = Math.min(catalog.length, checkoutState.rangeStart + RANGE_SIZE - 1);
    var exactClean = String(checkoutState.exactSearch || '').trim().replace(/^#/, '');
    var exactDigits = exactClean.replace(/^0+/, '') || (exactClean === '0' ? '0' : '');
    var filtered = catalog.filter(function (item) {
      if (item.index < checkoutState.rangeStart || item.index > selectedRangeEnd) {
        return false;
      }
      if (checkoutState.gridFilter === 'available' && item.status !== 'available' && item.status !== 'selected') {
        return false;
      }
      if (checkoutState.digitSuffix !== 'all') {
        if (String(item.index).slice(-1) !== checkoutState.digitSuffix) return false;
      }
      if (exactClean) {
        var idxStr = String(item.index);
        if (item.ticketNumber.indexOf(exactClean) === -1 && idxStr.indexOf(exactDigits) === -1) {
          return false;
        }
      }
      return true;
    });
    var paged = filtered.filter(function (item) {
      return item.index >= pageStartIndex && item.index <= pageEndIndex;
    });

    if (gridEmptyEl) {
      var hasMatches = paged.length > 0;
      gridEmptyEl.classList.toggle('hidden', hasMatches);
      gridEmptyEl.style.display = hasMatches ? 'none' : 'flex';
      if (!hasMatches) {
        gridEmptyEl.textContent = co.noTicketsMatchFilter || 'No tickets match this filter.';
      }
    }

    if (rangeTabsEl) {
      while (rangeTabsEl.firstChild) {
        rangeTabsEl.removeChild(rangeTabsEl.firstChild);
      }
      var rangeLabel = document.createElement('span');
      rangeLabel.className = 'mr-1 text-xs font-semibold text-zinc-400';
      rangeLabel.textContent = (co.ticketRangeLabel || 'Range') + ':';
      rangeTabsEl.appendChild(rangeLabel);
      var rangeCount = Math.ceil(catalog.length / RANGE_SIZE);
      for (var rangeIndex = 0; rangeIndex < rangeCount; rangeIndex++) {
        (function (idx) {
          var rangeStart = idx * RANGE_SIZE + 1;
          var rangeEnd = Math.min(catalog.length, (idx + 1) * RANGE_SIZE);
          var isActive = checkoutState.rangeStart === rangeStart;
          var rangeButton = document.createElement('button');
          rangeButton.type = 'button';
          rangeButton.setAttribute('aria-pressed', isActive ? 'true' : 'false');
          rangeButton.className =
            'rounded-lg border px-3 py-2 font-mono-tabular text-[11px] font-semibold transition-colors cursor-pointer ' +
            (isActive
              ? 'border-[#10b981] bg-[#10b981]/10 text-[#6ee7b7]'
              : 'border-[#3f3f46] bg-[#18181b] text-zinc-300 hover:border-[#10b981] hover:text-[#6ee7b7]');
          rangeButton.textContent = formatTicketNumber3(rangeStart) + '-' + formatTicketNumber3(rangeEnd);
          rangeButton.addEventListener('click', function () {
            setGridPage(Math.floor((rangeStart - 1) / GRID_PAGE_SIZE) + 1);
            renderTicketGridAndSummary();
          });
          rangeTabsEl.appendChild(rangeButton);
        })(rangeIndex);
      }
    }

    while (gridContainer.firstChild) {
      gridContainer.removeChild(gridContainer.firstChild);
    }

    paged.forEach(function (item) {
      var isSelected = item.status === 'selected';
      var isPending = item.status === 'pending';
      var isSold = item.status === 'sold';
      var isBlocked = isPending || isSold;

      var tileClasses = isSelected
        ? 'border-[#10b981] bg-[#10b981] text-white shadow-[0_0_18px_rgba(16,185,129,0.45)] cursor-pointer'
        : isPending
        ? 'border-[#a16207] bg-[#2b2109] text-[#facc15] cursor-not-allowed'
        : isSold
        ? 'border-[#7f1d1d] bg-[#2a1215] text-[#b45353] cursor-not-allowed'
        : 'border-[#3f3f46] bg-[#1e1e24] text-white hover:border-[#10b981] hover:bg-[#25252c] cursor-pointer';

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.disabled = isBlocked;
      btn.setAttribute('aria-disabled', isBlocked ? 'true' : 'false');
      btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
      btn.title = isPending
        ? co.pendingTicketErr || 'Pending payment'
        : isSold
        ? co.soldTicketErr || 'Already sold'
        : '#' + item.ticketNumber;
      btn.setAttribute('data-ticket-number', item.ticketNumber);
      btn.className =
        'relative w-full min-w-0 min-h-[38px] rounded-md border px-0.5 py-1 text-center transition-colors flex items-center justify-center ' +
        tileClasses;

      var numSpan = document.createElement('span');
      numSpan.className = 'font-mono-tabular text-[10px] sm:text-xs font-bold' + (isSold ? ' line-through' : '');
      numSpan.textContent = item.ticketNumber;
      btn.appendChild(numSpan);

      if (isPending) {
        var clockIcon = createGridStatusSvg(item.status);
        if (clockIcon) {
          clockIcon.setAttribute('class', 'absolute bottom-1 right-1 h-3 w-3 text-[#facc15]');
          btn.appendChild(clockIcon);
        }
      }

      btn.addEventListener('click', function () {
        handleToggleGridTicket(item);
      });
      gridContainer.appendChild(btn);
    });

    if (pageInfoEl) {
      pageInfoEl.textContent = (co.pageRangeStatus || 'Page {page} of {totalPages} · {start}-{end}')
        .replace(/\{page\}/g, String(checkoutState.gridPage))
        .replace(/\{totalPages\}/g, String(totalPages))
        .replace(/\{start\}/g, formatTicketNumber3(pageStartIndex))
        .replace(/\{end\}/g, formatTicketNumber3(pageEndIndex));
    }
    if (prevBtn) prevBtn.disabled = checkoutState.gridPage <= 1;
    if (nextBtn) nextBtn.disabled = checkoutState.gridPage >= totalPages;

    return filtered;
  }

  function renderTicketGridAndSummary() {
    syncStepperAndFilterUI();
    var catalog = buildTicketGridCatalog();
    renderTicketGrid(catalog);
    renderSelectionSummary(catalog);
  }

  async function refreshReceivingAccounts() {
    try {
      var res = await fetch('/api/telebirr/config');
      if (!res.ok) return;
      var data = await res.json();
      if (data && data.receivingAccounts) {
        checkoutState.receivingAccounts = data.receivingAccounts;
        var tbPhoneEl = document.getElementById('receive-telebirr-phone');
        var tbNameEl = document.getElementById('receive-telebirr-name');
        var bankAccountElements = [
          ['cbe', 'receive-cbe-account', 'receive-cbe-name'],
          ['abyssinia', 'receive-abyssinia-account', 'receive-abyssinia-name'],
          ['awash', 'receive-awash-account', 'receive-awash-name'],
        ];
        if (tbPhoneEl && data.receivingAccounts.telebirr) {
          tbPhoneEl.textContent = data.receivingAccounts.telebirr.phone || '';
        }
        if (tbNameEl && data.receivingAccounts.telebirr) {
          tbNameEl.textContent = data.receivingAccounts.telebirr.recipientName || '';
        }
        bankAccountElements.forEach(function (entry) {
          var account = data.receivingAccounts[entry[0]];
          var numberElement = document.getElementById(entry[1]);
          var nameElement = document.getElementById(entry[2]);
          if (!account) return;
          if (numberElement) numberElement.textContent = account.accountNumber || '';
          if (nameElement) nameElement.textContent = account.recipientName || '';
        });
      }
    } catch (_) {}
  }

  async function refreshLotteryAvailability(lotteryId) {
    if (!lotteryId) return;
    try {
      var res = await fetch('/api/lotteries/' + encodeURIComponent(lotteryId) + '/availability', {
        cache: 'no-store',
        credentials: 'same-origin',
      });
      if (!res.ok) return;
      var data = await res.json();
      takenMap[lotteryId] = Array.isArray(data.takenCombinations) ? data.takenCombinations : [];
      pendingMap[lotteryId] = Array.isArray(data.pendingCombinations) ? data.pendingCombinations : [];
      takenTicketNumsMap[lotteryId] = Array.isArray(data.takenTicketNumbers) ? data.takenTicketNumbers : [];
      pendingTicketNumsMap[lotteryId] = Array.isArray(data.pendingTicketNumbers) ? data.pendingTicketNumbers : [];
      if (checkoutState.lottery && checkoutState.lottery.id === lotteryId) {
        checkoutState.lottery.ticketsSold = Number(data.ticketsSold || checkoutState.lottery.ticketsSold);
        checkoutState.lottery.totalTickets = Number(data.totalTickets || checkoutState.lottery.totalTickets);
        var realPaidSet = getTakenTicketNumberSet(lotteryId);
        var pendingSet = getPendingTicketNumberSet(lotteryId);
        var soldSet = computeGridSoldTicketNumbers(checkoutState.lottery, realPaidSet, pendingSet);
        if (checkoutState.step === 'details') {
          checkoutState.selectedTickets = checkoutState.selectedTickets.filter(function (c) {
            var k = parseTicketNumber001To2000(c);
            return k && !soldSet[k] && !pendingSet[k];
          });
        }
        renderPoolCapacity();
        renderTicketGridAndSummary();
      }
    } catch (_) {}
  }

  function showCheckoutError(msg) {
    if (!errorBox) return;
    if (!msg) {
      errorBox.classList.add('hidden');
      errorBox.textContent = '';
    } else {
      errorBox.textContent = msg;
      errorBox.classList.remove('hidden');
    }
  }

  function updateHeaderSubtitle() {
    var sub = document.getElementById('checkout-subtitle');
    var nameEl = document.getElementById('step1-lottery-name');
    if (!checkoutState.lottery) return;
    if (sub) {
      sub.textContent =
        checkoutState.lottery.name +
        ' · ' +
        formatCurrency(checkoutState.lottery.ticketPriceEtb) +
        ' ' +
        (co.perTicket || 'per ticket');
    }
    if (nameEl) {
      nameEl.textContent = checkoutState.lottery.name;
    }
  }

  function clearAttachedReceipt() {
    if (checkoutState.receiptPreviewUrl) {
      try { URL.revokeObjectURL(checkoutState.receiptPreviewUrl); } catch (_) {}
    }
    checkoutState.receiptFile = null;
    checkoutState.receiptPreviewUrl = '';
    var dropzone = document.getElementById('receipt-dropzone');
    var previewCard = document.getElementById('receipt-preview-card');
    var previewImg = document.getElementById('receipt-preview-img');
    if (dropzone) dropzone.classList.remove('hidden');
    if (previewCard) previewCard.classList.add('hidden');
    if (previewImg) previewImg.src = '';
  }

  function attachReceiptFile(file) {
    if (!file) return;
    var nameLower = (file.name || '').toLowerCase();
    var validMime =
      file.type === 'image/png' ||
      file.type === 'image/jpeg' ||
      nameLower.endsWith('.png') ||
      nameLower.endsWith('.jpg') ||
      nameLower.endsWith('.jpeg');
    if (!validMime) {
      showCheckoutError(co.receiptInvalidTypeErr || 'Only PNG or JPG/JPEG receipt images are accepted.');
      return;
    }
    if (file.size <= 0 || file.size > MAX_RECEIPT_BYTES) {
      showCheckoutError(co.receiptTooLargeErr || 'Receipt image must be 10MB or smaller.');
      return;
    }
    showCheckoutError('');
    if (checkoutState.receiptPreviewUrl) {
      try { URL.revokeObjectURL(checkoutState.receiptPreviewUrl); } catch (_) {}
    }
    checkoutState.receiptFile = file;
    checkoutState.receiptPreviewUrl = URL.createObjectURL(file);

    var dropzone = document.getElementById('receipt-dropzone');
    var previewCard = document.getElementById('receipt-preview-card');
    var previewImg = document.getElementById('receipt-preview-img');
    var nameEl = document.getElementById('receipt-file-name');
    var sizeEl = document.getElementById('receipt-file-size');

    if (previewImg) previewImg.src = checkoutState.receiptPreviewUrl;
    if (nameEl) nameEl.textContent = file.name;
    if (sizeEl) sizeEl.textContent = formatFileSize(file.size);
    if (dropzone) dropzone.classList.add('hidden');
    if (previewCard) previewCard.classList.remove('hidden');
  }

  function renderStep2Brief() {
    if (!checkoutState.lottery) return;
    var catalog = buildTicketGridCatalog();
    var ticketNumByCombo = {};
    catalog.forEach(function (item) {
      ticketNumByCombo[item.combination] = item.ticketNumber;
    });
    var chosenNums = checkoutState.selectedTickets.map(function (c) {
      return ticketNumByCombo[c] || formatComboDisplay(c);
    });
    var qty = checkoutState.selectedTickets.length;
    var total = qty * checkoutState.lottery.ticketPriceEtb;

    var briefEl = document.getElementById('step2-order-brief');
    var totalEl = document.getElementById('step2-total-payable');
    if (briefEl) {
      briefEl.textContent =
        checkoutState.lottery.name +
        ' · ' +
        qty +
        ' ' +
        (co.summaryTicketsCount || 'Selected Tickets').toLowerCase() +
        ' (' +
        chosenNums.join(', ') +
        ')';
    }
    if (totalEl) {
      totalEl.textContent = formatCurrency(total);
    }
  }

  function setStep(nextStep) {
    checkoutState.step = nextStep;
    showCheckoutError('');
    Object.keys(stepPanels).forEach(function (k) {
      if (stepPanels[k]) stepPanels[k].classList.toggle('hidden', k !== nextStep);
    });
    if (vehicleBar) vehicleBar.classList.toggle('hidden', nextStep !== 'details');

    var order = ['details', 'payment', 'confirmed'];
    var activeIdx = order.indexOf(nextStep);
    if (stepCounterEl) {
      var tpl = co.stepOfLabel || 'Step {step} of 3';
      stepCounterEl.textContent = tpl.replace('{step}', String(activeIdx + 1));
    }

    document.querySelectorAll('.step-pill').forEach(function (pill) {
      var pName = pill.getAttribute('data-step-pill');
      var idx = order.indexOf(pName);
      var isCurrent = pName === nextStep;
      var isDone = idx < activeIdx || nextStep === 'confirmed';
      pill.className =
        'step-pill py-2 px-2 rounded-md text-center font-medium whitespace-nowrap truncate ' +
        (isCurrent
          ? 'bg-emerald-600 text-white'
          : isDone
          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
          : 'text-slate-500 dark:text-zinc-500');
    });

    if (checkoutState.holdInterval) {
      clearInterval(checkoutState.holdInterval);
      checkoutState.holdInterval = null;
    }
    if (nextStep !== 'confirmed') {
      if (nextStep === 'details') {
        renderPoolCapacity();
        renderTicketGridAndSummary();
        if (checkoutState.lottery) refreshLotteryAvailability(checkoutState.lottery.id);
      }
      if (nextStep === 'payment') {
        renderStep2Brief();
      }
      checkoutState.holdInterval = setInterval(function () {
        if (checkoutState.holdSeconds > 0) checkoutState.holdSeconds -= 1;
        var el = document.getElementById('checkout-hold-timer');
        if (el) {
          var m = Math.floor(checkoutState.holdSeconds / 60);
          var s = checkoutState.holdSeconds % 60;
          el.textContent = String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
        }
      }, 1000);
    }
  }

  function renderSelectionSummary(catalog) {
    if (!checkoutState.lottery) return;
    var itemsCatalog = Array.isArray(catalog) ? catalog : buildTicketGridCatalog();
    var ticketNumByCombo = {};
    itemsCatalog.forEach(function (item) {
      ticketNumByCombo[item.combination] = item.ticketNumber;
    });

    var qty = checkoutState.selectedTickets.length;
    var total = qty * checkoutState.lottery.ticketPriceEtb;

    var countEl = document.getElementById('reserved-count');
    if (countEl) countEl.textContent = String(qty);

    var pillsEl = document.getElementById('reserved-list-pills');
    if (pillsEl) {
      while (pillsEl.firstChild) {
        pillsEl.removeChild(pillsEl.firstChild);
      }
      if (qty === 0) {
        var emptySpan = document.createElement('span');
        emptySpan.className = 'text-slate-500 dark:text-zinc-400 font-normal';
        emptySpan.textContent = co.noneSelected || 'None selected';
        pillsEl.appendChild(emptySpan);
      } else {
        checkoutState.selectedTickets.forEach(function (ticketNum) {
          var pill = document.createElement('span');
          pill.className =
            'inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300';
          var labelSpan = document.createElement('span');
          labelSpan.textContent = '#' + ticketNum;
          var removeBtn = document.createElement('button');
          removeBtn.type = 'button';
          removeBtn.setAttribute('aria-label', 'Remove ' + ticketNum);
          removeBtn.className = 'hover:text-red-500 cursor-pointer leading-none ml-0.5';
          removeBtn.textContent = '×';
          removeBtn.addEventListener('click', function () {
            checkoutState.selectedTickets = checkoutState.selectedTickets.filter(function (c) {
              return c !== ticketNum;
            });
            showCheckoutError('');
            renderTicketGridAndSummary();
          });
          pill.appendChild(labelSpan);
          pill.appendChild(removeBtn);
          pillsEl.appendChild(pill);
        });
      }
    }
    var step1TotalEl = document.getElementById('step1-total-price');
    if (step1TotalEl) step1TotalEl.textContent = formatCurrency(total);
  }

  function setupTelegramContactHelper() {
    var shareBtn = document.getElementById('telegram-share-phone-btn');
    var noticeEl = document.getElementById('telegram-phone-notice');
    if (step1PhoneInput && step1PhoneInput.readOnly) {
      if (shareBtn) shareBtn.classList.add('hidden');
      return;
    }
    var tg = window.Telegram && window.Telegram.WebApp;
    if (!shareBtn || !tg || typeof tg.requestContact !== 'function') return;
    shareBtn.classList.remove('hidden');

    if (shareBtn.getAttribute('data-bound') === '1') return;
    shareBtn.setAttribute('data-bound', '1');
    shareBtn.addEventListener('click', function () {
      var extractPhone = function (payload) {
        if (!payload || typeof payload !== 'object') return '';
        var raw =
          (payload.contact && payload.contact.phone_number) ||
          (payload.responseUnsafe && payload.responseUnsafe.contact && payload.responseUnsafe.contact.phone_number) ||
          payload.phone_number ||
          '';
        return typeof raw === 'string' ? raw.trim() : '';
      };
      var applySharedPhone = function (phone) {
        if (!phone) return;
        var norm = phone.charAt(0) === '+' ? phone : '+' + phone;
        checkoutState.phone = norm;
        if (step1PhoneInput) step1PhoneInput.value = norm;
        if (noticeEl) {
          noticeEl.textContent = co.telegramSharedOk || 'Phone number filled from Telegram.';
          noticeEl.classList.remove('hidden');
        }
      };
      var onEv = function (ev) {
        applySharedPhone(extractPhone(ev));
        if (typeof tg.offEvent === 'function') tg.offEvent('contactRequested', onEv);
      };
      if (typeof tg.onEvent === 'function') tg.onEvent('contactRequested', onEv);
      try {
        tg.requestContact(function (ok, ev) {
          if (ok) applySharedPhone(extractPhone(ev));
        });
      } catch (_) {}
    });
  }

  var pendingCheckoutLotteryId = null;
  var pendingCheckoutStorageKey = 'customer-pending-checkout-lottery';

  function openCheckout(lotteryId) {
    if (!modal || lotteries.length === 0) return;
    var cust = customerSessionState && customerSessionState.authenticated ? customerSessionState.customer : null;
    if (!cust) {
      pendingCheckoutLotteryId = lotteryId || (lotteries[0] && lotteries[0].id) || null;
      openAuthModal('login', (ca && ca.authRequiredNotice) || 'Please login or register to select and buy tickets.');
      return;
    }
    var found =
      lotteries.find(function (l) {
        return l.id === lotteryId;
      }) || lotteries[0];
    checkoutState.lottery = found;
    checkoutState.selectedTickets = [];
    checkoutState.targetQty = 1;
    checkoutState.gridFilter = 'all';
    checkoutState.exactSearch = '';
    checkoutState.digitSuffix = 'all';
    checkoutState.gridPage = 1;
    checkoutState.rangeStart = 1;
    checkoutState.showTicketPicker = true;
    checkoutState.holdSeconds = 600;
    checkoutState.registrationToken = '';
    checkoutState.paymentChannel = 'Telebirr';
    checkoutState.transactionRef = '';
    var exactSearchEl = document.getElementById('ticket-exact-search');
    if (exactSearchEl) exactSearchEl.value = '';
    var ticketSearchClearEl = document.getElementById('ticket-search-clear');
    if (ticketSearchClearEl) ticketSearchClearEl.classList.add('hidden');
    var suffixFilterEl = document.getElementById('ticket-suffix-filter');
    if (suffixFilterEl) suffixFilterEl.value = 'all';
    checkoutState.participantName = cust.participantName || '';
    checkoutState.phone = cust.phoneNumber || '';
    if (step1CountryInput) step1CountryInput.value = cust.country || 'Ethiopia';
    checkoutState.senderAccountNumber = '';
    clearAttachedReceipt();
    if (step1NameInput) step1NameInput.value = checkoutState.participantName;
    if (step1PhoneInput) {
      step1PhoneInput.value = checkoutState.phone;
      step1PhoneInput.readOnly = true;
      step1PhoneInput.classList.add('opacity-80', 'cursor-not-allowed', 'bg-slate-100', 'dark:bg-zinc-900');
    }
    var lockedHint = document.getElementById('checkout-phone-locked-hint');
    if (lockedHint) lockedHint.classList.remove('hidden');
    syncPaymentChannelUI();
    var autoFillBadge = document.getElementById('checkout-autofill-badge');
    if (autoFillBadge) {
      autoFillBadge.classList.remove('hidden');
    }
    if (senderAccountInput) senderAccountInput.value = '';
    if (lotterySelect) lotterySelect.value = found.id;
    refreshReceivingAccounts();
    if (checkoutState.availabilityInterval) {
      clearInterval(checkoutState.availabilityInterval);
      checkoutState.availabilityInterval = null;
    }
    refreshLotteryAvailability(found.id);
    checkoutState.availabilityInterval = window.setInterval(function () {
      if (modal && !modal.classList.contains('hidden') && checkoutState.lottery) {
        refreshLotteryAvailability(checkoutState.lottery.id);
      }
    }, 30000);
    setupTelegramContactHelper();

    updateHeaderSubtitle();
    setStep('details');
    modal.classList.remove('hidden');
  }

  function closeCheckout() {
    if (!modal) return;
    modal.classList.add('hidden');
    clearAttachedReceipt();
    if (checkoutState.holdInterval) {
      clearInterval(checkoutState.holdInterval);
      checkoutState.holdInterval = null;
    }
    if (checkoutState.availabilityInterval) {
      clearInterval(checkoutState.availabilityInterval);
      checkoutState.availabilityInterval = null;
    }
  }

  document.querySelectorAll('[data-open-checkout]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = btn.getAttribute('data-open-checkout');
      openCheckout(id);
      if (mobileDrawer && !mobileDrawer.classList.contains('hidden') && mobileMenuBtn) {
        mobileMenuBtn.click();
      }
    });
  });

  var referralModal = document.getElementById('referral-modal');
  var referralCodeInput = document.getElementById('referral-code-share-input');
  var referralLinkOutput = document.getElementById('referral-link-output');
  var referralModalStatus = document.getElementById('referral-modal-status');
  var referralLabels = t.referrals || {};

  function getReferralCode() {
    return referralCodeInput
      ? referralCodeInput.value.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32)
      : '';
  }

  function updateReferralLink() {
    if (!referralLinkOutput) return;
    var code = getReferralCode();
    if (!code) {
      referralLinkOutput.value = '';
      return;
    }
    var link = new URL('/', window.location.origin);
    link.searchParams.set('lang', lang);
    link.searchParams.set('ref', code);
    referralLinkOutput.value = link.toString();
  }

  function closeReferralModal() {
    if (referralModal) referralModal.classList.add('hidden');
  }

  document.querySelectorAll('[data-open-referral-modal]').forEach(function (button) {
    button.addEventListener('click', function () {
      if (!referralModal) return;
      if (referralCodeInput) {
        referralCodeInput.value = initialAgentCode || checkoutState.agentCode || '';
      }
      if (referralModalStatus) referralModalStatus.textContent = '';
      updateReferralLink();
      referralModal.classList.remove('hidden');
      if (referralCodeInput) referralCodeInput.focus();
    });
  });

  document.querySelectorAll('[data-close-referral-modal]').forEach(function (button) {
    button.addEventListener('click', closeReferralModal);
  });

  if (referralCodeInput) {
    referralCodeInput.addEventListener('input', function () {
      referralCodeInput.value = referralCodeInput.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
      updateReferralLink();
      if (referralModalStatus) referralModalStatus.textContent = '';
    });
  }

  var copyReferralLinkButton = document.getElementById('copy-referral-link-btn');
  if (copyReferralLinkButton) {
    copyReferralLinkButton.addEventListener('click', function () {
      updateReferralLink();
      if (!referralLinkOutput || !referralLinkOutput.value) {
        if (referralModalStatus) referralModalStatus.textContent = referralLabels.codeRequired || 'Enter a referral or agent code first.';
        return;
      }
      function copied() {
        if (referralModalStatus) referralModalStatus.textContent = referralLabels.linkCopied || 'Referral link copied.';
      }
      function copyFailed() {
        if (referralModalStatus) referralModalStatus.textContent = referralLabels.copyFailed || 'Could not copy the referral link. Please copy it manually.';
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(referralLinkOutput.value).then(copied).catch(copyFailed);
      } else {
        referralLinkOutput.focus();
        referralLinkOutput.select();
        if (document.execCommand('copy')) copied();
        else copyFailed();
      }
    });
  }

  var joinWithReferralButton = document.getElementById('join-with-referral-btn');
  if (joinWithReferralButton) {
    joinWithReferralButton.addEventListener('click', function () {
      var code = getReferralCode();
      if (!code) {
        if (referralModalStatus) referralModalStatus.textContent = referralLabels.codeRequired || 'Enter a referral or agent code first.';
        return;
      }
      initialAgentCode = code;
      checkoutState.agentCode = code;
      try {
        sessionStorage.setItem('yoni_ref_code', code);
      } catch (_) {}
      closeReferralModal();
      openCheckout(lotteries[0] && lotteries[0].id);
    });
  }

  if (closeCheckoutBtn) closeCheckoutBtn.addEventListener('click', closeCheckout);
  var closeTicketPickerBtn = document.getElementById('close-ticket-picker-btn');
  if (closeTicketPickerBtn) {
    closeTicketPickerBtn.addEventListener('click', function () {
      closeCheckout();
    });
  }
  if (togglePickerBtn) {
    togglePickerBtn.addEventListener('click', function () {
      checkoutState.showTicketPicker = !checkoutState.showTicketPicker;
      syncStepperAndFilterUI();
    });
  }
  if (lotterySelect) {
    lotterySelect.addEventListener('change', function () {
      var found = lotteries.find(function (l) {
        return l.id === lotterySelect.value;
      });
      if (found) {
        checkoutState.lottery = found;
        checkoutState.selectedTickets = [];
        checkoutState.targetQty = 1;
        checkoutState.gridPage = 1;
        checkoutState.rangeStart = 1;
        checkoutState.showTicketPicker = true;
        updateHeaderSubtitle();
        refreshLotteryAvailability(found.id);
        if (checkoutState.step === 'details') {
          renderPoolCapacity();
          renderTicketGridAndSummary();
        }
        if (checkoutState.step === 'payment') renderStep2Brief();
      }
    });
  }

  // Step 1 Ticket Controls (Quantity Stepper, Quick Pick, Filter & Pagination)
  var qtyMinusBtn = document.getElementById('qty-minus-btn');
  var qtyPlusBtn = document.getElementById('qty-plus-btn');
  var quickPickBtn = document.getElementById('quick-pick-btn');
  var randomTicketBtn = document.getElementById('random-ticket-btn');
  var gridFilterAllBtn = document.getElementById('grid-filter-all');
  var gridFilterAvailBtn = document.getElementById('grid-filter-avail');
  var gridPrevBtn = document.getElementById('grid-prev-btn');
  var gridNextBtn = document.getElementById('grid-next-btn');

  function adjustTicketQty(delta) {
    if (!checkoutState.lottery) return;
    showCheckoutError('');
    var remaining = getLotteryRemainingSlots(checkoutState.lottery);
    if (remaining <= 0) {
      showCheckoutError(co.capReachedErr || 'Maximum participant capacity (2,000) reached for this lottery.');
      return;
    }
    var maxQty = getMaxAllowedQty(checkoutState.lottery);
    var nextQty = Math.max(1, Math.min(maxQty, checkoutState.targetQty + delta));
    checkoutState.targetQty = nextQty;
    if (checkoutState.selectedTickets.length > nextQty) {
      checkoutState.selectedTickets = checkoutState.selectedTickets.slice(0, nextQty);
    }
    renderTicketGridAndSummary();
  }

  if (qtyMinusBtn) qtyMinusBtn.addEventListener('click', function () { adjustTicketQty(-1); });
  if (qtyPlusBtn) qtyPlusBtn.addEventListener('click', function () { adjustTicketQty(1); });

  document.querySelectorAll('[data-voice-guide]').forEach(function (button) {
    button.addEventListener('click', function (event) {
      event.preventDefault();
      event.stopPropagation();
      speakCustomerGuide(button.getAttribute('data-voice-guide') || 'choose');
    });
  });

  if (quickPickBtn) {
    quickPickBtn.addEventListener('click', function () {
      if (!checkoutState.lottery) return;
      showCheckoutError('');
      var remaining = getLotteryRemainingSlots(checkoutState.lottery);
      if (remaining <= 0) {
        showCheckoutError(co.capReachedErr || 'Maximum participant capacity (2,000) reached for this lottery.');
        return;
      }
      var catalog = buildTicketGridCatalog();
      var maxQty = getMaxAllowedQty(checkoutState.lottery);
      var desiredQty = Math.max(1, Math.min(checkoutState.targetQty, maxQty));
      var needed = desiredQty;
      var candidatePool = catalog.filter(function (item) {
        return item.status === 'available';
      });

      if (candidatePool.length < needed) {
        showCheckoutError(co.notEnoughAvailableErr || 'Not enough available tickets remain for that quantity.');
        return;
      }

      var poolCopy = candidatePool.slice();
      for (var i = poolCopy.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = poolCopy[i];
        poolCopy[i] = poolCopy[j];
        poolCopy[j] = tmp;
      }

      var chosen = poolCopy.slice(0, needed).map(function (item) {
        return item.combination;
      });
      checkoutState.selectedTickets = chosen;

      var firstChosen = chosen[0] || checkoutState.selectedTickets[0];
      if (firstChosen) {
        setGridPage(Math.ceil(Number(firstChosen) / GRID_PAGE_SIZE));
      }
      renderTicketGridAndSummary();
      if (firstChosen) {
        window.setTimeout(function () {
          var gridContainerEl = document.getElementById('ticket-grid-container');
          var luckyBtn = gridContainerEl && gridContainerEl.querySelector(
            '[data-ticket-number="' + String(firstChosen).replace(/^#/, '') + '"]'
          );
          if (luckyBtn) {
            luckyBtn.classList.add('ring-4', 'ring-amber-400', 'ring-offset-2');
            luckyBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }, 80);
      }
    });
  }

  if (randomTicketBtn) {
    randomTicketBtn.addEventListener('click', function () {
      if (!checkoutState.lottery) return;
      showCheckoutError('');
      var remaining = getLotteryRemainingSlots(checkoutState.lottery);
      if (checkoutState.selectedTickets.length >= remaining) {
        showCheckoutError(co.capReachedErr || 'Maximum participant capacity (2,000) reached for this lottery.');
        return;
      }
      var candidates = buildTicketGridCatalog().filter(function (item) {
        return item.status === 'available';
      });
      if (candidates.length === 0) {
        showCheckoutError(co.notEnoughAvailableErr || 'No available tickets remain.');
        return;
      }
      var chosen = candidates[Math.floor(Math.random() * candidates.length)];
      checkoutState.selectedTickets.push(chosen.combination);
      checkoutState.targetQty = Math.max(checkoutState.targetQty, checkoutState.selectedTickets.length);
      setGridPage(Math.ceil(chosen.index / GRID_PAGE_SIZE));
      renderTicketGridAndSummary();
      window.setTimeout(function () {
        var gridContainerEl = document.getElementById('ticket-grid-container');
        var chosenBtn = gridContainerEl && gridContainerEl.querySelector(
          '[data-ticket-number="' + chosen.ticketNumber + '"]'
        );
        if (chosenBtn) {
          chosenBtn.classList.add('ring-4', 'ring-amber-400', 'ring-offset-2');
          chosenBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 80);
    });
  }

  if (gridFilterAllBtn) {
    gridFilterAllBtn.addEventListener('click', function () {
      checkoutState.gridFilter = 'all';
      setGridPage(Math.floor((checkoutState.rangeStart - 1) / GRID_PAGE_SIZE) + 1);
      renderTicketGridAndSummary();
    });
  }
  if (gridFilterAvailBtn) {
    gridFilterAvailBtn.addEventListener('click', function () {
      checkoutState.gridFilter = 'available';
      setGridPage(Math.floor((checkoutState.rangeStart - 1) / GRID_PAGE_SIZE) + 1);
      renderTicketGridAndSummary();
    });
  }
  if (gridPrevBtn) {
    gridPrevBtn.addEventListener('click', function () {
      setGridPage(checkoutState.gridPage - 1);
      renderTicketGridAndSummary();
    });
  }
  if (gridNextBtn) {
    gridNextBtn.addEventListener('click', function () {
      setGridPage(checkoutState.gridPage + 1);
      renderTicketGridAndSummary();
    });
  }

  var exactSearchInput = document.getElementById('ticket-exact-search');
  var ticketSearchClear = document.getElementById('ticket-search-clear');
  var suffixFilterSelect = document.getElementById('ticket-suffix-filter');
  function syncTicketSearchClear() {
    if (ticketSearchClear) {
      ticketSearchClear.classList.toggle('hidden', !exactSearchInput || !exactSearchInput.value);
    }
  }
  if (exactSearchInput) {
    exactSearchInput.addEventListener('input', function () {
      exactSearchInput.value = exactSearchInput.value.replace(/\D/g, '').slice(0, 4);
      checkoutState.exactSearch = exactSearchInput.value;
      var exactTicketNumber = Number(exactSearchInput.value);
      var currentCatalogSize = buildTicketGridCatalog().length;
      if (
        exactSearchInput.value.length >= 3 &&
        exactTicketNumber > 0 &&
        exactTicketNumber <= currentCatalogSize
      ) {
        setGridPage(Math.ceil(exactTicketNumber / GRID_PAGE_SIZE));
      } else {
        setGridPage(Math.floor((checkoutState.rangeStart - 1) / GRID_PAGE_SIZE) + 1);
      }
      syncTicketSearchClear();
      renderTicketGridAndSummary();
    });
  }
  if (ticketSearchClear && exactSearchInput) {
    ticketSearchClear.addEventListener('click', function () {
      exactSearchInput.value = '';
      checkoutState.exactSearch = '';
      setGridPage(Math.floor((checkoutState.rangeStart - 1) / GRID_PAGE_SIZE) + 1);
      syncTicketSearchClear();
      renderTicketGridAndSummary();
      exactSearchInput.focus();
    });
  }
  if (suffixFilterSelect) {
    suffixFilterSelect.addEventListener('change', function () {
      checkoutState.digitSuffix = suffixFilterSelect.value || 'all';
      setGridPage(Math.floor((checkoutState.rangeStart - 1) / GRID_PAGE_SIZE) + 1);
      renderTicketGridAndSummary();
    });
  }
  document.querySelectorAll('[data-quick-bundle]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (!checkoutState.lottery) return;
      var bundleQty = Math.max(1, Number(btn.getAttribute('data-quick-bundle') || '1'));
      checkoutState.targetQty = Math.min(bundleQty, getMaxAllowedQty(checkoutState.lottery));
      checkoutState.selectedTickets = [];
      if (quickPickBtn) quickPickBtn.click();
    });
  });

  // Step 1 Submit -> /api/register-phone -> Step 2
  var buyerDetailsForm = document.getElementById('buyer-details-form');
  var step1ContinueBtn = document.getElementById('step1-continue-btn');
  var step1ContinueLabel = document.getElementById('step1-continue-label');

  if (buyerDetailsForm) {
    buyerDetailsForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (checkoutState.selectedTickets.length === 0) {
        checkoutState.showTicketPicker = true;
        syncStepperAndFilterUI();
        showCheckoutError(co.selectTicketFirstErr || 'Please select at least 1 ticket before continuing.');
        return;
      }
      var cleanName = (step1NameInput ? step1NameInput.value : checkoutState.participantName || '').trim();
      if (cleanName.length < 2) {
        showCheckoutError(co.nameErr || "Please enter the participant's full name (at least 2 characters).");
        if (step1NameInput) step1NameInput.focus();
        return;
      }
      var cleanCountry = (step1CountryInput ? step1CountryInput.value : '').trim();
      if (cleanCountry.length < 2) {
        showCheckoutError((ca && ca.invalidCountryErr) || 'Please enter your Country / Region.');
        if (step1CountryInput) step1CountryInput.focus();
        return;
      }
      var rawPhone = (step1PhoneInput ? step1PhoneInput.value : checkoutState.phone || '').trim();
      var cleanedPhone = rawPhone.replace(/\s+/g, '');
      if (!/^(\+251|0)[79]\d{8}$/.test(cleanedPhone)) {
        showCheckoutError(
          co.invalidPhoneErr || 'Enter a valid Ethiopian mobile number (e.g. +251 911 482 910, 0911482910, or 0711482910).'
        );
        if (step1PhoneInput) step1PhoneInput.focus();
        return;
      }

      showCheckoutError('');
      checkoutState.participantName = cleanName;
      checkoutState.phone = rawPhone;
      if (step1ContinueBtn) step1ContinueBtn.disabled = true;
      if (step1ContinueLabel) step1ContinueLabel.textContent = co.registering || 'Registering Phone...';

      try {
        var res = await fetch('/api/register-phone', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            phoneNumber: rawPhone,
            participantName: cleanName,
            country: cleanCountry,
          }),
        });
        var data = await res.json().catch(function () { return {}; });
        if (!res.ok) {
          throw new Error(data.detail || 'Unable to register Ethiopian mobile number.');
        }
        checkoutState.registrationToken = String(data.registrationToken || '');
        if (data.phoneNumber) {
          checkoutState.phone = String(data.phoneNumber);
          if (step1PhoneInput) step1PhoneInput.value = checkoutState.phone;
        }
        if (data.participantName) {
          checkoutState.participantName = String(data.participantName);
          if (step1NameInput) step1NameInput.value = checkoutState.participantName;
        }
        setStep('payment');
      } catch (err) {
        showCheckoutError(err.message || 'Unable to register Ethiopian mobile number.');
      } finally {
        if (step1ContinueBtn) step1ContinueBtn.disabled = false;
        if (step1ContinueLabel) step1ContinueLabel.textContent = co.doneSelectingTickets || 'Done';
      }
    });
  }

  // Step 2 Copy Buttons, File Picker & Drag/Drop
  var copyTelebirrBtn = document.getElementById('copy-telebirr-btn');
  var copyCbeBtn = document.getElementById('copy-cbe-btn');
  var copyAbyssiniaBtn = document.getElementById('copy-abyssinia-btn');
  var copyAwashBtn = document.getElementById('copy-awash-btn');
  function bindCopyAction(btn, labelId, getter) {
    if (!btn) return;
    btn.addEventListener('click', async function () {
      var val = getter();
      if (!val) return;
      try {
        await navigator.clipboard.writeText(val);
        var labelEl = document.getElementById(labelId);
        if (labelEl) {
          labelEl.textContent = co.copiedBtn || 'Copied';
          setTimeout(function () {
            labelEl.textContent = co.copyBtn || 'Copy';
          }, 1800);
        }
      } catch (_) {}
    });
  }
  bindCopyAction(copyTelebirrBtn, 'copy-telebirr-label', function () {
    return (checkoutState.receivingAccounts.telebirr && checkoutState.receivingAccounts.telebirr.phone) || '';
  });
  bindCopyAction(copyCbeBtn, 'copy-cbe-label', function () {
    return (checkoutState.receivingAccounts.cbe && checkoutState.receivingAccounts.cbe.accountNumber) || '';
  });
  bindCopyAction(copyAbyssiniaBtn, 'copy-abyssinia-label', function () {
    return (checkoutState.receivingAccounts.abyssinia && checkoutState.receivingAccounts.abyssinia.accountNumber) || '';
  });
  bindCopyAction(copyAwashBtn, 'copy-awash-label', function () {
    return (checkoutState.receivingAccounts.awash && checkoutState.receivingAccounts.awash.accountNumber) || '';
  });

  var receiptFileInput = document.getElementById('receipt-file-input');
  var receiptDropzone = document.getElementById('receipt-dropzone');
  var changeReceiptBtn = document.getElementById('change-receipt-btn');
  var clearReceiptBtn = document.getElementById('clear-receipt-btn');

  if (receiptFileInput) {
    receiptFileInput.addEventListener('change', function () {
      var file = receiptFileInput.files && receiptFileInput.files[0];
      if (file) attachReceiptFile(file);
      receiptFileInput.value = '';
    });
  }
  if (receiptDropzone) {
    receiptDropzone.addEventListener('click', function () {
      if (receiptFileInput) receiptFileInput.click();
    });
    receiptDropzone.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (receiptFileInput) receiptFileInput.click();
      }
    });
    receiptDropzone.addEventListener('dragover', function (e) {
      e.preventDefault();
      receiptDropzone.classList.add('border-emerald-500', 'bg-emerald-500/10');
    });
    receiptDropzone.addEventListener('dragleave', function () {
      receiptDropzone.classList.remove('border-emerald-500', 'bg-emerald-500/10');
    });
    receiptDropzone.addEventListener('drop', function (e) {
      e.preventDefault();
      receiptDropzone.classList.remove('border-emerald-500', 'bg-emerald-500/10');
      var dropped = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (dropped) attachReceiptFile(dropped);
    });
  }
  if (changeReceiptBtn) {
    changeReceiptBtn.addEventListener('click', function () {
      if (receiptFileInput) receiptFileInput.click();
    });
  }
  if (clearReceiptBtn) {
    clearReceiptBtn.addEventListener('click', clearAttachedReceipt);
  }

  var step2BackBtn = document.getElementById('step2-back-btn');
  if (step2BackBtn) {
    step2BackBtn.addEventListener('click', function () {
      setStep('details');
    });
  }

  function updateDomAfterPurchase(record) {
    // Update pending ticket numbers locally for grid
    if (record && record.lotteryId && Array.isArray(record.ticketNumbers)) {
      if (!pendingMap[record.lotteryId]) pendingMap[record.lotteryId] = [];
      if (!pendingTicketNumsMap[record.lotteryId]) pendingTicketNumsMap[record.lotteryId] = [];
      record.ticketNumbers.forEach(function (c) {
        if (pendingMap[record.lotteryId].indexOf(c) === -1) {
          pendingMap[record.lotteryId].push(c);
        }
        var tNum = parseTicketNumber001To2000(c);
        if (tNum && pendingTicketNumsMap[record.lotteryId].indexOf(tNum) === -1) {
          pendingTicketNumsMap[record.lotteryId].push(tNum);
        }
      });
    }

    var ticketsPanel = document.getElementById('dash-panel-tickets');
    var paymentsBody = document.getElementById('dash-payments-tbody');
    var countPaymentsEl = document.getElementById('dash-count-payments');

    if (ticketsPanel) {
      var card = document.createElement('div');
      card.className = 'rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#090B0E] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4';

      var left = document.createElement('div');
      var meta = document.createElement('div');
      meta.className = 'flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-zinc-400';

      if (record.participantName) {
        var nameSpan = document.createElement('span');
        nameSpan.className = 'font-semibold text-emerald-700 dark:text-emerald-400';
        nameSpan.textContent = record.participantName;
        meta.appendChild(nameSpan);
        var dot1 = document.createElement('span');
        dot1.setAttribute('aria-hidden', 'true');
        dot1.textContent = '·';
        meta.appendChild(dot1);
      }

      var idSpan = document.createElement('span');
      idSpan.className = 'font-mono-tabular font-semibold text-slate-700 dark:text-zinc-300';
      idSpan.textContent = record.id;
      meta.appendChild(idSpan);

      var dot2 = document.createElement('span');
      dot2.setAttribute('aria-hidden', 'true');
      dot2.textContent = '·';
      meta.appendChild(dot2);

      var dateSpan = document.createElement('span');
      dateSpan.textContent = record.drawDateDisplay || '';
      meta.appendChild(dateSpan);

      var title = document.createElement('h3');
      title.className = 'font-display text-lg font-semibold text-slate-900 dark:text-white mt-1';
      title.textContent = record.carName || '';

      var pillsWrap = document.createElement('div');
      pillsWrap.className = 'mt-2 flex flex-wrap items-center gap-2';
      (record.ticketNumbers || []).forEach(function (num, idx) {
        var pill = document.createElement('span');
        pill.className = 'font-mono-tabular text-xs font-semibold text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 rounded-md px-2.5 py-1';
        var tidx = record.ticketIndexNumbers && record.ticketIndexNumbers[idx];
        var showIdx = tidx && String(tidx).replace(/^#/, '') !== String(num || '').replace(/^#/, '');
        pill.textContent = (showIdx ? tidx + ' · ' : '') + formatComboDisplay(num);
        pillsWrap.appendChild(pill);
      });

      left.appendChild(meta);
      left.appendChild(title);
      left.appendChild(pillsWrap);

      if (record.senderAccountNumber || record.receiptUrl) {
        var extra = document.createElement('div');
        extra.className = 'mt-2.5 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-zinc-400';
        if (record.senderAccountNumber) {
          var senderSpan = document.createElement('span');
          senderSpan.className = 'font-mono-tabular';
          senderSpan.textContent = (co.senderAccountSummaryLabel || 'Sender Account') + ': ' + record.senderAccountNumber;
          extra.appendChild(senderSpan);
        }
        if (record.receiptUrl) {
          var rLink = document.createElement('a');
          rLink.href = record.receiptUrl;
          rLink.target = '_blank';
          rLink.rel = 'noopener noreferrer';
          rLink.className = 'font-semibold text-emerald-600 dark:text-emerald-400 hover:underline';
          rLink.textContent = ((t.portal && t.portal.viewReceipt) || 'View Receipt') + ' (' + (record.receiptFilename || 'receipt') + ')';
          extra.appendChild(rLink);
        }
        left.appendChild(extra);
      }

      var right = document.createElement('div');
      right.className = 'sm:text-right flex sm:flex-col items-center sm:items-end justify-between gap-2';
      var badge = document.createElement('span');
      badge.className = 'inline-flex items-center gap-1.5 rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-xs font-semibold text-amber-600 dark:text-amber-400';
      badge.textContent = record.receiptUrl
        ? co.pendingApprovalBadge || 'PENDING · Awaiting Admin Approval'
        : record.status || 'PENDING';
      var totalSpan = document.createElement('span');
      totalSpan.className = 'font-mono-tabular text-sm font-semibold text-slate-900 dark:text-white';
      totalSpan.textContent = formatCurrency(record.totalPaidEtb);
      right.appendChild(badge);
      right.appendChild(totalSpan);

      card.appendChild(left);
      card.appendChild(right);
      ticketsPanel.insertBefore(card, ticketsPanel.firstChild);
    }

    if (paymentsBody) {
      var tr = document.createElement('tr');
      var statusLabel = record.status === 'FAILED'
        ? ((t.customerAuth && t.customerAuth.declinedBadge) || 'Declined')
        : (record.status === 'PAID' ? ((t.customerAuth && t.customerAuth.soldBadge) || 'Sold') : (record.status || 'PENDING'));
      var cells = [
        { cls: 'py-3.5 pr-4 font-mono-tabular text-xs font-semibold text-amber-600 dark:text-amber-400', txt: record.telebirrRef + ' (' + statusLabel + ')' },
        { cls: 'py-3.5 px-4 font-medium text-slate-900 dark:text-white', txt: record.carName || '' },
        { cls: 'py-3.5 px-4 font-mono-tabular text-xs', txt: String((record.ticketNumbers || []).length) },
        { cls: 'py-3.5 px-4 font-mono-tabular font-semibold text-slate-900 dark:text-white', txt: formatCurrency(record.totalPaidEtb) },
        { cls: 'py-3.5 pl-4 text-xs text-slate-500 dark:text-zinc-400 text-right', txt: record.purchasedAt || '' },
      ];
      cells.forEach(function (c) {
        var td = document.createElement('td');
        td.className = c.cls;
        td.textContent = c.txt;
        tr.appendChild(td);
      });
      paymentsBody.insertBefore(tr, paymentsBody.firstChild);
    }

    if (countPaymentsEl) {
      countPaymentsEl.textContent = String(Number(countPaymentsEl.textContent || '0') + 1);
    }
  }

  function renderStep3Confirmation(record) {
    var setElText = function (id, txt) {
      var el = document.getElementById(id);
      if (el) el.textContent = txt;
    };
    setElText('confirmed-participant', record.participantName || checkoutState.participantName || '');
    setElText('confirmed-order-id', record.id || '');
    setElText('confirmed-car-name', record.carName || '');
    var hasDistinctIdx =
      Array.isArray(record.ticketIndexNumbers) &&
      record.ticketIndexNumbers.length > 0 &&
      record.ticketIndexNumbers.some(function (tidx, i) {
        return String(tidx || '').replace(/^#/, '') !== String((record.ticketNumbers || [])[i] || '').replace(/^#/, '');
      });
    var idxPrefix = hasDistinctIdx
      ? record.ticketIndexNumbers.map(function (num) {
          return parseTicketNumber001To2000(num) || String(num);
        }).join(', ') + ' · '
      : '';
    setElText(
      'confirmed-tickets',
      idxPrefix + (record.ticketNumbers || []).map(formatComboDisplay).join(', ')
    );
    setElText('confirmed-total-paid', formatCurrency(record.totalPaidEtb));

    var senderRow = document.getElementById('confirmed-sender-row');
    var senderVal = document.getElementById('confirmed-sender-val');
    if (senderRow && senderVal) {
      if (record.senderAccountNumber) {
        senderVal.textContent = record.senderAccountNumber;
        senderRow.classList.remove('hidden');
      } else {
        senderRow.classList.add('hidden');
      }
    }

    var receiptRow = document.getElementById('confirmed-receipt-row');
    var receiptLink = document.getElementById('confirmed-receipt-link');
    var receiptThumb = document.getElementById('confirmed-receipt-thumb');
    var receiptName = document.getElementById('confirmed-receipt-name');
    if (receiptRow && receiptLink && receiptThumb && receiptName) {
      if (record.receiptUrl) {
        receiptLink.href = record.receiptUrl;
        receiptThumb.src = record.receiptUrl;
        receiptName.textContent = record.receiptFilename || co.uploadedReceiptLabel || 'Receipt';
        receiptRow.classList.remove('hidden');
      } else {
        receiptRow.classList.add('hidden');
      }
    }
  }

  // Step 2 Submit -> POST /api/orders (multipart/form-data) -> Step 3 Confirmation
  var paymentProofForm = document.getElementById('payment-proof-form');
  var step2SubmitBtn = document.getElementById('step2-submit-btn');
  var step2SubmitLabel = document.getElementById('step2-submit-label');

  if (paymentProofForm) {
    paymentProofForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (!checkoutState.lottery || checkoutState.selectedTickets.length === 0) return;

      if (!checkoutState.receiptFile) {
        showCheckoutError(co.receiptRequiredErr || 'Please upload a PNG or JPG screenshot of your payment receipt.');
        return;
      }

      var catalog = buildTicketGridCatalog();
      var ticketNumByCombo = {};
      catalog.forEach(function (item) {
        ticketNumByCombo[item.combination] = item.ticketNumber;
      });
      var ticketIndices = checkoutState.selectedTickets.map(function (c) {
        return ticketNumByCombo[c] || '';
      }).filter(Boolean);

      var fd = new FormData();
      fd.append('lotteryId', checkoutState.lottery.id);
      fd.append('participantName', checkoutState.participantName);
      fd.append('phoneNumber', checkoutState.phone);
      fd.append('ticketNumbers', JSON.stringify(checkoutState.selectedTickets));
      fd.append('ticketIndexNumbers', JSON.stringify(ticketIndices));
      fd.append('senderAccountNumber', (senderAccountInput ? senderAccountInput.value : checkoutState.senderAccountNumber || '').trim());
      fd.append('paymentChannel', checkoutState.paymentChannel || 'Telebirr');
      fd.append('agentCode', (checkoutState.agentCode || '').trim().toUpperCase());
      fd.append('registrationToken', checkoutState.registrationToken || '');
      fd.append('lang', lang);
      fd.append('paymentReceipt', checkoutState.receiptFile, checkoutState.receiptFile.name);

      if (step2SubmitBtn) step2SubmitBtn.disabled = true;
      if (step2SubmitLabel) step2SubmitLabel.textContent = co.submittingOrderReceipt || 'Submitting Receipt...';
      showCheckoutError('');

      try {
        var res = await fetch('/api/orders', {
          method: 'POST',
          credentials: 'same-origin',
          body: fd,
        });
        var record = await res.json().catch(function () { return {}; });
        if (res.status === 401) {
          var retryLotteryId = checkoutState.lottery ? checkoutState.lottery.id : null;
          closeCheckout();
          pendingCheckoutLotteryId = retryLotteryId;
          openAuthModal('login', record.detail || (ca && ca.authRequiredNotice) || 'Please login or register to select and buy tickets.');
          return;
        }
        if (!res.ok) throw new Error(record.detail || 'Order submission failed.');

        updateDomAfterPurchase(record);
        renderStep3Confirmation(record);
        setStep('confirmed');
        if (typeof refreshCustomerSession === 'function') {
          refreshCustomerSession();
        }
      } catch (err) {
        showCheckoutError(err.message || 'Unable to submit payment proof.');
      } finally {
        if (step2SubmitBtn) step2SubmitBtn.disabled = false;
        if (step2SubmitLabel) step2SubmitLabel.textContent = co.continueNextBtn || 'Continue';
      }
    });
  }

  var confirmedDashBtn = document.getElementById('confirmed-view-dash-btn');
  var confirmedBackBtn = document.getElementById('confirmed-back-btn');
  if (confirmedDashBtn) {
    confirmedDashBtn.addEventListener('click', function () {
      closeCheckout();
      var dash = document.getElementById('dashboard');
      if (dash) {
        dash.scrollIntoView({ behavior: 'smooth' });
      } else {
        window.location.href = '/dashboard?lang=' + lang;
      }
    });
  }
  if (confirmedBackBtn) {
    confirmedBackBtn.addEventListener('click', closeCheckout);
  }

  // -------------------------------------------------------------------------
  // 3-Round Live Suspense Draw Spectator Mode (Read-Only Customer View)
  // -------------------------------------------------------------------------
  var ldLabels = t.liveDraw || {};
  var customerStageEl = document.getElementById('live-draw-stage');

  function maskWinnerName(rawName) {
    var clean = String(rawName || '').trim();
    if (!clean) return 'Verified Winner';
    if (clean.indexOf('*') !== -1) return clean;
    var parts = clean.split(/\s+/).filter(Boolean);
    var first = parts[0] ? parts[0].charAt(0).toUpperCase() + '*****' : 'W*****';
    var last = parts.length > 1 ? ' ' + parts[parts.length - 1].charAt(0).toUpperCase() + '.' : '';
    return first + last;
  }

  function renderLiveMatchedWinnerCard(doneData) {
    var existingLive = document.getElementById('live-matched-winner-card');
    if (existingLive) existingLive.remove();

    var grid = document.getElementById('winners-grid');
    if (
      !grid ||
      !doneData ||
      doneData.officialDrawAvailable === false ||
      !doneData.drawId ||
      !Array.isArray(doneData.round3Sequence) ||
      doneData.round3Sequence.length !== 4
    ) {
      return;
    }

    var alreadyRendered = Array.from(grid.querySelectorAll('[data-draw-id]')).some(function (node) {
      return node.getAttribute('data-draw-id') === String(doneData.drawId || '');
    });
    if (alreadyRendered) {
      return;
    }

    var prizeWinners = Array.isArray(doneData.prizeWinners) ? doneData.prizeWinners : [];
    var primary = prizeWinners[0] || doneData;
    var wName = maskWinnerName(primary.maskedName || primary.participantName || doneData.participantName || 'Verified Participant');
    var phoneDigits = String(primary.maskedPhone || doneData.maskedPhone || '').replace(/\D/g, '');
    var localPhone =
      phoneDigits.indexOf('251') === 0
        ? phoneDigits.slice(3)
        : phoneDigits.charAt(0) === '0'
          ? phoneDigits.slice(1)
          : phoneDigits;
    var wPhone = localPhone.length >= 4 ? '+251 ' + localPhone.charAt(0) + '** *** ' + localPhone.slice(-3) : (primary.maskedPhone || doneData.maskedPhone || '+251 9** *** ***');
    var wRegion = primary.region || primary.location || doneData.region || doneData.location || doneData.winnerCity || 'Addis Ababa';
    var wCountry = primary.country || doneData.country || '';
    var wtLabels = t.winners || {};
    var wTicket = primary.ticketNumber || doneData.winningCombinationDisplay || doneData.winningCombination || '';
    var wPrizeVal = primary.prizeValueEtb != null ? formatCurrency(primary.prizeValueEtb) : '';
    var matchedBadge = ldLabels.matchedHeadline || 'REGISTERED TICKET MATCHED!';
    var initials =
      wName
        .split(/\s+/)
        .map(function (p) {
          return p ? p[0].toUpperCase() : '';
        })
        .join('')
        .slice(0, 2) || 'EW';

    var card = document.createElement('article');
    card.id = 'live-matched-winner-card';
    card.setAttribute('data-draw-id', String(doneData.drawId || ''));
    card.className =
      'rounded-xl border-2 border-amber-400/70 bg-gradient-to-b from-amber-500/10 via-white to-white dark:via-[#11151B] dark:to-[#11151B] p-6 flex flex-col justify-between shadow-lg';

    var topWrap = document.createElement('div');

    var badgeRow = document.createElement('div');
    badgeRow.className = 'mb-3';
    var badgeSpan = document.createElement('span');
    badgeSpan.className =
      'inline-flex items-center rounded-md border border-amber-400/50 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300';
    badgeSpan.textContent = matchedBadge;
    badgeRow.appendChild(badgeSpan);
    topWrap.appendChild(badgeRow);

    var headerRow = document.createElement('div');
    headerRow.className = 'flex items-center gap-4 mb-4';
    var avatar = document.createElement('div');
    avatar.className =
      'relative flex h-12 w-12 items-center justify-center rounded-full border border-amber-400/50 bg-amber-500/15 text-amber-700 dark:text-amber-300 font-bold text-sm shrink-0';
    avatar.textContent = initials;
    var personInfo = document.createElement('div');
    var nameHeading = document.createElement('h3');
    nameHeading.className = 'font-display text-lg font-bold text-slate-900 dark:text-white';
    nameHeading.textContent = wName;
    var phoneP = document.createElement('p');
    phoneP.className = 'font-mono-tabular text-xs text-slate-500 dark:text-zinc-400 mt-0.5';
    phoneP.textContent = wPhone;
    personInfo.appendChild(nameHeading);
    personInfo.appendChild(phoneP);
    headerRow.appendChild(avatar);
    headerRow.appendChild(personInfo);
    topWrap.appendChild(headerRow);

    var detailsBox = document.createElement('div');
    detailsBox.className = 'space-y-2 border-t border-slate-100 dark:border-zinc-800/80 pt-4 text-xs';

    var vehicleEl = document.createElement('p');
    vehicleEl.className = 'font-display text-base font-semibold text-slate-900 dark:text-white';
    vehicleEl.textContent = doneData.vehicle || primary.prizeTitle || '';
    detailsBox.appendChild(vehicleEl);

    var metaEl = document.createElement('p');
    metaEl.className = 'font-mono-tabular text-slate-600 dark:text-zinc-300';
    metaEl.textContent = (wtLabels.colDrawId || 'Draw ID') + ': ' + doneData.drawId + (wTicket ? ' · ' + formatComboDisplay(wTicket) : '');
    detailsBox.appendChild(metaEl);

    var regionEl = document.createElement('p');
    regionEl.className = 'text-slate-600 dark:text-zinc-300';
    regionEl.textContent = (wtLabels.regionLabel || 'Region') + ': ' + ([wRegion, wCountry].filter(Boolean).join(' · ') || 'Addis Ababa');
    detailsBox.appendChild(regionEl);

    if (wPrizeVal) {
      var prizeValEl = document.createElement('p');
      prizeValEl.className = 'font-mono-tabular font-semibold text-amber-700 dark:text-amber-300';
      prizeValEl.textContent = (wtLabels.prizeValueLabel || 'Prize Value') + ': ' + wPrizeVal;
      detailsBox.appendChild(prizeValEl);
    }

    topWrap.appendChild(detailsBox);
    card.appendChild(topWrap);

    grid.insertBefore(card, grid.firstChild);
  }

  async function syncCustomerSpectatorDraw() {
    if (!customerStageEl || customerStageEl.getAttribute('data-stage-mode') !== 'customer') return;
    try {
      var res = await fetch('/api/live-draw/showcase');
      if (!res.ok) return;
      var drawData = await res.json();
      if (window.EthioLiveDraw && typeof window.EthioLiveDraw.renderSpectatorState === 'function') {
        window.EthioLiveDraw.renderSpectatorState(drawData, ldLabels);
      }
      renderLiveMatchedWinnerCard(drawData);
    } catch (_) {}
  }

  if (customerStageEl && customerStageEl.getAttribute('data-stage-mode') === 'customer') {
    var initialShowcase = boot.liveDrawShowcase || { officialDrawAvailable: false };
    if (window.EthioLiveDraw && typeof window.EthioLiveDraw.renderSpectatorState === 'function') {
      window.EthioLiveDraw.renderSpectatorState(initialShowcase, ldLabels);
    }
    renderLiveMatchedWinnerCard(initialShowcase);
    syncCustomerSpectatorDraw();
    setInterval(syncCustomerSpectatorDraw, 10000);
  }

  // Previous Draws & Results History Filter Tabs (Customer View)
  var customerResultBtns = document.querySelectorAll('[data-customer-result-filter]');
  customerResultBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var target = btn.getAttribute('data-customer-result-filter') || 'all';
      customerResultBtns.forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('bg-emerald-600', on);
        b.classList.toggle('text-white', on);
        b.classList.toggle('text-slate-600', !on);
        b.classList.toggle('dark:text-zinc-400', !on);
      });
      document.querySelectorAll('.customer-result-row').forEach(function (row) {
        var outcome = row.getAttribute('data-outcome') || '';
        row.classList.toggle('hidden', target !== 'all' && outcome !== target);
      });
    });
  });

  // Verified Participants Ledger Live Search
  var vpSearchInput = document.getElementById('verified-participants-search');
  var vpEmptyEl = document.getElementById('verified-participants-empty');
  var vpGridEl = document.getElementById('verified-participants-grid');
  if (vpSearchInput) {
    vpSearchInput.addEventListener('input', function () {
      var q = vpSearchInput.value.trim().toLowerCase();
      var visible = 0;
      document.querySelectorAll('.verified-participant-row').forEach(function (row) {
        var hay = row.getAttribute('data-vp-search') || '';
        var show = !q || hay.indexOf(q) !== -1;
        row.classList.toggle('hidden', !show);
        if (show) visible += 1;
      });
      if (vpEmptyEl) vpEmptyEl.classList.toggle('hidden', visible > 0);
      if (vpGridEl) vpGridEl.classList.toggle('hidden', visible === 0);
    });
  }

  // -------------------------------------------------------------------------
  // Customer Login / Registration & "My Tickets" State
  // -------------------------------------------------------------------------
  var ca = t.customerAuth || {};
  var customerSessionState = boot.customerSession || {
    authenticated: false,
    customer: null,
    orders: [],
    pendingTickets: [],
    soldTickets: [],
    rejectedOrders: [],
    messages: [],
    unreadMessageCount: 0,
  };
  var customerMessagesObserver = null;
  var customerMessagesReadInFlight = new Set();
  var myTicketsFilter = 'all';
  var authModal = document.getElementById('customer-auth-modal');
  var authPromptBox = document.getElementById('cust-auth-prompt');
  var authPromptText = document.getElementById('cust-auth-prompt-text');
  var authTab = 'login';
  var authTabLoginBtn = document.getElementById('auth-tab-login');
  var authTabRegisterBtn = document.getElementById('auth-tab-register');
  var authTabListEl = document.getElementById('auth-tab-list');
  var authSubtitleEl = document.getElementById('auth-subtitle');
  var authErrorBox = document.getElementById('auth-error-box');
  var authErrorText = document.getElementById('auth-error-text');
  var authSwitchCta = document.getElementById('auth-switch-cta');
  var authFullNameWrap = document.getElementById('auth-fullname-wrap');
  var authFullNameInput = document.getElementById('customer-auth-fullname');
  var authCountryWrap = document.getElementById('auth-country-wrap');
  var authCountryInput = document.getElementById('customer-auth-country');
  var authLocationWrap = document.getElementById('auth-location-wrap');
  var authLocationInput = document.getElementById('customer-auth-location');
  var authPhoneInput = document.getElementById('customer-auth-phone');
  var authPinInput = document.getElementById('customer-auth-pin');
  var authPinHint = document.getElementById('auth-pin-hint');
  var authSubmitBtn = document.getElementById('auth-submit-btn');
  var authSubmitLabel = document.getElementById('auth-submit-label');
  var authForm = document.getElementById('customer-auth-form');
  var closeAuthBtn = document.getElementById('close-customer-auth-btn');

  function isValidEthioMobile(raw) {
    var digits = String(raw || '').replace(/\D/g, '');
    if (digits.indexOf('251') === 0 && digits.length === 12) {
      return digits[3] === '7' || digits[3] === '9';
    }
    if (digits.indexOf('0') === 0 && digits.length === 10) {
      return digits[1] === '7' || digits[1] === '9';
    }
    if (digits.length === 9) {
      return digits[0] === '7' || digits[0] === '9';
    }
    return false;
  }

  function normalizeEthioMobile(raw) {
    var digits = String(raw || '').replace(/\D/g, '');
    var localNumber = '';
    if (digits.indexOf('251') === 0 && digits.length === 12) {
      localNumber = digits.slice(3);
    } else if (digits.indexOf('0') === 0 && digits.length === 10 && (digits[1] === '7' || digits[1] === '9')) {
      localNumber = digits.slice(1);
    } else if (digits.length === 9 && (digits[0] === '7' || digits[0] === '9')) {
      localNumber = digits;
    }
    return localNumber
      ? '+251 ' + localNumber.slice(0, 3) + ' ' + localNumber.slice(3, 6) + ' ' + localNumber.slice(6)
      : String(raw || '').trim();
  }

  function showAuthError(msg, switchTarget) {
    if (!authErrorBox || !authErrorText) return;
    if (!msg) {
      authErrorBox.classList.add('hidden');
      authErrorText.textContent = '';
      if (authSwitchCta) authSwitchCta.classList.add('hidden');
      return;
    }
    authErrorText.textContent = msg;
    authErrorBox.classList.remove('hidden');
    if (authSwitchCta) {
      if (switchTarget === 'register') {
        authSwitchCta.textContent = ca.switchToRegister || 'Switch to Register';
        authSwitchCta.setAttribute('data-switch-target', 'register');
        authSwitchCta.classList.remove('hidden');
      } else if (switchTarget === 'login') {
        authSwitchCta.textContent = ca.switchToLogin || 'Switch to Login';
        authSwitchCta.setAttribute('data-switch-target', 'login');
        authSwitchCta.classList.remove('hidden');
      } else {
        authSwitchCta.classList.add('hidden');
      }
    }
  }

  function setAuthTab(nextTab) {
    authTab = nextTab === 'register' ? 'register' : 'login';
    var isReg = authTab === 'register';
    if (authTabLoginBtn) {
      authTabLoginBtn.classList.toggle('bg-emerald-600', !isReg);
      authTabLoginBtn.classList.toggle('text-white', !isReg);
      authTabLoginBtn.classList.toggle('text-slate-600', isReg);
      authTabLoginBtn.classList.toggle('dark:text-zinc-400', isReg);
    }
    if (authTabRegisterBtn) {
      authTabRegisterBtn.classList.toggle('bg-emerald-600', isReg);
      authTabRegisterBtn.classList.toggle('text-white', isReg);
      authTabRegisterBtn.classList.toggle('text-slate-600', !isReg);
      authTabRegisterBtn.classList.toggle('dark:text-zinc-400', !isReg);
    }
    if (authFullNameWrap) authFullNameWrap.classList.toggle('hidden', !isReg);
    if (authFullNameInput) authFullNameInput.required = isReg;
    if (authCountryWrap) authCountryWrap.classList.toggle('hidden', !isReg);
    if (authCountryInput) authCountryInput.required = isReg;
    if (authLocationWrap) authLocationWrap.classList.toggle('hidden', !isReg);
    if (authPinInput) authPinInput.required = true;
    if (authPinHint) authPinHint.classList.toggle('hidden', !isReg);
    if (authPinInput) {
      authPinInput.placeholder = isReg ? '••••' : (ca.pinLoginPlaceholder || '4-digit PIN');
    }
    if (authSubtitleEl) {
      authSubtitleEl.textContent = isReg
        ? (ca.registerSubtitle || 'Create an account in seconds without OTP.')
        : (ca.loginSubtitle || 'Sign in with your registered Ethiopian phone number.');
    }
    if (authSubmitLabel) {
      authSubmitLabel.textContent = isReg
        ? (ca.registerBtn || 'Create Account & Login')
        : (ca.loginBtn || 'Login');
    }
    showAuthError('', null);
  }

  function openAuthModal(tab, promptNotice) {
    if (!authModal) return;
    setAuthTab(tab || 'login');
    if (authPinInput) authPinInput.value = '';
    if (authPromptBox && authPromptText) {
      if (promptNotice) {
        authPromptText.textContent = promptNotice;
        authPromptBox.classList.remove('hidden');
      } else {
        authPromptBox.classList.add('hidden');
      }
    }
    authModal.classList.remove('hidden');
  }

  function closeAuthModal(clearPendingCheckout) {
    if (!authModal) return;
    authModal.classList.add('hidden');
    if (authPromptBox) authPromptBox.classList.add('hidden');
    if (clearPendingCheckout) pendingCheckoutLotteryId = null;
    showAuthError('', null);
  }

  async function markCustomerMessageRead(messageId, markAll) {
    if (!markAll && customerMessagesReadInFlight.has(messageId)) return;
    if (!markAll) customerMessagesReadInFlight.add(messageId);
    try {
      var res = await fetch('/api/customer/messages/read', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify(markAll ? { all: true } : { messageId: messageId }),
      });
      if (!res.ok) return;
      var data = await res.json().catch(function () { return {}; });
      customerSessionState.messages = Array.isArray(data.messages) ? data.messages : customerSessionState.messages;
      customerSessionState.unreadMessageCount = typeof data.unreadMessageCount === 'number'
        ? data.unreadMessageCount
        : customerSessionState.messages.filter(function (m) { return !m.read; }).length;
      syncCustomerAuthUI();
    } catch (error) {
      console.warn('Could not mark the customer notification as read.', error);
    } finally {
      if (!markAll) customerMessagesReadInFlight.delete(messageId);
    }
  }

  function safeCustomerNotificationPath(raw) {
    var value = String(raw || '');
    if (!value.startsWith('/') || value.startsWith('//') ||
        value.indexOf('\\') !== -1 || /[\u0000-\u001f]/.test(value)) return '';
    try {
      var destination = new URL(value, window.location.origin);
      return destination.origin === window.location.origin
        ? destination.pathname + destination.search + destination.hash
        : '';
    } catch (error) {
      return '';
    }
  }

  function renderCustomerMessages() {
    var listEl = document.getElementById('cust-messages-list');
    var emptyEl = document.getElementById('cust-messages-empty');
    var unreadBadge = document.getElementById('cust-messages-unread-badge');
    var markAllBtn = document.getElementById('cust-mark-all-read-btn');
    var msgs = Array.isArray(customerSessionState.messages) ? customerSessionState.messages : [];
    if (customerMessagesObserver) {
      customerMessagesObserver.disconnect();
      customerMessagesObserver = null;
    }
    if (listEl && 'IntersectionObserver' in window) {
      var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var messageId = entry.target.getAttribute('data-message-id');
          if (messageId) {
            observer.unobserve(entry.target);
            markCustomerMessageRead(messageId, false);
          }
        });
      }, { threshold: 0.5 });
      customerMessagesObserver = observer;
    }
    var unread = typeof customerSessionState.unreadMessageCount === 'number'
      ? customerSessionState.unreadMessageCount
      : msgs.filter(function (m) { return !m.read; }).length;

    if (unreadBadge) {
      unreadBadge.textContent = unread + ' ' + (ca.unreadMessagesLabel || 'unread');
      unreadBadge.classList.toggle('hidden', unread <= 0);
    }
    if (markAllBtn) {
      markAllBtn.classList.toggle('hidden', unread <= 0);
    }
    if (!listEl || !emptyEl) return;
    while (listEl.firstChild) listEl.removeChild(listEl.firstChild);

    if (msgs.length === 0) {
      emptyEl.classList.remove('hidden');
      return;
    }
    emptyEl.classList.add('hidden');

    msgs.forEach(function (msg) {
      var isDeclined = msg.kind === 'ORDER_DECLINED';
      var isAdminBroadcast = msg.kind === 'ADMIN_BROADCAST';
      var card = document.createElement('div');
      card.className = 'rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3 ' +
        (isDeclined
          ? 'border-red-500/35 bg-red-50/70 dark:bg-red-950/20'
          : 'border-emerald-500/35 bg-emerald-50/70 dark:bg-emerald-950/20');
      if (msg.id) card.setAttribute('data-message-id', String(msg.id));

      var left = document.createElement('div');
      left.className = 'space-y-1 min-w-0 flex-1';

      var top = document.createElement('div');
      top.className = 'flex flex-wrap items-center gap-2 text-[11px]';

      var kindBadge = document.createElement('span');
      kindBadge.className = 'rounded px-1.5 py-0.5 font-bold ' +
        (isDeclined
          ? 'border border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300'
          : 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300');
      kindBadge.textContent = isDeclined
        ? (ca.declinedBadge || 'Declined')
        : isAdminBroadcast
          ? (ca.notificationBadge || 'Notification')
          : (ca.approvedStatusLabel || 'Confirmed Paid');
      top.appendChild(kindBadge);

      if (msg.orderId) {
        var oidSpan = document.createElement('span');
        oidSpan.className = 'font-mono-tabular font-semibold text-slate-700 dark:text-zinc-300';
        oidSpan.textContent = String(msg.orderId);
        top.appendChild(oidSpan);
      }
      if (!msg.read) {
        var newDot = document.createElement('span');
        newDot.className = 'inline-block h-2 w-2 rounded-full bg-amber-500';
        top.appendChild(newDot);
      }

      var titleP = document.createElement('p');
      titleP.className = 'text-xs sm:text-sm font-bold text-slate-900 dark:text-white';
      titleP.textContent = String(msg.title || '');

      var bodyP = document.createElement('p');
      bodyP.className = 'text-xs text-slate-700 dark:text-zinc-300';
      bodyP.textContent = String(msg.body || '');

      var timeP = document.createElement('p');
      timeP.className = 'text-[11px] text-slate-500 dark:text-zinc-400';
      timeP.textContent = String(msg.createdAtDisplay || '');

      left.appendChild(top);
      left.appendChild(titleP);
      left.appendChild(bodyP);
      left.appendChild(timeP);
      var notificationPath = isAdminBroadcast
        ? safeCustomerNotificationPath(msg.url)
        : '';
      if (notificationPath) {
        var openNotification = document.createElement('a');
        openNotification.href = notificationPath;
        openNotification.className = 'inline-flex min-h-10 items-center text-xs font-semibold text-emerald-700 underline dark:text-emerald-300';
        openNotification.textContent = customerPushText('openNotification');
        left.appendChild(openNotification);
      }
      card.appendChild(left);

      if (!msg.read) {
        var readBtn = document.createElement('button');
        readBtn.type = 'button';
        readBtn.className = 'shrink-0 self-start rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-[#090B0E] hover:border-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-zinc-200 cursor-pointer';
        readBtn.textContent = ca.markReadBtn || 'Mark read';
        readBtn.addEventListener('click', function () {
          markCustomerMessageRead(msg.id, false);
        });
        card.appendChild(readBtn);
      }

      listEl.appendChild(card);
      if (msg.kind === 'ADMIN_BROADCAST' && !msg.read && customerMessagesObserver) {
        customerMessagesObserver.observe(card);
      }
    });
  }

  function renderMyTicketsGrid() {
    var pendingCountEl = document.getElementById('my-tickets-pending-count');
    var soldCountEl = document.getElementById('my-tickets-sold-count');
    var pendingSectionEl = document.getElementById('my-tickets-pending-section');
    var pendingGridEl = document.getElementById('my-tickets-pending-grid');
    var confirmedSectionEl = document.getElementById('my-tickets-confirmed-section');
    var confirmedGridEl = document.getElementById('my-tickets-confirmed-grid');
    var emptyEl = document.getElementById('my-tickets-empty');
    var rejBox = document.getElementById('my-rejected-orders-box');
    var rejList = document.getElementById('my-rejected-orders-list');
    var pendingList = Array.isArray(customerSessionState.pendingTickets) ? customerSessionState.pendingTickets : [];
    var soldList = Array.isArray(customerSessionState.soldTickets) ? customerSessionState.soldTickets : [];
    var rejectedOrders = Array.isArray(customerSessionState.rejectedOrders) ? customerSessionState.rejectedOrders : [];

    if (pendingCountEl) pendingCountEl.textContent = String(pendingList.length);
    if (soldCountEl) soldCountEl.textContent = String(soldList.length);

    if (rejBox && rejList) {
      while (rejList.firstChild) rejList.removeChild(rejList.firstChild);
      if (rejectedOrders.length === 0) {
        rejBox.classList.add('hidden');
      } else {
        rejBox.classList.remove('hidden');
        rejectedOrders.forEach(function (ro) {
          var rCard = document.createElement('div');
          rCard.className = 'rounded-xl border border-red-500/30 bg-red-50/70 dark:bg-red-950/20 p-3.5 space-y-1.5';
          var rHead = document.createElement('div');
          rHead.className = 'flex items-center justify-between gap-2 text-xs';
          var rId = document.createElement('span');
          rId.className = 'font-mono-tabular font-bold text-red-700 dark:text-red-300';
          rId.textContent = String(ro.id || '') + ' · ' + (Array.isArray(ro.ticketNumbers) ? ro.ticketNumbers.map(function (n) { return '#' + formatComboDisplay(n).replace(/^#/, ''); }).join(', ') : '');
          var rStatus = document.createElement('span');
          rStatus.className = 'rounded border border-red-500/40 bg-red-500/10 px-1.5 py-0.5 text-[10px] font-bold text-red-700 dark:text-red-300';
          rStatus.textContent = ro.status === 'FAILED' ? (ca.declinedBadge || 'Declined') : String(ro.status || (ca.declinedBadge || 'Declined'));
          rHead.appendChild(rId);
          rHead.appendChild(rStatus);

          var rCar = document.createElement('p');
          rCar.className = 'text-xs font-semibold text-slate-900 dark:text-white';
          rCar.textContent = String(ro.carName || '');

          var rReason = document.createElement('p');
          rReason.className = 'text-xs text-red-700 dark:text-red-300';
          rReason.textContent = (ca.rejectionReasonLabel || 'Reason') + ': ' + String(ro.rejectionReason || 'Payment rejected or hold expired.');

          rCard.appendChild(rHead);
          rCard.appendChild(rCar);
          rCard.appendChild(rReason);
          rejList.appendChild(rCard);
        });
      }
    }

    if (!pendingGridEl || !confirmedGridEl || !emptyEl) return;
    while (pendingGridEl.firstChild) pendingGridEl.removeChild(pendingGridEl.firstChild);
    while (confirmedGridEl.firstChild) confirmedGridEl.removeChild(confirmedGridEl.firstChild);

    var showPending = myTicketsFilter !== 'sold' ? pendingList : [];
    var showSold = myTicketsFilter !== 'pending' ? soldList : [];

    if (pendingSectionEl) pendingSectionEl.classList.toggle('hidden', showPending.length === 0);
    if (confirmedSectionEl) confirmedSectionEl.classList.toggle('hidden', showSold.length === 0);
    emptyEl.classList.toggle('hidden', (showPending.length + showSold.length) > 0);

    var custName = (customerSessionState.customer && customerSessionState.customer.participantName) || '';
    var custPhone = (customerSessionState.customer && customerSessionState.customer.phoneNumber) || '';

    showPending.forEach(function (item) {
      var card = document.createElement('div');
      card.className = 'rounded-xl border border-amber-500/40 bg-white dark:bg-[#090B0E] p-4 flex items-center justify-between gap-3';

      var left = document.createElement('div');
      left.className = 'min-w-0';

      var topRow = document.createElement('div');
      topRow.className = 'flex items-center gap-2';
      var numSpan = document.createElement('span');
      numSpan.className = 'font-mono-tabular text-base font-bold text-amber-600 dark:text-amber-400';
      numSpan.textContent = String(item.displayTicket || ('#' + (item.ticketNumber || '')));
      var orderSpan = document.createElement('span');
      orderSpan.className = 'font-mono-tabular text-[11px] text-slate-500 dark:text-zinc-400';
      orderSpan.textContent = String(item.orderId || '');
      topRow.appendChild(numSpan);
      topRow.appendChild(orderSpan);

      var carP = document.createElement('p');
      carP.className = 'text-xs font-semibold text-slate-900 dark:text-white truncate mt-1';
      carP.textContent = String(item.carName || '');

      var dateP = document.createElement('p');
      dateP.className = 'text-[11px] text-slate-500 dark:text-zinc-400 truncate';
      dateP.textContent = String(item.drawDateDisplay || '');

      left.appendChild(topRow);
      left.appendChild(carP);
      left.appendChild(dateP);

      var right = document.createElement('div');
      right.className = 'text-right shrink-0 flex flex-col items-end gap-1';
      var badge = document.createElement('span');
      badge.className = 'inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold border border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400';
      badge.textContent = ca.pendingBadge || 'Pending';

      var refSpan = document.createElement('span');
      refSpan.className = 'font-mono-tabular text-[11px] text-slate-500 dark:text-zinc-400';
      refSpan.textContent = (item.paymentChannel ? String(item.paymentChannel) + ' · ' : '') + String(item.transactionRef || item.telebirrRef || '');

      right.appendChild(badge);
      right.appendChild(refSpan);
      card.appendChild(left);
      card.appendChild(right);
      pendingGridEl.appendChild(card);
    });

    showSold.forEach(function (item) {
      var dCard = document.createElement('div');
      dCard.className = 'rounded-2xl border border-emerald-500/40 bg-gradient-to-br from-[#0B1218] via-[#090D12] to-[#0D1A15] text-white p-4 shadow-md flex flex-col justify-between gap-3';

      var dHdr = document.createElement('div');
      dHdr.className = 'flex items-start justify-between gap-2 border-b border-emerald-500/20 pb-2.5';
      var dBrandWrap = document.createElement('div');
      var dTitle = document.createElement('p');
      dTitle.className = 'text-[11px] font-bold tracking-wide text-emerald-400';
      dTitle.textContent = ca.digitalTicketTitle || 'Yoni የመኪና ዕቁብ STAREX';
      var dSub = document.createElement('p');
      dSub.className = 'text-xs font-semibold text-white truncate mt-0.5';
      dSub.textContent = String(item.carName || '');
      dBrandWrap.appendChild(dTitle);
      dBrandWrap.appendChild(dSub);

      var dBadge = document.createElement('span');
      dBadge.className = 'rounded border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300 shrink-0';
      dBadge.textContent = ca.soldBadge || 'Sold';
      dHdr.appendChild(dBrandWrap);
      dHdr.appendChild(dBadge);

      var dBody = document.createElement('div');
      dBody.className = 'flex items-center justify-between gap-3';

      var dMeta = document.createElement('div');
      dMeta.className = 'min-w-0 space-y-1 text-xs';
      var dTicketNum = document.createElement('div');
      dTicketNum.className = 'font-mono-tabular text-2xl font-extrabold text-amber-400 tracking-tight';
      dTicketNum.textContent = String(item.displayTicket || ('#' + (item.ticketNumber || '')));

      var dOwner = document.createElement('p');
      dOwner.className = 'text-xs font-medium text-zinc-200 truncate';
      dOwner.textContent = custName + (custPhone ? ' · ' + custPhone : '');

      var dRef = document.createElement('p');
      dRef.className = 'font-mono-tabular text-[11px] text-zinc-400 truncate';
      dRef.textContent = (ca.refLabel || 'Ref') + ': ' + String(item.transactionRef || item.telebirrRef || item.orderId || '');

      var dDraw = document.createElement('p');
      dDraw.className = 'text-[11px] text-zinc-400 truncate';
      dDraw.textContent = String(item.drawDateDisplay || '');

      dMeta.appendChild(dTicketNum);
      dMeta.appendChild(dOwner);
      dMeta.appendChild(dRef);
      dMeta.appendChild(dDraw);

      var qrPayload = 'YONI-EKUB|' + String(item.orderId || '') + '|' + String(item.ticketNumber || '') + '|' + String(item.transactionRef || item.telebirrRef || '');
      var qrBox = document.createElement('div');
      qrBox.className = 'rounded-lg bg-white p-1.5 shrink-0';
      if (window.YoniTicketCard && typeof window.YoniTicketCard.createQrSvgElement === 'function') {
        qrBox.appendChild(window.YoniTicketCard.createQrSvgElement(qrPayload, 72));
      }

      dBody.appendChild(dMeta);
      dBody.appendChild(qrBox);

      var dlBtn = document.createElement('button');
      dlBtn.type = 'button';
      dlBtn.className = 'w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-2 text-xs font-semibold text-white transition-colors cursor-pointer';
      dlBtn.textContent = ca.downloadTicketPng || 'Download Ticket Image';
      dlBtn.addEventListener('click', function () {
        if (window.YoniTicketCard && typeof window.YoniTicketCard.downloadDigitalTicketPng === 'function') {
          window.YoniTicketCard.downloadDigitalTicketPng({
            ticketNumber: String(item.ticketNumber || ''),
            carName: String(item.carName || ''),
            drawDateDisplay: String(item.drawDateDisplay || ''),
            participantName: custName,
            phoneNumber: custPhone,
            orderId: String(item.orderId || ''),
            paymentChannel: String(item.paymentChannel || 'Telebirr'),
            transactionRef: String(item.transactionRef || item.telebirrRef || ''),
            status: String(item.status || 'PAID'),
            brandTitle: ca.digitalTicketTitle || 'Yoni የመኪና ዕቁብ STAREX',
          });
        }
      });

      dCard.appendChild(dHdr);
      dCard.appendChild(dBody);
      dCard.appendChild(dlBtn);
      var shareRow = document.createElement('div');
      shareRow.className = 'mt-2 grid grid-cols-2 gap-2';
      [
        { label: 'Telegram', url: 'https://t.me/share/url?text=' },
        { label: 'WhatsApp', url: 'https://wa.me/?text=' }
      ].forEach(function (platform) {
        var shareLink = document.createElement('a');
        shareLink.target = '_blank';
        shareLink.rel = 'noopener noreferrer';
        shareLink.className = 'inline-flex items-center justify-center rounded-lg border border-sky-500/40 px-3 py-2 text-xs font-semibold text-sky-700 dark:text-sky-300';
        shareLink.textContent = 'Share via ' + platform.label;
        var shareText = 'Official Yoni Car Equib ticket #' + String(item.ticketNumber || '').padStart(4, '0') +
          ' · ' + String(item.carName || '') + ' · ' + String(item.status || 'Confirmed') +
          ' · Verification: ' + String(item.orderId || '');
        shareLink.href = platform.url + encodeURIComponent(shareText);
        shareRow.appendChild(shareLink);
      });
      dCard.appendChild(shareRow);
      confirmedGridEl.appendChild(dCard);
    });
  }

  var customerPushCard = document.getElementById('customer-push-card');
  var customerPushHint = document.getElementById('customer-push-hint');
  var customerPushStatus = document.getElementById('customer-push-status');
  var customerPushEnableButton = document.getElementById('customer-push-enable');
  var customerPushDisableButton = document.getElementById('customer-push-disable');
  var customerPushNotNowButton = document.getElementById('customer-push-not-now');
  var customerPushState = {
    participantId: '',
    config: null,
    registration: null,
    subscription: null,
    initialized: false,
    loading: false,
    errorKey: '',
  };

  function setCustomerPushHint(key) {
    if (!customerPushHint) return;
    customerPushHint.setAttribute('data-customer-push-key', key || '');
    customerPushHint.textContent = key ? customerPushText(key) : '';
    customerPushHint.classList.toggle('hidden', !key);
  }

  function setCustomerPushStatus(key) {
    if (!customerPushStatus) return;
    customerPushStatus.setAttribute('data-customer-push-key', key || '');
    customerPushStatus.textContent = key ? customerPushText(key) : '';
    customerPushStatus.classList.toggle('hidden', !key);
  }

  function isIosWithoutInstalledApp() {
    var userAgent = navigator.userAgent || '';
    var isIos = /iPhone|iPad|iPod/i.test(userAgent) ||
      (navigator.platform === 'MacIntel' && Number(navigator.maxTouchPoints || 0) > 1);
    var standalone = Boolean(
      navigator.standalone ||
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches)
    );
    return isIos && !standalone;
  }

  function customerPushErrorKey(error) {
    var message = error && error.message ? error.message.toLowerCase() : '';
    if (message.indexOf('maximum of 5 devices') >= 0) return 'maxDevices';
    if (message.indexOf('too many push') >= 0) return 'rateLimited';
    if (message.indexOf('not configured') >= 0) return 'notConfigured';
    return 'subscribeError';
  }

  async function customerPushRequest(path, payload) {
    var options = {
      method: payload ? 'POST' : 'GET',
      credentials: 'same-origin',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    };
    if (payload) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(payload);
    }
    var response = await fetch(path, options);
    var data = await response.json().catch(function () { return {}; });
    if (!response.ok) {
      throw new Error(data.detail || 'Push notification request failed.');
    }
    return data;
  }

  function urlBase64ToUint8Array(value) {
    var padded = String(value || '').replace(/-/g, '+').replace(/_/g, '/');
    while (padded.length % 4) padded += '=';
    var raw = window.atob(padded);
    var output = new Uint8Array(raw.length);
    for (var index = 0; index < raw.length; index += 1) {
      output[index] = raw.charCodeAt(index);
    }
    return output;
  }

  function renderCustomerPushControls() {
    if (!customerPushCard) return;
    var supported = 'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window;
    var subscribed = Boolean(customerPushState.subscription);
    var denied = supported && Notification.permission === 'denied';
    var iosHint = isIosWithoutInstalledApp();
    var dismissKey = 'yoni_push_dismissed_until_' + customerPushState.participantId;
    var dismissedUntil = 0;
    try {
      dismissedUntil = Number(localStorage.getItem(dismissKey) || 0);
    } catch (error) {
      dismissedUntil = 0;
    }
    var snoozed = !subscribed && !denied && dismissedUntil > Date.now();
    var enabled = Boolean(customerPushState.config && customerPushState.config.enabled);
    customerPushCard.classList.toggle('hidden', !enabled || snoozed);
    if (!enabled || snoozed) return;

    if (customerPushState.errorKey) {
      if (customerPushEnableButton) customerPushEnableButton.classList.add('hidden');
      if (customerPushDisableButton) customerPushDisableButton.classList.add('hidden');
      if (customerPushNotNowButton) customerPushNotNowButton.classList.remove('hidden');
      setCustomerPushHint('');
      setCustomerPushStatus(customerPushState.errorKey);
      return;
    }

    if (customerPushEnableButton) {
      customerPushEnableButton.classList.toggle(
        'hidden',
        subscribed || denied || iosHint || !supported
      );
    }
    if (customerPushDisableButton) customerPushDisableButton.classList.toggle('hidden', !subscribed);
    if (customerPushNotNowButton) {
      customerPushNotNowButton.classList.toggle('hidden', subscribed);
    }

    if (!supported) {
      setCustomerPushHint('unsupported');
      setCustomerPushStatus('');
    } else if (denied) {
      setCustomerPushHint('deniedHint');
      setCustomerPushStatus('denied');
    } else if (iosHint) {
      setCustomerPushHint('iphoneHint');
      setCustomerPushStatus('');
    } else {
      setCustomerPushHint('');
      setCustomerPushStatus(subscribed ? 'on' : 'off');
    }
  }

  async function initializeCustomerPushControls(customer) {
    if (!customerPushCard) return;
    var participantId = String(customer && customer.id || '');
    if (!participantId) {
      customerPushCard.classList.add('hidden');
      customerPushState.participantId = '';
      customerPushState.initialized = false;
      return;
    }
    if (customerPushState.participantId === participantId && customerPushState.initialized) {
      renderCustomerPushControls();
      return;
    }
    if (customerPushState.loading) return;
    customerPushState.loading = true;
    customerPushState.participantId = participantId;
    customerPushState.config = null;
    customerPushState.errorKey = '';
    customerPushState.registration = null;
    customerPushState.subscription = null;
    try {
      var config = await customerPushRequest('/api/customer/push/public-key');
      customerPushState.config = config;
      if (!config.enabled) {
        customerPushState.initialized = true;
        customerPushCard.classList.add('hidden');
        return;
      }
      if ('serviceWorker' in navigator && 'PushManager' in window) {
        customerPushState.registration = await navigator.serviceWorker.register('/sw.js?v=20270101-push-broadcast', { scope: '/' });
        customerPushState.subscription =
          await customerPushState.registration.pushManager.getSubscription();
        if (customerPushState.subscription) {
          try {
            await customerPushRequest('/api/customer/push/subscribe', {
              endpoint: customerPushState.subscription.endpoint,
              keys: customerPushState.subscription.toJSON().keys,
              userAgent: navigator.userAgent || '',
            });
          } catch (error) {
            console.warn('Could not sync this device push subscription.', error);
          }
        }
      }
      customerPushState.initialized = true;
      renderCustomerPushControls();
    } catch (error) {
      customerPushState.config = { enabled: true };
      customerPushState.errorKey = customerPushErrorKey(error);
      customerPushState.initialized = true;
      renderCustomerPushControls();
    } finally {
      customerPushState.loading = false;
    }
  }

  if (customerPushEnableButton) {
    customerPushEnableButton.addEventListener('click', async function () {
      if (!customerPushState.config || !customerPushState.config.enabled) return;
      if (isIosWithoutInstalledApp()) {
        setCustomerPushHint('iphoneHint');
        return;
      }
      customerPushEnableButton.disabled = true;
      setCustomerPushHint('');
      setCustomerPushStatus('subscribing');
      try {
        var permissionPromise = Notification.permission === 'default'
          ? Notification.requestPermission()
          : Promise.resolve(Notification.permission);
        var permission = await permissionPromise;
        if (permission !== 'granted') {
          renderCustomerPushControls();
          return;
        }
        var registration = customerPushState.registration ||
          await navigator.serviceWorker.register('/sw.js?v=20270101-push-broadcast', { scope: '/' });
        var subscription = await registration.pushManager.getSubscription();
        if (!subscription) {
          subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(customerPushState.config.publicKey),
          });
        }
        await customerPushRequest('/api/customer/push/subscribe', {
          endpoint: subscription.endpoint,
          keys: subscription.toJSON().keys,
          userAgent: navigator.userAgent || '',
        });
        customerPushState.registration = registration;
        customerPushState.subscription = subscription;
        customerPushState.initialized = true;
        renderCustomerPushControls();
      } catch (error) {
        setCustomerPushHint('');
        setCustomerPushStatus(customerPushErrorKey(error));
      } finally {
        customerPushEnableButton.disabled = false;
      }
    });
  }

  if (customerPushDisableButton) {
    customerPushDisableButton.addEventListener('click', async function () {
      var subscription = customerPushState.subscription;
      if (!subscription) return;
      customerPushDisableButton.disabled = true;
      try {
        await customerPushRequest('/api/customer/push/unsubscribe', {
          endpoint: subscription.endpoint,
        });
        await subscription.unsubscribe();
        customerPushState.subscription = null;
        renderCustomerPushControls();
      } catch (error) {
        setCustomerPushHint('');
        setCustomerPushStatus('unsubscribeError');
      } finally {
        customerPushDisableButton.disabled = false;
      }
    });
  }

  if (customerPushNotNowButton) {
    customerPushNotNowButton.addEventListener('click', function () {
      var dismissKey = 'yoni_push_dismissed_until_' + customerPushState.participantId;
      try {
        localStorage.setItem(dismissKey, String(Date.now() + 14 * 24 * 60 * 60 * 1000));
      } catch (error) {
        console.warn('Could not save the push notification reminder preference.', error);
      }
      customerPushCard.classList.add('hidden');
    });
  }

  function syncCustomerAuthUI() {
    var authed = Boolean(customerSessionState && customerSessionState.authenticated && customerSessionState.customer);
    var cust = authed ? customerSessionState.customer : null;
    if (authed) {
      initializeCustomerPushControls(cust);
    } else if (customerPushCard) {
      customerPushCard.classList.add('hidden');
      customerPushState.participantId = '';
      customerPushState.initialized = false;
      customerPushState.subscription = null;
    }
    var msgs = Array.isArray(customerSessionState.messages) ? customerSessionState.messages : [];
    var unreadCount = typeof customerSessionState.unreadMessageCount === 'number'
      ? customerSessionState.unreadMessageCount
      : msgs.filter(function (m) { return !m.read; }).length;

    var navOut = document.getElementById('nav-auth-logged-out');
    var navIn = document.getElementById('nav-auth-logged-in');
    var navName = document.getElementById('nav-auth-user-name');
    var navPhone = document.getElementById('nav-auth-user-phone');
    var navMsgBadge = document.getElementById('nav-messages-badge');
    if (navOut) {
      navOut.classList.toggle('hidden', authed);
      navOut.classList.toggle('sm:inline-flex', !authed);
    }
    if (navIn) {
      navIn.classList.toggle('hidden', !authed);
      navIn.classList.toggle('inline-flex', authed);
    }
    if (navName) navName.textContent = cust ? String(cust.participantName || '') : '';
    if (navPhone) navPhone.textContent = cust ? ('(' + String(cust.maskedPhone || '') + ')') : '';
    if (navMsgBadge) {
      navMsgBadge.textContent = String(unreadCount);
      navMsgBadge.classList.toggle('hidden', !authed || unreadCount <= 0);
    }

    var mobOut = document.getElementById('mobile-auth-logged-out');
    var mobIn = document.getElementById('mobile-auth-logged-in');
    var mobName = document.getElementById('mobile-auth-user-name');
    var mobPhone = document.getElementById('mobile-auth-user-phone');
    var mobMsgBadge = document.getElementById('mobile-messages-badge');
    if (mobOut) {
      mobOut.classList.toggle('hidden', authed);
      mobOut.classList.toggle('w-full', !authed);
      mobOut.classList.toggle('inline-flex', !authed);
    }
    if (mobIn) mobIn.classList.toggle('hidden', !authed);
    if (mobName) mobName.textContent = cust ? String(cust.participantName || '') : '';
    if (mobPhone) mobPhone.textContent = cust ? String(cust.phoneNumber || '') : '';
    if (mobMsgBadge) {
      mobMsgBadge.textContent = String(unreadCount);
      mobMsgBadge.classList.toggle('hidden', !authed || unreadCount <= 0);
    }

    var hdrAuthed = document.getElementById('my-tickets-header-authed');
    var hdrGuest = document.getElementById('my-tickets-header-guest');
    var guestBox = document.getElementById('my-tickets-guest-box');
    var authedBox = document.getElementById('my-tickets-authed-box');
    var uName = document.getElementById('my-tickets-user-name');
    var uPhone = document.getElementById('my-tickets-user-phone');
    var acctLabel = document.getElementById('dashboard-account-label');
    var privateDashboard = document.getElementById('dashboard');

    if (privateDashboard) privateDashboard.classList.toggle('hidden', !authed);
    if (hdrAuthed) {
      hdrAuthed.classList.toggle('hidden', !authed);
      hdrAuthed.classList.toggle('flex', authed);
    }
    if (hdrGuest) {
      hdrGuest.classList.toggle('hidden', authed);
      hdrGuest.classList.toggle('flex', !authed);
    }
    if (guestBox) guestBox.classList.toggle('hidden', authed);
    if (authedBox) authedBox.classList.toggle('hidden', !authed);
    if (uName) uName.textContent = cust ? String(cust.participantName || '') : '';
    if (uPhone) uPhone.textContent = cust ? ('(' + String(cust.phoneNumber || '') + ')') : '';
    if (acctLabel) {
      acctLabel.textContent = cust
        ? (String(cust.participantName || '') + ' · ' + String(cust.phoneNumber || ''))
        : '+251 911 482 910';
    }

    renderMyTicketsGrid();
    renderCustomerMessages();
  }

  async function refreshCustomerSession() {
    try {
      var res = await fetch('/api/customer/me', { credentials: 'same-origin' });
      if (!res.ok) return;
      var data = await res.json();
      customerSessionState = {
        authenticated: Boolean(data.authenticated && data.customer),
        customer: data.customer || null,
        orders: Array.isArray(data.orders) ? data.orders : [],
        pendingTickets: Array.isArray(data.pendingTickets) ? data.pendingTickets : [],
        soldTickets: Array.isArray(data.soldTickets) ? data.soldTickets : [],
        rejectedOrders: Array.isArray(data.rejectedOrders) ? data.rejectedOrders : [],
        messages: Array.isArray(data.messages) ? data.messages : [],
        unreadMessageCount: typeof data.unreadMessageCount === 'number' ? data.unreadMessageCount : 0,
      };
      syncCustomerAuthUI();
    } catch (_) {}
  }

  document.querySelectorAll('[data-open-auth]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var tab = btn.getAttribute('data-open-auth') || 'login';
      pendingCheckoutLotteryId = null;
      openAuthModal(tab, '');
      if (mobileDrawer && !mobileDrawer.classList.contains('hidden') && mobileMenuBtn) {
        mobileMenuBtn.click();
      }
    });
  });

  document.querySelectorAll('[data-open-my-tickets]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (mobileDrawer && !mobileDrawer.classList.contains('hidden') && mobileMenuBtn) {
        mobileMenuBtn.click();
      }
      var el = document.getElementById('my-tickets') || document.getElementById('dashboard');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        window.location.href = '/?section=dashboard&lang=' + lang;
      }
    });
  });

  document.querySelectorAll('[data-open-messages]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (mobileDrawer && !mobileDrawer.classList.contains('hidden') && mobileMenuBtn) {
        mobileMenuBtn.click();
      }
      var el = document.getElementById('customer-messages') || document.getElementById('my-tickets') || document.getElementById('dashboard');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        window.location.href = '/?section=dashboard&lang=' + lang;
      }
    });
  });

  var markAllMsgsBtn = document.getElementById('cust-mark-all-read-btn');
  if (markAllMsgsBtn) {
    markAllMsgsBtn.addEventListener('click', function () {
      markCustomerMessageRead(null, true);
    });
  }

  document.querySelectorAll('[data-customer-logout]').forEach(function (btn) {
    btn.addEventListener('click', async function () {
      try {
        await fetch('/api/customer/logout', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'X-Requested-With': 'XMLHttpRequest' },
        });
      } catch (_) {}
      customerSessionState = {
        authenticated: false,
        customer: null,
        orders: [],
        pendingTickets: [],
        soldTickets: [],
        rejectedOrders: [],
        messages: [],
        unreadMessageCount: 0,
      };
      pendingCheckoutLotteryId = null;
      syncCustomerAuthUI();
      if (mobileDrawer && !mobileDrawer.classList.contains('hidden') && mobileMenuBtn) {
        mobileMenuBtn.click();
      }
    });
  });

  if (authTabLoginBtn) authTabLoginBtn.addEventListener('click', function () { setAuthTab('login'); });
  if (authTabRegisterBtn) authTabRegisterBtn.addEventListener('click', function () { setAuthTab('register'); });
  if (closeAuthBtn) closeAuthBtn.addEventListener('click', function () { closeAuthModal(true); });
  if (authModal) {
    authModal.addEventListener('click', function (e) {
      if (e.target === authModal) closeAuthModal(true);
    });
  }
  if (authSwitchCta) {
    authSwitchCta.addEventListener('click', function () {
      var next = authSwitchCta.getAttribute('data-switch-target') || 'register';
      setAuthTab(next);
    });
  }
  document.querySelectorAll('[data-my-tickets-filter]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      myTicketsFilter = btn.getAttribute('data-my-tickets-filter') || 'all';
      document.querySelectorAll('[data-my-tickets-filter]').forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('bg-emerald-600', on);
        b.classList.toggle('text-white', on);
        b.classList.toggle('text-slate-600', !on);
        b.classList.toggle('dark:text-zinc-400', !on);
      });
      renderMyTicketsGrid();
    });
  });

  if (authForm) {
    authForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      showAuthError('', null);
      var nameVal = (authFullNameInput ? authFullNameInput.value : '').trim();
      var countryVal = (authCountryInput ? authCountryInput.value : '').trim();
      var phoneVal = (authPhoneInput ? authPhoneInput.value : '').trim();
      var pinVal = (authPinInput ? authPinInput.value : '').trim();

      if (authTab === 'register' && nameVal.length < 2) {
        showAuthError(ca.invalidNameErr || 'Please enter your full name (at least 2 characters).', null);
        return;
      }
      if (authTab === 'register' && countryVal.length < 2) {
        showAuthError(ca.invalidCountryErr || 'Please enter your Country / Region.', null);
        if (authCountryInput) authCountryInput.focus();
        return;
      }
      if (!isValidEthioMobile(phoneVal)) {
        showAuthError(ca.invalidPhoneErr || 'Enter a valid Ethiopian phone number (+251..., 09..., or 07...).', null);
        return;
      }
      if (!/^\d{4}$/.test(pinVal)) {
        showAuthError(ca.invalidPinErr || 'PIN must be exactly 4 digits.', null);
        return;
      }

      var normalizedPhone = normalizeEthioMobile(phoneVal);
      if (authSubmitBtn) authSubmitBtn.disabled = true;
      if (authSubmitLabel) {
        authSubmitLabel.textContent = authTab === 'register'
          ? (ca.registering || 'Creating Account...')
          : (ca.loggingIn || 'Logging in...');
      }

      try {
        var endpoint = authTab === 'register' ? '/api/customer/register' : '/api/customer/login';
        var payload = authTab === 'register'
          ? {
              fullName: nameVal,
              location: authLocationInput ? authLocationInput.value.trim() : '',
              country: countryVal,
              phoneNumber: normalizedPhone,
              pin: pinVal,
            }
          : { phoneNumber: normalizedPhone, pin: pinVal };

        var res = await fetch(endpoint, {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          body: JSON.stringify(payload),
        });
        var data = await res.json().catch(function () { return {}; });
        if (!res.ok) {
          var sw = data.code === 'NOT_REGISTERED'
            ? 'register'
            : (data.code === 'ALREADY_REGISTERED' ? 'login' : null);
          showAuthError(data.detail || 'Authentication failed.', sw);
          return;
        }

        var resumeLotteryId = pendingCheckoutLotteryId;
        pendingCheckoutLotteryId = null;
        if (resumeLotteryId) {
          try {
            window.sessionStorage.setItem(pendingCheckoutStorageKey, resumeLotteryId);
          } catch (error) {
            console.warn('Could not preserve the pending checkout after login.', error);
            customerSessionState = {
              authenticated: Boolean(data.authenticated && data.customer),
              customer: data.customer || null,
              orders: Array.isArray(data.orders) ? data.orders : [],
              pendingTickets: Array.isArray(data.pendingTickets) ? data.pendingTickets : [],
              soldTickets: Array.isArray(data.soldTickets) ? data.soldTickets : [],
              rejectedOrders: Array.isArray(data.rejectedOrders) ? data.rejectedOrders : [],
              messages: Array.isArray(data.messages) ? data.messages : [],
              unreadMessageCount: typeof data.unreadMessageCount === 'number' ? data.unreadMessageCount : 0,
            };
            syncCustomerAuthUI();
            closeAuthModal(false);
            openCheckout(resumeLotteryId);
            return;
          }
        }
        window.location.reload();
      } catch (_) {
        showAuthError('Network error. Please try again.', null);
      } finally {
        if (authSubmitBtn) authSubmitBtn.disabled = false;
        if (authSubmitLabel) {
          authSubmitLabel.textContent = authTab === 'register'
            ? (ca.registerBtn || 'Create Account & Login')
            : (ca.loginBtn || 'Login');
        }
      }
    });
  }

  setInterval(function () {
    if (customerSessionState && customerSessionState.authenticated) {
      refreshCustomerSession();
    }
  }, 25000);

  syncCustomerAuthUI();
  try {
    var resumeLotteryId = window.sessionStorage.getItem(pendingCheckoutStorageKey);
    if (resumeLotteryId) {
      window.sessionStorage.removeItem(pendingCheckoutStorageKey);
      if (customerSessionState.authenticated) {
        window.setTimeout(function () {
          openCheckout(resumeLotteryId);
        }, 0);
      }
    }
  } catch (error) {
    console.warn('Could not restore the pending checkout after login.', error);
  }
})();
