(function () {
  var bootEl = document.getElementById('portal-boot-data');
  var boot = bootEl ? JSON.parse(bootEl.textContent || '{}') : {};
  var auditDataEl = document.getElementById('operator-audit-log-data');
  var initialAuditLogs = auditDataEl ? JSON.parse(auditDataEl.textContent || '[]') : [];
  var LANG_STORAGE_KEY = 'ethio_car_lottery_lang';
  var i18nEl = document.getElementById('operator-i18n-data');
  var operatorI18n = i18nEl ? JSON.parse(i18nEl.textContent || '{}') : {};
  var vehicleImageI18nEl = document.getElementById('vehicle-image-i18n-data');
  var vehicleImageI18n = vehicleImageI18nEl ? JSON.parse(vehicleImageI18nEl.textContent || '{}') : {};
  var offlineCountryI18nEl = document.getElementById('offline-country-i18n-data');
  var offlineCountryI18n = offlineCountryI18nEl ? JSON.parse(offlineCountryI18nEl.textContent || '{}') : {};
  var tableScrollI18nEl = document.getElementById('table-scroll-i18n-data');
  var tableScrollI18n = tableScrollI18nEl ? JSON.parse(tableScrollI18nEl.textContent || '{}') : {};
  document.querySelectorAll('link[rel~="stylesheet"]').forEach(function (link) {
    var href = link.getAttribute('href') || '';
    if (href.indexOf('/static/css/styles.css') === -1) return;
    var stylesheetUrl = new URL(href, window.location.href);
    stylesheetUrl.searchParams.set('v', '20270101-winner-location');
    link.href = stylesheetUrl.toString();
  });
  var manualWinnerI18n = {
    en: {
      navTitle: 'Record Winner', pageTitle: 'Record Winner',
      pageDescription: 'Select a lottery and record the paid ticket selected during your TikTok live.',
      lottery: 'Lottery', chooseLottery: 'Choose a lottery', ticketNumber: 'Winning ticket number',
      ticketPlaceholder: 'For example, 0001', previewTicket: 'Find ticket holder', checkingTicket: 'Checking...',
      drawTime: 'Draw date and time', tiktokLink: 'TikTok live link', prizeName: 'Prize or car name',
      optionalNote: 'Optional note', correctionReason: 'Written correction reason',
      extraWinners: 'Optional second and third prize winners', secondTicket: 'Second-prize ticket number',
      secondPrize: 'Second-prize name', thirdTicket: 'Third-prize ticket number', thirdPrize: 'Third-prize name',
      previewHeading: 'Confirm the ticket holder', holder: 'Ticket holder', maskedPhone: 'Phone',
      region: 'Country / Region', orderReference: 'Order reference', confirmPublish: 'Confirm and publish winner',
      confirmCorrection: 'Review correction', saveCorrection: 'Save correction',
      secondConfirmation: 'This will close the lottery and publish the winner to customers.',
      publishNow: 'Publish winner', cancel: 'Cancel', historyTitle: 'Recorded winners',
      emptyHistory: 'No manual winners have been recorded yet.', actions: 'Actions',
      correctWinner: 'Correct winner', savingWinner: 'Publishing winner...', savingCorrection: 'Saving correction...',
      successWinner: 'Winner recorded and published.', successCorrection: 'Winner correction saved.',
      resultsTitle: 'Results History', source: 'Source', operator: 'Operator', sourceManual: 'Manual', sourceAutomatic: 'Automatic',
      watch: 'Watch', chooseLotteryError: 'Choose a lottery first.',
      voided: 'Voided', adminCorrect: 'Correct winner', adminVoid: 'Flag / void winner',
      auditDetails: 'Audit details',
      autoDrawDisabled: 'Automatic drawing is disabled. Operators record winners manually.',
      adminReasonPrompt: 'Enter the required written reason:', adminTicketPrompt: 'Corrected winning ticket number:',
      adminTiktokPrompt: 'Corrected TikTok HTTPS link:', adminPrizePrompt: 'Corrected prize or car name:',
      adminConfirmCorrection: 'Save this winner correction?', adminConfirmVoid: 'Void this winner and remove it from the public Winners page?',
      adminActionFailed: 'The admin winner action failed.',
      enterTicketError: 'Enter a ticket number using digits only.',
      previewRequired: 'Find and verify the ticket holder before publishing.',
      futureDateError: 'Draw date and time cannot be in the future.',
      timezoneError: 'Enter a valid draw date and time.',
      correctionReasonError: 'A written correction reason is required.',
      ticketNumberInvalid: 'Enter a valid ticket number from 0001 to 2000.',
      ticketRangeError: 'That ticket number is outside this lottery’s ticket range.',
      ticketNotSold: 'That ticket is not sold and paid in this lottery.',
      lotteryHasWinner: 'This lottery already has a winner.',
      ticketDuplicate: 'A ticket cannot be used more than once.',
      ticketAlreadyUsed: 'That ticket has already been used for a winner.',
      tiktokInvalid: 'Enter a valid HTTPS TikTok link.',
      onlyAdminsCorrect: 'Only admins can correct winners after 24 hours.',
      lotteryNotOwned: 'You do not manage this lottery.',
      winnerNotOwned: 'You do not manage this winner.',
      lotteryCannotAccept: 'This lottery cannot accept a winner.',
      manualWinnerMissing: 'Manual winner not found.',
      voidedWinner: 'A voided winner cannot be corrected.',
      anotherWinnerExists: 'This lottery already has another winner.',
      prizeNameRequired: 'Enter a prize or car name.',
      extraWinnerLimit: 'Only second and third prize winners are allowed.',
      extraTicketError: 'Enter both a ticket number and prize name for each extra winner.',
      requestFailed: 'The winner could not be saved. Please try again.'
    },
    am: {
      navTitle: 'አሸናፊን መዝግብ', pageTitle: 'አሸናፊን መዝግብ',
      pageDescription: 'ዕጣ ይምረጡና በቲክቶክ ቀጥታ ስርጭት የተመረጠውን የተከፈለ ቲኬት ይመዝግቡ።',
      lottery: 'ዕጣ', chooseLottery: 'ዕጣ ይምረጡ', ticketNumber: 'አሸናፊ የቲኬት ቁጥር',
      ticketPlaceholder: 'ለምሳሌ 0001', previewTicket: 'የቲኬት ባለቤቱን ፈልግ', checkingTicket: 'በመፈተሽ ላይ...',
      drawTime: 'የዕጣ ቀንና ሰዓት', tiktokLink: 'የቲክቶክ ቀጥታ ስርጭት አገናኝ',
      prizeName: 'የሽልማት ወይም የመኪና ስም', optionalNote: 'አማራጭ ማስታወሻ',
      correctionReason: 'የጽሑፍ ማስተካከያ ምክንያት', extraWinners: 'አማራጭ የሁለተኛና ሶስተኛ ሽልማት አሸናፊዎች',
      secondTicket: 'የሁለተኛ ሽልማት ቲኬት ቁጥር', secondPrize: 'የሁለተኛ ሽልማት ስም',
      thirdTicket: 'የሶስተኛ ሽልማት ቲኬት ቁጥር', thirdPrize: 'የሶስተኛ ሽልማት ስም',
      previewHeading: 'የቲኬት ባለቤቱን ያረጋግጡ', holder: 'የቲኬት ባለቤት', maskedPhone: 'ስልክ',
      region: 'አገር / ክልል', orderReference: 'የትዕዛዝ ማጣቀሻ',
      confirmPublish: 'አሸናፊውን አረጋግጥና አትም',
      confirmCorrection: 'ማስተካከያውን ገምግም', saveCorrection: 'ማስተካከያውን አስቀምጥ',
      secondConfirmation: 'ይህ ዕጣውን ይዘጋል እና አሸናፊውን ለደንበኞች ያሳያል።',
      publishNow: 'አሸናፊውን አትም', cancel: 'ሰርዝ', historyTitle: 'የተመዘገቡ አሸናፊዎች',
      emptyHistory: 'እስካሁን በእጅ የተመዘገበ አሸናፊ የለም።', actions: 'ድርጊቶች',
      correctWinner: 'አሸናፊውን አስተካክል', savingWinner: 'አሸናፊውን በማተም ላይ...',
      savingCorrection: 'ማስተካከያውን በማስቀመጥ ላይ...', successWinner: 'አሸናፊው ተመዝግቦ ታትሟል።',
      successCorrection: 'የአሸናፊው ማስተካከያ ተቀምጧል።', resultsTitle: 'የውጤት ታሪክ',
      source: 'ምንጭ', operator: 'ኦፕሬተር', sourceManual: 'በእጅ', sourceAutomatic: 'በራስ-ሰር', watch: 'ይመልከቱ',
      voided: 'ውድቅ ተደርጓል', adminCorrect: 'አሸናፊውን አስተካክል',
      auditDetails: 'የኦዲት ዝርዝሮች',
      adminVoid: 'አሸናፊን ምልክት አድርግ / ውድቅ አድርግ',
      autoDrawDisabled: 'በራስ-ሰር ዕጣ ማካሄድ ተሰናክሏል። ኦፕሬተሮች አሸናፊዎችን በእጅ ይመዘግባሉ።',
      adminReasonPrompt: 'የጽሑፍ ምክንያቱን ያስገቡ።', adminTicketPrompt: 'የተስተካከለ አሸናፊ ቲኬት ቁጥር፦',
      adminTiktokPrompt: 'የተስተካከለ የቲክቶክ HTTPS አገናኝ፦', adminPrizePrompt: 'የተስተካከለ የሽልማት ወይም የመኪና ስም፦',
      adminConfirmCorrection: 'ይህን የአሸናፊ ማስተካከያ ያስቀምጡ?', adminConfirmVoid: 'ይህን አሸናፊ ውድቅ አድርገው ከደንበኞች ገጽ ያስወግዱ?',
      adminActionFailed: 'የአስተዳዳሪው የአሸናፊ ድርጊት አልተሳካም።',
      chooseLotteryError: 'መጀመሪያ ዕጣ ይምረጡ።', enterTicketError: 'ቁጥር ብቻ በመጠቀም የቲኬት ቁጥር ያስገቡ።',
      previewRequired: 'ከማተምዎ በፊት የቲኬት ባለቤቱን ያረጋግጡ።',
      futureDateError: 'የዕጣው ቀንና ሰዓት ወደፊት መሆን አይችልም።',
      timezoneError: 'ትክክለኛ የዕጣ ቀንና ሰዓት ያስገቡ።',
      correctionReasonError: 'የጽሑፍ ማስተካከያ ምክንያት ያስፈልጋል።',
      ticketNumberInvalid: 'ከ0001 እስከ 2000 ያለ ትክክለኛ የቲኬት ቁጥር ያስገቡ።',
      ticketRangeError: 'የቲኬት ቁጥሩ ከዚህ ዕጣ ክልል ውጭ ነው።',
      ticketNotSold: 'ይህ ቲኬት በዚህ ዕጣ ውስጥ አልተሸጠም ወይም አልተከፈለም።',
      lotteryHasWinner: 'ይህ ዕጣ አስቀድሞ አሸናፊ አለው።',
      ticketDuplicate: 'አንድ ቲኬት ከአንድ ጊዜ በላይ መጠቀም አይቻልም።',
      ticketAlreadyUsed: 'ይህ ቲኬት አስቀድሞ ለአሸናፊ ተጠቅሟል።',
      tiktokInvalid: 'ትክክለኛ የHTTPS ቲክቶክ አገናኝ ያስገቡ።',
      onlyAdminsCorrect: 'ከ24 ሰዓት በኋላ አስተዳዳሪዎች ብቻ አሸናፊን ማስተካከል ይችላሉ።',
      lotteryNotOwned: 'ይህን ዕጣ ማስተዳደር አይችሉም።',
      winnerNotOwned: 'ይህን አሸናፊ ማስተዳደር አይችሉም።',
      lotteryCannotAccept: 'ይህ ዕጣ አሸናፊ መቀበል አይችልም።',
      manualWinnerMissing: 'በእጅ የተመዘገበው አሸናፊ አልተገኘም።',
      voidedWinner: 'ውድቅ የተደረገ አሸናፊ ማስተካከል አይቻልም።',
      anotherWinnerExists: 'ይህ ዕጣ ሌላ አሸናፊ አስቀድሞ አለው።',
      prizeNameRequired: 'የሽልማት ወይም የመኪና ስም ያስገቡ።',
      extraWinnerLimit: 'የሁለተኛና ሶስተኛ ሽልማት አሸናፊዎች ብቻ ይጨምሩ።',
      extraTicketError: 'ለእያንዳንዱ ተጨማሪ አሸናፊ የቲኬት ቁጥርና የሽልማት ስም ያስገቡ።',
      requestFailed: 'አሸናፊውን ማስቀመጥ አልተቻለም። እንደገና ይሞክሩ።'
    },
    om: {
      navTitle: "Mo'ataa Galmeessi", pageTitle: "Mo'ataa Galmeessi",
      pageDescription: 'Lootoo filadhaa; tikeetii kaffalame kan tamsaasa TikTok kallattii irratti filatame galmeessaa.',
      lottery: 'Lootoo', chooseLottery: 'Lootoo filadhaa', ticketNumber: 'Lakkoofsa tikeetii mo’ataa',
      ticketPlaceholder: 'Fakkeenyaaf 0001', previewTicket: 'Abbaa tikeetii barbaadi', checkingTicket: 'Mirkaneessaa jira...',
      drawTime: 'Guyyaa fi sa’aatii tirannaa', tiktokLink: 'Hidhaa TikTok kallattii',
      prizeName: 'Maqaa badhaasaa ykn konkolaataa', optionalNote: 'Yaadannoo filannoo',
      correctionReason: 'Sababa sirreeffamaa barreeffamaa', extraWinners: 'Mo’attoota badhaasa 2ffaa fi 3ffaa filannoo',
      secondTicket: 'Lakkoofsa tikeetii badhaasa 2ffaa', secondPrize: 'Maqaa badhaasa 2ffaa',
      thirdTicket: 'Lakkoofsa tikeetii badhaasa 3ffaa', thirdPrize: 'Maqaa badhaasa 3ffaa',
      previewHeading: 'Abbaa tikeetii mirkaneessaa', holder: 'Abbaa tikeetii', maskedPhone: 'Bilbila',
      region: 'Biyya / Naannoo', orderReference: 'Wabii ajajaa',
      confirmPublish: "Mo'ataa mirkaneessiitii maxxansi",
      confirmCorrection: 'Sirreeffama ilaali', saveCorrection: 'Sirreeffama olkaa’i',
      secondConfirmation: 'Kun lootoo ni cufa; mo’ataa maamiltootaaf ni maxxansa.',
      publishNow: "Mo'ataa maxxansi", cancel: 'Dhiisi', historyTitle: 'Mo’attoota galmaa’an',
      emptyHistory: "Ammaaf mo'ataan harkaan galmaa'e hin jiru.", actions: 'Gochaalee',
      correctWinner: "Mo'ataa sirreessi", savingWinner: "Mo'ataa maxxansaa jira...",
      savingCorrection: 'Sirreeffama olkaa’aa jira...', successWinner: "Mo'ataan galmaa'ee maxxanfame.",
      successCorrection: "Sirreeffamni mo'ataa olkaa'ame.", resultsTitle: 'Seenaa Bu’aawwanii',
      source: 'Madda', operator: 'Ooppireetara', sourceManual: 'Harkaan', sourceAutomatic: 'Ofumaan', watch: 'Ilaali',
      voided: 'Haqame', adminCorrect: "Mo'ataa sirreessi", adminVoid: "Mo'ataa mallatteessi / haqi",
      auditDetails: 'Odeeffannoo odiitii',
      autoDrawDisabled: 'Tirannaan ofumaan cufameera. Ooppireetaronni mo’attoota harkaan galmeessu.',
      adminReasonPrompt: 'Sababa barreeffamaa barbaachisaa galchaa:', adminTicketPrompt: 'Lakkoofsa tikeetii mo’ataa sirreeffame:',
      adminTiktokPrompt: 'Hidhaa TikTok HTTPS sirreeffame:', adminPrizePrompt: 'Maqaa badhaasaa ykn konkolaataa sirreeffame:',
      adminConfirmCorrection: 'Sirreeffama mo’ataa kana olkaa’aa?', adminConfirmVoid: 'Mo’ataa kana haqxee fuula Mo’attootaa irraa balleessuu?',
      adminActionFailed: "Gocha bulchiinsa mo'ataa hin milkoofne.",
      chooseLotteryError: 'Dura lootoo filadhaa.', enterTicketError: 'Lakkoofsa tikeetii lakkoofsota qofa fayyadamuun galchaa.',
      previewRequired: "Maxxansuu dura abbaa tikeetii barbaadaatii mirkaneessaa.",
      futureDateError: 'Guyyaa fi sa’aatiin tirannaa gara fuulduraa ta’uu hin danda’u.',
      timezoneError: 'Guyyaa fi sa’aatii tirannaa sirrii galchaa.',
      correctionReasonError: 'Sababni sirreeffamaa barreeffamaan barbaachisaadha.',
      ticketNumberInvalid: 'Lakkoofsa tikeetii sirrii 0001 hanga 2000 galchaa.',
      ticketRangeError: 'Lakkoofsi tikeetii daangaa lootoo kanaa ala jira.',
      ticketNotSold: 'Tikeetiin kun lootoo kana keessatti hin gurguramne ykn kaffalame.',
      lotteryHasWinner: 'Lootoon kun duraanuu mo’ataa qaba.',
      ticketDuplicate: 'Tikeetii tokko yeroo tokkoo ol fayyadamuun hin danda’amu.',
      ticketAlreadyUsed: 'Tikeetiin kun duraanuu mo’ataa ta’uuf fayyadameera.',
      tiktokInvalid: 'Hidhaa TikTok HTTPS sirrii galchaa.',
      onlyAdminsCorrect: 'Sa’aatii 24 booda bulchitoonni qofa mo’ataa sirreessuu danda’u.',
      lotteryNotOwned: 'Lootoo kana bulchuu hin dandeessan.',
      winnerNotOwned: "Mo'ataa kana bulchuu hin dandeessan.",
      lotteryCannotAccept: 'Lootoon kun mo’ataa fudhachuu hin danda’u.',
      manualWinnerMissing: "Mo'ataan harkaan galmaa'e hin argamne.",
      voidedWinner: "Mo'ataa haqame sirreessuun hin danda'amu.",
      anotherWinnerExists: 'Lootoon kun duraanuu mo’ataa biraa qaba.',
      prizeNameRequired: 'Maqaa badhaasaa ykn konkolaataa galchaa.',
      extraWinnerLimit: 'Mo’attoota badhaasa 2ffaa fi 3ffaa qofa galchaa.',
      extraTicketError: 'Mo’ataa dabalataa hundaaf lakkoofsa tikeetii fi maqaa badhaasaa galchaa.',
      requestFailed: "Mo'ataa olkaa'uun hin danda'amne. Irra deebi'aa yaalaa."
    }
  };
  var operatorSectionI18nEl = document.getElementById('operator-section-i18n-data');
  var operatorSectionI18n = operatorSectionI18nEl ? JSON.parse(operatorSectionI18nEl.textContent || '{}') : {};
  var isOperatorPortal = Boolean(document.getElementById('company-mobile-drawer')) && !boot.isAdmin;
  var operatorSectionConfigs = null;
  var operatorSectionLoads = {};
  var manualWinnerData = null;
  var manualWinnerErrorKey = null;
  var broadcastPushI18n = {
    en: {
      pushFree: 'Push notification',
      inAppPush: 'In-App + Push',
      notReachableByPush: 'not reachable by push',
      pushDelivered: 'Push delivered',
      noPushEnabled: 'No push enabled (inbox only)',
      membersPushEnabled: 'Members with push enabled',
      pushCoverageHint: 'More members enable push when the banner is shown after login.',
      smsCostNote: 'SMS costs money per message.',
      pushNotConfigured: 'Web Push notifications are not configured. Choose SMS or contact support.',
      pushDiagnostic: {
        VAPID_PUBLIC_KEY_MISSING: 'VAPID_PUBLIC_KEY missing',
        VAPID_PRIVATE_KEY_MISSING: 'VAPID_PRIVATE_KEY missing',
        VAPID_SUBJECT_MISSING: 'VAPID_SUBJECT missing',
        VAPID_SUBJECT_INVALID: 'VAPID_SUBJECT must start with mailto: or https:',
        VAPID_PRIVATE_KEY_FILE_NOT_FOUND: 'VAPID_PRIVATE_KEY file not found at {path}',
        VAPID_PRIVATE_KEY_FILE_UNREADABLE: 'VAPID_PRIVATE_KEY file is not readable at {path}',
        VAPID_PRIVATE_KEY_INVALID: 'VAPID_PRIVATE_KEY invalid',
        VAPID_PUBLIC_KEY_INVALID: 'VAPID_PUBLIC_KEY invalid',
        VAPID_KEY_PAIR_INVALID: 'VAPID key pair invalid',
        VAPID_LIBRARY_UNAVAILABLE: 'Web Push library unavailable',
      },
      urlLabel: 'Notification link (optional)',
      urlHint: 'Use a site link such as /dashboard or /lottery/ID.',
      invalidUrl: 'Use a site link beginning with /, such as /dashboard.',
      pushBodyLimitHint: 'Push notifications show up to 120 characters of the message.',
    },
    am: {
      pushFree: 'የፑሽ ማሳወቂያ',
      inAppPush: 'በመተግበሪያ + ፑሽ',
      notReachableByPush: 'በፑሽ ማሳወቂያ ሊደርስ አልቻለም',
      pushDelivered: 'የፑሽ ማሳወቂያ ደርሷል',
      noPushEnabled: 'ፑሽ ያልነቃባቸው (በመተግበሪያ ውስጥ ብቻ)',
      membersPushEnabled: 'ፑሽ ያነቁ አባላት',
      pushCoverageHint: 'ከገቡ በኋላ የማሳወቂያ ባነሩ ሲታይ ብዙ አባላት ፑሽን ያነቃሉ።',
      smsCostNote: 'SMS በእያንዳንዱ መልዕክት ወጪ አለው።',
      pushNotConfigured: 'የድር ፑሽ ማሳወቂያዎች አልተዋቀሩም። SMS ይምረጡ ወይም ድጋፍን ያግኙ።',
      pushDiagnostic: {
        VAPID_PUBLIC_KEY_MISSING: 'VAPID_PUBLIC_KEY የለም',
        VAPID_PRIVATE_KEY_MISSING: 'VAPID_PRIVATE_KEY የለም',
        VAPID_SUBJECT_MISSING: 'VAPID_SUBJECT የለም',
        VAPID_SUBJECT_INVALID: 'VAPID_SUBJECT በ mailto: ወይም https: መጀመር አለበት',
        VAPID_PRIVATE_KEY_FILE_NOT_FOUND: 'VAPID_PRIVATE_KEY ፋይል በዚህ ቦታ አልተገኘም፦ {path}',
        VAPID_PRIVATE_KEY_FILE_UNREADABLE: 'VAPID_PRIVATE_KEY ፋይል ከዚህ ቦታ ሊነበብ አይችልም፦ {path}',
        VAPID_PRIVATE_KEY_INVALID: 'VAPID_PRIVATE_KEY ትክክል አይደለም',
        VAPID_PUBLIC_KEY_INVALID: 'VAPID_PUBLIC_KEY ትክክል አይደለም',
        VAPID_KEY_PAIR_INVALID: 'የVAPID ቁልፍ ጥንድ ትክክል አይደለም',
        VAPID_LIBRARY_UNAVAILABLE: 'የድር ፑሽ ቤተ-መጽሐፍት አይገኝም',
      },
      urlLabel: 'የማሳወቂያ አገናኝ (አማራጭ)',
      urlHint: 'እንደ /dashboard ወይም /lottery/ID ያለ የድረ-ገጹን አገናኝ ይጠቀሙ።',
      invalidUrl: 'እንደ /dashboard ያለ በ / የሚጀምር የድረ-ገጹን አገናኝ ይጠቀሙ።',
      pushBodyLimitHint: 'በፑሽ ማሳወቂያው እስከ 120 የመልዕክት ቁምፊዎች ይታያሉ።',
    },
    om: {
      pushFree: 'Beeksisa Push',
      inAppPush: 'App keessaa + Push',
      notReachableByPush: 'Beeksisa Push dhaqqabsiisuun hin danda’amne',
      pushDelivered: 'Beeksisni Push gahe',
      noPushEnabled: 'Push hin banamne (inbox keessatti qofa)',
      membersPushEnabled: 'Miseensota Push banan',
      pushCoverageHint: 'Miseensonni baay’een erga seenamee booda baana beeksisaa yeroo argan Push ni banu.',
      smsCostNote: 'SMS tokkoon tokkoon ergaa irratti kaffaltii qaba.',
      pushNotConfigured: 'Beeksisni Push weebii hin qindaa’in. SMS filadhaa ykn deeggarsa qunnamaa.',
      pushDiagnostic: {
        VAPID_PUBLIC_KEY_MISSING: 'VAPID_PUBLIC_KEY hin jiru',
        VAPID_PRIVATE_KEY_MISSING: 'VAPID_PRIVATE_KEY hin jiru',
        VAPID_SUBJECT_MISSING: 'VAPID_SUBJECT hin jiru',
        VAPID_SUBJECT_INVALID: 'VAPID_SUBJECT mailto: ykn https: jalqaba ta’uu qaba',
        VAPID_PRIVATE_KEY_FILE_NOT_FOUND: 'Faayilli VAPID_PRIVATE_KEY bakka kana hin argamne: {path}',
        VAPID_PRIVATE_KEY_FILE_UNREADABLE: 'Faayilli VAPID_PRIVATE_KEY bakka kana irraa dubbifamuu hin danda’u: {path}',
        VAPID_PRIVATE_KEY_INVALID: 'VAPID_PRIVATE_KEY sirrii miti',
        VAPID_PUBLIC_KEY_INVALID: 'VAPID_PUBLIC_KEY sirrii miti',
        VAPID_KEY_PAIR_INVALID: 'Lamaan furtuu VAPID sirrii miti',
        VAPID_LIBRARY_UNAVAILABLE: 'Maktabni Web Push hin jiru',
      },
      urlLabel: 'Geessituu beeksisaa (dirqama miti)',
      urlHint: 'Geessituu marsariitii kan akka /dashboard ykn /lottery/ID fayyadamaa.',
      invalidUrl: 'Geessituu / jalqabu, kan akka /dashboard, fayyadamaa.',
      pushBodyLimitHint: 'Beeksisni Push hanga arfii 120 ergaa agarsiisa.',
    },
  };

  function broadcastPushText(lang, key) {
    return translate(lang, key, broadcastPushI18n);
  }

  function broadcastPushDiagnosticText(lang, code, path) {
    var dictionary = broadcastPushI18n[lang] || broadcastPushI18n.en;
    var message = dictionary.pushDiagnostic[code] || broadcastPushI18n.en.pushDiagnostic[code];
    if (!message) return broadcastPushText(lang, 'pushNotConfigured');
    return message.replace('{path}', path || '');
  }

  function localizeBroadcastPushDiagnostic(lang, message) {
    var englishDiagnostics = broadcastPushI18n.en.pushDiagnostic;
    for (var code in englishDiagnostics) {
      if (!Object.prototype.hasOwnProperty.call(englishDiagnostics, code)) continue;
      var englishMessage = englishDiagnostics[code];
      if (englishMessage.indexOf('{path}') !== -1) {
        var pathPrefix = englishMessage.split('{path}')[0];
        if (message.indexOf(pathPrefix) === 0) {
          return broadcastPushDiagnosticText(lang, code, message.slice(pathPrefix.length));
        }
      } else if (message === englishMessage) {
        return broadcastPushDiagnosticText(lang, code, '');
      }
    }
    return null;
  }

  function applyBroadcastPushLanguage(lang) {
    document.querySelectorAll('[data-broadcast-push-i18n]').forEach(function (element) {
      var diagnosticCode = element.getAttribute('data-broadcast-push-diagnostic-code');
      element.textContent = diagnosticCode
        ? broadcastPushDiagnosticText(
          lang,
          diagnosticCode,
          element.getAttribute('data-broadcast-push-diagnostic-path')
        )
        : broadcastPushText(lang, element.getAttribute('data-broadcast-push-i18n'));
    });
  }
  applyBroadcastPushLanguage(boot.lang || 'en');

  function vehicleImageText(lang, key) {
    return translate(lang, key, vehicleImageI18n);
  }

  function applyVehicleImageLanguage(lang) {
    document.querySelectorAll('[data-vehicle-image-i18n]').forEach(function (el) {
      el.textContent = vehicleImageText(lang, el.getAttribute('data-vehicle-image-i18n'));
    });
    document.querySelectorAll('[data-vehicle-image-i18n-alt]').forEach(function (el) {
      el.setAttribute('alt', vehicleImageText(lang, el.getAttribute('data-vehicle-image-i18n-alt')));
    });
    document.querySelectorAll('[data-vehicle-image-message]').forEach(function (el) {
      var key = el.getAttribute('data-vehicle-image-message-key');
      if (key) el.textContent = vehicleImageText(lang, key);
    });
  }

  function operatorSectionText(lang, key) {
    return translate(lang, key, operatorSectionI18n);
  }

  function applyOperatorSectionLanguage(lang) {
    document.querySelectorAll('[data-operator-section-i18n]').forEach(function (el) {
      el.textContent = operatorSectionText(lang, el.getAttribute('data-operator-section-i18n'));
    });
    document.querySelectorAll('[data-operator-state-message]').forEach(function (el) {
      var key = el.getAttribute('data-operator-state-key');
      if (key) el.textContent = operatorSectionText(lang, key);
    });
  }

  function manualWinnerText(lang, key) {
    return translate(lang, key, manualWinnerI18n);
  }

  function applyManualWinnerLanguage(lang) {
    document.querySelectorAll('[data-manual-winner-i18n]').forEach(function (el) {
      el.textContent = manualWinnerText(lang, el.getAttribute('data-manual-winner-i18n'));
    });
    document.querySelectorAll('[data-manual-winner-placeholder]').forEach(function (el) {
      el.placeholder = manualWinnerText(lang, el.getAttribute('data-manual-winner-placeholder'));
    });
    if (manualWinnerData) renderManualWinnerHistory(manualWinnerData.winners || []);
    var errorBox = document.getElementById('manual-winner-error');
    if (errorBox && manualWinnerErrorKey) {
      errorBox.textContent = manualWinnerText(lang, manualWinnerErrorKey);
    }
    var previewButton = document.getElementById('manual-winner-preview-button');
    if (previewButton && !previewButton.disabled) {
      previewButton.textContent = manualWinnerText(lang, 'previewTicket');
    }
  }

  function offlineCountryText(lang, key) {
    return translate(lang, key, offlineCountryI18n);
  }

  function applyOfflineCountryLanguage(lang) {
    document.querySelectorAll('[data-offline-country-label]').forEach(function (el) {
      el.textContent = offlineCountryText(lang, 'label');
    });
    var countryInput = document.getElementById('offline-buyer-country');
    if (countryInput) {
      countryInput.placeholder = offlineCountryText(lang, 'placeholder');
      if (countryInput.validity.customError) {
        countryInput.setCustomValidity(offlineCountryText(lang, 'invalid'));
      }
    }
    var errorBox = document.getElementById('offline-booking-error');
    if (errorBox && errorBox.getAttribute('data-offline-country-error') === 'true') {
      errorBox.textContent = offlineCountryText(lang, 'invalid');
    }
  }

  function translate(lang, key, dictionary) {
    var parts = String(key || '').split('.');
    dictionary = dictionary || operatorI18n;
    function lookup(language) {
      var value = dictionary[language];
      for (var i = 0; i < parts.length && value; i++) value = value[parts[i]];
      return typeof value === 'string' ? value : '';
    }
    var value = lookup(lang) || lookup('en');
    if (value) return value;
    var fallback = String(key || '').split('.').pop().replace(/([a-z])([A-Z])/g, '$1 $2');
    return fallback ? fallback.charAt(0).toUpperCase() + fallback.slice(1) : '';
  }

  function i18nLookup(lang, key) {
    return translate(lang, key);
  }

  function memberPortalText(lang, key, values) {
    var text = i18nLookup(lang, 'portal.' + key);
    Object.keys(values || {}).forEach(function (name) {
      text = text.replace(new RegExp('\\{' + name + '\\}', 'g'), String(values[name]));
    });
    return text;
  }

  function memberStatusText(lang, rawStatus) {
    var normalized = String(rawStatus || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    var statusKeys = {
      active: 'memberStatusActive',
      approved: 'memberStatusApproved',
      archived: 'memberStatusArchived',
      cancelled: 'memberStatusCancelled',
      canceled: 'memberStatusCancelled',
      completed: 'memberStatusCompleted',
      confirmed: 'memberStatusConfirmed',
      confirmed_paid: 'memberStatusPaid',
      current_draw: 'memberStatusCurrentDraw',
      drawn: 'memberStatusDrawn',
      expired: 'memberStatusExpired',
      failed: 'memberStatusFailed',
      paid: 'memberStatusPaid',
      paused: 'memberStatusPaused',
      pending: 'memberStatusPending',
      payment_pending: 'memberStatusPending',
      awaiting_payment: 'memberStatusPending',
      previous_draw: 'memberStatusPreviousDraw',
      previous_round: 'memberStatusPreviousRound',
      rejected: 'memberStatusRejected',
      reserved: 'memberStatusReserved',
      refunded: 'memberStatusRefunded',
      sold: 'memberStatusSold',
      held: 'memberStatusHeld',
      winner: 'memberStatusWinner'
    };
    return memberPortalText(lang, statusKeys[normalized] || 'memberStatusUnknown');
  }

  function applyHeldPotentialLanguage(lang) {
    document.querySelectorAll('[data-held-potential-label]').forEach(function (element) {
      var count = Number(element.getAttribute('data-held-count') || 0).toLocaleString(portalLocale(lang));
      var amount = Number(element.getAttribute('data-held-amount') || 0).toLocaleString(portalLocale(lang)) + ' ETB';
      element.textContent = memberPortalText(lang, 'heldPotentialLabel', { count: count, amount: amount });
    });
  }

  async function refreshOperatorFinancialSummary() {
    var cards = document.querySelectorAll('[data-operator-financial-summary]');
    if (!cards.length) return;
    var response = await apiRequest('/api/operator/financials', 'GET');
    var summaries = Array.isArray(response && response.summaries) ? response.summaries : [];
    cards.forEach(function (card) {
      var summary = summaries.find(function (item) {
        return String(item.lotteryId || '') === card.getAttribute('data-operator-financial-summary');
      });
      if (!summary) return;
      card.querySelectorAll('[data-financial-value]').forEach(function (element) {
        var key = element.getAttribute('data-financial-value');
        var value = Number(summary[key] || 0);
        element.textContent = key === 'ticketsSold'
          ? value.toLocaleString(portalLocale(boot.lang || 'en'))
          : value.toLocaleString(portalLocale(boot.lang || 'en')) + ' ETB';
      });
      var heldLabel = card.querySelector('[data-held-potential-label]');
      if (heldLabel) {
        heldLabel.setAttribute('data-held-count', String(summary.heldTicketCount || 0));
        heldLabel.setAttribute('data-held-amount', String(summary.heldPotentialEtb || 0));
      }
    });
    applyHeldPotentialLanguage(boot.lang || 'en');
  }

  function portalLocale(lang) {
    return ({ en: 'en-US', am: 'am-ET', om: 'om-ET' })[lang] || 'en-US';
  }

  var auditActionKeys = {
    CUSTOMER_PIN_RESET: 'auditActionCustomerPinReset',
    CUSTOMER_ACCOUNT_DISABLED: 'auditActionCustomerAccountDisabled',
    ADMIN_NOTIFICATION_CANCELLED: 'auditActionNotificationCancelled',
    ADMIN_NOTIFICATION_CREATED: 'auditActionNotificationCreated',
    ADMIN_NOTIFICATION_DISPATCHED: 'auditActionNotificationDispatched',
    OPERATOR_BROADCAST_CANCELLED: 'auditActionBroadcastCancelled',
    OPERATOR_BROADCAST_CREATED: 'auditActionBroadcastCreated',
    OPERATOR_BROADCAST_DISPATCHED: 'auditActionBroadcastDispatched',
    INQUIRY_REPLIED: 'auditActionInquiryReplied',
    DRAW_POOL_LOCKED: 'auditActionDrawPoolLocked',
    ORDER_APPROVED: 'auditActionOrderApproved',
    ORDER_REJECTED: 'auditActionOrderRejected',
    OFFLINE_HOLD_FORCE_RELEASED: 'auditActionHoldForceReleased',
    ORDER_CANCELLED: 'auditActionOrderCancelled',
    OFFLINE_CASH_BOOKING: 'auditActionCashBooking',
    OFFLINE_HOLD_CREATED: 'auditActionHoldCreated',
    OFFLINE_HOLD_PAID: 'auditActionHoldPaid',
    OFFLINE_HOLD_EXTENDED: 'auditActionHoldExtended',
    OFFLINE_HOLD_RELEASED: 'auditActionHoldReleased',
    CANCELLED_ORDER_PAYMENT_SETTLED: 'auditActionCancelledOrderPaymentSettled',
    LOTTERY_CLONED: 'auditActionLotteryCloned',
    LOTTERY_CREATED: 'auditActionLotteryCreated',
    LOTTERY_UPDATED: 'auditActionLotteryUpdated',
    DRAW_LOCK_TOGGLED: 'auditActionDrawLockToggled',
    LOTTERY_STATUS_CHANGED: 'auditActionLotteryStatusChanged',
    LOTTERY_DELETED: 'auditActionLotteryDeleted',
    LOTTERY_ARCHIVED: 'auditActionLotteryArchived',
    ADMIN_LOTTERY_OVERRIDE: 'auditActionAdminLotteryOverride',
    ADMIN_LOTTERY_ARCHIVED: 'auditActionAdminLotteryArchived',
    LOTTERY_PRIZES_UPDATED: 'auditActionLotteryPrizesUpdated',
    MANUAL_WINNER_RECORDED: 'auditActionManualWinnerRecorded',
    MANUAL_WINNER_CORRECTED: 'auditActionManualWinnerCorrected',
    MANUAL_WINNER_VOIDED: 'auditActionManualWinnerVoided',
    PRIZE_STATUS_UPDATED: 'auditActionPrizeStatusUpdated',
    OFFICIAL_DRAW_EXECUTED: 'auditActionOfficialDrawExecuted',
    BACKUP_WINNER_SELECTED: 'auditActionBackupWinnerSelected',
    WINNER_SMS_SENT: 'auditActionWinnerSmsSent'
  };
  var operatorAuditLogs = [];
  var activeAuditEntry = null;
  var auditTrigger = null;
  var auditDialogCloseTimer = null;
  var auditBodyOverflow = '';

  function auditText(lang, key) {
    return i18nLookup(lang || boot.lang || 'en', 'portal.' + key);
  }

  function auditEntryKey(entry, index) {
    entry = entry || {};
    return String(entry.id || entry.timestampIso || index);
  }

  function auditActionLabel(entry, lang) {
    var rawAction = String(entry.actionType || entry.action || '');
    var key = auditActionKeys[rawAction];
    return key ? auditText(lang, key) : rawAction;
  }

  function auditTimestamp(entry, lang) {
    var date = entry.timestampIso ? new Date(entry.timestampIso) : null;
    if (date && Number.isFinite(date.getTime())) {
      return date.toLocaleString(portalLocale(lang), {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        second: '2-digit',
        timeZone: 'Africa/Addis_Ababa'
      });
    }
    return String(entry.timestampDisplay || '');
  }

  function auditElement(tagName, className, text) {
    var element = document.createElement(tagName);
    if (className) element.className = className;
    if (text !== undefined && text !== null) element.textContent = String(text);
    return element;
  }

  function auditActionBadge(entry, lang) {
    return auditElement(
      'span',
      'inline-flex max-w-full rounded border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-[#090B0E] px-2 py-1 text-[11px] font-semibold leading-4 break-words',
      auditActionLabel(entry, lang)
    );
  }

  function auditLotteryName(lotteryId) {
    var lotteries = Array.isArray(boot.lotteries) ? boot.lotteries : [];
    for (var i = 0; i < lotteries.length; i++) {
      var lottery = lotteries[i] || {};
      var id = String(lottery.lotteryId || lottery.id || '');
      if (id === String(lotteryId)) {
        return String(lottery.vehicleName || lottery.title || lottery.name || lotteryId);
      }
    }
    return String(lotteryId);
  }

  function auditReferences(entry, lang) {
    var references = [];
    if (entry.orderId) references.push([auditText(lang, 'auditOrderReference'), entry.orderId]);
    if (entry.lotteryId) references.push([auditText(lang, 'auditLotteryReference'), auditLotteryName(entry.lotteryId)]);
    if (entry.drawId) references.push([auditText(lang, 'auditDrawReference'), entry.drawId]);
    var ticketNumbers = entry.ticketNumbers || entry.tickets;
    if (Array.isArray(ticketNumbers) && ticketNumbers.length) {
      references.push([auditText(lang, 'auditTicketNumbersReference'), ticketNumbers.join(', ')]);
    } else if (typeof ticketNumbers === 'string' && ticketNumbers) {
      references.push([auditText(lang, 'auditTicketNumbersReference'), ticketNumbers]);
    }
    var amount = entry.amountEtb;
    if (amount === undefined) amount = entry.totalEtb;
    if (amount === undefined) amount = entry.amount;
    if (amount !== undefined && amount !== null && amount !== '') {
      references.push([
        auditText(lang, 'auditAmountReference'),
        Number(amount).toLocaleString(portalLocale(lang)) + ' ETB'
      ]);
    }
    return references;
  }

  function setOperatorAuditState(state, errorMessage) {
    var section = document.querySelector('[data-portal-section="financials"]');
    if (!section) return;
    var loading = section.querySelector('[data-audit-loading]');
    var error = section.querySelector('[data-audit-error]');
    var empty = section.querySelector('[data-audit-empty]');
    var content = section.querySelector('[data-audit-content]');
    if (loading) loading.classList.toggle('hidden', state !== 'loading');
    if (error) error.classList.toggle('hidden', state !== 'error');
    if (empty) empty.classList.toggle('hidden', state !== 'empty');
    if (content) content.classList.toggle('hidden', state !== 'ready');
    var message = section.querySelector('[data-audit-error-message]');
    if (message) message.textContent = errorMessage || auditText(boot.lang, 'auditLoadFailed');
  }

  function renderOperatorAuditLogs(logs) {
    var section = document.querySelector('[data-portal-section="financials"]');
    if (!section) return;
    operatorAuditLogs = Array.isArray(logs) ? logs : [];
    var tableBody = section.querySelector('[data-audit-table-body]');
    var mobileList = section.querySelector('[data-audit-mobile-list]');
    var count = section.querySelector('[data-audit-count]');
    if (tableBody) tableBody.textContent = '';
    if (mobileList) mobileList.textContent = '';
    if (count) count.textContent = operatorAuditLogs.length.toLocaleString(portalLocale(boot.lang || 'en'));

    if (!operatorAuditLogs.length) {
      setOperatorAuditState('empty');
      return;
    }

    operatorAuditLogs.forEach(function (entry, index) {
      entry = entry || {};
      var key = auditEntryKey(entry, index);
      var timestamp = auditTimestamp(entry, boot.lang || 'en');
      var summary = String(entry.summary || entry.details || '');

      if (tableBody) {
        var row = document.createElement('tr');
        row.appendChild(auditElement('td', 'py-3 px-5 text-xs text-slate-500 dark:text-zinc-400 whitespace-nowrap', timestamp));
        row.appendChild(auditElement('td', 'py-3 px-4 font-mono-tabular text-xs break-all', entry.actorEmail || ''));
        var actionCell = auditElement('td', 'py-3 px-4');
        actionCell.appendChild(auditActionBadge(entry, boot.lang || 'en'));
        row.appendChild(actionCell);
        row.appendChild(auditElement('td', 'py-3 px-5 text-xs text-slate-700 dark:text-zinc-200 break-words', summary));
        var detailCell = auditElement('td', 'py-3 px-5 text-right');
        var desktopDetails = auditElement('button', 'min-h-[44px] rounded-lg border border-slate-300 dark:border-zinc-700 px-3 py-2 text-xs font-semibold', auditText(boot.lang, 'auditDetailsButton'));
        desktopDetails.type = 'button';
        desktopDetails.setAttribute('data-audit-open', '');
        desktopDetails.setAttribute('data-audit-entry-id', key);
        detailCell.appendChild(desktopDetails);
        row.appendChild(detailCell);
        tableBody.appendChild(row);
      }

      if (mobileList) {
        var card = auditElement('article', 'min-w-0 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#11151B] p-4');
        var cardHeader = auditElement('div', 'flex min-w-0 items-start justify-between gap-3');
        var timeElement = auditElement('time', 'min-w-0 break-words text-xs text-slate-500 dark:text-zinc-400', timestamp);
        if (entry.timestampIso) timeElement.dateTime = entry.timestampIso;
        cardHeader.appendChild(timeElement);
        cardHeader.appendChild(auditActionBadge(entry, boot.lang || 'en'));
        card.appendChild(cardHeader);
        var summaryElement = auditElement('p', 'mt-3 min-w-0 text-sm text-slate-700 dark:text-zinc-200 break-words', summary);
        summaryElement.style.display = '-webkit-box';
        summaryElement.style.webkitBoxOrient = 'vertical';
        summaryElement.style.webkitLineClamp = '2';
        summaryElement.style.overflow = 'hidden';
        card.appendChild(summaryElement);
        var mobileDetails = auditElement('button', 'mt-3 min-h-[44px] w-full rounded-lg border border-slate-300 dark:border-zinc-700 px-4 py-2 text-sm font-semibold', auditText(boot.lang, 'auditDetailsButton'));
        mobileDetails.type = 'button';
        mobileDetails.setAttribute('data-audit-open', '');
        mobileDetails.setAttribute('data-audit-entry-id', key);
        card.appendChild(mobileDetails);
        mobileList.appendChild(card);
      }
    });
    setOperatorAuditState('ready');
    applyOperatorAuditLanguage(boot.lang || 'en', false);
  }

  function fillAuditDialog(entry) {
    var dialog = document.querySelector('[data-audit-dialog]');
    if (!dialog || !entry) return;
    var lang = boot.lang || 'en';
    var setText = function (selector, value) {
      var element = dialog.querySelector(selector);
      if (element) element.textContent = String(value || '');
    };
    setText('[data-audit-detail-timestamp]', auditTimestamp(entry, lang));
    setText('[data-audit-detail-actor]', entry.actorEmail || '');
    setText('[data-audit-detail-action]', auditActionLabel(entry, lang));
    setText('[data-audit-detail-text]', entry.details || entry.summary || '');
    var referencesEl = dialog.querySelector('[data-audit-detail-references]');
    if (referencesEl) {
      referencesEl.textContent = '';
      var references = auditReferences(entry, lang);
      if (!references.length) {
        referencesEl.textContent = '—';
      } else {
        references.forEach(function (reference, index) {
          if (index) referencesEl.appendChild(document.createElement('br'));
          referencesEl.appendChild(document.createTextNode(reference[0] + ': ' + reference[1]));
        });
      }
    }
    var copyStatus = dialog.querySelector('[data-audit-copy-status]');
    if (copyStatus) copyStatus.textContent = '';
  }

  function openAuditDialog(entry, trigger) {
    var dialog = document.querySelector('[data-audit-dialog]');
    var panel = dialog && dialog.querySelector('[data-audit-dialog-panel]');
    if (!dialog || !panel || !entry) return;
    if (auditDialogCloseTimer) window.clearTimeout(auditDialogCloseTimer);
    activeAuditEntry = entry;
    auditTrigger = trigger;
    fillAuditDialog(entry);
    auditBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.classList.remove('hidden');
    dialog.setAttribute('aria-hidden', 'false');
    window.requestAnimationFrame(function () {
      dialog.classList.remove('opacity-0');
      dialog.classList.add('opacity-100');
      panel.classList.remove('translate-y-full', 'md:translate-y-4', 'opacity-0');
      panel.classList.add('translate-y-0', 'opacity-100');
      var closeButton = dialog.querySelector('[data-audit-close]');
      if (closeButton) closeButton.focus();
    });
    document.addEventListener('keydown', handleAuditDialogKeydown);
  }

  function closeAuditDialog() {
    var dialog = document.querySelector('[data-audit-dialog]');
    var panel = dialog && dialog.querySelector('[data-audit-dialog-panel]');
    if (!dialog || !panel || dialog.classList.contains('hidden')) return;
    dialog.classList.add('opacity-0');
    dialog.classList.remove('opacity-100');
    panel.classList.add('translate-y-full', 'md:translate-y-4', 'opacity-0');
    panel.classList.remove('translate-y-0', 'opacity-100');
    dialog.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = auditBodyOverflow;
    document.removeEventListener('keydown', handleAuditDialogKeydown);
    auditDialogCloseTimer = window.setTimeout(function () {
      dialog.classList.add('hidden');
      var target = auditTrigger;
      if (!target || !document.documentElement.contains(target)) {
        var targetId = target ? target.getAttribute('data-audit-entry-id') : '';
        var buttons = document.querySelectorAll('[data-audit-open]');
        for (var i = 0; i < buttons.length; i++) {
          if (buttons[i].getAttribute('data-audit-entry-id') === targetId) {
            target = buttons[i];
            break;
          }
        }
      }
      if (target && document.documentElement.contains(target)) target.focus();
      activeAuditEntry = null;
      auditTrigger = null;
    }, 220);
  }

  function handleAuditDialogKeydown(event) {
    var dialog = document.querySelector('[data-audit-dialog]');
    if (!dialog || dialog.classList.contains('hidden')) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeAuditDialog();
      return;
    }
    if (event.key !== 'Tab') return;
    var focusable = dialog.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])');
    if (!focusable.length) return;
    var first = focusable[0];
    var last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function applyOperatorAuditLanguage(lang, redraw) {
    var section = document.querySelector('[data-portal-section="financials"]');
    if (!section) return;
    if (redraw !== false && operatorAuditLogs.length) {
      renderOperatorAuditLogs(operatorAuditLogs);
      return;
    }
    section.querySelectorAll('[data-audit-open]').forEach(function (button) {
      button.textContent = auditText(lang, 'auditDetailsButton');
    });
    section.querySelectorAll('[data-audit-table-body] tr').forEach(function (row, index) {
      var entry = operatorAuditLogs[index];
      if (!entry) return;
      var time = row.querySelector('td');
      var badge = row.querySelector('td:nth-child(3) span');
      if (time) time.textContent = auditTimestamp(entry, lang);
      if (badge) badge.textContent = auditActionLabel(entry, lang);
    });
    section.querySelectorAll('[data-audit-mobile-list] article').forEach(function (card, index) {
      var entry = operatorAuditLogs[index];
      if (!entry) return;
      var time = card.querySelector('time');
      var badge = card.querySelector('div span');
      if (time) time.textContent = auditTimestamp(entry, lang);
      if (badge) badge.textContent = auditActionLabel(entry, lang);
    });
    if (activeAuditEntry) fillAuditDialog(activeAuditEntry);
  }

  function auditCopyText(entry, lang) {
    var lines = [
      auditText(lang, 'auditTimestamp') + ': ' + auditTimestamp(entry, lang),
      auditText(lang, 'auditActor') + ': ' + String(entry.actorEmail || ''),
      auditText(lang, 'auditAction') + ': ' + auditActionLabel(entry, lang),
      auditText(lang, 'auditFullDetails') + ': ' + String(entry.details || entry.summary || '')
    ];
    auditReferences(entry, lang).forEach(function (reference) {
      lines.push(reference[0] + ': ' + reference[1]);
    });
    return lines.join('\n');
  }

  function fallbackCopyAuditText(text) {
    var temporary = document.createElement('textarea');
    var previousFocus = document.activeElement;
    temporary.value = text;
    temporary.setAttribute('readonly', '');
    temporary.style.position = 'fixed';
    temporary.style.opacity = '0';
    document.body.appendChild(temporary);
    temporary.select();
    var copied = false;
    try {
      copied = document.execCommand('copy');
    } catch (_) {
      copied = false;
    } finally {
      document.body.removeChild(temporary);
      if (previousFocus && previousFocus.focus) previousFocus.focus();
    }
    return copied;
  }

  var auditSection = document.querySelector('[data-portal-section="financials"]');
  if (auditSection) {
    auditSection.addEventListener('click', function (event) {
      var openButton = event.target.closest('[data-audit-open]');
      if (openButton) {
        var entryId = openButton.getAttribute('data-audit-entry-id');
        var entry = operatorAuditLogs.find(function (item, index) {
          return auditEntryKey(item, index) === entryId;
        });
        openAuditDialog(entry, openButton);
        return;
      }
      if (event.target.closest('[data-audit-retry]')) {
        loadOperatorPortalSection('financials');
      }
    });
  }
  var auditDialog = document.querySelector('[data-audit-dialog]');
  if (auditDialog) {
    auditDialog.addEventListener('click', function (event) {
      if (event.target === auditDialog || event.target.closest('[data-audit-close]')) closeAuditDialog();
      var copyButton = event.target.closest('[data-audit-copy]');
      if (copyButton && activeAuditEntry) {
        var copyStatus = auditDialog.querySelector('[data-audit-copy-status]');
        var text = auditCopyText(activeAuditEntry, boot.lang || 'en');
        var copied = false;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          var setCopyResult = function (success) {
            if (copyStatus) copyStatus.textContent = auditText(boot.lang, success ? 'auditCopied' : 'auditCopyFailed');
          };
          var useFallback = function () {
            var fallbackCopied = fallbackCopyAuditText(text);
            setCopyResult(fallbackCopied);
          };
          try {
            navigator.clipboard.writeText(text).then(function () {
              setCopyResult(true);
            }).catch(useFallback);
          } catch (_) {
            useFallback();
          }
          return;
        }
        copied = fallbackCopyAuditText(text);
        if (copyStatus) copyStatus.textContent = auditText(boot.lang, copied ? 'auditCopied' : 'auditCopyFailed');
      }
    });
  }

  function memberNumber(value, lang) {
    var number = Number(value);
    return (Number.isFinite(number) ? number : 0).toLocaleString(portalLocale(lang));
  }

  function applyMemberPortalLanguage(lang) {
    document.querySelectorAll('[data-member-status-label]').forEach(function (element) {
      element.textContent = memberStatusText(lang, element.getAttribute('data-member-status-value'));
    });
    document.querySelectorAll('[data-member-summary]').forEach(function (element) {
      var tickets = memberNumber(element.getAttribute('data-ticket-count'), lang);
      var members = memberNumber(element.getAttribute('data-member-count'), lang);
      var summary = memberPortalText(lang, 'participatingTicketsCount', { count: tickets });
      if (element.getAttribute('data-member-summary') !== 'tickets-only') {
        summary += ' · ' + memberPortalText(lang, 'membersCount', { count: members });
      }
      element.textContent = summary;
    });
    document.querySelectorAll('[data-member-ticket-count-label]').forEach(function (element) {
      element.textContent = memberPortalText(lang, 'memberTicketsCount', {
        count: memberNumber(element.getAttribute('data-member-ticket-count'), lang)
      });
    });
    document.querySelectorAll('[data-member-modal-name]').forEach(function (element) {
      element.setAttribute('aria-label', memberPortalText(lang, 'memberDirectoryAria', {
        name: element.getAttribute('data-member-modal-name') || ''
      }));
    });
    var previewToggle = document.getElementById('toggle-test-member-preview');
    var previewCard = document.getElementById('test-member-preview-card');
    if (previewToggle && previewCard && !previewCard.classList.contains('hidden')) {
      previewToggle.textContent = memberPortalText(lang, 'hideTestMembers');
    }
  }

  var titleKeys = {
    overview: 'portal.overview',
    lotteries: 'portal.lotteries',
    members: 'portal.membersTicketHistory',
    draw: 'portal.draw',
    orders: 'portal.orders',
    notifications: 'portal.notificationBroadcastSection',
    financials: 'portal.financialSummaryTitle',
    prizes: 'portal.prizes',
    results: 'portal.results'
  };

  var operatorSectionNames = ['overview', 'lotteries', 'members', 'draw', 'orders', 'notifications', 'financials', 'prizes', 'results'];
  var availableSectionNames = Array.prototype.map.call(
    document.querySelectorAll('[data-portal-section]'),
    function (section) { return section.getAttribute('data-portal-section'); }
  );
  var tabStorageKey = 'ethio_portal_active_tab_' + window.location.pathname;
  function isPortalSection(name) {
    return availableSectionNames.indexOf(name) !== -1 &&
      (!isOperatorPortal || operatorSectionNames.indexOf(name) !== -1);
  }
  function readStoredPortalSection() {
    try {
      var saved = sessionStorage.getItem(tabStorageKey);
      return isPortalSection(saved) ? saved : null;
    } catch (_) {
      return null;
    }
  }
  var locationSection = window.location.hash.replace(/^#/, '');
  var activeSection = isOperatorPortal && isPortalSection(locationSection)
    ? locationSection
    : (readStoredPortalSection() || 'overview');
  var sections = document.querySelectorAll('[data-portal-section]');

  function matchingVisibilityRule(element) {
    var match = '';
    function inspect(rules) {
      Array.prototype.forEach.call(rules, function (rule) {
        if (rule.cssRules) return inspect(rule.cssRules);
        if (!rule.selectorText || !rule.style) return;
        try {
          if (!element.matches(rule.selectorText)) return;
        } catch (_) { return; }
        ['display', 'visibility', 'height', 'max-height', 'overflow', 'overflow-y', 'content-visibility'].some(function (property) {
          var value = rule.style.getPropertyValue(property).trim();
          var hides = property === 'display' && value === 'none' ||
            property === 'visibility' && value === 'hidden' ||
            (property === 'height' || property === 'max-height') && parseFloat(value) === 0 ||
            property === 'content-visibility' && value === 'hidden' ||
            (property === 'overflow' || property === 'overflow-y') && /(hidden|clip)/.test(value);
          if (hides) {
            match = rule.selectorText + ' {' + property + ': ' + value + '}';
            return true;
          }
          return false;
        });
      });
    }
    Array.prototype.forEach.call(document.styleSheets, function (sheet) {
      try { inspect(sheet.cssRules); } catch (_) {}
    });
    return match || 'no matching visibility rule found';
  }

  function portalSectionZeroHeightReason(section) {
    for (var element = section; element && element.nodeType === 1; element = element.parentElement) {
      var name = element.id ? '#' + element.id : element.tagName.toLowerCase();
      var computed = window.getComputedStyle(element);
      if (element.hidden) return name + ' has the hidden attribute';
      if (element.getAttribute('aria-hidden') === 'true') return name + ' has aria-hidden="true"';
      if (element.style.display === 'none') return name + ' has inline display:none';
      if (computed.display === 'none' || computed.visibility === 'hidden' ||
          computed.contentVisibility === 'hidden') {
        return name + ' computes to ' + computed.display + '/' + computed.visibility +
          '; ' + matchingVisibilityRule(element);
      }
      if (parseFloat(computed.height) === 0 || parseFloat(computed.maxHeight) === 0) {
        return name + ' computes to height ' + computed.height + ', max-height ' +
          computed.maxHeight + '; ' + matchingVisibilityRule(element);
      }
    }
    var computedSection = window.getComputedStyle(section);
    return 'no hiding ancestor found; computed display=' + computedSection.display +
      ', height=' + computedSection.height + '; possible layout collapse';
  }

  function setVisiblePortalSection(name, verifyVisible) {
    sections.forEach(function (section) {
      section.classList.toggle('hidden', section.getAttribute('data-portal-section') !== name);
    });
    if (isOperatorPortal && verifyVisible !== false) {
      window.requestAnimationFrame(function () {
        var section = document.querySelector('[data-portal-section="' + name + '"]');
        if (section && section.offsetHeight === 0) {
          console.warn(
            '[portal] Section "' + name + '" has offsetHeight 0 after activation: ' +
            portalSectionZeroHeightReason(section)
          );
        }
      });
    }
  }

  if (isOperatorPortal) setVisiblePortalSection(activeSection, false);

  function activePortalTab() {
    return activeSection;
  }

  function setLanguage(nextLang) {
    if (nextLang !== 'en' && nextLang !== 'am' && nextLang !== 'om') nextLang = 'en';
    boot.lang = nextLang;
    if (operatorI18n[nextLang] && operatorI18n[nextLang].portal) {
      portalLabels = operatorI18n[nextLang].portal;
    }
    document.documentElement.lang = nextLang;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, nextLang);
      document.cookie = LANG_STORAGE_KEY + '=' + nextLang + '; path=/; max-age=31536000; SameSite=Lax';
    } catch (_) {}

    document.querySelectorAll('[data-toggle-lang]').forEach(function (btn) {
      var active = btn.getAttribute('data-toggle-lang') === nextLang;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.classList.toggle('bg-emerald-600', active);
      btn.classList.toggle('text-white', active);
      btn.classList.toggle('text-slate-600', !active);
      btn.classList.toggle('dark:text-zinc-300', !active);
    });

    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var text = i18nLookup(nextLang, el.getAttribute('data-i18n'));
      if (text) el.textContent = text;
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
      var text = i18nLookup(nextLang, el.getAttribute('data-i18n-placeholder'));
      if (text) el.placeholder = text;
    });
    document.querySelectorAll('[data-i18n-aria]').forEach(function (el) {
      var text = i18nLookup(nextLang, el.getAttribute('data-i18n-aria'));
      if (text) el.setAttribute('aria-label', text);
    });
    document.querySelectorAll('[data-i18n-title]').forEach(function (el) {
      el.setAttribute('title', i18nLookup(nextLang, el.getAttribute('data-i18n-title')));
    });
    document.querySelectorAll('[data-i18n-alt]').forEach(function (el) {
      el.setAttribute('alt', i18nLookup(nextLang, el.getAttribute('data-i18n-alt')));
    });
    document.querySelectorAll('[data-i18n-reject-preset]').forEach(function (el) {
      el.setAttribute('data-reject-preset', i18nLookup(nextLang, el.getAttribute('data-i18n-reject-preset')));
    });
    document.querySelectorAll('[data-i18n-aria-prefix]').forEach(function (el) {
      var prefix = i18nLookup(nextLang, el.getAttribute('data-i18n-aria-prefix'));
      var suffix = el.getAttribute('data-i18n-aria-suffix') || '';
      el.setAttribute('aria-label', suffix ? prefix + ' — ' + suffix : prefix);
    });
    applyVehicleImageLanguage(nextLang);
    applyOperatorSectionLanguage(nextLang);
    applyMemberPortalLanguage(nextLang);
    applyHeldPotentialLanguage(nextLang);
    applyOfflineCountryLanguage(nextLang);
    applyManualWinnerLanguage(nextLang);
    applyPrizeConfigurationLanguage(nextLang);
    applyBroadcastPushLanguage(nextLang);
    applyOperatorAuditLanguage(nextLang);
    applyTableScrollLanguage(nextLang);
    scrollOrderTabIntoView(activeOrderTab || 'all');
    if (offlineLotterySelect) renderOfflineTicketPicker();
    if (typeof renderOperatorNotifications === 'function' && notifListEl) {
      renderOperatorNotifications();
    }
    if (notificationHistoryBody && notificationCampaigns) {
      renderAdminNotificationHistory({ notifications: notificationCampaigns });
    }

    var titleEl = document.getElementById('company-mobile-page-title');
    if (titleEl) {
      titleEl.textContent = isOperatorPortal && !boot.automatedDrawEnabled && activePortalTab() === 'draw'
        ? manualWinnerText(nextLang, 'pageTitle')
        : i18nLookup(nextLang, titleKeys[activePortalTab()] || titleKeys.overview);
    }
    if (typeof updateLotteryCountdowns === 'function') updateLotteryCountdowns();
    if (typeof updateHoldCountdowns === 'function') updateHoldCountdowns();
    if (typeof renderLotteryActionDialog === 'function') renderLotteryActionDialog();
    if (typeof syncOfflineBookingMode === 'function') syncOfflineBookingMode();
    if (typeof renderOperatorOfflineHolds === 'function') renderOperatorOfflineHolds();
    if (typeof syncOfflineHoldActionLanguage === 'function') syncOfflineHoldActionLanguage();
  }

  if (boot.lang) setLanguage(boot.lang);

  window.addEventListener('storage', function (e) {
    if (e.key === LANG_STORAGE_KEY && (e.newValue === 'en' || e.newValue === 'am' || e.newValue === 'om') && e.newValue !== boot.lang) {
      setLanguage(e.newValue);
    }
  });

  document.querySelectorAll('[data-toggle-lang]').forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      setLanguage(btn.getAttribute('data-toggle-lang') || 'en');
    });
  });
  window.setAdminLanguage = setLanguage;

  // Status banner helpers
  var banner = document.getElementById('portal-status-banner');
  var bannerText = document.getElementById('portal-status-text');
  var dismissBannerBtn = document.getElementById('dismiss-portal-banner-btn');
  function showBanner(msg) {
    if (!banner || !bannerText) return;
    bannerText.textContent = msg;
    banner.classList.remove('hidden');
  }
  if (dismissBannerBtn && banner) {
    dismissBannerBtn.addEventListener('click', function () {
      banner.classList.add('hidden');
    });
  }

  // Keep the selected section synchronized with the URL and session restore state.
  var tabButtons = document.querySelectorAll('[data-portal-tab]');
  var crumbEl = document.getElementById('admin-active-crumb');

  function activateSection(tabId, historyMode) {
    if (!isPortalSection(tabId)) return false;
    var changed = activeSection !== tabId;
    activeSection = tabId;
    try {
      tabButtons.forEach(function (btn) {
        var isMatch = btn.getAttribute('data-portal-tab') === tabId;
        btn.classList.toggle('bg-emerald-600', isMatch);
        btn.classList.toggle('text-white', isMatch);
        btn.classList.toggle('text-slate-600', !isMatch);
        btn.classList.toggle('dark:text-zinc-400', !isMatch);
        if (btn.closest('.company-mobile-drawer')) btn.setAttribute('aria-current', isMatch ? 'page' : 'false');
        if (isMatch && crumbEl) {
          crumbEl.textContent = btn.getAttribute('data-tab-label') || tabId;
        }
      });
    } catch (error) {
      console.error('Portal tab buttons failed', error);
    }
    try {
      setVisiblePortalSection(tabId);
    } catch (error) {
      console.error('Portal section failed', error);
    }
    try {
      sessionStorage.setItem(tabStorageKey, tabId);
    } catch (_) {}
    if (isOperatorPortal && historyMode && window.history && window.history[historyMode + 'State']) {
      var sectionUrl = window.location.pathname + window.location.search + '#' + tabId;
      window.history[historyMode + 'State']({ portalSection: tabId }, '', sectionUrl);
    }
    var mobileTitle = document.getElementById('company-mobile-page-title');
    if (mobileTitle) {
      mobileTitle.textContent = isOperatorPortal && !boot.automatedDrawEnabled && tabId === 'draw'
        ? manualWinnerText(boot.lang || 'en', 'pageTitle')
        : i18nLookup(boot.lang || 'en', titleKeys[tabId] || titleKeys.overview);
    }
    if (isOperatorPortal && (changed || historyMode === 'replace')) loadOperatorPortalSection(tabId);
    window.requestAnimationFrame(updateTableScrollAffordances);
    return true;
  }

  function restoreSectionFromLocation() {
    var sectionFromHash = window.location.hash.replace(/^#/, '');
    if (isPortalSection(sectionFromHash)) {
      activateSection(sectionFromHash);
    }
  }
  renderOperatorAuditLogs(initialAuditLogs);
  if (isOperatorPortal) {
    window.addEventListener('hashchange', restoreSectionFromLocation);
    window.addEventListener('popstate', restoreSectionFromLocation);
  }

  var drawer = document.getElementById('company-mobile-drawer');
  var drawerOverlay = document.getElementById('company-mobile-overlay');
  var drawerOpenBtn = document.getElementById('company-mobile-menu-btn');
  var drawerCloseBtn = document.getElementById('company-mobile-drawer-close');
  var drawerLastFocused = null;

  function isMobilePortal() {
    return window.matchMedia('(max-width: 767px)').matches;
  }

  function openCompanyDrawer() {
    if (!drawer || !drawerOverlay) return;
    drawerLastFocused = document.activeElement;
    drawer.classList.add('is-open');
    drawerOverlay.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    drawerOverlay.setAttribute('aria-hidden', 'false');
    if (drawerOpenBtn) drawerOpenBtn.setAttribute('aria-expanded', 'true');
    document.body.classList.add('company-mobile-drawer-open');
    if (drawerCloseBtn) drawerCloseBtn.focus();
  }

  function closeCompanyDrawer() {
    if (!drawer || !drawerOverlay) return;
    drawer.classList.remove('is-open');
    drawerOverlay.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    drawerOverlay.setAttribute('aria-hidden', 'true');
    if (drawerOpenBtn) drawerOpenBtn.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('company-mobile-drawer-open');
    var target = drawerLastFocused && drawerLastFocused !== document.body ? drawerLastFocused : drawerOpenBtn;
    if (target) target.focus();
  }

  if (drawerOpenBtn) drawerOpenBtn.addEventListener('click', openCompanyDrawer);
  if (drawerCloseBtn) drawerCloseBtn.addEventListener('click', closeCompanyDrawer);
  if (drawerOverlay) drawerOverlay.addEventListener('click', closeCompanyDrawer);
  if (drawer) {
    drawer.querySelectorAll('[data-portal-tab]').forEach(function (btn) {
      btn.addEventListener('click', closeCompanyDrawer);
    });
  }

  document.querySelectorAll('[data-open-offline-booking]').forEach(function (btn) {
    if (btn.closest('.company-mobile-drawer')) {
      btn.addEventListener('click', closeCompanyDrawer);
    }
  });
  document.querySelectorAll('[data-mobile-open-create]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var desktopCreateBtn = document.getElementById('open-create-lottery-btn');
      if (desktopCreateBtn) desktopCreateBtn.click();
    });
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && drawer && drawer.classList.contains('is-open')) {
      event.preventDefault();
      closeCompanyDrawer();
    }
  });

  var mobileNotifBtn = document.getElementById('company-mobile-notif-btn');
  var desktopNotifBtn = document.getElementById('portal-notif-btn');
  var mobileNotifDropdown = document.getElementById('portal-notif-dropdown');
  var mobileNotifWrap = document.getElementById('portal-notif-wrap');
  function placeMobileNotificationDropdown() {
    if (!mobileNotifDropdown) return;
    if (isMobilePortal()) {
      if (mobileNotifDropdown.parentElement !== document.body) document.body.appendChild(mobileNotifDropdown);
      mobileNotifDropdown.classList.add('company-mobile-notif-dropdown');
    } else {
      mobileNotifDropdown.classList.remove('company-mobile-notif-dropdown');
      if (mobileNotifWrap && mobileNotifDropdown.parentElement !== mobileNotifWrap) mobileNotifWrap.appendChild(mobileNotifDropdown);
    }
  }
  if (mobileNotifBtn) {
    mobileNotifBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      placeMobileNotificationDropdown();
      if (desktopNotifBtn) desktopNotifBtn.click();
    });
  }
  placeMobileNotificationDropdown();
  window.addEventListener('resize', placeMobileNotificationDropdown);

  tabButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      activateSection(btn.getAttribute('data-portal-tab'), 'push');
    });
  });

  var memberRoundSearchInput = document.querySelector('[data-member-round-search]');
  var memberRoundSearchEmpty = document.querySelector('[data-member-round-search-empty]');
  var testMemberPreviewCard = document.getElementById('test-member-preview-card');
  var testMemberPreviewToggle = document.getElementById('toggle-test-member-preview');

  function applyMemberRoundSearch() {
    var query = memberRoundSearchInput ? memberRoundSearchInput.value.trim().toLowerCase() : '';
    var visibleCount = 0;
    document.querySelectorAll('[data-member-round-card]').forEach(function (card) {
      if (card.hasAttribute('data-member-demo-card') && card.classList.contains('hidden')) return;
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
  if (testMemberPreviewToggle && testMemberPreviewCard) {
    testMemberPreviewToggle.addEventListener('click', function () {
      var showPreview = testMemberPreviewCard.classList.contains('hidden');
      testMemberPreviewCard.classList.toggle('hidden', !showPreview);
      testMemberPreviewToggle.setAttribute('aria-pressed', showPreview ? 'true' : 'false');
      testMemberPreviewToggle.textContent = showPreview ? 'Hide test members' : 'Show test members';
      applyMemberRoundSearch();
    });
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

  try {
    if (!isOperatorPortal) {
      var savedAdminTab = readStoredPortalSection();
      if (savedAdminTab) activateSection(savedAdminTab);
    }
    var flashMsg = sessionStorage.getItem('ethio_portal_flash');
    if (flashMsg) {
      sessionStorage.removeItem('ethio_portal_flash');
      showBanner(flashMsg);
    }
  } catch (_) {}

  function reloadWithFlash(msg) {
    try {
      sessionStorage.setItem('ethio_portal_flash', msg);
    } catch (_) {}
    window.location.reload();
  }

  async function apiRequest(url, method, body) {
    if (isOperatorPortal && String(url).indexOf('/api/admin/') === 0) {
      throw new Error('Admin endpoints are not available in the operator portal.');
    }
    var isFormData = body instanceof FormData;
    var headers = { 'X-Requested-With': 'XMLHttpRequest' };
    if (!isFormData) headers['Content-Type'] = 'application/json';
    var res = await fetch(url, {
      method: method,
      credentials: 'same-origin',
      headers: headers,
      body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
    });
    var data = null;
    try {
      data = await res.json();
    } catch (_) {}
    if (!res.ok) {
      var detail = (data && (data.detail || data.message)) || 'Request failed';
      throw new Error(typeof detail === 'string' ? detail : JSON.stringify(detail));
    }
    return data;
  }

  // Modal helpers
  function openModal(id) {
    var m = document.getElementById(id);
    if (m) m.classList.remove('hidden');
  }
  function closeModal(id) {
    var m = document.getElementById(id);
    if (m) m.classList.add('hidden');
  }

  var adminLotterySearch = document.getElementById('admin-lottery-search');
  var activeAdminLotteryFilter = 'all';
  var adminLotteryOperatorFilter = document.getElementById('admin-lottery-operator-filter');
  function applyAdminLotteryFilter() {
    var query = adminLotterySearch ? adminLotterySearch.value.trim().toLowerCase() : '';
    var operatorFilter = adminLotteryOperatorFilter ? adminLotteryOperatorFilter.value.trim().toLowerCase() : '';
    document.querySelectorAll('[data-admin-lottery-row]').forEach(function (row) {
      var status = row.getAttribute('data-status') || 'active';
      var matchesStatus = activeAdminLotteryFilter === 'all'
        ? status !== 'archived'
        : status === activeAdminLotteryFilter;
      var matchesSearch = !query || (row.getAttribute('data-search') || '').toLowerCase().indexOf(query) !== -1;
      var matchesOperator = !operatorFilter || (row.getAttribute('data-operator') || '') === operatorFilter;
      row.classList.toggle('hidden', !(matchesStatus && matchesSearch && matchesOperator));
    });
  }
  if (adminLotterySearch) adminLotterySearch.addEventListener('input', applyAdminLotteryFilter);
  if (adminLotteryOperatorFilter) adminLotteryOperatorFilter.addEventListener('change', applyAdminLotteryFilter);
  document.querySelectorAll('[data-admin-lottery-filter]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      activeAdminLotteryFilter = btn.getAttribute('data-admin-lottery-filter') || 'all';
      document.querySelectorAll('[data-admin-lottery-filter]').forEach(function (filterBtn) {
        var active = filterBtn === btn;
        filterBtn.classList.toggle('bg-emerald-600', active);
        filterBtn.classList.toggle('text-white', active);
        filterBtn.classList.toggle('text-slate-600', !active);
      });
      applyAdminLotteryFilter();
    });
  });
  applyAdminLotteryFilter();

  document.querySelectorAll('[data-admin-toggle-lottery], [data-admin-archive-lottery]').forEach(function (btn) {
    btn.addEventListener('click', async function () {
      if (isOperatorPortal) return;
      var toggle = btn.hasAttribute('data-admin-toggle-lottery');
      var id = btn.getAttribute(toggle ? 'data-admin-toggle-lottery' : 'data-admin-archive-lottery');
      var reason = window.prompt(toggle ? 'Reason for pause/resume override:' : 'Reason for archive:');
      if (!reason || reason.trim().length < 3) {
        showBanner('A reason of at least 3 characters is required.');
        return;
      }
      try {
        var endpoint = toggle
          ? '/api/admin/lotteries/' + encodeURIComponent(id) + '/override'
          : '/api/admin/lotteries/' + encodeURIComponent(id) + '/archive';
        var payload = toggle ? { reason: reason.trim(), status: btn.textContent.trim() === 'Resume' ? 'active' : 'paused' } : { reason: reason.trim() };
        await apiRequest(endpoint, 'POST', payload);
        reloadWithFlash(toggle ? 'Lottery status overridden.' : 'Lottery archived.');
      } catch (err) {
        showBanner(err.message);
      }
    });
  });

  document.querySelectorAll('[data-admin-assign-operator]').forEach(function (select) {
    select.addEventListener('change', async function () {
      if (isOperatorPortal) return;
      var operatorUid = select.value;
      if (!operatorUid) return;
      var reason = window.prompt('Reason for assigning this operator (required):');
      if (!reason || reason.trim().length < 3) {
        select.value = '';
        showBanner('A reason of at least 3 characters is required.');
        return;
      }
      var lotteryId = select.getAttribute('data-admin-assign-operator');
      try {
        await apiRequest('/api/admin/lotteries/' + encodeURIComponent(lotteryId) + '/override', 'POST', {
          reason: reason.trim(),
          operatorUid: operatorUid,
        });
        reloadWithFlash('Operator assigned.');
      } catch (err) {
        showBanner(err.message);
      }
    });
  });

  document.querySelectorAll('[data-close-modal]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      closeModal(btn.getAttribute('data-close-modal'));
    });
  });

  var openCreateBtn = document.getElementById('open-create-lottery-btn');
  if (openCreateBtn) {
    openCreateBtn.addEventListener('click', function () {
      if (!isOperatorPortal) activateSection('lotteries');
      var createErr = document.getElementById('create-lottery-error');
      if (createErr) {
        createErr.textContent = '';
        createErr.classList.add('hidden');
      }
      var createFormEl = document.getElementById('create-lottery-form');
      if (createFormEl) createFormEl.reset();
      resetVehicleImageState(vehicleImageStates.new, '');
      var clonedIdEl = document.getElementById('new-cloned-from-id');
      if (clonedIdEl) clonedIdEl.value = '';
      var feeEl = document.getElementById('new-service-fee');
      if (feeEl) feeEl.value = '0';
      var fullSoldEl = document.getElementById('new-require-full-sold');
      if (fullSoldEl) fullSoldEl.checked = false;
      openModal('create-lottery-modal');
    });
  }

  // Copy private portal URLs (Admin Overview)
  document.querySelectorAll('[data-copy-portal]').forEach(function (btn) {
    btn.addEventListener('click', async function () {
      var p = btn.getAttribute('data-copy-portal');
      var url = p === 'company'
        ? window.location.origin + '/portal/login?portal=company&lang=en'
        : window.location.origin + '/admin?lang=en';
      try {
        await navigator.clipboard.writeText(url);
        showBanner('Copied private ' + p + ' portal URL: ' + url);
      } catch (_) {
        showBanner('Private ' + p + ' portal URL: ' + url);
      }
    });
  });

  var companyLotterySearch = document.getElementById('company-lottery-search');
  var companyLotteryFilterBtns = document.querySelectorAll('[data-company-lottery-filter]');
  var activeCompanyLotteryFilter = 'all';

  function applyCompanyLotteryFilter() {
    var query = companyLotterySearch ? companyLotterySearch.value.trim().toLowerCase() : '';
    document.querySelectorAll('[data-company-lottery-row]').forEach(function (row) {
      var status = row.getAttribute('data-status') || 'active';
      var searchableText = (row.getAttribute('data-search') || '').toLowerCase();
      var matchesFilter =
        activeCompanyLotteryFilter === 'all'
          ? status !== 'archived'
          : status === activeCompanyLotteryFilter;
      var matchesSearch = !query || searchableText.indexOf(query) !== -1;
      row.classList.toggle('hidden', !(matchesFilter && matchesSearch));
    });
  }

  if (companyLotterySearch) {
    companyLotterySearch.addEventListener('input', applyCompanyLotteryFilter);
  }
  companyLotteryFilterBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      activeCompanyLotteryFilter = btn.getAttribute('data-company-lottery-filter') || 'all';
      companyLotteryFilterBtns.forEach(function (filterBtn) {
        var active = filterBtn === btn;
        filterBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
        filterBtn.classList.toggle('bg-emerald-600', active);
        filterBtn.classList.toggle('text-white', active);
        filterBtn.classList.toggle('text-slate-600', !active);
        filterBtn.classList.toggle('dark:text-zinc-400', !active);
      });
      applyCompanyLotteryFilter();
    });
  });
  applyCompanyLotteryFilter();

  // Orders Sub-Tabs & Search (Admin & Company)
  var orderSearchInput = document.getElementById('portal-order-search');
  var orderTabButtons = document.querySelectorAll('[data-portal-order-tab]');
  var activeOrderTab = 'all';
  var heldOrdersPanel = document.getElementById('portal-held-orders-panel');
  var ordersTableWrap = document.getElementById('portal-orders-table-wrap');
  var heldOrdersList = document.getElementById('portal-held-orders-list');
  var heldOrders = [];
  var heldOrdersLoaded = false;
  var heldOrderSelections = {};
  var tableScrollHintWasShown = false;
  var tableScrollHintTimer = null;
  var tableScrollResizeObserver = null;

  function tableScrollHintText(lang) {
    var values = tableScrollI18n[lang] || tableScrollI18n.en || {};
    return values.hint || 'Swipe sideways to see more';
  }

  function applyTableScrollLanguage(lang) {
    document.querySelectorAll('[data-table-scroll-hint]').forEach(function (hint) {
      hint.textContent = tableScrollHintText(lang);
    });
  }

  function hasSeenTableScrollHint() {
    if (tableScrollHintWasShown) return true;
    try {
      tableScrollHintWasShown = window.sessionStorage.getItem('company-table-scroll-hint-seen') === '1';
    } catch (_) {}
    return tableScrollHintWasShown;
  }

  function recordTableScrollHintShown() {
    tableScrollHintWasShown = true;
    try {
      window.sessionStorage.setItem('company-table-scroll-hint-seen', '1');
    } catch (_) {}
  }

  function dismissTableScrollHint(frame) {
    var hint = frame && frame.querySelector('[data-table-scroll-hint]');
    if (hint) hint.remove();
    if (tableScrollHintTimer) {
      window.clearTimeout(tableScrollHintTimer);
      tableScrollHintTimer = null;
    }
  }

  function showTableScrollHint(wrapper, frame) {
    var isPhone = window.matchMedia
      ? window.matchMedia('(max-width: 767px)').matches
      : window.innerWidth < 768;
    if (!isPhone || wrapper.clientWidth === 0 || wrapper.scrollWidth <= wrapper.clientWidth + 1) return;
    if (hasSeenTableScrollHint() || document.querySelector('[data-table-scroll-hint]')) return;
    var hint = document.createElement('span');
    hint.className = 'table-scroll-hint';
    hint.setAttribute('data-table-scroll-hint', '');
    hint.setAttribute('role', 'status');
    hint.textContent = tableScrollHintText(boot.lang || 'en');
    frame.appendChild(hint);
    recordTableScrollHintShown();
    tableScrollHintTimer = window.setTimeout(function () {
      dismissTableScrollHint(frame);
    }, 4000);
  }

  function updateTableScrollWrapper(wrapper, allowHint) {
    if (!wrapper) return;
    var maxScroll = Math.max(0, wrapper.scrollWidth - wrapper.clientWidth);
    var hasLeft = wrapper.scrollLeft > 1;
    var hasRight = maxScroll > wrapper.scrollLeft + 1;
    wrapper.classList.toggle('is-scrolled-left', hasLeft);
    var frame = wrapper.closest('.table-scroll-frame');
    if (!frame) return;
    frame.classList.toggle('has-scroll-left', hasLeft);
    frame.classList.toggle('has-scroll-right', hasRight);
    if (allowHint !== false) showTableScrollHint(wrapper, frame);
  }

  function updateTableScrollAffordances() {
    document.querySelectorAll('[data-table-scroll]').forEach(updateTableScrollWrapper);
  }

  function initializeTableScrollAffordances() {
    var wrappers = document.querySelectorAll('[data-table-scroll]');
    wrappers.forEach(function (wrapper) {
      wrapper.addEventListener('scroll', function () {
        updateTableScrollWrapper(wrapper, false);
        if (wrapper.scrollLeft > 1) {
          var visibleHint = document.querySelector('[data-table-scroll-hint]');
          if (visibleHint) dismissTableScrollHint(visibleHint.closest('.table-scroll-frame'));
        }
      }, { passive: true });
      if (tableScrollResizeObserver) tableScrollResizeObserver.observe(wrapper);
      var table = wrapper.querySelector('table');
      if (table && tableScrollResizeObserver) tableScrollResizeObserver.observe(table);
      if (table && typeof MutationObserver !== 'undefined') {
        var mutationObserver = new MutationObserver(function () {
          window.requestAnimationFrame(function () {
            updateTableScrollWrapper(wrapper);
          });
        });
        mutationObserver.observe(table, { childList: true, subtree: true });
      }
    });
    updateTableScrollAffordances();
  }

  if (typeof ResizeObserver !== 'undefined') {
    tableScrollResizeObserver = new ResizeObserver(function (entries) {
      entries.forEach(function (entry) {
        var wrapper = entry.target.matches('[data-table-scroll]')
          ? entry.target
          : entry.target.closest('[data-table-scroll]');
        if (wrapper) updateTableScrollWrapper(wrapper);
      });
    });
  }

  window.addEventListener('resize', updateTableScrollAffordances, { passive: true });
  window.addEventListener('orientationchange', updateTableScrollAffordances, { passive: true });

  function scrollOrderTabIntoView(tabName) {
    var tabRow = document.querySelector('[data-order-filter-tabs]');
    var button = document.querySelector('[data-portal-order-tab="' + tabName + '"]');
    var isPhone = window.matchMedia
      ? window.matchMedia('(max-width: 767px)').matches
      : window.innerWidth < 768;
    if (!tabRow || !button || !isPhone) return;
    var rowRect = tabRow.getBoundingClientRect();
    var buttonRect = button.getBoundingClientRect();
    var targetScroll = tabRow.scrollLeft + buttonRect.left - rowRect.left -
      (rowRect.width - buttonRect.width) / 2;
    tabRow.scrollTo({ left: targetScroll, behavior: 'smooth' });
  }

  function applyPortalOrderFilter() {
    var q = orderSearchInput ? orderSearchInput.value.trim().toLowerCase() : '';
    document.querySelectorAll('.portal-order-row').forEach(function (row) {
      var hay = row.getAttribute('data-order-search') || '';
      var st = row.getAttribute('data-order-status') || '';
      var isHold = row.getAttribute('data-order-is-hold') === '1';
      var matchesTab =
        (activeOrderTab === 'all' && !isHold) ||
        (activeOrderTab === 'pending' && st === 'PENDING' && !isHold) ||
        (activeOrderTab === 'confirmed' && (st === 'PAID' || st === 'CONFIRMED_PAID')) ||
        (activeOrderTab === 'declined' && st === 'FAILED') ||
        (activeOrderTab === 'cancelled' && st === 'CANCELLED');
      var matchesSearch = !q || hay.indexOf(q) !== -1;
      row.classList.toggle('hidden', !(matchesTab && matchesSearch));
    });
    if (heldOrdersPanel) heldOrdersPanel.classList.toggle('hidden', activeOrderTab !== 'held');
    if (ordersTableWrap) ordersTableWrap.classList.toggle('hidden', activeOrderTab === 'held');
    if (activeOrderTab === 'held' && !heldOrdersLoaded) loadOperatorOfflineHolds();
    if (activeOrderTab === 'held') applyOfflineHoldSearch();
  }

  function setPortalOrderTab(nextTab) {
    activeOrderTab = nextTab || 'all';
    orderTabButtons.forEach(function (btn) {
      var on = btn.getAttribute('data-portal-order-tab') === activeOrderTab;
      btn.classList.toggle('bg-emerald-600', on);
      btn.classList.toggle('text-white', on);
      btn.classList.toggle('text-slate-600', !on);
      btn.classList.toggle('dark:text-zinc-400', !on);
    });
    scrollOrderTabIntoView(activeOrderTab);
    applyPortalOrderFilter();
  }

  orderTabButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      setPortalOrderTab(btn.getAttribute('data-portal-order-tab') || 'all');
    });
  });

  if (orderSearchInput) {
    orderSearchInput.addEventListener('input', applyPortalOrderFilter);
  }

  // Operator Notification Bell Dropdown & 12s Polling
  var portalLabels = boot.portal || {};
  var notificationCampaignApiBase = isOperatorPortal
    ? '/api/operator/broadcasts'
    : '/api/admin/notifications';
  var notificationForm = document.getElementById('admin-notification-form');
  var notificationHistoryBody = document.getElementById('notification-history-body');
  var notificationHistoryEmpty = document.getElementById('notification-history-empty');
  var notificationHistorySearch = document.getElementById('notification-history-search');
  var notificationHistoryStatus = document.getElementById('notification-history-status');
  var notificationLoadError = document.getElementById('notification-load-error');
  var notificationLoadErrorText = document.getElementById('notification-load-error-text');
  var notificationBody = document.getElementById('notification-body');
  var notificationBodyCount = document.getElementById('notification-body-count');
  var notificationCampaigns = [];
  var notificationSummary = {};
  var notificationPushCoverage = null;
  var notificationPushConfigured = null;

  function updateNotificationBodyCount() {
    if (notificationBody && notificationBodyCount) {
      notificationBodyCount.textContent = notificationBody.value.length.toLocaleString() + ' / 1,000';
    }
  }

  function getNotificationErrorMessage(err) {
    if (err && err.message) {
      var localizedDiagnostic = localizeBroadcastPushDiagnostic(boot.lang || 'en', err.message);
      if (localizedDiagnostic) return localizedDiagnostic;
      if (/Web Push notifications are not configured/i.test(err.message)) {
        return broadcastPushText(boot.lang || 'en', 'pushNotConfigured');
      }
    }
    if (err instanceof TypeError && /fetch|network/i.test(err.message || '')) {
      return portalLabels.notificationConnectionError || 'Could not reach the application server. Check your connection and try again.';
    }
    return err && err.message ? err.message : 'Unable to complete the notification request.';
  }

  if (notificationBody) notificationBody.addEventListener('input', updateNotificationBodyCount);
  updateNotificationBodyCount();

  function setNotificationAudienceVisibility() {
    var selected = document.querySelector('input[name="notification-audience"]:checked');
    var picker = document.getElementById('notification-member-picker');
    if (picker) picker.classList.toggle('hidden', !selected || selected.value !== 'SELECTED');
  }

  function updateNotificationSelectedCount() {
    var countEl = document.getElementById('notification-selected-count');
    if (!countEl) return;
    countEl.textContent = String(document.querySelectorAll('[data-notification-member]:checked').length);
  }

  function setNotificationScheduleVisibility() {
    var selected = document.querySelector('input[name="notification-send-mode"]:checked');
    var wrap = document.getElementById('notification-schedule-wrap');
    var dateInput = document.getElementById('notification-scheduled-at');
    var schedule = Boolean(selected && selected.value === 'SCHEDULED');
    if (wrap) wrap.classList.toggle('hidden', !schedule);
    if (dateInput) {
      dateInput.required = schedule;
      dateInput.min = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString().slice(0, 16);
    }
  }

  function applyNotificationMemberSearch() {
    var input = document.getElementById('notification-member-search');
    var query = input ? input.value.trim().toLowerCase() : '';
    document.querySelectorAll('[data-notification-member-row]').forEach(function (row) {
      var haystack = (row.getAttribute('data-search') || '').toLowerCase();
      row.classList.toggle('hidden', Boolean(query) && haystack.indexOf(query) === -1);
    });
  }

  document.querySelectorAll('input[name="notification-audience"]').forEach(function (input) {
    input.addEventListener('change', setNotificationAudienceVisibility);
  });
  document.querySelectorAll('input[name="notification-send-mode"]').forEach(function (input) {
    input.addEventListener('change', setNotificationScheduleVisibility);
  });
  var notificationMemberSearch = document.getElementById('notification-member-search');
  if (notificationMemberSearch) notificationMemberSearch.addEventListener('input', applyNotificationMemberSearch);
  document.querySelectorAll('[data-notification-member]').forEach(function (input) {
    input.addEventListener('change', updateNotificationSelectedCount);
  });
  setNotificationAudienceVisibility();
  setNotificationScheduleVisibility();
  updateNotificationSelectedCount();

  function formatNotificationDate(raw) {
    if (!raw) return '—';
    var date = new Date(raw);
    if (Number.isNaN(date.getTime())) return String(raw);
    return date.toLocaleString(portalLocale(boot.lang || 'en'));
  }

  function appendNotificationCell(row, value, className) {
    var cell = document.createElement('td');
    cell.className = className || 'px-4 py-3 align-top';
    cell.textContent = value == null ? '' : String(value);
    row.appendChild(cell);
    return cell;
  }

  function applyNotificationHistoryFilter() {
    if (!notificationHistoryBody) return;
    var query = notificationHistorySearch ? notificationHistorySearch.value.trim().toLowerCase() : '';
    var status = notificationHistoryStatus ? notificationHistoryStatus.value : 'ALL';
    var visible = 0;
    notificationHistoryBody.querySelectorAll('[data-notification-history-row]').forEach(function (row) {
      var text = (row.getAttribute('data-search') || '').toLowerCase();
      var rowStatus = row.getAttribute('data-status') || '';
      var matches = (!query || text.indexOf(query) !== -1) && (status === 'ALL' || status === rowStatus);
      row.classList.toggle('hidden', !matches);
      if (matches) visible += 1;
    });
    if (notificationHistoryEmpty) {
      notificationHistoryEmpty.classList.toggle('hidden', notificationCampaigns.length > 0 && visible > 0);
    }
  }

  async function cancelScheduledNotification(notificationId, button) {
    var confirmText = portalLabels.notificationCancelConfirm || 'Cancel this scheduled notification?';
    if (!window.confirm(confirmText)) return;
    if (button) button.disabled = true;
    try {
      await apiRequest(notificationCampaignApiBase + '/' + encodeURIComponent(notificationId), 'DELETE');
      showBanner(portalLabels.notificationCancelSchedule || 'Scheduled notification cancelled.');
      await loadAdminNotificationHistory();
    } catch (err) {
      showBanner(err.message);
      if (button) button.disabled = false;
    }
  }

  function renderAdminNotificationHistory(data) {
    if (!notificationHistoryBody) return;
    data = data && typeof data === 'object' ? data : {};
    if (notificationLoadError) notificationLoadError.classList.add('hidden');
    notificationCampaigns = Array.isArray(data.notifications) ? data.notifications : [];
    if (data.summary && typeof data.summary === 'object') notificationSummary = data.summary;
    if (data.pushCoverage && typeof data.pushCoverage === 'object') {
      notificationPushCoverage = data.pushCoverage;
    }
    if (typeof data.pushConfigured === 'boolean') notificationPushConfigured = data.pushConfigured;
    var summary = notificationSummary;
    var summaryEntries = isOperatorPortal
      ? [
        ['campaigns', summary.campaigns],
        ['scheduled', summary.scheduled],
        ['targeted', summary.targeted],
        ['pushDelivered', summary.pushDelivered],
        ['failed', summary.failedRecipients],
        ['noPush', summary.pushNotReachable],
      ]
      : [
        ['campaigns', summary.campaigns],
        ['scheduled', summary.scheduled],
        ['targeted', summary.targeted],
        ['delivered', summary.delivered],
        ['failed', summary.failedRecipients],
        ['read', summary.read],
      ];
    summaryEntries.forEach(function (entry) {
      var el = document.getElementById('notification-kpi-' + entry[0]);
      var value = Number(entry[1] || 0);
      if (el) el.textContent = (Number.isFinite(value) ? value : 0).toLocaleString(portalLocale(boot.lang || 'en'));
    });
    if (isOperatorPortal && notificationPushCoverage) {
      var pushEnabledCount = document.getElementById('notification-push-members-enabled');
      var pushTotalCount = document.getElementById('notification-push-members-total');
      if (pushEnabledCount) {
        pushEnabledCount.textContent = Number(notificationPushCoverage.enabled || 0)
          .toLocaleString(portalLocale(boot.lang || 'en'));
      }
      if (pushTotalCount) {
        pushTotalCount.textContent = Number(notificationPushCoverage.total || 0)
          .toLocaleString(portalLocale(boot.lang || 'en'));
      }
    }
    if (isOperatorPortal && typeof notificationPushConfigured === 'boolean') {
      var pushUnavailable = document.getElementById('broadcast-push-not-configured');
      var pushOption = document.querySelector('#notification-channel option[value="Push (free)"]');
      if (pushUnavailable) pushUnavailable.classList.toggle('hidden', notificationPushConfigured);
      if (pushOption) pushOption.disabled = !notificationPushConfigured;
    }

    while (notificationHistoryBody.firstChild) notificationHistoryBody.removeChild(notificationHistoryBody.firstChild);
    notificationCampaigns.forEach(function (campaign) {
      var metrics = campaign.metrics || {};
      var row = document.createElement('tr');
      row.setAttribute('data-notification-history-row', '');
      row.setAttribute('data-status', String(campaign.status || ''));
      row.setAttribute('data-search', [campaign.title, campaign.targetDescription, campaign.channel].join(' '));
      var titleCell = appendNotificationCell(row, campaign.title || '', 'px-4 py-3 align-top font-semibold');
      if (campaign.failureReason) {
        var failure = document.createElement('span');
        failure.className = 'mt-1 block max-w-xs text-[10px] font-normal text-red-600 dark:text-red-300';
        failure.textContent = String(campaign.failureReason);
        titleCell.appendChild(failure);
      }
      appendNotificationCell(row, campaign.targetDescription || '—');
      var channelLabel = campaign.channel || '—';
      if (campaign.channel === 'Push (free)') channelLabel = broadcastPushText(boot.lang || 'en', 'pushFree');
      if (campaign.channel === 'In-App + Push') channelLabel = broadcastPushText(boot.lang || 'en', 'inAppPush');
      appendNotificationCell(row, channelLabel);
      appendNotificationCell(
        row,
        formatNotificationDate(campaign.status === 'SENT' || campaign.status === 'FAILED'
          ? campaign.completedAt
          : campaign.scheduledAt),
        'px-4 py-3 align-top whitespace-nowrap'
      );
      var statusCell = appendNotificationCell(row, '', 'px-4 py-3 align-top');
      var statusBadge = document.createElement('span');
      var statusKeys = {
        SENT: 'notificationStatusSent',
        SCHEDULED: 'notificationScheduleLater',
        QUEUED: 'notificationStatusQueued',
        DISPATCHING: 'notificationStatusDispatching',
        FAILED: 'notificationStatusFailed',
        CANCELLED: 'notificationStatusCancelled'
      };
      statusBadge.className = 'inline-flex rounded-full px-2 py-1 text-[10px] font-bold uppercase ' +
        (campaign.status === 'SENT'
          ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
          : campaign.status === 'SCHEDULED' || campaign.status === 'QUEUED' || campaign.status === 'DISPATCHING'
            ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
            : 'bg-red-500/10 text-red-700 dark:text-red-300');
      statusBadge.textContent = i18nLookup(
        boot.lang || 'en',
        'portal.' + (statusKeys[campaign.status] || 'notificationStatusUnknown')
      );
      statusCell.appendChild(statusBadge);
      appendNotificationCell(row, Number(metrics.totalTargeted || 0).toLocaleString(portalLocale(boot.lang || 'en')));
      appendNotificationCell(
        row,
        Number(isOperatorPortal ? metrics.pushDelivered || 0 : metrics.delivered || 0)
          .toLocaleString(portalLocale(boot.lang || 'en'))
      );
      var failedCell = appendNotificationCell(row, Number(metrics.failed || 0).toLocaleString(portalLocale(boot.lang || 'en')));
      if (Number(metrics.smsFailed || 0) > 0) {
        var smsFailure = document.createElement('span');
        smsFailure.className = 'mt-1 block text-[10px] text-amber-700 dark:text-amber-300';
        smsFailure.textContent = memberPortalText(boot.lang || 'en', 'smsFailedCount', {
          count: Number(metrics.smsFailed).toLocaleString(portalLocale(boot.lang || 'en'))
        });
        failedCell.appendChild(smsFailure);
      }
      if (isOperatorPortal) {
        appendNotificationCell(
          row,
          Number(metrics.pushNotReachable || 0).toLocaleString(portalLocale(boot.lang || 'en'))
        );
      } else if (Number(metrics.pushNotReachable || 0) > 0) {
        var pushUnreachable = document.createElement('span');
        pushUnreachable.className = 'mt-1 block text-[10px] text-slate-500 dark:text-zinc-400';
        pushUnreachable.textContent =
          Number(metrics.pushNotReachable).toLocaleString(portalLocale(boot.lang || 'en')) + ' ' +
          broadcastPushText(boot.lang || 'en', 'notReachableByPush');
        failedCell.appendChild(pushUnreachable);
      }
      if (!isOperatorPortal) {
        appendNotificationCell(
          row,
          Number(metrics.read || 0).toLocaleString(portalLocale(boot.lang || 'en')) + ' (' +
            Number(metrics.readPercent || 0).toLocaleString(portalLocale(boot.lang || 'en'), {
              minimumFractionDigits: 1,
              maximumFractionDigits: 1
            }) + '%)',
          'px-4 py-3 align-top whitespace-nowrap'
        );
      }
      var actionCell = document.createElement('td');
      actionCell.className = 'px-4 py-3 text-right align-top';
      if (campaign.status === 'SCHEDULED') {
        var cancelButton = document.createElement('button');
        cancelButton.type = 'button';
        cancelButton.className = 'rounded-md border border-red-300 dark:border-red-900/60 px-2.5 py-1.5 text-[10px] font-semibold text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer whitespace-nowrap';
        cancelButton.textContent = portalLabels.notificationCancelSchedule || 'Cancel schedule';
        cancelButton.addEventListener('click', function () {
          cancelScheduledNotification(campaign.id, cancelButton);
        });
        actionCell.appendChild(cancelButton);
      } else {
        actionCell.textContent = '—';
      }
      row.appendChild(actionCell);
      notificationHistoryBody.appendChild(row);
    });
    if (notificationHistoryEmpty) {
      notificationHistoryEmpty.classList.toggle('hidden', notificationCampaigns.length > 0);
    }
    applyNotificationHistoryFilter();
  }

  async function loadAdminNotificationHistory() {
    if (!notificationHistoryBody) return false;
    if (isOperatorPortal) {
      return await loadOperatorPortalSection('notifications');
    }
    try {
      var result = await apiRequest(notificationCampaignApiBase, 'GET');
      renderAdminNotificationHistory(result);
      return true;
    } catch (err) {
      if (notificationLoadErrorText) {
        var isConnectionError = err instanceof TypeError && /fetch|network/i.test(err.message || '');
        notificationLoadErrorText.textContent = isConnectionError
          ? getNotificationErrorMessage(err)
          : (portalLabels.notificationLoadError || 'Could not load notification history.') + ' ' + getNotificationErrorMessage(err);
      }
      if (notificationLoadError) notificationLoadError.classList.remove('hidden');
      return false;
    }
  }

  var notificationRetryLoad = document.getElementById('notification-retry-load');
  if (notificationRetryLoad) notificationRetryLoad.addEventListener('click', loadAdminNotificationHistory);
  if (notificationHistorySearch) notificationHistorySearch.addEventListener('input', applyNotificationHistoryFilter);
  if (notificationHistoryStatus) notificationHistoryStatus.addEventListener('change', applyNotificationHistoryFilter);
  var notificationHistoryPollTimer = null;
  var notificationHistoryPollFailures = 0;
  var notificationHistoryPollInFlight = false;

  function scheduleNotificationHistoryPoll(delay) {
    if (notificationHistoryPollTimer) window.clearTimeout(notificationHistoryPollTimer);
    notificationHistoryPollTimer = window.setTimeout(pollNotificationHistory, delay);
  }

  async function pollNotificationHistory() {
    notificationHistoryPollTimer = null;
    if (document.visibilityState !== 'visible') return;
    if (isOperatorPortal && activePortalTab() !== 'notifications') {
      scheduleNotificationHistoryPoll(15000);
      return;
    }
    if (notificationHistoryPollInFlight) return;
    notificationHistoryPollInFlight = true;
    var succeeded = await loadAdminNotificationHistory();
    notificationHistoryPollInFlight = false;
    notificationHistoryPollFailures = succeeded
      ? 0
      : Math.min(notificationHistoryPollFailures + 1, 5);
    scheduleNotificationHistoryPoll(Math.min(15000 * Math.pow(2, notificationHistoryPollFailures), 300000));
  }

  if (notificationHistoryBody) {
    if (isOperatorPortal) {
      scheduleNotificationHistoryPoll(15000);
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') scheduleNotificationHistoryPoll(0);
        else if (notificationHistoryPollTimer) {
          window.clearTimeout(notificationHistoryPollTimer);
          notificationHistoryPollTimer = null;
        }
      });
    } else {
      loadAdminNotificationHistory();
      window.setInterval(function () {
        if (!document.hidden) loadAdminNotificationHistory();
      }, 15000);
    }
  }

  if (notificationForm) {
    notificationForm.addEventListener('submit', async function (event) {
      event.preventDefault();
      var errorEl = document.getElementById('notification-form-error');
      var statusEl = document.getElementById('notification-form-status');
      var sendBtn = document.getElementById('notification-send-btn');
      var title = document.getElementById('notification-title').value.trim();
      var body = document.getElementById('notification-body').value.trim();
      var notificationUrlInput = document.getElementById('notification-url');
      var notificationUrl = notificationUrlInput ? notificationUrlInput.value.trim() : '';
      var audience = document.querySelector('input[name="notification-audience"]:checked');
      var sendMode = document.querySelector('input[name="notification-send-mode"]:checked');
      var channel = document.getElementById('notification-channel').value;
      var scheduledAt = document.getElementById('notification-scheduled-at').value;
      var participantIds = Array.prototype.map.call(
        document.querySelectorAll('[data-notification-member]:checked'),
        function (checkbox) { return checkbox.value; }
      );
      if (errorEl) {
        errorEl.textContent = '';
        errorEl.classList.add('hidden');
      }
      if (!audience || !sendMode || !title || !body) {
        if (errorEl) {
          errorEl.textContent = 'Enter a title and message body.';
          errorEl.classList.remove('hidden');
        }
        return;
      }
      if (audience.value === 'SELECTED' && participantIds.length === 0) {
        if (errorEl) {
          errorEl.textContent = portalLabels.notificationSelectMembersHint || 'Select at least one member.';
          errorEl.classList.remove('hidden');
        }
        return;
      }
      if (sendMode.value === 'SCHEDULED' && !scheduledAt) {
        if (errorEl) {
          errorEl.textContent = portalLabels.notificationScheduleLabel || 'Choose a scheduled date and time.';
          errorEl.classList.remove('hidden');
        }
        return;
      }
      if (notificationUrl && (
        notificationUrl.charAt(0) !== '/' ||
        notificationUrl.indexOf('//') === 0 ||
        notificationUrl.indexOf('\\') !== -1 ||
        /[\u0000-\u001f]/.test(notificationUrl)
      )) {
        if (errorEl) {
          errorEl.textContent = broadcastPushText(boot.lang || 'en', 'invalidUrl');
          errorEl.classList.remove('hidden');
        }
        return;
      }
      if (sendBtn) sendBtn.disabled = true;
      if (statusEl) statusEl.textContent = '';
      try {
        await apiRequest(notificationCampaignApiBase, 'POST', {
          title: title,
          body: body,
          channel: channel,
          url: notificationUrl,
          audienceType: audience.value,
          participantIds: participantIds,
          sendMode: sendMode.value,
          scheduledAt: sendMode.value === 'SCHEDULED' ? scheduledAt : null,
        });
        notificationForm.reset();
        updateNotificationBodyCount();
        setNotificationAudienceVisibility();
        setNotificationScheduleVisibility();
        updateNotificationSelectedCount();
        if (statusEl) statusEl.textContent = portalLabels.notificationSendSuccess || 'Notification campaign saved.';
        await loadAdminNotificationHistory();
      } catch (err) {
        if (errorEl) {
          errorEl.textContent = getNotificationErrorMessage(err);
          errorEl.classList.remove('hidden');
        }
      } finally {
        if (sendBtn) sendBtn.disabled = false;
      }
    });
  }

  document.querySelectorAll('[data-cancel-order]').forEach(function (btn) {
    btn.addEventListener('click', async function () {
      if (isOperatorPortal) return;
      var orderId = btn.getAttribute('data-cancel-order');
      if (!orderId) return;
      var isOfflineHold = btn.getAttribute('data-offline-hold') === '1';
      var reasonPrompt = isOfflineHold
        ? (portalLabels.holdForceReleaseConfirm || 'Reason for force-releasing this hold (required):')
        : 'Reason for cancelling this order (required):';
      var reason = window.prompt(reasonPrompt);
      if (!reason || reason.trim().length < 3) {
        showBanner(isOfflineHold
          ? (portalLabels.holdAdminReasonRequired || 'A force-release reason of at least 3 characters is required.')
          : 'A reason of at least 3 characters is required.');
        return;
      }
      btn.disabled = true;
      try {
        await apiRequest('/api/admin/orders/' + encodeURIComponent(orderId) + '/cancel', 'POST', { reason: reason.trim() });
        var notice = isOfflineHold
          ? (portalLabels.holdReleasedSuccess || 'Held tickets released.')
          : (portalLabels.orderCancelledNotice || 'Order cancelled; tickets released and history retained.');
        reloadWithFlash(notice + ' (' + orderId + ')');
      } catch (err) {
        showBanner(err.message);
        btn.disabled = false;
      }
    });
  });

  document.querySelectorAll('[data-disable-customer]').forEach(function (btn) {
    btn.addEventListener('click', async function () {
      var phoneNumber = btn.getAttribute('data-customer-phone');
      if (!phoneNumber || !window.confirm(portalLabels.confirmDisableAccount || 'Disable this account? Existing ticket orders and payment history will be preserved.')) return;
      btn.disabled = true;
      try {
        await apiRequest('/api/admin/customer/deactivate', 'POST', { phoneNumber: phoneNumber });
        reloadWithFlash(portalLabels.customerAccountDisabledNotice || 'Customer account disabled; existing orders preserved.');
      } catch (err) {
        showBanner(err.message);
        btn.disabled = false;
      }
    });
  });

  document.querySelectorAll('[data-reset-customer]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var phoneNumber = btn.getAttribute('data-reset-customer');
      var resetTab = document.querySelector('[data-portal-tab="pin-reset"]');
      if (resetTab) resetTab.click();
      var phoneInput = document.getElementById('admin-customer-pin-reset-phone');
      if (phoneInput) {
        phoneInput.value = phoneNumber || '';
        phoneInput.focus();
      }
    });
  });

  var notifWrap = document.getElementById('portal-notif-wrap');
  var notifBtn = document.getElementById('portal-notif-btn');
  var notifBadge = document.getElementById('portal-notif-badge');
  var notifDropdown = document.getElementById('portal-notif-dropdown');
  var notifListEl = document.getElementById('portal-notif-list');
  var notifMarkAllBtn = document.getElementById('portal-notif-mark-all');
  var portalNotifications = Array.isArray(boot.notifications) ? boot.notifications : [];
  var portalUnreadNotifs = Number(boot.unreadNotificationsCount || 0);

  function jumpToPortalOrder(orderId) {
    if (!orderId) return;
    if (notifDropdown) notifDropdown.classList.add('hidden');
    if (notifBtn) notifBtn.setAttribute('aria-expanded', 'false');
    if (isOperatorPortal) window.location.hash = 'orders';
    else activateSection('orders');
    setPortalOrderTab('all');
    if (orderSearchInput) orderSearchInput.value = orderId;
    applyPortalOrderFilter();
    var previewBtn = document.querySelector('[data-preview-receipt="' + orderId + '"]');
    if (previewBtn) {
      previewBtn.click();
    } else {
      try {
        sessionStorage.setItem('ethio_portal_jump_order', orderId);
      } catch (_) {}
      window.location.reload();
    }
  }

  async function markOperatorNotificationRead(notifId, markAll) {
    try {
      var res = await apiRequest('/api/operator/notifications/read', 'POST', markAll ? { all: true } : { notificationId: notifId });
      if (res && Array.isArray(res.notifications)) {
        portalNotifications = res.notifications;
        portalUnreadNotifs = typeof res.unreadCount === 'number'
          ? res.unreadCount
          : portalNotifications.filter(function (n) { return !n.read; }).length;
      } else {
        portalNotifications = portalNotifications.map(function (n) {
          if (markAll || n.id === notifId) return Object.assign({}, n, { read: true });
          return n;
        });
        portalUnreadNotifs = portalNotifications.filter(function (n) { return !n.read; }).length;
      }
      renderOperatorNotifications();
    } catch (_) {}
  }

  function renderOperatorNotifications() {
    if (notifBadge) {
      notifBadge.textContent = String(portalUnreadNotifs);
      notifBadge.classList.toggle('hidden', portalUnreadNotifs <= 0);
    }
    if (notifMarkAllBtn) {
      notifMarkAllBtn.classList.toggle('hidden', portalUnreadNotifs <= 0);
    }
    if (!notifListEl) return;
    while (notifListEl.firstChild) notifListEl.removeChild(notifListEl.firstChild);

    if (portalNotifications.length === 0) {
      var emptyDiv = document.createElement('div');
      emptyDiv.className = 'p-6 text-center text-xs text-slate-500 dark:text-zinc-400';
      emptyDiv.textContent = portalLabels.notificationsEmpty || 'No notifications yet.';
      notifListEl.appendChild(emptyDiv);
      return;
    }

    portalNotifications.slice(0, 40).forEach(function (n) {
      var row = document.createElement('div');
      row.className = 'p-3.5 space-y-1.5 ' + (n.read ? 'bg-white dark:bg-[#11151B]' : 'bg-amber-50/70 dark:bg-amber-950/15');

      var top = document.createElement('div');
      top.className = 'flex items-center justify-between gap-2 text-[11px]';

      var tag = document.createElement('span');
      var isReceipt = n.kind === 'RECEIPT_SUBMITTED';
      tag.className = 'rounded px-1.5 py-0.5 font-semibold ' +
        (isReceipt
          ? 'border border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300'
          : 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300');
      tag.textContent = isReceipt
        ? (portalLabels.notifReceiptTag || 'Receipt Submitted')
        : (portalLabels.notifRegisteredTag || 'New Member');
      top.appendChild(tag);

      var timeSpan = document.createElement('span');
      timeSpan.className = 'text-[10px] text-slate-500 dark:text-zinc-400';
      timeSpan.textContent = String(n.createdAtDisplay || '');
      top.appendChild(timeSpan);

      var titleP = document.createElement('p');
      titleP.className = 'text-xs font-bold text-slate-900 dark:text-white';
      titleP.textContent = String(n.title || '');

      var msgP = document.createElement('p');
      msgP.className = 'text-xs text-slate-600 dark:text-zinc-300';
      msgP.textContent = String(n.message || '');

      row.appendChild(top);
      row.appendChild(titleP);
      row.appendChild(msgP);

      var actions = document.createElement('div');
      actions.className = 'flex items-center justify-between gap-2 pt-1';

      if (n.orderId) {
        var jumpBtn = document.createElement('button');
        jumpBtn.type = 'button';
        jumpBtn.className = 'text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer';
        jumpBtn.textContent = (portalLabels.jumpToOrderBtn || 'Open in Orders') + ' →';
        jumpBtn.addEventListener('click', function () {
          if (!n.read) markOperatorNotificationRead(n.id, false);
          jumpToPortalOrder(n.orderId);
        });
        actions.appendChild(jumpBtn);
      } else {
        actions.appendChild(document.createElement('span'));
      }

      if (!n.read) {
        var markOneBtn = document.createElement('button');
        markOneBtn.type = 'button';
        markOneBtn.className = 'text-[11px] font-medium text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white cursor-pointer';
        markOneBtn.textContent = '✓';
        markOneBtn.title = portalLabels.markAllReadBtn || 'Mark read';
        markOneBtn.addEventListener('click', function () {
          markOperatorNotificationRead(n.id, false);
        });
        actions.appendChild(markOneBtn);
      }
      row.appendChild(actions);
      notifListEl.appendChild(row);
    });
  }

  async function refreshOperatorNotifications() {
    if (!notifWrap || (isOperatorPortal && document.visibilityState !== 'visible')) return false;
    try {
      var res = await fetch('/api/operator/notifications', { credentials: 'same-origin' });
      if (!res.ok) return false;
      var data = await res.json().catch(function () { return null; });
      if (!data || typeof data !== 'object') return false;
      portalNotifications = Array.isArray(data.notifications) ? data.notifications : [];
      portalUnreadNotifs = typeof data.unreadCount === 'number'
        ? data.unreadCount
        : portalNotifications.filter(function (n) { return !n.read; }).length;
      renderOperatorNotifications();
      return true;
    } catch (_) {}
    return false;
  }

  var operatorNotificationPollTimer = null;
  var operatorNotificationPollFailures = 0;
  var operatorNotificationPollInFlight = false;

  function scheduleOperatorNotificationPoll(delay) {
    if (operatorNotificationPollTimer) window.clearTimeout(operatorNotificationPollTimer);
    operatorNotificationPollTimer = window.setTimeout(pollOperatorNotifications, delay);
  }

  async function pollOperatorNotifications() {
    operatorNotificationPollTimer = null;
    if (document.visibilityState !== 'visible') return;
    if (operatorNotificationPollInFlight) {
      scheduleOperatorNotificationPoll(12000);
      return;
    }
    operatorNotificationPollInFlight = true;
    var succeeded = await refreshOperatorNotifications();
    operatorNotificationPollInFlight = false;
    operatorNotificationPollFailures = succeeded
      ? 0
      : Math.min(operatorNotificationPollFailures + 1, 5);
    scheduleOperatorNotificationPoll(Math.min(12000 * Math.pow(2, operatorNotificationPollFailures), 300000));
  }

  if (notifBtn && notifDropdown) {
    renderOperatorNotifications();
    notifBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      var nowHidden = notifDropdown.classList.toggle('hidden');
      notifBtn.setAttribute('aria-expanded', nowHidden ? 'false' : 'true');
      if (!nowHidden) refreshOperatorNotifications();
    });
    document.addEventListener('click', function (e) {
      if (notifWrap && !notifWrap.contains(e.target)) {
        notifDropdown.classList.add('hidden');
        notifBtn.setAttribute('aria-expanded', 'false');
      }
    });
    if (isOperatorPortal) {
      scheduleOperatorNotificationPoll(12000);
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') scheduleOperatorNotificationPoll(0);
        else if (operatorNotificationPollTimer) {
          window.clearTimeout(operatorNotificationPollTimer);
          operatorNotificationPollTimer = null;
        }
      });
    } else {
      setInterval(refreshOperatorNotifications, 12000);
    }
  }
  if (notifMarkAllBtn) {
    notifMarkAllBtn.addEventListener('click', function () {
      markOperatorNotificationRead(null, true);
    });
  }

  try {
    var pendingJumpId = sessionStorage.getItem('ethio_portal_jump_order');
    if (pendingJumpId) {
      sessionStorage.removeItem('ethio_portal_jump_order');
      if (!isOperatorPortal) activateSection('orders');
      setPortalOrderTab('all');
      if (orderSearchInput) orderSearchInput.value = pendingJumpId;
      applyPortalOrderFilter();
    }
  } catch (_) {}

  // Order Receipt Preview, External Verify Links, 24h Hold Countdowns & Approve/Decline Verification
  var activePreviewOrderId = null;
  var activeRejectOrderId = null;
  var TX_REF_SAFE_RE = /^[A-Za-z0-9_-]{3,64}$/;

  function buildTxVerifyUrl(channel, txRef) {
    var cleanRef = String(txRef || '').trim();
    if (!TX_REF_SAFE_RE.test(cleanRef)) return null;
    if (channel === 'CBE') {
      return 'https://apps.cbe.com.et:100/?id=' + encodeURIComponent(cleanRef);
    }
    if (channel === 'Telebirr') {
      return 'https://transactioninfo.ethiotelecom.et/receipt/' + encodeURIComponent(cleanRef);
    }
    return null;
  }

  document.querySelectorAll('[data-tx-verify-link]').forEach(function (linkEl) {
    var ch = linkEl.getAttribute('data-tx-channel') || '';
    var ref = linkEl.getAttribute('data-tx-ref') || '';
    var safeUrl = buildTxVerifyUrl(ch, ref);
    if (safeUrl) {
      linkEl.href = safeUrl;
      linkEl.classList.remove('hidden');
    } else {
      linkEl.href = '#';
      linkEl.classList.add('hidden');
    }
  });

  function updateHoldCountdowns() {
    var prefix = (portalLabels.expiryCol || 'Hold Expiry') + ': ';
    var expiredLabel = portalLabels.holdExpiredLabel || 'Expired';
    document.querySelectorAll('[data-hold-countdown]').forEach(function (el) {
      var iso = el.getAttribute('data-hold-countdown') || '';
      var targetMs = Date.parse(iso);
      if (!Number.isFinite(targetMs)) {
        el.textContent = prefix + '—';
        return;
      }
      var diffMs = targetMs - Date.now();
      if (diffMs <= 0) {
        el.textContent = prefix + expiredLabel;
        return;
      }
      var hrs = Math.floor(diffMs / 3600000);
      var mins = Math.floor((diffMs % 3600000) / 60000);
      el.textContent = prefix + ' ' +
        hrs.toLocaleString(portalLocale(boot.lang || 'en')) + memberPortalText(boot.lang || 'en', 'hourShort') + ' ' +
        mins.toLocaleString(portalLocale(boot.lang || 'en')) + memberPortalText(boot.lang || 'en', 'minuteShort');
    });
  }
  updateHoldCountdowns();
  setInterval(updateHoldCountdowns, 60000);

  async function approveOrder(orderId) {
    if (!orderId) return;
    try {
      await apiRequest('/api/orders/' + encodeURIComponent(orderId) + '/approve', 'POST');
      var msg = portalLabels.orderApprovedNotice || 'Order approved and tickets confirmed.';
      reloadWithFlash(msg + ' (' + orderId + ')');
    } catch (err) {
      showBanner(err.message);
    }
  }

  function openRejectModal(orderId) {
    if (!orderId) return;
    activeRejectOrderId = orderId;
    closeModal('portal-receipt-modal');
    var idLabel = document.getElementById('portal-reject-order-id');
    var reasonInput = document.getElementById('reject-reason-input');
    if (idLabel) idLabel.textContent = orderId;
    if (reasonInput) reasonInput.value = portalLabels.declinePresetUnpaid || '';
    openModal('portal-reject-modal');
  }

  document.querySelectorAll('[data-approve-order]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = btn.getAttribute('data-approve-order');
      btn.disabled = true;
      approveOrder(id).finally(function () {
        btn.disabled = false;
      });
    });
  });

  document.querySelectorAll('[data-reject-order]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = btn.getAttribute('data-reject-order');
      openRejectModal(id);
    });
  });

  document.querySelectorAll('[data-reject-preset]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var preset = btn.getAttribute('data-reject-preset') || btn.textContent.trim();
      var reasonInput = document.getElementById('reject-reason-input');
      if (reasonInput) {
        reasonInput.value = preset;
        reasonInput.focus();
      }
    });
  });

  var rejectForm = document.getElementById('portal-reject-form');
  if (rejectForm) {
    rejectForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (!activeRejectOrderId) return;
      var reasonInput = document.getElementById('reject-reason-input');
      var reason = reasonInput ? reasonInput.value.trim() : '';
      if (!reason) return;
      var submitBtn = document.getElementById('confirm-reject-btn');
      if (submitBtn) submitBtn.disabled = true;
      try {
        await apiRequest('/api/orders/' + encodeURIComponent(activeRejectOrderId) + '/reject', 'POST', {
          rejectionReason: reason,
        });
        var msg = portalLabels.orderDeclinedNotice || 'Order declined and buyer notified in-system.';
        reloadWithFlash(msg + ' (' + activeRejectOrderId + ')');
      } catch (err) {
        showBanner(err.message);
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  }

  document.querySelectorAll('[data-preview-receipt]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var orderId = btn.getAttribute('data-preview-receipt');
      var url = btn.getAttribute('data-receipt-url') || '';
      var filename = btn.getAttribute('data-receipt-filename') || '';
      var sender = btn.getAttribute('data-sender-account') || '';
      var txChannel = btn.getAttribute('data-tx-channel') || '';
      var txRef = btn.getAttribute('data-tx-ref') || '';
      var isDuplicate = btn.getAttribute('data-duplicate-image') === '1';
      var summary = btn.getAttribute('data-order-summary') || '';
      var status = btn.getAttribute('data-order-status') || '';
      activePreviewOrderId = orderId;

      var titleEl = document.getElementById('portal-receipt-title');
      var subEl = document.getElementById('portal-receipt-sub');
      var imgEl = document.getElementById('portal-receipt-img');
      var fnEl = document.getElementById('portal-receipt-filename');
      var senderEl = document.getElementById('portal-receipt-sender');
      var dupBanner = document.getElementById('portal-receipt-dup-banner');
      var txEl = document.getElementById('portal-receipt-tx');
      var verifyLink = document.getElementById('portal-receipt-verify-link');
      var verifyLabel = document.getElementById('portal-receipt-verify-label');
      var actionsEl = document.getElementById('portal-receipt-actions');

      if (titleEl) titleEl.textContent = (portalLabels.receiptCol || 'Receipt') + ' · ' + orderId;
      if (subEl) subEl.textContent = summary;
      if (imgEl) imgEl.src = url;
      if (fnEl) fnEl.textContent = filename;
      if (senderEl) {
        senderEl.textContent = sender ? (portalLabels.senderCol || 'Sender Account') + ': ' + sender : '';
      }
      if (dupBanner) {
        dupBanner.classList.toggle('hidden', !isDuplicate);
      }
      if (txEl) {
        txEl.textContent = txRef ? (txChannel ? txChannel + ' · ' : '') + txRef : '';
      }
      if (verifyLink) {
        var safeUrl = buildTxVerifyUrl(txChannel, txRef);
        if (safeUrl) {
          verifyLink.href = safeUrl;
          verifyLink.classList.remove('hidden');
          if (verifyLabel) {
            verifyLabel.textContent =
              txChannel === 'CBE'
                ? (portalLabels.verifyCbeBtn || 'Verify on CBE')
                : (portalLabels.verifyTelebirrBtn || 'Verify on Telebirr');
          }
        } else {
          verifyLink.href = '#';
          verifyLink.classList.add('hidden');
        }
      }
      if (actionsEl) {
        actionsEl.classList.toggle('hidden', status !== 'PENDING');
      }
      openModal('portal-receipt-modal');
    });
  });

  var modalApproveBtn = document.getElementById('modal-approve-order-btn');
  var modalRejectBtn = document.getElementById('modal-reject-order-btn');
  if (modalApproveBtn) {
    modalApproveBtn.addEventListener('click', function () {
      approveOrder(activePreviewOrderId);
    });
  }
  if (modalRejectBtn) {
    modalRejectBtn.addEventListener('click', function () {
      openRejectModal(activePreviewOrderId);
    });
  }

  // Create Lottery Form
  var maxCap = Number(boot.maxParticipants || 100000);
  var createForm = document.getElementById('create-lottery-form');
  var createErrorBox = document.getElementById('create-lottery-error');
  var vehicleImageMaxBytes = 10 * 1024 * 1024;
  var vehicleImagePngLimitBytes = 2 * 1024 * 1024;
  var vehicleImageMaxSide = 1600;

  function createVehicleImageState(prefix, submitButtonId) {
    return {
      prefix: prefix,
      input: document.getElementById(prefix === 'new' ? 'new-image' : 'edit-image'),
      picker: document.getElementById(prefix + '-image-picker'),
      preview: document.getElementById(prefix + '-image-preview'),
      previewImage: document.getElementById(prefix + '-image-preview-img'),
      error: document.getElementById(prefix + '-image-error'),
      status: document.getElementById(prefix + '-image-status'),
      submitButton: document.getElementById(submitButtonId),
      file: null,
      originalImage: '',
      removeExisting: false,
      previewUrl: '',
      processing: false,
      submitting: false,
    };
  }

  var vehicleImageStates = {
    new: createVehicleImageState('new', 'create-lottery-submit'),
    edit: createVehicleImageState('edit', 'save-edit-lottery-btn'),
  };

  function setVehicleImageMessage(state, element, key) {
    if (!element) return;
    if (!key) {
      element.textContent = '';
      element.classList.add('hidden');
      element.removeAttribute('data-vehicle-image-message-key');
      return;
    }
    element.setAttribute('data-vehicle-image-message-key', key);
    element.textContent = vehicleImageText(boot.lang || 'en', key);
    element.classList.remove('hidden');
  }

  function showVehicleImageError(state, key) {
    setVehicleImageMessage(state, state.error, key);
  }

  function showVehicleImageRawError(state, message) {
    if (!state.error) return;
    var matchingKey = null;
    Object.keys(vehicleImageI18n).some(function (lang) {
      return ['uploadChooseError', 'tooLarge', 'invalidContent', 'removeFailed', 'storeFailed'].some(function (key) {
        if (vehicleImageText(lang, key) !== message) return false;
        matchingKey = key;
        return true;
      });
    });
    if (matchingKey) {
      setVehicleImageMessage(state, state.error, matchingKey);
      return;
    }
    state.error.removeAttribute('data-vehicle-image-message-key');
    state.error.textContent = message;
    state.error.classList.remove('hidden');
  }

  function clearVehicleImageMessages(state) {
    setVehicleImageMessage(state, state.error, '');
    setVehicleImageMessage(state, state.status, '');
  }

  function updateVehicleImageControls(state) {
    var busy = state.processing || state.submitting;
    if (state.submitButton) state.submitButton.disabled = busy;
    document.querySelectorAll(
      '[data-vehicle-image-pick="' + state.prefix + '"], [data-vehicle-image-remove="' + state.prefix + '"]'
    ).forEach(function (button) {
      button.disabled = busy;
    });
  }

  function showVehicleImagePreview(state, src, objectUrl) {
    if (state.previewUrl) URL.revokeObjectURL(state.previewUrl);
    state.previewUrl = objectUrl || '';
    if (state.previewImage) state.previewImage.src = src;
    if (state.preview) state.preview.classList.remove('hidden');
    if (state.picker) state.picker.classList.add('hidden');
  }

  function showVehicleImagePicker(state) {
    if (state.previewUrl) URL.revokeObjectURL(state.previewUrl);
    state.previewUrl = '';
    if (state.previewImage) state.previewImage.removeAttribute('src');
    if (state.preview) state.preview.classList.add('hidden');
    if (state.picker) state.picker.classList.remove('hidden');
  }

  function resetVehicleImageState(state, imageUrl) {
    if (state.input) state.input.value = '';
    state.file = null;
    state.originalImage = imageUrl || '';
    state.removeExisting = false;
    state.processing = false;
    state.submitting = false;
    clearVehicleImageMessages(state);
    if (state.originalImage) showVehicleImagePreview(state, state.originalImage, '');
    else showVehicleImagePicker(state);
    updateVehicleImageControls(state);
  }

  function vehicleImageError(key) {
    var error = new Error(key);
    error.vehicleImageMessageKey = key;
    return error;
  }

  function loadVehicleImage(file) {
    return new Promise(function (resolve, reject) {
      var objectUrl = URL.createObjectURL(file);
      var image = new Image();
      image.onload = function () {
        URL.revokeObjectURL(objectUrl);
        resolve(image);
      };
      image.onerror = function () {
        URL.revokeObjectURL(objectUrl);
        reject(vehicleImageError('processFailed'));
      };
      image.src = objectUrl;
    });
  }

  async function prepareVehicleImage(file) {
    if (file.size > vehicleImageMaxBytes) throw vehicleImageError('tooLarge');
    var header = new Uint8Array(await file.slice(0, 8).arrayBuffer());
    var isPng = header.length >= 8 &&
      header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4e && header[3] === 0x47 &&
      header[4] === 0x0d && header[5] === 0x0a && header[6] === 0x1a && header[7] === 0x0a;
    var isJpeg = header.length >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
    if (!isPng && !isJpeg) throw vehicleImageError('wrongType');

    var image = await loadVehicleImage(file);
    var width = image.naturalWidth;
    var height = image.naturalHeight;
    if (!width || !height) throw vehicleImageError('processFailed');
    var keepPng = isPng && file.size < vehicleImagePngLimitBytes;
    var longestSide = Math.max(width, height);
    if (keepPng && longestSide <= vehicleImageMaxSide) return file;

    var scale = Math.min(1, vehicleImageMaxSide / longestSide);
    var canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    var context = canvas.getContext('2d');
    if (!context) throw vehicleImageError('processFailed');
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    var outputType = keepPng ? 'image/png' : 'image/jpeg';
    var blob = await new Promise(function (resolve) {
      canvas.toBlob(resolve, outputType, outputType === 'image/jpeg' ? 0.8 : undefined);
    });
    if (!blob) throw vehicleImageError('processFailed');
    if (blob.size > vehicleImageMaxBytes) throw vehicleImageError('tooLarge');
    var extension = keepPng ? '.png' : '.jpg';
    return new File([blob], 'vehicle-image' + extension, {
      type: outputType,
      lastModified: Date.now(),
    });
  }

  Object.keys(vehicleImageStates).forEach(function (key) {
    var state = vehicleImageStates[key];
    if (state.input) {
      state.input.addEventListener('change', async function () {
        var file = state.input.files && state.input.files[0];
        state.input.value = '';
        if (!file || state.processing || state.submitting) return;

        state.file = null;
        if (state.originalImage && !state.removeExisting) {
          showVehicleImagePreview(state, state.originalImage, '');
        } else {
          showVehicleImagePicker(state);
        }
        clearVehicleImageMessages(state);
        state.processing = true;
        setVehicleImageMessage(state, state.status, 'processing');
        updateVehicleImageControls(state);
        try {
          state.file = await prepareVehicleImage(file);
          state.removeExisting = false;
          var previewUrl = URL.createObjectURL(state.file);
          showVehicleImagePreview(state, previewUrl, previewUrl);
        } catch (error) {
          showVehicleImageError(state, error.vehicleImageMessageKey || 'processFailed');
        } finally {
          state.processing = false;
          setVehicleImageMessage(state, state.status, '');
          updateVehicleImageControls(state);
        }
      });
    }
  });

  document.querySelectorAll('[data-vehicle-image-pick]').forEach(function (button) {
    button.addEventListener('click', function () {
      var state = vehicleImageStates[button.getAttribute('data-vehicle-image-pick')];
      if (state && state.input && !state.processing && !state.submitting) state.input.click();
    });
  });
  document.querySelectorAll('[data-vehicle-image-remove]').forEach(function (button) {
    button.addEventListener('click', function () {
      var state = vehicleImageStates[button.getAttribute('data-vehicle-image-remove')];
      if (!state || state.processing || state.submitting) return;
      state.file = null;
      state.removeExisting = state.prefix === 'edit' && Boolean(state.originalImage);
      if (state.input) state.input.value = '';
      showVehicleImagePicker(state);
      clearVehicleImageMessages(state);
    });
  });

  function parseMarketValueText(raw) {
    var text = String(raw || '').trim();
    if (!text) return 0;
    var matches = text.match(/[\d,]+(?:\.\d+)?/g) || [];
    var best = 0;
    for (var i = 0; i < matches.length; i++) {
      var num = Number(matches[i].replace(/,/g, ''));
      if (Number.isFinite(num) && num > best) best = num;
    }
    return best > 0 ? Math.round(best) : 0;
  }

  function showCreateError(msg) {
    if (createErrorBox) {
      createErrorBox.textContent = msg;
      createErrorBox.classList.remove('hidden');
    } else {
      showBanner(msg);
    }
  }

  function formatLocalDatetimePlusDays(baseStr, days) {
    var d = baseStr ? new Date(baseStr) : new Date();
    if (isNaN(d.getTime())) d = new Date();
    d.setDate(d.getDate() + (days || 7));
    var pad2 = function (n) { return String(n).padStart(2, '0'); };
    return (
      d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) +
      'T' + pad2(d.getHours()) + ':' + pad2(d.getMinutes())
    );
  }

  document.querySelectorAll('[data-clone-lottery]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (!isOperatorPortal) activateSection('lotteries');
      if (createErrorBox) {
        createErrorBox.textContent = '';
        createErrorBox.classList.add('hidden');
      }
      var setVal = function (id, val) {
        var el = document.getElementById(id);
        if (el) el.value = val;
      };
      setVal('new-cloned-from-id', btn.getAttribute('data-clone-lottery') || '');
      setVal('new-image', '');
      resetVehicleImageState(vehicleImageStates.new, '');
      setVal('new-name', btn.getAttribute('data-name') || '');
      setVal('new-trim', btn.getAttribute('data-trim') || '');
      setVal('new-category', btn.getAttribute('data-category') || '');
      setVal('new-model-year', btn.getAttribute('data-model-year') || '');
      setVal('new-starting-ticket', '0001');
      setVal('new-market-value', btn.getAttribute('data-market-value') || '');
      setVal('new-ticket-price', btn.getAttribute('data-ticket-price') || '');
      setVal('new-service-fee', btn.getAttribute('data-service-fee') || '0');
      setVal('new-total-tickets', String(Math.min(Number(btn.getAttribute('data-total-tickets') || maxCap), maxCap)));
      setVal('new-permit-number', btn.getAttribute('data-permit-number') || '');
      setVal('new-inspection-location', btn.getAttribute('data-inspection-location') || '');
      setVal('new-location', btn.getAttribute('data-location') || '');
      setVal('new-operator-email', btn.getAttribute('data-operator-email') || '');
      setVal('new-specs', btn.getAttribute('data-specs') || '');
      setVal('new-draw-date', formatLocalDatetimePlusDays(btn.getAttribute('data-draw-input'), 7));
      var fullSoldEl = document.getElementById('new-require-full-sold');
      if (fullSoldEl) fullSoldEl.checked = btn.getAttribute('data-require-full-sold') === '1';
      openModal('create-lottery-modal');
    });
  });

  if (createForm) {
    var createPriceInput = document.getElementById('new-ticket-price');
    var createMarketInput = document.getElementById('new-market-value');
    var createMarketWarning = document.getElementById('new-market-value-warning');
    function formatCommaInput(input) {
      var digits = (input.value || '').replace(/[^0-9]/g, '');
      input.value = digits ? Number(digits).toLocaleString('en-US') : '';
    }
    function updateRevenuePreview() {
      var total = Number(createTotalInput ? createTotalInput.value : 0);
      var price = Number(createPriceInput ? createPriceInput.value : 0);
      var value = parseMarketValueText(createMarketInput ? createMarketInput.value : '');
      var gross = (Number.isFinite(total) ? total : 0) * (Number.isFinite(price) ? price : 0);
      var fee = 0;
      var grossEl = document.getElementById('revenue-preview-gross');
      var netEl = document.getElementById('revenue-preview-net');
      var feeEl = document.getElementById('revenue-preview-fee');
      var valueEl = document.getElementById('revenue-preview-value');
      if (grossEl) grossEl.textContent = gross.toLocaleString('en-US') + ' ETB';
      if (netEl) netEl.textContent = (gross - fee).toLocaleString('en-US') + ' ETB';
      if (feeEl) feeEl.textContent = fee.toLocaleString('en-US') + ' ETB';
      if (valueEl) valueEl.textContent = value.toLocaleString('en-US') + ' ETB';
      if (createMarketWarning) {
        var warning = '';
        if (value > 0 && gross > 0 && gross < value) {
          warning = boot.lang === 'am'
            ? 'ገቢው ከመኪናው ዋጋ ያነሰ ነው። ገንዘብ ሊያጡ ይችላሉ።'
            : boot.lang === 'om'
              ? 'Galii qaalii konkolaataa gadi buʼeera. Maallaqa dhabuu dandeessa.'
              : 'Revenue is below the car\'s value. You may lose money.';
        } else if (value > 0 && gross > value * 3) {
          warning = boot.lang === 'am'
            ? 'የትኬት ዋጋው ከመኪናው ዋጋ ጋር ሲነጻጸር በጣም ከፍተኛ ይመስላል። እባክዎ አረጋግጡ።'
            : boot.lang === 'om'
              ? 'Gatii tikeetii gatii konkolaataa waliin yoo madaalamu baay’ee ol dheeraa fakkaata. Mee ilaali.'
              : 'Ticket price looks very high compared to the car\'s value. Please double-check.';
        }
        createMarketWarning.textContent = warning;
        createMarketWarning.classList.toggle('hidden', !warning);
      }
    }
    if (createMarketInput) {
      createMarketInput.addEventListener('blur', function () {
        formatCommaInput(createMarketInput);
        updateRevenuePreview();
      });
      createMarketInput.addEventListener('input', updateRevenuePreview);
    }
    if (createPriceInput) createPriceInput.addEventListener('input', updateRevenuePreview);
    if (createTotalInput) createTotalInput.addEventListener('input', updateRevenuePreview);
    updateRevenuePreview();
    var createTotalInput = document.getElementById('new-total-tickets');
    var createStartingInput = document.getElementById('new-starting-ticket');
    function ticketNumberWidth(total) {
      if (total <= 9999) return 4;
      if (total <= 99999) return 5;
      return 6;
    }
    function syncStartingTicketWidth() {
      var total = Number(createTotalInput ? createTotalInput.value : 2000);
      if (!Number.isFinite(total) || total < 10) total = 10;
      var width = ticketNumberWidth(total);
      if (createStartingInput) {
        createStartingInput.value = String(1).padStart(width, '0');
        createStartingInput.setAttribute('maxlength', String(width));
      }
      updateRevenuePreview();
    }
    document.querySelectorAll('[data-ticket-total]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        if (createTotalInput) createTotalInput.value = chip.getAttribute('data-ticket-total') || '';
        syncStartingTicketWidth();
      });
    });
    if (createTotalInput) createTotalInput.addEventListener('input', syncStartingTicketWidth);
    syncStartingTicketWidth();

    createForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (vehicleImageStates.new.processing || vehicleImageStates.new.submitting) return;
      if (createErrorBox) {
        createErrorBox.textContent = '';
        createErrorBox.classList.add('hidden');
      }

      var nameVal = document.getElementById('new-name').value.trim();
      var trimVal = document.getElementById('new-trim').value.trim();
      var categoryVal = document.getElementById('new-category').value.trim();
      var modelYearEl = document.getElementById('new-model-year');
      var carModelYearVal = modelYearEl ? modelYearEl.value.trim() : '';
      var startTktEl = document.getElementById('new-starting-ticket');
      var startTktVal = startTktEl ? startTktEl.value.trim() : '';
      var rawMarketDisplay = document.getElementById('new-market-value').value.trim();
      var parsedMarketEtb = parseMarketValueText(rawMarketDisplay);
      var ticketPriceVal = Number(document.getElementById('new-ticket-price').value);
      var serviceFeeEl = document.getElementById('new-service-fee');
      var serviceFeeVal = serviceFeeEl
        ? (serviceFeeEl.value !== '' ? Number(serviceFeeEl.value) : 0)
        : null;
      var totalTktVal = Number(document.getElementById('new-total-tickets').value);
      var drawDateVal = document.getElementById('new-draw-date').value.trim();
      var permitEl = document.getElementById('new-permit-number');
      var permitVal = permitEl ? permitEl.value.trim() : '';
      var inspectionEl = document.getElementById('new-inspection-location');
      var inspectionVal = inspectionEl ? inspectionEl.value.trim() : '';
      var locationEl = document.getElementById('new-location');
      var locationVal = locationEl ? locationEl.value.trim() : '';
      var specsEl = document.getElementById('new-specs');
      var specsVal = specsEl ? specsEl.value.trim() : '';
      var clonedFromEl = document.getElementById('new-cloned-from-id');
      var clonedFromVal = clonedFromEl ? clonedFromEl.value.trim() : '';
      var fullSoldEl = document.getElementById('new-require-full-sold');
      var fullSoldVal = Boolean(fullSoldEl && fullSoldEl.checked);

      if (nameVal.length < 2 || trimVal.length < 2) {
        showCreateError('Please fill in Vehicle Name and Trim / Edition.');
        return;
      }
      var modelYear = Number(carModelYearVal);
      var nextYear = new Date().getFullYear() + 1;
      if (!/^\d{4}$/.test(carModelYearVal) || modelYear < 1990 || modelYear > nextYear) {
        showCreateError('Model Year must be a 4-digit year from 1990 to ' + nextYear + '.');
        return;
      }
      if (!startTktVal) {
        showCreateError('Enter a starting ticket number or code (e.g. 001).');
        return;
      }
      if (!Number.isFinite(parsedMarketEtb) || parsedMarketEtb <= 0) {
        showCreateError('Enter a valid estimated market value (e.g. 3,500,000 ETB · Code 2).');
        return;
      }
      if (!Number.isFinite(ticketPriceVal) || ticketPriceVal < 1) {
        showCreateError('Ticket price must be at least 1 ETB.');
        return;
      }
      if (serviceFeeEl && (!Number.isFinite(serviceFeeVal) || serviceFeeVal < 0)) {
        showCreateError('Service fee must be 0 ETB or greater.');
        return;
      }
      if (!Number.isInteger(totalTktVal) || totalTktVal < 10 || totalTktVal > 100000) {
        showCreateError('Total tickets must be a whole number from 10 to 100,000.');
        return;
      }
      if (!drawDateVal) {
        showCreateError('Please choose a scheduled draw date and time.');
        return;
      }
      var drawTime = new Date(drawDateVal);
      if (!Number.isFinite(drawTime.getTime()) || drawTime.getTime() < Date.now() + 60 * 60 * 1000) {
        showCreateError('Scheduled draw date and time must be at least 1 hour in the future.');
        return;
      }
      var payload = {
        name: nameVal,
        trim: trimVal,
        category: categoryVal,
        carModelYear: carModelYearVal,
        startingTicketNumber: startTktVal,
        marketValueDisplay: rawMarketDisplay,
        marketValueEtb: parsedMarketEtb,
        ticketPriceEtb: Math.round(ticketPriceVal),
        totalTickets: Math.round(totalTktVal),
        drawDateLocal: drawDateVal,
        requireFullSoldBeforeDraw: fullSoldVal,
      };
      if (permitVal) payload.permitNumber = permitVal;
      if (inspectionVal) payload.inspectionLocation = inspectionVal;
      if (locationVal) payload.location = locationVal;
      if (specsVal) payload.specs = specsVal;
      if (serviceFeeEl) payload.serviceFeeEtb = Math.round(serviceFeeVal);
      if (clonedFromVal) payload.clonedFromLotteryId = clonedFromVal;
      var companyEl = document.getElementById('new-company-name');
      if (companyEl) payload.companyName = companyEl.value.trim();
      var imageState = vehicleImageStates.new;
      var imageFile = imageState.file;
      imageState.submitting = true;
      setVehicleImageMessage(imageState, imageState.status, imageFile ? 'uploading' : 'saving');
      updateVehicleImageControls(imageState);
      try {
        if (imageFile) {
          var formData = new FormData();
          Object.keys(payload).forEach(function (key) {
            formData.append(key, String(payload[key]));
          });
          formData.append('image', imageFile);
          await apiRequest('/api/lotteries/with-image', 'POST', formData);
        } else {
          await apiRequest('/api/lotteries', 'POST', payload);
        }
        reloadWithFlash(memberPortalText(boot.lang || 'en', 'lotteryCreated', {
          name: payload.name
        }));
      } catch (err) {
        if (imageFile) showVehicleImageRawError(imageState, err.message);
        else showCreateError(err.message);
      } finally {
        imageState.submitting = false;
        setVehicleImageMessage(imageState, imageState.status, '');
        updateVehicleImageControls(imageState);
      }
    });
  }

  // Edit Lottery Modal Open + Save
  var editErrorBox = document.getElementById('edit-lottery-error');
  var editForm = document.getElementById('edit-lottery-form');
  var saveEditBtn = document.getElementById('save-edit-lottery-btn');

  document.querySelectorAll('[data-edit-lottery]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = btn.getAttribute('data-edit-lottery');
      var name = btn.getAttribute('data-name') || '';
      var trim = btn.getAttribute('data-trim') || '';
      var drawInput = btn.getAttribute('data-draw-input') || '2026-12-25T18:00';
      var opEmail = btn.getAttribute('data-operator-email') || '';
      var ticketPrice = btn.getAttribute('data-ticket-price') || '100';
      var marketValue = btn.getAttribute('data-market-value') || '';
      var serviceFee = btn.getAttribute('data-service-fee') || '0';
      var permitNumber = btn.getAttribute('data-permit-number') || '';
      var inspectionLocation = btn.getAttribute('data-inspection-location') || '';
      var requireFullSold = btn.getAttribute('data-require-full-sold') === '1';
      var twitchChannel = btn.getAttribute('data-twitch-channel') || '';
      var twitchLiveActive = btn.getAttribute('data-twitch-live-active') === '1';
      var totalTickets = Math.min(Number(btn.getAttribute('data-total-tickets') || maxCap), maxCap);
      var ticketsSold = Number(btn.getAttribute('data-tickets-sold') || '0');
      var status = btn.getAttribute('data-status') || 'active';

      document.getElementById('edit-lottery-id').value = id;
      document.getElementById('edit-lottery-id-label').textContent = id;
      document.getElementById('edit-tickets-sold').value = String(ticketsSold);
      document.getElementById('edit-name').value = name;
      document.getElementById('edit-trim').value = trim;
      document.getElementById('edit-draw-date').value = drawInput;
      document.getElementById('edit-operator-email').value = opEmail;
      document.getElementById('edit-ticket-price').value = ticketPrice;
      var editMarketValue = document.getElementById('edit-market-value');
      if (editMarketValue) editMarketValue.value = marketValue;
      if (typeof updateEditRevenuePreview === 'function') updateEditRevenuePreview();
      var editFeeEl = document.getElementById('edit-service-fee');
      if (editFeeEl) editFeeEl.value = serviceFee;
      var editPermitEl = document.getElementById('edit-permit-number');
      if (editPermitEl) editPermitEl.value = permitNumber;
      var editInspEl = document.getElementById('edit-inspection-location');
      if (editInspEl) editInspEl.value = inspectionLocation;
      var editImageEl = document.getElementById('edit-image');
      if (editImageEl) editImageEl.value = '';
      resetVehicleImageState(vehicleImageStates.edit, btn.getAttribute('data-image') || '');
      var editLockEl = document.getElementById('edit-require-full-sold');
      if (editLockEl) editLockEl.checked = requireFullSold;
      var editTwitchChannelEl = document.getElementById('edit-twitch-channel');
      if (editTwitchChannelEl) editTwitchChannelEl.value = twitchChannel;
      var editTwitchLiveActiveEl = document.getElementById('edit-twitch-live-active');
      if (editTwitchLiveActiveEl) editTwitchLiveActiveEl.checked = twitchLiveActive;
      var totalEl = document.getElementById('edit-total-tickets');
      totalEl.value = String(totalTickets);
      totalEl.min = String(Math.min(Math.max(1, ticketsSold), maxCap));
      document.getElementById('edit-sold-hint-value').textContent = ticketsSold.toLocaleString('en-US');
      document.getElementById('edit-status').value = status;

      if (editErrorBox) {
        editErrorBox.textContent = '';
        editErrorBox.classList.add('hidden');
      }
      openModal('edit-lottery-modal');
    });
  });

  if (editForm) {
    var editTicketPriceInput = document.getElementById('edit-ticket-price');
    var editTotalTicketsInput = document.getElementById('edit-total-tickets');
    var editMarketValueInput = document.getElementById('edit-market-value');
    window.updateEditRevenuePreview = function () {
      var total = Number(editTotalTicketsInput ? editTotalTicketsInput.value : 0);
      var price = Number(editTicketPriceInput ? editTicketPriceInput.value : 0);
      var value = parseMarketValueText(editMarketValueInput ? editMarketValueInput.value : '');
      var gross = total * price;
      var grossEl = document.getElementById('edit-revenue-gross');
      var valueEl = document.getElementById('edit-revenue-value');
      var warningEl = document.getElementById('edit-revenue-warning');
      if (grossEl) grossEl.textContent = gross.toLocaleString('en-US') + ' ETB';
      if (valueEl) valueEl.textContent = value.toLocaleString('en-US') + ' ETB';
      var warning = '';
      if (value > 0 && gross > 0 && gross < value) {
        warning = boot.lang === 'am'
          ? 'ገቢው ከመኪናው ዋጋ ያነሰ ነው። ገንዘብ ሊያጡ ይችላሉ።'
          : boot.lang === 'om'
            ? 'Galii qaalii konkolaataa gadi buʼeera. Maallaqa dhabuu dandeessa.'
            : 'Revenue is below the car\'s value. You may lose money.';
      } else if (value > 0 && gross > value * 3) {
        warning = boot.lang === 'am'
          ? 'የትኬት ዋጋው ከመኪናው ዋጋ ጋር ሲነጻጸር በጣም ከፍተኛ ይመስላል። እባክዎ አረጋግጡ።'
          : boot.lang === 'om'
            ? 'Gatii tikeetii gatii konkolaataa waliin yoo madaalamu baay’ee ol dheeraa fakkaata. Mee ilaali.'
            : 'Ticket price looks very high compared to the car\'s value. Please double-check.';
      }
      if (warningEl) {
        warningEl.textContent = warning;
        warningEl.classList.toggle('hidden', !warning);
      }
    };
    [editTicketPriceInput, editTotalTicketsInput, editMarketValueInput].forEach(function (el) {
      if (el) el.addEventListener('input', updateEditRevenuePreview);
    });
    editForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (vehicleImageStates.edit.processing || vehicleImageStates.edit.submitting) return;
      var id = document.getElementById('edit-lottery-id').value;
      var ticketsSold = Number(document.getElementById('edit-tickets-sold').value || '0');
      var cleanName = document.getElementById('edit-name').value.trim();
      var cleanTrim = document.getElementById('edit-trim').value.trim();
      var drawDateLocal = document.getElementById('edit-draw-date').value;
      var operatorEmail = document.getElementById('edit-operator-email').value.trim();
      var ticketPriceEtb = Number(document.getElementById('edit-ticket-price').value);
      var editFeeEl = document.getElementById('edit-service-fee');
      var serviceFeeEtb = editFeeEl && editFeeEl.value !== '' ? Number(editFeeEl.value) : 0;
      var editPermitEl = document.getElementById('edit-permit-number');
      var permitNumber = editPermitEl ? editPermitEl.value.trim() : '';
      var editInspEl = document.getElementById('edit-inspection-location');
      var inspectionLocation = editInspEl ? editInspEl.value.trim() : '';
      var editLockEl = document.getElementById('edit-require-full-sold');
      var requireFullSoldBeforeDraw = Boolean(editLockEl && editLockEl.checked);
      var editTwitchChannelEl = document.getElementById('edit-twitch-channel');
      var twitchChannel = editTwitchChannelEl
        ? editTwitchChannelEl.value.trim().toLowerCase().replace(/^@/, '')
        : '';
      var editTwitchLiveActiveEl = document.getElementById('edit-twitch-live-active');
      var twitchLiveActive = Boolean(editTwitchLiveActiveEl && editTwitchLiveActiveEl.checked);
      var totalTickets = Number(document.getElementById('edit-total-tickets').value);
      var status = document.getElementById('edit-status').value;
      var marketValueEtb = parseMarketValueText(document.getElementById('edit-market-value').value);

      function showEditError(msg) {
        if (!editErrorBox) return;
        editErrorBox.textContent = msg;
        editErrorBox.classList.remove('hidden');
      }

      if (cleanName.length < 2 || cleanName.length > 120) {
        showEditError('Vehicle name must be between 2 and 120 characters.');
        return;
      }
      if (cleanTrim.length < 2 || cleanTrim.length > 120) {
        showEditError('Vehicle model must be between 2 and 120 characters.');
        return;
      }
      if (operatorEmail.indexOf('@') === -1 || operatorEmail.length < 5) {
        showEditError('Please enter a valid operator email address.');
        return;
      }
      if (!Number.isFinite(ticketPriceEtb) || ticketPriceEtb < 1) {
        showEditError('Ticket price must be greater than 0 ETB.');
        return;
      }
      if (editFeeEl && (!Number.isFinite(serviceFeeEtb) || serviceFeeEtb < 0)) {
        showEditError('Service fee must be 0 ETB or greater.');
        return;
      }
      if (!Number.isFinite(totalTickets) || totalTickets < Math.min(Math.max(1, ticketsSold), maxCap)) {
        showEditError((boot.limitTooLowErr || 'Total ticket limit cannot be lower than already sold tickets') + ' (' + ticketsSold.toLocaleString('en-US') + ').');
        return;
      }
      if (totalTickets > maxCap) {
        showEditError('Total participant limit cannot exceed ' + maxCap.toLocaleString('en-US') + '.');
        return;
      }
      if (twitchChannel && !/^[a-z0-9_]{3,25}$/.test(twitchChannel)) {
        showEditError('Twitch channel username must be 3-25 letters, numbers, or underscores.');
        return;
      }
      if (twitchLiveActive && !twitchChannel) {
        showEditError('Enter a Twitch channel username before activating Live Draw.');
        return;
      }

      if (editErrorBox) editErrorBox.classList.add('hidden');
      var imageState = vehicleImageStates.edit;
      var editImageFile = imageState.file;
      var removeImage = imageState.removeExisting && !editImageFile;
      imageState.submitting = true;
      setVehicleImageMessage(imageState, imageState.status, 'saving');
      updateVehicleImageControls(imageState);
      var vehicleDetailsSaved = false;
      try {
        var updatePayload = {
          name: cleanName,
          trim: cleanTrim,
          drawDateLocal: drawDateLocal,
          operatorEmail: operatorEmail,
          ticketPriceEtb: Math.round(ticketPriceEtb),
          requireFullSoldBeforeDraw: requireFullSoldBeforeDraw,
          twitchChannel: twitchChannel,
          twitchLiveActive: twitchLiveActive,
          totalTickets: Math.round(totalTickets),
          status: status,
          marketValueEtb: marketValueEtb,
        };
        if (editPermitEl) updatePayload.permitNumber = permitNumber;
        if (editInspEl) updatePayload.inspectionLocation = inspectionLocation;
        if (editFeeEl) updatePayload.serviceFeeEtb = Math.round(serviceFeeEtb);
        await apiRequest('/api/lotteries/' + encodeURIComponent(id), 'PUT', updatePayload);
        vehicleDetailsSaved = true;
        if (editImageFile) {
          setVehicleImageMessage(imageState, imageState.status, 'uploading');
          var imageFormData = new FormData();
          imageFormData.append('image', editImageFile);
          await apiRequest('/api/lotteries/' + encodeURIComponent(id) + '/image', 'POST', imageFormData);
        } else if (removeImage) {
          setVehicleImageMessage(imageState, imageState.status, 'removing');
          await apiRequest('/api/lotteries/' + encodeURIComponent(id) + '/image', 'DELETE');
        }
        reloadWithFlash(memberPortalText(boot.lang || 'en', 'lotteryUpdated', {
          name: cleanName
        }));
      } catch (err) {
        if (vehicleDetailsSaved && (editImageFile || removeImage)) {
          showVehicleImageRawError(imageState, err.message);
        } else {
          showEditError(err.message);
        }
      } finally {
        imageState.submitting = false;
        setVehicleImageMessage(imageState, imageState.status, '');
        updateVehicleImageControls(imageState);
      }
    });
  }

  // Toggle Pause / Resume
  document.querySelectorAll('[data-toggle-lottery]').forEach(function (btn) {
    btn.addEventListener('click', async function () {
      var id = btn.getAttribute('data-toggle-lottery');
      try {
        var res = await apiRequest('/api/lotteries/' + encodeURIComponent(id) + '/toggle', 'POST');
        reloadWithFlash(memberPortalText(boot.lang || 'en', 'lotteryStatusUpdated', {
          status: memberStatusText(boot.lang || 'en', res.status)
        }));
      } catch (err) {
        showBanner(err.message);
      }
    });
  });

  function updateLotteryCountdowns() {
    document.querySelectorAll('[data-lottery-countdown]').forEach(function (el) {
      var drawIso = el.getAttribute('data-draw-iso') || '';
      var lotteryStatus = el.getAttribute('data-status') || '';
      if (lotteryStatus === 'drawn' || lotteryStatus === 'archived') {
        el.textContent = '';
        return;
      }
      var drawTime = new Date(drawIso);
      if (!Number.isFinite(drawTime.getTime())) {
        el.textContent = '';
        return;
      }
      var diff = drawTime.getTime() - Date.now();
      if (diff <= 0) {
        el.textContent = i18nLookup(boot.lang || 'en', 'portal.drawOverdue');
        el.classList.add('text-red-600');
        el.classList.remove('text-slate-500');
        return;
      }
      var days = Math.floor(diff / 86400000);
      var hours = Math.floor((diff % 86400000) / 3600000);
      var prefix = i18nLookup(boot.lang || 'en', 'portal.drawIn');
      if (days > 0) {
        var dayLabel = i18nLookup(boot.lang || 'en', days === 1 ? 'portal.day' : 'portal.days');
        el.textContent = prefix + ' ' + days.toLocaleString(portalLocale(boot.lang || 'en')) + ' ' + dayLabel;
      } else {
        var hourLabel = i18nLookup(boot.lang || 'en', hours === 1 ? 'portal.hour' : 'portal.hours');
        el.textContent = prefix + ' ' + hours.toLocaleString(portalLocale(boot.lang || 'en')) + ' ' + hourLabel;
      }
      el.classList.remove('text-red-600');
    });
  }
  updateLotteryCountdowns();
  window.setInterval(updateLotteryCountdowns, 60000);

  var lotteryActionDialog = document.getElementById('lottery-action-dialog');
  var lotteryActionMessage = document.getElementById('lottery-action-dialog-message');
  var lotteryActionConfirm = document.getElementById('lottery-action-dialog-confirm');
  var lotteryActionCancel = document.getElementById('lottery-action-dialog-cancel');
  var pendingLotteryAction = null;

  function renderLotteryActionDialog() {
    if (!pendingLotteryAction) return;
    if (lotteryActionMessage) {
      lotteryActionMessage.textContent = memberPortalText(
        boot.lang || 'en',
        pendingLotteryAction.action === 'delete' ? 'deleteLotteryConfirm' : 'archiveLotteryConfirm',
        { name: pendingLotteryAction.name }
      );
    }
    if (lotteryActionConfirm) {
      lotteryActionConfirm.textContent = i18nLookup(
        boot.lang || 'en',
        pendingLotteryAction.action === 'delete' ? 'portal.delete' : 'portal.archive'
      );
    }
  }

  function openLotteryActionDialog(action, id, name) {
    pendingLotteryAction = { action: action, id: id, name: name };
    renderLotteryActionDialog();
    if (lotteryActionDialog) lotteryActionDialog.classList.remove('hidden');
  }

  document.querySelectorAll('[data-delete-lottery], [data-archive-lottery]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var deleteAction = btn.hasAttribute('data-delete-lottery');
      openLotteryActionDialog(deleteAction ? 'delete' : 'archive', btn.getAttribute(deleteAction ? 'data-delete-lottery' : 'data-archive-lottery'), btn.getAttribute('data-lottery-name') || '');
    });
  });
  if (lotteryActionCancel) lotteryActionCancel.addEventListener('click', function () {
    pendingLotteryAction = null;
    if (lotteryActionDialog) lotteryActionDialog.classList.add('hidden');
  });
  if (lotteryActionConfirm) lotteryActionConfirm.addEventListener('click', async function () {
    if (!pendingLotteryAction) return;
    var action = pendingLotteryAction;
    pendingLotteryAction = null;
    if (lotteryActionDialog) lotteryActionDialog.classList.add('hidden');
    try {
      var method = action.action === 'delete' ? 'DELETE' : 'POST';
      var endpoint = action.action === 'delete'
        ? '/api/lotteries/' + encodeURIComponent(action.id)
        : '/api/lotteries/' + encodeURIComponent(action.id) + '/archive';
      await apiRequest(endpoint, method);
      reloadWithFlash(memberPortalText(
        boot.lang || 'en',
        action.action === 'delete' ? 'lotteryDeleted' : 'lotteryArchived'
      ));
    } catch (err) {
      showBanner(err.message);
    }
  });

  // Lock the eligible paid-ticket snapshot, then let the guest trigger the single spin.
  var drawForm = document.getElementById('execute-draw-form');
  var drawErrorBox = document.getElementById('portal-draw-error');
  var lockPoolBtn = document.getElementById('draw-lock-pool-btn');
  var guestSpinBtn = document.getElementById('guest-spin-btn');
  var participantBoard = document.getElementById('locked-participant-board');
  var participantRows = document.getElementById('locked-participant-rows');
  var drawLotterySelect = document.getElementById('draw-lottery-id');
  var lockedDrawPool = null;
  var lockedDrawResult = null;
  var drawReloadBtn = document.getElementById('portal-draw-reload-btn');
  var ld = boot.liveDraw || {};

  function showDrawError(message) {
    if (!drawErrorBox) return;
    drawErrorBox.textContent = message;
    drawErrorBox.classList.remove('hidden');
  }

  function renderLockedParticipants(pool) {
    if (!participantRows || !participantBoard) return;
    participantRows.textContent = '';
    pool.participants.forEach(function (person) {
      var row = document.createElement('tr');
      row.className = 'border-t border-zinc-800 text-zinc-200';
      [person.ticketId, person.participantName, person.maskedPhone, person.combination].forEach(function (value) {
        var cell = document.createElement('td');
        cell.className = 'p-2';
        cell.textContent = String(value || '');
        row.appendChild(cell);
      });
      participantRows.appendChild(row);
    });
    document.getElementById('locked-ticket-count').textContent =
      Number(pool.lockedParticipantCount).toLocaleString('en-US') + ' Confirmed Tickets';
    document.getElementById('locked-ticket-time').textContent =
      'Pool locked at ' + pool.lockedAt + ' · New entries are excluded from this draw.';
    participantBoard.classList.remove('hidden');
    if (guestSpinBtn) guestSpinBtn.disabled = false;
  }

  if (lockPoolBtn) {
    lockPoolBtn.addEventListener('click', async function () {
      var lotteryId = drawLotterySelect ? drawLotterySelect.value : '';
      if (!lotteryId) return;
      if (drawErrorBox) drawErrorBox.classList.add('hidden');
      lockPoolBtn.disabled = true;
      var label = lockPoolBtn.querySelector('span');
      if (label) label.textContent = 'Locking confirmed paid tickets…';
      try {
        lockedDrawPool = await apiRequest('/api/draws/lock', 'POST', { lotteryId: lotteryId });
        if (!lockedDrawPool || !lockedDrawPool.lockId || !Array.isArray(lockedDrawPool.participants)) {
          throw new Error('The server returned an invalid locked participant list.');
        }
        renderLockedParticipants(lockedDrawPool);
        if (drawLotterySelect) drawLotterySelect.disabled = true;
        if (label) label.textContent = 'Ticket Pool Locked';
        lockPoolBtn.classList.remove('bg-emerald-600', 'hover:bg-emerald-500');
        lockPoolBtn.classList.add('bg-zinc-700');
        showBanner(lockedDrawPool.lockedParticipantCount.toLocaleString('en-US') + ' confirmed paid tickets locked for ' + lockedDrawPool.vehicle + '.');
      } catch (err) {
        lockPoolBtn.disabled = false;
        if (label) label.textContent = 'Step 1: Lock Ticket Pool & Show Participant Board';
        showDrawError(err.message || 'Unable to lock the ticket pool.');
      }
    });
  }

  var exportParticipantsBtn = document.getElementById('export-locked-participants');
  if (exportParticipantsBtn) {
    exportParticipantsBtn.addEventListener('click', function () {
      if (!lockedDrawPool) return;
      var rows = [['Ticket ID', 'Participant', 'Phone', 'Ticket Number']].concat(
        lockedDrawPool.participants.map(function (person) {
          return [person.ticketId, person.participantName, person.maskedPhone, person.combination];
        })
      );
      var csv = rows.map(function (row) {
        return row.map(function (value) {
          return '"' + String(value || '').replace(/"/g, '""') + '"';
        }).join(',');
      }).join('\r\n');
      var blobUrl = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      var anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = 'locked-participants-' + lockedDrawPool.lotteryId + '.csv';
      anchor.click();
      URL.revokeObjectURL(blobUrl);
    });
  }

  if (drawReloadBtn) {
    drawReloadBtn.addEventListener('click', function () {
      window.location.reload();
    });
  }

  if (drawForm) {
    drawForm.addEventListener('submit', function (event) {
      event.preventDefault();
    });
  }
  if (guestSpinBtn) {
    guestSpinBtn.addEventListener('click', async function () {
      if (!lockedDrawPool || !drawLotterySelect) return;
      guestSpinBtn.disabled = true;
      guestSpinBtn.textContent = 'LIVE DRAW IN PROGRESS…';
      if (drawErrorBox) drawErrorBox.classList.add('hidden');
      try {
        var res = await apiRequest('/api/draws', 'POST', {
          lotteryId: lockedDrawPool.lotteryId,
          lockId: lockedDrawPool.lockId,
          winnerCity: document.getElementById('draw-winner-city').value.trim(),
          observer: document.getElementById('draw-observer').value.trim(),
        });
        lockedDrawResult = res;
        var stageEl = document.getElementById('live-draw-stage');
        if (stageEl) stageEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (!window.EthioLiveDraw) throw new Error('Live draw stage failed to load.');
        await window.EthioLiveDraw.runDigitByDigitDraw(res, ld, function (result) {
          showBanner(
            'Official Draw ' + result.drawId + ' · ' + result.lockedParticipantCount.toLocaleString('en-US') +
            ' locked tickets · ' + result.prizeWinners.length + ' prize winners · ' +
            result.drawAttempts.length.toLocaleString('en-US') + ' recorded attempts'
          );
        });
        var backupBtn = document.getElementById('draw-backup-winner-btn');
        if (backupBtn) backupBtn.disabled = false;
      } catch (err) {
        guestSpinBtn.disabled = false;
        guestSpinBtn.textContent = 'Guest / Witness: Press to Spin';
        showDrawError(err.message || 'Unable to execute the official draw.');
      }
    });
  }

  var backupWinnerBtn = document.getElementById('draw-backup-winner-btn');
  if (backupWinnerBtn) {
    backupWinnerBtn.disabled = true;
    backupWinnerBtn.addEventListener('click', async function () {
      if (!lockedDrawPool || !lockedDrawResult || !window.confirm('Select one unused ticket from the original locked pool as the backup winner?')) return;
      backupWinnerBtn.disabled = true;
      try {
        var backup = await apiRequest('/api/draws/backup', 'POST', {
          lotteryId: lockedDrawPool.lotteryId,
          lockId: lockedDrawPool.lockId,
        });
        lockedDrawResult = backup;
        await window.EthioLiveDraw.runSingleSpinDraw(backup, ld);
        showBanner('Backup winner selected from the locked pool: ' + backup.participantName + ' · ' + backup.winningTicketId);
      } catch (err) {
        backupWinnerBtn.disabled = false;
        showDrawError(err.message || 'Unable to select a backup winner.');
      }
    });
  }

  var winnerSmsBtn = document.getElementById('live-draw-sms-winner');
  if (winnerSmsBtn) {
    winnerSmsBtn.addEventListener('click', async function () {
      if (!lockedDrawPool || !lockedDrawResult || winnerSmsBtn.disabled) return;
      winnerSmsBtn.disabled = true;
      winnerSmsBtn.textContent = 'Sending winner SMS…';
      try {
        await apiRequest('/api/draws/winner-sms', 'POST', {
          lotteryId: lockedDrawPool.lotteryId,
          lockId: lockedDrawPool.lockId,
          ticketId: lockedDrawResult.winningTicketId,
        });
        winnerSmsBtn.textContent = 'Winner SMS Sent';
        showBanner('Winner SMS sent for ticket ' + lockedDrawResult.winningTicketId + '.');
      } catch (err) {
        winnerSmsBtn.disabled = false;
        winnerSmsBtn.textContent = 'Send Winner SMS';
        showDrawError(err.message || 'Unable to send winner SMS.');
      }
    });
  }

  if (drawLotterySelect) {
    drawLotterySelect.addEventListener('change', function () {
      lockedDrawPool = null;
      lockedDrawResult = null;
      if (participantBoard) participantBoard.classList.add('hidden');
      if (guestSpinBtn) {
        guestSpinBtn.disabled = true;
        guestSpinBtn.textContent = 'Guest / Witness: Press to Spin';
      }
      if (lockPoolBtn) {
        lockPoolBtn.disabled = false;
        var buttonLabel = lockPoolBtn.querySelector('span');
        if (buttonLabel) buttonLabel.textContent = 'Step 1: Lock Ticket Pool & Show Participant Board';
        lockPoolBtn.classList.remove('bg-zinc-700');
        lockPoolBtn.classList.add('bg-emerald-600', 'hover:bg-emerald-500');
      }
      drawLotterySelect.disabled = false;
    });
  }

  // Inquiry status update
  document.querySelectorAll('[data-inquiry-status]').forEach(function (sel) {
    sel.addEventListener('change', async function () {
      var id = sel.getAttribute('data-inquiry-status');
      try {
        var res = await apiRequest('/api/inquiries/' + encodeURIComponent(id), 'PATCH', {
          status: sel.value,
        });
        showBanner('Inquiry from ' + res.fullName + ' marked as ' + res.status + '.');
      } catch (err) {
        showBanner(err.message);
      }
    });
  });

  // Add / Revoke Company Operators
  var addOpForm = document.getElementById('add-operator-form');
  var operatorCredentials = null;
  function showOperatorCredentials(loginId, phoneNumber, password) {
    operatorCredentials = {
      loginId: loginId || '',
      phoneNumber: phoneNumber || '',
      password: password || '',
    };
    var loginEl = document.getElementById('op-created-login');
    var phoneEl = document.getElementById('op-created-phone');
    var passwordEl = document.getElementById('op-created-password');
    var credentialsEl = document.getElementById('operator-credentials-once');
    if (loginEl) loginEl.textContent = operatorCredentials.loginId;
    if (phoneEl) phoneEl.textContent = operatorCredentials.phoneNumber || 'Not set';
    if (passwordEl) passwordEl.textContent = operatorCredentials.password;
    if (credentialsEl) credentialsEl.classList.remove('hidden');
    if (!loginEl || !phoneEl || !passwordEl || !credentialsEl) {
      setOperatorResetFeedback('Password saved, but the credential display area is unavailable.', true);
    }
  }

  function markOperatorPasswordSet(uid) {
    document.querySelectorAll('[data-reset-operator]').forEach(function (btn) {
      if (btn.getAttribute('data-reset-operator') === uid) {
        btn.setAttribute('data-has-password', 'true');
        btn.textContent = 'Reset password';
      }
    });
  }

  function makeStrongOperatorPassword() {
    var alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%_-';
    var required = ['ABCDEFGHJKLMNPQRSTUVWXYZ', 'abcdefghijkmnopqrstuvwxyz', '23456789', '!@#$%_-'];
    var bytes = new Uint8Array(20);
    crypto.getRandomValues(bytes);
    var generated = required.map(function (set, index) {
      return set[bytes[index] % set.length];
    });
    for (var i = required.length; i < bytes.length; i += 1) {
      generated.push(alphabet[bytes[i] % alphabet.length]);
    }
    for (var j = generated.length - 1; j > 0; j -= 1) {
      var swapIndex = crypto.getRandomValues(new Uint8Array(1))[0] % (j + 1);
      var swap = generated[j];
      generated[j] = generated[swapIndex];
      generated[swapIndex] = swap;
    }
    return generated.join('');
  }

  var generateOperatorPassword = document.querySelector('[data-generate-operator-password]');
  if (generateOperatorPassword) {
    generateOperatorPassword.addEventListener('click', function () {
      document.getElementById('op-password').value = makeStrongOperatorPassword();
    });
  }
  var toggleOperatorPassword = document.querySelector('[data-toggle-operator-password]');
  if (toggleOperatorPassword) {
    toggleOperatorPassword.addEventListener('click', function () {
      var passwordInput = document.getElementById('op-password');
      var shouldShow = passwordInput.type === 'password';
      passwordInput.type = shouldShow ? 'text' : 'password';
      toggleOperatorPassword.textContent = shouldShow ? 'Hide' : 'Show';
    });
  }

  if (addOpForm) {
    addOpForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      var password = document.getElementById('op-password').value;
      try {
        var res = await apiRequest('/api/operators', 'POST', {
          uid: document.getElementById('op-uid').value.trim(),
          email: document.getElementById('op-email').value.trim(),
          label: document.getElementById('op-label').value.trim(),
          phoneNumber: document.getElementById('op-phone').value.trim(),
          password: password,
        });
        showOperatorCredentials(res.loginId || res.email, res.phoneNumber, password);
        markOperatorPasswordSet(res.uid);
        addOpForm.reset();
        document.getElementById('op-password').type = 'password';
        toggleOperatorPassword.textContent = 'Show';
        showBanner('Authorized Company Operator ' + res.email + '. Copy the credentials before leaving this page.');
      } catch (err) {
        showBanner(err.message);
      }
    });
  }
  var copyOperatorDetails = document.querySelector('[data-copy-operator-details]');
  if (copyOperatorDetails) {
    copyOperatorDetails.addEventListener('click', async function () {
      if (!operatorCredentials) return;
      var details = [
        'Operator Portal Login ID: ' + operatorCredentials.loginId,
        'Phone: ' + (operatorCredentials.phoneNumber || 'Not set'),
        'Password: ' + operatorCredentials.password,
      ].join('\n');
      try {
        await navigator.clipboard.writeText(details);
        showBanner('Login details copied.');
      } catch (err) {
        showBanner('Unable to copy login details. Select and copy the credentials above.');
      }
    });
  }
  var operatorResetTarget = null;
  var resetOperatorForm = document.getElementById('operator-reset-password-form');
  var resetOperatorPasswordInput = document.getElementById('operator-reset-password');
  var resetOperatorPasswordToggle = document.getElementById('toggle-reset-operator-password');
  var resetOperatorTitle = document.getElementById('operator-reset-password-title');
  var resetOperatorLoginId = document.getElementById('operator-reset-password-login-id');
  var resetOperatorFeedback = document.getElementById('operator-reset-password-feedback');
  var generateResetOperatorPassword = document.querySelector('[data-generate-reset-operator-password]');

  function setOperatorResetFeedback(message, isError) {
    if (!resetOperatorFeedback) return;
    resetOperatorFeedback.textContent = message;
    resetOperatorFeedback.className = message
      ? 'rounded-lg border px-3 py-2 text-xs font-medium ' + (isError
        ? 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300'
        : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300')
      : 'hidden rounded-lg border px-3 py-2 text-xs font-medium';
  }

  if (resetOperatorPasswordToggle && resetOperatorPasswordInput) {
    resetOperatorPasswordToggle.addEventListener('click', function () {
      var shouldShow = resetOperatorPasswordInput.type === 'password';
      resetOperatorPasswordInput.type = shouldShow ? 'text' : 'password';
      resetOperatorPasswordToggle.textContent = shouldShow ? 'Hide' : 'Show';
    });
  }
  if (generateResetOperatorPassword && resetOperatorPasswordInput) {
    generateResetOperatorPassword.addEventListener('click', function () {
      resetOperatorPasswordInput.value = makeStrongOperatorPassword();
      resetOperatorPasswordInput.type = 'text';
      if (resetOperatorPasswordToggle) resetOperatorPasswordToggle.textContent = 'Hide';
    });
  }

  document.querySelectorAll('[data-reset-operator]').forEach(function (btn) {
    btn.addEventListener('click', async function () {
      var hasPassword = btn.getAttribute('data-has-password') === 'true';
      operatorResetTarget = {
        uid: btn.getAttribute('data-reset-operator'),
        loginId: btn.getAttribute('data-operator-email') || btn.getAttribute('data-operator-phone') || '',
        phoneNumber: btn.getAttribute('data-operator-phone') || '',
      };
      if (resetOperatorForm) resetOperatorForm.reset();
      if (resetOperatorPasswordInput) resetOperatorPasswordInput.type = 'password';
      if (resetOperatorPasswordToggle) resetOperatorPasswordToggle.textContent = 'Show';
      setOperatorResetFeedback('', false);
      if (resetOperatorTitle) {
        resetOperatorTitle.textContent = hasPassword
          ? 'Reset Operator Password'
          : 'Set Operator Password';
      }
      if (resetOperatorLoginId) {
        resetOperatorLoginId.textContent = operatorResetTarget.loginId;
      }
      openModal('operator-reset-password-modal');
    });
  });
  if (resetOperatorForm && resetOperatorPasswordInput) {
    resetOperatorForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (!operatorResetTarget) {
        setOperatorResetFeedback('Select an operator before saving a password.', true);
        return;
      }
      var newPassword = resetOperatorPasswordInput.value;
      if (newPassword.length < 8) {
        setOperatorResetFeedback('Password must be at least 8 characters long.', true);
        return;
      }
      var submitButton = resetOperatorForm.querySelector('button[type="submit"]');
      if (submitButton) submitButton.disabled = true;
      setOperatorResetFeedback('', false);
      try {
        var res = await apiRequest(
          '/api/operators/' + encodeURIComponent(operatorResetTarget.uid) + '/reset-password',
          'POST',
          { newPassword: newPassword }
        );
        showOperatorCredentials(
          res.loginId || operatorResetTarget.loginId,
          operatorResetTarget.phoneNumber,
          newPassword
        );
        markOperatorPasswordSet(operatorResetTarget.uid);
        resetOperatorForm.reset();
        if (resetOperatorPasswordInput) resetOperatorPasswordInput.type = 'password';
        if (resetOperatorPasswordToggle) resetOperatorPasswordToggle.textContent = 'Show';
        closeModal('operator-reset-password-modal');
        showBanner('Operator password saved.');
        operatorResetTarget = null;
      } catch (err) {
        setOperatorResetFeedback(err.message || 'Unable to save the operator password.', true);
      } finally {
        if (submitButton) submitButton.disabled = false;
      }
    });
  }
  document.querySelectorAll('[data-revoke-operator]').forEach(function (btn) {
    btn.addEventListener('click', async function () {
      var uid = btn.getAttribute('data-revoke-operator');
      try {
        await apiRequest('/api/operators/' + encodeURIComponent(uid), 'DELETE');
        reloadWithFlash('Revoked Company Operator access for UID ' + uid + '.');
      } catch (err) {
        showBanner(err.message);
      }
    });
  });

  // Add / Revoke Admins
  var addAdmForm = document.getElementById('add-admin-form');
  if (addAdmForm) {
    addAdmForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      try {
        var res = await apiRequest('/api/admins', 'POST', {
          uid: document.getElementById('adm-uid').value.trim(),
          email: document.getElementById('adm-email').value.trim(),
          label: document.getElementById('adm-label').value.trim(),
        });
        reloadWithFlash('Granted Admin access to ' + res.email + '.');
      } catch (err) {
        showBanner(err.message);
      }
    });
  }
  document.querySelectorAll('[data-revoke-admin]').forEach(function (btn) {
    btn.addEventListener('click', async function () {
      var uid = btn.getAttribute('data-revoke-admin');
      try {
        await apiRequest('/api/admins/' + encodeURIComponent(uid), 'DELETE');
        reloadWithFlash('Revoked delegated admin access for UID ' + uid + '.');
      } catch (err) {
        showBanner(err.message);
      }
    });
  });

  var customerPinResetForm = document.getElementById('admin-customer-pin-reset-form');
  if (customerPinResetForm) {
    customerPinResetForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      var phoneNumber = document.getElementById('admin-customer-pin-reset-phone').value.trim();
      var newPin = document.getElementById('admin-customer-pin-reset-new-pin').value.trim();
      var identityVerified = document.getElementById('admin-customer-pin-reset-identity-confirm').checked;
      var submitBtn = document.getElementById('admin-customer-pin-reset-submit');
      var submitLabel = document.getElementById('admin-customer-pin-reset-submit-label');

      if (!/^\d{4}$/.test(newPin)) {
        showBanner((boot.portal && boot.portal.customerPinResetInvalidPin) || 'Enter a new PIN containing exactly 4 digits.');
        return;
      }
      if (!identityVerified) {
        showBanner((boot.portal && boot.portal.customerPinResetIdentityRequired) || 'Confirm that the customer was verified outside the app.');
        return;
      }

      if (submitBtn) submitBtn.disabled = true;
      if (submitLabel) {
        submitLabel.textContent = (boot.portal && boot.portal.customerPinResetWorking) || 'Resetting PIN...';
      }
      try {
        var result = await apiRequest('/api/admin/customer/reset-pin', 'POST', {
          phoneNumber: phoneNumber,
          newPin: newPin,
          identityVerified: identityVerified,
        });
        var success = (boot.portal && boot.portal.customerPinResetSuccess) || 'Customer PIN reset for {phone}. Existing sessions were revoked.';
        reloadWithFlash(success.replace('{phone}', result.maskedPhone || ''));
      } catch (err) {
        showBanner(err.message);
      } finally {
        if (submitBtn) submitBtn.disabled = false;
        if (submitLabel) {
          submitLabel.textContent = (boot.portal && boot.portal.customerPinResetSubmit) || 'Reset PIN';
        }
      }
    });
  }

  var prizeConfigLotterySelect = document.getElementById('prize-config-lottery');
  var prizeConfigList = document.getElementById('prize-config-list');
  var prizeConfigState = [];
  var prizeConfigByLottery = {};
  var prizeConfigText = function (key) {
    return i18nLookup(boot.lang || 'en', 'portal.prizeConfig' + key);
  };
  function localizedPrizeConfigurationError(error) {
    var message = String(error && error.message || '');
    var mappings = [
      ['up to 5 prizes', 'Max'],
      ['ranks must be unique', 'DuplicateRanks'],
      ['rank must be from 1 to 5', 'InvalidRank'],
      ['kind must be car, cash, or other', 'InvalidKind'],
      ['name for every prize', 'NameRequired'],
      ['Cash prizes need an amount', 'CashAmount'],
      ['names must be 120 characters', 'NameLength'],
      ['labels must be 60 characters', 'LabelLength'],
      ['Banner titles must be 120 characters', 'TitleLength'],
    ];
    var match = mappings.find(function (entry) {
      return message.toLowerCase().indexOf(entry[0].toLowerCase()) >= 0;
    });
    return match ? prizeConfigText(match[1]) : prizeConfigText('Error') +
      (message ? ' ' + message : '');
  }

  function applyPrizeConfigurationLanguage() {
    if (prizeConfigList) renderPrizeConfigurationPreview();
  }

  function selectedPrizeConfigurationLottery() {
    var id = prizeConfigLotterySelect ? prizeConfigLotterySelect.value : '';
    return (Array.isArray(boot.lotteries) ? boot.lotteries : []).find(function (lottery) {
      return String(lottery.id || '') === id;
    }) || null;
  }

  function defaultPrizeConfiguration(lottery) {
    return {
      prizes: lottery ? [{
        rank: 1,
        kind: 'car',
        name: String(lottery.name || ''),
        amountEtb: null,
        label: 'Grand Prize'
      }] : [],
      showSpecialLabel: true,
      bannerTitle: ''
    };
  }

  function updatePrizeConfigFromInputs() {
    if (!prizeConfigList) return;
    prizeConfigState.forEach(function (prize, index) {
      var row = prizeConfigList.querySelector('[data-prize-config-row="' + index + '"]');
      if (!row) return;
      var kind = row.querySelector('[data-prize-config-field="kind"]');
      var name = row.querySelector('[data-prize-config-field="name"]');
      var amount = row.querySelector('[data-prize-config-field="amount"]');
      var label = row.querySelector('[data-prize-config-field="label"]');
      if (kind) prize.kind = kind.value;
      if (name) prize.name = name.value;
      if (amount) prize.amountEtb = amount.value ? Number(amount.value) : null;
      if (label) prize.label = label.value;
      prize.rank = index + 1;
    });
  }

  function renderPrizeConfigurationRows() {
    if (!prizeConfigList) return;
    prizeConfigList.textContent = '';
    prizeConfigState.slice(0, 5).forEach(function (prize, index) {
      var row = document.createElement('div');
      row.className = 'rounded-lg border border-slate-200 dark:border-zinc-800 p-3 space-y-3';
      row.setAttribute('data-prize-config-row', String(index));

      var top = document.createElement('div');
      top.className = 'flex items-center justify-between gap-2';
      var rank = document.createElement('strong');
      rank.className = 'text-xs';
      rank.textContent = prizeConfigText(index === 0 ? 'First' : index === 1 ? 'Second' : index === 2 ? 'Third' : 'Rank') +
        (index > 2 ? ' ' + String(index + 1) : '');
      top.appendChild(rank);
      var actions = document.createElement('div');
      actions.className = 'flex gap-1';
      [['MoveUp', -1], ['MoveDown', 1], ['Remove', 0]].forEach(function (entry) {
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'rounded border border-slate-300 dark:border-zinc-700 px-2 py-1 text-[10px]';
        button.setAttribute('data-i18n', 'portal.prizeConfig' + entry[0]);
        button.textContent = prizeConfigText(entry[0]);
        button.disabled = entry[1] < 0 && index === 0 || entry[1] > 0 && index === prizeConfigState.length - 1;
        button.addEventListener('click', function () {
          updatePrizeConfigFromInputs();
          if (entry[1] === 0) {
            prizeConfigState.splice(index, 1);
          } else {
            var other = index + entry[1];
            var currentPrize = prizeConfigState[index];
            prizeConfigState[index] = prizeConfigState[other];
            prizeConfigState[other] = currentPrize;
          }
          prizeConfigState.forEach(function (item, itemIndex) { item.rank = itemIndex + 1; });
          renderPrizeConfigurationRows();
          renderPrizeConfigurationPreview();
        });
        actions.appendChild(button);
      });
      top.appendChild(actions);
      row.appendChild(top);

      var fields = document.createElement('div');
      fields.className = 'grid gap-2 sm:grid-cols-2';
      var kindSelect = document.createElement('select');
      kindSelect.className = 'rounded border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-[#090B0E] px-2 py-2 text-xs';
      kindSelect.setAttribute('data-prize-config-field', 'kind');
      kindSelect.setAttribute('data-i18n-aria', 'portal.prizeConfigType');
      [['car', 'Car'], ['cash', 'Cash'], ['other', 'Other']].forEach(function (optionData) {
        var option = document.createElement('option');
        option.value = optionData[0];
        option.setAttribute('data-i18n', 'portal.prizeConfig' + optionData[1]);
        option.textContent = prizeConfigText(optionData[1]);
        kindSelect.appendChild(option);
      });
      kindSelect.value = prize.kind || 'other';
      fields.appendChild(kindSelect);

      function makeInput(field, type, value, placeholderKey) {
        var input = document.createElement('input');
        input.type = type;
        input.value = value == null ? '' : String(value);
        input.className = 'min-w-0 rounded border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-[#090B0E] px-2 py-2 text-xs';
        input.setAttribute('data-prize-config-field', field);
        input.setAttribute('data-i18n-placeholder', 'portal.prizeConfig' + placeholderKey);
        input.setAttribute('data-i18n-aria', 'portal.prizeConfig' + placeholderKey);
        input.maxLength = field === 'name' ? 120 : field === 'label' ? 60 : 8;
        if (type === 'number') {
          input.min = '1';
          input.step = '1';
        }
        return input;
      }

      fields.appendChild(makeInput('name', 'text', prize.name, 'Name'));
      var amountInput = makeInput('amount', 'number', prize.amountEtb, 'Amount');
      amountInput.classList.toggle('hidden', kindSelect.value !== 'cash');
      fields.appendChild(amountInput);
      fields.appendChild(makeInput('label', 'text', prize.label, 'Label'));
      row.appendChild(fields);
      kindSelect.addEventListener('change', function () {
        amountInput.classList.toggle('hidden', kindSelect.value !== 'cash');
        updatePrizeConfigFromInputs();
        renderPrizeConfigurationPreview();
      });
      row.addEventListener('input', function () {
        updatePrizeConfigFromInputs();
        renderPrizeConfigurationPreview();
      });
      prizeConfigList.appendChild(row);
    });
    document.querySelectorAll('[data-i18n]').forEach(function (element) {
      var text = i18nLookup(boot.lang || 'en', element.getAttribute('data-i18n'));
      if (text) element.textContent = text;
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(function (element) {
      var text = i18nLookup(boot.lang || 'en', element.getAttribute('data-i18n-placeholder'));
      if (text) element.placeholder = text;
    });
    document.querySelectorAll('[data-i18n-aria]').forEach(function (element) {
      var text = i18nLookup(boot.lang || 'en', element.getAttribute('data-i18n-aria'));
      if (text) element.setAttribute('aria-label', text);
    });
  }

  function renderPrizeConfigurationPreview() {
    var preview = document.getElementById('prize-config-preview');
    if (!preview) return;
    updatePrizeConfigFromInputs();
    preview.textContent = '';
    var lottery = selectedPrizeConfigurationLottery();
    var prizes = prizeConfigState.slice().sort(function (a, b) { return a.rank - b.rank; });
    if (!lottery || prizes.length === 0) return;
    if (prizes.length === 1) {
      var single = document.createElement('p');
      single.className = 'special-draw-grand-prize';
      single.textContent = prizeConfigText('GrandPrize') + ': ' + prizes[0].name;
      preview.appendChild(single);
      return;
    }

    var banner = document.createElement('section');
    banner.className = 'special-draw-banner is-compact';
    var content = document.createElement('div');
    content.className = 'special-draw-banner__content';
    if (document.getElementById('prize-config-show-special').checked) {
      var tag = document.createElement('p');
      tag.className = 'special-draw-banner__label';
      tag.textContent = prizeConfigText('SpecialDraw');
      content.appendChild(tag);
    }
    var title = document.createElement('h3');
    title.className = 'special-draw-banner__title';
    title.textContent = document.getElementById('prize-config-banner-title').value.trim() ||
      prizes.length + ' ' + prizeConfigText('TitleDefault');
    content.appendChild(title);
    var subtitle = document.createElement('p');
    subtitle.className = 'special-draw-banner__subtitle';
    subtitle.textContent = prizeConfigText('DefaultSubtitle');
    content.appendChild(subtitle);
    var list = document.createElement('ol');
    list.className = 'special-draw-banner__prizes';
    prizes.forEach(function (prize) {
      var item = document.createElement('li');
      item.className = 'special-draw-banner__prize';
      var medal = document.createElement('span');
      medal.className = 'special-draw-banner__medal';
      medal.setAttribute('role', 'img');
      medal.textContent = prize.rank <= 3 ? ['🥇', '🥈', '🥉'][prize.rank - 1] : String(prize.rank);
      medal.setAttribute('aria-label', prizeConfigText(
        prize.rank === 1 ? 'MedalFirst' : prize.rank === 2 ? 'MedalSecond' : prize.rank === 3 ? 'MedalThird' : 'Rank'
      ));
      item.appendChild(medal);
      var details = document.createElement('div');
      details.className = 'special-draw-banner__prize-detail';
      var name = document.createElement('strong');
      name.className = 'special-draw-banner__prize-name';
      name.textContent = prize.name || '';
      details.appendChild(name);
      if (prize.kind === 'cash' && prize.amountEtb) {
        var amount = document.createElement('span');
        amount.className = 'special-draw-banner__prize-amount';
        amount.textContent = Number(prize.amountEtb).toLocaleString('en-US') + ' ETB';
        details.appendChild(amount);
      }
      if (prize.label) {
        var label = document.createElement('span');
        label.className = 'special-draw-banner__prize-label';
        label.textContent = prize.label;
        details.appendChild(label);
      }
      item.appendChild(details);
      list.appendChild(item);
    });
    content.appendChild(list);
    var winners = document.createElement('div');
    winners.className = 'special-draw-banner__winners';
    var discover = document.createElement('span');
    discover.textContent = prizeConfigText('Discover');
    winners.appendChild(discover);
    var link = document.createElement('span');
    link.textContent = prizeConfigText('ViewWinners');
    winners.appendChild(link);
    content.appendChild(winners);
    banner.appendChild(content);
    var imageCard = document.createElement('div');
    imageCard.className = 'special-draw-banner__image-card';
    var image = document.createElement('img');
    image.src = lottery.image || '';
    image.alt = lottery.name || '';
    imageCard.appendChild(image);
    banner.appendChild(imageCard);
    preview.appendChild(banner);
  }

  function loadPrizeConfigurationForSelection() {
    var lottery = selectedPrizeConfigurationLottery();
    if (!lottery) {
      prizeConfigState = [];
      renderPrizeConfigurationRows();
      renderPrizeConfigurationPreview();
      return;
    }
    var saved = prizeConfigByLottery[String(lottery.id || '')];
    var configuration = saved || defaultPrizeConfiguration(lottery);
    prizeConfigState = (configuration.prizes || []).map(function (prize) {
      return {
        rank: Number(prize.rank) || 1,
        kind: prize.kind || 'other',
        name: String(prize.name || ''),
        amountEtb: prize.amountEtb == null ? null : Number(prize.amountEtb),
        label: String(prize.label || '')
      };
    }).sort(function (a, b) { return a.rank - b.rank; });
    prizeConfigState.forEach(function (prize, index) { prize.rank = index + 1; });
    document.getElementById('prize-config-show-special').checked =
      saved ? Boolean(saved.showSpecialLabel) : true;
    document.getElementById('prize-config-banner-title').value =
      saved ? String(saved.bannerTitle || '') : '';
    renderPrizeConfigurationRows();
    renderPrizeConfigurationPreview();
  }

  async function initializePrizeConfigurationEditor() {
    if (!prizeConfigLotterySelect || !prizeConfigList || !isOperatorPortal) return;
    var lotteries = Array.isArray(boot.lotteries) ? boot.lotteries : [];
    prizeConfigLotterySelect.textContent = '';
    lotteries.forEach(function (lottery) {
      var option = document.createElement('option');
      option.value = String(lottery.id || '');
      option.textContent = String(lottery.name || lottery.id || '');
      prizeConfigLotterySelect.appendChild(option);
    });
    prizeConfigLotterySelect.disabled = lotteries.length === 0;
    try {
      var response = await apiRequest('/api/operator/prize-configurations', 'GET');
      (response.configurations || []).forEach(function (configuration) {
        prizeConfigByLottery[String(configuration.lotteryId || '')] = configuration;
      });
    } catch (error) {
      var status = document.getElementById('prize-config-status');
      if (status) {
        status.textContent = prizeConfigText('LoadError') +
          (error.message ? ' ' + error.message : '');
        status.classList.add('text-red-600');
      }
    }
    if (lotteries.length) prizeConfigLotterySelect.selectedIndex = 0;
    loadPrizeConfigurationForSelection();
  }

  if (prizeConfigLotterySelect) {
    prizeConfigLotterySelect.addEventListener('change', loadPrizeConfigurationForSelection);
  }
  var prizeConfigAddButton = document.getElementById('prize-config-add');
  if (prizeConfigAddButton) {
    prizeConfigAddButton.addEventListener('click', function () {
      updatePrizeConfigFromInputs();
      if (prizeConfigState.length >= 5) {
        showBanner(prizeConfigText('Max'));
        return;
      }
      prizeConfigState.push({
        rank: prizeConfigState.length + 1,
        kind: 'other',
        name: '',
        amountEtb: null,
        label: ''
      });
      renderPrizeConfigurationRows();
      renderPrizeConfigurationPreview();
    });
  }
  var prizeConfigBannerTitle = document.getElementById('prize-config-banner-title');
  var prizeConfigShowSpecial = document.getElementById('prize-config-show-special');
  if (prizeConfigBannerTitle) prizeConfigBannerTitle.addEventListener('input', renderPrizeConfigurationPreview);
  if (prizeConfigShowSpecial) prizeConfigShowSpecial.addEventListener('change', renderPrizeConfigurationPreview);
  var prizeConfigSaveButton = document.getElementById('prize-config-save');
  if (prizeConfigSaveButton) {
    prizeConfigSaveButton.addEventListener('click', async function () {
      updatePrizeConfigFromInputs();
      var lottery = selectedPrizeConfigurationLottery();
      var status = document.getElementById('prize-config-status');
      if (!lottery) return;
      if (prizeConfigState.some(function (prize) { return !String(prize.name || '').trim(); })) {
        if (status) {
          status.textContent = prizeConfigText('NameRequired');
          status.classList.add('text-red-600');
        }
        return;
      }
      if (prizeConfigState.some(function (prize) {
        return prize.kind === 'cash' && (!Number.isInteger(prize.amountEtb) || prize.amountEtb <= 0);
      })) {
        if (status) {
          status.textContent = prizeConfigText('CashAmount');
          status.classList.add('text-red-600');
        }
        return;
      }
      prizeConfigState.forEach(function (prize, index) { prize.rank = index + 1; });
      prizeConfigSaveButton.disabled = true;
      if (status) {
        status.textContent = '';
        status.classList.remove('text-red-600');
      }
      try {
        var saved = await apiRequest(
          '/api/operator/lotteries/' + encodeURIComponent(lottery.id) + '/prize-configuration',
          'PUT',
          {
            prizes: prizeConfigState,
            showSpecialLabel: Boolean(prizeConfigShowSpecial && prizeConfigShowSpecial.checked),
            bannerTitle: prizeConfigBannerTitle ? prizeConfigBannerTitle.value.trim() : ''
          }
        );
        prizeConfigByLottery[String(lottery.id)] = saved.configuration;
        if (status) {
          status.textContent = prizeConfigText('Saved');
          status.classList.remove('text-red-600');
        }
      } catch (error) {
        if (status) {
          status.textContent = localizedPrizeConfigurationError(error);
          status.classList.add('text-red-600');
        }
      } finally {
        prizeConfigSaveButton.disabled = false;
      }
    });
  }
  initializePrizeConfigurationEditor();

  // Prize Claim Status update
  document.querySelectorAll('[data-prize-claim-select]').forEach(function (sel) {
    sel.addEventListener('change', async function () {
      var prizeId = sel.getAttribute('data-prize-claim-select');
      if (!prizeId) return;
      try {
        var prizeEndpoint = isOperatorPortal ? '/api/operator/prizes/' : '/api/prizes/';
        var res = await apiRequest(prizeEndpoint + encodeURIComponent(prizeId), 'PATCH', {
          claimStatus: sel.value,
        });
        var nextStatus = (res && res.prize && res.prize.claimStatus) || sel.value;
        showBanner('Prize ' + prizeId + ' updated to "' + nextStatus + '".');
      } catch (err) {
        showBanner(err.message);
      }
    });
  });

  // Portal Results History Filter
  var portalResultBtns = document.querySelectorAll('[data-portal-result-filter]');
  var portalResultsCountEl = document.getElementById('portal-results-count');
  portalResultBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var target = btn.getAttribute('data-portal-result-filter') || 'all';
      portalResultBtns.forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('bg-emerald-600', on);
        b.classList.toggle('text-white', on);
        b.classList.toggle('text-slate-600', !on);
        b.classList.toggle('dark:text-zinc-400', !on);
      });
      var visible = 0;
      document.querySelectorAll('.portal-result-row').forEach(function (row) {
        var outcome = row.getAttribute('data-outcome') || '';
        var show = target === 'all' || outcome === target;
        row.classList.toggle('hidden', !show);
        if (show) visible += 1;
      });
      if (portalResultsCountEl) portalResultsCountEl.textContent = String(visible);
    });
  });

  // Draw Lock Governance Toggle (100% Sold Required vs Any Sold Eligible)
  var drawLotterySelect = document.getElementById('draw-lottery-id');
  var drawLockToggleBtn = document.getElementById('draw-lock-toggle-btn');

  function findBootLottery(id) {
    var list = boot.lotteries || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i] && list[i].id === id) return list[i];
    }
    return null;
  }

  function syncDrawLockToggle() {
    if (!drawLotterySelect || !drawLockToggleBtn) return;
    var car = findBootLottery(drawLotterySelect.value);
    if (!car) {
      drawLockToggleBtn.disabled = true;
      drawLockToggleBtn.textContent = '—';
      return;
    }
    drawLockToggleBtn.disabled = false;
    var locked = Boolean(car.requireFullSoldBeforeDraw);
    drawLockToggleBtn.textContent = locked
      ? (portalLabels.drawLockOn || 'ON · 100% Sold Required')
      : (portalLabels.drawLockOff || 'OFF · Any Sold Eligible');
    drawLockToggleBtn.classList.toggle('border-amber-500', locked);
    drawLockToggleBtn.classList.toggle('text-amber-600', locked);
    drawLockToggleBtn.classList.toggle('dark:text-amber-300', locked);
    drawLockToggleBtn.classList.toggle('border-emerald-500', !locked);
    drawLockToggleBtn.classList.toggle('text-emerald-700', !locked);
    drawLockToggleBtn.classList.toggle('dark:text-emerald-300', !locked);
  }

  if (drawLotterySelect && drawLockToggleBtn) {
    syncDrawLockToggle();
    drawLotterySelect.addEventListener('change', syncDrawLockToggle);
    drawLockToggleBtn.addEventListener('click', async function () {
      var car = findBootLottery(drawLotterySelect.value);
      if (!car) return;
      var nextVal = !Boolean(car.requireFullSoldBeforeDraw);
      drawLockToggleBtn.disabled = true;
      try {
        await apiRequest('/api/lotteries/' + encodeURIComponent(car.id) + '/rules', 'PATCH', {
          requireFullSoldBeforeDraw: nextVal,
        });
        car.requireFullSoldBeforeDraw = nextVal;
        document.querySelectorAll('[data-edit-lottery="' + car.id + '"], [data-clone-lottery="' + car.id + '"]').forEach(function (el) {
          el.setAttribute('data-require-full-sold', nextVal ? '1' : '0');
        });
        syncDrawLockToggle();
        showBanner(
          (nextVal ? (portalLabels.drawLockOn || 'ON · 100% Sold Required') : (portalLabels.drawLockOff || 'OFF · Any Sold Eligible')) +
          ' — ' + car.name
        );
      } catch (err) {
        showBanner(err.message);
        drawLockToggleBtn.disabled = false;
      }
    });
  }

  // Offline / Walk-In Cash Ticket Booking Modal
  var offlineLotterySelect = document.getElementById('offline-lottery-select');
  var offlineTicketSearch = document.getElementById('offline-ticket-search');
  var offlineSelectedPills = document.getElementById('offline-selected-pills');
  var offlineTicketGrid = document.getElementById('offline-ticket-grid');
  var offlineForm = document.getElementById('portal-offline-form');
  var offlineErrorBox = document.getElementById('offline-booking-error');
  var offlineSubmitBtn = document.getElementById('offline-submit-btn');
  var offlineCountryInput = document.getElementById('offline-buyer-country');
  var offlineCashRefInput = document.getElementById('offline-cash-ref');
  var offlineHoldOptions = document.getElementById('offline-hold-options');
  var offlineHoldDuration = document.getElementById('offline-hold-duration');
  var offlineHoldCustomWrap = document.getElementById('offline-hold-custom-wrap');
  var offlineHoldCustomExpiry = document.getElementById('offline-hold-custom-expiry');
  var offlineHoldNote = document.getElementById('offline-hold-note');
  var offlineBookingModeInputs = document.querySelectorAll('input[name="offline-booking-mode"]');
  var offlineSelectedTickets = [];

  function ticketWidth(total) {
    if (total <= 9999) return 4;
    if (total <= 99999) return 5;
    return 6;
  }

  function padOfflineTicket(num, total) {
    return String(num).padStart(ticketWidth(total), '0');
  }

  function showOfflineError(msg, isCountryError) {
    if (!offlineErrorBox) return;
    if (!msg) {
      offlineErrorBox.textContent = '';
      offlineErrorBox.classList.add('hidden');
      offlineErrorBox.removeAttribute('data-offline-country-error');
      return;
    }
    offlineErrorBox.textContent = msg;
    if (isCountryError) offlineErrorBox.setAttribute('data-offline-country-error', 'true');
    else offlineErrorBox.removeAttribute('data-offline-country-error');
    offlineErrorBox.classList.remove('hidden');
  }

  function formatDateTimeLocal(date) {
    var local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 16);
  }

  function updateHoldExpiryLimits(input, lotteryId) {
    if (!input) return;
    var now = new Date();
    var max = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    var lottery = findBootLottery(lotteryId);
    var drawDate = lottery && lottery.drawDateIso ? new Date(lottery.drawDateIso) : null;
    if (drawDate && !Number.isNaN(drawDate.getTime()) && drawDate < max) max = drawDate;
    input.min = formatDateTimeLocal(now);
    input.max = formatDateTimeLocal(max);
  }

  function syncOfflineBookingMode() {
    var mode = document.querySelector('input[name="offline-booking-mode"]:checked');
    var isHold = Boolean(mode && mode.value === 'hold');
    if (offlineHoldOptions) offlineHoldOptions.classList.toggle('hidden', !isHold);
    if (offlineCountryInput) offlineCountryInput.required = !isHold;
    if (offlineCashRefInput) offlineCashRefInput.required = false;
    if (offlineSubmitBtn) {
      var key = isHold ? 'portal.holdTickets' : 'portal.confirmOfflineBooking';
      offlineSubmitBtn.setAttribute('data-i18n', key);
      offlineSubmitBtn.textContent = i18nLookup(boot.lang || 'en', key);
    }
    if (offlineHoldDuration && offlineHoldCustomWrap) {
      offlineHoldCustomWrap.classList.toggle('hidden', offlineHoldDuration.value !== 'custom');
    }
    updateHoldExpiryLimits(offlineHoldCustomExpiry, offlineLotterySelect ? offlineLotterySelect.value : '');
  }

  function renderOfflineSelectedPills() {
    if (!offlineSelectedPills) return;
    offlineSelectedPills.textContent = '';
    if (offlineSelectedTickets.length === 0) {
      var emptySpan = document.createElement('span');
      emptySpan.className = 'text-slate-400 dark:text-zinc-500 font-sans';
      emptySpan.textContent = portalLabels.noTicketsSelectedHint || 'Tap available ticket numbers below (1–10).';
      offlineSelectedPills.appendChild(emptySpan);
      return;
    }
    offlineSelectedTickets.forEach(function (tNum) {
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'inline-flex items-center gap-1 rounded bg-emerald-600 text-white px-2 py-0.5 text-[11px] font-semibold cursor-pointer';
      chip.textContent = '#' + tNum + ' ×';
      chip.addEventListener('click', function () {
        offlineSelectedTickets = offlineSelectedTickets.filter(function (x) { return x !== tNum; });
        renderOfflineTicketPicker();
      });
      offlineSelectedPills.appendChild(chip);
    });
  }

  function renderOfflineTicketPicker() {
    if (!offlineTicketGrid || !offlineLotterySelect) return;
    renderOfflineSelectedPills();
    offlineTicketGrid.textContent = '';

    var lotteryId = offlineLotterySelect.value;
    var car = findBootLottery(lotteryId);
    var cap = car ? Math.min(Math.max(1, Number(car.totalTickets) || 2000), 100000) : 2000;
    var width = ticketWidth(cap);
    var rangeLabel = document.getElementById('offline-ticket-range-label');
    if (rangeLabel) {
      var labelText = String(portalLabels.selectAvailableTicketsLabel || 'Select Available Numbers')
        .replace(/\s*\(\s*\d{4,6}\s*[–-]\s*\d{4,6}\s*\)\s*$/, '');
      rangeLabel.textContent = labelText + ' (' + padOfflineTicket(1, cap) + '-' + padOfflineTicket(cap, cap) + ')';
    }
    if (offlineTicketSearch) offlineTicketSearch.placeholder = padOfflineTicket(1, cap) + '-' + padOfflineTicket(cap, cap);
    if (offlineTicketSearch) offlineTicketSearch.maxLength = width;
    if (!car) return;

    var takenSet = new Set((boot.takenTicketNumbers && boot.takenTicketNumbers[lotteryId]) || []);
    var pendingSet = new Set((boot.pendingTicketNumbers && boot.pendingTicketNumbers[lotteryId]) || []);
    var q = offlineTicketSearch ? offlineTicketSearch.value.trim() : '';
    var frag = document.createDocumentFragment();
    var rendered = 0;
    var maxUnfiltered = 240;

    for (var i = 1; i <= cap; i++) {
      var numStr = padOfflineTicket(i, cap);
      var isSelected = offlineSelectedTickets.indexOf(numStr) !== -1;
      if (q) {
        if (numStr.indexOf(q) === -1 && String(i).indexOf(q) === -1) continue;
      } else if (!isSelected && rendered >= maxUnfiltered) {
        continue;
      }

      var isTaken = takenSet.has(numStr);
      var isPending = pendingSet.has(numStr);
      var tile = document.createElement('button');
      tile.type = 'button';
      tile.textContent = '#' + numStr;
      if (isTaken || isPending) {
        tile.disabled = true;
        tile.className = 'rounded border border-slate-200 dark:border-zinc-800 bg-slate-100 dark:bg-zinc-900 py-1 font-mono-tabular text-[11px] text-slate-400 dark:text-zinc-600 line-through cursor-not-allowed';
      } else if (isSelected) {
        tile.className = 'rounded border border-emerald-500 bg-emerald-600 py-1 font-mono-tabular text-[11px] font-bold text-white cursor-pointer';
      } else {
        tile.className = 'rounded border border-slate-300 dark:border-zinc-700 bg-white dark:bg-[#11151B] hover:border-emerald-500 py-1 font-mono-tabular text-[11px] font-medium text-slate-700 dark:text-zinc-200 cursor-pointer';
      }

      if (!isTaken && !isPending) {
        (function (ticketCode) {
          tile.addEventListener('click', function () {
            var idx = offlineSelectedTickets.indexOf(ticketCode);
            if (idx !== -1) {
              offlineSelectedTickets.splice(idx, 1);
            } else if (offlineSelectedTickets.length < 10) {
              offlineSelectedTickets.push(ticketCode);
            } else {
              showOfflineError(offlineHoldText('holdMaxSelectionError').replace(/\{limit\}/g, '10'));
              return;
            }
            showOfflineError('');
            renderOfflineTicketPicker();
          });
        })(numStr);
      }

      frag.appendChild(tile);
      rendered += 1;
    }
    offlineTicketGrid.appendChild(frag);
  }

  async function refreshOperatorTicketStatuses(lotteryId) {
    if (!lotteryId) return;
    try {
      var response = await fetch('/api/lotteries/' + encodeURIComponent(lotteryId) + '/availability', {
        credentials: 'same-origin',
        cache: 'no-store',
      });
      if (!response.ok) return;
      var data = await response.json();
      if (!boot.takenTicketNumbers) boot.takenTicketNumbers = {};
      if (!boot.pendingTicketNumbers) boot.pendingTicketNumbers = {};
      boot.takenTicketNumbers[lotteryId] = Array.isArray(data.takenTicketNumbers) ? data.takenTicketNumbers : [];
      boot.pendingTicketNumbers[lotteryId] = Array.isArray(data.pendingTicketNumbers) ? data.pendingTicketNumbers : [];
      if (offlineLotterySelect && offlineLotterySelect.value === lotteryId) renderOfflineTicketPicker();
    } catch (error) {
      console.warn('Could not refresh operator ticket availability.', error);
    }
  }

  function openOfflineBookingModal() {
    offlineSelectedTickets = [];
    if (offlineForm) offlineForm.reset();
    if (offlineCountryInput) offlineCountryInput.setCustomValidity('');
    if (offlineTicketSearch) offlineTicketSearch.value = '';
    if (offlineHoldNote) offlineHoldNote.value = '';
    showOfflineError('');
    syncOfflineBookingMode();
    renderOfflineTicketPicker();
    openModal('portal-offline-modal');
    if (offlineLotterySelect) refreshOperatorTicketStatuses(offlineLotterySelect.value);
  }

  var openOfflineBtn = document.getElementById('open-offline-booking-btn');
  if (openOfflineBtn) {
    openOfflineBtn.addEventListener('click', openOfflineBookingModal);
  }
  document.querySelectorAll('[data-open-offline-booking]').forEach(function (btn) {
    btn.addEventListener('click', openOfflineBookingModal);
  });
  if (offlineLotterySelect) {
    offlineLotterySelect.addEventListener('change', function () {
      offlineSelectedTickets = [];
      showOfflineError('');
      updateHoldExpiryLimits(offlineHoldCustomExpiry, offlineLotterySelect.value);
      renderOfflineTicketPicker();
    });
  }
  offlineBookingModeInputs.forEach(function (input) {
    input.addEventListener('change', syncOfflineBookingMode);
  });
  if (offlineHoldDuration) offlineHoldDuration.addEventListener('change', syncOfflineBookingMode);
  if (offlineTicketSearch) {
    offlineTicketSearch.addEventListener('input', renderOfflineTicketPicker);
  }
  if (offlineCountryInput) {
    offlineCountryInput.addEventListener('invalid', function () {
      var message = offlineCountryText(boot.lang || 'en', 'invalid');
      offlineCountryInput.setCustomValidity(message);
      showOfflineError(message, true);
    });
    offlineCountryInput.addEventListener('input', function () {
      offlineCountryInput.setCustomValidity('');
      if (offlineErrorBox && offlineErrorBox.getAttribute('data-offline-country-error') === 'true') {
        showOfflineError('');
      }
    });
  }
  if (offlineForm) {
    offlineForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      showOfflineError('');
      var bookingMode = document.querySelector('input[name="offline-booking-mode"]:checked');
      var isHold = Boolean(bookingMode && bookingMode.value === 'hold');
      var lotteryId = offlineLotterySelect ? offlineLotterySelect.value : '';
      var buyerName = (document.getElementById('offline-buyer-name').value || '').trim();
      var buyerPhone = (document.getElementById('offline-buyer-phone').value || '').trim();
      var buyerCountry = (document.getElementById('offline-buyer-country').value || '').trim();
      var agentCode = (document.getElementById('offline-agent-code').value || '').trim().toUpperCase();
      var cashRef = (document.getElementById('offline-cash-ref').value || '').trim().toUpperCase();

      if (!lotteryId) {
        showOfflineError(isHold ? offlineHoldText('holdSelectLotteryError') : 'Select an active lottery first.');
        return;
      }
      if (buyerName.length < 2) {
        showOfflineError(isHold ? offlineHoldText('holdNameError') : 'Enter buyer full name (at least 2 characters).');
        return;
      }
      if (!buyerPhone) {
        showOfflineError(isHold ? offlineHoldText('holdPhoneError') : 'Enter buyer Ethiopian mobile number.');
        return;
      }
      if (!isHold && (buyerCountry.length < 2 || buyerCountry.length > 80)) {
        showOfflineError(offlineCountryText(boot.lang || 'en', 'invalid'), true);
        if (offlineCountryInput) offlineCountryInput.focus();
        return;
      }
      var phoneDigits = buyerPhone.replace(/[^0-9]/g, '');
      var localDigits = '';
      if (/^09\d{8}$/.test(phoneDigits)) localDigits = phoneDigits.slice(1);
      else if (/^9\d{8}$/.test(phoneDigits)) localDigits = phoneDigits;
      else if (/^2519\d{8}$/.test(phoneDigits)) localDigits = phoneDigits.slice(3);
      if (!localDigits) {
        showOfflineError(isHold ? offlineHoldText('holdPhoneFormatError') : 'Phone must be 09XXXXXXXX, 9XXXXXXXX or +2519XXXXXXXX.');
        return;
      }
      buyerPhone = '+251' + localDigits;
      if (offlineSelectedTickets.length === 0) {
        showOfflineError(isHold ? offlineHoldText('holdSelectTicketsError') : 'Select at least 1 available ticket number.');
        return;
      }

      if (offlineSubmitBtn) offlineSubmitBtn.disabled = true;
      try {
        if (isHold) {
          var holdPayload = {
            lotteryId: lotteryId,
            participantName: buyerName,
            phoneNumber: buyerPhone,
            country: buyerCountry,
            ticketNumbers: offlineSelectedTickets,
            holdDurationHours: offlineHoldDuration && offlineHoldDuration.value !== 'custom'
              ? Number(offlineHoldDuration.value)
              : null,
            holdExpiresAtIso: offlineHoldDuration && offlineHoldDuration.value === 'custom' && offlineHoldCustomExpiry && offlineHoldCustomExpiry.value
              ? new Date(offlineHoldCustomExpiry.value).toISOString()
              : null,
            note: offlineHoldNote ? offlineHoldNote.value.trim() : '',
            language: boot.lang || 'en',
          };
          if (offlineHoldDuration && offlineHoldDuration.value === 'custom' && !holdPayload.holdExpiresAtIso) {
            showOfflineError(portalLabels.holdExpiryError || 'Choose a valid hold expiry.');
            return;
          }
          await apiRequest('/api/operator/offline-holds', 'POST', holdPayload);
          closeModal('portal-offline-modal');
          await Promise.all([
            loadOperatorOfflineHolds(),
            refreshOperatorTicketStatuses(lotteryId),
          ]);
          setPortalOrderTab('held');
          showBanner(portalLabels.holdCreatedSuccess || portalLabels.holdStatusLabel || 'Tickets held.');
          return;
        }
        var res = await apiRequest('/api/operator/offline-bookings', 'POST', {
          lotteryId: lotteryId,
          participantName: buyerName,
          phoneNumber: buyerPhone,
          country: buyerCountry,
          ticketNumbers: offlineSelectedTickets,
          agentCode: agentCode,
          cashReceiptRef: cashRef,
        });
        var ordId = (res && res.order && res.order.id) || '';
        var amountCollected = Number(res && res.order && res.order.totalPaidEtb || 0);
        var confirmation = document.getElementById('offline-ticket-confirmation');
        var lottery = offlineLotterySelect ? offlineLotterySelect.options[offlineLotterySelect.selectedIndex].text : 'Vehicle Lottery';
        if (confirmation) {
          confirmation.classList.remove('hidden');
          confirmation.innerHTML =
            '<div class="overflow-hidden rounded-xl border border-emerald-500/40 bg-[#0B1210] text-white">' +
            '<div class="border-b border-emerald-500/20 px-4 py-3"><p class="text-[11px] font-bold text-emerald-300">Yoni Car Equib · Official Ticket</p><p class="mt-1 text-lg font-bold">' + lottery + '</p></div>' +
            '<div class="p-4"><p class="text-xs text-zinc-300">' + buyerName + '</p>' +
            '<p class="mt-2 text-sm font-semibold text-emerald-300">' +
            (portalLabels.offlineCashAmountLabel || 'Cash collected') + ': ' +
            amountCollected.toLocaleString() + ' ETB</p>' +
            '<div class="mt-2 flex flex-wrap gap-2">' + offlineSelectedTickets.map(function (n) {
              return '<span class="rounded-md border border-amber-400/40 bg-amber-500/10 px-2 py-1 font-mono-tabular text-lg font-black text-amber-300">#' + String(n).replace(/^#/, '').padStart(4, '0') + '</span>';
            }).join('') + '</div><p class="mt-3 text-[11px] text-emerald-300 break-all">Verification: ' + ordId + '</p>' +
            '<div class="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3"><button type="button" id="offline-ticket-download" class="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white">Download Ticket Image</button><a target="_blank" rel="noopener noreferrer" href="https://t.me/share/url?text=' + encodeURIComponent('Official Yoni Car Equib cash booking ' + ordId) + '" class="rounded-lg border border-sky-500/40 px-3 py-2 text-center text-xs font-semibold text-sky-300">Share via Telegram</a><a target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=' + encodeURIComponent('Official Yoni Car Equib cash booking ' + ordId) + '" class="rounded-lg border border-green-500/40 px-3 py-2 text-center text-xs font-semibold text-green-300">Share via WhatsApp</a></div></div></div>';
          var downloadButton = document.getElementById('offline-ticket-download');
          if (downloadButton) {
            downloadButton.addEventListener('click', function () {
              if (window.YoniTicketCard && typeof window.YoniTicketCard.downloadDigitalTicketPng === 'function') {
                window.YoniTicketCard.downloadDigitalTicketPng({
                  ticketNumber: String(offlineSelectedTickets[0] || ''),
                  carName: lottery,
                  drawDateDisplay: '',
                  participantName: buyerName,
                  phoneNumber: buyerPhone,
                  orderId: ordId,
                  paymentChannel: 'Cash / In-Person',
                  transactionRef: cashRef,
                  status: 'Confirmed',
                  brandTitle: 'Yoni የመኪና ዕቁብ STAREX'
                });
              }
            });
          }
        }
        closeModal('portal-offline-modal');
        showBanner(memberPortalText(boot.lang || 'en', 'cashBookingSaved', {
          id: res.order && (res.order.prepayId || res.order.transactionRef) || ordId
        }));
        reloadWithFlash(memberPortalText(boot.lang || 'en', 'cashBookingSaved', { id: ordId }));
      } catch (err) {
        var errorMessage = err && err.message ? err.message : String(err);
        var isCountryError = /country|region/i.test(errorMessage);
        if (isCountryError) {
          errorMessage = offlineCountryText(boot.lang || 'en', 'invalid') || errorMessage;
        }
        showOfflineError(errorMessage, isCountryError);
        if (offlineSubmitBtn) offlineSubmitBtn.disabled = false;
      } finally {
        if (offlineSubmitBtn) offlineSubmitBtn.disabled = false;
      }
    });
  }

  var heldOrdersLoading = document.getElementById('portal-held-orders-loading');
  var heldOrdersError = document.getElementById('portal-held-orders-error');
  var heldOrdersErrorMessage = document.getElementById('portal-held-orders-error-message');
  var heldOrdersEmpty = document.getElementById('portal-held-orders-empty');
  var heldOrdersRetry = document.getElementById('portal-held-orders-retry');
  var heldOrdersRefresh = document.getElementById('portal-held-orders-refresh');
  var holdActionModal = document.getElementById('portal-hold-action-modal');
  var holdActionForm = document.getElementById('portal-hold-action-form');
  var holdActionTitle = document.getElementById('portal-hold-action-title');
  var holdActionSummary = document.getElementById('portal-hold-action-summary');
  var holdActionError = document.getElementById('portal-hold-action-error');
  var holdActionConfirm = document.getElementById('portal-hold-action-confirm');
  var holdPayFields = document.getElementById('portal-hold-pay-fields');
  var holdExtendFields = document.getElementById('portal-hold-extend-fields');
  var holdReleaseFields = document.getElementById('portal-hold-release-fields');
  var holdAmountInput = document.getElementById('portal-hold-amount');
  var holdReceiptRefInput = document.getElementById('portal-hold-receipt-ref');
  var holdExtendDuration = document.getElementById('portal-hold-extend-duration');
  var holdExtendCustomWrap = document.getElementById('portal-hold-extend-custom-wrap');
  var holdExtendCustomExpiry = document.getElementById('portal-hold-extend-custom-expiry');
  var holdReleaseReason = document.getElementById('portal-hold-release-reason');
  var holdOtherReason = document.getElementById('portal-hold-other-reason');
  var activeHoldAction = null;
  var heldOrdersLoadPromise = null;

  function offlineHoldText(key) {
    return String(portalLabels[key] || operatorI18n.en.portal[key] || key);
  }

  function formatHoldDate(iso) {
    var date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '—';
    return new Intl.DateTimeFormat(portalLocale(boot.lang || 'en'), {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date);
  }

  function updateOperatorOrderTabCounts() {
    var rows = Array.prototype.slice.call(document.querySelectorAll('.portal-order-row'));
    var countByTab = {
      all: rows.filter(function (row) { return row.getAttribute('data-order-is-hold') !== '1'; }).length,
      pending: rows.filter(function (row) {
        return row.getAttribute('data-order-status') === 'PENDING' && row.getAttribute('data-order-is-hold') !== '1';
      }).length,
      held: heldOrders.length,
    };
    Object.keys(countByTab).forEach(function (tab) {
      var countEl = document.querySelector('[data-order-tab-count="' + tab + '"]');
      if (countEl) countEl.textContent = Number(countByTab[tab] || 0).toLocaleString(portalLocale(boot.lang || 'en'));
    });
    var heldCount = document.getElementById('portal-held-order-count');
    if (heldCount) heldCount.textContent = heldOrders.length.toLocaleString(portalLocale(boot.lang || 'en'));
  }

  function applyOfflineHoldSearch() {
    if (!heldOrdersList) return;
    var query = orderSearchInput ? orderSearchInput.value.trim().toLowerCase() : '';
    heldOrdersList.querySelectorAll('[data-offline-hold-card]').forEach(function (card) {
      var haystack = card.getAttribute('data-offline-hold-search') || '';
      card.classList.toggle('hidden', Boolean(query) && haystack.indexOf(query) === -1);
    });
  }

  function updateOfflineHoldCountdowns() {
    if (!heldOrdersList) return;
    heldOrdersList.querySelectorAll('[data-offline-hold-countdown]').forEach(function (element) {
      var expiry = Date.parse(element.getAttribute('data-offline-hold-countdown') || '');
      if (!Number.isFinite(expiry)) return;
      var remaining = expiry - Date.now();
      element.classList.remove('text-amber-600', 'dark:text-amber-400', 'text-red-600', 'dark:text-red-400');
      if (remaining <= 0) {
        element.textContent = offlineHoldText('holdExpiredLabel');
        element.classList.add('text-red-600', 'dark:text-red-400');
        if (!element.getAttribute('data-expiry-refresh-requested')) {
          element.setAttribute('data-expiry-refresh-requested', 'true');
          loadOperatorOfflineHolds();
        }
        return;
      }
      var hours = Math.floor(remaining / 3600000);
      var minutes = Math.floor((remaining % 3600000) / 60000);
      element.textContent = offlineHoldText('holdCountdown')
        .replace(/\{hours\}/g, hours.toLocaleString(portalLocale(boot.lang || 'en')))
        .replace(/\{minutes\}/g, minutes.toLocaleString(portalLocale(boot.lang || 'en')));
      if (remaining < 2 * 60 * 60 * 1000) {
        element.classList.add('text-red-600', 'dark:text-red-400');
      } else if (remaining < 6 * 60 * 60 * 1000) {
        element.classList.add('text-amber-600', 'dark:text-amber-400');
      }
    });
  }

  function getHoldSelectedTickets(holdId) {
    var card = null;
    if (heldOrdersList) {
      heldOrdersList.querySelectorAll('[data-offline-hold-card]').forEach(function (candidate) {
        if (candidate.getAttribute('data-offline-hold-card') === holdId) card = candidate;
      });
    }
    if (!card) return [];
    return Array.prototype.slice.call(card.querySelectorAll('[data-held-ticket-select]:checked'))
      .map(function (input) { return input.value; });
  }

  function appendHoldActionButton(container, hold, action, labelKey, className) {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.textContent = offlineHoldText(labelKey);
    button.addEventListener('click', function () {
      openOfflineHoldAction(hold.id, action);
    });
    container.appendChild(button);
  }

  function renderOperatorOfflineHolds() {
    if (!heldOrdersList) return;
    heldOrdersList.textContent = '';
    heldOrders.forEach(function (hold) {
      var ticketNumbers = Array.isArray(hold.ticketNumbers) ? hold.ticketNumbers : [];
      var previousSelection = heldOrderSelections[hold.id];
      var selection = Array.isArray(previousSelection)
        ? previousSelection.filter(function (number) { return ticketNumbers.indexOf(number) !== -1; })
        : ticketNumbers.slice();
      heldOrderSelections[hold.id] = selection;

      var card = document.createElement('article');
      card.className = 'rounded-xl border border-amber-500/30 bg-white dark:bg-[#11151B] p-4 space-y-3';
      card.setAttribute('data-offline-hold-card', hold.id);
      card.setAttribute('data-offline-hold-search', [
        hold.id, hold.participantName, hold.maskedPhone, hold.lotteryName, hold.note, ticketNumbers.join(' ')
      ].join(' ').toLowerCase());

      var header = document.createElement('div');
      header.className = 'flex flex-wrap items-start justify-between gap-3';
      var summary = document.createElement('div');
      var name = document.createElement('p');
      name.className = 'text-sm font-bold text-slate-900 dark:text-white';
      name.textContent = hold.participantName || '—';
      var details = document.createElement('p');
      details.className = 'mt-1 text-xs text-slate-500 dark:text-zinc-400';
      details.textContent = (hold.maskedPhone || '—') + ' · ' + (hold.lotteryName || '—');
      var heldOn = document.createElement('p');
      heldOn.className = 'mt-1 text-[11px] text-slate-500 dark:text-zinc-400';
      heldOn.textContent = offlineHoldText('holdHeldOn') + ': ' + formatHoldDate(hold.createdAtIso);
      summary.appendChild(name);
      summary.appendChild(details);
      summary.appendChild(heldOn);
      var countdown = document.createElement('p');
      countdown.className = 'text-xs font-semibold text-amber-600 dark:text-amber-400';
      countdown.setAttribute('data-offline-hold-countdown', hold.holdExpiresAtIso || '');
      header.appendChild(summary);
      header.appendChild(countdown);
      card.appendChild(header);

      var ticketBox = document.createElement('div');
      ticketBox.className = 'flex flex-wrap gap-2';
      ticketNumbers.forEach(function (number) {
        var label = document.createElement('label');
        label.className = 'inline-flex items-center gap-1.5 rounded-md border border-amber-500/30 bg-amber-500/5 px-2 py-1 font-mono-tabular text-xs';
        var checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.value = String(number);
        checkbox.checked = selection.indexOf(String(number)) !== -1;
        checkbox.setAttribute('data-held-ticket-select', 'true');
        checkbox.setAttribute('aria-label', offlineHoldText('holdStatusLabel') + ' ' + String(number));
        checkbox.addEventListener('change', function () {
          heldOrderSelections[hold.id] = getHoldSelectedTickets(hold.id);
        });
        var ticketText = document.createElement('span');
        ticketText.textContent = '#' + String(number);
        label.appendChild(checkbox);
        label.appendChild(ticketText);
        ticketBox.appendChild(label);
      });
      card.appendChild(ticketBox);

      if (hold.note) {
        var note = document.createElement('p');
        note.className = 'text-xs text-slate-600 dark:text-zinc-300';
        note.textContent = offlineHoldText('holdNoteLabel') + ': ' + hold.note;
        card.appendChild(note);
      }
      var potential = document.createElement('p');
      potential.className = 'text-xs text-slate-500 dark:text-zinc-400';
      potential.textContent = ticketNumbers.length.toLocaleString(portalLocale(boot.lang || 'en')) +
        ' × ' + Number(hold.ticketPriceEtb || 0).toLocaleString(portalLocale(boot.lang || 'en')) +
        ' ETB · ' + (ticketNumbers.length * Number(hold.ticketPriceEtb || 0)).toLocaleString(portalLocale(boot.lang || 'en')) + ' ETB';
      card.appendChild(potential);

      var actions = document.createElement('div');
      actions.className = 'flex flex-wrap gap-2 border-t border-slate-100 dark:border-zinc-800 pt-3';
      appendHoldActionButton(actions, hold, 'pay', 'holdMarkPaid', 'rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white');
      appendHoldActionButton(actions, hold, 'extend', 'holdExtend', 'rounded-lg border border-amber-500/40 px-3 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300');
      appendHoldActionButton(actions, hold, 'release', 'holdRelease', 'rounded-lg border border-red-500/40 px-3 py-2 text-xs font-semibold text-red-700 dark:text-red-300');
      card.appendChild(actions);
      heldOrdersList.appendChild(card);
    });
    updateOperatorOrderTabCounts();
    applyOfflineHoldSearch();
    updateOfflineHoldCountdowns();
  }

  async function loadOperatorOfflineHolds() {
    if (!heldOrdersList || heldOrdersLoadPromise) return heldOrdersLoadPromise;
    heldOrdersLoaded = false;
    if (heldOrdersLoading) heldOrdersLoading.classList.remove('hidden');
    if (heldOrdersError) heldOrdersError.classList.add('hidden');
    if (heldOrdersEmpty) heldOrdersEmpty.classList.add('hidden');
    heldOrdersLoadPromise = (async function () {
      try {
        var response = await apiRequest('/api/operator/offline-holds', 'GET');
        heldOrders = Array.isArray(response && response.holds) ? response.holds : [];
        heldOrdersLoaded = true;
        renderOperatorOfflineHolds();
        if (heldOrdersEmpty) heldOrdersEmpty.classList.toggle('hidden', heldOrders.length > 0);
        refreshOperatorFinancialSummary().catch(function (error) {
          showBanner(error && error.message ? error.message : offlineHoldText('holdLoadError'));
        });
      } catch (error) {
        if (heldOrdersErrorMessage) heldOrdersErrorMessage.textContent = error && error.message ? error.message : offlineHoldText('holdLoadError');
        if (heldOrdersError) heldOrdersError.classList.remove('hidden');
      } finally {
        if (heldOrdersLoading) heldOrdersLoading.classList.add('hidden');
        heldOrdersLoadPromise = null;
      }
    })();
    return heldOrdersLoadPromise;
  }

  var heldRetryButtons = [heldOrdersRetry, heldOrdersRefresh];
  heldRetryButtons.forEach(function (button) {
    if (button) button.addEventListener('click', loadOperatorOfflineHolds);
  });

  function syncOfflineHoldActionLanguage() {
    if (!activeHoldAction || !holdActionTitle || !holdActionConfirm) return;
    var titleKey = activeHoldAction.action === 'pay'
      ? 'holdPaidTitle'
      : activeHoldAction.action === 'extend' ? 'holdExtendTitle' : 'holdReleaseTitle';
    var confirmKey = activeHoldAction.action === 'pay'
      ? 'holdPayConfirm'
      : activeHoldAction.action === 'extend' ? 'holdConfirmExtend' : 'holdConfirmRelease';
    holdActionTitle.textContent = offlineHoldText(titleKey);
    holdActionConfirm.setAttribute('data-i18n', 'portal.' + confirmKey);
    holdActionConfirm.textContent = offlineHoldText(confirmKey);
  }

  function openOfflineHoldAction(holdId, action) {
    var hold = heldOrders.find(function (item) { return item.id === holdId; });
    var selected = getHoldSelectedTickets(holdId);
    if (!hold) return;
    if (!selected.length) {
      showBanner(offlineHoldText('holdPartialSelection'));
      return;
    }
    activeHoldAction = { id: holdId, hold: hold, action: action, ticketNumbers: selected };
    if (holdActionForm) holdActionForm.reset();
    if (holdActionError) {
      holdActionError.textContent = '';
      holdActionError.classList.add('hidden');
    }
    if (holdActionSummary) {
      holdActionSummary.textContent = hold.participantName + ' · ' + selected.map(function (number) { return '#' + number; }).join(', ');
    }
    if (holdPayFields) holdPayFields.classList.toggle('hidden', action !== 'pay');
    if (holdExtendFields) holdExtendFields.classList.toggle('hidden', action !== 'extend');
    if (holdReleaseFields) holdReleaseFields.classList.toggle('hidden', action !== 'release');
    if (holdAmountInput) {
      holdAmountInput.value = String(selected.length * Number(hold.ticketPriceEtb || 0));
      holdAmountInput.required = action === 'pay';
    }
    if (holdExtendCustomWrap && holdExtendDuration) {
      holdExtendCustomWrap.classList.toggle('hidden', holdExtendDuration.value !== 'custom');
    }
    updateHoldExpiryLimits(holdExtendCustomExpiry, hold.lotteryId);
    if (holdOtherReason) {
      holdOtherReason.value = '';
      holdOtherReason.classList.add('hidden');
    }
    if (holdReleaseReason) holdReleaseReason.value = '';
    syncOfflineHoldActionLanguage();
    openModal('portal-hold-action-modal');
  }

  if (holdExtendDuration) {
    holdExtendDuration.addEventListener('change', function () {
      if (holdExtendCustomWrap) holdExtendCustomWrap.classList.toggle('hidden', holdExtendDuration.value !== 'custom');
    });
  }
  if (holdReleaseReason) {
    holdReleaseReason.addEventListener('change', function () {
      if (holdOtherReason) {
        var isOther = holdReleaseReason.value === 'other';
        holdOtherReason.classList.toggle('hidden', !isOther);
        holdOtherReason.required = isOther;
      }
    });
  }
  if (holdActionForm) {
    holdActionForm.addEventListener('submit', async function (event) {
      event.preventDefault();
      if (!activeHoldAction) return;
      if (holdActionError) {
        holdActionError.textContent = '';
        holdActionError.classList.add('hidden');
      }
      if (holdActionConfirm) holdActionConfirm.disabled = true;
      var payload = { language: boot.lang || 'en' };
      var url = '/api/operator/offline-holds/' + encodeURIComponent(activeHoldAction.id);
      var successKey = '';
      try {
        if (activeHoldAction.action === 'pay') {
          payload.ticketNumbers = activeHoldAction.ticketNumbers;
          payload.transactionRef = holdReceiptRefInput ? holdReceiptRefInput.value.trim() : '';
          payload.amountReceivedEtb = Number(holdAmountInput && holdAmountInput.value);
          url += '/pay';
          successKey = 'holdPaidSuccess';
        } else if (activeHoldAction.action === 'extend') {
          var durationValue = holdExtendDuration ? holdExtendDuration.value : '24';
          payload.holdDurationHours = durationValue === 'custom' ? null : Number(durationValue);
          payload.holdExpiresAtIso = durationValue === 'custom' && holdExtendCustomExpiry && holdExtendCustomExpiry.value
            ? new Date(holdExtendCustomExpiry.value).toISOString()
            : null;
          if (durationValue === 'custom' && !payload.holdExpiresAtIso) {
            throw new Error(offlineHoldText('holdExpiryError'));
          }
          url += '/extend';
          successKey = 'holdExtendedSuccess';
        } else {
          payload.ticketNumbers = activeHoldAction.ticketNumbers;
          payload.reason = holdReleaseReason ? holdReleaseReason.value : '';
          payload.otherReason = holdOtherReason ? holdOtherReason.value.trim() : '';
          if (!payload.reason || (payload.reason === 'other' && payload.otherReason.length < 3)) {
            throw new Error(offlineHoldText('holdReasonRequired'));
          }
          url += '/release';
          successKey = 'holdReleasedSuccess';
        }
        await apiRequest(url, 'POST', payload);
        var lotteryId = activeHoldAction.hold.lotteryId;
        closeModal('portal-hold-action-modal');
        activeHoldAction = null;
        await Promise.all([
          loadOperatorOfflineHolds(),
          refreshOperatorTicketStatuses(lotteryId),
        ]);
        showBanner(offlineHoldText(successKey));
      } catch (error) {
        if (holdActionError) {
          holdActionError.textContent = error && error.message ? error.message : offlineHoldText('holdLoadError');
          holdActionError.classList.remove('hidden');
        }
      } finally {
        if (holdActionConfirm) holdActionConfirm.disabled = false;
      }
    });
  }

  setInterval(updateOfflineHoldCountdowns, 1000);

  // Staff-Authenticated CSV Export
  document.querySelectorAll('[data-export-csv]').forEach(function (btn) {
    btn.addEventListener('click', async function () {
      var lotteryId = btn.getAttribute('data-export-csv');
      if (!lotteryId) return;
      btn.disabled = true;
      try {
        var res = await fetch('/api/operator/lotteries/' + encodeURIComponent(lotteryId) + '/export.csv', {
          credentials: 'same-origin',
        });
        if (!res.ok) {
          var errText = 'CSV export failed.';
          try {
            var errJson = await res.json();
            if (errJson && errJson.detail) errText = String(errJson.detail);
          } catch (_) {}
          throw new Error(errText);
        }
        var blob = await res.blob();
        var disp = res.headers.get('content-disposition') || '';
        var match = disp.match(/filename="?([^"]+)"?/i);
        var filename = match ? match[1] : 'yoni-car-ekub-' + lotteryId + '-participants.csv';
        var objUrl = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = objUrl;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(objUrl);
      } catch (err) {
        showBanner(err.message);
      } finally {
        btn.disabled = false;
      }
    });
  });

  document.querySelectorAll('[data-export-financial-summary]').forEach(function (btn) {
    btn.addEventListener('click', async function () {
      if (btn.disabled) return;
      btn.disabled = true;
      try {
        var res = await fetch('/api/operator/financials/export.csv', {
          credentials: 'same-origin',
        });
        if (!res.ok) {
          var errText = operatorSectionText(boot.lang || 'en', 'financialExportFailed') ||
            'Financial summary export failed.';
          try {
            var errJson = await res.json();
            if (errJson && errJson.detail) errText = String(errJson.detail);
          } catch (_) {}
          throw new Error(errText);
        }
        var blob = await res.blob();
        var objUrl = URL.createObjectURL(blob);
        var anchor = document.createElement('a');
        anchor.href = objUrl;
        anchor.download = 'operator-financial-summary.csv';
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        URL.revokeObjectURL(objUrl);
      } catch (err) {
        showBanner(err.message);
      } finally {
        btn.disabled = false;
      }
    });
  });

  operatorSectionConfigs = {
    members: {
      url: '/api/operator/members',
      collection: 'rounds',
      loadingKey: 'loadingMembers',
      emptyKey: 'emptyMembers',
      actionKey: 'createLottery',
      isEmpty: function (rounds) {
        return !rounds.some(function (round) { return Number(round.memberCount || 0) > 0; });
      },
    },
    draw: {
      url: '/api/operator/manual-winner-data',
      collection: 'lotteries',
      loadingKey: 'loadingDraw',
      emptyKey: 'emptyDraw',
      actionKey: 'createLottery',
      onLoad: function (data, lotteries) {
        renderOperatorManualWinnerData(data, lotteries);
      },
    },
    orders: {
      url: '/api/operator/orders',
      collection: 'orders',
      loadingKey: 'loadingOrders',
      emptyKey: 'emptyOrders',
      actionKey: 'bookOffline',
    },
    notifications: {
      url: '/api/operator/broadcasts',
      collection: 'notifications',
      loadingKey: 'loadingNotifications',
      emptyKey: 'emptyNotifications',
      actionKey: 'newBroadcast',
      onLoad: function (data) {
        renderAdminNotificationHistory(data);
      },
    },
    financials: {
      url: '/api/operator/financials',
      collection: 'summaries',
      loadingKey: 'loadingFinancials',
      emptyKey: 'emptyFinancials',
      actionKey: 'createLottery',
      onLoad: function (data) {
        if (!Array.isArray(data.logs)) {
          throw new Error('The server returned an invalid audit log list.');
        }
        renderOperatorAuditLogs(data.logs);
      },
    },
    prizes: {
      url: '/api/operator/prizes',
      collection: 'prizes',
      loadingKey: 'loadingPrizes',
      emptyKey: 'emptyPrizes',
      actionKey: 'createLottery',
    },
    results: {
      url: '/api/operator/results',
      collection: 'results',
      loadingKey: 'loadingResults',
      emptyKey: 'emptyResults',
      actionKey: 'createLottery',
    },
  };

  function renderState(container, state, options) {
    if (!container) return;
    try {
      var stateBox = container.querySelector('[data-operator-load-state]');
      if (!stateBox) return;
      options = options || {};
      var message = stateBox.querySelector('[data-operator-state-message]');
      var errorDetail = stateBox.querySelector('[data-operator-state-error-detail]');
      var icon = stateBox.querySelector('[data-operator-state-icon]');
      var retry = stateBox.querySelector('[data-operator-section-retry]');
      var action = stateBox.querySelector('[data-operator-section-action]');
      var isReady = state === 'ready';

      stateBox.classList.toggle('hidden', isReady);
      stateBox.classList.toggle('border-red-500/40', state === 'error');
      stateBox.classList.toggle('border-slate-200', state !== 'error');
      stateBox.classList.add('flex', 'flex-wrap', 'items-start', 'gap-x-2', 'gap-y-1');

      var messageKey = state === 'loading'
        ? options.loadingKey
        : state === 'empty'
          ? options.emptyKey
          : 'loadError';
      if (message) {
        message.setAttribute('data-operator-state-key', messageKey || '');
        message.textContent = operatorSectionText(boot.lang || 'en', messageKey || '');
        message.classList.add('flex-1', 'min-w-0');
      }
      if (icon) {
        icon.textContent = state === 'empty' ? '□' : state === 'error' ? '!' : '';
        icon.className = state === 'loading'
          ? 'mt-0.5 inline-block h-4 w-4 shrink-0 rounded-full border-2 border-current border-r-transparent animate-spin'
          : 'mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-xs font-bold ' +
            (state === 'error'
              ? 'border-red-500 text-red-600 dark:text-red-300'
              : 'border-emerald-500 text-emerald-600 dark:text-emerald-300');
      }
      if (errorDetail) {
        errorDetail.textContent = options.errorText || '';
        errorDetail.classList.toggle('hidden', state !== 'error');
        errorDetail.classList.add('w-full');
      }
      if (retry) retry.classList.toggle('hidden', state !== 'error');
      if (action) {
        var showAction = state === 'empty' && Boolean(options.actionKey);
        action.classList.toggle('hidden', !showAction);
        if (showAction) {
          action.setAttribute('data-operator-section-i18n', options.actionKey);
          action.textContent = operatorSectionText(boot.lang || 'en', options.actionKey);
          action.classList.add('w-full', 'sm:w-auto');
        }
      }
    } catch (error) {
      console.error('Operator section state rendering failed', error);
    }
  }

  function isEmptyResponseValue(value) {
    if (value == null) return true;
    if (Array.isArray(value)) return value.length === 0;
    return typeof value === 'object' && Object.keys(value).length === 0;
  }

  function renderOperatorDrawLotteries(lotteries) {
    if (!drawLotterySelect || lockedDrawPool) return;
    var selectedId = drawLotterySelect.value;
    drawLotterySelect.textContent = '';
    if (!lotteries.length) {
      var emptyOption = document.createElement('option');
      emptyOption.value = '';
      emptyOption.disabled = true;
      emptyOption.selected = true;
      emptyOption.textContent = operatorSectionText(boot.lang || 'en', 'emptyDraw');
      drawLotterySelect.appendChild(emptyOption);
      drawLotterySelect.disabled = true;
      if (lockPoolBtn) lockPoolBtn.disabled = true;
      return;
    }
    lotteries.forEach(function (lottery) {
      var option = document.createElement('option');
      option.value = String(lottery.id || '');
      option.textContent = String(lottery.name || '') + ' (' +
        Number(lottery.ticketsSold || 0).toLocaleString('en-US') + ' / ' +
        Number(lottery.totalTickets || 0).toLocaleString('en-US') + ')';
      drawLotterySelect.appendChild(option);
    });
    if (lotteries.some(function (lottery) { return String(lottery.id || '') === selectedId; })) {
      drawLotterySelect.value = selectedId;
    } else {
      drawLotterySelect.selectedIndex = 0;
    }
    drawLotterySelect.disabled = false;
    if (lockPoolBtn) lockPoolBtn.disabled = lotteries.length === 0;
    if (typeof syncDrawLockToggle === 'function') syncDrawLockToggle();
  }

  var manualWinnerForm = document.getElementById('manual-winner-form');
  var manualWinnerLottery = document.getElementById('manual-winner-lottery');
  var manualWinnerTicket = document.getElementById('manual-winner-ticket');
  var manualWinnerDate = document.getElementById('manual-winner-datetime');
  var manualWinnerPreview = null;
  var manualWinnerPreviewKey = '';

  function localDateTimeValue(date) {
    var local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 16);
  }

  function clearManualWinnerPreview() {
    manualWinnerPreview = null;
    manualWinnerPreviewKey = '';
    var card = document.getElementById('manual-winner-preview-card');
    var finalConfirm = document.getElementById('manual-winner-final-confirm');
    if (card) card.classList.add('hidden');
    if (finalConfirm) finalConfirm.classList.add('hidden');
  }

  function showManualWinnerError(message) {
    var box = document.getElementById('manual-winner-error');
    if (!box) return;
    box.textContent = message;
    box.classList.remove('hidden');
    manualWinnerErrorKey = Object.keys(manualWinnerI18n.en).find(function (key) {
      return manualWinnerText(boot.lang || 'en', key) === message;
    }) || null;
  }

  function clearManualWinnerError() {
    var box = document.getElementById('manual-winner-error');
    if (!box) return;
    box.textContent = '';
    box.classList.add('hidden');
    manualWinnerErrorKey = null;
  }

  function manualWinnerApiError(message) {
    var raw = String(message || '');
    var lower = raw.toLowerCase();
    if (lower.indexOf('valid ticket number') !== -1) return manualWinnerText(boot.lang || 'en', 'ticketNumberInvalid');
    if (lower.indexOf('outside this lottery') !== -1) return manualWinnerText(boot.lang || 'en', 'ticketRangeError');
    if (lower.indexOf('not sold and paid') !== -1) return manualWinnerText(boot.lang || 'en', 'ticketNotSold');
    if (lower.indexOf('already has a winner') !== -1) return manualWinnerText(boot.lang || 'en', 'lotteryHasWinner');
    if (lower.indexOf('cannot be used more than once') !== -1) return manualWinnerText(boot.lang || 'en', 'ticketDuplicate');
    if (lower.indexOf('already been used for a winner') !== -1) return manualWinnerText(boot.lang || 'en', 'ticketAlreadyUsed');
    if (lower.indexOf('https tiktok link') !== -1) return manualWinnerText(boot.lang || 'en', 'tiktokInvalid');
    if (lower.indexOf('cannot be in the future') !== -1) return manualWinnerText(boot.lang || 'en', 'futureDateError');
    if (lower.indexOf('timezone') !== -1 || lower.indexOf('valid draw date') !== -1) return manualWinnerText(boot.lang || 'en', 'timezoneError');
    if (lower.indexOf('only admins can correct') !== -1) return manualWinnerText(boot.lang || 'en', 'onlyAdminsCorrect');
    if (lower.indexOf('forbidden for this lottery') !== -1) return manualWinnerText(boot.lang || 'en', 'lotteryNotOwned');
    if (lower.indexOf('forbidden for this winner') !== -1) return manualWinnerText(boot.lang || 'en', 'winnerNotOwned');
    if (lower.indexOf('cannot accept a winner') !== -1) return manualWinnerText(boot.lang || 'en', 'lotteryCannotAccept');
    if (lower.indexOf('manual winner not found') !== -1) return manualWinnerText(boot.lang || 'en', 'manualWinnerMissing');
    if (lower.indexOf('voided winner cannot be corrected') !== -1) return manualWinnerText(boot.lang || 'en', 'voidedWinner');
    if (lower.indexOf('already has another winner') !== -1) return manualWinnerText(boot.lang || 'en', 'anotherWinnerExists');
    if (lower.indexOf('prize or car name') !== -1) return manualWinnerText(boot.lang || 'en', 'prizeNameRequired');
    if (lower.indexOf('only second and third prize') !== -1) return manualWinnerText(boot.lang || 'en', 'extraWinnerLimit');
    if (lower.indexOf('both a ticket number and prize name') !== -1) return manualWinnerText(boot.lang || 'en', 'extraTicketError');
    return raw || manualWinnerText(boot.lang || 'en', 'requestFailed');
  }

  function renderManualWinnerHistory(records) {
    var body = document.getElementById('manual-winner-history-body');
    var empty = document.getElementById('manual-winner-history-empty');
    if (!body || !empty) return;
    body.textContent = '';
    records = Array.isArray(records) ? records : [];
    empty.classList.toggle('hidden', records.length > 0);
    records.forEach(function (record) {
      var firstWinner = Array.isArray(record.winners) ? record.winners[0] : null;
      var row = document.createElement('tr');
      var lotteryCell = document.createElement('td');
      lotteryCell.className = 'px-4 py-3 text-xs font-medium';
      lotteryCell.textContent = String(record.vehicle || record.lotteryName || '');
      var ticketCell = document.createElement('td');
      ticketCell.className = 'px-4 py-3 text-xs font-mono-tabular';
      ticketCell.textContent = firstWinner
        ? '#' + String(firstWinner.ticketNumber || '') + ' · ' + String(firstWinner.participantName || '')
        : '—';
      var timeCell = document.createElement('td');
      timeCell.className = 'px-4 py-3 text-xs';
      timeCell.textContent = firstWinner
        ? String(firstWinner.drawDate || record.drawAt || '')
        : String(record.drawAt || '');
      var linkCell = document.createElement('td');
      linkCell.className = 'px-4 py-3 text-xs';
      if (record.tiktokUrl) {
        var link = document.createElement('a');
        link.href = String(record.tiktokUrl);
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.className = 'font-semibold text-emerald-700 dark:text-emerald-300 underline';
        link.textContent = manualWinnerText(boot.lang || 'en', 'watch');
        linkCell.appendChild(link);
      } else {
        linkCell.textContent = '—';
      }
      var actionCell = document.createElement('td');
      actionCell.className = 'px-4 py-3 text-right';
      if (String(record.status || '').toUpperCase() !== 'VOID') {
        var correctButton = document.createElement('button');
        correctButton.type = 'button';
        correctButton.className = 'rounded-md border border-slate-300 dark:border-zinc-700 px-2.5 py-1.5 text-xs font-semibold';
        correctButton.setAttribute('data-manual-correct', String(record.id || record.drawId || ''));
        correctButton.textContent = manualWinnerText(boot.lang || 'en', 'correctWinner');
        actionCell.appendChild(correctButton);
      }
      row.appendChild(lotteryCell);
      row.appendChild(ticketCell);
      row.appendChild(timeCell);
      row.appendChild(linkCell);
      row.appendChild(actionCell);
      body.appendChild(row);
    });
  }

  function renderOperatorManualWinnerData(data, lotteries) {
    manualWinnerData = data || { winners: [] };
    var select = manualWinnerLottery;
    var eligible = Array.isArray(lotteries) ? lotteries : [];
    if (boot.automatedDrawEnabled) renderOperatorDrawLotteries(eligible);
    if (select) {
      var selectedId = select.value;
      select.textContent = '';
      var placeholder = document.createElement('option');
      placeholder.value = '';
      placeholder.disabled = true;
      placeholder.textContent = manualWinnerText(boot.lang || 'en', 'chooseLottery');
      select.appendChild(placeholder);
      eligible.forEach(function (lottery) {
        var option = document.createElement('option');
        option.value = String(lottery.id || '');
        option.textContent = String(lottery.name || '') + ' (' +
          Number(lottery.soldCount || 0).toLocaleString('en-US') + ' / ' +
          Number(lottery.totalTickets || 0).toLocaleString('en-US') + ')';
        option.setAttribute('data-sold-count', String(lottery.soldCount || 0));
        option.setAttribute('data-total-tickets', String(lottery.totalTickets || 0));
        select.appendChild(option);
      });
      if (eligible.some(function (item) { return String(item.id || '') === selectedId; })) {
        select.value = selectedId;
      } else if (eligible.length) {
        select.selectedIndex = 1;
      } else {
        select.selectedIndex = 0;
      }
      select.disabled = eligible.length === 0;
      if (!document.getElementById('manual-winner-correction-id').value) {
        var selectedLottery = eligible.find(function (item) { return String(item.id || '') === select.value; });
        syncManualWinnerPrizeNames(selectedLottery);
      }
      updateManualWinnerProgress();
    }
    renderManualWinnerHistory(manualWinnerData.winners || []);
  }

  function syncManualWinnerPrizeNames(lottery) {
    if (!lottery) return;
    var prizes = Array.isArray(lottery.prizes) ? lottery.prizes : [];
    var prizeForRank = function (rank) {
      return prizes.find(function (prize) { return Number(prize.rank) === rank; });
    };
    var firstPrize = document.getElementById('manual-winner-prize');
    var secondPrize = document.getElementById('manual-winner-second-prize');
    var thirdPrize = document.getElementById('manual-winner-third-prize');
    var first = prizeForRank(1);
    var second = prizeForRank(2);
    var third = prizeForRank(3);
    if (firstPrize) firstPrize.value = first ? first.name : (lottery.prizeName || lottery.name || '');
    if (secondPrize) {
      secondPrize.value = '';
      secondPrize.placeholder = second ? second.name : '';
      secondPrize.setAttribute('data-configured-prize', second ? second.name : '');
    }
    if (thirdPrize) {
      thirdPrize.value = '';
      thirdPrize.placeholder = third ? third.name : '';
      thirdPrize.setAttribute('data-configured-prize', third ? third.name : '');
    }
  }

  function updateManualWinnerProgress() {
    var select = manualWinnerLottery;
    var label = document.getElementById('manual-winner-progress');
    if (!select || !label) return;
    var option = select.options[select.selectedIndex];
    if (!option || !option.value) {
      label.textContent = '';
      return;
    }
    label.textContent = Number(option.getAttribute('data-sold-count') || 0).toLocaleString('en-US') +
      ' / ' + Number(option.getAttribute('data-total-tickets') || 0).toLocaleString('en-US');
  }

  function manualWinnerPayload() {
    var lotteryId = manualWinnerLottery ? manualWinnerLottery.value : '';
    var drawValue = manualWinnerDate ? manualWinnerDate.value : '';
    var drawAt = drawValue ? new Date(drawValue) : null;
    if (!lotteryId) throw new Error(manualWinnerText(boot.lang || 'en', 'chooseLotteryError'));
    if (!manualWinnerTicket || !/^\d{1,6}$/.test(manualWinnerTicket.value.trim())) {
      throw new Error(manualWinnerText(boot.lang || 'en', 'enterTicketError'));
    }
    if (!drawAt || Number.isNaN(drawAt.getTime())) {
      throw new Error(manualWinnerText(boot.lang || 'en', 'timezoneError'));
    }
    if (drawAt.getTime() > Date.now()) {
      throw new Error(manualWinnerText(boot.lang || 'en', 'futureDateError'));
    }
    var extraWinners = [];
    [
      ['manual-winner-second-ticket', 'manual-winner-second-prize'],
      ['manual-winner-third-ticket', 'manual-winner-third-prize'],
    ].forEach(function (ids) {
      var number = document.getElementById(ids[0]).value.trim();
      var prizeName = document.getElementById(ids[1]).value.trim();
      if (number || prizeName) {
        if (!number || prizeName.length < 2) {
          throw new Error(manualWinnerText(boot.lang || 'en', 'extraTicketError'));
        }
        extraWinners.push({ ticketNumber: number.padStart(4, '0'), prizeName: prizeName });
      }
    });
    var correctionId = document.getElementById('manual-winner-correction-id').value;
    var reason = document.getElementById('manual-winner-reason').value.trim();
    if (correctionId && reason.length < 5) {
      throw new Error(manualWinnerText(boot.lang || 'en', 'correctionReasonError'));
    }
    return {
      lotteryId: lotteryId,
      ticketNumber: manualWinnerTicket.value.trim().padStart(4, '0'),
      drawAt: drawAt.toISOString(),
      tiktokUrl: document.getElementById('manual-winner-tiktok').value.trim(),
      prizeName: document.getElementById('manual-winner-prize').value.trim(),
      winnerCity: document.getElementById('manual-winner-location').value.trim(),
      note: document.getElementById('manual-winner-note').value.trim(),
      extraWinners: extraWinners,
      reason: reason
    };
  }

  async function previewManualWinnerTicket() {
    clearManualWinnerError();
    clearManualWinnerPreview();
    if (!manualWinnerLottery || !manualWinnerLottery.value) {
      showManualWinnerError(manualWinnerText(boot.lang || 'en', 'chooseLotteryError'));
      return false;
    }
    if (!manualWinnerTicket || !/^\d{1,6}$/.test(manualWinnerTicket.value.trim())) {
      showManualWinnerError(manualWinnerText(boot.lang || 'en', 'enterTicketError'));
      return false;
    }
    var number = manualWinnerTicket.value.trim().padStart(4, '0');
    manualWinnerTicket.value = number;
    var button = document.getElementById('manual-winner-preview-button');
    if (button) {
      button.disabled = true;
      button.textContent = manualWinnerText(boot.lang || 'en', 'checkingTicket');
    }
    try {
      var correctionId = document.getElementById('manual-winner-correction-id').value;
      var query = '?ticketNumber=' + encodeURIComponent(number);
      if (correctionId) query += '&correctionDrawId=' + encodeURIComponent(correctionId);
      var data = await apiRequest(
        '/api/operator/lotteries/' + encodeURIComponent(manualWinnerLottery.value) +
          '/manual-winner-preview' + query,
        'GET'
      );
      manualWinnerPreview = data.ticket;
      manualWinnerPreviewKey = manualWinnerLottery.value + '|' + number;
      document.getElementById('manual-winner-preview-name').textContent = data.ticket.participantName || '';
      document.getElementById('manual-winner-preview-phone').textContent = data.ticket.maskedPhone || '—';
      document.getElementById('manual-winner-preview-region').textContent = data.ticket.region || '—';
      document.getElementById('manual-winner-preview-order').textContent = data.ticket.orderReference || '—';
      var winnerLocationInput = document.getElementById('manual-winner-location');
      if (winnerLocationInput) {
        winnerLocationInput.value = data.ticket.city || data.ticket.location || '';
      }
      document.getElementById('manual-winner-preview-card').classList.remove('hidden');
      var cancelCorrection = document.getElementById('manual-winner-cancel-correction');
      if (cancelCorrection) cancelCorrection.classList.toggle('hidden', !correctionId);
      return true;
    } catch (error) {
      showManualWinnerError(manualWinnerApiError(error && error.message));
      return false;
    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = manualWinnerText(boot.lang || 'en', 'previewTicket');
      }
    }
  }

  function localValueFromIso(value) {
    var date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : localDateTimeValue(date);
  }

  async function beginManualWinnerCorrection(drawId) {
    var records = manualWinnerData && Array.isArray(manualWinnerData.winners)
      ? manualWinnerData.winners
      : [];
    var record = records.find(function (item) {
      return String(item.id || item.drawId || '') === drawId;
    });
    if (!record || !manualWinnerLottery) return;
    clearManualWinnerError();
    clearManualWinnerPreview();
    var option = Array.prototype.find.call(manualWinnerLottery.options, function (item) {
      return item.value === String(record.lotteryId || '');
    });
    if (!option) {
      option = document.createElement('option');
      option.value = String(record.lotteryId || '');
      option.textContent = String(record.vehicle || record.lotteryName || '');
      option.setAttribute('data-correction-only', 'true');
      manualWinnerLottery.appendChild(option);
    }
    manualWinnerLottery.disabled = false;
    manualWinnerLottery.value = option.value;
    document.getElementById('manual-winner-correction-id').value = drawId;
    document.getElementById('manual-winner-reason-wrap').classList.remove('hidden');
    document.getElementById('manual-winner-reason').value = '';
    var winners = Array.isArray(record.winners) ? record.winners : [];
    var first = winners[0] || {};
    manualWinnerTicket.value = String(first.ticketNumber || '').replace(/^#/, '');
    document.getElementById('manual-winner-prize').value = first.prizeName || first.carWon || record.vehicle || '';
    document.getElementById('manual-winner-tiktok').value = record.tiktokUrl || first.tiktokUrl || '';
    document.getElementById('manual-winner-note').value = record.note || '';
    document.getElementById('manual-winner-datetime').value = localValueFromIso(record.drawAt);
    document.getElementById('manual-winner-second-ticket').value = winners[1] ? winners[1].ticketNumber : '';
    document.getElementById('manual-winner-second-prize').value = winners[1] ? (winners[1].prizeName || winners[1].carWon || '') : '';
    document.getElementById('manual-winner-third-ticket').value = winners[2] ? winners[2].ticketNumber : '';
    document.getElementById('manual-winner-third-prize').value = winners[2] ? (winners[2].prizeName || winners[2].carWon || '') : '';
    var confirmButton = document.getElementById('manual-winner-confirm-button');
    if (confirmButton) {
      confirmButton.setAttribute('data-manual-winner-i18n', 'confirmCorrection');
      confirmButton.textContent = manualWinnerText(boot.lang || 'en', 'confirmCorrection');
    }
    updateManualWinnerProgress();
    await previewManualWinnerTicket();
    manualWinnerForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function resetManualWinnerForm() {
    if (!manualWinnerForm) return;
    manualWinnerForm.reset();
    document.getElementById('manual-winner-correction-id').value = '';
    document.getElementById('manual-winner-reason-wrap').classList.add('hidden');
    document.querySelectorAll('#manual-winner-lottery option[data-correction-only]').forEach(function (option) {
      option.remove();
    });
    if (manualWinnerDate) {
      var now = new Date();
      now.setSeconds(0, 0);
      manualWinnerDate.value = localDateTimeValue(now);
      manualWinnerDate.max = localDateTimeValue(now);
    }
    var confirmButton = document.getElementById('manual-winner-confirm-button');
    if (confirmButton) {
      confirmButton.setAttribute('data-manual-winner-i18n', 'confirmPublish');
      confirmButton.textContent = manualWinnerText(boot.lang || 'en', 'confirmPublish');
    }
    clearManualWinnerPreview();
    clearManualWinnerError();
    updateManualWinnerProgress();
  }

  function installManualWinnerHandlers() {
    if (!manualWinnerForm) return;
    if (manualWinnerDate) {
      var now = new Date();
      now.setSeconds(0, 0);
      manualWinnerDate.value = localDateTimeValue(now);
      manualWinnerDate.max = localDateTimeValue(now);
    }
    if (manualWinnerLottery) {
      manualWinnerLottery.addEventListener('change', function () {
        clearManualWinnerPreview();
        updateManualWinnerProgress();
        var current = (manualWinnerData && manualWinnerData.lotteries || []).find(function (item) {
          return String(item.id || '') === manualWinnerLottery.value;
        });
        if (current && !document.getElementById('manual-winner-correction-id').value) {
          syncManualWinnerPrizeNames(current);
        }
      });
    }
    if (manualWinnerTicket) {
      manualWinnerTicket.addEventListener('input', clearManualWinnerPreview);
    }
    [
      ['manual-winner-second-ticket', 'manual-winner-second-prize'],
      ['manual-winner-third-ticket', 'manual-winner-third-prize'],
    ].forEach(function (ids) {
      var ticketInput = document.getElementById(ids[0]);
      var prizeInput = document.getElementById(ids[1]);
      if (!ticketInput || !prizeInput) return;
      ticketInput.addEventListener('input', function () {
        if (ticketInput.value.trim() && !prizeInput.value.trim()) {
          prizeInput.value = prizeInput.getAttribute('data-configured-prize') || '';
        }
      });
    });
    document.getElementById('manual-winner-preview-button').addEventListener('click', previewManualWinnerTicket);
    document.getElementById('manual-winner-confirm-button').addEventListener('click', function () {
      clearManualWinnerError();
      if (!manualWinnerPreview || manualWinnerPreviewKey !== manualWinnerLottery.value + '|' + manualWinnerTicket.value.trim()) {
        showManualWinnerError(manualWinnerText(boot.lang || 'en', 'previewRequired'));
        return;
      }
      var finalConfirm = document.getElementById('manual-winner-final-confirm');
      if (finalConfirm) finalConfirm.classList.remove('hidden');
    });
    document.getElementById('manual-winner-cancel-publish').addEventListener('click', function () {
      document.getElementById('manual-winner-final-confirm').classList.add('hidden');
    });
    document.getElementById('manual-winner-cancel-correction').addEventListener('click', resetManualWinnerForm);
    document.getElementById('manual-winner-publish-button').addEventListener('click', async function (event) {
      clearManualWinnerError();
      var button = event.currentTarget;
      var correctionId = document.getElementById('manual-winner-correction-id').value;
      var body;
      try {
        if (!manualWinnerPreview || manualWinnerPreviewKey !== manualWinnerLottery.value + '|' + manualWinnerTicket.value.trim()) {
          throw new Error(manualWinnerText(boot.lang || 'en', 'previewRequired'));
        }
        body = manualWinnerPayload();
      } catch (error) {
        showManualWinnerError(error && error.message ? error.message : manualWinnerText(boot.lang || 'en', 'requestFailed'));
        return;
      }
      button.disabled = true;
      button.textContent = manualWinnerText(boot.lang || 'en', correctionId ? 'savingCorrection' : 'savingWinner');
      try {
        var endpoint = correctionId
          ? '/api/operator/manual-winners/' + encodeURIComponent(correctionId)
          : '/api/operator/manual-winners';
        await apiRequest(endpoint, correctionId ? 'PATCH' : 'POST', body);
        showBanner(manualWinnerText(boot.lang || 'en', correctionId ? 'successCorrection' : 'successWinner'));
        resetManualWinnerForm();
        await loadOperatorPortalSection('draw');
        await loadOperatorPortalSection('results');
      } catch (error) {
        showManualWinnerError(manualWinnerApiError(error && error.message));
      } finally {
        button.disabled = false;
        button.textContent = manualWinnerText(boot.lang || 'en', 'publishNow');
      }
    });
    var historyBody = document.getElementById('manual-winner-history-body');
    if (historyBody) {
      historyBody.addEventListener('click', function (event) {
        var button = event.target.closest('[data-manual-correct]');
        if (button) beginManualWinnerCorrection(button.getAttribute('data-manual-correct'));
      });
    }
  }

  installManualWinnerHandlers();

  function installAdminManualWinnerHandlers() {
    if (!boot.isAdmin) return;
    document.querySelectorAll('[data-admin-manual-winner-action]').forEach(function (button) {
      button.addEventListener('click', async function () {
        var lang = boot.lang || 'en';
        var drawId = button.getAttribute('data-draw-id') || '';
        var action = button.getAttribute('data-admin-manual-winner-action');
        if (!drawId) return;
        try {
          if (action === 'void') {
            var voidReason = window.prompt(manualWinnerText(lang, 'adminReasonPrompt'), '');
            if (voidReason == null) return;
            if (voidReason.trim().length < 5) {
              window.alert(manualWinnerText(lang, 'correctionReasonError'));
              return;
            }
            if (!window.confirm(manualWinnerText(lang, 'adminConfirmVoid'))) return;
            await apiRequest(
              '/api/admin/manual-winners/' + encodeURIComponent(drawId) + '/void',
              'POST',
              { reason: voidReason.trim() }
            );
            reloadWithFlash(manualWinnerText(lang, 'voided'));
            return;
          }
          if (action !== 'correct') return;
          var reason = window.prompt(manualWinnerText(lang, 'adminReasonPrompt'), '');
          if (reason == null) return;
          if (reason.trim().length < 5) {
            window.alert(manualWinnerText(lang, 'correctionReasonError'));
            return;
          }
          var ticketNumber = window.prompt(
            manualWinnerText(lang, 'adminTicketPrompt'),
            button.getAttribute('data-ticket-number') || ''
          );
          if (ticketNumber == null) return;
          var tiktokUrl = window.prompt(
            manualWinnerText(lang, 'adminTiktokPrompt'),
            button.getAttribute('data-tiktok-url') || ''
          );
          if (tiktokUrl == null) return;
          var prizeName = window.prompt(
            manualWinnerText(lang, 'adminPrizePrompt'),
            button.getAttribute('data-prize-name') || ''
          );
          if (prizeName == null) return;
          if (!window.confirm(manualWinnerText(lang, 'adminConfirmCorrection'))) return;
          var extraWinners = [];
          try {
            extraWinners = JSON.parse(button.getAttribute('data-extra-winners') || '[]');
          } catch (parseError) {
            console.error('Manual winner extras could not be read', parseError);
          }
          await apiRequest(
            '/api/admin/manual-winners/' + encodeURIComponent(drawId),
            'PATCH',
            {
              lotteryId: button.getAttribute('data-lottery-id') || '',
              ticketNumber: ticketNumber.trim(),
              drawAt: button.getAttribute('data-draw-at') || new Date().toISOString(),
              tiktokUrl: tiktokUrl.trim(),
              prizeName: prizeName.trim(),
              note: button.getAttribute('data-note') || '',
              extraWinners: Array.isArray(extraWinners) ? extraWinners : [],
              reason: reason.trim()
            }
          );
          reloadWithFlash(manualWinnerText(lang, 'successCorrection'));
        } catch (error) {
          window.alert(manualWinnerApiError(error && error.message) || manualWinnerText(lang, 'adminActionFailed'));
        }
      });
    });
  }

  installAdminManualWinnerHandlers();

  async function loadOperatorPortalSection(sectionName) {
    if (!isOperatorPortal || !operatorSectionConfigs) return false;
    var config = operatorSectionConfigs[sectionName];
    var section = document.querySelector('[data-portal-section="' + sectionName + '"]');
    if (!section || !config || operatorSectionLoads[sectionName]) return false;
    operatorSectionLoads[sectionName] = true;
    renderState(section, 'loading', config);
    if (sectionName === 'financials') setOperatorAuditState('loading');
    try {
      var data = await apiRequest(config.url, 'GET');
      var rawItems = data && typeof data === 'object' ? data[config.collection] : null;
      var items = isEmptyResponseValue(rawItems) ? [] : rawItems;
      if (!Array.isArray(items)) {
        throw new Error('The server returned an invalid ' + config.collection + ' list.');
      }
      if (config.onLoad) config.onLoad(data, items);
      var empty = isEmptyResponseValue(items) || (config.isEmpty && config.isEmpty(items));
      renderState(section, empty ? 'empty' : 'ready', config);
      if (sectionName === 'financials') {
        section.querySelectorAll('[data-export-csv]').forEach(function (button) {
          button.disabled = Boolean(empty);
        });
      }
      return true;
    } catch (error) {
      if (sectionName === 'financials') {
        setOperatorAuditState('error', error && error.message ? error.message : auditText(boot.lang, 'auditLoadFailed'));
      }
      renderState(section, 'error', Object.assign({}, config, {
        errorText: error && error.message ? error.message : String(error),
      }));
      return false;
    } finally {
      operatorSectionLoads[sectionName] = false;
    }
  }

  if (isOperatorPortal) {
    document.querySelectorAll('[data-operator-section-retry]').forEach(function (button) {
      button.addEventListener('click', function () {
        loadOperatorPortalSection(button.getAttribute('data-operator-section-retry'));
      });
    });
    document.querySelectorAll('[data-operator-section-action]').forEach(function (button) {
      button.addEventListener('click', function () {
        var section = button.closest('[data-portal-section]');
        var sectionName = section ? section.getAttribute('data-portal-section') : '';
        if (sectionName === 'members' || sectionName === 'draw') {
          var createLotteryButton = document.getElementById('open-create-lottery-btn');
          if (createLotteryButton) createLotteryButton.click();
          else openModal('create-lottery-modal');
        } else if (sectionName === 'orders') {
          var offlineBookingButton = document.getElementById('open-offline-booking-btn');
          if (offlineBookingButton) offlineBookingButton.click();
        } else if (sectionName === 'notifications') {
          var notificationSection = document.querySelector('[data-portal-section="notifications"]');
          renderState(notificationSection, 'ready', operatorSectionConfigs.notifications);
          var form = document.getElementById('admin-notification-form');
          var title = document.getElementById('notification-title');
          if (form) form.scrollIntoView({ behavior: 'smooth', block: 'center' });
          if (title) title.focus();
        } else if (sectionName === 'financials' || sectionName === 'prizes' || sectionName === 'results') {
          var createButton = document.getElementById('open-create-lottery-btn');
          if (createButton) createButton.click();
          else openModal('create-lottery-modal');
        }
      });
    });
    activateSection(activeSection, 'replace');
  }
  initializeTableScrollAffordances();
})();
