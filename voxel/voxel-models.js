// ============================================================================
// High-Proportion Articulated Voxel Models for URBAN VOXEL TRAIL
// Forward = +X, Up = +Y, Camera Side = +Z
// Every asset is authored as 2D Sprite-Stacking slices and converted via
// VoxelEngine 3D Greedy Meshing (+ baked Voxel Ambient Occlusion).
// ============================================================================
(function (global) {
  'use strict';

  function rep(slice, count) {
    const out = [];
    for (let i = 0; i < count; i++) out.push(slice);
    return out;
  }

  // Helper: build a 3D model from a side-profile (XY plane: rows top-to-bottom, chars along +X)
  // extruded cleanly along Z slices! Great for crisp bikes, wheels, and tall limbs.
  function registerProfileSlices(lib, name, opts) {
    const zProfiles = opts.zProfiles || [opts.profile];
    const rows = zProfiles[0]; // top (y=H-1) to bottom (y=0)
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
    const VS = 0.054; // Fine voxel grain -> sleek ~1.8m athletic proportions!

    // ==================================================================
    // 1. ARTICULATED BMX BIKE (Wheels, Frame, Fork/Bars, Crank/Pedal)
    // ==================================================================
    // Spoked Voxel Wheel (13x13x3) — spins visibly on front & rear axles!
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
      palette: {
        t: '#1d2028', // rubber tire
        r: '#dce5f0', // bright alloy rim
        s: '#8f9bb0', // crisp visible spokes
        h: '#ff5252', // red anodized hub
      },
      zProfiles: [wheelRim, wheelCenter, wheelRim],
    });

    // BMX Diamond Frame (anchored at headtube pivot x=15.5, y=1.5 -> clean Tailwhip!)
    // Local coords: rear axle around x=1.5, y=1.5; bottom bracket around x=8.5, y=1.5;
    // saddle around x=4.5, y=9.5; headtube at x=15.5, y=8.5..11.5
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
      palette: {
        f: '#ffc93c', // vibrant gold-yellow BMX tubing
        s: '#232630', // slim BMX saddle
        p: '#adb7c7', // steel rear grind pegs
        k: '#363b47', // bottom bracket housing
      },
      zProfiles: [bmxFrameSide, bmxFrameCenter, bmxFrameSide],
    });

    // BMX Front Fork + Tall Handlebars (handlebars span Z, fork lies in XY!)
    // Anchored at headtube/steerer axis (x=2, y=9.5, z=5.5) for crisp 360° Barspin!
    lib.register('bmx_fork', {
      voxelSize: VS,
      anchor: [2, 9.5, 5.5],
      palette: {
        f: '#ff4e50', // coral-red front fork & stem
        b: '#1f232e', // matte black tall BMX bars
        g: '#38e8da', // neon teal grips
        p: '#adb7c7', // front grind pegs
      },
      slices: [
        // y=0..1 front axle dropouts & grind pegs sticking out along Z
        ['....', '.pp.', '.pp.', '.ff.', '....', '....', '....', '.ff.', '.pp.', '.pp.', '....'],
        ['....', '....', '....', '.ff.', '....', '....', '....', '.ff.', '....', '....', '....'],
        // y=2..6 fork legs straddling the front wheel (z=3 and z=7)
        ...rep(['....', '....', '....', '.ff.', '....', '....', '....', '.ff.', '....', '....', '....'], 5),
        // y=7 fork crown bridging across z=3..7
        ['....', '....', '....', '.ff.', '.ff.', '.ff.', '.ff.', '.ff.', '....', '....', '....'],
        // y=8..10 steerer tube & stem at center z=5
        ...rep(['....', '....', '....', '....', '....', '.ff.', '....', '....', '....', '....', '....'], 3),
        // y=11 lower bar sweep
        ['....', '....', '....', '.bb.', '.bb.', '.bb.', '.bb.', '.bb.', '....', '....', '....'],
        // y=12 tall BMX bar uprights
        ['....', '....', '.bb.', '....', '....', '....', '....', '....', '.bb.', '....', '....'],
        // y=13 crossbar
        ['....', '....', '.bb.', '.bb.', '.bb.', '.bb.', '.bb.', '.bb.', '.bb.', '....', '....'],
        // y=14 wide grips sticking out at z=0..1 and z=9..10!
        ['.gg.', '.gg.', '.bb.', '.bb.', '.bb.', '.bb.', '.bb.', '.bb.', '.bb.', '.gg.', '.gg.'],
      ],
    });

    // Rotating Crank Arm + Pedal (pivots at bottom bracket center!)
    lib.register('bmx_crank', {
      voxelSize: VS,
      anchor: [0.5, 0.5, 0.5],
      palette: {
        m: '#cfd7e3',
        p: '#222630',
      },
      slices: [
        ['mmmpp'],
      ],
    });

    // ==================================================================
    // 2. ARTICULATED SKATEBOARD DECK (+X nose, -X tail, crisp concave)
    // ==================================================================
    lib.register('skate_deck', {
      voxelSize: VS,
      anchor: [9.5, 1.5, 2.5],
      palette: {
        w: '#f7f4e8', // urethane wheels
        m: '#9ca7b8', // trucks
        g: '#22252e', // grip tape
        G: '#353a48', // grip bolts
        c: '#ff525b', // coral bottom art
        t: '#36e3d3', // teal stripe
        y: '#ffd152', // gold lightning graphic
      },
      slices: [
        // y=0 wheels & trucks
        [
          '...w...........w...',
          '...m...........m...',
          '...m...........m...',
          '...m...........m...',
          '...w...........w...',
        ],
        // y=1 vivid street graphic bottom
        [
          '..ccccccccccccccc..',
          '.cctttccyyyccctttc.',
          '.ccctttcyyycctttcc.',
          '.cctttccyyyccctttc.',
          '..ccccccccccccccc..',
        ],
        // y=2 dark grip tape top
        [
          '..ggggggggggggggg..',
          '.gggGgggggggggGggg.',
          '.ggggggggggggggggg.',
          '.gggGgggggggggGggg.',
          '..ggggggggggggggg..',
        ],
        // y=3 kicked nose (+X) & tail (-X)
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
    // 3. TALL ARTICULATED CHARACTER LIMBS & BODIES (5+ Heads Proportions!)
    //    All limbs anchored cleanly at their top joint pivot!
    // ==================================================================
    function registerLimb(name, heightVoxels, widthVoxels, mainHex, cuffHex, shoeHex) {
      const slices = [];
      for (let y = 0; y < heightVoxels; y++) {
        if (shoeHex && y === 0) {
          // Sneaker sole extending slightly +X (forward toe!)
          slices.push(['.ssss.', '.ssss.', '.ssss.']);
        } else if (shoeHex && y === 1) {
          slices.push(['.cccc.', '.cccc.', '.cccc.']);
        } else if (cuffHex && y <= 2) {
          slices.push(['.kk...', '.kk...', '.kk...']);
        } else {
          slices.push(widthVoxels === 3 ? ['.mmm..', '.mmm..', '.mmm..'] : ['.mm...', '.mm...', '.mm...']);
        }
      }
      lib.register(name, {
        voxelSize: VS,
        anchor: [2, heightVoxels - 0.8, 1.5], // anchored at top joint!
        palette: {
          m: mainHex,
          k: cuffHex || mainHex,
          c: shoeHex || mainHex,
          s: '#f2f0e6', // bright white sneaker sole
        },
        slices,
      });
    }

    // BMX Rider Limbs (Athletic proportions: thigh=8, shin+shoe=9, upperArm=6, foreArm=6)
    registerLimb('bmx_thigh', 8, 3, '#2c3548', '#222938', null);
    registerLimb('bmx_shin', 9, 2, '#2c3548', '#f2f2f2', '#ff4e50');
    registerLimb('bmx_upper_arm', 6, 2, '#1f2636', '#ffc93c', null);
    registerLimb('bmx_fore_arm', 6, 2, '#f0c69f', '#222630', null); // wrist tape + riding gloves!

    // ==================================================================
    // SKATEBOARDER STREETWEAR FIT:
    // Wide-leg light-wash baggy denim + Oversized charcoal hoodie w/ layered white tee hem
    // + Diagonal nylon sling bag + Chunky black/white/gum skate dunks + Beanie & Headphones
    // + Dangling neon-orange GI street web belt!
    // ==================================================================
    // Wide-Leg Baggy Vintage Light-Wash Denim Thigh (4x4 chunky skate fit!)
    lib.register('skate_thigh', {
      voxelSize: VS,
      anchor: [2.0, 7.2, 2.0],
      palette: {
        d: '#6a89ad', // vintage washed light-blue denim
        D: '#557294', // denim fold shadow
        f: '#85a4c7', // faded thigh/knee whiskering highlight
        p: '#496280', // carpenter cargo pocket stitching
      },
      slices: [
        // y=0 knee overlap with faded highlight
        ['.dd.', 'dffD', 'dDDd', '.DD.'],
        // y=1..3 lower baggy thigh
        ...rep(['dddd', 'dffD', 'dDDd', 'DDDD'], 3),
        // y=4..6 wide cargo/carpenter thigh with side stitch accent
        ...rep(['dpdd', 'dffD', 'pDDd', 'DDDD'], 3),
        // y=7 hip top
        ['.dd.', 'dddd', 'dDDd', '.DD.'],
      ],
    });

    // Wide-Leg Baggy Denim Lower Leg + Cuffed Hem & White Skate Socks (4x4!)
    lib.register('skate_shin', {
      voxelSize: VS,
      anchor: [2.0, 6.4, 2.0],
      palette: {
        d: '#6a89ad',
        D: '#557294',
        f: '#85a4c7',
        c: '#9bb6d4', // turned-up light denim cuff!
        k: '#f7f5ee', // crisp white skate socks
      },
      slices: [
        // y=0 white skate sock ankle
        ['....', '.kk.', '.kk.', '....'],
        // y=1 turned-up wide denim cuff!
        ['cccc', 'cDDc', 'cDDc', 'cccc'],
        // y=2..5 wide baggy lower leg
        ...rep(['dddd', 'dffD', 'dDDd', 'DDDD'], 4),
        // y=6 knee joint overlap
        ['.dd.', 'dffd', 'dDDd', '.DD.'],
      ],
    });

    // Chunky 90s Skate Sneakers (Vans Old Skool / SB Dunk vibe: gum outsole, thick white midsole,
    // matte black suede, crisp white side stripe & fat padded tongue! Toe points +Z!)
    lib.register('skate_foot', {
      voxelSize: VS,
      anchor: [2.0, 2.4, 2.0],
      palette: {
        g: '#b57e46', // classic gum rubber skate sole bottom edge
        w: '#ffffff', // thick vulcanized white midsole + side stripe + laces
        k: '#1c1f29', // matte black suede upper
        K: '#2f3545', // padded collar/tongue highlight
        o: '#ff6a2b', // subtle orange heel tab / tongue tag!
      },
      slices: [
        // y=0 flat crisp white midsole + gum toe/heel bumper (sizeX=4 chunky width, sizeZ=6 length +Z!)
        ['gwwg', 'wwww', 'wwww', 'wwww', 'wwww', '.ww.'],
        // y=1 black suede upper with iconic white side-stripe!
        ['kock', 'wkkw', 'kwkk', 'kwwk', 'kkkk', '.kk.'],
        // y=2 chunky padded tongue + white laces + ankle collar!
        ['.KK.', 'KkkK', 'KwwK', '.KK.', '....', '....'],
      ],
    });

    // Oversized Dropped-Shoulder Baggy Hoodie Sleeves (3x3 chunky upper sleeve + rolled forearm/wristband!)
    lib.register('skate_upper_arm', {
      voxelSize: VS,
      anchor: [1.5, 5.2, 1.5],
      palette: {
        h: '#2a2e3b', // washed charcoal oversized hoodie
        H: '#3a4052', // fabric highlight
        l: '#b6f249', // acid-lime streetwear cuff stripe!
      },
      slices: [
        ['lll', 'lHl', 'lll'],
        ...rep(['hhh', 'hHh', 'hhh'], 5),
      ],
    });
    lib.register('skate_fore_arm', {
      voxelSize: VS,
      anchor: [1.0, 5.2, 1.0],
      palette: {
        h: '#2a2e3b', // lower sleeve
        k: '#181b24', // streetwear wristband/watch
        s: '#f0c69f', // bare forearm & hand
      },
      slices: [
        ['ss', 'ss'], // hand
        ['kk', 'kk'], // sleek black wristband/watch
        ['ss', 'ss'], // wrist/forearm
        ...rep(['hh', 'hh'], 3),
      ],
    });

    // Dangling Street GI Web Belt (`ガチャベルト`) hanging from the waist! (3 dynamic segments)
    lib.register('skate_belt', {
      voxelSize: VS,
      anchor: [0.5, 4.2, 0.5], // anchored at top end so it hangs & whips naturally from the waist!
      palette: {
        o: '#ff6a2b', // bright neon-orange GI street web belt!
        y: '#ffd15c', // woven center stripe
        k: '#1c1f29', // black metal belt tip!
      },
      slices: [
        ['k'],
        ['o'],
        ['y'],
        ['o'],
        ['o'],
      ],
    });

    // BMX Rider Torso (Urban Street BMX Windbreaker over layered white tee + sleek backpack!)
    lib.register('bmx_torso', {
      voxelSize: VS,
      anchor: [3.0, 0, 3.5],
      palette: {
        w: '#f7f5ee', // layered white tee peeking at hem!
        j: '#232836', // matte charcoal windbreaker
        J: '#343c52', // highlight
        l: '#b6f249', // acid-lime streetwear chest bar!
        o: '#ff6a2b', // orange accent patch
        b: '#171a24', // compact street backpack
      },
      slices: [
        // y=0 layered white tee hem peeking out!
        ['.....', '..www', '..www', '..www', '..www', '..www', '.....'],
        // y=1 waistband
        ['.....', '..jjj', '..jjj', '..jjj', '..jjj', '..jjj', '.....'],
        // y=2..4 windbreaker + backpack
        ...rep(['.....', '.bJJj', 'bbJJj', 'bbJJj', 'bbJJj', '.bJJj', '.....'], 3),
        // y=5..7 bold acid-lime & orange street chest graphic
        ...rep(['.....', '.blll', 'bblll', 'bboll', 'bblll', '.blll', '.....'], 3),
        // y=8..9 broad shoulders
        ...rep(['..JJJ', '.bJJj', '.bJJj', '.bJJj', '.bJJj', '.bJJj', '..JJJ'], 2),
        // y=10 collar
        ['.....', '.....', '..jjj', '..jjj', '..jjj', '.....', '.....'],
      ],
    });

    // ==================================================================
    // HIGH-DETAIL FACES (Finer 0.62x Voxel Grain -> Crisp 3D Sunglasses,
    // Sculpted Jawline, Nose, Smirk, Hair Bangs & Street Headwear!)
    // ==================================================================
    const VS_HEAD = VS * 0.62;

    // BMX Rider Helmeted Head — Matte Stealth Street BMX Helmet + Wrap-Around Dark Shades!
    // Facing +X (x=9 = protruding 3D shades & nose, z=0..8 = left-to-right width)
    lib.register('bmx_head', {
      voxelSize: VS_HEAD,
      anchor: [4.5, 0.2, 4.5],
      palette: {
        f: '#f4caa4', // warm sunlit skin
        s: '#dca77d', // sculpted jaw/cheek shading
        m: '#c0785c', // cool relaxed smirk
        h: '#231f28', // dark hair peeking from helmet
        k: '#171a22', // helmet chin strap
        g: '#101218', // glossy black wrap-around sport sunglasses frame
        l: '#1c2a3e', // smoked dark lens
        r: '#8ef4ff', // crisp sky-cyan diagonal lens glint
        a: '#b6f249', // acid-lime temple accent matching BMX fit
        p: '#252a38', // matte stealth Pro-Tec street BMX helmet
        P: '#343b4f', // helmet edge highlight
        M: '#b6f249', // acid-lime center racing stripe!
      },
      slices: [
        // y=0 neck
        [
          '..........', '..........', '..........', '...sss....', '...sfs....',
          '...sfs....', '..........', '..........', '..........',
        ],
        // y=1 tapered jawline, chin & chin-strap
        [
          '..........', '..........', '..hkksss..', '..hssfff..', '..hssffff.',
          '..hssfff..', '..hkksss..', '..........', '..........',
        ],
        // y=2 lower face, cheeks, subtle smirk & rear hair
        [
          '..........', '..hhkffs..', '.hhfffff..', '.hhffffff.', '.hhfffffm.',
          '.hhfffffm.', '.hhfffff..', '..hhkffs..', '..........',
        ],
        // y=3 upper cheeks, sculpted ears, protruding 3D nose tip (x=9, z=4) & lower helmet back
        [
          '.ppp......', 'pphkffff..', 'phhffffff.', 'phhffffff.', 'phhfffffff',
          'phhffffff.', 'phhffffff.', 'pphkffff..', '.ppp......',
        ],
        // y=4 lower TWO-LENS sport sunglasses (open nose gap at z=4!) + helmet shell
        [
          '.pppp.....', 'ppphfffffg', 'pphffffffl', 'pphffffffl', 'pphffffff.',
          'pphffffffl', 'pphffffffl', 'ppphfffffg', '.pppp.....',
        ],
        // y=5 upper sport sunglasses + crisp sky glint (r) + black bridge (g) + side arms w/ lime accent!
        [
          '.ppppggggg', 'ppphffffar', 'pphffffffl', 'pphffffffl', 'pphffffffg',
          'pphffffffr', 'pphffffffl', 'ppphffffal', '.ppppggggg',
        ],
        // y=6 brow hair peeking under front helmet rim
        [
          '..pppppp..', '.ppphhhhh.', 'ppphffffh.', 'ppphffffh.', 'MMphffffh.',
          'ppphffffh.', 'ppphffffh.', '.ppphhhhh.', '..pppppp..',
        ],
        // y=7..8 matte Pro-Tec street helmet main body w/ bold acid-lime racing stripe!
        [
          '..pppppp..', '.pPppppPp.', 'pPppppppPp', 'pppppppppp', 'MMMMMMMMMM',
          'pppppppppp', 'pPppppppPp', '.pPppppPp.', '..pppppp..',
        ],
        [
          '...pppp...', '.pPppppPp.', 'pPppppppPp', 'pppppppppp', 'MMMMMMMMMM',
          'pppppppppp', 'pPppppppPp', '.pPppppPp.', '...pppp...',
        ],
        // y=9 upper dome
        [
          '..........', '..pppppp..', '.pPppppPp.', '.pppppppp.', '.MMMMMMMM.',
          '.pppppppp.', '.pPppppPp.', '..pppppp..', '..........',
        ],
        // y=10 crown peak
        [
          '..........', '..........', '..pppppp..', '..pppppp..', '..MMMMMM..',
          '..pppppp..', '..pppppp..', '..........', '..........',
        ],
      ],
    });

    // Skateboarder Torso — Oversized Boxy Streetwear Pullover Hoodie (9x11x6!)
    // Features: Layered white tee hem peeking below, kangaroo front pocket, white hoodie drawstrings,
    // diagonal matte-black cross-body sling bag w/ silver buckle, and chunky draped hood on the back!
    lib.register('skate_torso', {
      voxelSize: VS,
      anchor: [4.5, 0, 3.0],
      palette: {
        w: '#f7f5ee', // crisp layered white tee peeking out at bottom + hoodie drawstrings!
        h: '#2a2e3b', // washed charcoal oversized streetwear hoodie
        H: '#3a4052', // hoodie fold / draped hood highlight
        k: '#161922', // matte black diagonal cross-body sling bag & strap
        s: '#dce4f0', // silver strap buckle!
        l: '#b6f249', // acid-lime graphic logo accent
        o: '#ff6a2b', // burnt-orange street graphic tag
      },
      slices: [
        // y=0 LAYERED WHITE LONGLINE TEE HEM PEEKING OUT! (Iconic Tokyo street layering!)
        ['.........', '.wwwwwww.', '.wwwwwww.', '.wwwwwww.', '.wwwwwww.', '.........'],
        // y=1 oversized ribbed hoodie hem
        ['.........', '.hhhhhhh.', 'hhhhhhhhh', 'hhhhhhhhh', '.hhhhhhh.', '.........'],
        // y=2..3 kangaroo front pocket bulge (+Z) + sling bag resting on back/hip!
        ['..kkkk...', 'hhhhhhhhh', 'hhhhhhhhh', 'hhhhhhhhh', 'hhHHHHHhh', '..HHHHH..'],
        ['..kkkk...', 'hhhhhhhhh', 'hhhhhhhhh', 'hhhhhhhhh', 'hHkkkkkHh', '..HHHHH..'],
        // y=4..5 washed hoodie body + diagonal cross-body bag strap + street graphic!
        ['...kkk...', 'hhhhhhhhh', 'hhhhhhhhh', 'hhhhhhhhh', 'hhhlolhhh', '....k....'],
        ['....kk...', 'hhhhhhhhh', 'hhhhhhhhh', 'hhhhhhhhh', 'hhwllkhhh', '...ks....'],
        // y=6..7 hoodie chest + white drawstrings + diagonal strap w/ silver buckle!
        ['.....k...', 'hhhhhhhhh', 'hhhhhhhhh', 'hhhhhhhhh', 'hhwHwkshh', '..w...w..'],
        ['.....k...', 'hhhhhhhhh', 'hhhhhhhhh', 'hhhhhhhhh', 'hhwHwkhhh', '..w...w..'],
        // y=8..9 broad boxy drop-shoulders + CHUNKY DRAPED HOOD piled on the back (-Z)!
        ['..HHHHH..', '.HHHHHHH.', 'HHHHHHHHH', 'HHHHHHHHH', 'HHwHHkwHH', '.........'],
        ['..HHHHH..', '.HHHHHHH.', 'HHHHHHHHH', 'HHHHHHHHH', '.HHwHwHH.', '.........'],
        // y=10 hood collar rim
        ['..HHHHH..', '..HhhhH..', '..HhhhH..', '...hhh...', '.........', '.........'],
      ],
    });

    // Skateboarder Head — Sculpted Streetwear Face (+Z front, rotated 3/4 toward street in game.js!)
    // Features: 3D protruding Wayfarer sunglasses (2 separate lenses + open nose notch + sky reflection glint
    // + side temples + gold corner rivets), tapered chin, smirk, messy dark skater bangs & ribbed knit beanie!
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
        b: '#e85d2a', // burnt-orange ribbed street fisherman beanie
        B: '#ff824d', // beanie knit rib highlight
        d: '#bf4018', // folded beanie cuff shadow
        w: '#f7f5ee', // crisp woven streetwear beanie tag!
      },
      slices: [
        // y=0 neck (z=0 back -> z=9 front +Z)
        [
          '.........', '.........', '.........', '...sss...', '...sfs...',
          '...fff...', '....f....', '.........', '.........', '.........',
        ],
        // y=1 tapered jawline, chin & back nape hair
        [
          '.........', '...hhh...', '..hhhhh..', '..hsssh..', '..sfffs..',
          '..sfffs..', '..sfffs..', '...sfs...', '....f....', '.........',
        ],
        // y=2 lower cheeks & asymmetrical confident smirk!
        [
          '.........', '..hhHhh..', '.hhfffhh.', '.hfffffh.', '.sfffffs.',
          '.sfffffs.', '..fffff..', '..fffff..', '..ffmmf..', '.........',
        ],
        // y=3 upper cheeks, subtle sculpted ears & protruding 3D nose tip (z=9, x=4)!
        [
          '..hhhhh..', '.hHhhhHh.', '.hfffffh.', '.hfffffh.', 'sfffffffs',
          'sfffffffs', '.fffffff.', '.fffffff.', '..fffff..', '....f....',
        ],
        // y=4 lower TWO-LENS Wayfarer sunglasses (open nose notch at z=9, x=4 shows real 3D bridge!)
        [
          '..hHhhH..', '.hhhhhhh.', '.hfffffh.', '.hfffffh.', 'sfffffffs',
          '.fffffff.', '.fffffff.', '.fffffff.', '.gfffffg.', '.gll.llg.',
        ],
        // y=5 upper Wayfarer sunglasses + sky-cyan glint (r) + black bridge (g) + gold rivets (a) + side temples!
        [
          '..hhhhh..', '.hHhhhHh.', '.hfffffh.', '.hfffffh.', 'gfffffffg',
          'gfffffffg', 'gfffffffg', 'gfffffffg', 'afffffffa', 'grllgrllg',
        ],
        // y=6 messy dark skater bangs peeking right above the sunglasses!
        [
          '..hHhhH..', '.hhhhhhh.', '.hHhhhHh.', '.hfffffh.', '.hfffffh.',
          '.hfffffh.', '.hfffffh.', '.hhfffhh.', '.hHhhHhh.', '..hh.hH..',
        ],
        // y=7 folded ribbed burnt-orange beanie cuff + tiny crisp white woven streetwear patch!
        [
          '..dbBbd..', '.dbBbbBd.', 'dbBbbBbBd', 'BbBbbBbBB', 'dbBbbBbBd',
          'BbBbbBbBB', 'dbBbbBbBd', 'BbBbbBwwB', '.dbBbBww.', '.........',
        ],
        // y=8 ribbed knit beanie main body
        [
          '..bBbbB..', '.bBbbbBb.', 'bBbbbbbBb', 'BbbbbbbbB', 'bBbbbbbBb',
          'BbbbbbbbB', 'bBbbbbbBb', '.bBbbbBb.', '..bBbbB..', '.........',
        ],
        // y=9 slouchy crown tapering slightly back (-Z)
        [
          '...bBb...', '..bBbbB..', '.bBbbbBb.', '.BbbbbbB.', '.bBbbbBb.',
          '.BbbbbbB.', '..bBbbB..', '...bBb...', '.........', '.........',
        ],
        // y=10 beanie knit slouch peak
        [
          '.........', '.........', '...bBb...', '..bBbbB..', '..bBbbB..',
          '...bBb...', '.........', '.........', '.........', '.........',
        ],
      ],
    });

    // ==================================================================
    // 4. URBAN TRAIL STREET PROPS (Kei-Van, Barricade, Vending, Lamp, Tree, Flag)
    // ==================================================================
    // Japanese Boxy Street Kei-Van (Jump RIGHT OVER IT in Zone 1!)
    lib.register('kei_van', {
      voxelSize: 0.21,
      anchor: 'bottom-center',
      palette: {
        t: '#1c1f28', // tires
        r: '#c2cbd6', // wheel hubs
        w: '#f0ede4', // cream van body
        b: '#32b8b0', // teal lower stripe
        g: '#384e66', // tinted cabin glass
        h: { color: '#ffe999', emissive: true }, // headlights (+X)
        l: { color: '#ff4252', emissive: true }, // tail lights (-X)
        k: '#2b303d', // bumper & roof rack
      },
      slices: [
        // y=0 wheels
        [
          '..tt........tt..',
          '................',
          '................',
          '................',
          '................',
          '..tt........tt..',
        ],
        // y=1 chassis & bumpers
        [
          'kkrkbbbbbbbbkrkk',
          'kbbbbbbbbbbbbbbk',
          'kbbbbbbbbbbbbbbk',
          'kbbbbbbbbbbbbbbk',
          'kbbbbbbbbbbbbbbk',
          'kkrkbbbbbbbbkrkk',
        ],
        // y=2 lower body + lights
        [
          'lbbbbbbbbbbbbbbh',
          'bbbbbbbbbbbbbbbb',
          'bbbbbbbbbbbbbbbb',
          'bbbbbbbbbbbbbbbb',
          'bbbbbbbbbbbbbbbb',
          'lbbbbbbbbbbbbbbh',
        ],
        // y=3 mid body
        [
          'lwwwwwwwwwwwwwwh',
          'wwwwwwwwwwwwwwww',
          'wwwwwwwwwwwwwwww',
          'wwwwwwwwwwwwwwww',
          'wwwwwwwwwwwwwwww',
          'lwwwwwwwwwwwwwwh',
        ],
        // y=4..5 cabin windows
        ...rep([
          '.gggggggggggggg.',
          'gwwwwwwwwwwwwwwg',
          'gwwwwwwwwwwwwwwg',
          'gwwwwwwwwwwwwwwg',
          'gwwwwwwwwwwwwwwg',
          '.gggggggggggggg.',
        ], 2),
        // y=6 roof
        [
          '.wwwwwwwwwwwwww.',
          '.wwwwwwwwwwwwww.',
          '.wwwwwwwwwwwwww.',
          '.wwwwwwwwwwwwww.',
          '.wwwwwwwwwwwwww.',
          '.wwwwwwwwwwwwww.',
        ],
        // y=7 roof rack bars
        [
          '..k..........k..',
          '..kkkkkkkkkkkk..',
          '................',
          '................',
          '..kkkkkkkkkkkk..',
          '..k..........k..',
        ],
      ],
    });

    // Glowing Street Vending Machine
    lib.register('vending_machine', {
      voxelSize: 0.16,
      anchor: 'bottom-center',
      palette: {
        r: '#d93842',
        R: '#f25760',
        w: '#f0ede4',
        k: '#1c202c',
        g: { color: '#9cf6ff', emissive: true },
        p: { color: '#ff8cc6', emissive: true },
        y: { color: '#ffe375', emissive: true },
      },
      slices: [
        ...rep(['rrrrrr', 'rrrrrr', 'rrrrrr', 'rkkkkr'], 2),
        ['rrrrrr', 'rrrrrr', 'rrrrrr', 'rwwwwr'],
        ['rrrrrr', 'rrrrrr', 'rrrrrr', 'rgpgyr'],
        ['rrrrrr', 'rrrrrr', 'rrrrrr', 'rygpgr'],
        ['rrrrrr', 'rrrrrr', 'rrrrrr', 'rgpgyr'],
        ['RRRRRR', 'RRRRRR', 'RRRRRR', 'RwwwwR'],
      ],
    });

    // Tall Urban Street Lamp
    lib.register('street_lamp', {
      voxelSize: 0.16,
      anchor: 'bottom-center',
      palette: {
        s: '#525969',
        k: '#262c38',
        l: { color: '#ffda88', emissive: true },
      },
      slices: [
        ['.ss.', 'ssss', 'ssss', '.ss.'],
        ...rep(['....', '.kk.', '.kk.', '....'], 14),
        ['....', '.kk.', '.kk.', '.kk.'],
        ['....', '.kk.', '.ll.', '.ll.'],
        ['....', '.kk.', '.kk.', '.kk.'],
      ],
    });

    // Roadwork Barricade with glowing amber warning beacon!
    lib.register('barricade', {
      voxelSize: 0.13,
      anchor: 'bottom-center',
      palette: {
        k: '#21252e',
        y: '#ffc836',
        b: { color: '#ff8c2b', emissive: true },
      },
      slices: [
        ['k....k', 'k....k'],
        ['k....k', 'k....k'],
        ['kykyky', 'kykyky'],
        ['ykykyk', 'ykykyk'],
        ['..bb..', '..bb..'],
      ],
    });

    // Traffic Cone
    lib.register('cone', {
      voxelSize: 0.09,
      anchor: 'bottom-center',
      palette: { o: '#ff6a26', w: '#f7f7f7', k: '#23262e' },
      slices: [
        ['kkkkk', 'koook', 'koook', 'koook', 'kkkkk'],
        ['.....', '.ooo.', '.ooo.', '.ooo.', '.....'],
        ['.....', '.www.', '.www.', '.www.', '.....'],
        ['.....', '.ooo.', '.ooo.', '.ooo.', '.....'],
        ['.....', '.....', '..w..', '.....', '.....'],
        ['.....', '.....', '..o..', '.....', '.....'],
      ],
    });

    // Urban Street Tree
    lib.register('city_tree', {
      voxelSize: 0.2,
      anchor: 'bottom-center',
      palette: {
        t: '#5a3f2f',
        T: '#73513c',
        g: '#3e8c54',
        G: '#5eb86c',
        d: '#28663d',
      },
      slices: [
        ['......', '..tt..', '.tTTt.', '.tTTt.', '..tt..', '......'],
        ...rep(['......', '......', '..tT..', '..Tt..', '......', '......'], 4),
        ['.dddd.', 'dggggd', 'dgTTgd', 'dgTTgd', 'dggggd', '.dddd.'],
        ['dggggd', 'gGGGGg', 'gGGGGg', 'gGGGGg', 'gGGGGg', 'dggggd'],
        ['.gGGg.', 'gGGGGg', 'gGGGGg', 'gGGGGg', 'gGGGGg', '.gGGg.'],
        ['......', '.GGGG.', '.GGGG.', '.GGGG.', '.GGGG.', '......'],
      ],
    });

    // Checkpoint Neon Flag Post
    lib.register('checkpoint_flag', {
      voxelSize: 0.14,
      anchor: 'bottom-center',
      palette: {
        k: '#262b36',
        c: { color: '#42f2e6', emissive: true },
        w: '#ffffff',
      },
      slices: [
        ['kk', 'kk'],
        ...rep(['kk', '..'], 11),
        ['kkcccc', '......'],
        ['kkcwwc', '......'],
        ['kkcccc', '......'],
      ],
    });

    // Chunky Japanese City Bus (for audacious multi-vehicle highway jump!)
    lib.register('city_bus', {
      voxelSize: 0.24,
      anchor: 'bottom-center',
      palette: {
        t: '#1b1e26', // tires
        r: '#d93842', // red lower livery
        w: '#f2efe6', // cream upper body
        y: '#ffc845', // stripe
        g: '#334861', // bus windows
        l: { color: '#ff4252', emissive: true },
        h: { color: '#ffe999', emissive: true },
        a: '#8c95a6', // roof AC pods
      },
      slices: [
        ['...tt..........tt...', '....................', '....................', '....................', '....................', '...tt..........tt...'],
        ['rrrrrrrrrrrrrrrrrrrr', 'rrrrrrrrrrrrrrrrrrrr', 'rrrrrrrrrrrrrrrrrrrr', 'rrrrrrrrrrrrrrrrrrrr', 'rrrrrrrrrrrrrrrrrrrr', 'rrrrrrrrrrrrrrrrrrrr'],
        ['lyyyyyyyyyyyyyyyyyyh', 'yyyyyyyyyyyyyyyyyyyy', 'yyyyyyyyyyyyyyyyyyyy', 'yyyyyyyyyyyyyyyyyyyy', 'yyyyyyyyyyyyyyyyyyyy', 'lyyyyyyyyyyyyyyyyyyh'],
        ['lwwwwwwwwwwwwwwwwwwh', 'wwwwwwwwwwwwwwwwwwww', 'wwwwwwwwwwwwwwwwwwww', 'wwwwwwwwwwwwwwwwwwww', 'wwwwwwwwwwwwwwwwwwww', 'lwwwwwwwwwwwwwwwwwwh'],
        ...rep([
          '.gg.ggg.ggg.ggg.ggg.',
          'gwwwwwwwwwwwwwwwwwwg',
          'gwwwwwwwwwwwwwwwwwwg',
          'gwwwwwwwwwwwwwwwwwwg',
          'gwwwwwwwwwwwwwwwwwwg',
          '.gg.ggg.ggg.ggg.ggg.',
        ], 2),
        rep('wwwwwwwwwwwwwwwwwwww', 6),
        ['....................', '..aaaa........aaaa..', '..aaaa........aaaa..', '..aaaa........aaaa..', '..aaaa........aaaa..', '....................'],
      ],
    });

    // Glowing Rooftop Neon Billboard (Tokyo cyberpunk sky-line vibe!)
    lib.register('neon_billboard', {
      voxelSize: 0.22,
      anchor: 'bottom-center',
      palette: {
        k: '#252a38', // steel truss
        d: '#171b28', // dark sign back
        c: { color: '#46f0ff', emissive: true },
        p: { color: '#ff528e', emissive: true },
        y: { color: '#ffe169', emissive: true },
      },
      slices: [
        ...rep(['..k........k..', '..k........k..'], 3),
        ['dddddddddddddd', 'cccccccccccccc'],
        ['dddddddddddddd', 'c..pp.yy.pp..c'],
        ['dddddddddddddd', 'c.ppp.yy.ppp.c'],
        ['dddddddddddddd', 'c..pp.yy.pp..c'],
        ['dddddddddddddd', 'c.yyy.pp.yyy.c'],
        ['dddddddddddddd', 'cccccccccccccc'],
      ],
    });

    // Rooftop Industrial HVAC Fan Unit
    lib.register('rooftop_hvac', {
      voxelSize: 0.16,
      anchor: 'bottom-center',
      palette: {
        s: '#7b8496',
        S: '#9aa4b5',
        k: '#272c38',
      },
      slices: [
        ...rep(['ssssss', 'sSSSSs', 'sSSSSs', 'sSSSSs', 'sSSSSs', 'ssssss'], 3),
        ['ssssss', 'skkkks', 'skSSks', 'skSSks', 'skkkks', 'ssssss'],
      ],
    });

    // Miniature Urban Canal Cargo Barge / Tugboat (floating beneath the 22m Mega-Gap!)
    lib.register('canal_barge', {
      voxelSize: 0.28,
      anchor: 'bottom-center',
      palette: {
        h: '#b83238', // rust-red hull
        d: '#464f61', // dark deck
        w: '#f2efe6', // white wheelhouse
        g: '#334a63', // cabin glass
        c: '#29b3a8', // teal cargo container
        y: '#f2b838', // gold cargo container
        l: { color: '#ffe885', emissive: true }, // mast light
      },
      slices: [
        ['..hhhhhhhhhhhhhh..', '.hhhhhhhhhhhhhhhh.', 'hhhhhhhhhhhhhhhhhh', '.hhhhhhhhhhhhhhhh.', '..hhhhhhhhhhhhhh..'],
        ['.dddddddddddddddd.', 'dddddddddddddddddd', 'dddddddddddddddddd', 'dddddddddddddddddd', '.dddddddddddddddd.'],
        ['..................', '..cccc.yyyy..wwww.', '..cccc.yyyy..wwww.', '..cccc.yyyy..wwww.', '..................'],
        ['..................', '..cccc.yyyy..wggw.', '..cccc.yyyy..wggw.', '..cccc.yyyy..wggw.', '..................'],
        ['..................', '.............wwww.', '.............wwww.', '.............wwww.', '..................'],
        ['..................', '...............l..', '...............l..', '..................', '..................'],
      ],
    });
  }

  global.VoxelModels = {
    registerAllModels,
    VOXEL_SIZE: 0.054,
  };
})(window);
