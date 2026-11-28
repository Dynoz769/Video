// Languages: English (en) and Bahasa Melayu (ms).
// Usage: t('key', { name: 'Ana' }); elements with data-i18n="key" are filled by applyI18n().
const I18N = (() => {
  const LANGS = ['en', 'ms'];
  const dict = {
    en: {
      tagline: 'Open the game on a TV or laptop. Everyone joins from their phone, and the phone becomes the controller.',
      host_here: '📺 Host on this screen',
      join_code: '📱 Join with a code',
      room: 'Room',
      grab_phone: 'Grab your phone to play',
      scan_or_open: 'Scan the QR code, or open',
      enter_code: 'and enter this code',
      players: 'Players',
      players_count: 'Players ({n}/8)',
      waiting_players: 'Waiting for players to join…',
      leader_picks: '{name} 👑 picks the game from their phone (or click one here)',
      pick_game: 'Pick a game',
      joined_toast: '{name} joined',
      back_menu: '✕ Back to menu',
      reconnecting: 'Reconnecting…',
      needs_players: '{game} needs at least {n} players',
      player_range: '{min}–{max} players',
      room_code: 'Room code',
      your_name: 'Your name',
      nickname: 'Nickname',
      join_game: 'Join game',
      code_len: 'The code has 6 characters.',
      err_not_found: 'Room not found. Check the code on the TV.',
      err_full: 'This room is full.',
      err_busy: 'The server is full right now. Please try again in a few minutes.',
      closed: 'The TV closed this room.',
      leave: 'Leave',
      in_room: '{n} in room',
      you_pick: '👑 You pick the game',
      look_tv: 'Look at the TV',
      leader_picking: '{name} is picking a game…',
      waiting_game: 'Waiting for a game…',
      again: 'Again',
      menu: 'Menu',
      press_again: 'Press "Again" or "Menu" on your phone.',
      you_came: 'You came {place}',
      round_over: 'Round over',
      get_ready: 'Get ready…',
      spectate: 'Watching this round. You join the next one!',
      go: 'GO!',
      tap: 'TAP',
      game_over: 'Game over',
      // Turbo Tap
      tt_intro: 'First to {n} taps wins. Get your thumbs ready!',
      tt_go: 'TAP TAP TAP!',
      tt_results: 'Results! Press "Again" or "Menu" on your phone.',
      tt_pad_go: 'TAP AS FAST AS YOU CAN!',
      tt_finished: 'Finished {place}! 🎉',
      // Steady... GO!
      sg_title: '🎯 Steady… GO!',
      sg_wait_green: 'Wait for GREEN',
      sg_rules: 'Then tap first. Tap early and you sit out the round. {n} rounds.',
      sg_round: 'Round {r} / {n}',
      sg_steady: 'Steady…',
      sg_wins: '{name} wins!',
      sg_nobody: 'Nobody scored',
      sg_final: 'Final',
      sg_pad_intro: 'Wait for green, then tap!',
      sg_pad_go: 'TAP NOW!',
      sg_pad_between: 'Next round coming…',
      sg_pad_early: 'Too early! 🙈 Sit this one out.',
      sg_pad_out: 'Out this round',
      sg_pad_result: 'You came {place} with {score} pts',
      // Meteor Dodge
      md_title: 'Meteor Dodge',
      md_intro: 'Dodge the meteors',
      md_rules: 'Steer with the joystick on your phone. Last one alive wins.',
      md_survived: 'survived',
      md_pad_play: 'Dodge!',
      md_pad_dead: 'Boom! 💥 You were hit.',
      cat_party: '🎉 Party with friends',
      cat_brain: '🧠 Brain games',
      cat_board: '🎲 Board games',
      cat_coop: '🤝 Team up',
      your_turn: 'Your turn!',
      turn_of: "{name}'s turn",
      roll: 'ROLL',
      wins: '{name} wins!',
      waiting_turn: 'Waiting for {name}…',
      seats_full: 'This game is full. You are watching.',
    },
    ms: {
      tagline: 'Buka permainan di TV atau komputer riba. Semua orang menyertai dari telefon, dan telefon menjadi alat kawalan.',
      host_here: '📺 Hos di skrin ini',
      join_code: '📱 Sertai dengan kod',
      room: 'Bilik',
      grab_phone: 'Ambil telefon anda untuk bermain',
      scan_or_open: 'Imbas kod QR, atau buka',
      enter_code: 'dan masukkan kod ini',
      players: 'Pemain',
      players_count: 'Pemain ({n}/8)',
      waiting_players: 'Menunggu pemain menyertai…',
      leader_picks: '{name} 👑 memilih permainan dari telefon mereka (atau klik di sini)',
      pick_game: 'Pilih permainan',
      joined_toast: '{name} telah menyertai',
      back_menu: '✕ Kembali ke menu',
      reconnecting: 'Menyambung semula…',
      needs_players: '{game} memerlukan sekurang-kurangnya {n} pemain',
      player_range: '{min}–{max} pemain',
      room_code: 'Kod bilik',
      your_name: 'Nama anda',
      nickname: 'Nama panggilan',
      join_game: 'Sertai permainan',
      code_len: 'Kod mempunyai 6 aksara.',
      err_not_found: 'Bilik tidak dijumpai. Semak kod di TV.',
      err_full: 'Bilik ini sudah penuh.',
      err_busy: 'Pelayan penuh sekarang. Sila cuba lagi dalam beberapa minit.',
      closed: 'TV telah menutup bilik ini.',
      leave: 'Keluar',
      in_room: '{n} dalam bilik',
      you_pick: '👑 Anda pilih permainan',
      look_tv: 'Lihat ke TV',
      leader_picking: '{name} sedang memilih permainan…',
      waiting_game: 'Menunggu permainan…',
      again: 'Lagi',
      menu: 'Menu',
      press_again: 'Tekan "Lagi" atau "Menu" di telefon anda.',
      you_came: 'Anda di tempat {place}',
      round_over: 'Pusingan tamat',
      get_ready: 'Bersedia…',
      spectate: 'Menonton pusingan ini. Anda sertai pusingan seterusnya!',
      go: 'MULA!',
      tap: 'TEKAN',
      game_over: 'Permainan tamat',
      tt_intro: 'Siapa capai {n} tekanan dahulu menang. Sediakan ibu jari anda!',
      tt_go: 'TEKAN TEKAN TEKAN!',
      tt_results: 'Keputusan! Tekan "Lagi" atau "Menu" di telefon anda.',
      tt_pad_go: 'TEKAN SEPANTAS MUNGKIN!',
      tt_finished: 'Tamat di tempat {place}! 🎉',
      sg_title: '🎯 Sedia… MULA!',
      sg_wait_green: 'Tunggu HIJAU',
      sg_rules: 'Kemudian tekan paling cepat. Tekan terlalu awal dan anda terkeluar pusingan itu. {n} pusingan.',
      sg_round: 'Pusingan {r} / {n}',
      sg_steady: 'Sedia…',
      sg_wins: '{name} menang!',
      sg_nobody: 'Tiada siapa dapat mata',
      sg_final: 'Akhir',
      sg_pad_intro: 'Tunggu hijau, kemudian tekan!',
      sg_pad_go: 'TEKAN SEKARANG!',
      sg_pad_between: 'Pusingan seterusnya akan bermula…',
      sg_pad_early: 'Terlalu awal! 🙈 Anda terkeluar pusingan ini.',
      sg_pad_out: 'Terkeluar pusingan ini',
      sg_pad_result: 'Anda di tempat {place} dengan {score} mata',
      md_title: 'Elak Meteor',
      md_intro: 'Elak meteor',
      md_rules: 'Kawal dengan kayu bedik di telefon anda. Yang terakhir hidup menang.',
      md_survived: 'selamat',
      md_pad_play: 'Elak!',
      md_pad_dead: 'Bum! 💥 Anda terkena.',
      cat_party: '🎉 Parti bersama kawan',
      cat_brain: '🧠 Permainan minda',
      cat_board: '🎲 Permainan papan',
      cat_coop: '🤝 Bekerjasama',
      your_turn: 'Giliran anda!',
      turn_of: 'Giliran {name}',
      roll: 'BALING',
      wins: '{name} menang!',
      waiting_turn: 'Menunggu {name}…',
      seats_full: 'Permainan ini sudah penuh. Anda menonton.',
    },
  };

  function detect() {
    try {
      const saved = localStorage.getItem('sp-lang');
      if (LANGS.includes(saved)) return saved;
    } catch {}
    return (navigator.languages || [navigator.language]).some((l) => /^(ms|zsm)\b/i.test(l || '')) ? 'ms' : 'en';
  }

  let lang = detect();

  return {
    LANGS,
    get lang() {
      return lang;
    },
    set(l) {
      if (!LANGS.includes(l)) return;
      lang = l;
      document.documentElement.lang = l;
      try {
        localStorage.setItem('sp-lang', l);
      } catch {}
      apply();
    },
    t,
    place,
    apply,
    // Games register their own text: I18N.add({ en: {...}, ms: {...} })
    add(extra) {
      for (const l of LANGS) Object.assign(dict[l], extra[l] || {});
    },
  };

  function t(key, vars = {}) {
    const s = dict[lang][key] ?? dict.en[key] ?? key;
    return s.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? vars[k] : `{${k}}`));
  }

  // 1 -> "1st" / "ke-1"
  function place(n) {
    return lang === 'ms' ? `ke-${n}` : n + ({ 1: 'st', 2: 'nd', 3: 'rd' }[n] || 'th');
  }

  function apply(root = document) {
    root.querySelectorAll('[data-i18n]').forEach((el) => (el.textContent = t(el.dataset.i18n)));
    root.querySelectorAll('[data-i18n-ph]').forEach((el) => (el.placeholder = t(el.dataset.i18nPh)));
    root.querySelectorAll('[data-lang]').forEach((el) => el.classList.toggle('on', el.dataset.lang === lang));
  }
})();
const t = I18N.t;
// Pick a field from a {en, ms} object, or return a plain string as-is.
const tr = (v) => (v && typeof v === 'object' ? v[I18N.lang] ?? v.en : v);
document.documentElement.lang = I18N.lang;
document.addEventListener('DOMContentLoaded', () => I18N.apply());
