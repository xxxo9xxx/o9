// ============================================================================
// Miniature Pro Vert Halfpipe & Rooftop Diorama Stadium
// Exact arc-length parametrization s in [-S_MAX, +S_MAX] for silky smooth
// 90-degree vert transitions, coping launches, and re-entry landings!
// ============================================================================
(function (global) {
  'use strict';

  const FLAT_HALF = 3.8;
  const RADIUS = 4.6;
  const VERT_EXT = 0.55;
  const Y_LIP = RADIUS + VERT_EXT; // 5.15m above flat bottom
  const X_LIP = FLAT_HALF + RADIUS; // 8.4m from center

  const S_FLAT = FLAT_HALF;
  const S_CURVE = RADIUS * (Math.PI * 0.5);
  const S_VERT = VERT_EXT;
  const S_MAX = S_FLAT + S_CURVE + S_VERT; // ~11.576m
  const PIPE_DEPTH = 5.4;

  function samplePipe(s) {
    const clamped = Math.max(-S_MAX, Math.min(S_MAX, s));
    const absS = Math.abs(clamped);
    const sign = clamped >= 0 ? 1 : -1;

    let x, y, theta, zone;
    if (absS <= S_FLAT) {
      x = clamped;
      y = 0;
      theta = 0;
      zone = 'flat';
    } else if (absS <= S_FLAT + S_CURVE) {
      const u = (absS - S_FLAT) / RADIUS; // 0 .. pi/2
      x = sign * (FLAT_HALF + RADIUS * Math.sin(u));
      y = RADIUS * (1 - Math.cos(u));
      theta = sign * u;
      zone = u < 1.05 ? (sign > 0 ? 'pump_right' : 'pump_left') : (sign > 0 ? 'vert_right' : 'vert_left');
    } else {
      const v = absS - (S_FLAT + S_CURVE);
      x = sign * X_LIP;
      y = RADIUS + v;
      theta = sign * (Math.PI * 0.5);
      zone = sign > 0 ? 'vert_right' : 'vert_left';
    }

    // Inward unit normal (points from wood surface toward rider)
    const nx = -Math.sin(theta);
    const ny = Math.cos(theta);
    return { s: clamped, x, y, theta, nx, ny, zone };
  }

  function buildStripGeometry(sStart, sEnd, segs, zMin, zMax, yOffset) {
    const pos = [];
    const uvs = [];
    const idx = [];
    const off = yOffset || 0;

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const s = sStart + (sEnd - sStart) * t;
      const p = samplePipe(s);
      const px = p.x + p.nx * off;
      const py = p.y + p.ny * off;
      pos.push(px, py, zMin, px, py, zMax);
      uvs.push(t, 0, t, 1);
      if (i < segs) {
        const b = i * 2;
        idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  // Procedural CanvasTexture: Street Graffiti Side-Wall Mural (Spray clouds, drips, wildstyle tags!)
  function createGraffitiMuralTex(word, sub, bgHex, mainHex, accHex) {
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 384;
    const c = cv.getContext('2d');

    // Dark matte concrete/plywood street canvas
    c.fillStyle = bgHex || '#1e2232';
    c.fillRect(0, 0, 512, 384);

    // Subtle halftone street dot grid
    c.fillStyle = 'rgba(255,255,255,0.06)';
    for (let y = 16; y < 384; y += 22) {
      for (let x = 16; x < 512; x += 22) {
        c.beginPath();
        c.arc(x, y, 2.2, 0, Math.PI * 2);
        c.fill();
      }
    }

    // Diagonal spray paint slash stripes
    c.save();
    c.translate(256, 192);
    c.rotate(-0.18);
    c.fillStyle = accHex;
    c.globalAlpha = 0.25;
    c.fillRect(-300, -56, 600, 108);
    c.globalAlpha = 1;
    c.fillStyle = mainHex;
    c.fillRect(-300, -76, 600, 14);
    c.fillStyle = '#0c0e16';
    c.fillRect(-300, 56, 600, 10);
    c.restore();

    // Soft spray-paint cloud burst behind main tag
    const grad = c.createRadialGradient(256, 184, 18, 256, 184, 175);
    grad.addColorStop(0, mainHex + 'aa');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = grad;
    c.fillRect(0, 0, 512, 384);

    // Paint drips & spray splatter dots
    const drips = [
      [110, 236, 46], [148, 244, 68], [220, 240, 38], [312, 238, 62], [385, 232, 52],
    ];
    c.fillStyle = mainHex;
    drips.forEach(([dx, dy, len]) => {
      c.fillRect(dx - 4, dy, 8, len);
      c.beginPath();
      c.arc(dx, dy + len, 5.5, 0, Math.PI * 2);
      c.fill();
    });

    // Wildstyle tilted main graffiti lettering
    c.save();
    c.translate(256, 195);
    c.rotate(-0.11);
    c.transform(1, 0, -0.18, 1, 0, 0);
    c.font = 'italic 900 116px "Impact", "Arial Black", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';

    // Thick comic offset shadow
    c.fillStyle = '#090b12';
    c.fillText(word, 10, 12);

    // Thick black spray outline
    c.lineWidth = 18;
    c.lineJoin = 'round';
    c.strokeStyle = '#0d0f18';
    c.strokeText(word, 0, 0);

    // Vivid two-tone gradient fill
    const tg = c.createLinearGradient(0, -56, 0, 56);
    tg.addColorStop(0, '#fff9d6');
    tg.addColorStop(0.45, mainHex);
    tg.addColorStop(1, accHex);
    c.fillStyle = tg;
    c.fillText(word, 0, 0);

    // Glossy spray highlights
    c.fillStyle = 'rgba(255,255,255,0.45)';
    c.fillRect(-150, -38, 90, 7);
    c.fillRect(36, -34, 80, 7);
    c.restore();

    // Tilted sticker badge in corner
    c.save();
    c.translate(384, 66);
    c.rotate(0.14);
    c.fillStyle = '#0c0e16';
    c.fillRect(-76, -24, 152, 48);
    c.fillStyle = accHex;
    c.fillRect(-80, -28, 152, 48);
    c.strokeStyle = '#0c0e16';
    c.lineWidth = 5;
    c.strokeRect(-80, -28, 152, 48);
    c.fillStyle = '#121520';
    c.font = 'italic 900 22px "Arial Black", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(sub, -4, -3);
    c.restore();

    // Bottom hazard street-tape strip
    c.fillStyle = '#ffd15c';
    c.fillRect(0, 344, 512, 40);
    c.fillStyle = '#141722';
    for (let x = -40; x < 560; x += 48) {
      c.beginPath();
      c.moveTo(x, 344);
      c.lineTo(x + 22, 344);
      c.lineTo(x + 4, 384);
      c.lineTo(x - 18, 384);
      c.closePath();
      c.fill();
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  // Procedural CanvasTexture: Birch Plywood Skatelite Vert Ramp Surface w/ baked center lane,
  // coral pinstripes, revert zone & street chevrons (ZERO stacked overlapping meshes -> ZERO Z-fighting!)
  function createRampWoodTex() {
    const cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = 512;
    const c = cv.getContext('2d');

    // Warm birch plywood base
    c.fillStyle = '#d7b78c';
    c.fillRect(0, 0, 1024, 512);

    // Plywood sheet seams & slight panel tonal variation
    for (let i = 0; i < 16; i++) {
      c.fillStyle = i % 2 === 0 ? 'rgba(255,244,220,0.12)' : 'rgba(90,62,36,0.08)';
      c.fillRect(i * 64, 0, 64, 512);
      c.fillStyle = 'rgba(48,34,22,0.22)';
      c.fillRect(i * 64, 0, 2, 512);
    }

    // Center charcoal Skatelite riding lane baked directly into surface (y = 180..332)
    c.fillStyle = '#33384a';
    c.fillRect(0, 182, 1024, 148);
    // Subtle dark panel seams across Skatelite
    c.fillStyle = 'rgba(0,0,0,0.22)';
    for (let i = 0; i < 16; i++) c.fillRect(i * 64, 182, 2, 148);

    // Flat-bottom golden Revert Zone marker baked cleanly in the center (x = 408..616)
    c.fillStyle = 'rgba(255, 209, 92, 0.16)';
    c.fillRect(408, 192, 208, 128);
    c.strokeStyle = 'rgba(255, 209, 92, 0.45)';
    c.lineWidth = 4;
    c.setLineDash([12, 8]);
    c.strokeRect(410, 194, 204, 124);
    c.setLineDash([]);

    // Vibrant coral street pinstripes flanking the riding track
    c.fillStyle = '#ff4f5a';
    c.fillRect(0, 166, 1024, 12);
    c.fillRect(0, 334, 1024, 12);

    // Crisp amber outer rim accents
    c.fillStyle = 'rgba(255, 209, 92, 0.55)';
    c.fillRect(0, 156, 1024, 5);
    c.fillRect(0, 351, 1024, 5);

    // Subtle skate wheel scuff marks along center riding track
    c.fillStyle = 'rgba(255,255,255,0.08)';
    for (let i = 0; i < 36; i++) {
      const rx = ((i * 73) % 940) + 40;
      const ry = 196 + ((i * 37) % 116);
      c.fillRect(rx, ry, 28 + (i % 24), 3);
    }

    // Bold street-stencil chevrons pointing up both walls!
    c.strokeStyle = 'rgba(255, 94, 87, 0.42)';
    c.lineWidth = 8;
    [130, 195, 829, 894].forEach((cx) => {
      const dir = cx > 512 ? 1 : -1;
      c.beginPath();
      c.moveTo(cx - dir * 24, 56);
      c.lineTo(cx, 88);
      c.lineTo(cx - dir * 24, 120);
      c.moveTo(cx - dir * 24, 392);
      c.lineTo(cx, 424);
      c.lineTo(cx - dir * 24, 456);
      c.stroke();
    });

    const tex = new THREE.CanvasTexture(cv);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  function buildHalfpipeArena(scene, assets) {
    const group = new THREE.Group();
    scene.add(group);

    const halfD = PIPE_DEPTH * 0.5;

    // 1. Rooftop Arena Plaza Floor beneath the Halfpipe (clean Y separation -> zero Z-fighting!)
    const floorMat = new THREE.MeshLambertMaterial({ color: 0x262938 });
    const plaza = new THREE.Mesh(new THREE.BoxGeometry(84, 1.4, 52), floorMat);
    plaza.position.set(0, -1.45, -4);
    plaza.receiveShadow = true;
    group.add(plaza);

    // Concrete apron pad cleanly raised above plaza top (-0.75) and clearly below ramp bottom (-0.45)
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(30, 0.30, 11.5),
      new THREE.MeshLambertMaterial({ color: 0x353a4d })
    );
    apron.position.set(0, -0.60, -0.4);
    apron.receiveShadow = true;
    group.add(apron);

    // 2. Curved Birch Plywood Vert Riding Surface (Single clean mesh w/ baked Skatelite lane & pinstripes -> ZERO Z-fighting!)
    const woodGeo = buildStripGeometry(-S_MAX, S_MAX, 72, -halfD, halfD, 0);
    const woodMat = new THREE.MeshStandardMaterial({
      map: createRampWoodTex(),
      roughness: 0.72,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const rampSurface = new THREE.Mesh(woodGeo, woodMat);
    rampSurface.receiveShadow = true;
    group.add(rampSurface);

    // Glowing Interactive PUMP ZONES lifted cleanly with polygonOffset & depthWrite:false (ZERO flicker!)
    const pumpLeftMat = new THREE.MeshBasicMaterial({
      color: 0x48f0ff,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    const pumpRightMat = new THREE.MeshBasicMaterial({
      color: 0x48f0ff,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    const pumpLeftMesh = new THREE.Mesh(
      buildStripGeometry(-(S_FLAT + S_CURVE * 0.62), -(S_FLAT - 0.5), 18, -0.72, 0.72, 0.036),
      pumpLeftMat
    );
    const pumpRightMesh = new THREE.Mesh(
      buildStripGeometry(S_FLAT - 0.5, S_FLAT + S_CURVE * 0.62, 18, -0.72, 0.72, 0.036),
      pumpRightMat
    );
    group.add(pumpLeftMesh, pumpRightMesh);

    // 3. Solid Halfpipe Side Walls (Inner curve inset by -0.09m along -normal so it NEVER coplanar-fights rampSurface!)
    const outerX = X_LIP + 3.6;
    const shape = new THREE.Shape();
    shape.moveTo(-outerX, -0.45);
    shape.lineTo(outerX, -0.45);
    shape.lineTo(outerX, Y_LIP - 0.08);
    shape.lineTo(X_LIP + 0.09, Y_LIP - 0.08);
    for (let i = 48; i >= 0; i--) {
      const s = -S_MAX + (2 * S_MAX * i) / 48;
      const p = samplePipe(s);
      shape.lineTo(p.x - p.nx * 0.09, p.y - p.ny * 0.09);
    }
    shape.lineTo(-outerX, Y_LIP - 0.08);
    shape.closePath();

    const sideGeo = new THREE.ExtrudeGeometry(shape, { depth: PIPE_DEPTH - 0.04, bevelEnabled: false });
    sideGeo.translate(0, 0, -(halfD - 0.02));
    const sideMat = new THREE.MeshLambertMaterial({ color: 0x262b3b });
    const rampBody = new THREE.Mesh(sideGeo, sideMat);
    rampBody.castShadow = true;
    rampBody.receiveShadow = true;
    group.add(rampBody);

    // Bold Street Graffiti Mural Panels cleanly offset forward (+0.08m) -> zero Z-fighting!
    const muralLeftTex = createGraffitiMuralTex('VERT!', 'GEAR 1-5', '#1d2133', '#ff5e57', '#ffd15c');
    const muralRightTex = createGraffitiMuralTex('JAM!!', 'TOKYO', '#1d2133', '#48f0ff', '#b6f249');
    const muralGeo = new THREE.PlaneGeometry(3.25, 4.15);
    const leftMural = new THREE.Mesh(muralGeo, new THREE.MeshLambertMaterial({ map: muralLeftTex }));
    leftMural.position.set(-(X_LIP + 1.8), 2.55, halfD + 0.08);
    const rightMural = new THREE.Mesh(muralGeo, new THREE.MeshLambertMaterial({ map: muralRightTex }));
    rightMural.position.set(X_LIP + 1.8, 2.55, halfD + 0.08);
    group.add(leftMural, rightMural);

    // Wide Rooftop Graffiti Banner mounted along the back arena truss!
    const bannerTex = createGraffitiMuralTex('VERT JAM', '6-AIR PRO', '#171a29', '#ffd15c', '#ff5e57');
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 2.4),
      new THREE.MeshBasicMaterial({ map: bannerTex })
    );
    banner.position.set(0, Y_LIP + 4.4, -halfD - 1.25);
    group.add(banner);

    // 4. Polished Chrome Coping Pipes on Left & Right Lips!
    const copingGeo = new THREE.CylinderGeometry(0.11, 0.11, PIPE_DEPTH + 0.12, 16);
    copingGeo.rotateX(Math.PI * 0.5);
    const copingMat = new THREE.MeshStandardMaterial({
      color: 0xeaf2ff,
      roughness: 0.18,
      metalness: 0.88,
      emissive: 0x1e2c44,
      emissiveIntensity: 0.25,
    });
    const leftCoping = new THREE.Mesh(copingGeo, copingMat);
    leftCoping.position.set(-X_LIP, Y_LIP, 0);
    const rightCoping = new THREE.Mesh(copingGeo, copingMat);
    rightCoping.position.set(X_LIP, Y_LIP, 0);
    group.add(leftCoping, rightCoping);

    // 5. Left & Right Deck Platforms + Safety Guardrails
    const deckMat = new THREE.MeshLambertMaterial({ color: 0x3b4257 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xb9c5d8, roughness: 0.3, metalness: 0.7 });
    [-1, 1].forEach((side) => {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.14, PIPE_DEPTH), deckMat);
      deck.position.set(side * (X_LIP + 1.8), Y_LIP - 0.04, 0);
      deck.receiveShadow = true;
      group.add(deck);

      // Rear & outer safety rail bars
      const outerRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, PIPE_DEPTH), railMat);
      outerRail.position.set(side * (outerX - 0.12), Y_LIP + 1.05, 0);
      group.add(outerRail);
      const backRail = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.08, 0.08), railMat);
      backRail.position.set(side * (X_LIP + 1.8), Y_LIP + 1.05, -halfD + 0.12);
      group.add(backRail);

      [-halfD + 0.15, 0, halfD - 0.15].forEach((zp) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.1, 0.09), railMat);
        post.position.set(side * (outerX - 0.12), Y_LIP + 0.52, zp);
        group.add(post);
      });
    });

    // 6. Tall Back Altitude Reference Truss (+6m, +14m, +24m above coping for INSANE Gear 2-5 Airs!)
    const trussMat = new THREE.MeshLambertMaterial({ color: 0x2f3548 });
    [-X_LIP - 1.2, X_LIP + 1.2].forEach((tx) => {
      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.28, 30.0, 0.28), trussMat);
      pole.position.set(tx, 14.6, -halfD - 1.3);
      pole.castShadow = true;
      group.add(pole);
    });
    // Cross-beam altitude markers showing Mega-Vert height milestones!
    const altMarkers = [
      { h: 6.0, col: 0x48f0ff },  // GEAR 1-2 big air line
      { h: 14.0, col: 0xb6f249 }, // GEAR 3 skyscraper air line
      { h: 24.0, col: 0xffd15c }, // GEAR 4-5 OVERDRIVE orbital line!
    ];
    altMarkers.forEach((am) => {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry((X_LIP + 1.2) * 2, 0.08, 0.08),
        new THREE.MeshBasicMaterial({ color: am.col, transparent: true, opacity: 0.30 })
      );
      bar.position.set(0, Y_LIP + am.h, -halfD - 1.3);
      group.add(bar);
    });

    // 7. Voxel Floodlights + Stadium Point Lights
    const lampLights = [];
    [-X_LIP - 1.2, X_LIP + 1.2].forEach((fx) => {
      const head = assets.createMeshGroup('floodlight_head');
      head.position.set(fx, 29.4, -halfD - 1.1);
      head.rotation.y = fx < 0 ? 0.35 : -0.35;
      group.add(head);

      const pt = new THREE.PointLight(0xffe6b3, 1.35, 36, 1.3);
      pt.position.set(fx * 0.72, 15.5, 2.6);
      group.add(pt);
      lampLights.push(pt);
    });

    // 8. Voxel PA Speaker Stacks, Boombox & Cheering Spectators on the Decks!
    const speakers = [];
    [-1, 1].forEach((side) => {
      const spk = assets.createMeshGroup('speaker_stack');
      spk.position.set(side * (X_LIP + 2.6), Y_LIP, -halfD + 0.9);
      spk.rotation.y = side < 0 ? 0.38 : -0.38;
      group.add(spk);
      speakers.push(spk);
    });

    const boombox = assets.createMeshGroup('boombox');
    boombox.position.set(-X_LIP - 1.3, Y_LIP, -halfD + 1.1);
    boombox.rotation.y = 0.28;
    group.add(boombox);
    speakers.push(boombox);

    const spectators = [];
    const specConfigs = [
      { model: 'spectator_a', x: -X_LIP - 1.4, z: 0.9, rot: 0.45 },
      { model: 'spectator_b', x: -X_LIP - 2.3, z: -0.2, rot: 0.30 },
      { model: 'spectator_c', x: -X_LIP - 1.8, z: 1.7, rot: 0.55 },
      { model: 'spectator_b', x: X_LIP + 1.4, z: 0.9, rot: -0.45 },
      { model: 'spectator_a', x: X_LIP + 2.2, z: -0.3, rot: -0.35 },
      { model: 'spectator_c', x: X_LIP + 1.7, z: 1.7, rot: -0.55 },
    ];
    specConfigs.forEach((sc, idx) => {
      const m = assets.createMeshGroup(sc.model);
      m.position.set(sc.x, Y_LIP, sc.z);
      m.rotation.y = sc.rot;
      group.add(m);
      spectators.push({ mesh: m, homeY: Y_LIP, phase: idx * 1.15 });
    });

    // Neon Sign hanging on the back truss
    const neonSign = assets.createMeshGroup('neon_sign_vert');
    neonSign.position.set(0, Y_LIP + 1.0, -halfD - 1.5);
    group.add(neonSign);

    // Street Trees flanking the rooftop plaza
    [-15.2, 15.2].forEach((tx) => {
      const tree = assets.createMeshGroup('street_tree');
      tree.position.set(tx, -0.55, -2.6);
      group.add(tree);
    });

    // 9. Atmospheric Miniature City Skyline Backdrop (Zero overlap with ramp, clean depth!)
    const bldgGeo = new THREE.BoxGeometry(1, 1, 1);
    const winGeo = new THREE.PlaneGeometry(0.55, 0.78);
    const winMats = [
      new THREE.MeshBasicMaterial({ color: 0xffe4a0 }),
      new THREE.MeshBasicMaterial({ color: 0x8ef4ff }),
      new THREE.MeshBasicMaterial({ color: 0xff8bb5 }),
      new THREE.MeshBasicMaterial({ color: 0x262038 }),
    ];
    const skylineSpecs = [
      { x: -24, z: -16, w: 6.5, h: 24, col: 0x252038 },
      { x: -16, z: -19, w: 7.2, h: 31, col: 0x1f1c33 },
      { x: -7.5, z: -22, w: 7.6, h: 36, col: 0x2a223e },
      { x: 1.5, z: -20, w: 6.4, h: 27, col: 0x221e36 },
      { x: 9.8, z: -23, w: 8.2, h: 38, col: 0x29213c },
      { x: 18.5, z: -18, w: 6.8, h: 29, col: 0x201c34 },
      { x: 26, z: -15, w: 6.2, h: 22, col: 0x28233c },
    ];
    skylineSpecs.forEach((b, bi) => {
      const bm = new THREE.Mesh(bldgGeo, new THREE.MeshLambertMaterial({ color: b.col }));
      bm.scale.set(b.w, b.h, 5.2);
      bm.position.set(b.x, b.h * 0.5 - 3.5, b.z);
      group.add(bm);

      const cols = Math.floor(b.w / 1.15);
      const rows = Math.floor(b.h / 1.7);
      for (let r = 2; r < rows; r += 1) {
        for (let c = 0; c < cols; c++) {
          const hash = (bi * 31 + r * 17 + c * 13) % 11;
          if (hash > 6) continue;
          const wm = winMats[hash % winMats.length];
          const win = new THREE.Mesh(winGeo, wm);
          win.position.set(
            b.x - (cols - 1) * 0.52 + c * 1.04,
            -3.5 + r * 1.65,
            b.z + 2.72
          );
          group.add(win);
        }
      }
    });

    return {
      group,
      FLAT_HALF,
      RADIUS,
      VERT_EXT,
      Y_LIP,
      X_LIP,
      S_FLAT,
      S_CURVE,
      S_VERT,
      S_MAX,
      samplePipe,
      pumpLeftMat,
      pumpRightMat,
      copingMat,
      spectators,
      speakers,
      lampLights,
    };
  }

  global.HalfpipeArena = {
    FLAT_HALF,
    RADIUS,
    VERT_EXT,
    Y_LIP,
    X_LIP,
    S_FLAT,
    S_CURVE,
    S_VERT,
    S_MAX,
    samplePipe,
    buildHalfpipeArena,
  };
})(window);
