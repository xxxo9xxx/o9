// ============================================================================
// VOXEL VERT JAM — 6-Air Halfpipe Score Attack (Three.js + Sprite-Stacking Voxels)
// Features:
//  - Arc-length smooth Vert Halfpipe physics (90° walls, transition pumping, lip launch)
//  - Escalating GEAR 1 -> 5 OVERDRIVE risk/reward (faster speed, huge height, faster
//    spin & tighter landing window, 1.0x -> 5.0x multiplier; bail drops -2 Gears!)
//  - Cross-Air Combo Linking (Unbroken CHAIN xN, Flat-Bottom 180° Revert Bridge,
//    Fresh Variety +30%, Named Cross-Wall Line Combos, 6-Air Clean Sweep Bonus)
//  - Full 3D Pole-Vector IK Streetwear Skateboarder (3D Wayfarer sunglasses) & BMX
//  - Smartphone-Native Dual-Zone Touch Gestures + Portrait & Landscape Responsive Cam
// ============================================================================
(function () {
  'use strict';

  const TOTAL_AIRS = 6;
  const G_PIPE = 19.5;
  const G_AIR = 14.5;

  // Escalating Risk & Reward Gear Table (Gear 2+ rockets into thrilling mega-air heights!)
  const GEARS = [
    null,
    { gear: 1, name: 'GEAR 1',     mult: 1.0, pipeSpeed: 14.2, launchVy: 11.4, spinSpeed: 5.6,  landTol: 0.88, perfectWin: 0.45, col: '#48f0ff', hex: 0x48f0ff },
    { gear: 2, name: 'GEAR 2',     mult: 1.6, pipeSpeed: 17.0, launchVy: 15.2, spinSpeed: 7.2,  landTol: 0.76, perfectWin: 0.40, col: '#b6f249', hex: 0xb6f249 },
    { gear: 3, name: 'GEAR 3',     mult: 2.5, pipeSpeed: 20.2, launchVy: 19.2, spinSpeed: 8.8,  landTol: 0.66, perfectWin: 0.35, col: '#ffd15c', hex: 0xffd15c },
    { gear: 4, name: 'GEAR 4',     mult: 3.8, pipeSpeed: 23.6, launchVy: 23.6, spinSpeed: 10.6, landTol: 0.56, perfectWin: 0.30, col: '#ff8243', hex: 0xff8243 },
    { gear: 5, name: 'OVERDRIVE!', mult: 6.0, pipeSpeed: 27.2, launchVy: 28.5, spinSpeed: 12.8, landTol: 0.48, perfectWin: 0.26, col: '#ffe86e', hex: 0xffe066 },
  ];

  const ATMOSPHERES = [
    {
      name: '夕暮れ',
      bg: 0x24152e,
      fogColor: 0x3a2042,
      fogDensity: 0.0085,
      hemiSky: 0xffb67a,
      hemiGround: 0x3b2740,
      hemiIntensity: 0.92,
      dirColor: 0xffa85e,
      dirIntensity: 1.38,
      dirOffset: [12, 22, 16],
      lampIntensity: 1.45,
    },
    {
      name: 'ネオン',
      bg: 0x0b0f22,
      fogColor: 0x101833,
      fogDensity: 0.010,
      hemiSky: 0x5c84ff,
      hemiGround: 0x28143c,
      hemiIntensity: 0.72,
      dirColor: 0x89d6ff,
      dirIntensity: 0.98,
      dirOffset: [8, 22, 16],
      lampIntensity: 2.35,
    },
    {
      name: '晴天',
      bg: 0x67b6f0,
      fogColor: 0x9cd3f8,
      fogDensity: 0.006,
      hemiSky: 0xeaf7ff,
      hemiGround: 0x6f685f,
      hemiIntensity: 1.08,
      dirColor: 0xfff5dc,
      dirIntensity: 1.42,
      dirOffset: [14, 26, 18],
      lampIntensity: 0.25,
    },
  ];

  const RIDES = [
    { id: 'bmx', name: 'BMX', isBmx: true },
    { id: 'skate', name: 'SKATE', isBmx: false },
  ];

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function randRange(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }
  function wrapAngle(a) {
    let r = (a + Math.PI) % (Math.PI * 2);
    if (r < 0) r += Math.PI * 2;
    return r - Math.PI;
  }
  function wrapHalfTurn(a) {
    let r = (a + Math.PI * 0.5) % Math.PI;
    if (r < 0) r += Math.PI;
    return r - Math.PI * 0.5;
  }

  // Analytical 2-Bone IK (BMX XY plane)
  function solve2BoneIK(ox, oy, tx, ty, L1, L2, bendSign) {
    const dx = tx - ox;
    const dy = ty - oy;
    const dist = clamp(Math.hypot(dx, dy), Math.abs(L1 - L2) + 0.015, L1 + L2 - 0.012);
    const base = Math.atan2(dx, -dy);
    const cosA = clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1);
    const cosB = clamp((L1 * L1 + L2 * L2 - dist * dist) / (2 * L1 * L2), -1, 1);
    const A = Math.acos(cosA);
    const B = Math.acos(cosB);
    return { a1: base + bendSign * A, a2: -bendSign * (Math.PI - B) };
  }

  // True 3D Pole-Vector 2-Bone IK (Streetwear Skateboarder knees +Z, elbows -Z, flat-sole ankles!)
  const _ikDiff = new THREE.Vector3();
  const _ikU = new THREE.Vector3();
  const _ikPole = new THREE.Vector3();
  const _ikKnee = new THREE.Vector3();
  const _ikDir1 = new THREE.Vector3();
  const _ikDir2 = new THREE.Vector3();
  const _ikX = new THREE.Vector3();
  const _ikY = new THREE.Vector3();
  const _ikZ = new THREE.Vector3();
  const _ikMat = new THREE.Matrix4();
  const _ikQ1 = new THREE.Quaternion();
  const _ikQ2 = new THREE.Quaternion();
  const _ikQ1Inv = new THREE.Quaternion();
  const _ikQ2Inv = new THREE.Quaternion();
  const _ikQFoot = new THREE.Quaternion();
  const _ikEuler = new THREE.Euler(0, 0, 0, 'YXZ');

  function solve3DLimbIK(upperPivot, lowerPivot, origin, target, L1, L2, poleVec, anklePivot, footEuler) {
    _ikDiff.subVectors(target, origin);
    const rawDist = _ikDiff.length();
    const dist = clamp(rawDist, Math.abs(L1 - L2) + 0.012, L1 + L2 - 0.008);
    if (rawDist < 1e-5) _ikU.set(0, -1, 0);
    else _ikU.copy(_ikDiff).multiplyScalar(1 / rawDist);

    const cosA = clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1);
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));

    _ikPole.copy(poleVec).addScaledVector(_ikU, -poleVec.dot(_ikU));
    if (_ikPole.lengthSq() < 1e-6) _ikPole.set(0, 0, 1).addScaledVector(_ikU, -_ikU.z);
    _ikPole.normalize();

    _ikKnee.copy(origin).addScaledVector(_ikU, L1 * cosA).addScaledVector(_ikPole, L1 * sinA);

    _ikDir1.subVectors(_ikKnee, origin).normalize();
    _ikY.copy(_ikDir1).negate();
    _ikX.crossVectors(_ikY, _ikPole);
    if (_ikX.lengthSq() < 1e-6) _ikX.set(1, 0, 0); else _ikX.normalize();
    _ikZ.crossVectors(_ikX, _ikY).normalize();
    _ikMat.makeBasis(_ikX, _ikY, _ikZ);
    _ikQ1.setFromRotationMatrix(_ikMat);
    upperPivot.quaternion.copy(_ikQ1);

    _ikDir2.subVectors(target, _ikKnee).normalize();
    _ikY.copy(_ikDir2).negate();
    _ikX.crossVectors(_ikY, _ikPole);
    if (_ikX.lengthSq() < 1e-6) _ikX.set(1, 0, 0); else _ikX.normalize();
    _ikZ.crossVectors(_ikX, _ikY).normalize();
    _ikMat.makeBasis(_ikX, _ikY, _ikZ);
    _ikQ2.setFromRotationMatrix(_ikMat);

    _ikQ1Inv.copy(_ikQ1).invert();
    lowerPivot.quaternion.copy(_ikQ1Inv).multiply(_ikQ2);

    if (anklePivot && footEuler) {
      _ikQFoot.setFromEuler(footEuler);
      _ikQ2Inv.copy(_ikQ2).invert();
      anklePivot.quaternion.copy(_ikQ2Inv).multiply(_ikQFoot);
    }
  }

  // =========================================================================
  // Main Halfpipe Game
  // =========================================================================
  class VoxelVertJamGame {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.gCanvas = document.getElementById('gesture-canvas');
      this.gCtx = this.gCanvas ? this.gCanvas.getContext('2d') : null;
      this.gestureTrails = [];
      this.audio = new window.VertAudio();

      this.atmIdx = 0;
      this.rideIdx = 1; // Showcase streetwear Skateboarder with 3D sunglasses first!
      this.pixelMode = false;
      this.freezePhotoMode = false;
      this.freezeOrbit = 0;
      this.paused = false;
      this.state = 'title'; // 'title' | 'playing' | 'finished'

      this.coach = { pumped: false, tricked: false, stomped: false, reverted: false };
      this.bestData = this._loadBest();

      this.elapsed = 0;
      this.lastFrameTs = performance.now();
      this.shakeMag = 0;
      this.slowMoTimer = 0;
      this.hitStopTimer = 0;
      this.comicFreezeTimer = 0;
      this.comicWall = 1;
      this.fovPunch = 0;
      this.crowdHype = 0;
      this.speakerPulse = 0;
      this.trickBuffer = null;
      this._projVec = new THREE.Vector3();

      this.input = { pump: false, spinLeft: false, spinRight: false, flipUp: false, flipDown: false };
      this.leftPtr = null;
      this.rightPtr = null;
      this.keys = Object.create(null);
      this.landRings = [];

      this._bindUI();
      this._initRenderer();
      this._initVoxelAssets();
      this._initSceneAndArena();
      this._initParticles();
      this._initArticulatedRig();
      this._bindInput();

      this.applyAtmosphere(0);
      this.selectRide(1);
      this._resetRun();
      this._updateTechStatsHUD();

      requestAnimationFrame((ts) => this._loop(ts));
    }

    _initRenderer() {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        powerPreference: 'high-performance',
      });
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.15;
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 1.2, 220);
      this.camTarget = new THREE.Vector3(0, 3.2, 0);
      this.camPosCur = new THREE.Vector3(0, 6.2, 24.5);

      this._resize();
      window.addEventListener('resize', () => this._resize());
    }

    _resize() {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const aspect = w / Math.max(1, h);
      const isPhoneLandscape = w > h && h <= 500;
      this.camera.aspect = aspect;
      this.camera.fov = aspect < 0.85 ? 52 : isPhoneLandscape ? 41 : 38;
      this.camera.updateProjectionMatrix();

      if (this.gCanvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        this.gCanvas.width = Math.max(1, Math.floor(w * dpr));
        this.gCanvas.height = Math.max(1, Math.floor(h * dpr));
        this.gCanvas.style.width = `${w}px`;
        this.gCanvas.style.height = `${h}px`;
        if (this.gCtx) this.gCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      if (this.pixelMode) {
        const sc = 0.36;
        this.renderer.setPixelRatio(1);
        this.renderer.setSize(Math.max(220, Math.floor(w * sc)), Math.max(160, Math.floor(h * sc)), false);
        this.canvas.classList.add('pixelated');
      } else {
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.renderer.setSize(w, h, false);
        this.canvas.classList.remove('pixelated');
      }
    }

    _initVoxelAssets() {
      this.assets = new window.VoxelEngine.VoxelAssetLibrary();
      window.VoxelModels.registerAllModels(this.assets);
    }

    _initSceneAndArena() {
      this.hemiLight = new THREE.HemisphereLight(0xffb67a, 0x3b2740, 0.92);
      this.scene.add(this.hemiLight);

      this.dirLight = new THREE.DirectionalLight(0xffa85e, 1.38);
      this.dirLight.castShadow = true;
      this.dirLight.shadow.mapSize.width = 2048;
      this.dirLight.shadow.mapSize.height = 2048;
      const d = 18;
      this.dirLight.shadow.camera.left = -d;
      this.dirLight.shadow.camera.right = d;
      this.dirLight.shadow.camera.top = d;
      this.dirLight.shadow.camera.bottom = -d;
      this.dirLight.shadow.camera.near = 2;
      this.dirLight.shadow.camera.far = 64;
      this.dirLight.shadow.bias = -0.0008;
      this.scene.add(this.dirLight);
      this.scene.add(this.dirLight.target);

      this.arena = window.HalfpipeArena.buildHalfpipeArena(this.scene, this.assets);
    }

    _initParticles() {
      this.MAX_SPARKS = 360;
      const geo = new THREE.BoxGeometry(0.10, 0.10, 0.10);
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      this.sparkMesh = new THREE.InstancedMesh(geo, mat, this.MAX_SPARKS);
      this.sparkMesh.frustumCulled = false;

      this._dummy = new THREE.Object3D();
      this._tmpColor = new THREE.Color();
      this._zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
      this.sparks = [];
      this.sparkCursor = 0;

      for (let i = 0; i < this.MAX_SPARKS; i++) {
        this.sparkMesh.setMatrixAt(i, this._zeroMat);
        this.sparkMesh.setColorAt(i, this._tmpColor.setHex(0xffffff));
        this.sparks.push({ alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, scale: 1, life: 0, maxLife: 1 });
      }
      this.sparkMesh.instanceMatrix.needsUpdate = true;
      this.sparkMesh.instanceColor.needsUpdate = true;
      this.scene.add(this.sparkMesh);
    }

    spawnSparks(x, y, z, colors, count, speedMul) {
      const sp = speedMul || 1;
      for (let i = 0; i < count; i++) {
        const idx = this.sparkCursor;
        this.sparkCursor = (this.sparkCursor + 1) % this.MAX_SPARKS;
        const p = this.sparks[idx];
        const ang = Math.random() * Math.PI * 2;
        p.alive = true;
        p.x = x + randRange(-0.22, 0.22);
        p.y = y + randRange(-0.1, 0.28);
        p.z = z + randRange(-0.22, 0.22);
        p.vx = Math.cos(ang) * randRange(1.6, 5.4) * sp;
        p.vy = randRange(1.6, 6.2) * sp;
        p.vz = Math.sin(ang) * randRange(1.2, 3.6) * sp;
        p.rx = Math.random() * 6;
        p.ry = Math.random() * 6;
        p.scale = randRange(0.7, 1.45);
        p.maxLife = randRange(0.26, 0.65);
        p.life = p.maxLife;
        this._tmpColor.set(pick(colors));
        this.sparkMesh.setColorAt(idx, this._tmpColor);
      }
      this.sparkMesh.instanceColor.needsUpdate = true;
    }

    _spawnLandRing(x, y, colorHex, radius) {
      const geo = new THREE.RingGeometry(0.28, radius || 1.45, 28);
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, 0.2);
      this.scene.add(m);
      this.landRings.push({ mesh: m, mat, life: 0.36, maxLife: 0.36 });
    }

    // =========================================================================
    // Articulated 3D IK Skateboarder & BMX Rig
    // =========================================================================
    _initArticulatedRig() {
      this.playerRoot = new THREE.Group();
      this.pitchGroup = new THREE.Group();
      this.playerRoot.add(this.pitchGroup);

      // Re-entry Landing Timing Ring right at the coping lip!
      const trGeo = new THREE.RingGeometry(0.68, 0.88, 32);
      this.timingRingMat = new THREE.MeshBasicMaterial({
        color: 0x48f0ff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.timingRing = new THREE.Mesh(trGeo, this.timingRingMat);
      this.scene.add(this.timingRing);

      // In-air pitch alignment arc under rider (green/gold = safe stomp, red = danger!)
      const alignGeo = new THREE.RingGeometry(1.18, 1.28, 28, 1, -0.5, 1.0);
      this.alignMat = new THREE.MeshBasicMaterial({ color: 0x48f0ff, transparent: true, opacity: 0, side: THREE.DoubleSide });
      this.alignIndicator = new THREE.Mesh(alignGeo, this.alignMat);
      this.alignIndicator.rotation.z = -Math.PI * 0.5;
      this.alignIndicator.position.set(0, 0.9, 0);
      this.pitchGroup.add(this.alignIndicator);

      this.vehicleGroup = new THREE.Group();
      this.riderGroup = new THREE.Group();
      this.pitchGroup.add(this.vehicleGroup);
      this.pitchGroup.add(this.riderGroup);

      this.scene.add(this.playerRoot);
    }

    selectRide(index) {
      this.rideIdx = (index + RIDES.length) % RIDES.length;
      const ride = RIDES[this.rideIdx];
      const VS = window.VoxelModels.VOXEL_SIZE;

      const clearG = (g) => { while (g.children.length) g.remove(g.children[0]); };
      clearG(this.vehicleGroup);
      clearG(this.riderGroup);
      this.riderGroup.rotation.set(0, 0, 0);
      this.vehicleGroup.rotation.set(0, 0, 0);

      if (ride.isBmx) {
        this.L_THIGH = 7.2 * VS;
        this.L_SHIN  = 8.2 * VS;
        this.L_UARM  = 5.4 * VS;
        this.L_FARM  = 5.4 * VS;
      } else {
        this.L_THIGH = 6.7 * VS;
        this.L_SHIN  = 6.2 * VS;
        this.L_UARM  = 5.0 * VS;
        this.L_FARM  = 5.0 * VS;
      }

      const prefix = ride.isBmx ? 'bmx' : 'skate';
      this.skel = {
        hips: new THREE.Group(),
        torsoPivot: new THREE.Group(),
        headPivot: new THREE.Group(),
        legs: [],
        arms: [],
        beltSegs: [],
      };
      this.riderGroup.add(this.skel.hips);

      this.skel.torsoPivot.add(this.assets.createMeshGroup(`${prefix}_torso`));
      this.skel.hips.add(this.skel.torsoPivot);

      this.skel.headPivot.position.set(0.0, 9.9 * VS, 0);
      this.skel.headPivot.rotation.order = 'YXZ';
      this.skel.headPivot.add(this.assets.createMeshGroup(`${prefix}_head`));
      this.skel.torsoPivot.add(this.skel.headPivot);

      if (ride.isBmx) {
        [0.13, -0.13].forEach((zOff) => {
          const thighPivot = new THREE.Group();
          thighPivot.position.set(0, 0.02, zOff);
          thighPivot.add(this.assets.createMeshGroup('bmx_thigh'));
          const shinPivot = new THREE.Group();
          shinPivot.position.set(0, -this.L_THIGH, 0);
          shinPivot.add(this.assets.createMeshGroup('bmx_shin'));
          thighPivot.add(shinPivot);
          this.skel.hips.add(thighPivot);
          this.skel.legs.push({ thighPivot, shinPivot, xOff: 0, zOff });
        });
        [0.21, -0.21].forEach((zOff) => {
          const upperPivot = new THREE.Group();
          upperPivot.position.set(0.03, 9.0 * VS, zOff);
          upperPivot.add(this.assets.createMeshGroup('bmx_upper_arm'));
          const forePivot = new THREE.Group();
          forePivot.position.set(0, -this.L_UARM, 0);
          forePivot.add(this.assets.createMeshGroup('bmx_fore_arm'));
          upperPivot.add(forePivot);
          this.skel.torsoPivot.add(upperPivot);
          this.skel.arms.push({ upperPivot, forePivot, xOff: 0.03, zOff });
        });
      } else {
        [{ xOff: -0.118, zOff: 0 }, { xOff: 0.118, zOff: 0 }].forEach((cfg) => {
          const thighPivot = new THREE.Group();
          thighPivot.position.set(cfg.xOff, 0.01, cfg.zOff);
          thighPivot.add(this.assets.createMeshGroup('skate_thigh'));
          const shinPivot = new THREE.Group();
          shinPivot.position.set(0, -this.L_THIGH, 0);
          shinPivot.add(this.assets.createMeshGroup('skate_shin'));
          thighPivot.add(shinPivot);
          const anklePivot = new THREE.Group();
          anklePivot.position.set(0, -this.L_SHIN, 0);
          anklePivot.add(this.assets.createMeshGroup('skate_foot'));
          shinPivot.add(anklePivot);
          this.skel.hips.add(thighPivot);
          this.skel.legs.push({ thighPivot, shinPivot, anklePivot, xOff: cfg.xOff, zOff: cfg.zOff });
        });
        [{ xOff: -0.228, zOff: 0 }, { xOff: 0.228, zOff: 0 }].forEach((cfg) => {
          const upperPivot = new THREE.Group();
          upperPivot.position.set(cfg.xOff, 8.7 * VS, cfg.zOff);
          upperPivot.add(this.assets.createMeshGroup('skate_upper_arm'));
          const forePivot = new THREE.Group();
          forePivot.position.set(0, -this.L_UARM, 0);
          forePivot.add(this.assets.createMeshGroup('skate_fore_arm'));
          upperPivot.add(forePivot);
          this.skel.torsoPivot.add(upperPivot);
          this.skel.arms.push({ upperPivot, forePivot, xOff: cfg.xOff, zOff: cfg.zOff });
        });
        let parentNode = this.skel.hips;
        for (let s = 0; s < 2; s++) {
          const segPivot = new THREE.Group();
          if (s === 0) segPivot.position.set(-0.15, 0.04, 0.14);
          else segPivot.position.set(0, -4.1 * VS, 0);
          segPivot.add(this.assets.createMeshGroup('skate_belt', { castShadow: false }));
          parentNode.add(segPivot);
          this.skel.beltSegs.push(segPivot);
          parentNode = segPivot;
        }
      }

      this.veh = {};
      if (ride.isBmx) {
        const headPivot = new THREE.Group();
        headPivot.position.set(0.38, 0.36, 0);
        this.vehicleGroup.add(headPivot);
        this.veh.bmxFramePivot = headPivot;
        headPivot.add(this.assets.createMeshGroup('bmx_frame'));

        const rearWheelPivot = new THREE.Group();
        rearWheelPivot.position.set(-14.0 * VS, 0, 0);
        rearWheelPivot.add(this.assets.createMeshGroup('bmx_wheel'));
        headPivot.add(rearWheelPivot);
        this.veh.rearWheel = rearWheelPivot;

        const crankPivot = new THREE.Group();
        crankPivot.position.set(-7.0 * VS, 0, 0);
        const crankL = this.assets.createMeshGroup('bmx_crank');
        crankL.position.z = 0.14;
        const crankR = this.assets.createMeshGroup('bmx_crank');
        crankR.position.z = -0.14;
        crankR.rotation.z = Math.PI;
        crankPivot.add(crankL, crankR);
        headPivot.add(crankPivot);
        this.veh.crankPivot = crankPivot;

        const forkSteerBase = new THREE.Group();
        forkSteerBase.position.set(0.42, 0.87, 0);
        forkSteerBase.rotation.z = 0.22;
        this.vehicleGroup.add(forkSteerBase);
        const forkSpinPivot = new THREE.Group();
        forkSteerBase.add(forkSpinPivot);
        forkSpinPivot.add(this.assets.createMeshGroup('bmx_fork'));
        this.veh.bmxForkPivot = forkSpinPivot;

        const frontWheelPivot = new THREE.Group();
        frontWheelPivot.position.set(0, -9.0 * VS, 0);
        frontWheelPivot.add(this.assets.createMeshGroup('bmx_wheel'));
        forkSpinPivot.add(frontWheelPivot);
        this.veh.frontWheel = frontWheelPivot;
      } else {
        const deckPivot = new THREE.Group();
        deckPivot.position.set(0, 0.12, 0);
        deckPivot.add(this.assets.createMeshGroup('skate_deck'));
        this.vehicleGroup.add(deckPivot);
        this.veh.deckPivot = deckPivot;
      }

      document.querySelectorAll('.ride-choice').forEach((el) => {
        el.classList.toggle('active', Number(el.dataset.ride) === this.rideIdx);
      });
      const optSkate = document.getElementById('opt-ride-skate');
      const optBmx = document.getElementById('opt-ride-bmx');
      if (optSkate) optSkate.classList.toggle('active', !ride.isBmx);
      if (optBmx) optBmx.classList.toggle('active', ride.isBmx);

      this.skPose = null;
      this._updateDynamicButtonLabels();
    }

    // =========================================================================
    // Reset Run / Start Contest Run
    // =========================================================================
    _resetRun() {
      const A = this.arena;
      this.run = {
        score: 0,
        airIndex: 0, // 0..5 (6 jump chances!)
        airLog: [],  // { airNum, score, grade, gear, gearMult, chain, freshBonus, peakH, mainTrick, tricks }
        gear: 1,
        maxGear: 1,
        maxHeight: 0,
        chain: 1,
        maxChain: 1,
        perfects: 0,
        bails: 0,
        bestAir: 0,
        lastAirTricks: [],
        lastAirHadFlip: false,
        allUsedTricks: new Set(),
        trickCounts: Object.create(null),
      };

      this.comicFreezeTimer = 0;
      if (this.ui && this.ui.comicSplash) this.ui.comicSplash.classList.add('hidden');
      if (this.ui && this.ui.resultAirDetail) this.ui.resultAirDetail.classList.add('hidden');

      this.rider = {
        mode: 'pipe', // 'pipe' | 'air' | 'bail' | 'celebrate'
        s: this.state === 'title' ? 0 : -(A.S_MAX - 0.8),
        vs: this.state === 'title' ? 0 : 9.6, // Drops smoothly down Left Wall toward Right Wall!
        dir: 1,       // +1 moving right, -1 moving left
        bmxYaw: 0,    // smoothly turns 0 <-> PI at apex of BMX airs
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        pitch: 0,
        airWall: 1,   // +1 Right wall, -1 Left wall
        airTime: 0,
        airPeakH: 0,
        flipAngle: 0,
        flipAccum: 0,
        airFlipsDone: 0,
        airFlipDir: 0,      // +1 backflip, -1 frontflip
        spinY: 0,           // Horizontal spin angle around body axis!
        spinAccum: 0,
        airSpinDeg: 0,      // Total horizontal spin degrees (180, 360, 540, 720!)
        wasFlipping: false,
        wasHorizSpinning: false,
        airTricks: [],      // { kind, name, category, pts, sig, varietyTag }
        airTrickSet: new Set(),
        airBasePts: 0,
        airMult: 0,
        airComboNames: [],
        lineBonusAwarded: false,
        activeTrick: null,
        flipCycle: 0,
        whipCycle: 0,
        landTapTimer: 0,
        lipPopTimer: 0,
        pumpCharge: 0,
        pumpMaxed: false,
        pumpReleaseBonus: 0,
        pumpCooldown: 0,
        wasPumping: false,
        wasSpinning: false,
        levelLockTimer: 0,
        crouchAmt: 0,
        cogSpringY: 0,
        cogVelY: 0,
        olliePopTimer: 0,
        revertTimer: 0,
        revertYaw: 0,
        flatBridgeDone: false,
        manualMode: false,
        wheelAngle: 0,
        pedalAngle: 0,
        bailTimer: 0,
      };

      const p = A.samplePipe(this.rider.s);
      this.rider.x = p.x;
      this.rider.y = p.y;
      this.rider.pitch = p.theta;
      this.playerRoot.position.set(p.x, p.y, 0);
      this.pitchGroup.rotation.set(0, 0, p.theta);
      this.riderGroup.rotation.set(0, 0, 0);
      this.vehicleGroup.rotation.set(0, 0, 0);
      this.vehicleGroup.position.set(0, 0, 0);
      this.skPose = null;

      this._updateArticulatedPose(0.016);
      this._refreshGearHUD(false);
      this._refreshHitsHUD();
      this._updateComboHUD();
      this._updateDynamicButtonLabels();
    }

    startRun() {
      this.freezePhotoMode = false;
      this.paused = false;
      document.body.classList.remove('photo-mode');
      this.state = 'playing';
      this.ui.titleScreen.classList.add('hidden');
      this.ui.resultScreen.classList.add('hidden');
      this.ui.menuScreen.classList.add('hidden');
      this.ui.hud.classList.remove('hidden');
      this.ui.btnPhoto.classList.remove('hidden');
      this.ui.btnPhoto.textContent = '📷';
      this.ui.btnPhoto.classList.remove('active-photo');
      this._resetRun();
      const isPortrait = window.innerWidth < window.innerHeight;
      this.camTarget.set(0, isPortrait ? 2.1 : 3.0, 0);
      this.camPosCur.set(0, isPortrait ? 5.2 : 5.8, isPortrait ? 24.8 : 24.5);
      this._showCallout('DROP IN!! — 6 AIRS', 'gold');
      this.audio.launch(1, false);
    }

    // =========================================================================
    // Articulated 3D IK Pose & Signature Tricks (Skateboarder + BMX)
    // =========================================================================
    _updateArticulatedPose(dt) {
      const r = this.rider;
      const ride = RIDES[this.rideIdx];
      const VS = window.VoxelModels.VOXEL_SIZE;

      r.cogVelY += (-r.cogSpringY * 145 - r.cogVelY * 14) * dt;
      r.cogSpringY = clamp(r.cogSpringY + r.cogVelY * dt, -0.22, 0.22);
      if (r.olliePopTimer > 0) r.olliePopTimer = Math.max(0, r.olliePopTimer - dt);
      if (r.revertTimer > 0) {
        r.revertTimer = Math.max(0, r.revertTimer - dt);
        r.revertYaw = Math.sin((1 - r.revertTimer / 0.28) * Math.PI) * Math.PI;
      } else {
        r.revertYaw = 0;
      }

      const speedAbs = r.mode === 'pipe' ? Math.abs(r.vs) : Math.hypot(r.vx, r.vy);
      r.wheelAngle -= speedAbs * dt * 2.5 * r.dir;

      const wantCrouch = (r.mode === 'pipe' && this.input.pump) ? 1 : 0;
      r.crouchAmt = lerp(r.crouchAmt, wantCrouch, Math.min(1, dt * 11));

      let trk = null;
      let trkP = 0;
      let trkEnv = 0;
      if (r.activeTrick) {
        r.activeTrick.elapsed += dt;
        trk = r.activeTrick.kind;
        trkP = clamp(r.activeTrick.elapsed / r.activeTrick.duration, 0, 1);
        // Snappy arcade attack & longer iconic apex hold so extreme poses read unmistakably!
        trkEnv = Math.pow(Math.sin(trkP * Math.PI), 0.72);
        if (trkP >= 1) {
          r.activeTrick = null;
          trk = null;
          trkEnv = 0;
        }
      }

      if (ride.isBmx) {
        // Smooth 180° Vert Air Turn + Player Horizontal Spin
        const targetYaw = r.dir >= 0 ? 0 : Math.PI;
        r.bmxYaw = lerp(r.bmxYaw, targetYaw, Math.min(1, dt * 9.5));
        const totalBmxYaw = r.bmxYaw + (r.mode === 'air' ? r.spinY : 0);
        this.riderGroup.rotation.y = totalBmxYaw;
        this.vehicleGroup.rotation.y = totalBmxYaw;

        if (this.veh.rearWheel) this.veh.rearWheel.rotation.z = r.wheelAngle;
        if (this.veh.frontWheel) this.veh.frontWheel.rotation.z = r.wheelAngle;

        const isPedaling = r.mode === 'pipe' && this.input.pump;
        if (isPedaling) r.pedalAngle -= dt * 11.5;
        if (this.veh.crankPivot) this.veh.crankPivot.rotation.z = r.pedalAngle;

        if (this.veh.bmxForkPivot) {
          if (trk === 'barspin') this.veh.bmxForkPivot.rotation.y = trkP * Math.PI * 2;
          else if (trk === 'xup') this.veh.bmxForkPivot.rotation.y = trkEnv * Math.PI * 1.08;
          else if (trk === 'toboggan') this.veh.bmxForkPivot.rotation.y = trkEnv * 1.45;
          else this.veh.bmxForkPivot.rotation.y = 0;
        }
        if (this.veh.bmxFramePivot) {
          if (trk === 'tailwhip') this.veh.bmxFramePivot.rotation.y = trkP * Math.PI * 2;
          else if (trk === 'dblwhip') this.veh.bmxFramePivot.rotation.y = trkP * Math.PI * 4;
          else this.veh.bmxFramePivot.rotation.y = 0;
        }
        this.vehicleGroup.rotation.x = trk === 'tabletop' ? trkEnv * 1.48 : trk === 'xup' ? trkEnv * 0.42 : 0;
        this.vehicleGroup.rotation.z = trk === 'toboggan' ? -trkEnv * 0.82 : trk === 'superman' ? trkEnv * 0.20 : 0;

        const bbX = 0.0;
        const bbY = 0.36;
        const crankR = 0.17;
        const pedalPump = isPedaling ? Math.abs(Math.sin(r.pedalAngle)) * 0.08 : 0;
        let hipX = -0.18 - r.crouchAmt * 0.11;
        let hipY = 0.96 + pedalPump - r.crouchAmt * 0.22 + r.cogSpringY + (r.mode === 'air' ? 0.09 : 0);
        let torsoLean = -0.46 - r.crouchAmt * 0.24;

        if (trk === 'superman') {
          // EXTREME ROCKET SUPERMAN! Fully horizontal sky-flight off the rear of the bike!
          hipX = lerp(hipX, -1.06, trkEnv);
          hipY = lerp(hipY, 1.32, trkEnv);
          torsoLean = lerp(torsoLean, -1.52, trkEnv);
        } else if (trk === 'nohander') {
          // EXTREME WIDE EAGLE NO-HANDER! Chest tall, both arms flung wide to the sky!
          hipX = lerp(hipX, -0.32, trkEnv);
          hipY = lerp(hipY, 1.20, trkEnv);
          torsoLean = lerp(torsoLean, 0.38, trkEnv);
        } else if (trk === 'toboggan') {
          // EXTREME STEEP NOSE-DIVE TOBOGGAN!
          hipX = lerp(hipX, -0.68, trkEnv);
          hipY = lerp(hipY, 0.84, trkEnv);
          torsoLean = lerp(torsoLean, -0.12, trkEnv);
        } else if (trk === 'tailwhip' || trk === 'dblwhip') {
          hipY = lerp(hipY, 1.24, trkEnv);
          torsoLean = lerp(torsoLean, -0.62, trkEnv);
        } else if (trk === 'tabletop') {
          hipX = lerp(hipX, -0.30, trkEnv);
          hipY = lerp(hipY, 0.86, trkEnv);
          torsoLean = lerp(torsoLean, -0.18, trkEnv);
        }

        this.skel.hips.position.set(hipX, hipY, 0);
        this.skel.torsoPivot.rotation.z = torsoLean;
        this.skel.headPivot.rotation.z = -torsoLean * 0.78;
        const bmxLookYaw = this.state === 'title' ? -0.58 : (trk === 'nohander' || trk === 'cancan') ? -0.52 : -0.24;
        this.skel.headPivot.rotation.y = lerp(this.skel.headPivot.rotation.y, bmxLookYaw, Math.min(1, dt * 10));

        const shDist = 9.0 * VS;
        const shX = hipX - Math.sin(torsoLean) * shDist;
        const shY = hipY + Math.cos(torsoLean) * shDist;

        this.skel.legs.forEach((leg, i) => {
          const ang = r.pedalAngle + i * Math.PI;
          let footX = bbX + Math.cos(ang) * crankR;
          let footY = bbY + Math.sin(ang) * crankR;
          leg.thighPivot.rotation.x = 0;
          if (trk === 'superman') {
            footX = lerp(footX, hipX - 0.88, trkEnv);
            footY = lerp(footY, hipY + 0.14 + i * 0.08, trkEnv);
          } else if (trk === 'tailwhip' || trk === 'dblwhip') {
            footX = lerp(footX, hipX - 0.12 + i * 0.18, trkEnv);
            footY = lerp(footY, hipY - 0.16, trkEnv);
          } else if (trk === 'cancan' && i === 0) {
            // EXTREME HIGH FRONT KARATE CAN-CAN KICK!
            footX = lerp(footX, 0.72, trkEnv);
            footY = lerp(footY, 0.96, trkEnv);
            leg.thighPivot.rotation.x = -0.88 * trkEnv;
          }
          const ik = solve2BoneIK(hipX, hipY, footX, footY, this.L_THIGH, this.L_SHIN, +1);
          leg.thighPivot.rotation.z = ik.a1;
          leg.shinPivot.rotation.z = ik.a2;
        });

        this.skel.arms.forEach((arm, idx) => {
          let handX = 0.36;
          let handY = 1.07;
          arm.upperPivot.rotation.x = 0;
          if (trk === 'nohander') {
            handX = lerp(handX, shX - 0.68, trkEnv);
            handY = lerp(handY, shY + 0.42, trkEnv);
            arm.upperPivot.rotation.x = (idx === 0 ? 0.85 : -0.85) * trkEnv;
          } else if (trk === 'superman') {
            handX = lerp(handX, 0.32, trkEnv);
            handY = lerp(handY, 1.04, trkEnv);
          } else if (trk === 'toboggan' && idx === 0) {
            handX = lerp(handX, -0.32, trkEnv);
            handY = lerp(handY, 0.72, trkEnv);
          } else if (trk === 'barspin') {
            handX = lerp(handX, 0.14, trkEnv);
            handY = lerp(handY, 1.28, trkEnv);
            arm.upperPivot.rotation.x = (idx === 0 ? 0.36 : -0.36) * trkEnv;
          }
          const ik = solve2BoneIK(shX, shY, handX, handY, this.L_UARM, this.L_FARM, -1);
          arm.upperPivot.rotation.z = ik.a1;
          arm.forePivot.rotation.z = ik.a2;
        });
      } else {
        // =================================================================
        // SKATEBOARDER: TRUE 3D POLE-VECTOR IK (ALWAYS SHOWS FRONT/SUNGLASSES!)
        // =================================================================
        if (!this.skPose) {
          this.skPose = {
            hip: new THREE.Vector3(0, 0.91, -0.02),
            prevHipY: 0.91,
            armLagY: 0,
            hipsYaw: 0,
            torsoPitchX: 0.14,
            torsoYawY: 0.16,
            torsoLeanZ: 0,
            fFoot: new THREE.Vector3(0.22, 0.325, 0.01),
            bFoot: new THREE.Vector3(-0.25, 0.325, -0.01),
            fFootPitch: 0, bFootPitch: 0,
            fFootYaw: 0.2, bFootYaw: -0.04,
            fFootRoll: 0, bFootRoll: 0,
            fHand: new THREE.Vector3(0.32, 0.20, 0.16),
            bHand: new THREE.Vector3(-0.32, 0.22, 0.06),
            _vHipO: new THREE.Vector3(),
            _vFootL: new THREE.Vector3(),
            _vPole: new THREE.Vector3(),
            _vShO: new THREE.Vector3(),
            _vArmPole: new THREE.Vector3(),
          };
        }
        const sp = this.skPose;
        const dir = r.dir; // +1 going right, -1 going left

        const totalSkYaw = r.revertYaw + (r.mode === 'air' ? r.spinY : 0);
        this.riderGroup.rotation.y = totalSkYaw;
        this.vehicleGroup.rotation.y = totalSkYaw;

        if (this.veh.deckPivot && !trk) {
          this.veh.deckPivot.position.set(0, 0.12, 0);
          const targetZ = r.manualMode ? (0.24 * dir + Math.sin(this.elapsed * 9) * 0.04) : (r.mode === 'air' ? -0.14 * dir : 0);
          this.veh.deckPivot.rotation.z = lerp(this.veh.deckPivot.rotation.z, targetZ, Math.min(1, dt * 16));
          this.veh.deckPivot.rotation.x = lerp(this.veh.deckPivot.rotation.x, 0, Math.min(1, dt * 16));
          this.veh.deckPivot.rotation.y = lerp(this.veh.deckPivot.rotation.y, 0, Math.min(1, dt * 16));
        }

        const ANKLE_DECK_Y = 0.325;
        const idleBreath = Math.sin(this.elapsed * 3.8) * 0.015;
        let tHipX = -0.02 * dir;
        let tHipY = 0.90 - r.crouchAmt * 0.21 + r.cogSpringY + idleBreath;
        let tHipZ = -0.02 - r.crouchAmt * 0.05;
        let tHipsYaw = 0.05 * dir;
        let tTorsoPitchX = 0.16 + r.crouchAmt * 0.24;
        let tTorsoYawY = 0.16 * dir;
        let tTorsoLeanZ = -0.04 * dir;

        let tFX = 0.22, tFY = ANKLE_DECK_Y, tFZ = 0.01;
        let tBX = -0.24, tBY = ANKLE_DECK_Y, tBZ = -0.01;
        let tFPitch = 0, tBPitch = 0;
        let tFYaw = dir > 0 ? 0.22 : 0.04;
        let tBYaw = dir > 0 ? -0.04 : -0.22;
        let tFRoll = 0, tBRoll = 0;

        let tFHX = 0.32, tFHY = 0.22 - r.crouchAmt * 0.09, tFHZ = 0.14;
        let tBHX = -0.32, tBHY = 0.22 - r.crouchAmt * 0.09, tBHZ = 0.10;

        if (r.mode === 'celebrate') {
          const wave = Math.sin(this.elapsed * 7) * 0.10;
          tHipY = 0.93 + Math.abs(wave) * 0.2;
          tTorsoPitchX = 0.05;
          tTorsoYawY = 0;
          tFHX = 0.42; tFHY = 0.72 + wave; tFHZ = 0.14;
          tBHX = -0.42; tBHY = 0.72 - wave; tBHZ = 0.14;
        } else if (r.mode === 'pipe' && r.manualMode) {
          tHipX = -0.07 * dir;
          tHipY = 0.88 + r.cogSpringY;
          tFHX = 0.44; tFHY = 0.30; tFHZ = 0.12;
          tBHX = -0.44; tBHY = 0.32; tBHZ = 0.06;
        } else if (r.mode === 'air') {
          tHipY = 0.87 + r.cogSpringY;
          tTorsoPitchX = 0.20;
          tFX = 0.23; tFY = 0.46; tBX = -0.23; tBY = 0.46;
          tFHX = 0.42; tFHY = 0.36; tFHZ = 0.16;
          tBHX = -0.42; tBHY = 0.36; tBHZ = 0.12;
          if (this.veh.deckPivot && !trk) this.veh.deckPivot.position.y = 0.22;
        }

        // EXTREME EXAGGERATED Signature Skate Air Tricks! (Bold arcade silhouettes!)
        if (trk && this.veh.deckPivot) {
          this.veh.deckPivot.position.set(0, 0.22, 0);
          this.veh.deckPivot.rotation.set(0, 0, 0);
          if (trk === 'kickflip' || trk === 'heelflip') {
            // Exaggerated high ninja knee-tuck + clear air gap beneath spinning deck!
            this.veh.deckPivot.position.y = lerp(0.22, 0.08, trkEnv);
            this.veh.deckPivot.rotation.x = (trk === 'kickflip' ? 1 : -1) * trkP * Math.PI * 2;
            this.veh.deckPivot.rotation.z = (trk === 'kickflip' ? -0.24 : 0.24) * dir * trkEnv;
            tHipY = lerp(tHipY, 0.95, trkEnv);
            tFY = lerp(tFY, 0.72, trkEnv);
            tBY = lerp(tBY, 0.68, trkEnv);
            tFX = lerp(tFX, 0.30, trkEnv);
            tBX = lerp(tBX, -0.28, trkEnv);
            tFHX = 0.62; tFHY = 0.58; tBHX = -0.62; tBHY = 0.58;
          } else if (trk === 'varial' || trk === 'treflip' || trk === 'laserflip') {
            const spinY = (trk === 'varial' ? 1 : 2) * (trk === 'laserflip' ? -1 : 1);
            this.veh.deckPivot.position.y = lerp(0.22, 0.06, trkEnv);
            this.veh.deckPivot.rotation.x = (trk === 'laserflip' ? -1 : 1) * trkP * Math.PI * 2;
            this.veh.deckPivot.rotation.y = trkP * Math.PI * spinY;
            tHipY = lerp(tHipY, 0.96, trkEnv);
            tTorsoYawY = lerp(tTorsoYawY, -0.55 * dir, trkEnv);
            tFY = lerp(tFY, 0.76, trkEnv);
            tBY = lerp(tBY, 0.72, trkEnv);
            tFHX = 0.66; tFHY = 0.62; tBHX = -0.66; tBHY = 0.62;
          } else if (trk === 'impossible') {
            // Wild 360° vertical wrap around back foot!
            this.veh.deckPivot.position.y = 0.22 + 0.24 * trkEnv;
            this.veh.deckPivot.rotation.z = trkP * Math.PI * 2 * dir;
            tHipY = lerp(tHipY, 0.98, trkEnv);
            tBY = lerp(tBY, 0.74, trkEnv);
            tFY = lerp(tFY, 0.78, trkEnv);
            tFHX = 0.64; tFHY = 0.66; tBHX = -0.64; tBHY = 0.66;
          } else if (trk === 'hardflip') {
            this.veh.deckPivot.position.y = lerp(0.22, 0.12, trkEnv);
            this.veh.deckPivot.rotation.x = trkP * Math.PI * 2;
            this.veh.deckPivot.rotation.z = trkEnv * 1.48;
            this.veh.deckPivot.rotation.y = trkP * Math.PI;
            tHipY = lerp(tHipY, 0.95, trkEnv);
            tFY = lerp(tFY, 0.76, trkEnv); tBY = lerp(tBY, 0.70, trkEnv);
            tFHX = 0.64; tFHY = 0.62; tBHX = -0.64; tBHY = 0.62;
          } else if (trk === 'shuvit') {
            this.veh.deckPivot.position.y = lerp(0.22, 0.08, trkEnv);
            this.veh.deckPivot.rotation.y = trkP * Math.PI * 2;
            tFY = lerp(tFY, 0.70, trkEnv); tBY = lerp(tBY, 0.68, trkEnv);
            tFHX = 0.58; tFHY = 0.54; tBHX = -0.58; tBHY = 0.54;
          } else if (trk === 'indy' || trk === 'melon') {
            // ULTRA-TWEAKED BONED-OUT GRAB! Deep aero ball-tuck + tilted deck + sky-punching free arm!
            this.veh.deckPivot.position.y = lerp(0.22, 0.44, trkEnv);
            this.veh.deckPivot.rotation.x = (trk === 'indy' ? 0.68 : -0.66) * trkEnv;
            this.veh.deckPivot.rotation.z = (trk === 'indy' ? -0.34 : 0.34) * dir * trkEnv;
            tHipY = lerp(tHipY, 0.64, trkEnv);
            tTorsoPitchX = lerp(tTorsoPitchX, 0.66, trkEnv);
            tFY = lerp(tFY, 0.64, trkEnv); tBY = lerp(tBY, 0.64, trkEnv);
            if (trk === 'indy') {
              tBHX = lerp(tBHX, 0.06, trkEnv); tBHY = lerp(tBHY, -0.06, trkEnv); tBHZ = lerp(tBHZ, 0.30, trkEnv);
              tFHX = lerp(tFHX, 0.66, trkEnv); tFHY = lerp(tFHY, 0.86, trkEnv);
            } else {
              tFHX = lerp(tFHX, -0.08, trkEnv); tFHY = lerp(tFHY, -0.08, trkEnv); tFHZ = lerp(tFHZ, -0.14, trkEnv);
              tBHX = lerp(tBHX, -0.66, trkEnv); tBHY = lerp(tBHY, 0.86, trkEnv);
            }
          } else if (trk === 'benihana') {
            // EXTREME KARATE AIR-SPLIT BENIHANA! Back leg launches WAY out while back hand locks the tail!
            this.veh.deckPivot.position.set(0.26 * dir * trkEnv, 0.22 + 0.22 * trkEnv, 0);
            this.veh.deckPivot.rotation.z = -0.96 * dir * trkEnv;
            tHipY = lerp(tHipY, 0.88, trkEnv);
            tTorsoLeanZ = lerp(tTorsoLeanZ, -0.26 * dir, trkEnv);
            tBX = lerp(tBX, -0.68, trkEnv); tBY = lerp(tBY, -0.02, trkEnv); tBZ = lerp(tBZ, -0.30, trkEnv);
            tFX = lerp(tFX, 0.42, trkEnv); tFY = lerp(tFY, 0.62, trkEnv);
            tBHX = lerp(tBHX, 0.14, trkEnv); tBHY = lerp(tBHY, -0.04, trkEnv); tBHZ = lerp(tBHZ, 0.22, trkEnv);
            tFHX = lerp(tFHX, 0.68, trkEnv); tFHY = lerp(tFHY, 0.80, trkEnv);
          } else if (trk === 'christair') {
            // LEGENDARY FULL WIDE CRUCIFIX SKY-DIVE CHRIST AIR!!
            this.veh.deckPivot.position.set(-0.84 * dir * trkEnv, 0.22 + 0.86 * trkEnv, 0.14 * trkEnv);
            this.veh.deckPivot.rotation.z = 1.56 * dir * trkEnv;
            tHipY = lerp(tHipY, 1.00, trkEnv);
            tTorsoPitchX = lerp(tTorsoPitchX, -0.14, trkEnv);
            tTorsoYawY = lerp(tTorsoYawY, 0.0, trkEnv);
            tFX = lerp(tFX, 0.10, trkEnv); tFY = lerp(tFY, 0.08, trkEnv);
            tBX = lerp(tBX, -0.10, trkEnv); tBY = lerp(tBY, 0.08, trkEnv);
            tFHX = lerp(tFHX, 0.76, trkEnv); tFHY = lerp(tFHY, 0.64, trkEnv); tFHZ = lerp(tFHZ, 0.06, trkEnv);
            tBHX = lerp(tBHX, -0.76, trkEnv); tBHY = lerp(tBHY, 0.64, trkEnv); tBHZ = lerp(tBHZ, 0.06, trkEnv);
          }
        }

        const blend = Math.min(1, dt * 16);
        const footBlend = Math.min(1, dt * 22);
        sp.hip.x = lerp(sp.hip.x, tHipX, blend);
        sp.hip.y = lerp(sp.hip.y, tHipY, blend);
        sp.hip.z = lerp(sp.hip.z, tHipZ, blend);
        sp.hipsYaw = lerp(sp.hipsYaw, tHipsYaw, Math.min(1, dt * 12));
        sp.torsoPitchX = lerp(sp.torsoPitchX, tTorsoPitchX, blend);
        sp.torsoYawY = lerp(sp.torsoYawY, tTorsoYawY, blend);
        sp.torsoLeanZ = lerp(sp.torsoLeanZ, tTorsoLeanZ, blend);

        const hipVelY = (sp.hip.y - sp.prevHipY) / Math.max(0.008, dt);
        sp.prevHipY = sp.hip.y;
        sp.armLagY = lerp(sp.armLagY, clamp(-hipVelY * 0.05, -0.14, 0.15), Math.min(1, dt * 10));

        sp.fFoot.set(lerp(sp.fFoot.x, tFX, footBlend), lerp(sp.fFoot.y, tFY, footBlend), lerp(sp.fFoot.z, tFZ, footBlend));
        sp.bFoot.set(lerp(sp.bFoot.x, tBX, footBlend), lerp(sp.bFoot.y, tBY, footBlend), lerp(sp.bFoot.z, tBZ, footBlend));
        sp.fFootPitch = lerp(sp.fFootPitch, tFPitch, footBlend);
        sp.bFootPitch = lerp(sp.bFootPitch, tBPitch, footBlend);
        sp.fFootYaw = lerp(sp.fFootYaw, tFYaw, blend);
        sp.bFootYaw = lerp(sp.bFootYaw, tBYaw, blend);
        sp.fFootRoll = lerp(sp.fFootRoll, tFRoll, footBlend);
        sp.bFootRoll = lerp(sp.bFootRoll, tBRoll, footBlend);
        sp.fHand.set(lerp(sp.fHand.x, tFHX, blend), lerp(sp.fHand.y, tFHY + sp.armLagY, blend), lerp(sp.fHand.z, tFHZ, blend));
        sp.bHand.set(lerp(sp.bHand.x, tBHX, blend), lerp(sp.bHand.y, tBHY + sp.armLagY, blend), lerp(sp.bHand.z, tBHZ, blend));

        this.skel.hips.position.copy(sp.hip);
        this.skel.hips.rotation.set(0, sp.hipsYaw, 0);
        this.skel.torsoPivot.rotation.set(sp.torsoPitchX, sp.torsoYawY, sp.torsoLeanZ);

        // Heroic 3/4 face angle showing 3D Wayfarer sunglasses on BOTH Left & Right Walls!
        const totalBodyYaw = sp.hipsYaw + sp.torsoYawY;
        const desiredHeadWorldYaw = (this.state === 'title' || r.mode === 'celebrate')
          ? 0.20
          : (trk === 'christair' || trk === 'benihana' || trk === 'indy' || trk === 'melon') ? 0.15 * dir
          : 0.44 * dir;
        this.skel.headPivot.rotation.set(
          -sp.torsoPitchX * 0.68,
          lerp(this.skel.headPivot.rotation.y, desiredHeadWorldYaw - totalBodyYaw, Math.min(1, dt * 12)),
          -sp.torsoLeanZ * 0.72
        );

        // Dangling Neon-Orange Street GI Web Belt whips with travel direction & air velocity!
        if (this.skel.beltSegs && this.skel.beltSegs.length) {
          const trailDir = r.mode === 'air' ? -r.airWall * 0.35 : -dir;
          const mag = clamp(speedAbs * 0.045, 0.14, 1.25);
          const trailAngle = trailDir * mag;
          const flutter = clamp(0.12 + speedAbs * 0.01, 0.12, 0.28);
          for (let s = 0; s < this.skel.beltSegs.length; s++) {
            const seg = this.skel.beltSegs[s];
            seg.rotation.z = (s === 0 ? trailAngle : trailAngle * 0.28) + Math.sin(this.elapsed * 15 - s * 1.4) * flutter;
            seg.rotation.x = Math.cos(this.elapsed * 10 - s) * 0.14;
          }
        }

        const cosH = Math.cos(sp.hipsYaw);
        const sinH = Math.sin(sp.hipsYaw);
        const solveLeg3D = (leg, footWorld, footPitch, footWorldYaw, footRoll, turnoutX) => {
          sp._vHipO.set(leg.xOff, 0.01, leg.zOff);
          const rx = footWorld.x - sp.hip.x;
          const ry = footWorld.y - sp.hip.y;
          const rz = footWorld.z - sp.hip.z;
          sp._vFootL.set(rx * cosH - rz * sinH, ry, rx * sinH + rz * cosH);
          sp._vPole.set(turnoutX, 0.16, 1.0);
          _ikEuler.set(footPitch, wrapAngle(footWorldYaw - sp.hipsYaw), footRoll, 'YXZ');
          solve3DLimbIK(leg.thighPivot, leg.shinPivot, sp._vHipO, sp._vFootL, this.L_THIGH, this.L_SHIN, sp._vPole, leg.anklePivot, _ikEuler);
        };
        solveLeg3D(this.skel.legs[1], sp.fFoot, sp.fFootPitch, sp.fFootYaw, sp.fFootRoll, +0.20);
        solveLeg3D(this.skel.legs[0], sp.bFoot, sp.bFootPitch, sp.bFootYaw, sp.bFootRoll, -0.20);

        const shYLocal = 8.7 * VS;
        sp._vShO.set(this.skel.arms[1].xOff, shYLocal, this.skel.arms[1].zOff);
        sp._vArmPole.set(+0.45, -0.35, -0.85);
        solve3DLimbIK(this.skel.arms[1].upperPivot, this.skel.arms[1].forePivot, sp._vShO, sp.fHand, this.L_UARM, this.L_FARM, sp._vArmPole);

        sp._vShO.set(this.skel.arms[0].xOff, shYLocal, this.skel.arms[0].zOff);
        sp._vArmPole.set(-0.45, -0.35, -0.85);
        solve3DLimbIK(this.skel.arms[0].upperPivot, this.skel.arms[0].forePivot, sp._vShO, sp.bHand, this.L_UARM, this.L_FARM, sp._vArmPole);
      }
    }

    // =========================================================================
    // Halfpipe Core Physics, Escalating Gear System & Cross-Air Combos!
    // =========================================================================
    _updatePlaying(dt) {
      const r = this.rider;
      const A = this.arena;
      const gCfg = GEARS[this.run.gear];

      if (r.landTapTimer > 0) r.landTapTimer -= dt;
      if (r.lipPopTimer > 0) r.lipPopTimer -= dt;
      if (r.pumpCooldown > 0) r.pumpCooldown -= dt;

      if (r.mode === 'celebrate') {
        r.vs *= Math.pow(0.08, dt);
        r.s = clamp(r.s + r.vs * dt, -A.S_FLAT, A.S_FLAT);
        const p = A.samplePipe(r.s);
        r.x = p.x; r.y = p.y; r.pitch = p.theta;
        this.playerRoot.position.set(r.x, r.y, 0);
        this.pitchGroup.rotation.set(0, 0, r.pitch);
        this._updateArticulatedPose(dt);
        return;
      }

      if (r.mode === 'bail') {
        r.bailTimer -= dt;
        // Slide gently down toward flat bottom during bail recovery
        r.s = lerp(r.s, 0, Math.min(1, dt * 3.0));
        const p = A.samplePipe(r.s);
        r.x = p.x; r.y = p.y;
        this.playerRoot.position.set(r.x, r.y + 0.15, 0);
        this.riderGroup.rotation.z += dt * 9.0;
        this.vehicleGroup.rotation.z -= dt * 10.5;
        this.vehicleGroup.position.x += dt * 0.9 * r.dir;

        if (r.bailTimer <= 0) {
          if (this.run.airIndex >= TOTAL_AIRS) {
            this._finishRun();
            return;
          }
          // Recover smoothly onto flat heading toward opposite wall!
          r.mode = 'pipe';
          r.dir = -r.airWall;
          r.s = -r.dir * 2.5;
          r.vs = r.dir * GEARS[this.run.gear].pipeSpeed * 0.92;
          r.flipAngle = 0;
          r.activeTrick = null;
          r.pumpCharge = 0;
          r.pumpMaxed = false;
          r.pumpReleaseBonus = 0;
          r.wasPumping = false;
          r.wasSpinning = false;
          r.flatBridgeDone = false;
          this.trickBuffer = null;
          this.riderGroup.rotation.set(0, r.bmxYaw, 0);
          this.vehicleGroup.rotation.set(0, r.bmxYaw, 0);
          this.vehicleGroup.position.set(0, 0, 0);
          this._updateDynamicButtonLabels();
        }
        return;
      }

      if (r.mode === 'pipe') {
        const p = A.samplePipe(r.s);
        const inPumpZone = p.zone === 'pump_left' || p.zone === 'pump_right';

        // Highlight active pump zone on the halfpipe wood + left thumb ring!
        const pulse = 0.55 + Math.sin(this.elapsed * 14) * 0.22;
        A.pumpLeftMat.opacity = p.zone === 'pump_left' ? pulse : 0.18;
        A.pumpRightMat.opacity = p.zone === 'pump_right' ? pulse : 0.18;
        if (this.ui.anchorLeft) {
          this.ui.anchorLeft.classList.toggle('pump-ready', inPumpZone);
        }

        // Tangential gravity + active Pumping acceleration!
        const aGrav = -G_PIPE * Math.sin(p.theta);
        r.vs += aGrav * dt;

        if (Math.abs(r.vs) > 0.4) r.dir = r.vs >= 0 ? 1 : -1;

        // Tick pre-launch buffered trick!
        if (this.trickBuffer) {
          this.trickBuffer.timer -= dt;
          if (this.trickBuffer.timer <= 0) this.trickBuffer = null;
        }

        // Pumping in the bottom transition curve charges PUMP BOOST cleanly!
        const onClimb = (r.dir > 0 && r.s > 2.2) || (r.dir < 0 && r.s < -2.2);
        if (this.input.pump && (inPumpZone || p.zone === 'flat')) {
          this.coach.pumped = true;
          r.wasPumping = true;
          const power = inPumpZone ? 14.5 : 6.2;
          r.vs += r.dir * power * dt;
          const chargeRate = inPumpZone ? 2.25 : 0.95;
          r.pumpCharge = Math.min(1, r.pumpCharge + dt * chargeRate);
          if (r.pumpCharge >= 0.96 && !r.pumpMaxed) {
            r.pumpMaxed = true;
            this.audio.pumpMax();
            this._haptic(14);
            this.spawnSparks(r.x, r.y + 0.1, 0, ['#ffe066', '#48f0ff', '#ffffff'], 10, 0.9);
          } else if (r.pumpCooldown <= 0 && inPumpZone) {
            r.pumpCooldown = 0.22;
            this.audio.pump(this.run.gear, r.pumpCharge);
            this.spawnSparks(r.x, r.y + 0.08, 0, [r.pumpCharge > 0.65 ? '#ffe066' : gCfg.col, '#ffffff'], 4, 0.72);
          }
        } else if (r.wasPumping && !this.input.pump) {
          // UNCOIL SPRING RELEASE! Releasing Pump while climbing turns stored charge into HUGE air height!
          r.wasPumping = false;
          if (onClimb && r.pumpCharge >= 0.40 && r.pumpReleaseBonus <= 0) {
            r.pumpReleaseBonus = 0.70 + r.pumpCharge * 1.65;
            r.cogVelY = 2.6;
            this.audio.pump(this.run.gear, 1.0);
            this._haptic(15);
            this.spawnSparks(r.x, r.y + 0.1, 0, ['#ffe066', '#b6f249', '#ffffff'], 10, 0.95);
          }
        }

        // Keep strong rhythmic arcade vert momentum so you never stall in the bottom of the pipe!
        const targetPipeSpd = gCfg.pipeSpeed * (1 + r.pumpCharge * 0.16 + (r.pumpReleaseBonus > 0 ? 0.08 : 0));
        if (p.zone === 'flat' || (inPumpZone && Math.sign(r.vs) === r.dir)) {
          const curSpd = Math.abs(r.vs);
          if (curSpd < targetPipeSpd) {
            r.vs = r.dir * lerp(curSpd, targetPipeSpd, Math.min(1, dt * 4.5));
          } else if (curSpd > targetPipeSpd + 4.5) {
            r.vs = r.dir * lerp(curSpd, targetPipeSpd + 4.5, Math.min(1, dt * 3.0));
          }
        }

        // Extra gentle climb assist on the upper vert wall so every run clears coping cleanly!
        if ((p.zone === 'vert_left' && r.dir < 0) || (p.zone === 'vert_right' && r.dir > 0)) {
          const minClimb = gCfg.launchVy * 0.88;
          if (Math.abs(r.vs) < minClimb) r.vs = r.dir * minClimb;
        }

        r.s += r.vs * dt;

        // Check coping lip launch!
        if ((r.s >= A.S_MAX && r.vs > 0) || (r.s <= -A.S_MAX && r.vs < 0)) {
          const wall = r.s >= 0 ? 1 : -1;
          this._launchVertAir(wall);
          return;
        }

        const p2 = A.samplePipe(r.s);
        r.x = p2.x;
        r.y = p2.y;
        r.pitch = p2.theta;
        this.playerRoot.position.set(r.x, r.y, 0);
        this.pitchGroup.rotation.set(0, 0, r.pitch);
        this.timingRingMat.opacity = 0;
        this.alignMat.opacity = 0;

        // High-Gear Speed Trail Sparks on the ramp!
        if (this.run.gear >= 3 && Math.random() < dt * (8 + this.run.gear * 4)) {
          this.spawnSparks(r.x, r.y + 0.08, 0, [gCfg.col, '#ffffff'], 1, 0.55);
        }

        this._updateArticulatedPose(dt);
        return;
      }

      // =====================================================================
      // AIR MODE — Launches directly at Vertical Wall angle (no flat-ground snap!)
      // Supports Independent Vertical Flip (縦回転) & Horizontal Spin (横回転 180°/360°/540°)!
      // =====================================================================
      r.airTime += dt;
      r.vy -= G_AIR * dt;
      r.y += r.vy * dt;

      // Graceful vert horizontal arc: drifts slightly inward over the coping then glides back onto coping!
      const copingX = r.airWall * (A.X_LIP - 0.12);
      const apexX = r.airWall * (A.X_LIP - 0.92);
      const airH = Math.max(0, r.y - A.Y_LIP);
      if (airH > r.airPeakH) r.airPeakH = airH;
      if (airH > this.run.maxHeight) this.run.maxHeight = airH;
      const targetX = lerp(copingX, apexX, clamp(airH / Math.max(4.0, gCfg.launchVy * 0.45), 0, 1));
      r.x = lerp(r.x, targetX, Math.min(1, dt * 6.5));

      // Consume Input-Buffered Trick the instant previous trick reaches 58% or finishes!
      if (this.trickBuffer) {
        this.trickBuffer.timer -= dt;
        const canFire = (!r.activeTrick || r.activeTrick.elapsed >= r.activeTrick.duration * 0.58) && airH > 1.25;
        if (canFire) {
          const bufDir = this.trickBuffer.dir;
          this.trickBuffer = null;
          this.actionDirectionTrick(bufDir, true);
        } else if (this.trickBuffer.timer <= 0) {
          this.trickBuffer = null;
        }
      }

      // 1) VERTICAL FLIP (BACKFLIP / FRONTFLIP via Left Up/Down or W/S — electric even in gentle bullet-time!)
      const flipRate = gCfg.spinSpeed * 1.12;
      if (r.levelLockTimer > 0) r.levelLockTimer -= dt;
      if (this.input.flipDown) {
        r.wasFlipping = true;
        const dA = flipRate * dt * r.airWall;
        r.flipAngle += dA;
        r.flipAccum += flipRate * dt;
        r.airFlipDir = +1;
      } else if (this.input.flipUp) {
        r.wasFlipping = true;
        const dA = -flipRate * dt * r.airWall;
        r.flipAngle += dA;
        r.flipAccum -= flipRate * dt;
        r.airFlipDir = -1;
      } else {
        const err = wrapAngle(r.flipAngle);
        // Satisfying magnetic WALL-ALIGN LOCK when releasing flip cleanly flush with the vertical wall!
        if (r.wasFlipping && Math.abs(err) <= Math.min(0.48, gCfg.landTol * 0.74) && (r.airFlipsDone > 0 || Math.abs(r.flipAccum) > 1.0)) {
          r.wasFlipping = false;
          r.flipAngle -= err;
          r.levelLockTimer = 0.32;
          this.audio.levelLock();
          this._haptic(10);
          this.spawnSparks(r.x, r.y + 0.3, 0, ['#48f0ff', '#ffe066', '#ffffff'], 8, 0.8);
          this._showPostureVerdict('✨ WALL LOCK! 壁面90°にピタッ!!', 'clean');
        } else {
          r.wasFlipping = false;
          const assist = this.run.gear === 1 ? 1.8 : this.run.gear === 2 ? 0.8 : 0.0;
          if (assist > 0 && Math.abs(err) < 0.65) {
            r.flipAngle -= err * Math.min(1, dt * assist);
          }
        }
      }

      // Award 360° Flip Rotation (Clean Names: BACKFLIP / DOUBLE BACKFLIP / TRIPLE BACKFLIP / QUAD BACKFLIP!)
      if (Math.abs(r.flipAccum) >= Math.PI * 1.82) {
        const isBack = r.flipAccum > 0;
        r.airFlipsDone++;
        r.flipAccum = 0;
        const flipPrefixes = ['', '', 'DOUBLE ', 'TRIPLE ', 'QUAD ', '5x ', '6x '];
        const pref = r.airFlipsDone < flipPrefixes.length ? flipPrefixes[r.airFlipsDone] : `${r.airFlipsDone}x `;
        const flipLabel = isBack ? `${pref}BACKFLIP` : `${pref}FRONTFLIP`;
        const flipPts = r.airFlipsDone === 1 ? 650 : 600 + r.airFlipsDone * 280;
        this._addAirTrick(isBack ? `v_backflip_${r.airFlipsDone}` : `v_frontflip_${r.airFlipsDone}`, flipLabel, flipPts, true, 'FLIP');
        this.audio.flipDone(r.airFlipsDone);
        this._showCallout(flipLabel + '!!', 'gold');
        this.spawnSparks(r.x, r.y + 0.5, 0, ['#ffe066', gCfg.col, '#ffffff'], 14, 1.1);
      }

      // 2) HORIZONTAL SPIN (Clean Names: 180° / 360° / 540° / 720° / 900° / 1080° / 1440° SPIN!)
      const horizRate = gCfg.spinSpeed * 1.32;
      if (this.input.spinLeft) {
        r.wasHorizSpinning = true;
        const dS = horizRate * dt;
        r.spinY += dS;
        r.spinAccum += dS;
      } else if (this.input.spinRight) {
        r.wasHorizSpinning = true;
        const dS = -horizRate * dt;
        r.spinY += dS;
        r.spinAccum -= dS;
      } else {
        const sErr = wrapHalfTurn(r.spinY);
        if (r.wasHorizSpinning && Math.abs(sErr) <= 0.46 && r.airSpinDeg >= 180) {
          r.wasHorizSpinning = false;
          r.spinY -= sErr;
          r.levelLockTimer = 0.28;
          this.audio.levelLock();
          this._haptic(8);
        } else {
          r.wasHorizSpinning = false;
          if (Math.abs(sErr) < 0.55) {
            r.spinY -= sErr * Math.min(1, dt * (this.run.gear <= 2 ? 4.2 : 2.2));
          }
        }
      }

      // Award every 180° step of Spin (unlimited crazy spin counts on high gears!)
      if (Math.abs(r.spinAccum) >= Math.PI * 0.88) {
        const signS = r.spinAccum > 0 ? 1 : -1;
        r.spinAccum -= signS * Math.PI;
        r.airSpinDeg += 180;
        const spinLabel = r.airSpinDeg >= 1440 ? `${r.airSpinDeg}° GOD SPIN` : `${r.airSpinDeg}° SPIN`;
        const spinPts = r.airSpinDeg === 180 ? 340 : r.airSpinDeg === 360 ? 520 : r.airSpinDeg <= 720 ? 740 : 1080;
        this._addAirTrick(`h_spin_${r.airSpinDeg}`, spinLabel, spinPts, r.airSpinDeg >= 360, 'SPIN');
        this.audio.spinDone(r.airSpinDeg);
        if (r.airSpinDeg >= 360) this._showCallout(`${spinLabel}!!`, 'cyan');
        this.spawnSparks(r.x, r.y + 0.4, 0, ['#48f0ff', '#ffe066', '#ffffff'], 9, 0.9);
      }

      // STAY AT VERTICAL WALL LAUNCH ANGLE (NO forced flat-ground 0° reset!)
      // r.pitch = airWall * 90° (vertical coping wall!) + player's vertical flipAngle!
      r.pitch = r.airWall * (Math.PI * 0.5) + r.flipAngle;
      this.playerRoot.position.set(r.x, r.y, 0);
      this.pitchGroup.rotation.set(0, 0, r.pitch);

      // Subtle 3D ring kept faint because crisp 2D Vertical-Wall Posture Protractor draws on #gesture-canvas!
      const alignErr = Math.abs(wrapAngle(r.flipAngle));
      const spinErr = Math.abs(wrapHalfTurn(r.spinY));
      const safeAlign = alignErr <= gCfg.landTol && spinErr <= 0.56;
      this.alignMat.opacity = 0.16;
      this.alignMat.color.setHex(safeAlign ? (alignErr < gCfg.landTol * 0.5 ? 0xffe066 : 0x48f0ff) : 0xff5260);

      if (r.vy < -0.5 && airH < 5.2) {
        const tNorm = clamp(airH / 5.2, 0, 1);
        const sc = 0.52 + tNorm * 1.45;
        this.timingRing.position.set(copingX, A.Y_LIP + 0.15, 0.22);
        this.timingRing.scale.setScalar(sc);
        const inSweet = airH < 2.3 && safeAlign;
        this.timingRingMat.opacity = clamp(0.42 - tNorm * 0.22, 0.14, 0.42);
        this.timingRingMat.color.setHex(inSweet ? 0xffe066 : safeAlign ? 0x48f0ff : 0xff5260);
      } else {
        this.timingRingMat.opacity = 0;
      }

      // Turn face/BMX smoothly toward next wall at the apex of the air!
      if (r.vy < 0.8 && r.dir === r.airWall) {
        r.dir = -r.airWall;
      }

      // High-gear airborne spark stream!
      if (this.run.gear >= 4 && Math.random() < dt * 16) {
        this.spawnSparks(r.x, r.y + 0.2, 0, [gCfg.col, '#ffffff'], 1, 0.6);
      }

      this._updateArticulatedPose(dt);
      this._updateComboHUD();

      // Re-entry Landing Contact!
      if (r.vy < 0 && r.y <= A.Y_LIP) {
        this._resolveLanding();
      }
    }

    _launchVertAir(wall) {
      const r = this.rider;
      const A = this.arena;
      const gCfg = GEARS[this.run.gear];

      // Reward BOTH "Pump + Release on Climb" (MAX PUMP!) and Lip Pop Tap!
      const lipPopBonus = r.lipPopTimer > 0 ? 1.45 : 0;
      const holdPumpBonus = r.pumpReleaseBonus > 0 ? r.pumpReleaseBonus : r.pumpCharge * 1.25;
      const totalBoost = lipPopBonus + holdPumpBonus;
      const isMaxPump = r.pumpReleaseBonus >= 1.35 || (r.pumpMaxed && totalBoost >= 1.5) || (r.lipPopTimer > 0 && r.pumpCharge >= 0.55);
      const megaPop = isMaxPump || totalBoost >= 0.95;

      r.mode = 'air';
      r.airWall = wall;
      r.s = wall * A.S_MAX;
      r.x = wall * (A.X_LIP - 0.12);
      r.y = A.Y_LIP + 0.05;
      r.vy = gCfg.launchVy + totalBoost;
      r.airTime = 0;
      r.airPeakH = 0;
      // Launch right in the wall's vertical posture (slight 7° natural lip exit arc, NO snap to 0° flat ground!)
      r.flipAngle = -wall * 0.12;
      r.pitch = wall * (Math.PI * 0.5) + r.flipAngle;
      r.flipAccum = 0;
      r.airFlipsDone = 0;
      r.airFlipDir = 0;
      r.spinY = 0;
      r.spinAccum = 0;
      r.airSpinDeg = 0;
      r.wasFlipping = false;
      r.wasHorizSpinning = false;
      r.wasSpinning = false;
      r.levelLockTimer = 0;
      r.airTricks = [];
      r.airTrickSet = new Set();
      r.airBasePts = 0;
      r.airMult = 0;
      r.airComboNames = [];
      r.lineBonusAwarded = false;
      r.activeTrick = null;
      r.manualMode = false;
      r.landTapTimer = 0;
      r.olliePopTimer = 0.34;
      r.cogVelY = 3.0;

      this.audio.launch(this.run.gear, megaPop, isMaxPump);
      this._haptic(isMaxPump ? 20 : 14);
      this.spawnSparks(r.x, A.Y_LIP, 0, isMaxPump ? ['#ffe066', '#b6f249', '#ffffff'] : [gCfg.col, '#ffe066', '#ffffff'], isMaxPump ? 20 : (megaPop ? 14 : 8), isMaxPump ? 1.2 : 1.0);

      if (isMaxPump) {
        this.fovPunch = 4.2;
        this._addAirTrick('pop', 'MAX PUMP LAUNCH', 340, false, 'ブースト');
        this._showCallout('MAX PUMP LAUNCH!!', 'lime');
      } else if (megaPop) {
        this.fovPunch = 2.4;
        this._addAirTrick('pop', 'LIP BOOST', 220, false, 'ブースト');
      }

      // Immediately fire any pre-lip buffered trick!
      if (this.trickBuffer) {
        const bufDir = this.trickBuffer.dir;
        this.trickBuffer = null;
        this.actionDirectionTrick(bufDir, true);
      }

      if (this.ui.anchorLeft) this.ui.anchorLeft.classList.remove('pump-ready');
      this._updateDynamicButtonLabels();
    }

    _addAirTrick(kind, name, pts, sig, category) {
      const r = this.rider;
      const isBoost = kind === 'pop';
      const isRot = category === 'FLIP' || category === 'SPIN';

      // Variety Scoring: Brand-New Tricks earn x1.35 NEW BONUS! Repeating same trick decays to x0.55!
      const usedBefore = this.run.trickCounts[kind] || 0;
      const usedThisAir = r.airTrickSet.has(kind);
      const usedPrevAir = this.run.lastAirTricks.includes(kind);

      let varietyMul = 1.0;
      let varietyTag = '';
      if (!isBoost && !isRot) {
        if (usedBefore === 0 && !usedThisAir) {
          varietyMul = 1.35;
          varietyTag = 'NEW ×1.35';
        } else if (usedThisAir || usedPrevAir) {
          varietyMul = 0.55;
          varietyTag = 'REPEAT ×0.55';
        } else if (usedBefore >= 2) {
          varietyMul = 0.45;
          varietyTag = 'STALE ×0.45';
        }
      } else if (isRot && usedBefore === 0 && !usedThisAir) {
        varietyMul = 1.20;
        varietyTag = 'NEW ×1.2';
      }

      const adjPts = Math.round(pts * varietyMul);

      // Accumulate upgrades cleanly for SPIN (180° -> 360° -> 720°...) and same-axis FLIP (BACKFLIP -> DOUBLE -> TRIPLE!)
      // so EVERY entered trick & incremental rotation adds points AND matches the exact displayed breakdown!
      let merged = false;
      if (category === 'SPIN') {
        const prev = r.airTricks.find((t) => t.category === 'SPIN');
        if (prev) {
          prev.kind = kind;
          prev.name = name;
          prev.pts += adjPts;
          prev.sig = prev.sig || sig;
          if (varietyTag) prev.varietyTag = varietyTag;
          merged = true;
        }
      } else if (category === 'FLIP') {
        const axis = kind.startsWith('v_backflip') ? 'v_backflip' : 'v_frontflip';
        const prev = r.airTricks.find((t) => t.category === 'FLIP' && t.kind.startsWith(axis));
        if (prev) {
          prev.kind = kind;
          prev.name = name;
          prev.pts += adjPts;
          prev.sig = true;
          if (varietyTag) prev.varietyTag = varietyTag;
          merged = true;
        }
      }

      if (!merged) {
        r.airTricks.push({ kind, name, category: category || '技', pts: adjPts, sig, varietyTag });
      }
      r.airBasePts += adjPts;
      if (!usedThisAir) {
        r.airTrickSet.add(kind);
        r.airMult += 1;
      }

      // Rebuild complete non-truncated live combo summary with individual +pts for EVERY entered trick!
      r.airComboNames = r.airTricks
        .filter((t) => t.kind !== 'pop')
        .map((t) => `${t.name}(+${t.pts.toLocaleString()})`);

      // Check Cross-Air Named Line Combos when linking from Previous Air!
      if (!r.lineBonusAwarded && this.run.lastAirTricks.length > 0 && !isBoost) {
        const prev = this.run.lastAirTricks;
        const hasPrev = (list) => prev.some((k) => list.includes(k));
        let bonusName = null;
        let bonusPts = 0;

        if ((kind === 'heelflip' || kind === 'laserflip') && hasPrev(['kickflip', 'varial', 'treflip'])) {
          bonusName = 'FLIP SYMMETRY!! +900'; bonusPts = 900;
        } else if ((kind === 'kickflip' || kind === 'treflip') && hasPrev(['heelflip', 'laserflip'])) {
          bonusName = 'FLIP SYMMETRY!! +900'; bonusPts = 900;
        } else if (['christair', 'benihana', 'impossible'].includes(kind) && hasPrev(['indy', 'melon', 'shuvit'])) {
          bonusName = 'STYLE ESCALATION!! +1,400'; bonusPts = 1400;
        } else if (['christair', 'benihana', 'impossible'].includes(kind) && hasPrev(['christair', 'benihana', 'impossible']) && !prev.includes(kind)) {
          bonusName = 'VERT LEGEND LINE!! +2,000'; bonusPts = 2000;
        } else if (['tailwhip', 'dblwhip'].includes(kind) && hasPrev(['barspin', 'xup'])) {
          bonusName = 'TECHNICAL FLOW!! +1,000'; bonusPts = 1000;
        } else if (['superman', 'toboggan'].includes(kind) && hasPrev(['nohander', 'cancan', 'tabletop'])) {
          bonusName = 'BIG AIR ESCALATION!! +1,500'; bonusPts = 1500;
        } else if (category === 'FLIP' && this.run.lastAirHadFlip) {
          bonusName = 'DOUBLE WALL FLIP!! +1,600'; bonusPts = 1600;
        }

        if (bonusName) {
          r.lineBonusAwarded = true;
          r.airBasePts += bonusPts;
          this.audio.lineCombo();
          this._showLinkBanner(`⚡ LINE COMBO: ${bonusName}`);
        }
      }

      this._updateComboHUD();
    }

    _resolveLanding() {
      const r = this.rider;
      const A = this.arena;
      const gCfg = GEARS[this.run.gear];
      const airNum = this.run.airIndex + 1;

      // TRUE HALFPIPE RE-ENTRY: Check flush alignment with the VERTICAL COPING WALL (90°) + Horizontal Spin alignment!
      const alignErr = Math.abs(wrapAngle(r.flipAngle));
      const spinErr = Math.abs(wrapHalfTurn(r.spinY));
      const errDeg = Math.round(THREE.MathUtils.radToDeg(alignErr));
      const spinDeg = Math.round(THREE.MathUtils.radToDeg(spinErr));
      const tolDeg = Math.round(THREE.MathUtils.radToDeg(gCfg.landTol));
      const trickProg = r.activeTrick ? (r.activeTrick.elapsed / r.activeTrick.duration) : 1;
      const trickUnfinished = !!(r.activeTrick && trickProg < 0.72);
      const trickVeryEarly = !!(r.activeTrick && trickProg < 0.45);

      this.timingRingMat.opacity = 0;
      this.alignMat.opacity = 0;
      this.trickBuffer = null;

      // Determine Landing Grade: Tight vertical-wall alignment = PERFECT VERT -> Speed Burst + GEAR UP -> Higher Next Jump!
      let grade = 'clean';
      if (alignErr > gCfg.landTol * 1.42 || spinErr > 0.92 || trickVeryEarly) {
        grade = 'bail';
      } else if (alignErr > gCfg.landTol || spinErr > 0.56 || trickUnfinished) {
        grade = 'sketchy';
      } else if (
        (alignErr <= gCfg.landTol * 0.42 && spinErr <= 0.34) ||
        (r.landTapTimer > 0 && alignErr <= gCfg.landTol * 0.88 && spinErr <= 0.48)
      ) {
        grade = 'perfect';
      }

      const realTricks = r.airTricks.filter((t) => t.kind !== 'pop');
      const mainTrick = realTricks.length ? realTricks[realTricks.length - 1].name : `${r.airPeakH.toFixed(1)}m AIR`;
      const altBonus = Math.round(r.airPeakH * 65);

      if (grade === 'bail') {
        const oldGear = this.run.gear;
        this.run.gear = Math.max(1, this.run.gear - 2);
        this.run.chain = 1;
        this.run.bails++;
        this.run.lastAirTricks = [];
        this.run.lastAirHadFlip = false;
        this.run.airLog.push({
          airNum,
          score: 0,
          grade: 'bail',
          gear: oldGear,
          gearMult: gCfg.mult,
          chain: 1,
          freshBonus: false,
          peakH: r.airPeakH,
          mainTrick: 'CRASH',
          tricks: realTricks.map((t) => ({ ...t })),
        });
        this.run.airIndex++;

        r.mode = 'bail';
        r.bailTimer = 0.85;
        r.activeTrick = null;
        r.airBasePts = 0;
        r.airMult = 0;
        r.airComboNames = [];

        this.audio.bail();
        if (this.run.gear < oldGear) this.audio.gearDown();
        this._haptic(45);
        this.shakeMag = 0.45;
        this.spawnSparks(r.x, A.Y_LIP, 0, ['#ff5964', '#ffe066', '#d8dee8'], 22, 1.3);
        this._showCallout(this.run.gear < oldGear ? `SLAM!! GEAR ${this.run.gear} DOWN` : 'CRASH!!', 'crimson');
        const reason = trickVeryEarly
          ? `着地失敗：技が未完了！降下前に決めよう`
          : spinErr > 0.92
          ? `着地失敗：スピンズレ ${spinDeg}°（板が横向き！）`
          : `着地失敗：壁面90°からズレ ${errDeg}°（安全域 ±${tolDeg}°）`;
        this._showPostureVerdict(reason, 'bail');
        this._showLinkBanner('CHAIN リセット');
        this._refreshGearHUD(true);
        this._refreshHitsHUD();
        this._updateComboHUD();
        return;
      }

      // CLEAN / PERFECT / SKETCHY LANDING!
      const prevKinds = this.run.lastAirTricks;
      const hasFresh = realTricks.some((t) => !prevKinds.includes(t.kind));
      const freshMul = (hasFresh && prevKinds.length > 0) ? 1.30 : 1.0;

      if (grade === 'perfect' || grade === 'clean') {
        if (this.run.airIndex > 0) this.run.chain += 1;
      }
      if (this.run.chain > this.run.maxChain) this.run.maxChain = this.run.chain;

      const gradeMul = grade === 'perfect' ? 1.5 : grade === 'sketchy' ? 0.7 : 1.0;
      const chainMul = 1 + (this.run.chain - 1) * 0.25;
      const rawBase = Math.max(120, r.airBasePts + altBonus);
      const trickMult = Math.max(1, r.airMult);
      const earned = Math.round(rawBase * trickMult * gCfg.mult * chainMul * freshMul * gradeMul);

      this.run.score += earned;
      if (earned > this.run.bestAir) this.run.bestAir = earned;
      if (grade === 'perfect') {
        this.run.perfects++;
        this.coach.stomped = true;
      }

      // GEAR SHIFT LOGIC: Nailing Vertical Wall Alignment rockets you up a Gear -> Higher Next Air!
      let gearChanged = 0;
      const prevGear = this.run.gear;
      if (grade === 'perfect') {
        if (this.run.gear < 5) {
          this.run.gear++;
          gearChanged = +1;
        }
      } else if (grade === 'clean') {
        if ((r.pumpCharge >= 0.58 || alignErr <= gCfg.landTol * 0.58 || this.run.gear === 1) && this.run.gear < 5) {
          this.run.gear++;
          gearChanged = +1;
        }
      } else if (grade === 'sketchy') {
        if (this.run.gear > 2) {
          this.run.gear--;
          gearChanged = -1;
        }
      }
      if (this.run.gear > this.run.maxGear) this.run.maxGear = this.run.gear;

      // Record trick usage counts for variety bonus / repeat decay!
      const landedTricksSnapshot = realTricks.map((t) => ({ ...t }));
      const landedWall = r.airWall;
      this.run.lastAirTricks = realTricks.map((t) => t.kind);
      this.run.lastAirHadFlip = r.airFlipsDone > 0;
      realTricks.forEach((t) => {
        this.run.allUsedTricks.add(t.kind);
        this.run.trickCounts[t.kind] = (this.run.trickCounts[t.kind] || 0) + 1;
      });

      this.run.airLog.push({
        airNum,
        score: earned,
        grade,
        gear: prevGear,
        gearMult: gCfg.mult,
        chain: this.run.chain,
        freshBonus: freshMul > 1,
        peakH: r.airPeakH,
        mainTrick,
        tricks: landedTricksSnapshot,
      });
      this.run.airIndex++;

      // Transition smoothly back onto the vertical coping wall heading down into the flat!
      const nextG = GEARS[this.run.gear];
      r.mode = 'pipe';
      r.dir = -r.airWall;
      r.s = r.airWall * (A.S_MAX - 0.15);
      // Clean vertical re-entry carries huge transition speed into the next jump!
      r.vs = r.dir * nextG.pipeSpeed * (grade === 'perfect' ? 1.12 : grade === 'clean' ? 1.00 : 0.86);
      r.flipAngle = 0;
      r.spinY = 0;
      r.spinAccum = 0;
      r.airSpinDeg = 0;
      r.pitch = r.airWall * (Math.PI * 0.5);
      r.activeTrick = null;
      r.pumpCharge = grade === 'perfect' ? 0.35 : 0; // Perfect vert re-entry carries instant speed momentum!
      r.pumpMaxed = false;
      r.pumpReleaseBonus = 0;
      r.wasPumping = false;
      r.wasFlipping = false;
      r.wasHorizSpinning = false;
      r.wasSpinning = false;
      r.flatBridgeDone = false;
      r.cogVelY = -3.4;
      r.airBasePts = 0;
      r.airMult = 0;
      r.airComboNames = [];

      // Audio, VFX & Crowd Hype!
      this.audio.land(grade, this.run.gear);
      if (gearChanged > 0) {
        this.audio.gearUp(this.run.gear);
        this.crowdHype = Math.min(2.2, this.crowdHype + 1.1);
        this.speakerPulse = 1.0;
      } else if (gearChanged < 0) {
        this.audio.gearDown();
      } else if (grade === 'perfect') {
        this.crowdHype = Math.min(2.2, this.crowdHype + 0.9);
        this.speakerPulse = 0.85;
      }

      if (grade === 'perfect') {
        this._haptic([18, 25, 22]);
        this.shakeMag = 0.18 + this.run.gear * 0.04;
        this._spawnLandRing(r.x, A.Y_LIP, 0xffe066, 1.35);
        this.spawnSparks(r.x, A.Y_LIP, 0, ['#ffe066', nextG.col, '#ffffff'], 24, 1.25);
        this._showPostureVerdict(`壁面90° 完璧キャッチ！（ズレ ${errDeg}°）スピードUP!!`, 'perfect');
      } else if (grade === 'clean') {
        this._haptic(12);
        this._spawnLandRing(r.x, A.Y_LIP, nextG.hex, 1.15);
        this.spawnSparks(r.x, A.Y_LIP, 0, [nextG.col, '#ffffff'], 12, 0.95);
        this._showPostureVerdict(`壁面キャッチ良好（ズレ ${errDeg}°）`, 'clean');
      } else {
        this._haptic(20);
        this.spawnSparks(r.x, A.Y_LIP, 0, ['#ffa94d', '#d8dee8'], 8, 0.75);
        const why = trickUnfinished ? '技の戻しギリギリ！' : spinErr > 0.56 ? `スピンズレ ${spinDeg}°` : `壁面ズレ ${errDeg}°`;
        this._showPostureVerdict(`SKETCHY（${why}）`, 'sketchy');
      }

      // AMERICAN-COMIC IMPACT FREEZE-FRAME SPEECH BUBBLE whenever you stomp Tricks / Rotations!
      if (landedTricksSnapshot.length > 0 && (grade === 'perfect' || grade === 'clean')) {
        const stampText = grade === 'perfect'
          ? (gearChanged > 0 ? (this.run.gear === 5 ? 'OVERDRIVE GEAR 5!!' : `PERFECT VERT!! → GEAR ${this.run.gear}`) : 'PERFECT VERT!!')
          : (gearChanged > 0 ? `CLEAN STOMP! → GEAR ${this.run.gear}` : 'CLEAN STOMP!');
        this._triggerComicFreeze(stampText, landedTricksSnapshot, earned, grade === 'perfect', landedWall, freshMul > 1);
      } else {
        const msg = grade === 'perfect'
          ? (gearChanged > 0 ? `PERFECT → GEAR ${this.run.gear}!!` : `PERFECT!! +${earned.toLocaleString()}`)
          : grade === 'clean'
          ? (gearChanged > 0 ? `GEAR ${this.run.gear} UP!! +${earned.toLocaleString()}` : `CLEAN +${earned.toLocaleString()}`)
          : `SKETCHY +${earned.toLocaleString()}`;
        this._showCallout(msg, grade === 'perfect' ? 'gold' : gearChanged > 0 ? 'lime' : 'cyan');
        if (freshMul > 1) {
          this._showLinkBanner(`✨ FRESH VARIETY +30%  |  CHAIN ×${this.run.chain}`);
        } else if (this.run.chain >= 2) {
          this._showLinkBanner(`🔥 CHAIN ×${this.run.chain}  (×${chainMul.toFixed(2)})`);
        }
      }

      this._refreshGearHUD(gearChanged !== 0);
      this._refreshHitsHUD();
      this._updateComboHUD();
      this._updateDynamicButtonLabels();

      // Did we finish all 6 Jump Chances?!
      if (this.run.airIndex >= TOTAL_AIRS) {
        if (this.run.bails === 0) {
          this.run.score += 15000;
          this._showLinkBanner('🏆 6-AIR FULL CLEAN LINE BONUS!! +15,000');
        }
        r.mode = 'celebrate';
        setTimeout(() => {
          if (this.state === 'playing') this._finishRun();
        }, 1250);
      }
    }

    _triggerComicFreeze(stampText, tricks, earned, isPerfect, wall, isFresh) {
      if (!this.ui.comicSplash) return;
      this.comicFreezeTimer = Math.min(1.05, 0.72 + Math.max(0, tricks.length - 2) * 0.08); // Crisp auto-resuming comic splash!
      this.comicWall = wall;
      this.audio.comicImpact(isPerfect);

      // Hide competing transient banners during the comic splash so the bubble owns the moment!
      this.ui.callout.classList.remove('show');
      this.ui.postureVerdict.classList.remove('show');

      const bubble = this.ui.comicBubble;
      bubble.className = 'comic-bubble';
      if (window.innerWidth >= 600) {
        // Place bubble cleanly on the opposite half of the landed wall so it never covers the skater!
        bubble.classList.add(wall > 0 ? 'side-left' : 'side-right');
      }

      this.ui.comicStamp.textContent = stampText;
      this.ui.comicStamp.className = 'comic-stamp' + (isPerfect ? '' : ' clean');

      // Render ALL entered tricks, flips, spins & grabs with individual points (ZERO truncation!)
      this.ui.comicTricks.classList.toggle('many', tricks.length >= 4);
      const rows = tricks.map((t) => {
        const isRot = t.category === 'FLIP' || t.category === 'SPIN';
        const catCls = isRot ? 'spin' : '';
        let badgeHtml = `<span class="comic-pts-pill">+${t.pts.toLocaleString()}</span><span class="comic-kind-tag ${catCls}">${t.category}</span>`;
        if (t.varietyTag) {
          const vCls = t.varietyTag.startsWith('NEW') ? 'new' : 'repeat';
          badgeHtml += `<span class="comic-kind-tag ${vCls}">${t.varietyTag}</span>`;
        }
        return `<div class="comic-trick-line"><span>${t.name}</span>${badgeHtml}</div>`;
      });
      if (isFresh) {
        rows.push(`<div class="comic-trick-line" style="grid-column:1/-1"><span class="comic-kind-tag new">✨ 違う技ボーナス +30%</span><span class="comic-kind-tag">CHAIN ×${this.run.chain}</span></div>`);
      } else if (this.run.chain >= 2) {
        rows.push(`<div class="comic-trick-line" style="grid-column:1/-1"><span class="comic-kind-tag">🔥 CHAIN ×${this.run.chain}</span></div>`);
      }

      this.ui.comicTricks.innerHTML = rows.join('');
      this.ui.comicScore.textContent = `+${earned.toLocaleString()} PTS!!`;
      this.ui.comicSplash.classList.remove('hidden');
    }

    // =========================================================================
    // Trick Triggers (Input-Buffered 4-Way Flick + Direction Flash + Revert!)
    // =========================================================================
    _flashDirLabel(dir) {
      const map = { up: 'dir-up', down: 'dir-down', left: 'dir-left', right: 'dir-right' };
      const id = map[dir];
      if (!id) return;
      const el = document.getElementById(id);
      if (!el) return;
      el.classList.add('lit');
      clearTimeout(el._litT);
      el._litT = setTimeout(() => el.classList.remove('lit'), 240);
    }

    actionDirectionTrick(dir, fromBuffer) {
      const r = this.rider;
      const isBmx = RIDES[this.rideIdx].isBmx;
      if (r.mode !== 'air') {
        // Buffer eager pre-lip flick right as the skater climbs into coping launch!
        if (r.mode === 'pipe' && Math.abs(r.s) > this.arena.S_MAX - 2.2) {
          this.trickBuffer = { dir, timer: 0.26 };
          this._flashDirLabel(dir);
        }
        return;
      }
      if (r.activeTrick && r.activeTrick.elapsed < r.activeTrick.duration * 0.62) {
        // Input buffer! Fires automatically on the exact frame the current trick clears 62%!
        if (!fromBuffer) {
          this.trickBuffer = { dir, timer: 0.26 };
          this._flashDirLabel(dir);
        }
        return;
      }
      this._flashDirLabel(dir);

      let t;
      if (isBmx) {
        if (dir === 'up') {
          t = r.flipCycle++ % 2 === 0
            ? { kind: 'barspin', name: 'BARSPIN', cat: 'ハンドル技', pts: 420, dur: 0.30 }
            : { kind: 'xup', name: 'X-UP', cat: 'ハンドル技', pts: 460, dur: 0.34 };
        } else if (dir === 'left') {
          t = r.flipCycle++ % 2 === 0
            ? { kind: 'nohander', name: 'NO-HANDER', cat: '大技', pts: 640, dur: 0.44, sig: true }
            : { kind: 'tabletop', name: 'TABLETOP', cat: 'グラブスタイル', pts: 460, dur: 0.34 };
        } else if (dir === 'right') {
          t = r.whipCycle++ % 2 === 0
            ? { kind: 'cancan', name: 'CAN-CAN', cat: 'フット技', pts: 680, dur: 0.46, sig: true }
            : { kind: 'toboggan', name: 'TOBOGGAN GRAB', cat: 'シートグラブ', pts: 740, dur: 0.48, sig: true };
        } else if (dir === 'down') {
          t = r.whipCycle++ % 2 === 0
            ? { kind: 'superman', name: 'SUPERMAN GRAB', cat: '大技グラブ', pts: 860, dur: 0.54, sig: true }
            : { kind: 'dblwhip', name: 'DOUBLE TAILWHIP', cat: '大技ウィップ', pts: 880, dur: 0.48, sig: true };
        } else {
          t = { kind: 'tailwhip', name: 'TAILWHIP', cat: 'ウィップ', pts: 520, dur: 0.36 };
        }
      } else {
        if (dir === 'up') {
          const list = [
            { kind: 'kickflip', name: 'KICKFLIP', cat: 'フリップ', pts: 400, dur: 0.30 },
            { kind: 'varial', name: 'VARIAL FLIP', cat: 'フリップ', pts: 500, dur: 0.34 },
            { kind: 'treflip', name: '360 TRE FLIP', cat: 'フリップ', pts: 660, dur: 0.40 },
          ];
          t = list[r.flipCycle++ % list.length];
        } else if (dir === 'left') {
          t = r.flipCycle++ % 2 === 0
            ? { kind: 'heelflip', name: 'HEELFLIP', cat: 'フリップ', pts: 440, dur: 0.32 }
            : { kind: 'laserflip', name: 'LASER FLIP', cat: 'フリップ', pts: 700, dur: 0.42 };
        } else if (dir === 'right') {
          t = r.whipCycle++ % 2 === 0
            ? { kind: 'benihana', name: 'BENIHANA GRAB', cat: 'グラブ', pts: 760, dur: 0.48, sig: true }
            : { kind: 'hardflip', name: 'HARDFLIP', cat: 'フリップ', pts: 640, dur: 0.38 };
        } else if (dir === 'down') {
          t = r.whipCycle++ % 2 === 0
            ? { kind: 'christair', name: 'CHRIST AIR', cat: '大技グラブ', pts: 880, dur: 0.54, sig: true }
            : { kind: 'impossible', name: 'IMPOSSIBLE', cat: '大技フリップ', pts: 740, dur: 0.42, sig: true };
        } else {
          const list = [
            { kind: 'indy', name: 'INDY GRAB', cat: 'グラブ', pts: 420, dur: 0.34 },
            { kind: 'shuvit', name: '360 SHUVIT', cat: 'スピン技', pts: 480, dur: 0.34 },
            { kind: 'melon', name: 'MELON GRAB', cat: 'グラブ', pts: 500, dur: 0.36 },
          ];
          t = list[r.whipCycle++ % list.length];
        }
      }

      this.coach.tricked = true;
      r.activeTrick = { kind: t.kind, name: t.name, elapsed: 0, duration: t.dur };
      r.vy += 0.35; // subtle hangtime cushion for crisp feel
      this._addAirTrick(t.kind, t.name, t.pts, !!t.sig, t.cat);
      this.audio.trick(r.airMult, !!t.sig);
      this.spawnSparks(r.x, r.y + 0.4, 0, t.sig ? ['#ffe066', '#48f0ff', '#ffffff'] : ['#48f0ff', '#ffffff'], t.sig ? 14 : 7, 0.9);
      if (t.sig) {
        this.slowMoTimer = 0.20;
        this._showCallout(t.name + '!!', 'gold');
      }
    }

    actionPipeRevertBridge() {
      const r = this.rider;
      const A = this.arena;
      if (r.mode !== 'pipe' || r.revertTimer > 0) return;
      const p = A.samplePipe(r.s);
      if (p.zone !== 'flat') return;

      r.revertTimer = 0.28;
      this.coach.reverted = true;
      this.audio.revert();
      this._haptic(14);
      this.spawnSparks(r.x, r.y + 0.08, 0, ['#ffe066', '#48f0ff', '#ffffff'], 12, 0.95);

      if (!r.flatBridgeDone && this.run.airIndex > 0) {
        r.flatBridgeDone = true;
        this.run.chain += 1;
        if (this.run.chain > this.run.maxChain) this.run.maxChain = this.run.chain;
        const pts = Math.round(350 * GEARS[this.run.gear].mult);
        this.run.score += pts;
        r.pumpCharge = Math.min(1, r.pumpCharge + 0.35);
        this._showLinkBanner(`🔄 180° REVERT BRIDGE!! CHAIN ×${this.run.chain} (+${pts})`);
        this._refreshHitsHUD();
      } else {
        this._showLinkBanner('180° REVERT!!');
      }
    }

    // =========================================================================
    // Visual FX, Cheering Crowd & Responsive Portrait/Landscape Camera
    // =========================================================================
    _updateVisualFX(dt) {
      // Animate cheering voxel spectators & pulsing PA speakers on the halfpipe decks!
      this.crowdHype = Math.max(0, this.crowdHype - dt * 0.9);
      this.speakerPulse = Math.max(0, this.speakerPulse - dt * 3.2);

      const jumpAmp = 0.05 + this.crowdHype * 0.22;
      const jumpFreq = 5.5 + this.crowdHype * 7.5;
      for (let i = 0; i < this.arena.spectators.length; i++) {
        const sp = this.arena.spectators[i];
        const bounce = Math.abs(Math.sin(this.elapsed * jumpFreq + sp.phase)) * jumpAmp;
        sp.mesh.position.y = sp.homeY + bounce;
      }
      const spkScale = 1 + this.speakerPulse * 0.12;
      for (let i = 0; i < this.arena.speakers.length; i++) {
        this.arena.speakers[i].scale.set(spkScale, 1 + this.speakerPulse * 0.08, spkScale);
      }

      // Expanding landing rings (crisp focused burst around coping without washing out the background!)
      for (let i = this.landRings.length - 1; i >= 0; i--) {
        const rg = this.landRings[i];
        rg.life -= dt;
        const t = 1 - Math.max(0, rg.life / rg.maxLife);
        rg.mesh.scale.setScalar(1 + t * 1.15);
        rg.mat.opacity = (1 - t) * 0.65;
        if (rg.life <= 0) {
          this.scene.remove(rg.mesh);
          rg.mesh.geometry.dispose();
          rg.mat.dispose();
          this.landRings.splice(i, 1);
        }
      }

      // GPU-instanced voxel sparks
      let dirty = false;
      for (let i = 0; i < this.MAX_SPARKS; i++) {
        const p = this.sparks[i];
        if (!p.alive) continue;
        dirty = true;
        p.life -= dt;
        if (p.life <= 0) {
          p.alive = false;
          this.sparkMesh.setMatrixAt(i, this._zeroMat);
          continue;
        }
        p.vy -= 17 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.rx += dt * 8;
        p.ry += dt * 7;
        const sc = p.scale * (p.life < 0.16 ? p.life / 0.16 : 1);
        this._dummy.position.set(p.x, p.y, p.z);
        this._dummy.rotation.set(p.rx, p.ry, 0);
        this._dummy.scale.setScalar(sc);
        this._dummy.updateMatrix();
        this.sparkMesh.setMatrixAt(i, this._dummy.matrix);
      }
      if (dirty) this.sparkMesh.instanceMatrix.needsUpdate = true;
    }

    _updateCamera(dt) {
      this.shakeMag = Math.max(0, this.shakeMag - dt * 2.5);
      const r = this.rider;
      const A = this.arena;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const aspect = w / Math.max(1, h);
      const isPortrait = aspect < 0.85;
      const isPhoneLandscape = w > h && h <= 500;

      const atm = ATMOSPHERES[this.atmIdx];
      this.dirLight.position.set(atm.dirOffset[0], atm.dirOffset[1], atm.dirOffset[2]);
      this.dirLight.target.position.set(0, 3, 0);

      if (this.freezePhotoMode && this.state === 'playing') {
        this.freezeOrbit += dt * 0.55;
        const rad = isPortrait ? 6.4 : isPhoneLandscape ? 6.8 : 7.2;
        const ang = Math.sin(this.freezeOrbit) * 0.45;
        this.camera.position.set(r.x + Math.sin(ang) * rad, r.y + 1.8, Math.cos(ang) * rad);
        this.camera.lookAt(r.x, r.y + 0.85, 0);
        return;
      }

      if (this.state === 'title') {
        // Pull back slightly on title so BOTH our streetwear cap+shades skater AND the entire U-halfpipe shine!
        const sway = Math.sin(this.elapsed * 0.45) * 1.1;
        this.camera.position.set(sway, isPortrait ? 3.2 : 2.9, isPortrait ? 13.4 : isPhoneLandscape ? 12.2 : 11.4);
        this.camera.lookAt(0, isPortrait ? 1.55 : 1.35, 0);
        return;
      }

      const airAlt = Math.max(0, r.y - A.Y_LIP);
      let desiredTx, desiredTy, desiredCamX, desiredCamY, desiredCamZ;
      let camSpeed = 6.2;

      if (this.comicFreezeTimer > 0) {
        // Dramatic tight comic-panel impact close-up right on the stomped coping wall!
        desiredTx = r.x - this.comicWall * 0.4;
        desiredTy = A.Y_LIP + 0.65;
        desiredCamX = desiredTx - this.comicWall * 1.2;
        desiredCamY = desiredTy + 1.4;
        desiredCamZ = isPortrait ? 12.8 : isPhoneLandscape ? 11.2 : 10.6;
        camSpeed = 12.0;
      } else if (r.mode === 'air') {
        // HEROIC AIR TRICK ZOOM-IN!! Tracks closely all the way up into stratospheric Gear 5 mega-airs (+30m!)
        const descendingLow = r.vy < -1.5 && airAlt < 4.6;
        const zoomInAmt = descendingLow ? clamp((airAlt - 1.0) / 3.6, 0, 1) : 1.0;
        const megaPull = clamp((airAlt - 9.0) * 0.14, 0, 3.2);
        const bodyX = r.x - Math.sin(r.pitch) * 0.75;
        const bodyY = r.y + Math.cos(r.pitch) * 0.75;

        if (isPortrait) {
          desiredTx = lerp(clamp(bodyX * 0.86, -7.2, 7.2), bodyX, zoomInAmt);
          desiredTy = lerp(bodyY * 0.76 + 0.7, bodyY - 0.1, zoomInAmt);
          desiredCamZ = lerp(17.6, 12.2 + megaPull, zoomInAmt);
          desiredCamX = desiredTx * 0.92;
          desiredCamY = desiredTy + lerp(2.4, 1.2, zoomInAmt);
        } else if (isPhoneLandscape) {
          desiredTx = lerp(clamp(bodyX * 0.68, -6.0, 6.0), bodyX, zoomInAmt);
          desiredTy = lerp(bodyY * 0.74 + 1.0, bodyY + 0.1, zoomInAmt);
          desiredCamZ = lerp(16.8, 10.6 + megaPull, zoomInAmt);
          desiredCamX = desiredTx * 0.88;
          desiredCamY = desiredTy + lerp(2.0, 1.0, zoomInAmt);
        } else {
          desiredTx = lerp(clamp(bodyX * 0.70, -6.2, 6.2), bodyX, zoomInAmt);
          desiredTy = lerp(bodyY * 0.76 + 1.1, bodyY + 0.15, zoomInAmt);
          desiredCamZ = lerp(17.5, 10.2 + megaPull, zoomInAmt);
          desiredCamX = desiredTx * 0.88;
          desiredCamY = desiredTy + lerp(2.1, 1.05, zoomInAmt);
        }
        camSpeed = 6.2;
      } else {
        // PULL BACK WIDE on Start / Drop-In / Pipe Riding so the ENTIRE U-shaped Halfpipe & Pump Zones are super clear!
        if (isPortrait) {
          desiredTx = clamp(r.x * 0.48, -4.4, 4.4);
          desiredTy = 2.1;
          desiredCamZ = 24.8;
          desiredCamX = desiredTx * 0.75;
          desiredCamY = 5.2;
        } else if (isPhoneLandscape) {
          desiredTx = clamp(r.x * 0.20, -1.8, 1.8);
          desiredTy = 2.8;
          desiredCamZ = 23.6;
          desiredCamX = desiredTx * 0.65;
          desiredCamY = 5.4;
        } else {
          desiredTx = clamp(r.x * 0.24, -2.2, 2.2);
          desiredTy = 3.2;
          desiredCamZ = 25.0;
          desiredCamX = desiredTx * 0.68;
          desiredCamY = 5.9;
        }
        camSpeed = 4.6;
      }

      const k = Math.min(1, dt * camSpeed);
      this.camTarget.x = lerp(this.camTarget.x, desiredTx, k);
      this.camTarget.y = lerp(this.camTarget.y, desiredTy, k);
      this.camPosCur.x = lerp(this.camPosCur.x, desiredCamX, k);
      this.camPosCur.y = lerp(this.camPosCur.y, desiredCamY, k);
      this.camPosCur.z = lerp(this.camPosCur.z, desiredCamZ, k);

      this.fovPunch = lerp(this.fovPunch, 0, Math.min(1, dt * 6.0));
      const baseFov = isPortrait ? 52 : isPhoneLandscape ? 41 : 38;
      const targetFov = baseFov + this.fovPunch - (r.mode === 'pipe' && this.input.pump ? r.pumpCharge * 2.2 : 0);
      if (Math.abs(this.camera.fov - targetFov) > 0.04) {
        this.camera.fov = lerp(this.camera.fov, targetFov, Math.min(1, dt * 8));
        this.camera.updateProjectionMatrix();
      }

      const sx = (Math.random() - 0.5) * this.shakeMag;
      const sy = (Math.random() - 0.5) * this.shakeMag;
      this.camera.position.set(this.camPosCur.x + sx, this.camPosCur.y + sy, this.camPosCur.z);
      this.camera.lookAt(this.camTarget.x, this.camTarget.y, 0);
      this.camera.updateMatrixWorld();
    }

    // =========================================================================
    // UI Binding, Dual-Zone Touch Gestures & Neon Swipe Canvas
    // =========================================================================
    _bindUI() {
      this.ui = {
        titleScreen: document.getElementById('screen-title'),
        titleBest: document.getElementById('title-best'),
        hud: document.getElementById('hud'),
        menuScreen: document.getElementById('screen-menu'),
        resultScreen: document.getElementById('screen-result'),
        scoreText: document.getElementById('score-text'),
        gearBadge: document.getElementById('gear-badge'),
        gearLabel: document.getElementById('gear-label'),
        gearMult: document.getElementById('gear-mult'),
        hitsLabel: document.getElementById('hits-label'),
        hitsPips: document.getElementById('hits-pips'),
        chainPill: document.getElementById('chain-pill'),
        comboBox: document.getElementById('combo-box'),
        comboAlt: document.getElementById('combo-alt'),
        comboCalc: document.getElementById('combo-calc'),
        comboList: document.getElementById('combo-list'),
        pumpMeter: document.getElementById('pump-meter'),
        pumpStatus: document.getElementById('pump-status'),
        pumpBoostTag: document.getElementById('pump-boost-tag'),
        pumpFill: document.getElementById('pump-fill'),
        callout: document.getElementById('callout-banner'),
        postureVerdict: document.getElementById('posture-verdict'),
        linkBanner: document.getElementById('link-banner'),
        comicSplash: document.getElementById('comic-splash'),
        comicBubble: document.getElementById('comic-bubble'),
        comicStamp: document.getElementById('comic-stamp'),
        comicTricks: document.getElementById('comic-tricks'),
        comicScore: document.getElementById('comic-score'),
        coachTip: document.getElementById('coach-tip'),
        anchorLeft: document.getElementById('anchor-left'),
        anchorRight: document.getElementById('anchor-right'),
        knobLeft: document.getElementById('knob-left'),
        knobRight: document.getElementById('knob-right'),
        btnPhoto: document.getElementById('btn-photo'),
        resultRank: document.getElementById('result-rank'),
        resultTitle: document.getElementById('result-title'),
        resultStars: document.getElementById('result-stars'),
        resultNextRank: document.getElementById('result-next-rank'),
        resultNewBest: document.getElementById('result-new-best'),
        resultStats: document.getElementById('result-stats'),
        resultAirs: document.getElementById('result-airs'),
        resultAirDetail: document.getElementById('result-air-detail'),
        techPill: document.getElementById('tech-stats'),
      };

      this._refreshTitleBest();

      document.getElementById('btn-start').addEventListener('click', () => {
        this.audio.unlock();
        this.startRun();
      });
      document.getElementById('btn-retry').addEventListener('click', () => {
        this.audio.unlock();
        this.startRun();
      });
      document.getElementById('btn-back-title').addEventListener('click', () => {
        this.freezePhotoMode = false;
        this.paused = false;
        document.body.classList.remove('photo-mode');
        this.state = 'title';
        this.ui.resultScreen.classList.add('hidden');
        this.ui.hud.classList.add('hidden');
        this.ui.btnPhoto.classList.add('hidden');
        this.ui.titleScreen.classList.remove('hidden');
        this._resetRun();
      });

      document.querySelectorAll('.ride-choice').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.audio.unlock();
          this.selectRide(Number(btn.dataset.ride));
          this.audio.trick(2, false);
        });
      });

      this.ui.btnPhoto.addEventListener('click', () => this.toggleFreezePhoto());
      document.getElementById('btn-menu').addEventListener('click', () => {
        if (this.paused) this.closeMenu(); else this.openMenu();
      });
      document.getElementById('btn-menu-close').addEventListener('click', () => this.closeMenu());
      document.getElementById('btn-menu-resume').addEventListener('click', () => this.closeMenu());
      document.getElementById('btn-menu-restart').addEventListener('click', () => {
        this.closeMenu();
        this.audio.unlock();
        this.startRun();
      });

      document.getElementById('opt-ride-skate').addEventListener('click', () => {
        this.audio.unlock(); this.selectRide(1); this.audio.trick(2, false);
      });
      document.getElementById('opt-ride-bmx').addEventListener('click', () => {
        this.audio.unlock(); this.selectRide(0); this.audio.trick(1, false);
      });
      document.querySelectorAll('.atm-opt').forEach((btn) => {
        btn.addEventListener('click', () => this.applyAtmosphere(Number(btn.dataset.atm)));
      });
      document.getElementById('opt-pixel').addEventListener('click', () => this.togglePixelMode());
      const muteOpt = document.getElementById('opt-mute');
      muteOpt.addEventListener('click', () => {
        const m = this.audio.toggleMute();
        muteOpt.textContent = m ? 'サウンド: OFF' : 'サウンド: ON';
        muteOpt.classList.toggle('active', !m);
      });

      this._bindTouchZones();
    }

    _bindTouchZones() {
      const zLeft = document.getElementById('zone-left');
      const zRight = document.getElementById('zone-right');

      // Bulletproof Mobile Anti-Zoom Shield (blocks iOS Safari gesturestart/change/end pinch-zoom,
      // 2+ finger multi-touch zoom across zones, and double-tap-to-zoom without breaking modal buttons!)
      if (!window.__vvjAntiZoomBound) {
        window.__vvjAntiZoomBound = true;
        const blockGesture = (e) => e.preventDefault();
        document.addEventListener('gesturestart', blockGesture, { passive: false });
        document.addEventListener('gesturechange', blockGesture, { passive: false });
        document.addEventListener('gestureend', blockGesture, { passive: false });

        document.addEventListener('touchstart', (e) => {
          if (e.touches.length > 1) {
            e.preventDefault();
          } else if (this.state === 'playing' && !this.paused && !e.target.closest('button')) {
            e.preventDefault();
          }
        }, { passive: false });

        document.addEventListener('touchmove', (e) => {
          if (e.touches.length > 1) {
            e.preventDefault();
          } else if (this.state === 'playing' && !this.paused && !e.target.closest('.sheet-card')) {
            e.preventDefault();
          }
        }, { passive: false });

        let lastTouchEnd = 0;
        document.addEventListener('touchend', (e) => {
          const now = performance.now();
          if (e.touches.length > 0 || (now - lastTouchEnd < 320 && !e.target.closest('button'))) {
            if (!e.target.closest('button')) e.preventDefault();
          }
          lastTouchEnd = now;
        }, { passive: false });

        document.addEventListener('dblclick', (e) => {
          if (!e.target.closest('button')) e.preventDefault();
        }, { passive: false });
      }

      const preventTouch = (e) => { if (this.state === 'playing' && !this.paused) e.preventDefault(); };
      zLeft.addEventListener('touchstart', preventTouch, { passive: false });
      zLeft.addEventListener('touchmove', preventTouch, { passive: false });
      zRight.addEventListener('touchstart', preventTouch, { passive: false });
      zRight.addEventListener('touchmove', preventTouch, { passive: false });

      const updateLeft = () => {
        if (!this.leftPtr) return;
        const dx = this.leftPtr.curX - this.leftPtr.startX;
        const dy = this.leftPtr.curY - this.leftPtr.startY;
        const dist = Math.hypot(dx, dy);
        const maxR = 28;
        const kx = dist > maxR ? (dx / dist) * maxR : dx;
        const ky = dist > maxR ? (dy / dist) * maxR : dy;
        this.ui.knobLeft.style.transform = `translate(${kx.toFixed(1)}px, ${ky.toFixed(1)}px)`;

        if (this.rider && this.rider.mode === 'air') {
          this.input.pump = false;
          // Smartphone Ergonomic Dominant-Axis Separation: prevents accidental pitch tilt when spinning horizontally!
          const DEAD = 12;
          const ax = Math.abs(dx);
          const ay = Math.abs(dy);
          const pureHoriz = ax > DEAD && ax > ay * 1.45;
          const pureVert = ay > DEAD && ay > ax * 1.45;
          this.input.spinLeft = (pureHoriz || (!pureVert && ax > DEAD)) && dx < -DEAD;
          this.input.spinRight = (pureHoriz || (!pureVert && ax > DEAD)) && dx > DEAD;
          this.input.flipUp = (pureVert || (!pureHoriz && ay > DEAD)) && dy < -DEAD;
          this.input.flipDown = (pureVert || (!pureHoriz && ay > DEAD)) && dy > DEAD;
        } else {
          this.input.pump = true;
          this.input.spinLeft = false;
          this.input.spinRight = false;
          this.input.flipUp = false;
          this.input.flipDown = false;
        }
        this._updateDynamicButtonLabels();
      };

      zLeft.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (this.state !== 'playing' || this.paused || this.freezePhotoMode) return;
        this.audio.unlock();
        if (this.leftPtr) return;
        try { zLeft.setPointerCapture(e.pointerId); } catch (_) {}
        this.leftPtr = { id: e.pointerId, startX: e.clientX, startY: e.clientY, curX: e.clientX, curY: e.clientY };
        this.ui.anchorLeft.classList.add('active');
        updateLeft();
      });
      zLeft.addEventListener('pointermove', (e) => {
        if (!this.leftPtr || e.pointerId !== this.leftPtr.id) return;
        e.preventDefault();
        this.leftPtr.curX = e.clientX;
        this.leftPtr.curY = e.clientY;
        updateLeft();
      });
      const releaseLeft = (e) => {
        if (!this.leftPtr || e.pointerId !== this.leftPtr.id) return;
        this.leftPtr = null;
        this.input.pump = false;
        this.input.spinLeft = false;
        this.input.spinRight = false;
        this.input.flipUp = false;
        this.input.flipDown = false;
        this.ui.anchorLeft.classList.remove('active');
        this.ui.knobLeft.style.transform = 'translate(0, 0)';
        this._updateDynamicButtonLabels();
      };
      zLeft.addEventListener('pointerup', releaseLeft);
      zLeft.addEventListener('pointercancel', releaseLeft);

      const FLICK_PX = 16;
      zRight.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (this.state !== 'playing' || this.paused || this.freezePhotoMode) return;
        this.audio.unlock();
        if (this.rightPtr) return;
        try { zRight.setPointerCapture(e.pointerId); } catch (_) {}
        this.rightPtr = { id: e.pointerId, startX: e.clientX, startY: e.clientY, curX: e.clientX, curY: e.clientY, flicked: false, lastFlickTs: 0 };
        this.ui.anchorRight.classList.add('active');
      });
      zRight.addEventListener('pointermove', (e) => {
        if (!this.rightPtr || e.pointerId !== this.rightPtr.id) return;
        e.preventDefault();
        this.rightPtr.curX = e.clientX;
        this.rightPtr.curY = e.clientY;
        const dx = this.rightPtr.curX - this.rightPtr.startX;
        const dy = this.rightPtr.curY - this.rightPtr.startY;
        const dist = Math.hypot(dx, dy);
        const maxR = 26;
        const kx = dist > maxR ? (dx / dist) * maxR : dx;
        const ky = dist > maxR ? (dy / dist) * maxR : dy;
        this.ui.knobRight.style.transform = `translate(${kx.toFixed(1)}px, ${ky.toFixed(1)}px)`;

        // Snappy Continuous Multi-Flick! Re-arms after 170ms so you can chain 4+ tricks effortlessly with one thumb!
        const now = performance.now();
        const readyToFlick = !this.rightPtr.flicked || (now - this.rightPtr.lastFlickTs > 170);
        if (readyToFlick && dist >= FLICK_PX) {
          this.rightPtr.flicked = true;
          this.rightPtr.lastFlickTs = now;
          const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy < 0 ? 'up' : 'down');
          this._handleRightSwipe(dir, this.rightPtr.startX, this.rightPtr.startY, this.rightPtr.curX, this.rightPtr.curY);
          // Re-anchor origin to current thumb position for effortless chained flicks!
          this.rightPtr.startX = this.rightPtr.curX;
          this.rightPtr.startY = this.rightPtr.curY;
        }
      });
      const releaseRight = (e) => {
        if (!this.rightPtr || e.pointerId !== this.rightPtr.id) return;
        const ptr = this.rightPtr;
        this.rightPtr = null;
        this.ui.anchorRight.classList.remove('active');
        this.ui.knobRight.style.transform = 'translate(0, 0)';
        if (!ptr.flicked && this.state === 'playing' && !this.paused && !this.freezePhotoMode) {
          this._handleRightTap(ptr.curX, ptr.curY);
        }
      };
      zRight.addEventListener('pointerup', releaseRight);
      zRight.addEventListener('pointercancel', releaseRight);
    }

    _handleRightTap(px, py) {
      const r = this.rider;
      const gCfg = GEARS[this.run.gear];
      this._spawnGestureTap(px, py, '#ffd15c');

      if (r.mode === 'pipe') {
        r.lipPopTimer = 0.52;
        if (r.pumpCharge >= 0.38 && r.pumpReleaseBonus <= 0) {
          r.pumpReleaseBonus = 0.85 + r.pumpCharge * 1.65;
        }
        this._haptic(12);
      } else if (r.mode === 'air') {
        const airH = Math.max(0, r.y - this.arena.Y_LIP);
        if (r.vy < -0.3 && airH < 5.6) {
          // Generous Smart CATCH STOMP! Snaps any trick >= 48% done cleanly onto the feet!
          r.landTapTimer = gCfg.perfectWin;
          if (r.activeTrick && (r.activeTrick.elapsed / r.activeTrick.duration) >= 0.48) {
            r.activeTrick = null;
            this.audio.catchStomp();
            this.spawnSparks(r.x, r.y + 0.15, 0, ['#ffe066', '#48f0ff', '#ffffff'], 8, 0.8);
          }
          this._haptic(12);
          this._spawnGestureTap(px, py, '#ffe66d');
        } else {
          this._haptic(12);
          this.actionDirectionTrick('tap');
        }
      }
    }

    _handleRightSwipe(dir, x1, y1, x2, y2) {
      const r = this.rider;
      const col = dir === 'down' ? '#ffe066' : dir === 'up' ? '#48f0ff' : '#ff6b8a';
      this._spawnGestureSwipe(x1, y1, x2, y2, col);
      this._haptic(14);

      if (r.mode === 'pipe') {
        if (dir === 'left' || dir === 'right') {
          this.actionPipeRevertBridge();
        } else if (dir === 'down') {
          r.manualMode = !r.manualMode;
        } else {
          r.lipPopTimer = 0.50;
          if (Math.abs(r.s) > this.arena.S_MAX - 2.2) this.actionDirectionTrick('up');
        }
      } else if (r.mode === 'air') {
        this.actionDirectionTrick(dir);
      }
    }

    _bindInput() {
      window.addEventListener('keydown', (e) => {
        const code = e.code;
        const first = !this.keys[code];
        this.keys[code] = true;

        if (code === 'KeyA' || code === 'ArrowLeft') { this.input.spinLeft = true; if (this.rider && this.rider.mode === 'pipe') this.input.pump = true; }
        if (code === 'KeyD' || code === 'ArrowRight') { this.input.spinRight = true; if (this.rider && this.rider.mode === 'pipe') this.input.pump = true; }
        if (code === 'KeyW' || code === 'ArrowUp') { this.input.flipUp = true; }
        if (code === 'KeyS' || code === 'ArrowDown') { this.input.flipDown = true; this.input.pump = true; }
        if (code === 'ShiftLeft' || code === 'ShiftRight') { this.input.pump = true; }

        if (!first) return;
        if (code === 'Escape') { this.paused ? this.closeMenu() : this.openMenu(); return; }
        if (code === 'KeyF') { this.toggleFreezePhoto(); return; }
        if (code === 'KeyT') { this.applyAtmosphere(this.atmIdx + 1); return; }
        if (code === 'KeyP') { this.togglePixelMode(); return; }
        if (code === 'KeyR') { this.selectRide(this.rideIdx + 1); return; }
        if (code === 'KeyM') {
          const m = this.audio.toggleMute();
          const mo = document.getElementById('opt-mute');
          if (mo) { mo.textContent = m ? 'サウンド: OFF' : 'サウンド: ON'; mo.classList.toggle('active', !m); }
          return;
        }

        if (this.state === 'title' && (code === 'Space' || code === 'Enter')) {
          e.preventDefault(); this.audio.unlock(); this.startRun(); return;
        }

        if (this.state === 'playing' && !this.paused && !this.freezePhotoMode) {
          if (code === 'Space') {
            e.preventDefault(); this.audio.unlock();
            this._handleRightTap(window.innerWidth * 0.75, window.innerHeight * 0.72);
          } else if (code === 'KeyW' || code === 'ArrowUp') {
            if (this.rider.mode === 'pipe') this.rider.lipPopTimer = 0.48;
          } else if (code === 'KeyJ') {
            e.preventDefault(); this.audio.unlock();
            if (this.rider.mode === 'air') this.actionDirectionTrick('up');
            else this.rider.lipPopTimer = 0.48;
          } else if (code === 'KeyK') {
            e.preventDefault(); this.audio.unlock();
            if (this.rider.mode === 'air') this.actionDirectionTrick('down');
            else this.actionPipeRevertBridge();
          } else if (code === 'KeyZ' || code === 'KeyU') {
            e.preventDefault(); this.audio.unlock();
            if (this.rider.mode === 'air') this.actionDirectionTrick('left');
            else this.actionPipeRevertBridge();
          } else if (code === 'KeyX' || code === 'KeyI') {
            e.preventDefault(); this.audio.unlock();
            if (this.rider.mode === 'air') this.actionDirectionTrick('right');
            else this.actionPipeRevertBridge();
          }
        }
      });

      window.addEventListener('keyup', (e) => {
        const code = e.code;
        this.keys[code] = false;
        this.input.spinLeft = !!(this.keys.KeyA || this.keys.ArrowLeft);
        this.input.spinRight = !!(this.keys.KeyD || this.keys.ArrowRight);
        this.input.flipUp = !!(this.keys.KeyW || this.keys.ArrowUp);
        this.input.flipDown = !!(this.keys.KeyS || this.keys.ArrowDown);
        this.input.pump = !!(this.keys.ShiftLeft || this.keys.ShiftRight || this.keys.KeyS || this.keys.ArrowDown || this.keys.KeyA || this.keys.KeyD || this.keys.ArrowLeft || this.keys.ArrowRight);
      });
    }

    // =========================================================================
    // HUD Updates, Gesture Canvas, Settings, Persistence & Contest Scorecard
    // =========================================================================
    applyAtmosphere(idx) {
      this.atmIdx = (idx + ATMOSPHERES.length) % ATMOSPHERES.length;
      const a = ATMOSPHERES[this.atmIdx];
      this.scene.background = new THREE.Color(a.bg);
      this.scene.fog = new THREE.FogExp2(a.fogColor, a.fogDensity);
      this.hemiLight.color.setHex(a.hemiSky);
      this.hemiLight.groundColor.setHex(a.hemiGround);
      this.hemiLight.intensity = a.hemiIntensity;
      this.dirLight.color.setHex(a.dirColor);
      this.dirLight.intensity = a.dirIntensity;
      this.arena.lampLights.forEach((pt) => { pt.intensity = a.lampIntensity; });
      document.querySelectorAll('.atm-opt').forEach((el) => {
        el.classList.toggle('active', Number(el.dataset.atm) === this.atmIdx);
      });
    }

    togglePixelMode() {
      this.pixelMode = !this.pixelMode;
      this._resize();
      const opt = document.getElementById('opt-pixel');
      if (opt) {
        opt.textContent = this.pixelMode ? '描画: ドット調' : '描画: 高精細';
        opt.classList.toggle('active', this.pixelMode);
      }
    }

    toggleFreezePhoto() {
      if (this.state !== 'playing' || this.paused) return;
      this.freezePhotoMode = !this.freezePhotoMode;
      this.freezeOrbit = 0;
      document.body.classList.toggle('photo-mode', this.freezePhotoMode);
      this.ui.btnPhoto.classList.toggle('active-photo', this.freezePhotoMode);
      this.ui.btnPhoto.textContent = this.freezePhotoMode ? '▶' : '📷';
      if (this.freezePhotoMode) this._showCallout('FREEZE FRAME!', 'cyan');
    }

    openMenu() {
      this.paused = true;
      this.ui.menuScreen.classList.remove('hidden');
      const resBtn = document.getElementById('btn-menu-resume');
      if (resBtn) resBtn.textContent = this.state === 'playing' ? 'つづける' : '閉じる';
    }

    closeMenu() {
      this.paused = false;
      this.ui.menuScreen.classList.add('hidden');
      this.lastFrameTs = performance.now();
    }

    _haptic(ms) {
      try { if (navigator.vibrate) navigator.vibrate(ms); } catch (_) {}
    }

    _loadBest() {
      try {
        const raw = localStorage.getItem('vvj_best_v1');
        if (raw) return JSON.parse(raw);
      } catch (_) {}
      return { bestScore: 0, bestRank: '-' };
    }

    _saveBest(score, rank) {
      let isNew = false;
      if (score > this.bestData.bestScore) {
        this.bestData.bestScore = score;
        this.bestData.bestRank = rank;
        isNew = true;
        try { localStorage.setItem('vvj_best_v1', JSON.stringify(this.bestData)); } catch (_) {}
      }
      this._refreshTitleBest();
      return isNew;
    }

    _evalRank(score, bails) {
      if (score >= 1200000 || (score >= 1000000 && bails === 0)) {
        return { rank: 'SS', cls: 'rank-ss', stars: '★★★', title: 'HALFPIPE GOD!!', nextNote: '👑 最高ランク SS 達成!!' };
      }
      if (score >= 500000) {
        const need = Math.max(0, 1000000 - score);
        return {
          rank: 'S+',
          cls: 'rank-splus',
          stars: '★★★',
          title: 'OVERDRIVE LEGEND!!',
          nextNote: need > 0 ? `次ランク SS まであと ${need.toLocaleString()} PTS（ノーミス100万）` : 'SSにはノーミス100万 or 120万PTS！',
        };
      }
      if (score >= 250000) {
        return { rank: 'S', cls: 'rank-s', stars: '★★★', title: 'VERT PRO!!', nextNote: `次ランク S+ まであと ${(500000 - score).toLocaleString()} PTS` };
      }
      if (score >= 100000) {
        return { rank: 'A', cls: 'rank-a', stars: '★★☆', title: 'HALFPIPE SHREDDER!', nextNote: `次ランク S まであと ${(250000 - score).toLocaleString()} PTS` };
      }
      if (score >= 40000) {
        return { rank: 'B', cls: 'rank-b', stars: '★★☆', title: 'STREET RIDER!', nextNote: `次ランク A まであと ${(100000 - score).toLocaleString()} PTS` };
      }
      if (score >= 15000) {
        return { rank: 'C', cls: 'rank-c', stars: '★☆☆', title: 'ROOKIE RUN', nextNote: `次ランク B まであと ${(40000 - score).toLocaleString()} PTS` };
      }
      return { rank: 'D', cls: 'rank-d', stars: '☆☆☆', title: 'KEEP PRACTICING!', nextNote: `次ランク C まであと ${(15000 - score).toLocaleString()} PTS` };
    }

    _refreshTitleBest() {
      if (!this.ui.titleBest) return;
      if (this.bestData.bestScore > 0) {
        const displayRank = (this.bestData.bestRank === 'SS' && this.bestData.bestScore >= 1000000)
          ? 'SS'
          : this._evalRank(this.bestData.bestScore, 1).rank;
        this.ui.titleBest.innerHTML = `BEST SCORE <strong>${this.bestData.bestScore.toLocaleString()}</strong> (${displayRank})`;
        this.ui.titleBest.classList.remove('hidden');
      } else {
        this.ui.titleBest.classList.add('hidden');
      }
    }

    _updateTechStatsHUD() {
      const s = this.assets.getSummary();
      if (this.ui.techPill) {
        this.ui.techPill.textContent =
          `Sprite Stack ${s.models}パーツ / ${s.voxels.toLocaleString()} voxel → Greedy ${s.greedyQuads.toLocaleString()} quad (-${s.reductionVsNaive}%)`;
      }
    }

    _refreshGearHUD(animatePop) {
      const g = this.run.gear;
      const cfg = GEARS[g];
      const badge = this.ui.gearBadge;
      badge.className = `gear-badge gear-${g}${animatePop ? ' shift-pop' : ''}`;
      this.ui.gearLabel.textContent = cfg.name;
      this.ui.gearMult.textContent = `×${cfg.mult.toFixed(1)}`;
      const segs = badge.querySelectorAll('.g-seg');
      segs.forEach((el, i) => el.classList.toggle('on', i < g));
      if (animatePop) setTimeout(() => badge.classList.remove('shift-pop'), 220);
    }

    _refreshHitsHUD() {
      const idx = Math.min(TOTAL_AIRS, this.run.airIndex + 1);
      this.ui.hitsLabel.textContent = this.run.airIndex >= TOTAL_AIRS ? 'RUN COMPLETE!' : `AIR ${idx} / ${TOTAL_AIRS}`;
      const pips = this.ui.hitsPips.querySelectorAll('.hit-pip');
      pips.forEach((pip, i) => {
        const rec = this.run.airLog[i];
        pip.className = 'hit-pip';
        if (rec) {
          pip.classList.add(rec.grade);
          pip.textContent = rec.grade === 'bail' ? '✕' : String(i + 1);
        } else if (i === this.run.airIndex) {
          pip.classList.add('active');
          pip.textContent = String(i + 1);
        } else {
          pip.textContent = String(i + 1);
        }
      });

      if (this.run.chain >= 2) {
        this.ui.chainPill.textContent = `CHAIN ×${this.run.chain}`;
        this.ui.chainPill.classList.remove('hidden');
      } else {
        this.ui.chainPill.classList.add('hidden');
      }
    }

    _updateComboHUD() {
      const r = this.rider;
      if (r.mode === 'air' && (r.airBasePts > 0 || r.airPeakH > 0.8)) {
        const gCfg = GEARS[this.run.gear];
        this.ui.comboBox.classList.remove('hidden');
        this.ui.comboAlt.textContent = `+${r.airPeakH.toFixed(1)}m AIR`;
        const totalBase = r.airBasePts + Math.round(r.airPeakH * 65);
        this.ui.comboCalc.textContent = `${totalBase.toLocaleString()} × ${Math.max(1, r.airMult)} (G${gCfg.gear})`;
        this.ui.comboList.textContent = r.airComboNames.length ? r.airComboNames.join('  +  ') : 'フリックで技を決めろ！';
      } else {
        this.ui.comboBox.classList.add('hidden');
      }
    }

    _updateDynamicButtonLabels() {
      const isBmx = RIDES[this.rideIdx].isBmx;
      const inAir = this.rider && this.rider.mode === 'air';
      const lLab = document.getElementById('left-knob-label');
      const lSub = document.getElementById('left-knob-sub');
      const rLab = document.getElementById('right-knob-label');
      const rSub = document.getElementById('right-knob-sub');
      const lDirU = document.getElementById('ldir-u');
      const lDirL = document.getElementById('ldir-l');
      const lDirR = document.getElementById('ldir-r');
      const lDirD = document.getElementById('ldir-d');
      const dU = document.getElementById('dir-up');
      const dD = document.getElementById('dir-down');
      const dL = document.getElementById('dir-left');
      const dR = document.getElementById('dir-right');
      if (!lLab || !rLab) return;

      if (lDirU) {
        lDirU.textContent = '▲ FRONT';
        lDirU.classList.toggle('dim', !inAir);
        lDirU.classList.toggle('lit', inAir && this.input.flipUp);
      }
      if (lDirL) {
        lDirL.textContent = '◀ SPIN';
        lDirL.classList.toggle('dim', !inAir);
        lDirL.classList.toggle('lit', inAir && this.input.spinLeft);
      }
      if (lDirR) {
        lDirR.textContent = 'SPIN ▶';
        lDirR.classList.toggle('dim', !inAir);
        lDirR.classList.toggle('lit', inAir && this.input.spinRight);
      }
      if (lDirD) {
        lDirD.textContent = inAir ? '▼ BACK' : '▼ パンプ';
        lDirD.classList.remove('dim');
        lDirD.classList.toggle('lit', inAir && this.input.flipDown);
      }

      if (inAir) {
        lLab.textContent = this.input.flipDown ? 'BACK'
          : this.input.flipUp ? 'FRONT'
          : (this.input.spinLeft || this.input.spinRight) ? 'SPIN'
          : 'ROTATE';
        lSub.textContent = 'FLIP / SPIN';

        const airH = Math.max(0, this.rider.y - this.arena.Y_LIP);
        const nearLand = this.rider.vy < -0.5 && airH < 3.4;
        rLab.textContent = nearLand ? 'STOMP!' : 'GRAB';
        rSub.textContent = nearLand ? '今タップ!' : '4方向技';
        if (this.ui.anchorRight) this.ui.anchorRight.classList.toggle('perfect-ready', nearLand && airH < 2.2);

        if (isBmx) {
          if (dU) dU.textContent = '↑ BAR';
          if (dD) dD.textContent = '↓ SUPER';
          if (dL) dL.textContent = '← NO-H';
          if (dR) dR.textContent = 'CAN →';
        } else {
          if (dU) dU.textContent = '↑ FLIP';
          if (dD) dD.textContent = '↓ CHRIST';
          if (dL) dL.textContent = '← HEEL';
          if (dR) dR.textContent = 'BENI →';
        }
      } else {
        lLab.textContent = 'PUMP';
        lSub.textContent = '曲面長押し';
        rLab.textContent = 'POP';
        rSub.textContent = '横で180°';
        if (this.ui.anchorRight) this.ui.anchorRight.classList.remove('perfect-ready');
        if (dU) dU.textContent = '↑ POP';
        if (dD) dD.textContent = '↓ MANUAL';
        if (dL) dL.textContent = '← 180°';
        if (dR) dR.textContent = '180° →';
      }
    }

    _updateHUD() {
      const r = this.rider;
      this.ui.scoreText.textContent = this.run.score.toLocaleString();
      if (r.mode === 'air') this._updateDynamicButtonLabels();

      // Live On-Pipe PUMP CHARGE Height Boost Gauge (hides cleanly during air so #combo-box owns that slot!)
      if (this.ui.pumpMeter) {
        if (r.mode === 'pipe' && this.state === 'playing') {
          this.ui.pumpMeter.classList.remove('hidden');
          const pct = Math.round(r.pumpCharge * 100);
          const estBoostM = (r.pumpReleaseBonus > 0 ? r.pumpReleaseBonus * 1.15 : r.pumpCharge * 2.2).toFixed(1);
          this.ui.pumpFill.style.width = `${pct}%`;
          this.ui.pumpBoostTag.textContent = `+${estBoostM}m`;
          const maxed = r.pumpCharge >= 0.92 || r.pumpReleaseBonus > 0;
          this.ui.pumpMeter.classList.toggle('maxed', maxed);
          if (r.pumpReleaseBonus > 0) {
            this.ui.pumpStatus.textContent = '🔥 BOOST READY!!';
          } else if (r.pumpCharge >= 0.92) {
            this.ui.pumpStatus.textContent = 'MAX!! 上りで離して大ジャンプ！';
          } else if (this.input.pump) {
            this.ui.pumpStatus.textContent = 'PUMP チャージ中…';
          } else {
            this.ui.pumpStatus.textContent = '曲面で左長押し＝高度UP';
          }
        } else {
          this.ui.pumpMeter.classList.add('hidden');
        }
      }

      if (this.ui.coachTip) {
        let tip = '';
        if (this.run.airIndex < 3) {
          if (r.mode === 'pipe' && !this.coach.pumped) {
            tip = '曲面で左長押しチャージ → 上りで離すと超高ジャンプ！';
          } else if (r.mode === 'air' && !this.coach.tricked) {
            tip = '右画面を 4方向フリック（連続OK！）で必殺トリック！';
          } else if (r.mode === 'air' && r.vy < -0.4 && !this.coach.stomped) {
            tip = '姿勢ゲージを安全域へ戻し、金色リングで右タップ＝ギアUP!!';
          } else if (r.mode === 'pipe' && this.run.airIndex >= 1 && !this.coach.reverted) {
            tip = '底面で 右横フリック＝180°リバート連携！';
          }
        }
        if (tip) {
          this.ui.coachTip.textContent = tip;
          this.ui.coachTip.classList.remove('hidden');
        } else {
          this.ui.coachTip.classList.add('hidden');
        }
      }
    }

    _showCallout(text, tone) {
      const el = this.ui.callout;
      el.textContent = text;
      el.className = 'callout show ' + (tone || 'gold');
      clearTimeout(this._calloutTimer);
      this._calloutTimer = setTimeout(() => el.classList.remove('show'), 980);
    }

    _showPostureVerdict(text, tone) {
      const el = this.ui.postureVerdict;
      if (!el) return;
      el.textContent = text;
      el.className = 'posture-verdict show ' + (tone || 'clean');
      clearTimeout(this._verdictTimer);
      this._verdictTimer = setTimeout(() => el.classList.remove('show'), 1450);
    }

    _showLinkBanner(text) {
      const el = this.ui.linkBanner;
      el.textContent = text;
      el.classList.add('show');
      clearTimeout(this._linkTimer);
      this._linkTimer = setTimeout(() => el.classList.remove('show'), 1550);
    }

    _projectToScreen(wx, wy, wz) {
      this._projVec.set(wx, wy, wz || 0).project(this.camera);
      return {
        x: (this._projVec.x * 0.5 + 0.5) * window.innerWidth,
        y: (-this._projVec.y * 0.5 + 0.5) * window.innerHeight,
      };
    }

    _spawnGestureSwipe(x1, y1, x2, y2, color) {
      this.gestureTrails.push({ kind: 'swipe', x1, y1, x2, y2, color: color || '#48f0ff', life: 0.40, maxLife: 0.40 });
    }

    _spawnGestureTap(x, y, color) {
      this.gestureTrails.push({ kind: 'tap', x, y, color: color || '#ffd15c', life: 0.30, maxLife: 0.30 });
    }

    _renderGestureCanvas(dt) {
      if (!this.gCtx || !this.gCanvas) return;
      const ctx = this.gCtx;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const showAirHUD = this.state === 'playing' && !this.freezePhotoMode && this.rider && this.rider.mode === 'air';
      const hasDrag = !!(this.rightPtr && Math.hypot(this.rightPtr.curX - this.rightPtr.startX, this.rightPtr.curY - this.rightPtr.startY) > 6);

      if (!showAirHUD && this.gestureTrails.length === 0 && !hasDrag) {
        if (this._gCanvasDirty) {
          ctx.clearRect(0, 0, w, h);
          this._gCanvasDirty = false;
        }
        return;
      }

      ctx.clearRect(0, 0, w, h);
      this._gCanvasDirty = true;

      // 1. LIVE 2D VERTICAL-WALL POSTURE PROTRACTOR & COPING STOMP TARGET!
      if (showAirHUD) {
        const r = this.rider;
        const A = this.arena;
        const gCfg = GEARS[this.run.gear];
        const airH = Math.max(0, r.y - A.Y_LIP);
        const alignErr = Math.abs(wrapAngle(r.flipAngle));
        const spinErr = Math.abs(wrapHalfTurn(r.spinY));
        const safeTol = gCfg.landTol;
        const perfTol = safeTol * 0.45;
        const sketchTol = safeTol * 1.42;

        // A) UNIFIED 3D DUAL-AXIS GYROSCOPE (Vertical Wall Circle + Overlapping 3D Saturn Horizontal Spin Ring!)
        // Same center (sp.x, sp.y): upright circle = Vertical Wall 90° Flip, tilted Saturn equator = Horizontal Spin!
        const cx = r.x - Math.sin(r.pitch) * 0.85;
        const cy = r.y + Math.cos(r.pitch) * 0.85;
        const sp = this._projectToScreen(cx, cy, 0);
        const isCompact = Math.min(w, h) < 460;
        const rad = isCompact ? 38 : 52;
        const rx = Math.round(rad * 1.26); // Saturn horizontal equator orbits cleanly outside vertical circle!
        const ry = Math.round(rad * 0.36); // Crisp 3D perspective tilt!
        const wallTargetA = -Math.PI * 0.5 - r.airWall * (Math.PI * 0.5);

        const spinPerf = 0.34;
        const spinSafe = 0.56;
        const spinSketch = 0.92;
        const spinActive = this.input.spinLeft || this.input.spinRight || r.airSpinDeg > 0 || Math.abs(r.spinY) > 0.08;
        const spinCol = spinErr <= spinPerf ? '#ffe46b'
          : spinErr <= spinSafe ? '#48f0ff'
          : spinErr <= spinSketch ? '#ffa94d'
          : '#ff4d63';
        const spinA = -r.spinY;
        const hAlpha = spinActive ? 1.0 : 0.78;

        const drawHorizHalf = (isFront) => {
          ctx.save();
          ctx.globalAlpha = isFront ? hAlpha : hAlpha * 0.62;
          const lwScale = isFront ? 1.0 : 0.82;
          const baseLw = (isCompact ? 4.8 : 5.8) * lwScale;

          // Dark half-track backdrop
          ctx.beginPath();
          ctx.ellipse(sp.x, sp.y, rx, ry, 0, isFront ? 0 : Math.PI, isFront ? Math.PI : Math.PI * 2);
          ctx.strokeStyle = isFront ? 'rgba(10, 14, 26, 0.66)' : 'rgba(10, 14, 26, 0.44)';
          ctx.lineWidth = baseLw + 1.2;
          ctx.stroke();

          // Sideways Danger Band (front = bottom 90°, back = top 270°)
          ctx.beginPath();
          if (isFront) {
            ctx.ellipse(sp.x, sp.y, rx, ry, 0, spinSketch, Math.PI - spinSketch);
          } else {
            ctx.ellipse(sp.x, sp.y, rx, ry, 0, Math.PI + spinSketch, Math.PI * 2 - spinSketch);
          }
          ctx.strokeStyle = isFront ? 'rgba(255, 77, 99, 0.62)' : 'rgba(255, 77, 99, 0.38)';
          ctx.lineWidth = baseLw * 0.88;
          ctx.stroke();

          // Dual Safe Landing Bands at Right (0°) & Left (180°)
          const drawBandHalf = (tol, col, lw) => {
            ctx.strokeStyle = col;
            ctx.lineWidth = lw * lwScale;
            ctx.beginPath();
            if (isFront) {
              ctx.ellipse(sp.x, sp.y, rx, ry, 0, 0, tol);
            } else {
              ctx.ellipse(sp.x, sp.y, rx, ry, 0, Math.PI * 2 - tol, Math.PI * 2);
            }
            ctx.stroke();
            ctx.beginPath();
            if (isFront) {
              ctx.ellipse(sp.x, sp.y, rx, ry, 0, Math.PI - tol, Math.PI);
            } else {
              ctx.ellipse(sp.x, sp.y, rx, ry, 0, Math.PI, Math.PI + tol);
            }
            ctx.stroke();
          };
          drawBandHalf(spinSketch, 'rgba(255, 169, 77, 0.56)', isCompact ? 4.4 : 5.4);
          drawBandHalf(spinSafe, 'rgba(72, 240, 255, 0.92)', isCompact ? 5.0 : 6.0);
          drawBandHalf(spinPerf, '#ffe066', isCompact ? 5.6 : 6.6);
          ctx.restore();
        };

        // 1) Draw BACK HALF of Horizontal Spin Saturn Ring (passes behind the vertical plane!)
        drawHorizHalf(false);

        // 2) Draw VERTICAL WALL POSTURE CIRCLE right at center (sp.x, sp.y)!
        ctx.save();
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, rad, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(12, 16, 28, 0.48)';
        ctx.lineWidth = 7;
        ctx.stroke();

        // Crisp Vertical Wall Bar cue right outside the unified gyro on the wall-facing edge!
        const wallBarX = sp.x + r.airWall * (rx + 9);
        ctx.beginPath();
        ctx.moveTo(wallBarX, sp.y - 20);
        ctx.lineTo(wallBarX, sp.y + 20);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Sketchy outer margin arc (amber)
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, rad, wallTargetA - sketchTol, wallTargetA + sketchTol);
        ctx.strokeStyle = 'rgba(255, 169, 77, 0.48)';
        ctx.lineWidth = 6;
        ctx.stroke();

        // Clean Safe Vertical-Wall Landing Zone (cyan - visibly narrows as Gear climbs 1 -> 5!)
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, rad, wallTargetA - safeTol, wallTargetA + safeTol);
        ctx.strokeStyle = 'rgba(72, 240, 255, 0.88)';
        ctx.lineWidth = 6.5;
        ctx.stroke();

        // Inner PERFECT VERT Bullseye Zone (gold!)
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, rad, wallTargetA - perfTol, wallTargetA + perfTol);
        ctx.strokeStyle = '#ffe066';
        ctx.lineWidth = 7.5;
        ctx.stroke();

        // Inner Active Trick Completion Halo (turns gold when Catch-Ready >= 48%!)
        if (r.activeTrick) {
          const tp = clamp(r.activeTrick.elapsed / r.activeTrick.duration, 0, 1);
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, rad - 7, -Math.PI * 0.5, -Math.PI * 0.5 + tp * Math.PI * 2);
          ctx.strokeStyle = tp >= 0.48 ? '#ffe066' : '#70f7ff';
          ctx.lineWidth = 2.8;
          ctx.stroke();
        }

        // Live Vertical Board-Angle Needle + White Orb Tip (○)
        const needleA = -Math.PI * 0.5 - r.pitch;
        const needleCol = alignErr <= perfTol ? '#ffe46b'
          : alignErr <= safeTol ? '#48f0ff'
          : alignErr <= sketchTol ? '#ffa94d'
          : '#ff4d63';
        const nx = sp.x + Math.cos(needleA) * (rad + 4);
        const ny = sp.y + Math.sin(needleA) * (rad + 4);
        const ix = sp.x + Math.cos(needleA) * (rad - 11);
        const iy = sp.y + Math.sin(needleA) * (rad - 11);

        ctx.strokeStyle = needleCol;
        ctx.shadowColor = needleCol;
        ctx.shadowBlur = 10;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ix, iy);
        ctx.lineTo(nx, ny);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(nx, ny, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 3) Draw FRONT HALF of Horizontal Spin Saturn Ring (sweeps cleanly in front of the vertical circle!)
        drawHorizHalf(true);

        // 4) Draw Horizontal Spin Motion Sweep + 3D Foreshortened Nose Diamond (◆) & Tail Bead!
        ctx.save();
        ctx.globalAlpha = hAlpha;

        if (this.input.spinLeft || this.input.spinRight) {
          const sweep = 0.62;
          ctx.strokeStyle = spinCol;
          ctx.globalAlpha = 0.52;
          ctx.lineWidth = isCompact ? 5.5 : 6.5;
          ctx.beginPath();
          if (this.input.spinLeft) {
            ctx.ellipse(sp.x, sp.y, rx, ry, 0, spinA, spinA + sweep);
          } else {
            ctx.ellipse(sp.x, sp.y, rx, ry, 0, spinA - sweep, spinA);
          }
          ctx.stroke();
          ctx.globalAlpha = hAlpha;
        }

        const snx = sp.x + Math.cos(spinA) * rx;
        const sny = sp.y + Math.sin(spinA) * ry;
        const stx = sp.x - Math.cos(spinA) * rx;
        const sty = sp.y - Math.sin(spinA) * ry;
        const noseDepth = 1 + Math.sin(spinA) * 0.22; // Bigger on front arc, smaller on back arc!
        const tailDepth = 1 - Math.sin(spinA) * 0.18;

        // Subtle translucent equatorial chord line connecting Tail <-> Nose (never obscures skater!)
        ctx.strokeStyle = spinCol;
        ctx.globalAlpha = spinActive ? 0.52 : 0.28;
        ctx.lineWidth = isCompact ? 2.0 : 2.4;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(stx, sty);
        ctx.lineTo(snx, sny);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = hAlpha;

        // Tail bead
        ctx.fillStyle = spinCol;
        ctx.shadowColor = spinCol;
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.arc(stx, sty, (isCompact ? 3.2 : 3.8) * tailDepth, 0, Math.PI * 2);
        ctx.fill();

        // Crisp 3D-foreshortened Glowing Nose Diamond (◆) orbiting along the Saturn Horizontal Ring!
        const dSize = (isCompact ? 5.8 : 7.0) * noseDepth;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = spinCol;
        ctx.lineWidth = 2.4;
        ctx.shadowColor = spinCol;
        ctx.shadowBlur = 11;
        ctx.beginPath();
        ctx.moveTo(snx, sny - dSize);
        ctx.lineTo(snx + dSize * 0.9, sny);
        ctx.lineTo(snx, sny + dSize);
        ctx.lineTo(snx - dSize * 0.9, sny);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 5) Crisp Dual Status Readouts: Top = Vertical Wall Posture, Bottom = Horizontal Spin!
        ctx.globalAlpha = 1.0;
        ctx.shadowBlur = 6;
        ctx.shadowColor = 'rgba(0,0,0,0.94)';
        ctx.font = `900 ${isCompact ? '9.5px' : '10.5px'} "M PLUS 1p", system-ui, sans-serif`;
        ctx.textAlign = 'center';

        const label = r.levelLockTimer > 0 ? 'WALL LOCK!'
          : alignErr <= perfTol ? '壁面90° PERFECT!'
          : alignErr <= safeTol ? '壁面キャッチOK'
          : alignErr <= sketchTol ? '角度ズレ!'
          : '⚠️ 危険!壁へ戻せ!';
        ctx.fillStyle = needleCol;
        ctx.fillText(label, sp.x, sp.y - rad - (isCompact ? 11 : 13));

        const degLive = Math.round(Math.abs(THREE.MathUtils.radToDeg(r.spinY)));
        const spinLabel = spinErr > spinSketch ? `⚠️ 横向き! SPIN戻せ (${degLive}°)`
          : spinErr > spinSafe ? `SPINズレ! (${degLive}°)`
          : r.airSpinDeg > 0 ? `${r.airSpinDeg}° SPIN ${spinErr <= spinPerf ? 'PERFECT!' : 'OK'}`
          : spinActive ? `SPIN ${degLive}°`
          : 'SPIN 0° OK';
        ctx.fillStyle = spinActive ? spinCol : '#aef6ff';
        ctx.fillText(spinLabel, sp.x, sp.y + rad + (isCompact ? 15 : 17));
        ctx.restore();

        // B) Shrinking Coping STOMP Target Ring when descending toward re-entry!
        if (r.vy < -0.4 && airH < 5.2) {
          const copingX = r.airWall * (A.X_LIP - 0.12);
          const cp = this._projectToScreen(copingX, A.Y_LIP + 0.18, 0);
          const tNorm = clamp(airH / 5.2, 0, 1);
          const baseR = 20;
          const shrinkR = baseR + tNorm * 46;
          const inSweet = airH < 2.3 && alignErr <= safeTol;
          const ringCol = inSweet ? '#ffe46b' : alignErr <= safeTol ? '#48f0ff' : '#ff5260';

          ctx.save();
          ctx.strokeStyle = ringCol;
          ctx.shadowColor = ringCol;
          ctx.shadowBlur = inSweet ? 14 : 6;
          // Static target ring
          ctx.globalAlpha = 0.88;
          ctx.lineWidth = inSweet ? 4 : 2.5;
          ctx.beginPath();
          ctx.arc(cp.x, cp.y, baseR, 0, Math.PI * 2);
          ctx.stroke();
          // Shrinking approach ring
          ctx.globalAlpha = clamp(1 - tNorm * 0.55, 0.25, 0.95);
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(cp.x, cp.y, shrinkR, 0, Math.PI * 2);
          ctx.stroke();
          if (inSweet) {
            ctx.globalAlpha = 1;
            ctx.fillStyle = '#ffe873';
            ctx.font = '900 11px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('TAP!', cp.x, cp.y + 4);
          }
          ctx.restore();
        }
      }

      // 2. Live glowing finger tether & neon swipe trails
      if (hasDrag && this.rightPtr) {
        ctx.save();
        ctx.globalAlpha = 0.65;
        ctx.strokeStyle = '#ffd15c';
        ctx.shadowColor = '#ffd15c';
        ctx.shadowBlur = 10;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(this.rightPtr.startX, this.rightPtr.startY);
        ctx.lineTo(this.rightPtr.curX, this.rightPtr.curY);
        ctx.stroke();
        ctx.restore();
      }

      for (let i = this.gestureTrails.length - 1; i >= 0; i--) {
        const g = this.gestureTrails[i];
        g.life -= dt;
        if (g.life <= 0) { this.gestureTrails.splice(i, 1); continue; }
        const t = g.life / g.maxLife;
        ctx.save();
        ctx.globalAlpha = t * 0.9;
        ctx.strokeStyle = g.color;
        ctx.shadowColor = g.color;
        ctx.shadowBlur = 12;
        ctx.lineCap = 'round';
        if (g.kind === 'swipe') {
          ctx.lineWidth = 4 + t * 5;
          ctx.beginPath();
          ctx.moveTo(g.x1, g.y1);
          ctx.lineTo(g.x2, g.y2);
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(g.x2, g.y2, 5.5 * t, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const rad = 14 + (1 - t) * 38;
          ctx.lineWidth = 3.5 * t;
          ctx.beginPath();
          ctx.arc(g.x, g.y, rad, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    _finishRun() {
      this.state = 'finished';
      this.comicFreezeTimer = 0;
      if (this.ui.comicSplash) this.ui.comicSplash.classList.add('hidden');
      this.audio.finish();
      this._haptic([25, 40, 35]);
      this.ui.btnPhoto.classList.add('hidden');
      const s = this.run;

      const ev = this._evalRank(s.score, s.bails);
      const isNew = this._saveBest(s.score, ev.rank);
      this.ui.resultNewBest.classList.toggle('hidden', !isNew);
      this.ui.resultRank.textContent = ev.rank;
      this.ui.resultRank.className = `rank-badge ${ev.cls}`;
      this.ui.resultStars.textContent = ev.stars;
      this.ui.resultTitle.textContent = ev.title;
      if (this.ui.resultNextRank) this.ui.resultNextRank.textContent = ev.nextNote;

      this.ui.resultStats.innerHTML = `
        <div><span>トータルスコア</span><strong>${s.score.toLocaleString()}</strong></div>
        <div><span>最高高度</span><strong>+${s.maxHeight.toFixed(1)}m</strong></div>
        <div><span>最大CHAIN</span><strong>×${s.maxChain}</strong></div>
        <div><span>ベストエア</span><strong>${s.bestAir.toLocaleString()}</strong></div>
      `;

      this.ui.resultAirs.innerHTML = s.airLog.map((a, i) => `
        <button type="button" class="air-cell ${a.grade}" data-air-idx="${i}">
          <span>AIR ${a.airNum} · +${a.peakH.toFixed(1)}m</span>
          <strong>${a.score > 0 ? a.score.toLocaleString() : 'CRASH'}</strong>
          <small>${a.tricks && a.tricks.length ? `${a.tricks.length}技 · ${a.mainTrick}` : a.mainTrick}</small>
        </button>
      `).join('');

      this.ui.resultAirs.querySelectorAll('.air-cell').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.audio.unlock();
          this._selectResultAir(Number(btn.dataset.airIdx));
        });
      });

      // Auto-select the highest-scoring Air (or Air 1) so the player immediately sees the full trick breakdown!
      if (s.airLog.length > 0) {
        let bestIdx = 0;
        for (let i = 1; i < s.airLog.length; i++) {
          if (s.airLog[i].score > s.airLog[bestIdx].score) bestIdx = i;
        }
        this._selectResultAir(bestIdx);
      } else if (this.ui.resultAirDetail) {
        this.ui.resultAirDetail.classList.add('hidden');
      }

      this.ui.resultScreen.classList.remove('hidden');
    }

    _selectResultAir(idx) {
      const a = this.run.airLog[idx];
      if (!a || !this.ui.resultAirDetail) return;

      this.ui.resultAirs.querySelectorAll('.air-cell').forEach((el, i) => {
        el.classList.toggle('selected', i === idx);
      });

      const gradeMap = {
        perfect: 'PERFECT VERT!!',
        clean: 'CLEAN STOMP',
        sketchy: 'SKETCHY',
        bail: 'CRASH',
      };
      const metaParts = [`+${a.peakH.toFixed(1)}m`];
      if (a.score > 0) {
        metaParts.push(`+${a.score.toLocaleString()} PTS`);
        if (a.chain >= 2) metaParts.push(`CHAIN ×${a.chain}`);
        if (a.freshBonus) metaParts.push('違う技 +30%');
      } else {
        metaParts.push('着地失敗');
      }

      let listHtml = '';
      if (a.tricks && a.tricks.length > 0) {
        listHtml = a.tricks.map((t) => {
          const tagHtml = t.varietyTag
            ? `<span class="d-tag${t.varietyTag.startsWith('NEW') ? '' : ' rep'}">${t.varietyTag}</span>`
            : '';
          return `<span class="detail-chip"><span class="d-cat">${t.category}</span><span>${t.name}</span><span class="d-pts">+${t.pts.toLocaleString()}</span>${tagHtml}</span>`;
        }).join('');
      } else {
        listHtml = `<span class="detail-chip">${a.grade === 'bail' ? 'クラッシュ（技データなし）' : 'ストレートエア（高度ボーナスのみ）'}</span>`;
      }

      this.ui.resultAirDetail.innerHTML = `
        <div class="air-detail-head">
          <span class="air-detail-title">AIR ${a.airNum} · ${gradeMap[a.grade] || a.grade}</span>
          <span class="air-detail-meta">${metaParts.join(' / ')}</span>
        </div>
        <div class="air-detail-list">${listHtml}</div>
      `;
      this.ui.resultAirDetail.classList.remove('hidden');
    }

    _loop(ts) {
      requestAnimationFrame((n) => this._loop(n));
      const rawDt = Math.min(0.05, (ts - this.lastFrameTs) / 1000);
      this.lastFrameTs = ts;

      if (this.paused) {
        this.renderer.render(this.scene, this.camera);
        this._renderGestureCanvas(0);
        return;
      }
      this.elapsed += rawDt;

      if (this.freezePhotoMode && this.state === 'playing') {
        this._updateCamera(rawDt);
        this.renderer.render(this.scene, this.camera);
        this._renderGestureCanvas(rawDt);
        return;
      }

      let simDt = rawDt;
      if (this.comicFreezeTimer > 0) {
        this.comicFreezeTimer -= rawDt;
        simDt = 0; // Dramatic American-Comic Impact Freeze (auto-resumes cleanly!)
        if (this.comicFreezeTimer <= 0 && this.ui.comicSplash) {
          this.ui.comicSplash.classList.add('hidden');
        }
      } else if (this.hitStopTimer > 0) {
        this.hitStopTimer -= rawDt;
        simDt = 0; // Crisp arcade impact hit-stop on Perfect Stomp & Gear Up!
      } else if (this.slowMoTimer > 0) {
        this.slowMoTimer -= rawDt;
        simDt = rawDt * 0.45;
      } else if (this.state === 'playing' && this.rider && this.rider.mode === 'air') {
        // Very subtle airborne bullet-time: keeps multi-tricks & vertical-wall landing feels silky and fair!
        const airH = Math.max(0, this.rider.y - this.arena.Y_LIP);
        const softLanding = this.rider.vy < -0.5 && airH < 5.5;
        simDt = rawDt * (softLanding ? 0.68 : 0.78);
      }

      if (this.state === 'playing' && simDt > 0) {
        this._updatePlaying(simDt);
        this._updateHUD();
      } else if (this.state === 'title') {
        this.rider.dir = 1;
        this.rider.crouchAmt = (Math.sin(this.elapsed * 2.2) * 0.5 + 0.5) * 0.22;
        this._updateArticulatedPose(rawDt);
      }

      this._updateVisualFX(this.state === 'playing' ? (simDt > 0 ? simDt : rawDt * 0.5) : rawDt);
      this._updateCamera(rawDt);
      this.renderer.render(this.scene, this.camera);
      // Render 2D Posture Protractor, Coping Stomp Target & Neon Trails AFTER camera update for 0-lag lock!
      this._renderGestureCanvas(rawDt);
    }
  }

  function bootVertGame() {
    if (window.__vertGame || !window.THREE) return;
    const err = document.getElementById('load-error');
    if (err) err.classList.add('hidden');
    window.__vertGame = new VoxelVertJamGame();
  }
  window.__bootVertGame = bootVertGame;

  window.addEventListener('DOMContentLoaded', () => {
    if (window.THREE) {
      bootVertGame();
    } else {
      setTimeout(() => {
        if (!window.__vertGame && !window.THREE) {
          const err = document.getElementById('load-error');
          if (err) err.classList.remove('hidden');
        }
      }, 3500);
    }
  });
})();
