// ============================================================================
// URBAN VOXEL TRAIL — 602m Audacious Mega-City Downhill Trail (85m Vertical Drop!)
// Skyscraper Rooftops -> Hanging Crane Beam -> Bus+Van Highway Gap -> 30-Step Mega-Stairs
// -> Cargo Container Canyon -> 22m Canal Tugboat Mega-Jump -> Neon Bayside Finale!
// ============================================================================
(function (global) {
  'use strict';

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function createAsphaltTexture() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#383e4f';
    ctx.fillRect(0, 0, 64, 64);

    let s = 9001;
    const rng = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    for (let y = 0; y < 64; y += 4) {
      for (let x = 0; x < 64; x += 4) {
        const v = rng();
        if (v < 0.28) { ctx.fillStyle = '#444b5e'; ctx.fillRect(x, y, 4, 4); }
        else if (v > 0.78) { ctx.fillStyle = '#2e3342'; ctx.fillRect(x, y, 4, 4); }
      }
    }
    ctx.fillStyle = '#e0e4ec';
    ctx.fillRect(0, 4, 64, 3);
    ctx.fillRect(0, 57, 64, 3);
    ctx.fillStyle = '#ffc845';
    ctx.fillRect(8, 30, 22, 4);
    ctx.fillRect(42, 30, 18, 4);

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestMipmapLinearFilter;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createBuildingTexture(wallHex, winHex1, winHex2, seedInit) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = wallHex;
    ctx.fillRect(0, 0, 64, 128);

    let s = seedInit || 42;
    const rng = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

    for (let y = 8; y < 120; y += 11) {
      for (let x = 6; x < 58; x += 10) {
        const r = rng();
        if (r < 0.35) ctx.fillStyle = winHex1;
        else if (r < 0.52) ctx.fillStyle = winHex2;
        else ctx.fillStyle = '#171b29';
        ctx.fillRect(x, y, 6, 6);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.magFilter = THREE.NearestFilter;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function buildUrbanCourse(scene, assets) {
    const FINISH_X = 602;

    const segments = [
      // ZONE 1: SKYSCRAPER ROOFTOP DROP-IN & ALLEY CHASM (82m high!)
      { x0: -14, x1: 8,     y0: 82.0, y1: 82.0, kind: 'rooftop' },
      { x0: 8,   x1: 26,    y0: 82.0, y1: 75.5, kind: 'rooftop' },
      { x0: 26,  x1: 33,    y0: 75.5, y1: 78.4, kind: 'kicker', quad: true },
      // --- 11m SKYSCRAPER ALLEY CHASM (33 .. 44) ---
      { x0: 44,  x1: 68,    y0: 74.6, y1: 70.0, kind: 'rooftop' },
      { x0: 68,  x1: 73.5,  y0: 70.0, y1: 72.0, kind: 'kicker', quad: true },
      // --- HANGING SKY-CRANE BEAM GAP (73.5 .. 86, rail spans 75..96!) ---
      { x0: 86,  x1: 116,   y0: 67.2, y1: 62.6, kind: 'scaffold' },

      // ZONE 2: SCAFFOLDING CASCADE & HIGHWAY BUS+VAN JUMP!
      { x0: 116, x1: 121.5, y0: 62.6, y1: 64.2, kind: 'kicker', quad: true },
      // --- 7m SCAFFOLD DROP (121.5 .. 128.5) ---
      { x0: 128.5, x1: 154, y0: 59.6, y1: 50.6, kind: 'road' },
      { x0: 154, x1: 162,   y0: 50.6, y1: 54.1, kind: 'kicker', quad: true },
      // --- 14m BUS + KEI-VAN HIGHWAY PILEUP GAP (162 .. 176)! ---
      { x0: 176, x1: 205,   y0: 50.6, y1: 45.2, kind: 'bridge' },

      // ZONE 3: MONUMENTAL 30-STEP MEGA-STAIRS + DOUBLE-DECKER RAILS & SUBWAY PIT
      { x0: 205, x1: 248,   y0: 45.2, y1: 32.8, kind: 'stairs' },
      { x0: 248, x1: 274,   y0: 32.8, y1: 27.6, kind: 'road' },
      { x0: 274, x1: 282,   y0: 27.6, y1: 31.1, kind: 'kicker', quad: true },
      // --- 14m DEEP SUBWAY STATION PIT GAP (282 .. 296)! ---
      { x0: 296, x1: 326,   y0: 27.0, y1: 21.8, kind: 'road' },

      // ZONE 4: CARGO YARD CONTAINER CANYON & STEEP CRANE RAIL PLUNGE
      { x0: 326, x1: 333,   y0: 21.8, y1: 24.9, kind: 'kicker', quad: true },
      // --- 6m CONTAINER JUMP (333 .. 339) ---
      { x0: 339, x1: 360,   y0: 22.8, y1: 22.8, kind: 'container' },
      { x0: 360, x1: 365.5, y0: 22.8, y1: 24.8, kind: 'kicker', quad: true },
      // --- 8.5m CONTAINER-TO-CONTAINER GAP (365.5 .. 374) ---
      { x0: 374, x1: 394,   y0: 21.8, y1: 20.4, kind: 'container_gold' },
      { x0: 394, x1: 426,   y0: 20.4, y1: 12.0, kind: 'road' },

      // ZONE 5: COLOSSAL 22m CANAL MEGA-JUMP OVER TUGBOAT!!
      { x0: 426, x1: 458,   y0: 12.0, y1: 4.6,  kind: 'road' },
      { x0: 458, x1: 468,   y0: 4.6,  y1: 9.8,  kind: 'mega_kicker', quad: true },
      // --- 22m MONSTER URBAN CANAL WATER GAP (468 .. 490)! ---
      { x0: 490, x1: 546,   y0: 5.4,  y1: -3.8, kind: 'bridge' },

      // ZONE 6: BAYSIDE NEON FINALE!
      { x0: 546, x1: 554,   y0: -3.8, y1: -1.3, kind: 'kicker', quad: true },
      { x0: 554, x1: 635,   y0: -3.6, y1: -5.2, kind: 'road' },
    ];

    // Audacious Grind Rails (Hanging Crane Beam, Double-Decker Stair Rails, Plunging Crane Boom, Victory Rail!)
    const rails = [
      { x0: 48,    y0: 74.6,  x1: 64,    y1: 71.5,  name: 'ROOFTOP SKY-RAIL', style: 'cyan' },
      { x0: 75,    y0: 71.5,  x1: 96,    y1: 67.6,  name: 'HANGING CRANE BEAM', style: 'gold', hanging: true },
      { x0: 207,   y0: 45.4,  x1: 227,   y1: 39.6,  name: 'STAIR LOWER RAIL', style: 'cyan' },
      { x0: 224,   y0: 42.1,  x1: 247,   y1: 35.1,  name: 'HIGH SKY-STAIR RAIL', style: 'gold' },
      { x0: 341,   y0: 23.65, x1: 358,   y1: 23.65, name: 'CONTAINER RAIL', style: 'cyan' },
      { x0: 396,   y0: 20.6,  x1: 423,   y1: 13.5,  name: 'CRANE BOOM PLUNGE', style: 'gold' },
      { x0: 560,   y0: -2.9,  x1: 589,   y1: -3.55, name: 'NEON VICTORY RAIL', style: 'gold' },
    ];

    const checkpoints = [
      { x: 0,   y: 82.0, label: 'SKYSCRAPER ROOF' },
      { x: 100, y: 65.0, label: 'HIGHWAY BUS GAP' },
      { x: 196, y: 46.8, label: '30-STEP MEGA STAIRS' },
      { x: 316, y: 23.5, label: 'CONTAINER CANYON' },
      { x: 424, y: 12.5, label: '22m CANAL MEGA-JUMP' },
      { x: 540, y: -2.8, label: 'NEON FINALE' },
    ];

    function evalSeg(seg, x) {
      const t = clamp((x - seg.x0) / (seg.x1 - seg.x0), 0, 1);
      if (seg.quad) {
        const y = seg.y0 + (seg.y1 - seg.y0) * (0.32 * t + 0.68 * t * t);
        const dydx = ((seg.y1 - seg.y0) * (0.32 + 1.36 * t)) / (seg.x1 - seg.x0);
        return { y, dydx };
      }
      const y = seg.y0 + (seg.y1 - seg.y0) * t;
      const dydx = (seg.y1 - seg.y0) / (seg.x1 - seg.x0);
      return { y, dydx };
    }

    function sampleGround(x) {
      let best = null;
      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i];
        if (x >= seg.x0 && x <= seg.x1) {
          const res = evalSeg(seg, x);
          if (!best || res.y > best.y) {
            best = {
              solid: true,
              y: res.y,
              dydx: res.dydx,
              angle: Math.atan(res.dydx),
              kind: seg.kind,
              seg,
            };
          }
        }
      }
      if (best) return best;
      return { solid: false, y: -999, dydx: 0, angle: 0, kind: 'gap', seg: null };
    }

    function sampleRefY(x) {
      const g = sampleGround(x);
      if (g.solid) return g.y;
      let left = segments[0], right = segments[segments.length - 1];
      for (let i = 0; i < segments.length; i++) {
        if (segments[i].x1 <= x) left = segments[i];
        if (segments[i].x0 >= x) { right = segments[i]; break; }
      }
      const span = Math.max(0.1, right.x0 - left.x1);
      const t = clamp((x - left.x1) / span, 0, 1);
      return left.y1 + (right.y0 - left.y1) * t;
    }

    // =========================================================================
    // Build 3D Geometry & Audacious Mega-City Scenery
    // =========================================================================
    const trackGroup = new THREE.Group();
    scene.add(trackGroup);

    const roadWidth = 5.4;
    const asphaltTex = createAsphaltTexture();

    const concreteSideMat = new THREE.MeshStandardMaterial({ color: 0x3e4454, roughness: 0.94 });
    const kickerMat = new THREE.MeshStandardMaterial({ color: 0x767f94, roughness: 0.84 });
    const megaKickerMat = new THREE.MeshStandardMaterial({ color: 0xc93842, roughness: 0.72 });
    const kickerLipMat = new THREE.MeshStandardMaterial({ color: 0xffd15c, roughness: 0.45, metalness: 0.2 });
    const stairMat = new THREE.MeshStandardMaterial({ color: 0x9098aa, roughness: 0.88 });
    const scaffoldMat = new THREE.MeshStandardMaterial({ color: 0xb07c45, roughness: 0.9 });
    const containerTealMat = new THREE.MeshStandardMaterial({ color: 0x26a8a0, roughness: 0.72, metalness: 0.18 });
    const containerGoldMat = new THREE.MeshStandardMaterial({ color: 0xd99b2e, roughness: 0.72, metalness: 0.18 });
    const rooftopMat = new THREE.MeshStandardMaterial({ color: 0x565e73, roughness: 0.88 });
    const bridgeMat = new THREE.MeshStandardMaterial({ color: 0x677082, roughness: 0.85 });
    const railCyanMat = new THREE.MeshStandardMaterial({ color: 0x48f0ff, roughness: 0.25, metalness: 0.78 });
    const railGoldMat = new THREE.MeshStandardMaterial({ color: 0xffd659, roughness: 0.25, metalness: 0.78 });
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x222633, roughness: 0.8 });

    function buildSegmentMesh(seg) {
      const steps = seg.quad ? 10 : seg.kind === 'stairs' ? 30 : 1;
      const depth = seg.kind === 'rooftop' ? 22.0
        : seg.kind === 'container' || seg.kind === 'container_gold' ? 4.2
        : seg.kind === 'scaffold' ? 1.8
        : seg.kind === 'mega_kicker' ? 8.0
        : 4.8;

      if (seg.kind === 'stairs') {
        const sw = (seg.x1 - seg.x0) / steps;
        for (let i = 0; i < steps; i++) {
          const sx = seg.x0 + (i + 0.5) * sw;
          const topY = seg.y0 + (seg.y1 - seg.y0) * ((i + 0.5) / steps);
          const geo = new THREE.BoxGeometry(sw + 0.05, 5.2, roadWidth);
          const m = new THREE.Mesh(geo, i % 2 === 0 ? stairMat : concreteSideMat);
          m.position.set(sx, topY - 2.6, 0);
          m.castShadow = true;
          m.receiveShadow = true;
          trackGroup.add(m);
        }
        return;
      }

      const topPts = [];
      for (let i = 0; i <= steps; i++) {
        const x = seg.x0 + ((seg.x1 - seg.x0) * i) / steps;
        topPts.push({ x, y: evalSeg(seg, x).y });
      }

      const shape = new THREE.Shape();
      shape.moveTo(topPts[0].x, topPts[0].y - depth);
      for (let i = 0; i < topPts.length; i++) shape.lineTo(topPts[i].x, topPts[i].y);
      shape.lineTo(topPts[topPts.length - 1].x, topPts[topPts.length - 1].y - depth);
      shape.closePath();

      const extrudeGeo = new THREE.ExtrudeGeometry(shape, { depth: roadWidth, bevelEnabled: false });
      extrudeGeo.translate(0, 0, -roadWidth * 0.5);

      const mat = seg.kind === 'mega_kicker' ? megaKickerMat
        : seg.kind === 'kicker' ? kickerMat
        : seg.kind === 'container' ? containerTealMat
        : seg.kind === 'container_gold' ? containerGoldMat
        : seg.kind === 'scaffold' ? scaffoldMat
        : seg.kind === 'rooftop' ? rooftopMat
        : seg.kind === 'bridge' ? bridgeMat
        : concreteSideMat;

      const mesh = new THREE.Mesh(extrudeGeo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      trackGroup.add(mesh);

      // Asphalt surface strip on roads & bridges
      if (seg.kind === 'road' || seg.kind === 'bridge') {
        const len = Math.hypot(seg.x1 - seg.x0, seg.y1 - seg.y0);
        const ang = Math.atan2(seg.y1 - seg.y0, seg.x1 - seg.x0);
        const stripGeo = new THREE.PlaneGeometry(len, roadWidth - 0.16);
        const texClone = asphaltTex.clone();
        texClone.needsUpdate = true;
        texClone.repeat.set(Math.max(1, len / 6.0), 1);
        const stripMat = new THREE.MeshStandardMaterial({ map: texClone, roughness: 0.9 });
        const strip = new THREE.Mesh(stripGeo, stripMat);
        strip.position.set((seg.x0 + seg.x1) * 0.5, (seg.y0 + seg.y1) * 0.5 + 0.028, 0);
        strip.rotateZ(ang);
        strip.rotateX(-Math.PI / 2);
        strip.receiveShadow = true;
        trackGroup.add(strip);
      }

      // Bright launch lip highlight on every Kicker & Mega-Kicker!
      if (seg.kind === 'kicker' || seg.kind === 'mega_kicker') {
        const lipGeo = new THREE.BoxGeometry(0.55, 0.28, roadWidth + 0.18);
        const lip = new THREE.Mesh(lipGeo, seg.kind === 'mega_kicker' ? railGoldMat : kickerLipMat);
        lip.position.set(seg.x1 - 0.22, seg.y1 - 0.08, 0);
        trackGroup.add(lip);
      }

      // Scaffolding steel cross-legs underneath construction deck
      if (seg.kind === 'scaffold') {
        for (let sx = seg.x0 + 2; sx < seg.x1 - 1; sx += 6) {
          const sy = evalSeg(seg, sx).y;
          [-2.3, 2.3].forEach((sz) => {
            const leg = new THREE.Mesh(new THREE.BoxGeometry(0.26, 14, 0.26), cableMat);
            leg.position.set(sx, sy - 8.5, sz);
            trackGroup.add(leg);
          });
        }
      }

      // Stacked lower shipping containers underneath Container Canyon decks!
      if (seg.kind === 'container' || seg.kind === 'container_gold') {
        const subMat = seg.kind === 'container' ? containerGoldMat : containerTealMat;
        const sub = new THREE.Mesh(new THREE.BoxGeometry(seg.x1 - seg.x0, 5.2, roadWidth + 0.3), subMat);
        sub.position.set((seg.x0 + seg.x1) * 0.5, seg.y0 - 6.8, 0);
        trackGroup.add(sub);
      }
    }

    segments.forEach(buildSegmentMesh);

    // Build Grind Rails (including the Hanging Sky-Crane Beam with suspension cables!)
    rails.forEach((rail) => {
      const dx = rail.x1 - rail.x0;
      const dy = rail.y1 - rail.y0;
      const len = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      const thick = rail.hanging ? 0.32 : 0.16;
      const barGeo = new THREE.BoxGeometry(len, thick, thick);
      const bar = new THREE.Mesh(barGeo, rail.style === 'gold' ? railGoldMat : railCyanMat);
      bar.position.set((rail.x0 + rail.x1) * 0.5, (rail.y0 + rail.y1) * 0.5, 0);
      bar.rotation.z = ang;
      bar.castShadow = true;
      trackGroup.add(bar);

      if (rail.hanging) {
        // Dramatic crane suspension cables rising up into the sky!
        [0.12, 0.88].forEach((t) => {
          const px = rail.x0 + dx * t;
          const py = rail.y0 + dy * t;
          const cable = new THREE.Mesh(new THREE.BoxGeometry(0.12, 22, 0.12), cableMat);
          cable.position.set(px, py + 11, 0);
          trackGroup.add(cable);
        });
      } else {
        [0.08, 0.5, 0.92].forEach((t) => {
          const px = rail.x0 + dx * t;
          const py = rail.y0 + dy * t;
          const g = sampleGround(px);
          if (g.solid && py - g.y > 0.1) {
            const h = py - g.y;
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, h, 0.14), concreteSideMat);
            post.position.set(px, g.y + h * 0.5, 0);
            trackGroup.add(post);
          }
        });
      }
    });

    // =========================================================================
    // Audacious Urban Set-Pieces!
    // =========================================================================
    // 1. Skyscraper Start Neon Billboard + Rooftop HVAC Units!
    const startSign = assets.createMeshGroup('neon_billboard');
    startSign.position.set(4.5, 82.0, -3.1);
    trackGroup.add(startSign);

    [1.5, 52.0, 61.0].forEach((hx) => {
      const hg = sampleGround(hx);
      if (!hg.solid) return;
      const hvac = assets.createMeshGroup('rooftop_hvac');
      hvac.position.set(hx, hg.y, -2.2);
      trackGroup.add(hvac);
    });

    // 2. ZONE 2: HIGHWAY BUS + KEI-VAN DOUBLE VEHICLE JUMP (x = 162 .. 176)!
    const highwayFloor = new THREE.Mesh(new THREE.BoxGeometry(18, 2.5, roadWidth + 0.4), concreteSideMat);
    highwayFloor.position.set(169, 48.2, 0);
    trackGroup.add(highwayFloor);

    const bus = assets.createMeshGroup('city_bus');
    bus.position.set(166.2, 49.45, 0);
    trackGroup.add(bus);

    const van = assets.createMeshGroup('kei_van');
    van.position.set(172.6, 49.45, 0);
    trackGroup.add(van);

    // 3. ZONE 3: Subway Station Pit Warning Barricades (x = 282 .. 296)
    [281.5, 296.6].forEach((bx) => {
      const by = sampleRefY(bx);
      const bar = assets.createMeshGroup('barricade');
      bar.position.set(bx, by, -2.0);
      trackGroup.add(bar);
    });

    // 4. ZONE 5: COLOSSAL 22m CANAL MEGA-GAP WITH SHIMMERING WATER & FLOATING BARGE!
    const canalWater = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 46),
      new THREE.MeshStandardMaterial({
        color: 0x185c87,
        emissive: 0x0a2c47,
        roughness: 0.18,
        metalness: 0.5,
      })
    );
    canalWater.rotation.x = -Math.PI / 2;
    canalWater.position.set(479, -3.4, -5);
    trackGroup.add(canalWater);

    const barge = assets.createMeshGroup('canal_barge');
    barge.position.set(479, -3.5, 0.2);
    trackGroup.add(barge);

    // Bridge suspension towers flanking the Canal Mega-Jump!
    const towerMat = new THREE.MeshStandardMaterial({ color: 0xc93842, roughness: 0.72 });
    [467, 491].forEach((tx) => {
      const ty = sampleRefY(tx);
      const tower = new THREE.Mesh(new THREE.BoxGeometry(1.1, 20, 1.1), towerMat);
      tower.position.set(tx, ty + 6, -3.4);
      trackGroup.add(tower);
    });

    // 5. ZONE 6: Bayside Neon Finish Arch + Twin Neon Billboards (x = 602)!
    const finY = sampleRefY(FINISH_X);
    const gantryMat = new THREE.MeshStandardMaterial({ color: 0x202536, roughness: 0.65 });
    const gantryGlow = new THREE.MeshBasicMaterial({ color: 0x48f0ff });
    [-2.9, 2.9].forEach((pz) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.55, 6.0, 0.55), gantryMat);
      p.position.set(FINISH_X, finY + 3.0, pz);
      trackGroup.add(p);
    });
    const fBanner = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.1, 6.6), gantryMat);
    fBanner.position.set(FINISH_X, finY + 5.8, 0);
    trackGroup.add(fBanner);
    const fGlow = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.32, 6.2), gantryGlow);
    fGlow.position.set(FINISH_X, finY + 5.8, 0);
    trackGroup.add(fGlow);

    const endSign = assets.createMeshGroup('neon_billboard');
    endSign.position.set(FINISH_X - 9, finY, -3.3);
    trackGroup.add(endSign);

    // 6. Checkpoints
    checkpoints.forEach((cp, idx) => {
      if (idx === 0) return;
      const g = sampleGround(cp.x);
      const flag = assets.createMeshGroup('checkpoint_flag');
      flag.position.set(cp.x, g.solid ? g.y : cp.y, -2.55);
      trackGroup.add(flag);
    });

    // 7. Towering Layered Miniature Mega-City Skyline (z = -9 .. -28)
    const bldTexList = [
      createBuildingTexture('#2b3145', '#ffd685', '#78ecff', 101),
      createBuildingTexture('#3b3044', '#ffbc75', '#ff8ac6', 202),
      createBuildingTexture('#243445', '#8ef4ff', '#ffe38c', 303),
    ];
    const bldMats = bldTexList.map((tex) => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
    const roofCapMat = new THREE.MeshStandardMaterial({ color: 0x232836, roughness: 0.95 });

    let bSeed = 2027;
    const bRng = () => { bSeed = (bSeed * 16807) % 2147483647; return (bSeed - 1) / 2147483646; };

    for (let bx = -14; bx < 630; bx += 12) {
      const refY = sampleRefY(bx);
      const w = 6.2 + bRng() * 5.6;
      const h = 18 + bRng() * 28;
      const d = 5.5 + bRng() * 5.0;
      const z = -9.5 - bRng() * 14.0;
      const mat = bldMats[Math.floor(bRng() * bldMats.length)];
      const bld = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [mat, mat, roofCapMat, roofCapMat, mat, mat]);
      bld.position.set(bx, refY + h * 0.32 - 12.0, z);
      bld.receiveShadow = true;
      trackGroup.add(bld);
    }

    // Sidewalk Street Lamps, Grounded Vending Machines & Trees (always on solid plinths!)
    const lampLights = [];
    for (let lx = 6; lx < 615; lx += 28) {
      const g = sampleGround(lx);
      if (!g.solid || g.kind === 'kicker' || g.kind === 'mega_kicker' || g.kind === 'scaffold') continue;

      const lamp = assets.createMeshGroup('street_lamp');
      lamp.position.set(lx, g.y, -2.85);
      trackGroup.add(lamp);

      if (lampLights.length < 12) {
        const pt = new THREE.PointLight(0xffcb78, 2.2, 18, 1.6);
        pt.position.set(lx, g.y + 3.5, -2.0);
        trackGroup.add(pt);
        lampLights.push(pt);
      }

      const vx = lx + 5.0;
      const vg = sampleGround(vx);
      if (vg.solid && (vg.kind === 'road' || vg.kind === 'bridge')) {
        if (lx % 56 === 6) {
          const vm = assets.createMeshGroup('vending_machine');
          vm.position.set(vx, vg.y, -2.95);
          trackGroup.add(vm);
          const pad = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.4, 1.5), concreteSideMat);
          pad.position.set(vx, vg.y - 1.2, -2.95);
          trackGroup.add(pad);
        } else {
          const tree = assets.createMeshGroup('city_tree');
          tree.position.set(vx, vg.y, -3.45);
          trackGroup.add(tree);
          const planter = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.6, 1.6), concreteSideMat);
          planter.position.set(vx, vg.y - 1.3, -3.45);
          trackGroup.add(planter);
        }
      }
    }

    // Knockable cones on fast run-up stretches
    const cones = [];
    const coneXs = [18, 56, 108, 146, 190, 260, 308, 412, 444, 522, 574];
    coneXs.forEach((cx) => {
      const g = sampleGround(cx);
      if (!g.solid) return;
      const mesh = assets.createMeshGroup('cone');
      mesh.position.set(cx, g.y, 0.2);
      trackGroup.add(mesh);
      cones.push({
        mesh,
        homeX: cx, homeY: g.y,
        x: cx, y: g.y, z: 0.2,
        vx: 0, vy: 0, vz: 0,
        knocked: false,
        debrisColors: assets.get('cone').debrisColors,
      });
    });

    return {
      FINISH_X,
      segments,
      rails,
      checkpoints,
      lampLights,
      cones,
      barge,
      sampleGround,
      sampleRefY,
    };
  }

  global.UrbanCourse = {
    buildUrbanCourse,
  };
})(window);
