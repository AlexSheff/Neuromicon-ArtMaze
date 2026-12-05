export type Locale = 'en' | 'ru';

export interface I18nEntry {
  en: string;
  ru: string;
  /** Required by EXPERIENCE_PROTOCOL.md §2.7: justification why space/light/sound alone cannot convey this */
  justification: string;
}

/**
 * Authoritative RU/EN string dictionary (EXPERIENCE_PROTOCOL.md §2.7).
 * Onboarding uses <= 3 strings in the first 2 minutes, each <= 12 words, preferring glyphs.
 */
export const I18N_STRINGS: Record<string, I18nEntry> = {
  // Entry Screen (§2.1)
  'entry.title': {
    en: 'NEUROMICON ARTMAZE',
    ru: 'NEUROMICON ARTMAZE',
    justification: 'Identifies the work on the minimal pre-world HTML entry gate (§2.1.1).',
  },
  'entry.enter': {
    en: 'Enter',
    ru: 'Войти',
    justification: 'Required browser user-gesture button to unlock WebAudio context (§2.1.1).',
  },
  'entry.vr': {
    en: 'VR',
    ru: 'VR',
    justification: 'Required browser user-gesture button to start WebXR immersive-vr session (§2.1.1).',
  },

  // Onboarding Beat Sheet (§2.2 & §2.7: <= 3 strings, <= 12 words, mythic tone)
  'onboarding.glyph.interact': {
    en: '◈',
    ru: '◈',
    justification: 'Single non-verbal glyph confirming interactive focus at LEARN_INTERACT (§2.2).',
  },
  'onboarding.hint.engraving': {
    en: 'Choose the way.',
    ru: 'Выбери путь.',
    justification: 'Rung 3 hint-ladder engraved stone inscription after 45s of inactivity (§2.6, §2.7).',
  },
  'onboarding.commit.memory': {
    en: 'It remembers you.',
    ru: 'Оно помнит тебя.',
    justification: 'Confirms persistent path commitment when entering the chosen branch (§2.7).',
  },

  // Audio Accessibility Captions (§2.8)
  'caption.drone_swell': {
    en: '[Harmonic music resonates through the cosmic atrium; celestial shimmer above]',
    ru: '[Гармоническая музыка наполняет космический атриум; вверху мерцает свет]',
    justification: 'Deaf/hard-of-hearing accessibility caption for vertical acoustic cues (§2.8).',
  },
  'caption.pedestal_hum': {
    en: '[The central stone monolith responds with a warm harmonic chord]',
    ru: '[Центральный каменный монолит отзывается тёплым гармоническим аккордом]',
    justification: 'Accessibility caption for spatial interaction cue (§2.8).',
  },
  'caption.atrium_reveal': {
    en: '[Stone vaults part; looking up brightens the chord, looking down deepens the bass]',
    ru: '[Своды раскрываются: взгляд вверх осветляет звук, взгляд вниз углубляет бас]',
    justification: 'Accessibility caption for head-pitch audio crossfade (§2.2, §2.8).',
  },
  'caption.lift_hold': {
    en: '[Platform resonance rising — 3 seconds to commit]',
    ru: '[Резонанс платформы нарастает — 3 секунды до перехода]',
    justification: 'Accessibility caption for reversible 3s platform hold (§2.2, §2.8).',
  },

  // Contextual Discovery Glyphs & Codex Entries (§2.5)
  'codex.title': {
    en: 'CODEX · JOURNAL OF DISCOVERIES',
    ru: 'КОДЕКС · ЖУРНАЛ ОТКРЫТИЙ',
    justification: 'Titles the player-opened discovery journal replacing the old Rules overlay (§2.5).',
  },
  'codex.entry.threshold': {
    en: 'The Threshold splits vertically: Ascent embodies form; Descent explores the unseen.',
    ru: 'Порог разделён по вертикали: Восхождение воплощает форму, Нисхождение исследует сокрытое.',
    justification: 'Recorded in Codex after the player discovers both vertical paths (§2.5).',
  },
  'codex.entry.comfort_standing': {
    en: 'Posture attuned: Standing scale.',
    ru: 'Положение настроено: В полный рост.',
    justification: 'Confirms diegetic posture calibration in Codex (§2.4).',
  },
  'codex.entry.comfort_seated': {
    en: 'Posture attuned: Seated scale.',
    ru: 'Положение настроено: Сидячий режим.',
    justification: 'Confirms diegetic posture calibration in Codex (§2.4).',
  },
  'codex.entry.smooth_unlocked': {
    en: 'Locomotion attuned: Smooth glide unlocked after five threshold steps.',
    ru: 'Движение настроено: Плавный шаг открыт после пяти перемещений.',
    justification: 'Logs unlock of smooth movement switch after 5 teleports (§2.4).',
  },
  'codex.entry.rabbit_hole': {
    en: 'An object absent from the room endured inside the mirror, opening an unmarked threshold.',
    ru: 'Объект, отсутствующий в зале, сохранился в отражении зеркала и открыл незримый порог.',
    justification: 'Records discovery of a rule-violation Rabbit Hole in the Codex (§2.5).',
  },
  'codex.entry.void_fallback': {
    en: 'Where a room is not yet woven, the Void receives the traveler and offers a way back.',
    ru: 'Там, где комната ещё не соткана, Пустота принимает путника и хранит путь назад.',
    justification: 'Explains diegetic Void fallback when entering an unbuilt/timed-out node (§7.2).',
  },

  // Minimal Navigation, Sectors, Gallery, Focus Mode & Journal (RU/EN)
  'nav.nexus': {
    en: 'Threshold',
    ru: 'Порог',
    justification: 'Top-bar location label returning to the starting Threshold.',
  },
  'nav.gallery': {
    en: '3D Gallery',
    ru: '3D Галерея',
    justification: 'Switch into walkable 3D Exhibition Rotunda showcasing all 25 artworks.',
  },
  'nav.map': {
    en: 'Collection Map',
    ru: 'Карта узлов',
    justification: 'Opens interactive 25-node labyrinth topology map.',
  },
  'nav.journal': {
    en: 'Journal',
    ru: 'Дневник',
    justification: 'Opens the player Discovery Journal & Codex.',
  },
  'nav.music': {
    en: 'Soundtracks',
    ru: 'Музыка',
    justification: 'Opens music & 22-track album player.',
  },
  'nav.menu': {
    en: 'Menu',
    ru: 'Меню',
    justification: 'Opens pause, audio mixer, and comfort controls.',
  },
  'nav.resume': {
    en: 'Resume',
    ru: 'Продолжить',
    justification: 'Closes pause overlay and resumes world clock.',
  },
  'nav.back_sector': {
    en: 'Return to Sector',
    ru: 'Назад в сектор',
    justification: 'Exits current room back to its Sector Hall.',
  },
  'nav.back_world': {
    en: 'Return to 3D',
    ru: 'Вернуться в 3D',
    justification: 'Closes modal overlay back to 3D exploration.',
  },
  'entry.subtitle': {
    en: '25 spatial chambers, uncropped paintings, original music, and the 1,149-node labyrinth.',
    ru: '25 залов, оригинальные картины, музыка и лабиринт из 1149 узлов.',
    justification: 'Concise subtitle on entry gate explaining the experience.',
  },
  'entry.enter_world': {
    en: 'Enter 3D World',
    ru: 'Войти в 3D мир',
    justification: 'Primary action button on Entry Gate.',
  },
  'entry.enter_gallery': {
    en: 'Enter 3D Gallery',
    ru: 'Войти в 3D галерею',
    justification: 'Direct entry into the 3D Exhibition Gallery.',
  },
  'entry.watch_intro': {
    en: 'Watch Intro Film',
    ru: 'Смотреть вступление',
    justification: 'Opens Intro 00 film preview from Entry Gate.',
  },
  'focus.artwork_audio': {
    en: 'Artwork & Track',
    ru: 'Картина и звук',
    justification: 'Toggles Focus Mode artwork + synchronized MP3 presentation.',
  },
  'focus.youtube_film': {
    en: 'YouTube Film',
    ru: 'Видео YouTube',
    justification: 'Toggles embedded YouTube film inside Focus Mode.',
  },
  'focus.enter_chamber': {
    en: 'Enter 3D Chamber',
    ru: 'Войти в зал',
    justification: 'Teleports directly into the inspected 3D room.',
  },
  'focus.tab_quest': {
    en: 'Question & Reflection',
    ru: 'Вопрос и ответ',
    justification: 'Focus Mode reflection tab.',
  },
  'focus.tab_essay': {
    en: 'Full Essay',
    ru: 'Полный текст',
    justification: 'Focus Mode unabridged essay tab.',
  },
  'focus.tab_sound': {
    en: 'Sound & Links',
    ru: 'Звук и ссылки',
    justification: 'Focus Mode audio & official streaming links tab.',
  },
  'journal.visited': {
    en: 'Chambers Visited',
    ru: 'Посещено залов',
    justification: 'Discovery Journal metric label.',
  },
  'journal.artworks': {
    en: 'Artworks Viewed',
    ru: 'Изучено картин',
    justification: 'Discovery Journal metric label.',
  },
  'journal.tracks': {
    en: 'Tracks Heard',
    ru: 'Прослушано треков',
    justification: 'Discovery Journal metric label.',
  },
  'journal.objects': {
    en: 'Relics & Anomalies',
    ru: 'Артефакты и тайны',
    justification: 'Discovery Journal metric label.',
  },
  'journal.quests': {
    en: 'Quests Solved',
    ru: 'Завершено квестов',
    justification: 'Discovery Journal metric label.',
  },
  'mobile.interact': {
    en: 'Interact',
    ru: 'Действие',
    justification: 'Touch-screen interact button equivalent to click/VR trigger.',
  },
  'nav.worlds': {
    en: 'Musical Worlds',
    ru: 'Музыкальные миры',
    justification: 'Identifies the standalone musical worlds portal arc in the universe hub.',
  },
  'nav.watch_in_game': {
    en: 'Play Video',
    ru: 'Смотреть видео',
    justification: 'Opens the in-game embedded video player for any world or track.',
  },
  'worlds.back_universe': {
    en: 'Return to Universe Hub',
    ru: 'Вернуться в центр',
    justification: 'Returns player from a standalone musical world back to Threshold.',
  },
  'nav.albums': {
    en: 'Channel Albums',
    ru: 'Альбомы канала',
    justification: 'Identifies the 14 walkable @Neuromicon channel album halls.',
  },
  'nav.search_tracks': {
    en: 'Filter 221 tracks...',
    ru: 'Поиск по 221 треку...',
    justification: 'Placeholder for filtering the complete @Neuromicon channel track index.',
  },
  'worlds.back_album': {
    en: 'Return to Album Hall',
    ru: 'Назад в зал альбома',
    justification: 'Returns player from an individual track world to its collection hall.',
  },
  'artplayer.play': {
    en: 'Play in 3D Stage',
    ru: 'Играть на 3D-сцене',
    justification: 'Starts embedded YouTube playback directly inside the 3D monument screen.',
  },
  'artplayer.stop': {
    en: 'Art Cover',
    ru: 'Арт-экран',
    justification: 'Returns the 3D screen from live video back to its ambient art state.',
  },
  'artplayer.focus': {
    en: 'Center View',
    ru: 'Ракурс',
    justification: 'Smoothly aligns the camera in front of the 3D Art-Player.',
  },
  'artplayer.expand': {
    en: 'Tracklist & Notes',
    ru: 'Список и детали',
    justification: 'Opens optional detailed tracklist and essays overlay.',
  },
  'artplayer.open_room': {
    en: '3D Track Room',
    ru: 'В 3D-комнату',
    justification: 'Enters the dedicated 3D world of the active album hall track.',
  },
};

export function t(key: string, locale: Locale = 'ru'): string {
  const entry = I18N_STRINGS[key];
  if (!entry) return '';
  return locale === 'ru' ? entry.ru : entry.en;
}
