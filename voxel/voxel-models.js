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

    // Skateboard Rider Limbs — Sleek OlliOlli-inspired baggy street cargos + chunky two-tone skate sneakers!
    registerLimb('skate_thigh', 8, 3, '#2b3447', '#222a3a', null);
    lib.register('skate_shin', {
      voxelSize: VS,
      anchor: [2.0, 8.2, 2.0],
      palette: {
        m: '#2b3447', // baggy indigo-slate denim
        d: '#1f2636', // inner denim shade
        k: '#f4f0e4', // crisp white skate socks / cuff
        c: '#ff525b', // bold coral-red high-top skate sneaker!
        t: '#38e8da', // teal side stripe
        s: '#ffffff', // crisp white vulcanized waffle sole
      },
      slices: [
        // y=0 vulcanized flat white sneaker sole (slightly angled outward +Z/+X!)
        ['.....', '.ssss', '.ssss', '.ssss', '.sss.'],
        // y=1 bright coral sneaker body + teal stripe
        ['.....', '.cctc', '.cccc', '.cctc', '.....'],
        // y=2 high-top ankle collar + white sock
        ['.....', '.kkk.', '.kck.', '.kkk.', '.....'],
        // y=3..8 baggy cuffed skate trousers
        ...rep(['.....', '.mmm.', '.mdm.', '.mmm.', '.....'], 6),
      ],
    });
    registerLimb('skate_upper_arm', 6, 2, '#1f2638', '#ff525b', null); // dark street bomber sleeve + coral cuff!
    registerLimb('skate_fore_arm', 6, 2, '#f5efe2', '#f0c69f', null);  // rolled cream hoodie forearm + hand!

    // Dynamic Wind-Fluttering Street Scarf Segment (chained in 3 segments at neck!)
    lib.register('skate_scarf', {
      voxelSize: VS,
      anchor: [4.8, 1.0, 1.0], // anchored at right (+X) end so it trails backward (-X)!
      palette: {
        r: '#ff4252',
        R: '#ff7068',
        y: '#ffd15c',
      },
      slices: [
        ['yrrrr', 'yRRRR'],
        ['yRRRR', 'yrrrr'],
      ],
    });

    // BMX Rider Torso (11 voxels tall! Slim X chest + broad Z shoulders + backpack at -X)
    lib.register('bmx_torso', {
      voxelSize: VS,
      anchor: [3.0, 0, 3.5],
      palette: {
        j: '#1f2636', // dark BMX racing jersey
        J: '#2d374d', // highlight
        y: '#ffc93c', // bold gold chest stripe
        r: '#ff4e50', // accent badge
        b: '#181c26', // sleek urban hydration backpack!
        t: '#38e8da', // backpack strap
      },
      slices: [
        // y=0..1 waist (sizeZ=7, sizeX=5)
        ...rep(['.....', '..jjj', '..jjj', '..jjj', '..jjj', '..jjj', '.....'], 2),
        // y=2..4 lower jersey + backpack behind (-X)
        ...rep(['.....', '.bJJj', 'bbJJj', 'bbJJj', 'bbJJj', '.bJJj', '.....'], 3),
        // y=5..7 gold chest stripe + backpack
        ...rep(['.....', '.byyt', 'bbyyt', 'bbryt', 'bbyyt', '.byyt', '.....'], 3),
        // y=8..9 broad athletic shoulders
        ...rep(['..JJJ', '.bJJt', '.bJJt', '.bJJt', '.bJJt', '.bJJt', '..JJJ'], 2),
        // y=10 neck base
        ['.....', '.....', '..jjj', '..jjj', '..jjj', '.....', '.....'],
      ],
    });

    // BMX Rider Helmeted Head (with glowing cyan goggles & matte red-white helmet)
    lib.register('bmx_head', {
      voxelSize: VS,
      anchor: [3, 0, 3],
      palette: {
        f: '#f0c69f', // jaw/neck
        k: '#1c1f29', // strap / helmet liner
        m: '#e63c46', // red skate/BMX helmet
        M: '#ffffff', // center racing stripe
        g: { color: '#63f6ff', emissive: true }, // glowing visor goggles!
      },
      slices: [
        ['......', '..ff..', '.ffff.', '.ffff.', '..ff..', '......'],
        ['......', '.kffk.', '.ffff.', '.ffff.', '.kffk.', '......'],
        ['......', '.kkff.', '.kkfg.', '.kkfg.', '.kkff.', '......'],
        ['.mmmm.', 'mmmmfg', 'mMMmgg', 'mMMmgg', 'mmmmfg', '.mmmm.'],
        ['.mmmm.', 'mmmmmm', 'mMMmmm', 'mMMmmm', 'mmmmmm', '.mmmm.'],
        ['.mmmm.', 'mmmmmm', 'mMMmmm', 'mMMmmm', 'mmmmmm', '.mmmm.'],
        ['......', '.mmmm.', '.mMMm.', '.mMMm.', '.mmmm.', '......'],
      ],
    });

    // Skateboard Rider Torso — OlliOlli2 Sideways Open-Chest Silhouette (broad along X, facing +Z camera!)
    // Open dark street bomber jacket over crisp cream graphic tee + coral collar!
    lib.register('skate_torso', {
      voxelSize: VS,
      anchor: [3.5, 0, 2.5],
      palette: {
        j: '#1f2638', // open dark street bomber jacket
        J: '#2e3852', // jacket lapel highlight
        w: '#f7f2e4', // bright cream graphic tee inside
        c: '#ff525b', // vivid coral chest stripe / graphic
        t: '#38e8da', // cyan accent stripe
        y: '#ffd15c', // gold graphic bar
      },
      slices: [
        // y=0..1 hem (sizeX=7 wide across shoulders, sizeZ=5 chest depth)
        ...rep(['.jjjjj.', 'jjwwwjj', 'jjwwwjj', 'jjwwwjj', '.jjjjj.'], 2),
        // y=2..4 graphic tee visible cleanly facing +Z camera!
        ...rep(['.jjjjj.', 'jjwwwjj', 'jjwwwjj', 'jjcwcjj', '.jjcjj.'], 3),
        // y=5..7 bold teal/gold streetwear stripe across chest!
        ...rep(['.JJJJJ.', 'JJwwwJJ', 'JJtwtJJ', 'JJtytJJ', '.JJyJJ.'], 3),
        // y=8..9 broad athletic shoulders
        ...rep(['JJJJJJJ', 'JJwwwJJ', 'JJwwwJJ', 'JJcwcJJ', '.JJJJJ.'], 2),
        // y=10 coral hoodie collar
        ['.......', '..ccc..', '..cwc..', '..ccc..', '.......'],
      ],
    });

    // Skateboard Rider Head — Iconic Backwards Cap (visor sticking cleanly -X!) + Crisp Shades facing +X!
    lib.register('skate_head', {
      voxelSize: VS,
      anchor: [3.5, 0, 3],
      palette: {
        f: '#f2caa2', // skin
        k: '#1a1d28', // hair / dark shades
        e: { color: '#68f4ff', emissive: true }, // subtle cool lens glint
        c: '#ff525b', // bold coral snapback cap
        C: '#ff7b72', // cap highlight
        w: '#ffffff', // front panel patch
      },
      slices: [
        ['.......', '...ff..', '..ffff.', '..ffff.', '...ff..', '.......'],
        ['.......', '..kffk.', '..ffff.', '..ffff.', '..kffk.', '.......'],
        ['.......', '..kffk.', '..ffkk.', '..ffkk.', '..kffk.', '.......'],
        ['.......', '..kffk.', '..ffke.', '..ffke.', '..kffk.', '.......'],
        // Backwards snapback cap brim sticking boldly out behind (-X)!
        ['..cccc.', 'ccccccc', 'ccccccw', 'ccccccw', 'ccccccc', '..cccc.'],
        ['...ccc.', '..cCCc.', '..cCCc.', '..cCCc.', '..cCCc.', '...ccc.'],
        ['.......', '...cc..', '..cCC..', '..cCC..', '...cc..', '.......'],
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
