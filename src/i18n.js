const DICT = {
  sk: {
    pageTitle: 'Caves — 3D prežitie: Jaskyne & Moderný dvor',
    eraPrehistoric: '🪨 Pravek (Jaskyne)',
    eraModern: '🏙️ Moderná doba',
    waterLabel: '💧 Voda',
    foodLabel: '🍖 Jedlo',
    moneyLabel: '💵',
    daysLabel: 'Deň {d}',
    evolveProgress: 'Moderná doba o {left} d.',
    evolveReadyBtn: '⚡ Postúpiť do Modernej doby',
    historyBtn: '📜 História životov',
    loginBtn: '🔑 Prihlásiť sa',
    logoutBtn: 'Odhlásiť',
    chatTitle: 'Chat',
    chatPlaceholder: 'Napíš hráčom na dvore...',
    inventoryTitle: 'Batoh',
    drinkInvBtn: '💧 Vypiť ({n})',
    eatInvBtn: '🍖 Zjesť ({n})',
    carryingCrate: '📦 Nesieš debnu — dones ju na žltú Rampu (+$4)',
    // Onboarding / Login / New Life
    welcomeTitle: 'Vitaj v Caves',
    welcomeSub: 'Vyjdi z jaskyne aspoň raz za 24 h po vodu a za 48 h po jedlo — inak tvoja postava zomrie a príde ti e-mail.',
    emailLabel: 'Tvoj e-mail (na prihlásenie a správy o smrti / záchrane)',
    emailPlaceholder: 'tvoj@email.sk',
    sendCodeBtn: 'Poslať overovací kód',
    codePlaceholder: '6-miestny kód z e-mailu',
    verifyBtn: 'Overiť a vstúpiť',
    codeSentMsg: 'Kód bol odoslaný na {email}. Skontroluj poštu aj priečinok Spam.',
    codeSentDevMsg: 'Dev kód: {code}',
    invalidEmail: 'Zadaj platný e-mail.',
    invalidCode: 'Neplatný alebo expirovaný kód.',
    emailSendFailed: 'Nepodarilo sa odoslať e-mail.',
    newLifeTitle: 'Založ novú postavu',
    newLifeSub: 'Každý nový život začína v jaskyni (🪨 Pravek). Preži 7 dní a odomkni 🏙️ Modernú dobu. Ak v Modernej dobe zomrieš, padáš späť do Praveku!',
    diedBanner: '💀 Tvoja postava „{name}“ zomrela na {cause} po {days} dňoch. Bola navždy zapísaná do Histórie životov.',
    diedFallNote: ' Padol si z Modernej doby späť do Praveku.',
    causeThirst: 'smäd (24 h bez vody)',
    causeHunger: 'hlad (48 h bez jedla)',
    charNameLabel: 'Meno tvojej postavy',
    charNamePlaceholder: 'Napr. Krom, Ondrej II...',
    startLifeBtn: '🔥 Vstúpiť do jaskyne',
    invalidName: 'Zadaj meno (aspoň 2 znaky).',
    // Life History
    historyTitle: '📜 História životov',
    historyEmpty: 'Zatiaľ žiadne ukončené životy. Tvoja prvá postava ešte len píše svoj príbeh!',
    historyCurrent: '🟢 Žije práve teraz: {name} ({era}) · Deň {days}',
    historyRowMeta: '{era} · {days} dní · príčina: {cause}',
    historyFellTag: '⬇️ Pád z Modernej doby',
    // World prompts & actions
    promptOasis: '💧 Oáza — zostáva {count}/{max} porcií',
    promptTree: '🍎 Ovocný strom — zostáva {count}/{max} plodov',
    promptCarcass: '🦴 Zdochlina — zostáva {count}/{max} porcií mäsa',
    promptBarrel: '🛢️ {label} — zostáva {count}/{max} zásob',
    promptEmpty: '⛔ Prázdne! Doplní sa o ~{mins} min.',
    btnDrinkNow: '💧 Napiť sa (24 h)',
    btnEatNow: '🍖 Najesť sa (48 h)',
    btnPackWater: '🎒 Vziať vodu do batohu',
    btnPackFood: '🎒 Vziať jedlo do batohu',
    promptDepot: '📦 Brigáda — Sklad: vezmi debnu a dones ju na Rampu (+$4)',
    btnPickCrate: '📦 Vziať debnu',
    promptDropoff: '🏁 Brigáda — Rampa: odovzdaj debnu za +$4',
    btnDropCrate: '💵 Odovzdať debnu (+$4)',
    promptShop: '🏪 Obchod: Voda $5 · Jedlo $10 (máš ${money})',
    btnBuyWater: '💧 Kúpiť & vypiť ($5)',
    btnBuyFood: '🍖 Kúpiť & zjesť ($10)',
    btnBuyWaterPack: '🎒 Voda do batohu ($5)',
    btnBuyFoodPack: '🎒 Jedlo do batohu ($10)',
    promptDwellingOk: '🏠 {name} (Deň {days}) · v poriadku',
    promptDwellingWarn: '⚠️ {name} potrebuje pomoc! Voda: {w} · Jedlo: {f}',
    promptDwellingOwn: '🏠 Tvoja {dwelling} ({name})',
    dwellingCave: 'jaskyňa',
    dwellingApt: 'izba',
    btnRescueWater: '🫶 Položiť vodu pred vchod',
    btnRescueFood: '🫶 Položiť jedlo pred vchod',
    btnTrade: '🤝 Darovať / Obchodovať',
    // Trade modal
    tradeTitle: '🤝 Darovať / Obchodovať s {name}',
    tradeWaterLabel: 'Voda z batohu (máš {n})',
    tradeFoodLabel: 'Jedlo z batohu (máš {n})',
    tradeMoneyLabel: 'Peniaze (máš ${n})',
    tradeSendBtn: 'Poslať hráčovi',
    // Chat / Feedback
    chatDrank: '💧 Napil si sa! Časovač vody obnovený na 24 h.',
    chatAte: '🍖 Najedol si sa! Časovač jedla obnovený na 48 h.',
    chatPacked: '🎒 Zásoba uložená do batohu (môžeš ňou zachrániť aj kamoša).',
    chatCrateEarned: '💵 Odovzdal si debnu a zarobil +${earned}!',
    chatRescued: '🫶 Položil si {item} pred vchod pre {name}! Prišiel mu aj e-mail.',
    chatWasRescued: '💚 {from} ti položil {item} pred vchod a zachránil ťa!',
    chatTradeSent: '🤝 Poslal si zásoby hráčovi {to}.',
    chatTradeRecv: '🎁 {from} ti poslal zásoby!',
    chatEvolved: '⚡ Gratulujem! Prežil si 7 dní a postúpil si do 🏙️ Modernej doby (+$10)!',
    errResourceEmpty: '⛔ Toto miesto je práve vyčerpané — počkaj na doplnenie alebo skús inde.',
    errInvFull: '🎒 Batoh je plný (max 4 ks).',
    errNoMoney: '💵 Nemáš dosť peňazí — choď na Brigádu alebo pohľadaj v sudoch!',
    errNoItem: '🎒 Nemáš túto zásobu v batohu.',
    controlsHint: 'WASD / Joystick: chôdza · Ťahanie: rozhliadanie · Vyjdi von z jaskyne na dvor!'
  },
  en: {
    pageTitle: 'Caves — 3D Survival: Caves & Modern Courtyard',
    eraPrehistoric: '🪨 Prehistoric (Caves)',
    eraModern: '🏙️ Modern Era',
    waterLabel: '💧 Water',
    foodLabel: '🍖 Food',
    moneyLabel: '💵',
    daysLabel: 'Day {d}',
    evolveProgress: 'Modern era in {left} d',
    evolveReadyBtn: '⚡ Evolve to Modern Era',
    historyBtn: '📜 Life History',
    loginBtn: '🔑 Sign in',
    logoutBtn: 'Sign out',
    chatTitle: 'Chat',
    chatPlaceholder: 'Message players in courtyard...',
    inventoryTitle: 'Backpack',
    drinkInvBtn: '💧 Drink ({n})',
    eatInvBtn: '🍖 Eat ({n})',
    carryingCrate: '📦 Carrying crate — deliver to yellow Drop-off (+$4)',
    welcomeTitle: 'Welcome to Caves',
    welcomeSub: 'Leave your cave at least once every 24h for water and 48h for food — otherwise your character dies and you receive an e-mail.',
    emailLabel: 'Your e-mail (for login & death/rescue alerts)',
    emailPlaceholder: 'you@example.com',
    sendCodeBtn: 'Send verification code',
    codePlaceholder: '6-digit code from e-mail',
    verifyBtn: 'Verify & Enter',
    codeSentMsg: 'Code sent to {email}. Check your inbox and Spam folder.',
    codeSentDevMsg: 'Dev code: {code}',
    invalidEmail: 'Enter a valid e-mail.',
    invalidCode: 'Invalid or expired code.',
    emailSendFailed: 'Failed to send e-mail.',
    newLifeTitle: 'Create a New Character',
    newLifeSub: 'Every new life begins in a cave (🪨 Prehistoric). Survive 7 days to unlock 🏙️ Modern Era. Die in Modern Era and you fall back to Prehistoric!',
    diedBanner: '💀 Your character "{name}" died of {cause} after {days} days. Permanently recorded in Life History.',
    diedFallNote: ' You fell from Modern Era back to Prehistoric.',
    causeThirst: 'thirst (24h without water)',
    causeHunger: 'hunger (48h without food)',
    charNameLabel: 'Character name',
    charNamePlaceholder: 'e.g. Krom, Alex II...',
    startLifeBtn: '🔥 Enter the Cave',
    invalidName: 'Enter a name (at least 2 chars).',
    historyTitle: '📜 Life History',
    historyEmpty: 'No past lives yet. Your first character is still writing their story!',
    historyCurrent: '🟢 Alive now: {name} ({era}) · Day {days}',
    historyRowMeta: '{era} · {days} days · cause: {cause}',
    historyFellTag: '⬇️ Fell from Modern Era',
    promptOasis: '💧 Oasis Spring — {count}/{max} left',
    promptTree: '🍎 Fruit Tree — {count}/{max} fruits left',
    promptCarcass: '🦴 Carcass — {count}/{max} meat left',
    promptBarrel: '🛢️ {label} — {count}/{max} left',
    promptEmpty: '⛔ Empty! Refills in ~{mins} min.',
    btnDrinkNow: '💧 Drink (24h)',
    btnEatNow: '🍖 Eat (48h)',
    btnPackWater: '🎒 Pack water',
    btnPackFood: '🎒 Pack food',
    promptDepot: '📦 Job Depot: pick up a crate and deliver to Drop-off (+$4)',
    btnPickCrate: '📦 Pick up crate',
    promptDropoff: '🏁 Job Drop-off: deliver crate for +$4',
    btnDropCrate: '💵 Deliver crate (+$4)',
    promptShop: '🏪 Shop: Water $5 · Food $10 (you have ${money})',
    btnBuyWater: '💧 Buy & drink ($5)',
    btnBuyFood: '🍖 Buy & eat ($10)',
    btnBuyWaterPack: '🎒 Pack water ($5)',
    btnBuyFoodPack: '🎒 Pack food ($10)',
    promptDwellingOk: '🏠 {name} (Day {days}) · doing fine',
    promptDwellingWarn: '⚠️ {name} needs help! Water: {w} · Food: {f}',
    promptDwellingOwn: '🏠 Your {dwelling} ({name})',
    dwellingCave: 'cave',
    dwellingApt: 'apartment',
    btnRescueWater: '🫶 Leave water at door',
    btnRescueFood: '🫶 Leave food at door',
    btnTrade: '🤝 Gift / Trade',
    tradeTitle: '🤝 Gift / Trade with {name}',
    tradeWaterLabel: 'Water in backpack (have {n})',
    tradeFoodLabel: 'Food in backpack (have {n})',
    tradeMoneyLabel: 'Money (have ${n})',
    tradeSendBtn: 'Send to player',
    chatDrank: '💧 You drank water! 24h timer reset.',
    chatAte: '🍖 You ate food! 48h timer reset.',
    chatPacked: '🎒 Stored in backpack (you can also rescue a friend with it).',
    chatCrateEarned: '💵 Crate delivered! Earned +${earned}.',
    chatRescued: '🫶 Left {item} at {name}\'s door! E-mail alert sent.',
    chatWasRescued: '💚 {from} left {item} at your door and saved you!',
    chatTradeSent: '🤝 Sent supplies to {to}.',
    chatTradeRecv: '🎁 {from} sent you supplies!',
    chatEvolved: '⚡ Congrats! Survived 7 days and evolved to 🏙️ Modern Era (+$10)!',
    errResourceEmpty: '⛔ Depleted! Wait for regeneration or look elsewhere.',
    errInvFull: '🎒 Backpack full (max 4 each).',
    errNoMoney: '💵 Not enough money — do a courtyard job or scavenge barrels!',
    errNoItem: '🎒 You don\'t have that item in your backpack.',
    controlsHint: 'WASD / Joystick: walk · Drag: look · Walk outside your cave into the courtyard!'
  }
};

function detectLang() {
  const langs = Array.isArray(navigator.languages) && navigator.languages.length
    ? navigator.languages
    : [navigator.language || ''];
  for (const l of langs) {
    const low = String(l || '').toLowerCase();
    if (low.startsWith('sk') || low.startsWith('cs')) return 'sk';
    if (low.startsWith('en')) return 'en';
  }
  return 'en';
}

const currentLang = detectLang();
export function getLang() {
  return currentLang;
}

export function t(key, vars = {}) {
  const table = DICT[currentLang] || DICT.en;
  let str = table[key] ?? DICT.en[key] ?? key;
  for (const [k, v] of Object.entries(vars)) {
    str = str.replaceAll(`{${k}}`, String(v));
  }
  return str;
}

export function formatTimeLeft(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  return `${h}h ${String(m).padStart(2, '0')}m`;
}
