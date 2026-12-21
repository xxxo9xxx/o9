// ============================================================================
// High-Proportion Articulated Voxel Models for VOXEL VERT JAM (Halfpipe)
// Reuses the Tokyo Streetwear Skateboarder (3D Wayfarer shades + beanie + baggy fit)
// & BMX Rider, plus Miniature Vert Stadium Voxel Props (Floodlights, PA Speakers,
// Boombox, Cheering Spectators, Neon Billboards).
// ============================================================================
(function (global) {
  'use strict';

  function rep(slice, count) {
    const out = [];
    for (let i = 0; i < count; i++) out.push(slice);
    return out;
  }

  function registerProfileSlices(lib, name, opts) {
    const zProfiles = opts.zProfiles || [opts.profile];
    const rows = zProfiles[0];
    const H = rows.length;
    const W = rows[0].length;
    const D = zProfiles.length;

    const slices = [];
    for (let y = 0; y < H; y++) {
      const srcY = H - 1 - y;
      const slice = [];
      for (let z = 0; z < D; z++) {
        slice.push(zProfiles[z][srcY] || '.'.repeat(W));
      }
      slices.push(slice);
    }

    lib.register(name, {
      voxelSize: opts.voxelSize,
      anchor: opts.anchor || 'center',
      palette: opts.palette,
      slices,
    });
  }

  function registerAllModels(lib) {
    const VS = 0.054;
    const VS_HEAD = VS * 0.62;

    // ==================================================================
    // 1. ARTICULATED BMX BIKE
    // ==================================================================
    const wheelRim = [
      '....ttttt....',
      '..tttrrrttt..',
      '.ttr.....rtt.',
      '.tr..s.s..rt.',
      'ttr...s...rtt',
      'tr..s...s..rt',
      'tr.sshhhss.rt',
      'tr..s...s..rt',
      'ttr...s...rtt',
      '.tr..s.s..rt.',
      '.ttr.....rtt.',
      '..tttrrrttt..',
      '....ttttt....',
    ];
    const wheelCenter = [
      '....ttttt....',
      '..tttrrrttt..',
      '.ttr..s..rtt.',
      '.tr...s...rt.',
      'ttr...s...rtt',
      'tr....s....rt',
      'trssshhhsssrt',
      'tr....s....rt',
      'ttr...s...rtt',
      '.tr...s...rt.',
      '.ttr..s..rtt.',
      '..tttrrrttt..',
      '....ttttt....',
    ];
    registerProfileSlices(lib, 'bmx_wheel', {
      voxelSize: VS,
      anchor: 'center',
      palette: { t: '#1d2028', r: '#dce5f0', s: '#8f9bb0', h: '#ff5252' },
      zProfiles: [wheelRim, wheelCenter, wheelRim],
    });

    const bmxFrameCenter = [
      '...............ff',
      '...ssss.......ff.',
      '....ss.ffffffff..',
      '.....ff.......f..',
      '.....ff......ff..',
      '....f.ff....ff...',
      '...f...ff..ff....',
      '..f.....ffff.....',
      '.f......fff......',
      'fffffffffff......',
      '.pp.....kk.......',
    ];
    const bmxFrameSide = [
      '.................',
      '...ssss..........',
      '.................',
      '.................',
      '.................',
      '.................',
      '.................',
      '.................',
      '.................',
      'ff...............',
      'ppp.....kk.......',
    ];
    registerProfileSlices(lib, 'bmx_frame', {
      voxelSize: VS,
      anchor: [15.5, 1.5, 1.5],
      palette: { f: '#ffc93c', s: '#232630', p: '#adb7c7', k: '#363b47' },
      zProfiles: [bmxFrameSide, bmxFrameCenter, bmxFrameSide],
    });

    lib.register('bmx_fork', {
      voxelSize: VS,
      anchor: [2, 9.5, 5.5],
      palette: { f: '#ff4e50', b: '#1f232e', g: '#38e8da', p: '#adb7c7' },
      slices: [
        ['....', '.pp.', '.pp.', '.ff.', '....', '....', '....', '.ff.', '.pp.', '.pp.', '....'],
        ['....', '....', '....', '.ff.', '....', '....', '....', '.ff.', '....', '....', '....'],
        ...rep(['....', '....', '....', '.ff.', '....', '....', '....', '.ff.', '....', '....', '....'], 5),
        ['....', '....', '....', '.ff.', '.ff.', '.ff.', '.ff.', '.ff.', '....', '....', '....'],
        ...rep(['....', '....', '....', '....', '....', '.ff.', '....', '....', '....', '....', '....'], 3),
        ['....', '....', '....', '.bb.', '.bb.', '.bb.', '.bb.', '.bb.', '....', '....', '....'],
        ['....', '....', '.bb.', '....', '....', '....', '....', '....', '.bb.', '....', '....'],
        ['....', '....', '.bb.', '.bb.', '.bb.', '.bb.', '.bb.', '.bb.', '.bb.', '....', '....'],
        ['.gg.', '.gg.', '.bb.', '.bb.', '.bb.', '.bb.', '.bb.', '.bb.', '.bb.', '.gg.', '.gg.'],
      ],
    });

    lib.register('bmx_crank', {
      voxelSize: VS,
      anchor: [0.5, 0.5, 0.5],
      palette: { m: '#cfd7e3', p: '#222630' },
      slices: [['mmmpp']],
    });

    // ==================================================================
    // 2. ARTICULATED SKATEBOARD DECK
    // ==================================================================
    lib.register('skate_deck', {
      voxelSize: VS,
      anchor: [9.5, 1.5, 2.5],
      palette: {
        w: '#f7f4e8',
        m: '#9ca7b8',
        g: '#22252e',
        G: '#353a48',
        c: '#ff525b',
        t: '#36e3d3',
        y: '#ffd152',
      },
      slices: [
        [
          '...w...........w...',
          '...m...........m...',
          '...m...........m...',
          '...m...........m...',
          '...w...........w...',
        ],
        [
          '..ccccccccccccccc..',
          '.cctttccyyyccctttc.',
          '.ccctttcyyycctttcc.',
          '.cctttccyyyccctttc.',
          '..ccccccccccccccc..',
        ],
        [
          '..ggggggggggggggg..',
          '.gggGgggggggggGggg.',
          '.ggggggggggggggggg.',
          '.gggGgggggggggGggg.',
          '..ggggggggggggggg..',
        ],
        [
          '...................',
          'gg...............gg',
          'gg...............gg',
          'gg...............gg',
          '...................',
        ],
      ],
    });

    // ==================================================================
    // 3. CHARACTER LIMBS & TOKYO STREETWEAR FIT (BOTH SKATE & BMX!)
    // ==================================================================
    // BMX Streetwear Cargo Pants Thigh (relaxed olive-khaki cargo fit!)
    lib.register('bmx_thigh', {
      voxelSize: VS,
      anchor: [2.0, 7.2, 2.0],
      palette: { c: '#6b7a59', C: '#556345', h: '#82946e', p: '#424d36' },
      slices: [
        ['.cc.', 'chhC', 'cCCc', '.CC.'],
        ...rep(['cccc', 'chhC', 'cCCc', 'CCCC'], 3),
        ...rep(['cpcc', 'chhC', 'pCCc', 'CCCC'], 3),
        ['.cc.', 'cccc', 'cCCc', '.CC.'],
      ],
    });

    // BMX Streetwear Cargo Lower Leg + White Crew Socks + Chunky High-Top Street Sneakers!
    lib.register('bmx_shin', {
      voxelSize: VS,
      anchor: [2.0, 8.2, 2.0],
      palette: {
        c: '#6b7a59',
        C: '#556345',
        u: '#859670', // turned cargo cuff
        w: '#f7f5ee', // thick white sneaker midsole & crew socks
        g: '#b57e46', // gum outsole
        k: '#1c1f29', // matte black high-top upper
        l: '#b6f249', // acid-lime streetwear side stripe!
      },
      slices: [
        // y=0 chunky white midsole + gum toe/heel bumper (+X toe!)
        ['.gwww.', '.wwww.', '.wwww.', '.gwww.'],
        // y=1 black high-top upper + acid-lime stripe
        ['.klkk.', '.kklk.', '.kklk.', '.klkk.'],
        // y=2 high-top ankle collar + white crew sock
        ['.kkw..', '.kww..', '.kww..', '.kkw..'],
        // y=3 cuffed cargo hem
        ['.uuu..', '.uCC..', '.uCC..', '.uuu..'],
        // y=4..8 relaxed olive cargo lower leg
        ...rep(['.ccc..', '.cCC..', '.cCC..', '.CCC..'], 5),
      ],
    });

    // BMX Oversized Street Anorak Sleeves (charcoal + cream/acid-lime color-block!)
    lib.register('bmx_upper_arm', {
      voxelSize: VS,
      anchor: [1.5, 5.2, 1.5],
      palette: { j: '#232836', J: '#343c52', w: '#ece8dc', l: '#b6f249' },
      slices: [
        ['lll', 'lJl', 'lll'],
        ['www', 'wJw', 'www'],
        ...rep(['jjj', 'jJj', 'jjj'], 4),
      ],
    });
    lib.register('bmx_fore_arm', {
      voxelSize: VS,
      anchor: [1.0, 5.2, 1.0],
      palette: { j: '#232836', k: '#181b24', s: '#f0c69f', l: '#b6f249' },
      slices: [
        ['kk', 'kl'], // fingerless street riding glove w/ lime trim!
        ['ss', 'ss'], // bare wrist
        ['kk', 'kk'], // street watch/wristband
        ...rep(['jj', 'jj'], 3),
      ],
    });

    lib.register('skate_thigh', {
      voxelSize: VS,
      anchor: [2.0, 7.2, 2.0],
      palette: { d: '#6a89ad', D: '#557294', f: '#85a4c7', p: '#496280' },
      slices: [
        ['.dd.', 'dffD', 'dDDd', '.DD.'],
        ...rep(['dddd', 'dffD', 'dDDd', 'DDDD'], 3),
        ...rep(['dpdd', 'dffD', 'pDDd', 'DDDD'], 3),
        ['.dd.', 'dddd', 'dDDd', '.DD.'],
      ],
    });

    lib.register('skate_shin', {
      voxelSize: VS,
      anchor: [2.0, 6.4, 2.0],
      palette: { d: '#6a89ad', D: '#557294', f: '#85a4c7', c: '#9bb6d4', k: '#f7f5ee' },
      slices: [
        ['....', '.kk.', '.kk.', '....'],
        ['cccc', 'cDDc', 'cDDc', 'cccc'],
        ...rep(['dddd', 'dffD', 'dDDd', 'DDDD'], 4),
        ['.dd.', 'dffd', 'dDDd', '.DD.'],
      ],
    });

    lib.register('skate_foot', {
      voxelSize: VS,
      anchor: [2.0, 2.4, 2.0],
      palette: { g: '#b57e46', w: '#ffffff', k: '#1c1f29', K: '#2f3545', o: '#ff6a2b' },
      slices: [
        ['gwwg', 'wwww', 'wwww', 'wwww', 'wwww', '.ww.'],
        ['kock', 'wkkw', 'kwkk', 'kwwk', 'kkkk', '.kk.'],
        ['.KK.', 'KkkK', 'KwwK', '.KK.', '....', '....'],
      ],
    });

    lib.register('skate_upper_arm', {
      voxelSize: VS,
      anchor: [1.5, 5.2, 1.5],
      palette: { h: '#2a2e3b', H: '#3a4052', l: '#b6f249' },
      slices: [
        ['lll', 'lHl', 'lll'],
        ...rep(['hhh', 'hHh', 'hhh'], 5),
      ],
    });

    lib.register('skate_fore_arm', {
      voxelSize: VS,
      anchor: [1.0, 5.2, 1.0],
      palette: { h: '#2a2e3b', k: '#181b24', s: '#f0c69f' },
      slices: [
        ['ss', 'ss'],
        ['kk', 'kk'],
        ['ss', 'ss'],
        ...rep(['hh', 'hh'], 3),
      ],
    });

    lib.register('skate_belt', {
      voxelSize: VS,
      anchor: [0.5, 4.2, 0.5],
      palette: { o: '#ff6a2b', y: '#ffd15c', k: '#1c1f29' },
      slices: [['k'], ['o'], ['y'], ['o'], ['o']],
    });

    // BMX Oversized Color-Block Street Anorak / Half-Zip Hoodie + Layered White Tee + Draped Hood & Sling Pack!
    lib.register('bmx_torso', {
      voxelSize: VS,
      anchor: [3.0, 0, 3.5],
      palette: {
        w: '#f7f5ee', // layered white tee hem peeking out!
        c: '#ece6d8', // warm cream streetwear chest panel
        j: '#232836', // matte charcoal oversized anorak
        H: '#363f54', // draped hood & collar highlight
        l: '#b6f249', // acid-lime street chest pocket & stripe
        o: '#ff6a2b', // burnt-orange woven streetwear patch
        b: '#161922', // matte black street cross-body pack
      },
      slices: [
        // y=0 layered white tee hem peeking below anorak!
        ['......', '.wwww.', '.wwww.', '.wwww.', '.wwww.', '.wwww.', '......'],
        // y=1 oversized ribbed hem
        ['......', '.jjjj.', '.jjjj.', '.jjjj.', '.jjjj.', '.jjjj.', '......'],
        // y=2..4 anorak lower body + kangaroo pouch (+X) + street sling bag on back (-X)
        ...rep(['......', '.bjjjj', 'bbjjjj', 'bbjjll', 'bbjjjj', '.bjjjj', '......'], 3),
        // y=5..7 bold cream & acid-lime streetwear chest color-block!
        ...rep(['......', '.bjccc', 'bbjccc', 'bbjlol', 'bbjccc', '.bjccc', '......'], 3),
        // y=8..9 broad boxy drop-shoulders + draped hood piled at back (-X)!
        ...rep(['..jjj.', 'HHjccc', 'HHjccc', 'HHjccc', 'HHjccc', 'HHjccc', '..jjj.'], 2),
        // y=10 hood collar rim
        ['......', '..HH..', '.HHjj.', '.HHjj.', '.HHjj.', '..HH..', '......'],
      ],
    });

    lib.register('skate_torso', {
      voxelSize: VS,
      anchor: [4.5, 0, 3.0],
      palette: {
        w: '#f7f5ee',
        h: '#2a2e3b',
        H: '#3a4052',
        k: '#161922',
        s: '#dce4f0',
        l: '#b6f249',
        o: '#ff6a2b',
      },
      slices: [
        ['.........', '.wwwwwww.', '.wwwwwww.', '.wwwwwww.', '.wwwwwww.', '.........'],
        ['.........', '.hhhhhhh.', 'hhhhhhhhh', 'hhhhhhhhh', '.hhhhhhh.', '.........'],
        ['..kkkk...', 'hhhhhhhhh', 'hhhhhhhhh', 'hhhhhhhhh', 'hhHHHHHhh', '..HHHHH..'],
        ['..kkkk...', 'hhhhhhhhh', 'hhhhhhhhh', 'hhhhhhhhh', 'hHkkkkkHh', '..HHHHH..'],
        ['...kkk...', 'hhhhhhhhh', 'hhhhhhhhh', 'hhhhhhhhh', 'hhhlolhhh', '....k....'],
        ['....kk...', 'hhhhhhhhh', 'hhhhhhhhh', 'hhhhhhhhh', 'hhwllkhhh', '...ks....'],
        ['.....k...', 'hhhhhhhhh', 'hhhhhhhhh', 'hhhhhhhhh', 'hhwHwkshh', '..w...w..'],
        ['.....k...', 'hhhhhhhhh', 'hhhhhhhhh', 'hhhhhhhhh', 'hhwHwkhhh', '..w...w..'],
        ['..HHHHH..', '.HHHHHHH.', 'HHHHHHHHH', 'HHHHHHHHH', 'HHwHHkwHH', '.........'],
        ['..HHHHH..', '.HHHHHHH.', 'HHHHHHHHH', 'HHHHHHHHH', '.HHwHwHH.', '.........'],
        ['..HHHHH..', '..HhhhH..', '..HhhhH..', '...hhh...', '.........', '.........'],
      ],
    });

    // High-Detail Streetwear BMX Head — Flat-Brim Snapback Cap (3-voxel protruding visor brim!)
    // + 3D Dark Street Sunglasses + Messy Hair + Sculpted Jaw & Smirk! (Facing +X: W=12, D=9, H=11)
    lib.register('bmx_head', {
      voxelSize: VS_HEAD,
      anchor: [4.5, 0.2, 4.5],
      palette: {
        f: '#f4caa4', // warm skin
        s: '#dca77d', // sculpted jaw/cheek/ear shade
        m: '#c0785c', // confident smirk
        h: '#1f1b24', // dark messy street hair
        H: '#362f3e', // hair highlight
        g: '#101218', // matte-black sunglasses frame & side arms
        l: '#1c2a3e', // dark smoked lens
        r: '#8ef4ff', // crisp sky-cyan lens glint
        a: '#b6f249', // acid-lime temple accent
        p: '#222736', // matte charcoal 5-panel snapback crown
        P: '#353d54', // cap seam highlight
        M: '#b6f249', // bold acid-lime flat visor brim & top button!
        u: '#8cd433', // visor edge shade
        w: '#f7f5ee', // crisp white embroidered front logo patch!
      },
      slices: [
        // y=0 neck (12 chars x 9 rows)
        ['............', '............', '............', '...sss......', '...sfs......', '...sfs......', '............', '............', '............'],
        // y=1 tapered jawline, chin & back nape hair
        ['............', '............', '..hhssss....', '..hssfff....', '..hssffff...', '..hssfff....', '..hhssss....', '............', '............'],
        // y=2 cheeks, smirk & back hair
        ['............', '..hhhffs....', '.hhfffff....', '.hhffffff...', '.hhfffffm...', '.hhfffffm...', '.hhfffff....', '..hhhffs....', '............'],
        // y=3 upper cheeks, sculpted ears, 3D protruding nose tip (x=9, z=4) & messy back hair
        ['..hhh.......', '.hHhsffff...', '.hhfffffff..', '.hhfffffff..', '.hhffffffff.', '.hhfffffff..', '.hhfffffff..', '.hHhsffff...', '..hhh.......'],
        // y=4 lower TWO-LENS dark street sunglasses (open nose notch at x=9, z=4!)
        ['..hhh.......', '.hHhsffffg..', '.hhffffffl..', '.hhffffffl..', '.hhffffff...', '.hhffffffl..', '.hhffffffl..', '.hHhsffffg..', '..hhh.......'],
        // y=5 upper dark street sunglasses + sky glint (r) + black bridge (g) + side arms w/ lime rivet (a)
        ['..hhgggggg..', '.hHhffffar..', '.hhffffffl..', '.hhffffffl..', '.hhffffffg..', '.hhffffffr..', '.hhffffffl..', '.hHhffffal..', '..hhgggggg..'],
        // y=6 dark messy hair bangs peeking right under the cap visor!
        ['..hHhhh.....', '.hhhhhhhh...', '.hhffffffh..', '.hhffffffh..', '.hhffffffh..', '.hhffffffh..', '.hhffffffh..', '.hhhhhhhh...', '..hHhhh.....'],
        // y=7 FLAT SNAPBACK CAP VISOR BRIM jutting 3 full voxels forward (+X: x=9,10,11!)
        ['..pppppp....', '.ppppppppp..', 'pppppppppMM.', 'pMppppppMMMu', 'pMppppppMMMu', 'pMppppppMMMu', 'pppppppppMM.', '.ppppppppp..', '..pppppp....'],
        // y=8 structured 5-panel cap crown + crisp white front street logo (w)!
        ['..pppppp....', '.pPppppPp...', 'pPppppppp...', 'ppppppppw...', 'ppppppppw...', 'ppppppppw...', 'pPppppppp...', '.pPppppPp...', '..pppppp....'],
        // y=9 upper cap crown
        ['............', '..pPppPp....', '.pPppppPp...', '.pppppppw...', '.pppppppw...', '.pppppppw...', '.pPppppPp...', '..pPppPp....', '............'],
        // y=10 cap dome & acid-lime top button!
        ['............', '............', '..pppppp....', '..ppPPpp....', '..ppMMpp....', '..ppPPpp....', '..pppppp....', '............', '............'],
      ],
    });

    // High-Detail Streetwear Skateboarder Head — Burnt-Orange Flat-Brim Street Snapback Cap (3-voxel brim!)
    // + 3D Wayfarer Sunglasses + Messy Skater Bangs + Sculpted Nose & Smirk! (Facing +Z: W=9, D=12, H=11)
    lib.register('skate_head', {
      voxelSize: VS_HEAD,
      anchor: [4.5, 0.2, 4.5],
      palette: {
        f: '#f5cba4', // warm sunlit skin
        s: '#dca77d', // sculpted jaw, cheek & ear shading
        m: '#c0785c', // relaxed confident skater smirk
        h: '#1e1a22', // messy dark street hair & bangs
        H: '#362f3d', // hair texture highlight
        g: '#101218', // glossy jet-black Wayfarer sunglasses frame & side temples
        l: '#1d2b40', // deep cool smoked-navy lens
        r: '#8ef4ff', // crisp sky-cyan diagonal lens glint
        a: '#ffd15c', // subtle gold wayfarer temple hinge rivet!
        b: '#e85d2a', // vibrant burnt-orange streetwear snapback crown
        B: '#ff824d', // cap seam & flat-brim highlight!
        d: '#c24318', // brim trim & shadow accent
        w: '#f7f5ee', // crisp white embroidered front cap logo!
      },
      slices: [
        // y=0 neck (9 chars x 12 rows: z=0 back -> z=11 front brim tip!)
        ['.........', '.........', '.........', '...sss...', '...sfs...', '...fff...', '....f....', '.........', '.........', '.........', '.........', '.........'],
        // y=1 tapered jawline, chin & back nape hair
        ['.........', '...hhh...', '..hhhhh..', '..hsssh..', '..sfffs..', '..sfffs..', '..sfffs..', '...sfs...', '....f....', '.........', '.........', '.........'],
        // y=2 lower cheeks & asymmetrical confident smirk!
        ['.........', '..hhHhh..', '.hhfffhh.', '.hfffffh.', '.sfffffs.', '.sfffffs.', '..fffff..', '..fffff..', '..ffmmf..', '.........', '.........', '.........'],
        // y=3 upper cheeks, subtle sculpted ears & protruding 3D nose tip (z=9, x=4)!
        ['..hhhhh..', '.hHhhhHh.', '.hfffffh.', '.hfffffh.', 'sfffffffs', 'sfffffffs', '.fffffff.', '.fffffff.', '..fffff..', '....f....', '.........', '.........'],
        // y=4 lower TWO-LENS Wayfarer sunglasses (open nose notch at z=9, x=4!)
        ['..hHhhH..', '.hhhhhhh.', '.hfffffh.', '.hfffffh.', 'sfffffffs', '.fffffff.', '.fffffff.', '.fffffff.', '.gfffffg.', '.gll.llg.', '.........', '.........'],
        // y=5 upper Wayfarer sunglasses + sky-cyan glint (r) + black bridge (g) + gold rivets (a) + side temples!
        ['..hhhhh..', '.hHhhhHh.', '.hfffffh.', '.hfffffh.', 'gfffffffg', 'gfffffffg', 'gfffffffg', 'gfffffffg', 'afffffffa', 'grllgrllg', '.........', '.........'],
        // y=6 messy dark skater bangs peeking right beneath the flat cap brim!
        ['..hHhhH..', '.hhhhhhh.', '.hHhhhHh.', '.hfffffh.', '.hfffffh.', '.hfffffh.', '.hfffffh.', '.hhfffhh.', '.hHhhHhh.', '..hh.hH..', '.........', '.........'],
        // y=7 FLAT-BRIM STREET SNAPBACK VISOR jutting 3 full voxels forward (+Z: z=9, 10, 11!)
        ['..dhHhd..', '.dbbbbBd.', 'dbbbbbbbd', 'bBbbbbbBb', 'bbbbbbbbb', 'bBbbbbbBb', 'bbbbbbbbb', 'bBbbbbbBb', 'bbbbbbbbb', 'bBBBBBBBb', 'dBbbbbbBd', '.dBBBBBd.'],
        // y=8 structured cap front crown + crisp white embroidered street logo (w)!
        ['..dbBbd..', '.dbbbbBd.', 'dbBbbbBbd', 'bBbbbbbBb', 'bbbbbbbbb', 'bBbbbbbBb', 'bbbbbbbbb', 'bBbbbbbBb', '.bbwwwbb.', '.........', '.........', '.........'],
        // y=9 upper cap crown
        ['...bBb...', '..bBbbB..', '.bBbbbBb.', '.BbbbbbB.', '.bBbbbBb.', '.BbbbbbB.', '.bBbbbBb.', '..bwwwb..', '.........', '.........', '.........', '.........'],
        // y=10 cap dome & top button!
        ['.........', '.........', '...bBb...', '..bBdbB..', '..bBdbB..', '...bBb...', '.........', '.........', '.........', '.........', '.........', '.........'],
      ],
    });

    // ==================================================================
    // 4. MINIATURE HALFPIPE VERT ARENA VOXEL PROPS
    // ==================================================================
    // Dual-Woofer Street PA Speaker Stack
    lib.register('speaker_stack', {
      voxelSize: 0.16,
      anchor: 'bottom-center',
      palette: {
        k: '#1c202c',
        d: '#2c3242',
        c: '#141720',
        r: '#48f0ff',
        y: '#ffd15c',
        g: '#ff5e57',
      },
      slices: [
        ...rep(['kkkkkk', 'kddddk', 'kddddk', 'kddddk', 'kkkkkk'], 1),
        ['kkkkkk', 'kddddk', 'kddddk', 'kddddk', 'kcccck'],
        ['kkkkkk', 'kddddk', 'kddddk', 'kddddk', 'kcrrck'],
        ['kkkkkk', 'kddddk', 'kddddk', 'kddddk', 'kcrrck'],
        ['kkkkkk', 'kddddk', 'kddddk', 'kddddk', 'kcccck'],
        ['kkkkkk', 'kddddk', 'kddddk', 'kddddk', 'kkkkkk'],
        ['kkkkkk', 'kddddk', 'kddddk', 'kddddk', 'kcccck'],
        ['kkkkkk', 'kddddk', 'kddddk', 'kddddk', 'kcyyck'],
        ['kkkkkk', 'kddddk', 'kddddk', 'kddddk', 'kcccck'],
        ['.gggg.', '.dddd.', '.dddd.', '.dddd.', '.kkkk.'],
      ],
    });

    // Classic 90s Street Boombox
    lib.register('boombox', {
      voxelSize: 0.11,
      anchor: 'bottom-center',
      palette: {
        k: '#232836',
        s: '#b6c1d4',
        c: '#141720',
        g: { color: '#48f0ff', emissive: true },
        o: '#ff6a2b',
      },
      slices: [
        ['kkkkkkkkkk', 'kssssssssk', 'kssssssssk', 'kkkkkkkkkk'],
        ['kkkkkkkkkk', 'kssssssssk', 'kssssssssk', 'kcckookcck'],
        ['kkkkkkkkkk', 'kssssssssk', 'kssssssssk', 'kcckggkcck'],
        ['kkkkkkkkkk', 'kssssssssk', 'kssssssssk', 'kssssssssk'],
        ['..s....s..', '..ssssss..', '..........', '..........'],
      ],
    });

    // Stadium Floodlight Head (mounted on truss poles around the halfpipe!)
    lib.register('floodlight_head', {
      voxelSize: 0.16,
      anchor: 'bottom-center',
      palette: {
        m: '#333a4a',
        k: '#1c202a',
        w: { color: '#fff3c4', emissive: true },
        c: { color: '#9cf6ff', emissive: true },
      },
      slices: [
        ['..mmmm..', '..mmmm..', '..mmmm..'],
        ['kkkkkkkk', 'kmmmmmmk', 'kwwkkwwk'],
        ['kkkkkkkk', 'kmmmmmmk', 'kwwckwwk'],
        ['kkkkkkkk', 'kkkkkkkk', 'kkkkkkkk'],
      ],
    });

    // Cheering Voxel Spectators on the Halfpipe Decks (jump & wave when you stomp big airs!)
    function registerSpectator(name, hoodieHex, hatHex, pantsHex) {
      lib.register(name, {
        voxelSize: 0.11,
        anchor: 'bottom-center',
        palette: {
          s: '#f3f1e8', // shoes
          p: pantsHex,
          j: hoodieHex,
          f: '#f2caa2',
          k: '#1a1d26',
          h: hatHex,
        },
        slices: [
          ['.ss.ss.', '.ss.ss.', '.......'],
          ...rep(['.pp.pp.', '.pp.pp.', '.......'], 3),
          ...rep(['.jjjjj.', '.jjjjj.', '..jjj..'], 4),
          ['..fff..', '..fff..', '..fkf..'],
          ['..fff..', '..fkf..', '..kkk..'],
          ['..hhh..', '.hhhhh.', '.hhhhh.'],
          ['..hhh..', '..hhh..', '.......'],
        ],
      });
    }
    registerSpectator('spectator_a', '#ff5e57', '#ffd15c', '#3c4a63');
    registerSpectator('spectator_b', '#38e8da', '#222632', '#526b8c');
    registerSpectator('spectator_c', '#b6f249', '#ff6a2b', '#2c3342');

    // Neon Vert Arena Rooftop Sign
    lib.register('neon_sign_vert', {
      voxelSize: 0.24,
      anchor: 'bottom-center',
      palette: {
        f: '#1f2330',
        a: { color: '#ff5e7e', emissive: true },
        b: { color: '#48f0ff', emissive: true },
        y: { color: '#ffd15c', emissive: true },
      },
      slices: [
        ['..f..............f..', '..f..............f..'],
        ['..f..............f..', '..f..............f..'],
        ['ffffffffffffffffffff', 'fbbbbbbbbbbbbbbbbbbf'],
        ['ffffffffffffffffffff', 'fbffffffffffffffffbf'],
        ['ffffffffffffffffffff', 'fbyyyffaaaaffyyyyfbf'],
        ['ffffffffffffffffffff', 'fbffffffffffffffffbf'],
        ['ffffffffffffffffffff', 'fbbaaaaffyyyyfaaabbf'],
        ['ffffffffffffffffffff', 'fbbbbbbbbbbbbbbbbbbf'],
      ],
    });

    // Stylized Street Tree for Urban Rooftop Backdrop
    lib.register('street_tree', {
      voxelSize: 0.22,
      anchor: 'bottom-center',
      palette: { t: '#6b4730', l: '#498c54', L: '#6eb863', y: '#a3d96c' },
      slices: [
        ...rep(['......', '......', '..tt..', '..tt..', '......', '......'], 4),
        ['..ll..', '.llll.', 'llllll', 'llllll', '.llll.', '..ll..'],
        ['.llll.', 'lLLLLl', 'lLLLLl', 'lLLLLl', 'lLLLLl', '.llll.'],
        ['.lLLl.', 'LLyyLL', 'LLyyLL', 'LLyyLL', 'LLyyLL', '.lLLl.'],
        ['..LL..', '.LyyL.', '.LyyL.', '.LyyL.', '.LyyL.', '..LL..'],
        ['......', '..yy..', '..yy..', '..yy..', '......', '......'],
      ],
    });
  }

  global.VoxelModels = {
    VOXEL_SIZE: 0.054,
    registerAllModels,
  };
})(window);
