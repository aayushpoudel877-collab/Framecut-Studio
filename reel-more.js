// More styles for the Reel Editor. The same fields as in reel-list.js; calm: the animations that fit when the words name nothing to show.
(function (root) {
  const { S, LOOKS } = root.Reel, sh = { light: 'shadow' }, W = '#ffffff';
  LOOKS.push(
    { name: 'Founder gold', about: 'Heavy white capitals with the key word in gold. Light rays and coins behind you. Made for business and money advice.', a: '#f7b733', b: '#ffe9b0', ink: W, card: '#120d05', panel: 'dark', motion: 'cut', calm: ['rays', 'ribbon', 'dust', 'words'],
      grade: 'Moody', strength: 0.65, shade: [0.3, 0.55], zoom: [1, 1.16, 1.05, 1.24], push: 0.35, cuts: ['', 'Beat punch', '', 'Zoom in'], music: 'make-money', max: 3, wide: 17, menu: { behind: 7, card: 11, number: 4 },
      chest: [[S('lead', 'archivo', [0.075, 0.1], W, { up: true, ...sh }), S('key', 'archivo', [0.13, 0.2], ['b', 'a-10'], { up: true, gap: 0.01, light: 'glow', glow: 'a', motion: 'punch' }), S('tail', 'archivo', [0.075, 0.1], W, { up: true, gap: 0.012, ...sh })], [S('all', 'archivo', [0.085, 0.115], W, { up: true, hot: 'a', ...sh })]],
      small: [S('all', 'semibold', [0.055, 0.07], W, sh)], behind: [S('lead', 'semibold', [0.05, 0.065], W, { up: true, ...sh }), S('key', 'anton', [0.22, 0.5], ['b', 'a-14'], { up: true, tall: 1.2, gap: 0.012 })],
      full: { ground: 'gold', lines: [S('lead', 'archivo', [0.08, 0.11], '#2b1b02', { up: true }), S('key', 'anton', [0.22, 0.42], '#1a1001', { up: true, tall: 1.1, gap: 0.012 }), S('tail', 'archivo', [0.08, 0.11], '#2b1b02', { up: true, gap: 0.014 })] },
      roll: { y: 0.68, lines: [S('all', 'archivo', [0.085, 0.12], W, { up: true, ...sh })] }, icon: { kind: 'gold', where: 'above' }, number: { kind: 'behind' }, list: 'card', window: 'glass' },

    { name: 'Magazine', about: 'A thin serif word as large as the picture, set behind you, with small spaced capitals. Fashion and interviews.', a: '#e8d9c5', b: '#c9a27a', ink: W, card: '#15120f', panel: 'plain', motion: 'blur', cushion: 0.5, calm: ['dust', 'beams', 'halo', 'ribbon'],
      grade: 'Faded', strength: 0.55, shade: [0.2, 0.35], zoom: [1, 1.08, 1, 1.14], push: 0.5, cuts: ['', '', 'Blur through', ''], music: 'day-jobs', max: 5, wide: 26, busy: -3, menu: { behind: 5, card: 14, icons: 7 },
      chest: [[S('lead', 'semibold', [0.034, 0.044], W, { up: true, space: 0.5, ...sh, align: 'center' }), S('key', 'editorial', [0.15, 0.24], ['a', W], { gap: 0.012, ...sh, motion: 'rise' }), S('tail', 'semibold', [0.034, 0.044], W, { up: true, space: 0.5, gap: 0.016, ...sh, align: 'center' })], [S('all', 'editorial', [0.075, 0.1], W, sh)]],
      small: [S('all', 'semibold', [0.034, 0.044], W, { up: true, ...sh })], behind: [S('lead', 'semibold', [0.034, 0.044], W, { up: true }), S('key', 'editorial', [0.24, 0.6], [W, 'a'], { gap: 0.01, ...sh, motion: 'rise' })],
      full: { ground: 'white', lines: [S('lead', 'semibold', [0.04, 0.052], '#2a2420', { up: true }), S('key', 'editorial', [0.2, 0.42], '#15110e', { gap: 0.012, motion: 'rise' }), S('tail', 'semibold', [0.04, 0.052], '#2a2420', { up: true, gap: 0.02 })] },
      roll: { y: 0.7, lines: [S('all', 'editorial', [0.09, 0.13], W, sh)] }, icon: { kind: 'line', where: 'above' }, number: { kind: 'behind' }, list: 'lines', window: 'print' },

    { name: 'Neon cyber', about: 'Cyan and pink light, digital rings and streams of code. For tech, gaming and AI topics.', a: '#19e3ff', b: '#ff3ea5', ink: W, card: '#070a1a', panel: 'neon', motion: 'blur', turn: 'swap', calm: ['tech', 'wave', 'energy', 'code'],
      grade: 'Cool blue', strength: 0.75, shade: [0.35, 0.5], zoom: [1, 1.15, 1.05, 1.25], push: 0.4, cuts: ['', 'Glitch', '', 'Zoom in'], music: 'night-life', max: 3, wide: 17, menu: { behind: 6, card: 10 },
      chest: [[S('lead', 'semibold', [0.05, 0.066], W, { up: true, ...sh }), S('key', 'archivo', [0.13, 0.19], ['a+40', 'a'], { up: true, gap: 0.012, light: 'glow', glow: 'a' }), S('tail', 'semibold', [0.05, 0.066], ['b', 'b'], { up: true, gap: 0.016, light: 'glow', glow: 'b' })]],
      small: [S('all', 'semibold', [0.05, 0.064], W, { up: true, light: 'glow', glow: 'a' })], behind: [S('lead', 'semibold', [0.04, 0.054], 'b', { up: true, light: 'glow', glow: 'b' }), S('key', 'league', [0.22, 0.5], ['a+45', 'a'], { up: true, tall: 1.5, gap: 0.018, light: 'glow', glow: 'a', motion: 'wipe' })],
      full: { ground: 'grid', lines: [S('lead', 'semibold', [0.055, 0.075], W, { up: true }), S('key', 'archivo', [0.15, 0.26], ['a+45', 'a'], { up: true, gap: 0.02, light: 'glow', glow: 'a' }), S('tail', 'semibold', [0.055, 0.075], 'b', { up: true, gap: 0.024 })] },
      roll: { y: 0.6, lines: [S('all', 'archivo', [0.08, 0.11], W, { up: true, light: 'glow', glow: 'a' })] }, icon: { kind: 'glow', where: 'above' }, number: { kind: 'panel' }, list: 'bars', window: 'glass' },

    { name: 'Minimal glass', about: 'Soft white sentences in a frosted pill, lit word by word. Calm, clean and modern.', a: '#8ec5ff', b: '#ffffff', ink: W, card: '#10151c', panel: 'glass', motion: 'rise', cushion: 0.5, calm: ['halo', 'ribbon', 'boxes', 'wave'],
      grade: 'Natural', strength: 0.8, shade: [0.1, 0.3], zoom: [1, 1.1, 1, 1.16], push: 0.4, cuts: ['', '', 'Blur through', ''], music: 'blue-skies', max: 4, wide: 22, always: true, busy: -2, menu: { behind: 9, card: 16, icons: 4 },
      chest: [[S('all', 'poppins', [0.05, 0.066], W, { box: 'card', whole: true, pad: 0.6, padY: 0.42, round: 0.42, dim: 0.75, follow: 'a', hot: '#0b1420', lift: true, space: 0.5 })]],
      behind: [S('lead', 'poppins', [0.045, 0.06], W, sh), S('key', 'poppins', [0.18, 0.4], [W, 'a+20'], { gap: 0.006, ...sh, motion: 'rise' })],
      full: { ground: 'orb', lines: [S('lead', 'poppins', [0.065, 0.09], W), S('key', 'poppins', [0.14, 0.25], [W, 'a'], { gap: 0.008 }), S('tail', 'poppins', [0.065, 0.09], W, { gap: 0.014 })] },
      icon: { kind: 'glass', where: 'card' }, number: { kind: 'panel' }, list: 'card', window: 'glass' },

    { name: 'Red punch', about: 'Huge slanted capitals in white and red that hit on every cut. Sport, gym and hard truths.', a: '#ff2d2d', b: '#ffffff', ink: W, card: '#0c0506', panel: 'dark', motion: 'pop', edge: true, calm: ['speed', 'energy', 'rays', 'beams'],
      grade: 'Bleach bypass', strength: 0.7, shade: [0.35, 0.5], zoom: [1, 1.24, 1.1, 1.34], push: 0.4, cuts: ['Beat punch', '', 'Shake', ''], music: 'shadow-self', max: 2, wide: 14, word: 'hit', menu: { behind: 5, card: 9 },
      chest: [[S('first', 'sprint', [0.14, 0.21], W, { up: true, ...sh }), S('second', 'sprint', [0.14, 0.21], ['a+15', 'a-10'], { up: true, gap: 0.008, ...sh })], [S('all', 'sprint', [0.13, 0.19], W, { up: true, box: 'a', whole: true, pad: 0.35, padY: 0.2, round: 0 })]],
      behind: [S('lead', 'sprint', [0.08, 0.11], W, { up: true, ...sh }), S('key', 'sprint', [0.24, 0.54], ['a+12', 'a-18'], { up: true, tall: 1.2, gap: 0.006 })],
      full: { ground: 'stripes', lines: [S('lead', 'sprint', [0.1, 0.15], W, { up: true }), S('key', 'sprint', [0.22, 0.42], W, { up: true, gap: 0.01, motion: 'punch' }), S('tail', 'sprint', [0.1, 0.15], W, { up: true, gap: 0.012 })] },
      roll: { y: 0.68, lines: [S('all', 'sprint', [0.12, 0.18], W, { up: true, ...sh })] }, icon: { kind: 'solid', where: 'above' }, number: { kind: 'big' }, list: 'bars', window: 'plain' },

    { name: 'Podcast night', about: 'Plain bold captions with a lit word, a sound ring behind the head and slow camera moves. For long talks.', a: '#ff9f43', b: '#ffd8a8', ink: W, card: '#17110d', panel: 'dark', motion: 'cut', calm: ['sound', 'dust', 'halo', 'words'],
      grade: 'Golden hour', strength: 0.6, shade: [0.2, 0.5], zoom: [1, 1.12, 1, 1.2], push: 0.5, cuts: ['', '', 'Dip to black', ''], music: 'strange-brew', max: 4, wide: 20, always: true, busy: -3, menu: { behind: 9, card: 15, icons: 5 },
      chest: [[S('all', 'poppins', [0.068, 0.09], W, { ...sh, hot: 'a', dim: 0.7 })]],
      behind: [S('lead', 'poppins', [0.05, 0.07], W, sh), S('key', 'anton', [0.2, 0.44], ['b', 'a'], { up: true, gap: 0.01, ...sh })],
      full: { ground: 'orb', lines: [S('lead', 'poppins', [0.07, 0.095], W), S('key', 'anton', [0.18, 0.34], ['b', 'a'], { up: true, gap: 0.014 }), S('tail', 'poppins', [0.07, 0.095], W, { gap: 0.018 })] },
      icon: { kind: 'glass', where: 'beside' }, number: { kind: 'gauge', full: true }, list: 'rings', window: 'plain' },

    { name: 'Study board', about: 'Marker words on clean labels, with pages, clocks and light bulbs. For lessons, exams and tips.', a: '#2f6bff', b: '#ffb703', ink: '#14203c', card: '#ffffff', c: '#ff5d5d', panel: 'tile', motion: 'pop', clean: true, cards: 'chest', calm: ['icons', 'pages', 'rays', 'ribbon'],
      grade: 'Bright and airy', strength: 0.6, shade: [0, 0.2], zoom: [1, 1.12, 1.05, 1.18], push: 0.3, cuts: ['', '', 'Slide left', ''], music: 'happy-dance', max: 3, wide: 18, word: 'pop', menu: { behind: 8, card: 13, icons: 3.5 },
      chest: [[S('all', 'poppins', [0.075, 0.1], '#14203c', { box: W, whole: true, pad: 0.5, padY: 0.32, round: 0.25 })], [S('lead', 'poppins', [0.065, 0.085], '#14203c', { box: W, whole: true, pad: 0.5, padY: 0.3, round: 0.25 }), S('key', 'poppins', [0.1, 0.145], W, { box: 'a', whole: true, pad: 0.4, padY: 0.26, round: 0.2, gap: 0.012 })], [S('lead', 'kalam', [0.085, 0.11], W, { light: 'outline', glow: 'a' }), S('key', 'poppins', [0.12, 0.17], 'b', { light: 'outline', glow: '#14203c', gap: 0 })]],
      small: [S('all', 'poppins', [0.055, 0.07], '#14203c', { box: W, whole: true, pad: 0.5, padY: 0.3, round: 0.3 })], behind: [S('lead', 'kalam', [0.08, 0.11], W, { light: 'outline', glow: 'a' }), S('key', 'poppins', [0.2, 0.42], 'a', { light: 'outline', glow: W, gap: 0 })],
      full: { ground: 'sky', lines: [S('lead', 'kalam', [0.1, 0.13], W, sh), S('key', 'poppins', [0.15, 0.27], W, { gap: 0, ...sh }), S('tail', 'kalam', [0.1, 0.13], W, { gap: 0.01, ...sh })] },
      roll: { y: 0.66, lines: [S('all', 'poppins', [0.08, 0.11], '#14203c', { box: W, whole: true, pad: 0.5, padY: 0.32, round: 0.25 })] }, icon: { kind: 'card', where: 'above' }, number: { kind: 'big' }, list: 'pills', window: 'print' },

    { name: 'Luxury serif', about: 'Champagne italic words with a slow light, gold dust and silk behind you. Property, weddings and brands.', a: '#d9b36c', b: '#f7ecd4', ink: '#fbf6ea', card: '#0f0c08', panel: 'soft', motion: 'rise', cushion: 0.6, calm: ['ribbon', 'dust', 'halo', 'beams'],
      grade: 'Golden hour', strength: 0.55, shade: [0.2, 0.45], zoom: [1, 1.08, 1, 1.12], push: 0.55, cuts: ['', 'Warm light leak', '', 'Blur through'], music: 'strange-brew', max: 4, wide: 20, busy: -3, menu: { behind: 6, card: 12, icons: 7 },
      chest: [[S('lead', 'serif', [0.065, 0.085], 'ink', sh), S('key', 'serifit', [0.14, 0.22], ['b', 'a'], { gap: -0.01, ...sh }), S('tail', 'serif', [0.065, 0.085], 'ink', { gap: -0.004, ...sh })], [S('lead', 'serif', [0.065, 0.085], 'ink', sh), S('key', 'dafoe', [0.15, 0.22], ['b', 'a'], { gap: -0.01, ...sh })]],
      small: [S('all', 'serif', [0.055, 0.07], 'ink', sh)], behind: [S('lead', 'serif', [0.055, 0.075], 'ink', sh), S('key', 'serifit', [0.22, 0.56], ['b', 'a-8'], { gap: -0.01, ...sh })],
      full: { ground: 'gold', lines: [S('lead', 'serif', [0.075, 0.1], '#3a2a0c'), S('key', 'serifit', [0.18, 0.34], '#2b1d05', { gap: -0.01 }), S('tail', 'serif', [0.075, 0.1], '#3a2a0c', { gap: 0 })] },
      roll: { y: 0.7, lines: [S('all', 'serifit', [0.1, 0.15], ['b', 'a'], sh)] }, icon: { kind: 'gold', where: 'above' }, number: { kind: 'behind' }, list: 'lines', window: 'print' },

    { name: 'Street poster', about: 'Rough condensed capitals on tape, torn paper cuts and black and yellow panels. Loud and handmade.', a: '#ffe600', b: '#ff4b2b', ink: '#111111', card: '#111111', panel: 'plain', motion: 'pop', calm: ['speed', 'rays', 'words', 'energy'],
      grade: 'Bleach bypass', strength: 0.55, shade: [0.15, 0.35], zoom: [1, 1.22, 1.08, 1.3], push: 0.25, cuts: ['Torn paper', '', 'Beat punch', ''], music: 'make-funk', max: 3, wide: 16, line: true, menu: { behind: 6, card: 10 },
      chest: [[S('all', 'league', [0.13, 0.18], '#111111', { up: true, tall: 1.15, box: 'a', whole: true, pad: 0.28, padY: 0.2, round: 0, tilt: -2 })], [S('first', 'league', [0.13, 0.18], '#111111', { up: true, tall: 1.15, box: 'a', whole: true, pad: 0.28, padY: 0.2, round: 0, tilt: -2 }), S('second', 'league', [0.13, 0.18], W, { up: true, tall: 1.15, box: '#111111', whole: true, pad: 0.28, padY: 0.2, round: 0, gap: 0.014, tilt: 1.5 })]],
      small: [S('all', 'league', [0.075, 0.095], W, { up: true, box: '#111111', whole: true, pad: 0.35, padY: 0.25, round: 0 })], behind: [S('lead', 'league', [0.09, 0.12], W, { up: true, box: '#111111', whole: true, pad: 0.3, padY: 0.2, round: 0 }), S('key', 'league', [0.26, 0.56], ['a', 'a'], { up: true, tall: 1.45, gap: 0.016 })],
      full: { ground: 'paper', lines: [S('lead', 'league', [0.12, 0.17], '#111111', { up: true }), S('key', 'league', [0.26, 0.5], '#111111', { up: true, tall: 1.35, gap: 0.014 }), S('tail', 'league', [0.12, 0.17], '#111111', { up: true, gap: 0.02 })] },
      roll: { y: 0.68, lines: [S('all', 'league', [0.12, 0.17], '#111111', { up: true, box: 'a', whole: true, pad: 0.28, padY: 0.2, round: 0 })] }, icon: { kind: 'sticker', where: 'above' }, number: { kind: 'big' }, list: 'bars', window: 'retro' },

    { name: 'Ocean calm', about: 'Rounded white words with a blue key word, waves of light and glass cubes. Health, travel and wellbeing.', a: '#37b6c9', b: '#bdf3ff', ink: W, card: '#062a33', panel: 'soft', motion: 'rise', cushion: 0.55, calm: ['wave', 'boxes', 'dust', 'halo'],
      grade: 'Teal and orange', strength: 0.45, shade: [0.1, 0.4], zoom: [1, 1.1, 1.04, 1.14], push: 0.45, cuts: ['', '', 'Liquid', ''], music: 'blue-skies', max: 3, wide: 18, busy: -2, menu: { behind: 8, card: 13 },
      chest: [[S('lead', 'baloo', [0.075, 0.1], W, sh), S('key', 'baloo', [0.13, 0.19], ['b', 'a+10'], { gap: 0, ...sh }), S('tail', 'baloo', [0.075, 0.1], W, { gap: 0.004, ...sh })]],
      small: [S('all', 'baloo', [0.065, 0.085], W, sh)], behind: [S('lead', 'baloo', [0.07, 0.095], W, sh), S('key', 'baloo', [0.22, 0.48], ['b', 'a'], { gap: 0, ...sh })],
      full: { ground: 'orb', lines: [S('lead', 'baloo', [0.08, 0.11], W), S('key', 'baloo', [0.18, 0.32], W, { gap: 0, ...sh }), S('tail', 'baloo', [0.08, 0.11], W, { gap: 0.006 })] },
      icon: { kind: 'solid', where: 'above' }, number: { kind: 'orb', full: true }, list: 'hub', window: 'glass' },

    { name: 'Newsroom', about: 'Straight labels in red and white, like a news screen, with a map, a globe and alerts. For updates and facts.', a: '#d71920', b: '#1b2a49', ink: W, card: '#0d1626', panel: 'dark', motion: 'wipe', calm: ['globe', 'wave', 'shield', 'beams'],
      grade: 'Natural', strength: 0.9, shade: [0.1, 0.4], zoom: [1, 1.1, 1, 1.16], push: 0.3, cuts: ['', 'Slide left', '', 'Whip left'], music: 'tension', max: 4, wide: 20, menu: { behind: 10, card: 12, top: 5, number: 4 },
      chest: [[S('lead', 'semibold', [0.055, 0.072], '#101828', { box: W, whole: true, pad: 0.45, padY: 0.32, round: 0, align: 'left' }), S('key', 'archivo', [0.1, 0.14], W, { up: true, box: 'a', whole: true, pad: 0.3, padY: 0.22, round: 0, gap: 0 }), S('tail', 'semibold', [0.055, 0.072], '#101828', { box: W, whole: true, pad: 0.45, padY: 0.32, round: 0, gap: 0, align: 'left' })], [S('all', 'semibold', [0.065, 0.085], W, { box: 'b', whole: true, pad: 0.45, padY: 0.34, round: 0 })]],
      small: [S('all', 'semibold', [0.05, 0.064], '#101828', { box: W, whole: true, pad: 0.45, padY: 0.3, round: 0 })], behind: [S('lead', 'semibold', [0.05, 0.066], W, { up: true, box: 'a', whole: true, pad: 0.4, padY: 0.28, round: 0 }), S('key', 'archivo', [0.2, 0.42], W, { up: true, gap: 0.02, ...sh })],
      full: { ground: 'stripes', lines: [S('lead', 'semibold', [0.07, 0.095], W, { up: true }), S('key', 'archivo', [0.16, 0.28], W, { up: true, gap: 0.014 }), S('tail', 'semibold', [0.07, 0.095], W, { gap: 0.02 })] },
      roll: { y: 0.74, lines: [S('all', 'semibold', [0.065, 0.085], W, { box: 'a', whole: true, pad: 0.45, padY: 0.34, round: 0 })] }, icon: { kind: 'solid', where: 'above' }, number: { kind: 'panel' }, list: 'bars', window: 'plain' },

    { name: 'Sunset fade', about: 'Bold round words that fade from pink to orange, warm light and hearts. Lifestyle, beauty and vlogs.', a: '#ff4f8b', b: '#ffb347', ink: W, card: '#2a0f1c', panel: 'soft', motion: 'pop', edge: true, calm: ['ribbon', 'dust', 'halo', 'rays'],
      grade: 'Sunset', strength: 0.55, shade: [0.1, 0.4], zoom: [1, 1.14, 1.05, 1.2], push: 0.35, cuts: ['', 'Pink light leak', '', 'Zoom in'], music: 'windows-down', max: 3, wide: 17, word: 'pop', menu: { behind: 7, card: 12 },
      chest: [[S('lead', 'poppins', [0.075, 0.1], W, sh), S('key', 'poppins', [0.14, 0.21], ['a', 'b'], { across: true, gap: -0.004, ...sh }), S('tail', 'poppins', [0.075, 0.1], W, { gap: 0.002, ...sh })], [S('lead', 'pacifico', [0.09, 0.12], W, sh), S('key', 'poppins', [0.14, 0.2], ['b', 'a'], { across: true, gap: -0.012, ...sh })]],
      small: [S('all', 'poppins', [0.06, 0.08], W, sh)], behind: [S('lead', 'pacifico', [0.085, 0.12], W, sh), S('key', 'poppins', [0.22, 0.48], ['a', 'b'], { across: true, gap: -0.01 })],
      full: { ground: 'sun', lines: [S('lead', 'pacifico', [0.1, 0.14], W), S('key', 'poppins', [0.17, 0.3], W, { gap: -0.004, ...sh }), S('tail', 'pacifico', [0.1, 0.14], W, { gap: 0.004 })] },
      icon: { kind: 'app', where: 'head', more: ['heart', 'star', 'sparkles'] }, number: { kind: 'behind' }, list: 'arc', window: 'phone' },

    { name: 'Mono cinema', about: 'Black and white pictures with small typed words and one tall title. Slow, dark and serious.', a: '#ffffff', b: '#ff3b30', ink: W, card: '#050505', panel: 'plain', motion: 'wipe', cushion: 0.7, calm: ['beams', 'dust', 'speed', 'wave'],
      grade: 'Black and white', strength: 1, shade: [0.4, 0.55], zoom: [1, 1.1, 1, 1.18], push: 0.6, cuts: ['', 'Dip to black', '', ''], music: 'tension', max: 4, wide: 24, busy: -2, menu: { behind: 6, card: 12, icons: 8 },
      chest: [[S('all', 'typewriter', [0.05, 0.066], W, { low: true, ...sh })], [S('lead', 'typewriter', [0.045, 0.058], W, { low: true, ...sh }), S('key', 'bebas', [0.16, 0.25], W, { up: true, tall: 1.2, gap: 0.012, ...sh }), S('tail', 'typewriter', [0.045, 0.058], 'b', { low: true, gap: 0.016, ...sh })]],
      small: [S('all', 'typewriter', [0.045, 0.058], W, { low: true, ...sh })], behind: [S('lead', 'typewriter', [0.042, 0.055], 'b', { low: true }), S('key', 'bebas', [0.24, 0.54], W, { up: true, tall: 1.6, gap: 0.018 })],
      full: { ground: 'white', lines: [S('lead', 'typewriter', [0.055, 0.07], '#111111', { low: true }), S('key', 'bebas', [0.24, 0.46], '#0a0a0a', { up: true, tall: 1.4, gap: 0.018 }), S('tail', 'typewriter', [0.055, 0.07], '#c01b12', { low: true, gap: 0.026 })] },
      icon: { kind: 'line', where: 'above' }, number: { kind: 'behind' }, list: 'lines', window: 'plain' },

    { name: 'Fresh green', about: 'Rounded labels in lime and forest green with coins, charts and shields. Saving, farming and health.', a: '#22b45a', b: '#d9ff5b', ink: '#0c2b19', card: '#0b2616', panel: 'soft', motion: 'pop', calm: ['ribbon', 'boxes', 'icons', 'wave'],
      grade: 'Vivid', strength: 0.45, shade: [0, 0.35], zoom: [1, 1.12, 1.05, 1.2], push: 0.3, cuts: ['', '', 'Circle', ''], music: 'happy-dance', max: 3, wide: 17, word: 'pop', menu: { behind: 8, card: 12, number: 4 },
      chest: [[S('all', 'archivo', [0.08, 0.108], '#0c2b19', { box: 'b', whole: true, pad: 0.42, padY: 0.28, round: 0.3 })], [S('lead', 'poppins', [0.07, 0.095], W, sh), S('key', 'archivo', [0.12, 0.17], '#0c2b19', { box: 'b', whole: true, pad: 0.32, padY: 0.2, round: 0.25, gap: 0.01 }), S('tail', 'poppins', [0.07, 0.095], W, { gap: 0.014, ...sh })]],
      small: [S('all', 'poppins', [0.06, 0.078], W, sh)], behind: [S('lead', 'poppins', [0.06, 0.08], W, sh), S('key', 'archivo', [0.2, 0.44], ['b', 'a+25'], { up: true, gap: 0.01, ...sh })],
      full: { ground: 'orb', lines: [S('lead', 'poppins', [0.07, 0.1], W), S('key', 'archivo', [0.16, 0.29], 'b', { up: true, gap: 0.012 }), S('tail', 'poppins', [0.07, 0.1], W, { gap: 0.016 })] },
      icon: { kind: 'solid', where: 'beside' }, number: { kind: 'gauge', full: true }, list: 'rings', window: 'glass' },

    { name: 'Viral white', about: 'The big white outlined caption that every feed knows, one lit word at a time, with animations doing the rest.', a: '#ffe135', b: '#38e07b', ink: W, card: '#101010', panel: 'dark', motion: 'pop', edge: true, turn: 'swap', calm: ['rays', 'energy', 'halo', 'icons'],
      grade: 'Vivid', strength: 0.55, shade: [0.05, 0.25], zoom: [1, 1.2, 1.08, 1.3], push: 0.35, cuts: ['', 'Beat punch', '', 'White flash'], music: 'make-funk', max: 3, wide: 15, word: 'pop', always: true, menu: { behind: 6, card: 10, icons: 3 },
      chest: [[S('all', 'titan', [0.11, 0.15], W, { up: true, light: 'outline', glow: '#000000', hot: 'a' })]],
      behind: [S('lead', 'titan', [0.08, 0.11], W, { up: true, light: 'outline', glow: '#000000' }), S('key', 'titan', [0.22, 0.46], ['a+15', 'a-10'], { up: true, light: 'outline', glow: '#000000', gap: 0 })],
      full: { ground: 'sun', lines: [S('lead', 'titan', [0.1, 0.14], W, { up: true, light: 'outline', glow: '#000000' }), S('key', 'titan', [0.18, 0.32], W, { up: true, light: 'outline', glow: '#000000', gap: 0.004 }), S('tail', 'titan', [0.1, 0.14], W, { up: true, light: 'outline', glow: '#000000', gap: 0.008 })] },
      icon: { kind: 'sticker', where: 'above' }, number: { kind: 'big' }, list: 'pills', window: 'phone' },

    { name: 'Royal violet', about: 'White serif titles with a violet shine, a ring of words round you and glass cards. Coaching and personal brands.', a: '#9b5cff', b: '#ffd6f5', ink: W, card: '#140b26', panel: 'glass', motion: 'rise', cushion: 0.55, calm: ['words', 'halo', 'ribbon', 'wave'],
      grade: 'Cool blue', strength: 0.35, shade: [0.2, 0.45], zoom: [1, 1.12, 1.04, 1.18], push: 0.45, cuts: ['', 'Blur through', '', 'Lens streak'], music: 'night-life', max: 4, wide: 19, menu: { behind: 6, card: 11 },
      chest: [[S('lead', 'poppins', [0.06, 0.08], W, sh), S('key', 'abril', [0.13, 0.2], ['b', 'a+18'], { gap: 0.002, light: 'glow', glow: 'a', wide: 0.4 }), S('tail', 'poppins', [0.06, 0.08], W, { gap: 0.008, ...sh })], [S('lead', 'abril', [0.09, 0.12], W, sh), S('key', 'kaushan', [0.13, 0.19], ['b', 'a+18'], { gap: -0.006, ...sh })]],
      small: [S('all', 'poppins', [0.052, 0.068], W, sh)], behind: [S('lead', 'poppins', [0.05, 0.066], W, sh), S('key', 'abril', [0.22, 0.52], [W, 'a+10'], { gap: 0, ...sh })],
      full: { ground: 'orb', lines: [S('lead', 'poppins', [0.07, 0.095], W), S('key', 'abril', [0.17, 0.32], [W, 'a+25'], { gap: 0.004 }), S('tail', 'poppins', [0.07, 0.095], W, { gap: 0.014 })] },
      icon: { kind: 'glass', where: 'above' }, number: { kind: 'orb', full: true }, list: 'hub', window: 'glass' },
  );

  // Several styles in one reel. The parts change with the sentences and share two colours.
  let n = 0; const mix = (name, about, a, b, ...parts) => LOOKS.splice(n++, 0, root.Reel.blend({ name, about, parts }, { main: a, second: b, colours: [] })); // first in the list
  mix('Creator mix', 'Pill captions, then heavy gold titles, then big outlined words. For everyday talking videos.', '#ff9a2e', '#ffe9b0', 'Orange tech', 'Founder gold', 'Viral white');
  mix('Luxury mix', 'Champagne italics, a thin magazine title and shining serif words. Beauty, fashion and property.', '#d9b36c', '#f7ecd4', 'Luxury serif', 'Magazine', 'Royal violet');
  mix('Tech mix', 'Neon rings, frosted glass and soft glowing words. Apps, AI and gadgets.', '#2fd6ff', '#b9a2ff', 'Neon cyber', 'Minimal glass', 'Purple glow');
  mix('Study mix', 'Clean labels, white-edged words and a news screen. Lessons, exams and studying abroad.', '#2563eb', '#ffb703', 'Study board', 'Navy and sky', 'Newsroom');
  mix('Hype mix', 'Slanted capitals, poster tape and big outlined words. Fast and loud.', '#ff3b2f', '#ffd400', 'Red punch', 'Street poster', 'Viral white');
  mix('Story mix', 'White serif lines, calm podcast captions and typed film titles. For personal stories.', '#ffb454', '#ffe3bd', 'Gold story', 'Podcast night', 'Mono cinema');
  mix('Fresh mix', 'Lime labels, waves of light and white-edged words. Health, food and farming.', '#2fbf71', '#c9f7a0', 'Fresh green', 'Ocean calm', 'Navy and sky');
  mix('Travel mix', 'Places behind you, sunset words and a two-colour glow. Travel and visas.', '#e8503a', '#2a8fd0', 'Crimson travel', 'Sunset fade', 'Orange and sky glow');
  mix('Best of all mix', 'Five very different styles in one video: dials, posters, a magazine, neon and a study board.', '#ffc531', '#4cc3ff', 'Teal and gold', 'Street poster', 'Magazine', 'Neon cyber', 'Study board');
})(window);
