// ============================================================================
// URBAN VOXEL TRAIL — Photogenic Center-of-Gravity Animation & Audacious Mega-Course
// High-Proportion Articulated 2-Bone IK + Spring Weight Transfer + 12+ Signature Tricks
// ============================================================================
(function () {
  'use strict';

  const RIDES = [
    {
      id: 'bmx',
      label: 'BMX',
      sub: '立ち漕ぎ / Superman / Tailwhip',
      isBmx: true,
      baseCruise: 13.8,
      maxPushSpeed: 22.8,
      jumpVel: 11.4,
    },
    {
      id: 'skate',
      label: 'スケボー',
      sub: '重心プッシュ / Christ Air / Benihana',
      isBmx: false,
      baseCruise: 13.2,
      maxPushSpeed: 21.6,
      jumpVel: 11.0,
    },
  ];

  const ATMOSPHERES = [
    {
      id: 'sunset',
      label: '夕暮れ街',
      bg: 0x2a182e,
      fogColor: 0x2f1b33,
      fogDensity: 0.0095,
      hemiSky: 0xffb67a,
      hemiGround: 0x3b2740,
      hemiIntensity: 0.88,
      dirColor: 0xffa85e,
      dirIntensity: 1.34,
      dirOffset: [-14, 18, 16],
      lampIntensity: 2.2,
    },
    {
      id: 'neon',
      label: '深夜ネオン',
      bg: 0x0b1123,
      fogColor: 0x0d1429,
      fogDensity: 0.0115,
      hemiSky: 0x6b8be0,
      hemiGround: 0x201836,
      hemiIntensity: 0.72,
      dirColor: 0x99c2ff,
      dirIntensity: 0.94,
      dirOffset: [12, 22, 16],
      lampIntensity: 3.2,
    },
    {
      id: 'day',
      label: '晴天トレイル',
      bg: 0x62abde,
      fogColor: 0x72b6e6,
      fogDensity: 0.0068,
      hemiSky: 0xedf7ff,
      hemiGround: 0x6c7b8e,
      hemiIntensity: 0.96,
      dirColor: 0xfff3db,
      dirIntensity: 1.36,
      dirOffset: [14, 24, 18],
      lampIntensity: 0.5,
    },
  ];

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function randRange(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function wrapAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  /**
   * 2-Bone Analytical IK in XY plane (limbs extend along local -Y when rotation.z = 0).
   * bendSign = +1 -> knee bends FORWARD (+X); bendSign = -1 -> elbow bends DOWN/BACK (-X).
   */
  function solve2BoneIK(hx, hy, tx, ty, L1, L2, bendSign) {
    const dx = tx - hx;
    const dy = ty - hy;
    const minD = Math.abs(L1 - L2) + 0.015;
    const maxD = L1 + L2 - 0.008;
    const dist = clamp(Math.hypot(dx, dy), minD, maxD);

    const baseAng = Math.atan2(dx, -dy);
    const cosA = clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1);
    const alpha = Math.acos(cosA);

    const a1 = baseAng + bendSign * alpha;
    const jx = hx + L1 * Math.sin(a1);
    const jy = hy - L1 * Math.cos(a1);
    const lowerWorld = Math.atan2(tx - jx, -(ty - jy));
    const a2 = wrapAngle(lowerWorld - a1);
    return { a1, a2 };
  }

  // Reusable scratch objects for zero-GC 3D Pole-Vector IK!
  const _ikV = new THREE.Vector3();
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

  /**
   * True 3D Pole-Vector 2-Bone IK (limbs extend along local -Y).
   * Guarantees real human knees that bend FORWARD (+Z) and elbows that bend BACK (-Z)
   * with zero crab-squat artifacts and optional flat-sole ankle counter-rotation!
   */
  function solve3DLimbIK(upperPivot, lowerPivot, origin, target, L1, L2, poleVec, anklePivot, footEuler) {
    _ikV.subVectors(target, origin);
    const rawDist = _ikV.length();
    if (rawDist < 1e-5) return;

    const minD = Math.abs(L1 - L2) + 0.02;
    const maxD = L1 + L2 - 0.005;
    const dist = clamp(rawDist, minD, maxD);
    _ikU.copy(_ikV).divideScalar(rawDist);

    const cosA = clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1);
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));

    // Orthogonalize pole vector against hip->target axis
    _ikPole.copy(poleVec).addScaledVector(_ikU, -poleVec.dot(_ikU));
    if (_ikPole.lengthSq() < 1e-6) {
      _ikPole.set(0, 0, 1).addScaledVector(_ikU, -_ikU.z);
    }
    _ikPole.normalize();

    // Exact 3D joint (knee / elbow) position
    _ikKnee.copy(origin)
      .addScaledVector(_ikU, L1 * cosA)
      .addScaledVector(_ikPole, L1 * sinA);

    // Orient upper segment: local -Y along (knee - origin), local +Z aligned with pole
    _ikDir1.subVectors(_ikKnee, origin).normalize();
    _ikY.copy(_ikDir1).negate();
    _ikX.crossVectors(_ikY, _ikPole);
    if (_ikX.lengthSq() < 1e-6) _ikX.set(1, 0, 0);
    else _ikX.normalize();
    _ikZ.crossVectors(_ikX, _ikY).normalize();
    _ikMat.makeBasis(_ikX, _ikY, _ikZ);
    _ikQ1.setFromRotationMatrix(_ikMat);
    upperPivot.quaternion.copy(_ikQ1);

    // Orient lower segment: local -Y along (target - knee)
    _ikDir2.subVectors(target, _ikKnee).normalize();
    _ikY.copy(_ikDir2).negate();
    _ikX.crossVectors(_ikY, _ikPole);
    if (_ikX.lengthSq() < 1e-6) _ikX.set(1, 0, 0);
    else _ikX.normalize();
    _ikZ.crossVectors(_ikX, _ikY).normalize();
    _ikMat.makeBasis(_ikX, _ikY, _ikZ);
    _ikQ2.setFromRotationMatrix(_ikMat);

    _ikQ1Inv.copy(_ikQ1).invert();
    lowerPivot.quaternion.copy(_ikQ1Inv).multiply(_ikQ2);

    // Optional flat-sole Ankle counter-rotation so sneaker stays 100% flush with deck / asphalt!
    if (anklePivot && footEuler) {
      _ikQFoot.setFromEuler(footEuler);
      _ikQ2Inv.copy(_ikQ2).invert();
      anklePivot.quaternion.copy(_ikQ2Inv).multiply(_ikQFoot);
    }
  }

  // =========================================================================
  // Main Urban Voxel Trail Game
  // =========================================================================
  class UrbanVoxelTrailGame {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.gCanvas = document.getElementById('gesture-canvas');
      this.gCtx = this.gCanvas ? this.gCanvas.getContext('2d') : null;
      this.gestureTrails = [];
      this.audio = new window.TrailAudio();

      this.atmIdx = 0;
      this.rideIdx = 1;
      this.pixelMode = false;
      this.freezePhotoMode = false;
      this.freezeOrbit = 0;
      this.paused = false;
      this.state = 'title'; // 'title' | 'playing' | 'finished'

      // First-run contextual coach progress & saved personal best
      this.coach = { jumped: false, tricked: false, perfected: false };
      this.bestData = this._loadBest();

      this.elapsed = 0;
      this.lastFrameTs = performance.now();
      this.shakeMag = 0;
      this.airZoom = 0;
      this.camLeadX = 0;
      this.slowMoTimer = 0;

      this.input = { back: false, push: false };
      this.leftPtr = null;
      this.rightPtr = null;
      this.keys = Object.create(null);
      this.landRings = [];

      // Bind UI first!
      this._bindUI();
      this._initRenderer();
      this._initVoxelAssets();
      this._initSceneAndCourse();
      this._initParticles();
      this._initArticulatedRig();
      this._bindInput();

      this.applyAtmosphere(0);
      this.selectRide(1); // Start showcasing crisp Skateboarder weight & push!
      this._resetRun(0);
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
      this.camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 1, 210);
      this.camTarget = new THREE.Vector3(4, 82.8, 0);

      this._resize();
      window.addEventListener('resize', () => this._resize());
    }

    _resize() {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const aspect = w / Math.max(1, h);
      this.camera.aspect = aspect;
      this.camera.fov = aspect < 0.85 ? 50 : 33;
      this.camera.updateProjectionMatrix();

      if (this.gCanvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const bw = Math.max(1, Math.floor(w * dpr));
        const bh = Math.max(1, Math.floor(h * dpr));
        this.gCanvas.width = bw;
        this.gCanvas.height = bh;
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

    _initSceneAndCourse() {
      this.hemiLight = new THREE.HemisphereLight(0xffb67a, 0x3b2740, 0.88);
      this.scene.add(this.hemiLight);

      this.dirLight = new THREE.DirectionalLight(0xffa85e, 1.34);
      this.dirLight.castShadow = true;
      this.dirLight.shadow.mapSize.width = 2048;
      this.dirLight.shadow.mapSize.height = 2048;
      const d = 22;
      this.dirLight.shadow.camera.left = -d;
      this.dirLight.shadow.camera.right = d;
      this.dirLight.shadow.camera.top = d;
      this.dirLight.shadow.camera.bottom = -d;
      this.dirLight.shadow.camera.near = 4;
      this.dirLight.shadow.camera.far = 72;
      this.dirLight.shadow.bias = -0.0008;
      this.scene.add(this.dirLight);
      this.scene.add(this.dirLight.target);

      this.course = window.UrbanCourse.buildUrbanCourse(this.scene, this.assets);
    }

    // =========================================================================
    // GPU-Instanced Voxel Sparks & Dust Pool
    // =========================================================================
    _initParticles() {
      this.MAX_SPARKS = 360;
      const geo = new THREE.BoxGeometry(0.095, 0.095, 0.095);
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
        p.x = x + randRange(-0.2, 0.2);
        p.y = y + randRange(0.02, 0.25);
        p.z = z + randRange(-0.22, 0.22);
        p.vx = Math.cos(ang) * randRange(1.4, 5.0) * sp - 1.5;
        p.vy = randRange(1.8, 5.8) * sp;
        p.vz = Math.sin(ang) * randRange(1.2, 3.6) * sp;
        p.rx = Math.random() * 6;
        p.ry = Math.random() * 6;
        p.scale = randRange(0.65, 1.38);
        p.maxLife = randRange(0.25, 0.62);
        p.life = p.maxLife;
        this._tmpColor.set(pick(colors));
        this.sparkMesh.setColorAt(idx, this._tmpColor);
      }
      this.sparkMesh.instanceColor.needsUpdate = true;
    }

    _spawnLandRing(x, y, colorHex, radius) {
      const geo = new THREE.RingGeometry(0.25, radius || 1.35, 26);
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const m = new THREE.Mesh(geo, mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, y + 0.06, 0);
      this.scene.add(m);
      this.landRings.push({ mesh: m, mat, life: 0.32, maxLife: 0.32 });
    }

    // =========================================================================
    // Tall Articulated 2-Bone IK Skeleton + BMX / Skateboard Rig
    // =========================================================================
    _initArticulatedRig() {
      this.playerRoot = new THREE.Group();
      this.pitchGroup = new THREE.Group();
      this.playerRoot.add(this.pitchGroup);

      const shGeo = new THREE.CircleGeometry(0.65, 20);
      const shMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false });
      this.dropShadow = new THREE.Mesh(shGeo, shMat);
      this.dropShadow.rotation.x = -Math.PI / 2;
      this.scene.add(this.dropShadow);

      // OlliOlli2 Shrinking Landing Timing Ring right on the ground spot!
      const trGeo = new THREE.RingGeometry(0.62, 0.78, 28);
      this.timingRingMat = new THREE.MeshBasicMaterial({
        color: 0x48f0ff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.timingRing = new THREE.Mesh(trGeo, this.timingRingMat);
      this.timingRing.rotation.x = -Math.PI / 2;
      this.scene.add(this.timingRing);

      this.vehicleGroup = new THREE.Group();
      this.riderGroup = new THREE.Group();
      this.pitchGroup.add(this.vehicleGroup);
      this.pitchGroup.add(this.riderGroup);

      // Subtle landing alignment arc ring while airborne
      const alignGeo = new THREE.RingGeometry(1.22, 1.3, 28, 1, -0.45, 0.9);
      this.alignMat = new THREE.MeshBasicMaterial({ color: 0x48f0ff, transparent: true, opacity: 0, side: THREE.DoubleSide });
      this.alignIndicator = new THREE.Mesh(alignGeo, this.alignMat);
      this.alignIndicator.rotation.z = -Math.PI / 2;
      this.alignIndicator.position.set(0, 0.9, 0);
      this.pitchGroup.add(this.alignIndicator);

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
      if (this.rider) {
        this.rider.switchStance = false;
        this.rider.revertTimer = 0;
        this.rider.manualMode = null;
      }

      if (ride.isBmx) {
        this.L_THIGH = 7.2 * VS;
        this.L_SHIN  = 8.2 * VS;
        this.L_UARM  = 5.4 * VS;
        this.L_FARM  = 5.4 * VS;
      } else {
        // Precise human skate proportions with separate ankle/sneaker!
        this.L_THIGH = 6.7 * VS; // ~0.362m
        this.L_SHIN  = 6.2 * VS; // ~0.335m (plus 2.3*VS ankle-to-sole!)
        this.L_UARM  = 5.0 * VS; // ~0.270m
        this.L_FARM  = 5.0 * VS; // ~0.270m
      }

      const prefix = ride.isBmx ? 'bmx' : 'skate';

      this.skel = {
        hips: new THREE.Group(),
        torsoPivot: new THREE.Group(),
        headPivot: new THREE.Group(),
        legs: [],
        arms: [],
        scarfSegs: [],
      };
      this.riderGroup.add(this.skel.hips);

      const torsoMesh = this.assets.createMeshGroup(`${prefix}_torso`);
      this.skel.torsoPivot.add(torsoMesh);
      this.skel.hips.add(this.skel.torsoPivot);

      const headMesh = this.assets.createMeshGroup(`${prefix}_head`);
      this.skel.headPivot.position.set(0.0, 9.9 * VS, 0);
      this.skel.headPivot.rotation.order = 'YXZ';
      this.skel.headPivot.add(headMesh);
      this.skel.torsoPivot.add(this.skel.headPivot);

      if (ride.isBmx) {
        // BMX: Hips & shoulders aligned along Z (straddling the top tube!)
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
        // SKATEBOARD: TRUE 3D HUMAN SKELETON WITH ARTICULATED ANKLES & WIDE-LEG BAGGY FIT!
        // Index 0 = Back/Tail Leg (-X), Index 1 = Front/Nose Leg (+X)
        [{ xOff: -0.118, zOff: 0.0 }, { xOff: 0.118, zOff: 0.0 }].forEach((cfg) => {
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

        // Broad boxy drop-shoulders for oversized streetwear hoodie (index 0 = back arm -X, index 1 = front arm +X)
        [{ xOff: -0.228, zOff: 0.0 }, { xOff: 0.228, zOff: 0.0 }].forEach((cfg) => {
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

        // 2-Segment Dangling Neon-Orange Street GI Web Belt (`ガチャベルト`) hanging from the waist!
        let parentNode = this.skel.hips;
        for (let s = 0; s < 2; s++) {
          const segPivot = new THREE.Group();
          if (s === 0) segPivot.position.set(-0.15, 0.04, 0.14);
          else segPivot.position.set(0, -4.1 * VS, 0);
          const segMesh = this.assets.createMeshGroup('skate_belt', { castShadow: false });
          segPivot.add(segMesh);
          parentNode.add(segPivot);
          this.skel.scarfSegs.push(segPivot);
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
        crankPivot.add(crankL);
        crankPivot.add(crankR);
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
        const idx = Number(el.dataset.ride);
        el.classList.toggle('active', idx === this.rideIdx);
      });
      const optSkate = document.getElementById('opt-ride-skate');
      const optBmx = document.getElementById('opt-ride-bmx');
      if (optSkate) optSkate.classList.toggle('active', !ride.isBmx);
      if (optBmx) optBmx.classList.toggle('active', ride.isBmx);

      this._updateDynamicButtonLabels();
    }

    // Dynamic Context-Aware Smartphone Circular Thumb Compass Labels!
    _updateDynamicButtonLabels() {
      const isBmx = RIDES[this.rideIdx].isBmx;
      const mode = this.rider ? this.rider.mode : 'ground';
      const inAir = mode === 'air';
      const onRail = mode === 'grind';

      const lLab = document.getElementById('left-knob-label');
      const lSub = document.getElementById('left-knob-sub');
      const rLab = document.getElementById('right-knob-label');
      const rSub = document.getElementById('right-knob-sub');
      const lDirL = document.getElementById('ldir-l');
      const lDirR = document.getElementById('ldir-r');
      const lDirD = document.getElementById('ldir-d');
      const dU = document.getElementById('dir-up');
      const dD = document.getElementById('dir-down');
      const dL = document.getElementById('dir-left');
      const dR = document.getElementById('dir-right');
      if (!lLab || !rLab) return;

      // Contextually dim inactive left-ring directions so portrait rings stay uncluttered!
      if (lDirL) lDirL.classList.toggle('dim', !inAir);
      if (lDirR) lDirR.classList.toggle('dim', !inAir);
      if (lDirD) lDirD.classList.toggle('dim', inAir);

      // Left Thumb Anchor state
      if (inAir) {
        lLab.textContent = this.input.back ? 'BACK' : this.input.push ? 'FRONT' : 'FLIP';
        lSub.textContent = '左右回転';
      } else if (this.rider && this.rider.manualMode) {
        lLab.textContent = 'MANUAL';
        lSub.textContent = '離すと確定';
      } else if (this.input.back) {
        lLab.textContent = '溜め';
        lSub.textContent = '大ジャンプ';
      } else {
        lLab.textContent = isBmx ? 'PEDAL' : 'PUSH';
        lSub.textContent = '長押し';
      }

      // Right Thumb Trick Compass state (ultra-short tokens so zero overlap with center knob!)
      if (onRail) {
        rLab.textContent = 'JUMP';
        rSub.textContent = 'タップ';
        if (dU) dU.textContent = '↑ JUMP';
        if (dD) dD.textContent = '↓ 技切替';
        if (dL) dL.textContent = '← 切替';
        if (dR) dR.textContent = '切替 →';
      } else if (inAir) {
        const gUnder = this.course ? this.course.sampleGround(this.rider.x) : null;
        const alt = gUnder && gUnder.solid ? Math.max(0, this.rider.y - gUnder.y) : 99;
        const nearLand = this.rider.vy < -0.5 && alt < 3.6;
        rLab.textContent = nearLand ? 'LAND!' : 'GRAB';
        rSub.textContent = nearLand ? '今タップ!' : '4方向技';
        if (this.ui && this.ui.anchorRight) {
          this.ui.anchorRight.classList.toggle('perfect-ready', nearLand && alt < 1.7);
        }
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
        rLab.textContent = 'JUMP';
        rSub.textContent = isBmx ? 'タップ' : 'タップ/技';
        if (this.ui && this.ui.anchorRight) {
          this.ui.anchorRight.classList.remove('perfect-ready');
        }
        if (dU) dU.textContent = '↑ JUMP';
        if (dD) dD.textContent = isBmx ? '↓ HOP' : '↓ MANUAL';
        if (dL) dL.textContent = isBmx ? '' : '← 180°';
        if (dR) dR.textContent = isBmx ? '' : '180° →';
      }
    }

    // =========================================================================
    // Reset Run / Respawn at Checkpoint
    // =========================================================================
    _resetRun(cpIdx) {
      const cp = this.course.checkpoints[cpIdx || 0];
      const g = this.course.sampleGround(cp.x);
      const startY = g.solid ? g.y : cp.y;

      if (!cpIdx) {
        this.runStats = { score: 0, bestCombo: 0, perfects: 0, bails: 0, time: 0 };
        this.checkpointIdx = 0;
        this.course.cones.forEach((c) => {
          c.knocked = false;
          c.x = c.homeX; c.y = c.homeY; c.z = 0.2;
          c.mesh.position.set(c.x, c.y, c.z);
          c.mesh.rotation.set(0, 0, 0);
        });
      }

      this.rider = {
        x: cp.x,
        y: startY,
        vx: cpIdx ? 11.2 : 9.8,
        vy: 0,
        pitch: g.solid ? g.angle : 0,
        mode: 'ground',
        // Spring-damped Center-of-Gravity & Action Phase Kinematics!
        wheelAngle: 0,
        pedalAngle: 0,
        pushPhase: 0,
        lastPushStep: -1,
        crouchAmt: 0,
        cogSpringY: 0,     // vertical spring offset for real weight absorption!
        cogVelY: 0,
        cogShiftX: 0,      // horizontal weight shift forward/back!
        olliePopTimer: 0,  // drives authentic 4-stage OlliOlli Ollie snap -> flick -> bone-out -> stomp!
        // OlliOlli2 Skate Flow States (Manual, Nose Manual, 180 Revert, Grind Switch Hop!)
        manualMode: null,  // null | 'manual' | 'nose'
        manualTickTimer: 0,
        revertTimer: 0,
        revertYaw: 0,
        switchStance: false,
        grindSwitchHop: 0,
        // Air & Trick state
        airTime: 0,
        flipAccum: 0,
        activeTrick: null,
        flipCycle: 0,
        whipCycle: 0,
        landTapTimer: 0,
        // Grind state
        grindRail: null,
        grindCooldown: 0,
        grindTickTimer: 0,
        grindStyle: 0, // 0..3 distinct stances!
        // Bail state
        bailTimer: 0,
        // Combo
        comboBase: 0,
        comboMult: 0,
        comboTricks: [],
      };

      this._resetVehicleAngles();
      this.skPose = null;
      this.playerRoot.position.set(this.rider.x, this.rider.y, 0);
      this.pitchGroup.rotation.set(0, 0, this.rider.pitch);
      const isPortrait = window.innerWidth < window.innerHeight;
      this.camLeadX = isPortrait ? 1.55 : 2.6;
      this.camTarget.set(this.rider.x + this.camLeadX, this.rider.y + (isPortrait ? -0.75 : 0.65), 0);
      this._updateArticulatedPose(0.016);
      this._updateComboHUD();
      this._updateHUD();
    }

    _resetVehicleAngles() {
      this.riderGroup.position.set(0, 0, 0);
      this.riderGroup.rotation.set(0, 0, 0);
      this.vehicleGroup.position.set(0, 0, 0);
      this.vehicleGroup.rotation.set(0, 0, 0);
      if (this.veh.bmxFramePivot) this.veh.bmxFramePivot.rotation.set(0, 0, 0);
      if (this.veh.bmxForkPivot) this.veh.bmxForkPivot.rotation.set(0, 0, 0);
      if (this.veh.deckPivot) {
        this.veh.deckPivot.rotation.set(0, 0, 0);
        this.veh.deckPivot.position.set(0, 0.12, 0);
      }
    }

    // =========================================================================
    // PHOTOGENIC CENTER-OF-GRAVITY & 2-BONE IK POSE ANIMATOR
    // Every single frame is sculpted for real weight, counter-rotation & silhouette!
    // =========================================================================
    _updateArticulatedPose(dt) {
      const r = this.rider;
      const isBmx = RIDES[this.rideIdx].isBmx;
      const VS = window.VoxelModels.VOXEL_SIZE;

      // Damped spring solver for Center-of-Gravity compression & rebound!
      const kSpring = 155;
      const cDamp = 16;
      const accelY = -kSpring * r.cogSpringY - cDamp * r.cogVelY;
      r.cogVelY += accelY * dt;
      r.cogSpringY = clamp(r.cogSpringY + r.cogVelY * dt, -0.34, 0.24);

      if (r.olliePopTimer > 0) r.olliePopTimer = Math.max(0, r.olliePopTimer - dt);

      const wantCrouch = r.mode === 'ground' && this.input.back ? 1 : 0;
      r.crouchAmt = lerp(r.crouchAmt, wantCrouch, Math.min(1, dt * 11));

      const trk = r.activeTrick ? r.activeTrick.kind : null;
      const trkProg = r.activeTrick ? clamp(r.activeTrick.elapsed / r.activeTrick.duration, 0, 1) : 0;
      const trkEnv = Math.sin(trkProg * Math.PI); // 0 -> 1 peak at mid-trick -> 0 catch!

      if (isBmx) {
        // =================================================================
        // BMX: OUT-OF-SADDLE DANCING PEDAL PUMP + 2-STAGE BUNNYHOP + SIGNATURE POSES!
        // =================================================================
        const isPedaling = r.mode === 'ground' && (this.input.push || r.vx < 14.5) && !this.input.back;
        if (r.mode === 'ground') {
          r.wheelAngle -= (r.vx / 0.36) * dt;
          if (isPedaling) {
            const prevStep = Math.floor(-r.pedalAngle / Math.PI);
            r.pedalAngle -= (6.8 + r.vx * 0.45) * dt;
            const curStep = Math.floor(-r.pedalAngle / Math.PI);
            if (curStep !== prevStep && this.state === 'playing') {
              this.audio.pushStep(true);
              if (this.input.push) {
                this.spawnSparks(r.x - 0.45, r.y + 0.06, 0, ['#c4ccd9', '#ffd15c'], 2, 0.5);
              }
            }
          } else {
            const target = Math.round(r.pedalAngle / Math.PI) * Math.PI;
            r.pedalAngle = lerp(r.pedalAngle, target, Math.min(1, dt * 8));
          }
        } else {
          r.wheelAngle -= (r.vx / 0.36) * dt * 0.72;
        }

        if (this.veh.rearWheel) this.veh.rearWheel.rotation.z = r.wheelAngle;
        if (this.veh.frontWheel) this.veh.frontWheel.rotation.z = r.wheelAngle;
        if (this.veh.crankPivot) this.veh.crankPivot.rotation.z = r.pedalAngle;

        // Real BMX out-of-saddle bike rock ("dancing") synced to pedal power stroke!
        if (!trk || (trk !== 'tabletop' && trk !== 'cancan')) {
          const rock = (isPedaling && this.input.push) ? Math.sin(r.pedalAngle) * 0.11 : 0;
          this.vehicleGroup.rotation.x = lerp(this.vehicleGroup.rotation.x, rock, Math.min(1, dt * 12));
        }
        // Icepick rear-peg grind nose-up wheelie!
        if (r.mode === 'grind' && r.grindStyle === 3) {
          this.vehicleGroup.rotation.z = lerp(this.vehicleGroup.rotation.z, 0.42, Math.min(1, dt * 10));
        } else if (r.mode !== 'air' || !trk) {
          this.vehicleGroup.rotation.z = lerp(this.vehicleGroup.rotation.z, 0, Math.min(1, dt * 10));
        }

        const bbX = 0.38 - 7.0 * VS;
        const bbY = 0.36;
        const crankR = 0.17;

        // Center-of-gravity hip placement with sprint standing pump + crouch + spring landing absorption!
        const pedalPump = isPedaling ? Math.abs(Math.sin(r.pedalAngle)) * 0.085 : 0;
        const standBoost = (isPedaling && this.input.push) ? 0.16 : 0;

        let hipX = -0.18 + standBoost * 0.42 - r.crouchAmt * 0.11;
        let hipY = 0.96 + standBoost + pedalPump - r.crouchAmt * 0.18 + r.cogSpringY + (r.mode === 'air' ? 0.09 : 0);
        let torsoLean = -0.48 - (this.input.push && r.mode === 'ground' ? 0.16 : 0) - r.crouchAmt * 0.18;
        let torsoTwistY = (isPedaling && this.input.push) ? Math.sin(r.pedalAngle) * 0.12 : 0;

        // Signature BMX Freeze-Frame Silhouettes!
        if (trk === 'superman') {
          // SUPERMAN SEAT GRAB: Rider launches body horizontally straight behind bike!
          hipX = lerp(hipX, -0.78, trkEnv);
          hipY = lerp(hipY, 1.18, trkEnv);
          torsoLean = lerp(torsoLean, -1.32, trkEnv);
        } else if (trk === 'nohander') {
          // NO-HANDER: Chest rises proudly upright while pinching frame with knees!
          hipX = lerp(hipX, -0.26, trkEnv);
          hipY = lerp(hipY, 1.06, trkEnv);
          torsoLean = lerp(torsoLean, 0.12, trkEnv);
        } else if (trk === 'toboggan') {
          // TOBOGGAN: Rider leans back over rear wheel, dipping nose steeply down!
          hipX = lerp(hipX, -0.48, trkEnv);
          hipY = lerp(hipY, 0.92, trkEnv);
          torsoLean = lerp(torsoLean, -0.25, trkEnv);
        }

        this.skel.hips.position.set(hipX, hipY, 0);
        this.skel.torsoPivot.rotation.z = torsoLean;
        this.skel.torsoPivot.rotation.y = torsoTwistY;
        this.skel.headPivot.rotation.z = -torsoLean * 0.78;
        // Turn BMX head slightly into 3/4 view toward camera on title & hero tricks so shades shine!
        const bmxLookYaw = this.state === 'title'
          ? -0.58
          : (trk === 'nohander' || trk === 'cancan') ? -0.45 : -0.26;
        this.skel.headPivot.rotation.y = lerp(this.skel.headPivot.rotation.y, bmxLookYaw - torsoTwistY * 0.6, Math.min(1, dt * 10));

        const shDist = 9.0 * VS;
        const shX = hipX - Math.sin(torsoLean) * shDist;
        const shY = hipY + Math.cos(torsoLean) * shDist;

        // Solve 2-Bone IK for both Legs
        this.skel.legs.forEach((leg, i) => {
          const ang = r.pedalAngle + i * Math.PI;
          let footX = bbX + Math.cos(ang) * crankR;
          let footY = bbY + Math.sin(ang) * crankR;
          leg.thighPivot.rotation.x = 0;

          if (trk === 'superman') {
            // BOTH legs fly straight horizontally behind the rider!!
            footX = lerp(footX, hipX - 0.76, trkEnv);
            footY = lerp(footY, hipY + 0.08 + i * 0.06, trkEnv);
          } else if (trk === 'tailwhip' || trk === 'dblwhip') {
            // Feet tuck clear above the spinning frame!
            footX = hipX - 0.08 + i * 0.14;
            footY = hipY - 0.36;
          } else if (trk === 'cancan' && i === 0) {
            // Near leg kicks boldly forward & across over the top tube!
            footX = lerp(footX, 0.42, trkEnv);
            footY = lerp(footY, 0.76, trkEnv);
            leg.thighPivot.rotation.x = -0.55 * trkEnv;
          }
          const ik = solve2BoneIK(hipX, hipY, footX, footY, this.L_THIGH, this.L_SHIN, +1);
          leg.thighPivot.rotation.z = ik.a1;
          leg.shinPivot.rotation.z = ik.a2;
        });

        // Solve 2-Bone IK for both Arms
        this.skel.arms.forEach((arm, idx) => {
          let handX = 0.36;
          let handY = 1.07;
          arm.upperPivot.rotation.x = 0;

          if (trk === 'nohander') {
            // BOTH arms flung wide back & out like wings!!
            handX = lerp(handX, shX - 0.46, trkEnv);
            handY = lerp(handY, shY + 0.14, trkEnv);
            arm.upperPivot.rotation.x = (idx === 0 ? 0.52 : -0.52) * trkEnv;
          } else if (trk === 'superman') {
            // Both hands lock straight onto the bars/saddle pulling horizontally!
            handX = 0.24;
            handY = 1.08;
          } else if (trk === 'toboggan' && idx === 0) {
            // Near hand reaches down to grab the BMX saddle!
            handX = lerp(handX, -0.22, trkEnv);
            handY = lerp(handY, 0.84, trkEnv);
          } else if (trk === 'barspin' || trk === 'dblbar') {
            handX = lerp(handX, 0.22, trkEnv);
            handY = lerp(handY, 1.2, trkEnv);
          }
          const ik = solve2BoneIK(shX, shY, handX, handY, this.L_UARM, this.L_FARM, -1);
          arm.upperPivot.rotation.z = wrapAngle(ik.a1 - torsoLean);
          arm.forePivot.rotation.z = ik.a2;
        });
      } else {
        // =================================================================
        // SKATEBOARD: TRUE 3D HUMAN-ANATOMICAL POLE-VECTOR IK!
        // Real forward-bending knees (+Z), counter-rotating flat-sole ankles,
        // smooth damped pose transitions & overlapping arm inertia follow-through!
        // =================================================================
        if (!this.skPose) {
          this.skPose = {
            hip: new THREE.Vector3(0, 0.92, -0.09),
            hipsYaw: 0.26,
            torsoPitchX: 0.16,
            torsoYawY: 0,
            torsoLeanZ: -0.04,
            fFoot: new THREE.Vector3(0.30, 0.325, 0),
            bFoot: new THREE.Vector3(-0.30, 0.325, 0),
            fFootPitch: 0, bFootPitch: 0,
            fFootYaw: 0.16, bFootYaw: -0.08,
            fFootRoll: 0, bFootRoll: 0,
            fHand: new THREE.Vector3(0.34, 0.06, 0.20),
            bHand: new THREE.Vector3(-0.34, 0.04, 0.10),
            armLagY: 0,
            prevHipY: 0.92,
            // Reusable scratch vectors (zero per-frame GC!)
            _vHipO: new THREE.Vector3(),
            _vFootL: new THREE.Vector3(),
            _vPole: new THREE.Vector3(),
            _vShO: new THREE.Vector3(),
            _vHandT: new THREE.Vector3(),
            _vArmPole: new THREE.Vector3(),
          };
        }
        const sp = this.skPose;

        if (r.revertTimer > 0) {
          r.revertTimer = Math.max(0, r.revertTimer - dt);
          const rp = 1 - r.revertTimer / 0.26;
          const spinY = (r.switchStance ? Math.PI : 0) + (1 - rp) * Math.PI;
          this.riderGroup.rotation.y = spinY;
          this.vehicleGroup.rotation.y = spinY;
          if (Math.random() < 0.75 && this.state === 'playing') {
            this.spawnSparks(r.x, r.y + 0.04, 0, ['#ffffff', '#ffe066', '#48f0ff'], 2, 0.7);
          }
        } else {
          const baseYaw = r.switchStance ? Math.PI : 0;
          this.riderGroup.rotation.y = lerp(this.riderGroup.rotation.y, baseYaw, Math.min(1, dt * 16));
          this.vehicleGroup.rotation.y = lerp(this.vehicleGroup.rotation.y, baseYaw, Math.min(1, dt * 16));
        }

        if (r.grindSwitchHop > 0) r.grindSwitchHop = Math.max(0, r.grindSwitchHop - dt);
        const hopLift = r.grindSwitchHop > 0 ? Math.sin((r.grindSwitchHop / 0.16) * Math.PI) * 0.26 : 0;
        this.riderGroup.position.y = hopLift;
        this.vehicleGroup.position.y = hopLift;

        const isManual = r.mode === 'ground' && !!r.manualMode;
        const isPushing = r.mode === 'ground' && !isManual && (this.input.push || r.vx < 11.4) && !this.input.back;
        if (isPushing) {
          r.pushPhase += (5.4 + r.vx * 0.14) * dt;
          const curCycle = Math.floor(r.pushPhase / (Math.PI * 2));
          const inCycle = r.pushPhase % (Math.PI * 2);
          if (inCycle > 0.5 && inCycle < 1.35 && r.lastPushStep !== curCycle) {
            r.lastPushStep = curCycle;
            if (this.state === 'playing') {
              this.audio.pushStep(false);
              this.spawnSparks(r.x - 0.26, r.y + 0.05, 0.26, ['#e8ecf5', '#ffd15c'], 4, 0.6);
            }
          }
        } else {
          r.pushPhase = 0;
          r.lastPushStep = -1;
        }

        // Authentic Ollie Snap & Bone-Out timing
        const popSnap = (r.mode === 'air' && r.olliePopTimer > 0.25) ? (r.olliePopTimer - 0.25) / 0.11 : 0;
        const boneOut = (r.mode === 'air' && !trk && r.olliePopTimer <= 0.25 && r.airTime > 0.10)
          ? clamp((r.airTime - 0.10) * 3.2, 0, 1) * clamp(1 - Math.max(0, -r.vy - 4) * 0.12, 0.2, 1)
          : 0;

        // Board pitch & rotation
        let boardTiltZ = 0;
        if (this.veh.deckPivot && !trk) {
          this.veh.deckPivot.position.set(0, 0.12, 0);
          if (r.mode === 'air') {
            const targetZ = popSnap > 0 ? popSnap * 0.52 : -boneOut * 0.18;
            this.veh.deckPivot.rotation.z = lerp(this.veh.deckPivot.rotation.z, targetZ, Math.min(1, dt * 18));
            this.veh.deckPivot.rotation.y = lerp(this.veh.deckPivot.rotation.y, 0, Math.min(1, dt * 14));
            this.veh.deckPivot.rotation.x = lerp(this.veh.deckPivot.rotation.x, 0, Math.min(1, dt * 14));
          } else if (r.mode === 'grind') {
            const dY = r.grindStyle === 1 ? Math.PI * 0.45 : r.grindStyle === 4 ? 0.34 : r.grindStyle === 5 ? Math.PI * 0.42 : 0;
            const dZ = r.grindStyle === 2 ? -0.22 : r.grindStyle === 3 ? 0.28 : r.grindStyle === 4 ? -0.20 : r.grindStyle === 5 ? 0.42 : 0;
            this.veh.deckPivot.rotation.y = lerp(this.veh.deckPivot.rotation.y, dY, Math.min(1, dt * 15));
            this.veh.deckPivot.rotation.z = lerp(this.veh.deckPivot.rotation.z, dZ, Math.min(1, dt * 15));
            this.veh.deckPivot.rotation.x = lerp(this.veh.deckPivot.rotation.x, 0, Math.min(1, dt * 15));
          } else if (isManual) {
            const wobble = Math.sin(this.elapsed * 8.5) * 0.04;
            const manZ = (r.manualMode === 'nose' ? -0.23 : 0.25) + wobble;
            this.veh.deckPivot.rotation.z = lerp(this.veh.deckPivot.rotation.z, manZ, Math.min(1, dt * 15));
            this.veh.deckPivot.rotation.y = lerp(this.veh.deckPivot.rotation.y, 0, Math.min(1, dt * 14));
            this.veh.deckPivot.rotation.x = 0;
          } else {
            this.veh.deckPivot.rotation.z = lerp(this.veh.deckPivot.rotation.z, 0, Math.min(1, dt * 18));
            this.veh.deckPivot.rotation.y = lerp(this.veh.deckPivot.rotation.y, 0, Math.min(1, dt * 18));
            this.veh.deckPivot.rotation.x = lerp(this.veh.deckPivot.rotation.x, 0, Math.min(1, dt * 18));
          }
          boardTiltZ = this.veh.deckPivot.rotation.z;
        }

        // Exact ankle heights for flush sneakers on griptape vs asphalt!
        const ANKLE_DECK_Y = 0.325;
        const ANKLE_GROUND_Y = 0.126;

        // Compute target pose parameters (then smoothly blend for natural human motion!)
        const pushPhaseMod = r.pushPhase % (Math.PI * 2);
        const pushDip = isPushing ? Math.sin(clamp(pushPhaseMod / Math.PI, 0, 1) * Math.PI) * 0.13 : 0;
        const idleBreath = Math.sin(this.elapsed * 3.8) * 0.015;

        let tHipX = 0;
        let tHipY = 0.91 + idleBreath + r.cogSpringY;
        let tHipZ = -0.10 - r.crouchAmt * 0.09 + Math.min(0, r.cogSpringY) * 0.35; // Butt shifts naturally BACK (-Z) on squat/landing!
        let tHipsYaw = 0.26; // Natural open ~15° forward-angled skate stance!
        let tTorsoPitchX = 0.16 + r.crouchAmt * 0.38 + Math.max(0, -r.cogSpringY) * 1.1; // Chest leans forward over knees!
        let tTorsoYawY = -0.05;
        let tTorsoLeanZ = -0.03;

        // Feet default flush on front & back bolts (tracking board tilt smoothly!)
        let tFX = 0.29, tFY = ANKLE_DECK_Y + 0.29 * Math.sin(boardTiltZ), tFZ = 0.01;
        let tBX = -0.29, tBY = ANKLE_DECK_Y - 0.29 * Math.sin(boardTiltZ), tBZ = -0.01;
        let tFPitch = 0, tBPitch = 0;
        let tFYaw = 0.20, tBYaw = -0.06;
        let tFRoll = boardTiltZ, tBRoll = boardTiltZ;

        // Hands in torsoPivot local space (shoulders sit at (±0.19, 0.486, 0))
        // Relaxed natural skate flow: arms hang softly down & slightly forward (+Z) with organic sway!
        const sway = Math.sin(this.elapsed * 4.2) * 0.03;
        let tFHX = 0.33, tFHY = 0.06 + sway, tFHZ = 0.20;
        let tBHX = -0.34, tBHY = 0.04 - sway, tBHZ = 0.09;

        if (r.mode === 'ground') {
          if (isPushing) {
            // NATURAL SKATE PUSH: Hips rotate forward (+62°), weight loads over bent front knee,
            // back sneaker drops to camera-side asphalt and rolls smoothly heel-to-toe!
            tHipsYaw = 1.08;
            tHipX = 0.15;
            tHipY = 0.80 - pushDip + r.cogSpringY;
            tHipZ = -0.04;
            tTorsoPitchX = 0.42 + pushDip * 0.6;
            tTorsoYawY = Math.cos(r.pushPhase) * 0.18;
            tTorsoLeanZ = -0.06;

            tFX = 0.24; tFY = ANKLE_DECK_Y; tFZ = -0.02;
            tFYaw = 0.85; // Front foot turns forward along the board when pushing!

            if (pushPhaseMod < Math.PI) {
              // Foot on pavement sweeping front -> back (heel-to-toe roll!)
              const p = pushPhaseMod / Math.PI;
              tBX = lerp(0.32, -0.56, p);
              tBY = ANKLE_GROUND_Y;
              tBZ = 0.24;
              tBYaw = 1.48; // Toe pointed straight forward (+X) along asphalt!
              tBPitch = lerp(-0.22, 0.48, p); // Heel down -> flat -> toe push-off!
            } else {
              // Recovery swing lifted smoothly back forward
              const p = (pushPhaseMod - Math.PI) / Math.PI;
              tBX = lerp(-0.56, 0.32, p);
              tBY = ANKLE_GROUND_Y + Math.sin(p * Math.PI) * 0.24;
              tBZ = 0.24;
              tBYaw = 1.42;
              tBPitch = lerp(0.35, -0.18, p);
            }
            tBRoll = 0;

            // Natural counter-pumping arms during push (in torso space, +Z is forward!)
            const armPump = Math.cos(r.pushPhase);
            tFHX = 0.24; tFHY = 0.10 + Math.max(0, -armPump) * 0.14; tFHZ = 0.12 - armPump * 0.28;
            tBHX = -0.24; tBHY = 0.10 + Math.max(0, armPump) * 0.14; tBHZ = 0.12 + armPump * 0.28;
          } else if (isManual) {
            // NATURAL MANUAL / NOSE MANUAL: Weight shifted cleanly over pivot truck, wide expressive balance!
            const bal = Math.sin(this.elapsed * 7.5) * 0.06;
            tHipX = r.manualMode === 'nose' ? 0.16 : -0.16;
            tHipY = 0.86 + r.cogSpringY;
            tHipZ = -0.11;
            tTorsoPitchX = 0.24;
            tTorsoLeanZ = r.manualMode === 'nose' ? -0.14 : 0.10;
            tFHX = 0.50; tFHY = 0.28 + bal; tFHZ = 0.16;
            tBHX = -0.50; tBHY = 0.26 - bal; tBHZ = 0.14;
          } else if (r.crouchAmt > 0.05) {
            // DEEP NATURAL HUMAN SQUAT (Pre-Ollie Wind-Up!)
            tHipX = -0.05 * r.crouchAmt;
            tHipY = lerp(0.91, 0.72, r.crouchAmt) + r.cogSpringY;
            tHipZ = lerp(-0.10, -0.19, r.crouchAmt);
            // Arms drop low and forward in front of knees ready to whip up on Ollie!
            tFHX = lerp(0.33, 0.20, r.crouchAmt);
            tFHY = lerp(0.06, -0.04, r.crouchAmt);
            tFHZ = lerp(0.20, 0.34, r.crouchAmt);
            tBHX = lerp(-0.34, -0.20, r.crouchAmt);
            tBHY = lerp(0.04, -0.04, r.crouchAmt);
            tBHZ = lerp(0.09, 0.32, r.crouchAmt);
          } else {
            // Cruising shock-rebound arm spread on landing!
            const shock = Math.max(0, -r.cogSpringY) * 1.1;
            tFHX += shock * 0.55; tFHY += shock * 0.35; tFHZ += shock * 0.25;
            tBHX -= shock * 0.55; tBHY += shock * 0.35; tBHZ += shock * 0.20;
          }
        } else if (r.mode === 'grind') {
          // 6 NATURAL GRIND STANCES with true counter-rotation on Boardslide / Bluntslide!
          tHipY = 0.83 + r.cogSpringY;
          tHipZ = -0.13;
          tTorsoPitchX = 0.28;
          if (r.grindStyle === 1 || r.grindStyle === 5) {
            // BOARDSLIDE / BLUNTSLIDE: Deck perpendicular, shoulders counter-twist toward street!
            tHipsYaw = 0.08;
            tTorsoYawY = 0.52;
            tFX = 0.14; tFZ = 0.18;
            tBX = -0.14; tBZ = -0.18;
          } else if (r.grindStyle === 2 || r.grindStyle === 4) {
            // NOSEGRIND / CROOKED: Weight forward over nose!
            tHipX = 0.16;
            tTorsoLeanZ = -0.14;
          } else if (r.grindStyle === 3) {
            // 5-0 TAIL GRIND: Weight deep over back truck!
            tHipX = -0.16;
            tTorsoLeanZ = 0.10;
          }
          const gBal = Math.sin(this.elapsed * 11) * 0.08;
          tFHX = 0.50; tFHY = 0.30 + gBal; tFHZ = 0.18;
          tBHX = -0.50; tBHY = 0.26 - gBal; tBHZ = 0.12;
        } else if (r.mode === 'air') {
          // NATURAL AIRBORNE OLLIE, BONE-OUT, FLIP FLICK & SIGNATURE POSES!
          tHipY = 0.98 + r.cogSpringY;
          tHipZ = -0.12;
          tTorsoPitchX = 0.28;

          if (trk === 'christair') {
            // CHRIST AIR: Upright heroic cross silhouette, board held out in front hand!
            tHipY = lerp(0.98, 1.18, trkEnv);
            tHipZ = lerp(-0.12, 0, trkEnv);
            tHipsYaw = 0.05;
            tTorsoPitchX = lerp(0.28, -0.08, trkEnv);
            tFX = lerp(0.28, 0.11, trkEnv); tFY = lerp(0.50, 0.44, trkEnv); tFZ = 0.02;
            tBX = lerp(-0.28, -0.11, trkEnv); tBY = lerp(0.50, 0.44, trkEnv); tBZ = 0.02;
            tFPitch = 0.35 * trkEnv; tBPitch = 0.35 * trkEnv;
            tFHX = 0.54; tFHY = 0.48; tFHZ = 0.12;
            tBHX = -0.54; tBHY = 0.48; tBHZ = 0.06;
          } else if (trk === 'benihana') {
            // BENIHANA: Front leg extended on nose, BACK leg kicked dramatically far back!
            tHipX = 0.08 * trkEnv;
            tHipY = 0.94;
            tTorsoPitchX = 0.36;
            tFX = 0.34; tFY = 0.38; tFZ = 0.02;
            tBX = lerp(-0.28, -0.68, trkEnv);
            tBY = lerp(0.46, 0.68, trkEnv);
            tBZ = -0.14 * trkEnv;
            tBPitch = 0.55 * trkEnv;
            tFHX = 0.46; tFHY = 0.46; tFHZ = 0.22; // Front arm thrown forward-up!
            tBHX = -0.30; tBHY = -0.10; tBHZ = 0.18; // Back hand grabs the tail!
          } else if (trk === 'indy' || trk === 'melon') {
            // Deep stylish crouched air grab (knees tucked FORWARD +Z, hand grabs board rail!)
            tHipY = lerp(0.96, 0.80, trkEnv);
            tHipZ = -0.18;
            tTorsoPitchX = lerp(0.28, 0.58, trkEnv);
            tFX = 0.28; tFY = 0.44; tFZ = 0.03;
            tBX = -0.28; tBY = 0.44; tBZ = 0.03;
            tBHX = trk === 'indy' ? 0.04 : -0.12; tBHY = -0.14; tBHZ = 0.28; // Grabbing hand!
            tFHX = 0.48; tFHY = 0.46; tFHZ = 0.16; // Free style arm thrown up!
          } else if (trk === 'kickflip' || trk === 'heelflip' || trk === 'treflip' || trk === 'laserflip' || trk === 'varial' || trk === 'hardflip') {
            // Crisp Flip Flick: knees naturally tucked forward (+Z), front foot flicks past nose!
            const flick = Math.sin(clamp(trkProg * 1.35, 0, 1) * Math.PI);
            tHipY = 0.98;
            tHipZ = -0.14;
            tTorsoPitchX = 0.34;
            tFX = 0.32 + flick * (trk === 'heelflip' || trk === 'laserflip' ? 0.20 : 0.15);
            tFY = 0.48 + flick * 0.16;
            tFZ = 0.06 * flick;
            tFPitch = -0.35 * flick;
            tBX = -0.28 - (trk === 'treflip' ? flick * 0.14 : 0);
            tBY = 0.48 + flick * 0.12;
            tBZ = 0.03;
            tFHX = 0.46; tFHY = 0.36; tFHZ = 0.22;
            tBHX = -0.46; tBHY = 0.32; tBHZ = 0.12;
          } else if (popSnap > 0) {
            // STAGE 1 OLLIE POP: Straight back leg snaps tail down (toe-down!), front knee drives UP, arms explode UP!
            tHipY = 1.04;
            tHipZ = -0.06;
            tTorsoPitchX = 0.14;
            tFX = 0.26; tFY = 0.56; tFZ = 0.06; tFRoll = 0.45;
            tBX = -0.34; tBY = 0.22; tBZ = 0; tBPitch = 0.55; tBRoll = 0.52;
            tFHX = 0.46; tFHY = 0.58; tFHZ = 0.22;
            tBHX = -0.44; tBHY = 0.52; tBHZ = 0.14;
          } else {
            // STAGE 2 BONE-OUT OLLIE APEX: Front foot pushes nose smoothly, back knee tucked high forward (+Z)!
            tHipY = 0.96;
            tHipZ = -0.14;
            tTorsoPitchX = 0.32;
            tFX = 0.35 + boneOut * 0.06;
            tFY = 0.44 - boneOut * 0.05;
            tFZ = 0.03;
            tBX = -0.26;
            tBY = 0.48 + boneOut * 0.16;
            tBZ = 0.04;
            tFHX = 0.44; tFHY = 0.32; tFHZ = 0.22;
            tBHX = -0.44; tBHY = 0.28; tBHZ = 0.12;
          }
        }

        // Smooth damped blending of ALL pose targets (organic 60fps flow, never snaps robotically!)
        const blend = Math.min(1, dt * 16);
        const footBlend = Math.min(1, dt * 22); // Feet stay crisp & snappy!
        sp.hip.x = lerp(sp.hip.x, tHipX, blend);
        sp.hip.y = lerp(sp.hip.y, tHipY, blend);
        sp.hip.z = lerp(sp.hip.z, tHipZ, blend);
        sp.hipsYaw = lerp(sp.hipsYaw, tHipsYaw, Math.min(1, dt * 12));
        sp.torsoPitchX = lerp(sp.torsoPitchX, tTorsoPitchX, blend);
        sp.torsoYawY = lerp(sp.torsoYawY, tTorsoYawY, blend);
        sp.torsoLeanZ = lerp(sp.torsoLeanZ, tTorsoLeanZ, blend);

        // Secondary overlapping inertia for arms (arms gently float behind vertical hip motion!)
        const hipVelY = (sp.hip.y - sp.prevHipY) / Math.max(0.008, dt);
        sp.prevHipY = sp.hip.y;
        sp.armLagY = lerp(sp.armLagY, clamp(-hipVelY * 0.055, -0.14, 0.16), Math.min(1, dt * 10));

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

        // Apply Pelvis, Torso & Head transforms!
        this.skel.hips.position.copy(sp.hip);
        this.skel.hips.rotation.set(0, sp.hipsYaw, 0);
        this.skel.torsoPivot.rotation.set(sp.torsoPitchX, sp.torsoYawY, sp.torsoLeanZ);
        // skate_head faces +Z: turn into a crisp heroic 3/4 street angle looking down-trail (+X)
        // while keeping the Wayfarer sunglasses & smirk clearly visible to the viewer!
        const totalBodyYaw = sp.hipsYaw + sp.torsoYawY;
        const desiredHeadWorldYaw = this.state === 'title'
          ? 0.24
          : (trk === 'christair' || trk === 'benihana' || trk === 'indy' || trk === 'melon') ? 0.18
          : isPushing ? 0.62
          : 0.48;
        const targetLocalHeadYaw = desiredHeadWorldYaw - totalBodyYaw;
        this.skel.headPivot.rotation.set(
          -sp.torsoPitchX * 0.68,
          lerp(this.skel.headPivot.rotation.y, targetLocalHeadYaw, Math.min(1, dt * 12)),
          -sp.torsoLeanZ * 0.72
        );

        // Animate 2-Segment Dangling Street GI Web Belt (`ガチャベルト`) whipping from the waist!
        if (this.skel.scarfSegs && this.skel.scarfSegs.length) {
          // Negative rotZ swings hanging (-Y) belt backward (-X) in the street wind!
          const trailAngle = -clamp(r.vx * 0.048 + Math.max(0, -r.vy) * 0.04, 0.15, 1.35);
          const flutter = clamp(0.12 + r.vx * 0.01, 0.12, 0.30);
          for (let s = 0; s < this.skel.scarfSegs.length; s++) {
            const seg = this.skel.scarfSegs[s];
            const wave = Math.sin(this.elapsed * 15 - s * 1.4) * flutter;
            seg.rotation.z = (s === 0 ? trailAngle : trailAngle * 0.25) + wave;
            seg.rotation.x = Math.cos(this.elapsed * 10 - s) * 0.14;
          }
        }

        // Solve TRUE 3D POLE-VECTOR IK for BOTH LEGS (knees bend naturally FORWARD +Z in hips space!)
        const cosH = Math.cos(sp.hipsYaw);
        const sinH = Math.sin(sp.hipsYaw);
        const solveLeg3D = (leg, footWorld, footPitch, footWorldYaw, footRoll, turnoutX) => {
          sp._vHipO.set(leg.xOff, 0.01, leg.zOff);
          const rx = footWorld.x - sp.hip.x;
          const ry = footWorld.y - sp.hip.y;
          const rz = footWorld.z - sp.hip.z;
          // Rotate world offset by -hipsYaw into hips local space
          sp._vFootL.set(rx * cosH - rz * sinH, ry, rx * sinH + rz * cosH);
          // Human knee pole: points FORWARD (+Z) in pelvis space with tiny natural turnout!
          sp._vPole.set(turnoutX, 0.16, 1.0);
          _ikEuler.set(footPitch, wrapAngle(footWorldYaw - sp.hipsYaw), footRoll, 'YXZ');
          solve3DLimbIK(leg.thighPivot, leg.shinPivot, sp._vHipO, sp._vFootL, this.L_THIGH, this.L_SHIN, sp._vPole, leg.anklePivot, _ikEuler);
        };

        const legBack = this.skel.legs[0];  // tail leg (-X)
        const legFront = this.skel.legs[1]; // nose leg (+X)
        solveLeg3D(legFront, sp.fFoot, sp.fFootPitch, sp.fFootYaw, sp.fFootRoll, +0.20);
        solveLeg3D(legBack,  sp.bFoot, sp.bFootPitch, sp.bFootYaw, sp.bFootRoll, isPushing ? +0.05 : -0.18);

        // Solve TRUE 3D POLE-VECTOR IK for BOTH ARMS (elbows bend naturally BACK-DOWN -Z in torso space!)
        const armBack = this.skel.arms[0];  // -X shoulder
        const armFront = this.skel.arms[1]; // +X shoulder
        const shYLocal = 8.7 * VS;

        sp._vShO.set(armFront.xOff, shYLocal, armFront.zOff);
        sp._vArmPole.set(+0.45, -0.35, -0.85); // Natural right-arm elbow bends back-down-out!
        solve3DLimbIK(armFront.upperPivot, armFront.forePivot, sp._vShO, sp.fHand, this.L_UARM, this.L_FARM, sp._vArmPole);

        sp._vShO.set(armBack.xOff, shYLocal, armBack.zOff);
        sp._vArmPole.set(-0.45, -0.35, -0.85); // Natural left-arm elbow bends back-down-out!
        solve3DLimbIK(armBack.upperPivot, armBack.forePivot, sp._vShO, sp.bHand, this.L_UARM, this.L_FARM, sp._vArmPole);
      }
    }

    // =========================================================================
    // Atmosphere, Pixel Mode & Freeze-Frame Photo Mode!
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

      this.course.lampLights.forEach((pt) => { pt.intensity = a.lampIntensity; });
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
      const btn = document.getElementById('btn-photo');
      if (btn) {
        btn.classList.toggle('active-photo', this.freezePhotoMode);
        btn.textContent = this.freezePhotoMode ? '▶' : '📷';
      }
      if (this.freezePhotoMode) {
        this._showCallout('FREEZE FRAME!', 'cyan');
      }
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
      try {
        if (navigator.vibrate) navigator.vibrate(ms);
      } catch (_) {}
    }

    _loadBest() {
      try {
        const raw = localStorage.getItem('uvt_best_v1');
        if (raw) return JSON.parse(raw);
      } catch (_) {}
      return { bestScore: 0, bestCombo: 0 };
    }

    _saveBest(score, combo) {
      let isNew = false;
      if (score > this.bestData.bestScore) {
        this.bestData.bestScore = score;
        isNew = true;
      }
      if (combo > this.bestData.bestCombo) {
        this.bestData.bestCombo = combo;
      }
      try {
        localStorage.setItem('uvt_best_v1', JSON.stringify(this.bestData));
      } catch (_) {}
      this._refreshTitleBest();
      return isNew;
    }

    _refreshTitleBest() {
      if (!this.ui || !this.ui.titleBest) return;
      if (this.bestData.bestScore > 0) {
        this.ui.titleBest.innerHTML = `BEST SCORE <strong>${this.bestData.bestScore.toLocaleString()}</strong>`;
        this.ui.titleBest.classList.remove('hidden');
      } else {
        this.ui.titleBest.classList.add('hidden');
      }
    }

    _spawnGestureSwipe(x1, y1, x2, y2, color) {
      this.gestureTrails.push({ kind: 'swipe', x1, y1, x2, y2, color: color || '#48f0ff', life: 0.42, maxLife: 0.42 });
    }

    _spawnGestureTap(x, y, color) {
      this.gestureTrails.push({ kind: 'tap', x, y, color: color || '#ffd15c', life: 0.32, maxLife: 0.32 });
    }

    _renderGestureCanvas(dt) {
      if (!this.gCtx || !this.gCanvas) return;
      const hasDrag = !!(this.rightPtr && Math.hypot(this.rightPtr.curX - this.rightPtr.startX, this.rightPtr.curY - this.rightPtr.startY) > 6);
      if (this.gestureTrails.length === 0 && !hasDrag) return;
      const ctx = this.gCtx;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      // Live glowing finger tether while actively swiping right side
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
        if (g.life <= 0) {
          this.gestureTrails.splice(i, 1);
          continue;
        }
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
      if (this.gestureTrails.length === 0 && !hasDrag) {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      }
    }

    // =========================================================================
    // Smartphone-Native UI Binding & Dual-Zone Gesture Input!
    // =========================================================================
    _bindUI() {
      this.ui = {
        titleScreen: document.getElementById('screen-title'),
        titleBest: document.getElementById('title-best'),
        hud: document.getElementById('hud'),
        menuScreen: document.getElementById('screen-menu'),
        resultScreen: document.getElementById('screen-result'),
        scoreText: document.getElementById('score-text'),
        speedText: document.getElementById('speed-text'),
        progressFill: document.getElementById('progress-fill'),
        distText: document.getElementById('dist-text'),
        comboBox: document.getElementById('combo-box'),
        comboCalc: document.getElementById('combo-calc'),
        comboList: document.getElementById('combo-list'),
        callout: document.getElementById('callout-banner'),
        coachTip: document.getElementById('coach-tip'),
        anchorLeft: document.getElementById('anchor-left'),
        anchorRight: document.getElementById('anchor-right'),
        knobLeft: document.getElementById('knob-left'),
        knobRight: document.getElementById('knob-right'),
        btnPhoto: document.getElementById('btn-photo'),
        resultTitle: document.getElementById('result-title'),
        resultStats: document.getElementById('result-stats'),
        resultStars: document.getElementById('result-stars'),
        resultNewBest: document.getElementById('result-new-best'),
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
        this._resetRun(0);
      });

      // Title Ride Picker
      document.querySelectorAll('.ride-choice').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.audio.unlock();
          const idx = Number(btn.dataset.ride);
          this.selectRide(idx);
          this.audio.trick(idx + 1);
        });
      });

      // Top Minimal Icons (Photo Freeze & Settings Drawer)
      this.ui.btnPhoto.addEventListener('click', () => this.toggleFreezePhoto());
      document.getElementById('btn-menu').addEventListener('click', () => {
        if (this.paused) this.closeMenu();
        else this.openMenu();
      });
      document.getElementById('btn-menu-close').addEventListener('click', () => this.closeMenu());
      document.getElementById('btn-menu-resume').addEventListener('click', () => this.closeMenu());
      document.getElementById('btn-menu-restart').addEventListener('click', () => {
        this.closeMenu();
        this.audio.unlock();
        this.startRun();
      });

      // Settings Sheet Options
      document.getElementById('opt-ride-skate').addEventListener('click', () => {
        this.audio.unlock();
        this.selectRide(1);
        this.audio.trick(2);
      });
      document.getElementById('opt-ride-bmx').addEventListener('click', () => {
        this.audio.unlock();
        this.selectRide(0);
        this.audio.trick(1);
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

      // --- DUAL-ZONE SMARTPHONE GESTURE ENGINE ---
      this._bindTouchZones();
    }

    _bindTouchZones() {
      const zLeft = document.getElementById('zone-left');
      const zRight = document.getElementById('zone-right');

      // LEFT HALF: Hold = Push/Pedal | Drag Down/Left = Crouch (ground) / Backflip (air) | Drag Right = Frontflip (air)
      const updateLeftGesture = () => {
        if (!this.leftPtr) return;
        const dx = this.leftPtr.curX - this.leftPtr.startX;
        const dy = this.leftPtr.curY - this.leftPtr.startY;
        const mode = this.rider ? this.rider.mode : 'ground';

        // Move floating visual knob smoothly inside left ring!
        const dist = Math.hypot(dx, dy);
        const maxR = 30;
        const kx = dist > maxR ? (dx / dist) * maxR : dx;
        const ky = dist > maxR ? (dy / dist) * maxR : dy;
        this.ui.knobLeft.style.transform = `translate(${kx.toFixed(1)}px, ${ky.toFixed(1)}px)`;

        if (mode === 'air') {
          if (dx < -16) {
            this.input.back = true;
            this.input.push = false;
          } else if (dx > 16) {
            this.input.push = true;
            this.input.back = false;
          } else {
            // Holding neutral left side in air doesn't over-spin!
            this.input.back = false;
            this.input.push = false;
          }
        } else {
          // Ground: Drag Down/Left = Deep Crouch; Default Hold = Push/Pedal Boost!
          if (dy > 24 || dx < -26) {
            this.input.back = true;
            this.input.push = false;
          } else {
            this.input.push = true;
            this.input.back = false;
          }
        }
        this._updateDynamicButtonLabels();
      };

      zLeft.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (this.state !== 'playing' || this.paused || this.freezePhotoMode) return;
        this.audio.unlock();
        if (this.leftPtr) return;
        zLeft.setPointerCapture(e.pointerId);
        this.leftPtr = { id: e.pointerId, startX: e.clientX, startY: e.clientY, curX: e.clientX, curY: e.clientY };
        this.ui.anchorLeft.classList.add('active');
        updateLeftGesture();
      });
      zLeft.addEventListener('pointermove', (e) => {
        if (!this.leftPtr || e.pointerId !== this.leftPtr.id) return;
        e.preventDefault();
        this.leftPtr.curX = e.clientX;
        this.leftPtr.curY = e.clientY;
        updateLeftGesture();
      });
      const releaseLeft = (e) => {
        if (!this.leftPtr || e.pointerId !== this.leftPtr.id) return;
        this.leftPtr = null;
        this.input.back = false;
        this.input.push = false;
        this.ui.anchorLeft.classList.remove('active');
        this.ui.knobLeft.style.transform = 'translate(0, 0)';
        // Releasing manual cleanly banks the combo!
        if (this.rider && this.rider.mode === 'ground' && this.rider.manualMode) {
          this.rider.manualMode = null;
          this._bankCombo('good');
        }
        this._updateDynamicButtonLabels();
      };
      zLeft.addEventListener('pointerup', releaseLeft);
      zLeft.addEventListener('pointercancel', releaseLeft);

      // RIGHT HALF: Tap = Jump / Perfect Landing / Grab | Instant 4-Way Swipe = Directional Signature Tricks, Revert & Grind Switch!
      const FLICK_PX = 24;
      zRight.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (this.state !== 'playing' || this.paused || this.freezePhotoMode) return;
        this.audio.unlock();
        if (this.rightPtr) return;
        zRight.setPointerCapture(e.pointerId);
        this.rightPtr = { id: e.pointerId, startX: e.clientX, startY: e.clientY, curX: e.clientX, curY: e.clientY, flicked: false };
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

        const maxR = 28;
        const kx = dist > maxR ? (dx / dist) * maxR : dx;
        const ky = dist > maxR ? (dy / dist) * maxR : dy;
        this.ui.knobRight.style.transform = `translate(${kx.toFixed(1)}px, ${ky.toFixed(1)}px)`;

        if (!this.rightPtr.flicked && dist >= FLICK_PX) {
          this.rightPtr.flicked = true;
          const dir = Math.abs(dx) > Math.abs(dy)
            ? (dx > 0 ? 'right' : 'left')
            : (dy < 0 ? 'up' : 'down');
          this._handleRightSwipe(dir, this.rightPtr.startX, this.rightPtr.startY, this.rightPtr.curX, this.rightPtr.curY);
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
      this._spawnGestureTap(px, py, '#ffd15c');
      if (r.mode === 'ground' || r.mode === 'grind') {
        this.coach.jumped = true;
        this._haptic(12);
        this.actionJumpOrLand();
      } else if (r.mode === 'air') {
        const gUnder = this.course.sampleGround(r.x);
        const alt = gUnder.solid ? Math.max(0, r.y - gUnder.y) : 99;
        if (r.vy < -0.4 && alt < 3.8) {
          // Descending near ground -> PERFECT LANDING timing tap!
          r.landTapTimer = 0.34;
          this._haptic(10);
          this._spawnGestureTap(px, py, '#ffe66d');
        } else {
          // High in air tap -> crisp Indy Grab / Tailwhip!
          this.coach.tricked = true;
          this._haptic(14);
          this.actionDirectionTrick('tap');
        }
      }
    }

    _handleRightSwipe(dir, x1, y1, x2, y2) {
      const r = this.rider;
      const isBmx = RIDES[this.rideIdx].isBmx;
      const col = dir === 'down' ? '#ffe066' : dir === 'up' ? '#48f0ff' : '#ff6b8a';
      this._spawnGestureSwipe(x1, y1, x2, y2, col);
      this._haptic(15);

      if (r.mode === 'ground') {
        if (dir === 'up') {
          this.coach.jumped = true;
          this.actionJumpOrLand();
        } else if (!isBmx && (dir === 'left' || dir === 'right')) {
          this.actionFlipTrick(); // 180° REVERT MANUAL!
        } else if (!isBmx && dir === 'down') {
          this.actionWhipTrick(); // MANUAL toggle!
        } else {
          this.coach.jumped = true;
          this.actionJumpOrLand();
        }
      } else if (r.mode === 'grind') {
        if (dir === 'up') {
          this.actionJumpOrLand(); // Pop off rail!
        } else {
          this.actionFlipTrick(); // Mid-rail GRIND SWITCH!
        }
      } else if (r.mode === 'air') {
        this.coach.tricked = true;
        this.actionDirectionTrick(dir);
      }
    }

    // Direct 4-Direction Smartphone Flick Trick Trigger (no awkward simultaneous hold required!)
    actionDirectionTrick(dir) {
      const r = this.rider;
      const ride = RIDES[this.rideIdx];
      if (r.mode !== 'air') return;
      if (r.activeTrick && r.activeTrick.elapsed < r.activeTrick.duration * 0.7) return;

      let t;
      if (ride.isBmx) {
        if (dir === 'up') {
          const list = [
            { kind: 'barspin', name: 'BARSPIN', pts: 380, dur: 0.32 },
            { kind: 'xup', name: 'X-UP', pts: 360, dur: 0.34 },
            { kind: 'dblbar', name: 'DOUBLE BARSPIN!', pts: 660, dur: 0.42 },
          ];
          t = list[r.flipCycle++ % list.length];
        } else if (dir === 'left') {
          t = { kind: 'nohander', name: 'NO-HANDER!!', pts: 640, dur: 0.48, sig: true };
        } else if (dir === 'right') {
          t = r.whipCycle++ % 2 === 0
            ? { kind: 'cancan', name: 'CAN-CAN!!', pts: 640, dur: 0.46, sig: true }
            : { kind: 'toboggan', name: 'TOBOGGAN!!', pts: 620, dur: 0.46, sig: true };
        } else if (dir === 'down') {
          t = { kind: 'superman', name: 'SUPERMAN!!', pts: 840, dur: 0.54, sig: true };
        } else {
          const list = [
            { kind: 'tailwhip', name: 'TAILWHIP', pts: 500, dur: 0.38 },
            { kind: 'tabletop', name: 'TABLETOP', pts: 420, dur: 0.36 },
            { kind: 'dblwhip', name: 'DOUBLE TAILWHIP!', pts: 820, dur: 0.48, sig: true },
          ];
          t = list[r.whipCycle++ % list.length];
        }
      } else {
        if (dir === 'up') {
          const list = [
            { kind: 'kickflip', name: 'KICKFLIP', pts: 380, dur: 0.32 },
            { kind: 'varial', name: 'VARIAL FLIP', pts: 480, dur: 0.36 },
            { kind: 'treflip', name: '360 TRE FLIP!', pts: 640, dur: 0.42 },
          ];
          t = list[r.flipCycle++ % list.length];
        } else if (dir === 'left') {
          t = r.flipCycle++ % 2 === 0
            ? { kind: 'heelflip', name: 'HEELFLIP', pts: 440, dur: 0.34 }
            : { kind: 'laserflip', name: 'LASER FLIP!!', pts: 680, dur: 0.44 };
        } else if (dir === 'right') {
          t = r.whipCycle++ % 2 === 0
            ? { kind: 'benihana', name: 'BENIHANA!!', pts: 740, dur: 0.50, sig: true }
            : { kind: 'hardflip', name: 'HARDFLIP!!', pts: 620, dur: 0.40 };
        } else if (dir === 'down') {
          t = r.whipCycle++ % 2 === 0
            ? { kind: 'christair', name: 'CHRIST AIR!!', pts: 860, dur: 0.56, sig: true }
            : { kind: 'impossible', name: 'IMPOSSIBLE!!', pts: 720, dur: 0.44, sig: true };
        } else {
          const list = [
            { kind: 'indy', name: 'INDY GRAB', pts: 400, dur: 0.36 },
            { kind: 'shuvit', name: '360 SHUVIT', pts: 460, dur: 0.36 },
            { kind: 'melon', name: 'MELON GRAB!', pts: 480, dur: 0.38 },
          ];
          t = list[r.whipCycle++ % list.length];
        }
      }

      r.activeTrick = { kind: t.kind, name: t.name, elapsed: 0, duration: t.dur };
      r.vy = Math.max(r.vy, 1.35);
      this._addCombo(t.name, t.pts);
      this.audio.trick(r.comboMult);
      this.spawnSparks(r.x, r.y + 0.4, 0, t.sig ? ['#ffe066', '#48f0ff', '#ffffff'] : ['#48f0ff', '#ffffff'], t.sig ? 14 : 7, 0.9);
      if (t.sig) {
        this.slowMoTimer = 0.22;
        this._showCallout(t.name, 'gold');
      }
    }

    _updateTechStatsHUD() {
      const s = this.assets.getSummary();
      if (this.ui.techPill) {
        this.ui.techPill.textContent =
          `Sprite Stack ${s.models}パーツ / ${s.voxels.toLocaleString()} voxel → Greedy ${s.greedyQuads.toLocaleString()} quad (-${s.reductionVsNaive}%)`;
      }
    }

    _bindInput() {
      window.addEventListener('keydown', (e) => {
        const code = e.code;
        const first = !this.keys[code];
        this.keys[code] = true;

        if (code === 'KeyA' || code === 'ArrowLeft') { this.input.back = true; this._updateDynamicButtonLabels(); }
        if (code === 'KeyD' || code === 'ArrowRight') { this.input.push = true; this._updateDynamicButtonLabels(); }

        if (!first) return;
        if (code === 'Escape') {
          if (this.paused) this.closeMenu();
          else this.openMenu();
          return;
        }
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
          e.preventDefault();
          this.audio.unlock();
          this.startRun();
          return;
        }

        if (this.state === 'playing' && !this.paused && !this.freezePhotoMode) {
          if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') {
            e.preventDefault();
            this.audio.unlock();
            this.coach.jumped = true;
            this.actionJumpOrLand();
          } else if (code === 'KeyJ' || code === 'KeyZ') {
            e.preventDefault();
            this.audio.unlock();
            this.coach.tricked = true;
            this.actionFlipTrick();
          } else if (code === 'KeyK' || code === 'KeyX') {
            e.preventDefault();
            this.audio.unlock();
            this.coach.tricked = true;
            this.actionWhipTrick();
          }
        }
      });

      window.addEventListener('keyup', (e) => {
        const code = e.code;
        this.keys[code] = false;
        if (code === 'KeyA' || code === 'ArrowLeft') {
          this.input.back = !!(this.keys.KeyA || this.keys.ArrowLeft);
          this._updateDynamicButtonLabels();
        }
        if (code === 'KeyD' || code === 'ArrowRight') {
          this.input.push = !!(this.keys.KeyD || this.keys.ArrowRight);
          this._updateDynamicButtonLabels();
        }
      });
    }

    startRun() {
      this.freezePhotoMode = false;
      this.paused = false;
      document.body.classList.remove('photo-mode');
      this.ui.menuScreen.classList.add('hidden');
      this.ui.btnPhoto.classList.remove('hidden', 'active-photo');
      this.ui.btnPhoto.textContent = '📷';
      this._resetRun(0);
      this.state = 'playing';
      this.ui.titleScreen.classList.add('hidden');
      this.ui.resultScreen.classList.add('hidden');
      this.ui.hud.classList.remove('hidden');
      this._showCallout('DROP IN!!', 'gold');
      this.audio.pop(RIDES[this.rideIdx].isBmx, false);
    }

    // =========================================================================
    // Actions: Jump / Perfect Land, 12+ Signature Directional Tricks!
    // =========================================================================
    _addCombo(label, pts) {
      const r = this.rider;
      r.comboBase += pts;
      r.comboMult += 1;
      r.comboTricks.push(label);
      if (r.comboTricks.length > 5) r.comboTricks.shift();
      this._updateComboHUD();
    }

    _bankCombo(grade) {
      const r = this.rider;
      if (r.comboBase <= 0) {
        if (grade === 'perfect') {
          r.vx = Math.min(RIDES[this.rideIdx].maxPushSpeed + 6, r.vx + 2.5);
          this.audio.land('perfect', 0);
          this._spawnLandRing(r.x, r.y, 0xffe066, 1.45);
        }
        return;
      }

      const gradeMul = grade === 'perfect' ? 1.5 : grade === 'sketchy' ? 0.7 : 1.0;
      const earned = Math.round(r.comboBase * Math.max(1, r.comboMult) * gradeMul);
      this.runStats.score += earned;
      if (earned > this.runStats.bestCombo) this.runStats.bestCombo = earned;

      if (grade === 'perfect') {
        this.runStats.perfects++;
        this.coach.perfected = true;
        this._haptic(22);
        r.vx = Math.min(RIDES[this.rideIdx].maxPushSpeed + 7, r.vx + 3.8);
        this.audio.land('perfect', earned);
        this._spawnLandRing(r.x, r.y, 0xffe066, 2.0);
        this.spawnSparks(r.x, r.y + 0.1, 0, ['#ffe066', '#48f0ff', '#ffffff'], 18, 1.2);
        this._showCallout(`PERFECT!! +${earned.toLocaleString()}`, 'gold');
      } else if (grade === 'sketchy') {
        this.audio.land('good', earned);
        this.spawnSparks(r.x, r.y + 0.1, 0, ['#ff9f43', '#d8dee8'], 8, 0.8);
        this._showCallout(`SKETCHY! +${earned.toLocaleString()}`, 'cyan');
      } else {
        this.audio.land('good', earned);
        this._spawnLandRing(r.x, r.y, 0x48f0ff, 1.35);
        if (earned >= 700) this._showCallout(`CLEAN +${earned.toLocaleString()}`, 'cyan');
      }

      r.comboBase = 0;
      r.comboMult = 0;
      r.comboTricks.length = 0;
      this._updateComboHUD();
    }

    _triggerBail(msg) {
      const r = this.rider;
      if (r.mode === 'bail') return;
      r.mode = 'bail';
      r.bailTimer = 0.95;
      r.grindRail = null;
      r.activeTrick = null;
      r.comboBase = 0;
      r.comboMult = 0;
      r.comboTricks.length = 0;
      this.runStats.bails++;
      this._updateComboHUD();

      this.audio.bail();
      this._haptic(45);
      this.shakeMag = 0.44;
      this.spawnSparks(r.x, r.y + 0.35, 0, ['#ff5964', '#ffe066', '#d8dee8'], 20, 1.3);
      this._showCallout(msg || 'CRASH!!', 'crimson');
    }

    actionJumpOrLand() {
      const r = this.rider;
      const ride = RIDES[this.rideIdx];
      if (r.mode === 'bail') return;

      if (r.mode === 'ground') {
        const g = this.course.sampleGround(r.x);
        const upKick = g.solid && g.dydx > 0.08 ? Math.min(8.5, g.dydx * r.vx * 0.78) : 0;
        const crouchBoost = r.crouchAmt * 1.8;
        const wasManual = !!r.manualMode;
        r.manualMode = null;
        r.mode = 'air';
        r.vy = ride.jumpVel + upKick + crouchBoost;
        r.airTime = 0;
        r.flipAccum = 0;
        r.activeTrick = null;
        r.landTapTimer = 0;
        r.olliePopTimer = 0.36; // Triggers authentic OlliOlli2 4-stage Ollie!
        r.cogVelY = +3.0;
        this.audio.pop(ride.isBmx, upKick > 2.2);
        this.spawnSparks(r.x, r.y + 0.08, 0, ['#e8eef7', '#ffd15c'], 8, 0.8);
        if (upKick > 2.5) this._addCombo('MEGA POP!!', 350);
        else if (wasManual) this._addCombo('MANUAL OLLIE!', 220);
        this._updateDynamicButtonLabels();
      } else if (r.mode === 'grind') {
        r.mode = 'air';
        r.grindRail = null;
        r.grindCooldown = 0.28;
        r.vy = ride.jumpVel * 1.02;
        r.airTime = 0;
        r.flipAccum = 0;
        r.activeTrick = null;
        r.olliePopTimer = 0.34;
        r.cogVelY = +2.6;
        this.audio.pop(ride.isBmx, false);
        this.spawnSparks(r.x, r.y + 0.1, 0, ['#ffe066', '#48f0ff'], 10, 0.95);
        this._updateDynamicButtonLabels();
      } else if (r.mode === 'air') {
        r.landTapTimer = 0.3;
      }
    }

    actionFlipTrick() {
      const r = this.rider;
      const ride = RIDES[this.rideIdx];
      if (r.mode === 'ground' && !ride.isBmx) {
        // OLLIOLLI 2 SIGNATURE: 180° REVERT MANUAL!!
        if (r.revertTimer <= 0) {
          r.revertTimer = 0.26;
          r.switchStance = !r.switchStance;
          r.manualMode = this.input.push ? 'nose' : 'manual';
          r.manualTickTimer = 0.22;
          r.cogVelY = -2.2;
          this.audio.revert();
          this.spawnSparks(r.x, r.y + 0.06, 0, ['#ffffff', '#ffe066', '#48f0ff'], 12, 0.9);
          this._addCombo(r.switchStance ? 'SWITCH REVERT MANUAL!!' : 'REVERT MANUAL!!', 380);
          this._showCallout('REVERT MANUAL!!', 'cyan');
        }
        return;
      }
      if (r.mode === 'grind') {
        const count = ride.isBmx ? 4 : 6;
        r.grindStyle = (r.grindStyle + 1) % count;
        r.grindSwitchHop = 0.16;
        const gStances = ride.isBmx
          ? ['DOUBLE PEG', 'FEEBLE GRIND', 'SMITH GRIND', 'ICEPICK WHEELIE!']
          : ['50-50 GRIND', 'BOARDSLIDE!', 'NOSEGRIND!', '5-0 GRIND!', 'CROOKED GRIND!', 'BLUNTSLIDE!!'];
        this._addCombo(`SWITCH → ${gStances[r.grindStyle]}`, 340);
        this.audio.trick(r.comboMult);
        this.spawnSparks(r.x, r.y + 0.06, 0, ['#ffe066', '#48f0ff', '#ffffff'], 9, 0.85);
        return;
      }
      if (r.mode !== 'air') return;
      if (r.activeTrick && r.activeTrick.elapsed < r.activeTrick.duration * 0.72) return;

      let t;
      if (ride.isBmx) {
        if (this.input.back) {
          t = { kind: 'nohander', name: 'NO-HANDER!!', pts: 620, dur: 0.48, sig: true };
        } else if (this.input.push) {
          t = { kind: 'toboggan', name: 'TOBOGGAN!!', pts: 600, dur: 0.46, sig: true };
        } else {
          const list = [
            { kind: 'barspin', name: 'BARSPIN', pts: 380, dur: 0.32 },
            { kind: 'xup', name: 'X-UP', pts: 360, dur: 0.34 },
            { kind: 'dblbar', name: 'DOUBLE BARSPIN!', pts: 660, dur: 0.42 },
          ];
          t = list[r.flipCycle % list.length];
          r.flipCycle++;
        }
      } else {
        if (this.input.back) {
          t = r.flipCycle % 2 === 0
            ? { kind: 'heelflip', name: 'HEELFLIP', pts: 420, dur: 0.34 }
            : { kind: 'laserflip', name: 'LASER FLIP!!', pts: 680, dur: 0.44 };
          r.flipCycle++;
        } else if (this.input.push) {
          t = r.flipCycle % 2 === 0
            ? { kind: 'hardflip', name: 'HARDFLIP!!', pts: 620, dur: 0.40 }
            : { kind: 'impossible', name: 'IMPOSSIBLE!!', pts: 720, dur: 0.44, sig: true };
          r.flipCycle++;
        } else {
          const list = [
            { kind: 'kickflip', name: 'KICKFLIP', pts: 380, dur: 0.32 },
            { kind: 'varial', name: 'VARIAL FLIP', pts: 480, dur: 0.36 },
            { kind: 'treflip', name: '360 TRE FLIP!', pts: 640, dur: 0.42 },
          ];
          t = list[r.flipCycle % list.length];
          r.flipCycle++;
        }
      }

      r.activeTrick = { kind: t.kind, name: t.name, elapsed: 0, duration: t.dur };
      r.vy = Math.max(r.vy, 1.3);
      this._addCombo(t.name, t.pts);
      this.audio.trick(r.comboMult);
      this.spawnSparks(r.x, r.y + 0.4, 0, t.sig ? ['#ffe066', '#48f0ff', '#ffffff'] : ['#48f0ff', '#ffffff'], t.sig ? 12 : 6, 0.85);
      if (t.sig) {
        this.slowMoTimer = 0.22;
        this._showCallout(t.name, 'gold');
      }
    }

    actionWhipTrick() {
      const r = this.rider;
      const ride = RIDES[this.rideIdx];
      if (r.mode === 'ground' && !ride.isBmx) {
        // OLLIOLLI 2 MANUAL / NOSE MANUAL toggle on ground!
        if (!r.manualMode) {
          r.manualMode = this.input.push ? 'nose' : 'manual';
          r.manualTickTimer = 0.22;
          this.audio.manual();
          this._addCombo(r.manualMode === 'nose' ? 'NOSE MANUAL!' : 'MANUAL!', 220);
        } else {
          r.manualMode = null;
          this._bankCombo('good');
        }
        return;
      }
      if (r.mode === 'grind') {
        const count = ride.isBmx ? 4 : 6;
        r.grindStyle = (r.grindStyle + 1) % count;
        r.grindSwitchHop = 0.16;
        const gStances = ride.isBmx
          ? ['DOUBLE PEG', 'FEEBLE GRIND', 'SMITH GRIND', 'ICEPICK WHEELIE!']
          : ['50-50 GRIND', 'BOARDSLIDE!', 'NOSEGRIND!', '5-0 GRIND!', 'CROOKED GRIND!', 'BLUNTSLIDE!!'];
        this._addCombo(`SWITCH → ${gStances[r.grindStyle]}`, 340);
        this.audio.trick(r.comboMult);
        this.spawnSparks(r.x, r.y + 0.06, 0, ['#ffe066', '#48f0ff', '#ffffff'], 9, 0.85);
        return;
      }
      if (r.mode !== 'air') return;
      if (r.activeTrick && r.activeTrick.elapsed < r.activeTrick.duration * 0.72) return;

      let t;
      if (ride.isBmx) {
        if (this.input.back) {
          t = { kind: 'superman', name: 'SUPERMAN!!', pts: 820, dur: 0.54, sig: true };
        } else if (this.input.push) {
          t = { kind: 'cancan', name: 'CAN-CAN!!', pts: 640, dur: 0.46, sig: true };
        } else {
          const list = [
            { kind: 'tailwhip', name: 'TAILWHIP', pts: 500, dur: 0.38 },
            { kind: 'tabletop', name: 'TABLETOP', pts: 420, dur: 0.36 },
            { kind: 'dblwhip', name: 'DOUBLE TAILWHIP!', pts: 840, dur: 0.48, sig: true },
          ];
          t = list[r.whipCycle % list.length];
          r.whipCycle++;
        }
      } else {
        if (this.input.back) {
          t = { kind: 'christair', name: 'CHRIST AIR!!', pts: 850, dur: 0.56, sig: true };
        } else if (this.input.push) {
          t = { kind: 'benihana', name: 'BENIHANA!!', pts: 740, dur: 0.50, sig: true };
        } else {
          const list = [
            { kind: 'indy', name: 'INDY GRAB', pts: 400, dur: 0.36 },
            { kind: 'shuvit', name: '360 SHUVIT', pts: 460, dur: 0.36 },
            { kind: 'melon', name: 'MELON GRAB!', pts: 480, dur: 0.38 },
          ];
          t = list[r.whipCycle % list.length];
          r.whipCycle++;
        }
      }

      r.activeTrick = { kind: t.kind, name: t.name, elapsed: 0, duration: t.dur };
      r.vy = Math.max(r.vy, 1.5);
      this._addCombo(t.name, t.pts);
      this.audio.trick(r.comboMult);
      this.spawnSparks(r.x, r.y + 0.4, 0, t.sig ? ['#ff6b8a', '#ffe066', '#ffffff'] : ['#ff7aa2', '#ffe066'], t.sig ? 14 : 7, 0.9);
      if (t.sig) {
        this.slowMoTimer = 0.24;
        this._showCallout(t.name, 'gold');
      }
    }

    // =========================================================================
    // Downhill Mega-Course Physics
    // =========================================================================
    _updatePlaying(dt) {
      const r = this.rider;
      const ride = RIDES[this.rideIdx];
      this.runStats.time += dt;
      if (r.grindCooldown > 0) r.grindCooldown -= dt;
      if (r.landTapTimer > 0) r.landTapTimer -= dt;

      // Subtle floating barge sway in the 22m Canal!
      if (this.course.barge) {
        this.course.barge.rotation.z = Math.sin(this.elapsed * 1.9) * 0.04;
        this.course.barge.position.y = -3.5 + Math.sin(this.elapsed * 2.4) * 0.08;
      }

      // Checkpoints
      for (let i = this.checkpointIdx + 1; i < this.course.checkpoints.length; i++) {
        if (r.x >= this.course.checkpoints[i].x) {
          this.checkpointIdx = i;
          this.audio.checkpoint();
          this._showCallout(`ZONE ${i + 1}: ${this.course.checkpoints[i].label}`, 'cyan');
        }
      }

      // Finish line!
      if (r.x >= this.course.FINISH_X && r.mode !== 'bail') {
        if (r.comboBase > 0) this._bankCombo('perfect');
        this.spawnSparks(r.x, r.y + 2.5, 0, ['#ffe066', '#48f0ff', '#ff5e78', '#ffffff'], 42, 1.8);
        this._finishRun();
        return;
      }

      if (r.mode === 'bail') {
        r.bailTimer -= dt;
        r.x += r.vx * dt;
        r.vx *= Math.pow(0.08, dt);
        const g = this.course.sampleGround(r.x);
        if (g.solid) r.y = Math.max(g.y, r.y + r.vy * dt);
        else r.y += r.vy * dt;
        r.vy -= 22 * dt;

        this.riderGroup.rotation.z += dt * 9.5;
        this.vehicleGroup.rotation.z -= dt * 11;
        this.vehicleGroup.position.x += dt * 1.4;

        if (r.bailTimer <= 0) this._resetRun(this.checkpointIdx);
        return;
      }

      if (r.mode === 'ground') {
        const prevG = this.course.sampleGround(r.x);
        const slopeAccel = prevG.solid ? -Math.sin(prevG.angle) * 17.5 : 0;
        let targetV = ride.baseCruise;
        let accelRate = 2.8;

        if (this.input.push) {
          targetV = ride.maxPushSpeed;
          accelRate = 6.6;
        } else if (this.input.back) {
          targetV = 7.8;
          accelRate = 5.5;
        }

        r.vx = lerp(r.vx, targetV, Math.min(1, dt * accelRate * 0.45)) + slopeAccel * dt;
        r.vx = clamp(r.vx, 7.2, ride.maxPushSpeed + 9.5);
        r.x += r.vx * dt;

        const curG = this.course.sampleGround(r.x);
        if (!curG.solid) {
          // Rolled cleanly off a kicker/rooftop/mega-kicker lip -> AUTOMATIC BIG AIR LAUNCH!
          r.mode = 'air';
          const launchSlope = prevG.solid ? prevG.dydx : 0;
          const isMega = prevG.solid && prevG.kind === 'mega_kicker';
          r.vy = isMega
            ? Math.max(15.2, launchSlope * r.vx * 1.12)
            : Math.max(2.6, launchSlope * r.vx * 1.16);
          if (isMega) {
            r.vx = Math.max(r.vx, 22.0);
            this._showCallout('22m MEGA LAUNCH!!', 'gold');
          }
          r.airTime = 0;
          r.flipAccum = 0;
          r.activeTrick = null;
          r.olliePopTimer = 0.34;
          r.cogVelY = +2.4;
          if (launchSlope > 0.24) {
            this.audio.pop(ride.isBmx, true);
            this._addCombo(isMega ? 'CANAL MEGA LAUNCH!' : 'RAMP LAUNCH', isMega ? 600 : 260);
          }
          this._updateDynamicButtonLabels();
        } else if (prevG.solid && (prevG.kind === 'kicker' || prevG.kind === 'mega_kicker') && curG.kind !== prevG.kind) {
          r.mode = 'air';
          r.vy = Math.max(6.2, prevG.dydx * r.vx * 1.15);
          r.airTime = 0;
          r.flipAccum = 0;
          r.activeTrick = null;
          r.olliePopTimer = 0.34;
          this.audio.pop(ride.isBmx, true);
          this._addCombo('KICKER AIR', 260);
          this._updateDynamicButtonLabels();
        } else {
          r.y = curG.y;
          r.vy = 0;
          r.pitch = lerp(r.pitch, curG.angle, Math.min(1, dt * 15));
          // Manual combo tick on ground!
          if (r.manualMode && !ride.isBmx) {
            r.manualTickTimer -= dt;
            if (r.manualTickTimer <= 0) {
              r.manualTickTimer = 0.22;
              r.comboBase += 55;
              this._updateComboHUD();
            }
          }
        }

        if (this.veh.bmxFramePivot) this.veh.bmxFramePivot.rotation.y = 0;
        if (this.veh.bmxForkPivot) this.veh.bmxForkPivot.rotation.y = 0;
      } else if (r.mode === 'air') {
        r.airTime += dt;
        r.vy -= 21.0 * dt;
        r.x += r.vx * dt;
        r.y += r.vy * dt;

        // Backflip / Frontflip Pitch Rotation (softened briefly during signature poses so holding ◀/▶ doesn't flip you upside-down!)
        const isSigPose = r.activeTrick && ['superman', 'christair', 'benihana', 'nohander', 'toboggan', 'cancan'].includes(r.activeTrick.kind);
        const flipSpeed = isSigPose ? 1.8 : 5.5;
        if (this.input.back) {
          const dPitch = flipSpeed * dt;
          r.pitch = wrapAngle(r.pitch + dPitch);
          r.flipAccum += dPitch;
          if (r.flipAccum >= 5.3) {
            r.flipAccum -= Math.PI * 2;
            this._addCombo('BACKFLIP!!', 680);
            this.audio.flipComplete();
            this.spawnSparks(r.x, r.y + 0.5, 0, ['#ffe066', '#ff5e78', '#ffffff'], 14, 1.05);
          }
        } else if (this.input.push) {
          const dPitch = -flipSpeed * dt;
          r.pitch = wrapAngle(r.pitch + dPitch);
          r.flipAccum += dPitch;
          if (r.flipAccum <= -5.3) {
            r.flipAccum += Math.PI * 2;
            this._addCombo('FRONTFLIP!!', 720);
            this.audio.flipComplete();
            this.spawnSparks(r.x, r.y + 0.5, 0, ['#48f0ff', '#ffe066', '#ffffff'], 14, 1.05);
          }
        } else {
          const aheadG = this.course.sampleGround(r.x + 2.2);
          const gentleTarget = aheadG.solid ? aheadG.angle : -0.12;
          const diff = wrapAngle(gentleTarget - r.pitch);
          if (Math.abs(diff) < 1.15) {
            r.pitch = wrapAngle(r.pitch + diff * Math.min(1, dt * 1.45));
          }
        }

        this._animateAirTrick(dt);

        // Generous magnetic auto-snap onto Grind Rails (including Hanging Crane Beam & High Sky-Rail!)
        if (r.vy <= 2.8 && r.grindCooldown <= 0) {
          for (let i = 0; i < this.course.rails.length; i++) {
            const rail = this.course.rails[i];
            if (r.x >= rail.x0 - 0.5 && r.x <= rail.x1 - 0.3) {
              const t = clamp((r.x - rail.x0) / (rail.x1 - rail.x0), 0, 1);
              const railY = lerp(rail.y0, rail.y1, t);
              const snapTol = rail.hanging ? 1.45 : 1.05;
              if (Math.abs(r.y - railY) < snapTol) {
                r.mode = 'grind';
                r.grindRail = rail;
                r.y = railY;
                r.vy = 0;
                r.activeTrick = null;
                r.grindTickTimer = 0.16;
                r.grindStyle = (r.grindStyle + 1) % (ride.isBmx ? 4 : 6);
                r.vx = Math.max(r.vx, 13.5);
                r.cogVelY = -3.4; // Weight compression onto rail!
                const gStances = ride.isBmx
                  ? ['DOUBLE PEG GRIND', 'FEEBLE GRIND', 'SMITH GRIND', 'ICEPICK GRIND!']
                  : ['50-50 GRIND', 'BOARDSLIDE!', 'NOSEGRIND!', '5-0 GRIND!', 'CROOKED GRIND!', 'BLUNTSLIDE!!'];
                this._addCombo(`${rail.hanging ? 'SKY-BEAM ' : ''}${gStances[r.grindStyle]}`, rail.hanging ? 550 : 380);
                this.audio.grindSnap();
                this.spawnSparks(r.x, r.y, 0, ['#ffe066', '#ff8c38', '#ffffff'], 14, 1.05);
                this._updateDynamicButtonLabels();
                break;
              }
            }
          }
        }

        // Ground Touchdown or Chasm Fall!
        if (r.mode === 'air') {
          const g = this.course.sampleGround(r.x);
          if (g.solid && r.y <= g.y && r.vy <= 1.2) {
            const impactVel = Math.abs(r.vy);
            r.y = g.y;
            r.vy = 0;
            const pitchDiff = Math.abs(wrapAngle(r.pitch - g.angle));
            const midTrickCrash = r.activeTrick && (r.activeTrick.elapsed / r.activeTrick.duration) < 0.54;

            if (midTrickCrash || pitchDiff > 1.2) {
              this._triggerBail(midTrickCrash ? 'TRICK BAIL!!' : 'HEADPLANT BAIL!!');
            } else {
              r.mode = 'ground';
              r.pitch = g.angle;
              r.activeTrick = null;
              // Real weight-absorbing spring landing compression scaled by impact height!!
              r.cogVelY = -clamp(impactVel * 0.42, 2.2, 6.2);
              if (this.veh.bmxFramePivot) this.veh.bmxFramePivot.rotation.y = 0;
              if (this.veh.bmxForkPivot) this.veh.bmxForkPivot.rotation.y = 0;
              if (this.veh.deckPivot) {
                this.veh.deckPivot.rotation.set(0, 0, 0);
                this.veh.deckPivot.position.set(0, 0.12, 0);
              }
              this.vehicleGroup.rotation.set(0, 0, 0);

              const grade = (pitchDiff <= 0.44 || (r.landTapTimer > 0 && pitchDiff <= 0.68))
                ? 'perfect'
                : pitchDiff <= 0.88 ? 'good' : 'sketchy';

              // OLLIOLLI 2 MANUAL CHAINING: Holding ◀ or ▶ on Skate landing chains straight into Manual!
              if (!ride.isBmx && r.comboBase > 0 && (this.input.back || this.input.push)) {
                r.manualMode = this.input.push ? 'nose' : 'manual';
                r.manualTickTimer = 0.22;
                if (grade === 'perfect') {
                  this.runStats.perfects++;
                  r.vx = Math.min(ride.maxPushSpeed + 7, r.vx + 3.2);
                  this._spawnLandRing(r.x, r.y, 0xffe066, 1.85);
                  this._addCombo(r.manualMode === 'nose' ? 'PERFECT NOSE MANUAL!!' : 'PERFECT MANUAL!!', 340);
                  this.audio.land('perfect', 0);
                  this._showCallout('PERFECT MANUAL!!', 'gold');
                } else {
                  this._addCombo(r.manualMode === 'nose' ? 'NOSE MANUAL!' : 'MANUAL!', 220);
                  this.audio.manual();
                }
              } else {
                r.manualMode = null;
                this._bankCombo(grade);
              }
              this._updateDynamicButtonLabels();
            }
          } else {
            const refY = this.course.sampleRefY(r.x);
            if (r.y < refY - 7.5) {
              this._triggerBail('GAP MISS!!');
            }
          }
        }
      } else if (r.mode === 'grind') {
        const rail = r.grindRail;
        const dx = rail.x1 - rail.x0;
        const dy = rail.y1 - rail.y0;
        const railAng = Math.atan2(dy, dx);
        r.vx = clamp(r.vx + (-Math.sin(railAng) * 10.5) * dt, 13.0, 26.0);
        r.x += r.vx * dt;

        const t = (r.x - rail.x0) / dx;
        r.y = lerp(rail.y0, rail.y1, clamp(t, 0, 1));
        r.pitch = railAng;

        this.audio.grindTick();
        if (Math.random() < 0.82) {
          this.spawnSparks(r.x, r.y + 0.04, 0, ['#ffe066', '#ff8c38', '#ffffff'], 2, 0.95);
        }

        r.grindTickTimer -= dt;
        if (r.grindTickTimer <= 0) {
          r.grindTickTimer = 0.15;
          r.comboBase += 75;
          this._updateComboHUD();
        }

        if (t >= 1.0) {
          r.mode = 'air';
          r.grindRail = null;
          r.grindCooldown = 0.25;
          r.vy = 4.6;
          r.airTime = 0;
          this._updateDynamicButtonLabels();
        }
      }

      // Knockable street cones
      for (let i = 0; i < this.course.cones.length; i++) {
        const c = this.course.cones[i];
        if (!c.knocked && Math.abs(r.x - c.x) < 0.85 && Math.abs(r.y - c.y) < 0.9) {
          c.knocked = true;
          c.vx = r.vx * 1.1;
          c.vy = 6.2;
          c.vz = randRange(-2.5, 2.5);
          this._addCombo('CONE SMASH', 150);
          this.spawnSparks(c.x, c.y + 0.25, 0.2, c.debrisColors, 7, 0.9);
        } else if (c.knocked) {
          c.vy -= 18 * dt;
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.z += c.vz * dt;
          c.mesh.position.set(c.x, c.y, c.z);
          c.mesh.rotation.z -= dt * 9;
          c.mesh.rotation.x += dt * 5;
        }
      }

      this.playerRoot.position.set(r.x, r.y, 0);
      this.pitchGroup.rotation.set(0, 0, r.pitch);
      this._updateArticulatedPose(dt);

      const gUnder = this.course.sampleGround(r.x);
      if (gUnder.solid) {
        const alt = Math.max(0, r.y - gUnder.y);
        this.dropShadow.visible = true;
        this.dropShadow.position.set(r.x, gUnder.y + 0.05, 0);
        this.dropShadow.scale.setScalar(clamp(1 - alt * 0.08, 0.28, 1.05));

        // OlliOlli2 Shrinking Landing Timing Ring on ground when descending!
        if (r.mode === 'air' && r.vy < -0.6 && alt < 4.5 && alt > 0.12) {
          this.timingRing.visible = true;
          this.timingRing.position.set(r.x, gUnder.y + 0.06, 0);
          const ringScale = clamp(0.85 + alt * 0.42, 0.85, 2.7);
          this.timingRing.scale.setScalar(ringScale);
          const inPerfectZone = alt < 1.35;
          this.timingRingMat.color.setHex(inPerfectZone ? 0xffe066 : 0x48f0ff);
          this.timingRingMat.opacity = inPerfectZone ? 0.92 : 0.48;
        } else {
          this.timingRing.visible = false;
        }
      } else {
        this.dropShadow.visible = false;
        this.timingRing.visible = false;
      }

      if (r.mode === 'air' && r.airTime > 0.14) {
        const ahead = this.course.sampleGround(r.x + 1.6);
        const refAng = ahead.solid ? ahead.angle : -0.1;
        const diff = Math.abs(wrapAngle(r.pitch - refAng));
        this.alignMat.opacity = 0.58;
        this.alignMat.color.setHex(diff <= 0.44 ? 0xffe066 : diff <= 0.88 ? 0x48f0ff : 0xff4e50);
      } else {
        this.alignMat.opacity = 0;
      }

      this._updateHUD();
    }

    _animateAirTrick(dt) {
      const r = this.rider;
      const t = r.activeTrick;
      if (!t) return;

      t.elapsed += dt;
      const p = clamp(t.elapsed / t.duration, 0, 1);
      const env = Math.sin(p * Math.PI);
      const tau = Math.PI * 2;

      if (this.veh.bmxFramePivot) this.veh.bmxFramePivot.rotation.set(0, 0, 0);
      if (this.veh.bmxForkPivot) this.veh.bmxForkPivot.rotation.set(0, 0, 0);
      if (this.veh.deckPivot) {
        this.veh.deckPivot.rotation.set(0, 0, 0);
        this.veh.deckPivot.position.set(0, 0.12, 0);
      }
      this.vehicleGroup.rotation.set(0, 0, 0);

      switch (t.kind) {
        // --- BMX TRICKS ---
        case 'barspin':
          if (this.veh.bmxForkPivot) this.veh.bmxForkPivot.rotation.y = p * tau;
          break;
        case 'dblbar':
          if (this.veh.bmxForkPivot) this.veh.bmxForkPivot.rotation.y = p * tau * 2;
          break;
        case 'xup':
          if (this.veh.bmxForkPivot) this.veh.bmxForkPivot.rotation.y = env * Math.PI;
          break;
        case 'tailwhip':
          if (this.veh.bmxFramePivot) this.veh.bmxFramePivot.rotation.y = p * tau;
          break;
        case 'dblwhip':
          if (this.veh.bmxFramePivot) this.veh.bmxFramePivot.rotation.y = p * tau * 2;
          break;
        case 'tabletop':
          this.vehicleGroup.rotation.x = env * 1.25;
          break;
        case 'toboggan':
          if (this.veh.bmxForkPivot) this.veh.bmxForkPivot.rotation.y = env * (Math.PI * 0.48);
          this.vehicleGroup.rotation.z = -env * 0.42;
          break;
        case 'cancan':
          this.vehicleGroup.rotation.x = env * 0.35;
          break;
        case 'superman':
        case 'nohander':
          // Driven primarily by full-body IK silhouette!
          break;

        // --- SKATEBOARD TRICKS ---
        case 'kickflip':
          if (this.veh.deckPivot) {
            this.veh.deckPivot.position.y = 0.12 + env * 0.11;
            this.veh.deckPivot.rotation.x = p * tau;
          }
          break;
        case 'heelflip':
          if (this.veh.deckPivot) {
            this.veh.deckPivot.position.y = 0.12 + env * 0.11;
            this.veh.deckPivot.rotation.x = -p * tau;
          }
          break;
        case 'shuvit':
          if (this.veh.deckPivot) {
            this.veh.deckPivot.position.y = 0.12 + env * 0.10;
            this.veh.deckPivot.rotation.y = p * tau;
          }
          break;
        case 'varial':
          if (this.veh.deckPivot) {
            this.veh.deckPivot.position.y = 0.12 + env * 0.12;
            this.veh.deckPivot.rotation.y = p * Math.PI;
            this.veh.deckPivot.rotation.x = p * tau;
          }
          break;
        case 'treflip':
          if (this.veh.deckPivot) {
            this.veh.deckPivot.position.y = 0.12 + env * 0.14;
            this.veh.deckPivot.rotation.y = p * tau;
            this.veh.deckPivot.rotation.x = p * tau;
          }
          break;
        case 'laserflip':
          if (this.veh.deckPivot) {
            this.veh.deckPivot.position.y = 0.12 + env * 0.14;
            this.veh.deckPivot.rotation.y = -p * tau;
            this.veh.deckPivot.rotation.x = -p * tau;
          }
          break;
        case 'hardflip':
          if (this.veh.deckPivot) {
            this.veh.deckPivot.rotation.z = env * 1.15;
            this.veh.deckPivot.rotation.x = p * tau;
            this.veh.deckPivot.rotation.y = p * Math.PI;
          }
          break;
        case 'impossible':
          if (this.veh.deckPivot) {
            // Board wraps vertically 360° around the back foot!
            this.veh.deckPivot.rotation.z = -p * tau;
          }
          break;
        case 'indy':
          if (this.veh.deckPivot) this.veh.deckPivot.rotation.x = env * 0.55;
          break;
        case 'melon':
          if (this.veh.deckPivot) {
            this.veh.deckPivot.rotation.x = -env * 0.65;
            this.veh.deckPivot.rotation.y = env * 0.45;
          }
          break;
        case 'benihana':
          if (this.veh.deckPivot) {
            this.veh.deckPivot.rotation.z = env * 0.35;
            this.veh.deckPivot.rotation.x = env * 0.3;
          }
          break;
        case 'christair':
          // Skater literally holds the board OUT IN THEIR EXTENDED HAND!!
          if (this.veh.deckPivot) {
            this.veh.deckPivot.position.set(lerp(0, 0.38, env), lerp(0.12, 1.55, env), lerp(0, 0.56, env));
            this.veh.deckPivot.rotation.x = env * 1.35;
            this.veh.deckPivot.rotation.z = env * 0.6;
          }
          break;
      }

      if (t.elapsed >= t.duration) {
        r.activeTrick = null;
        this.vehicleGroup.rotation.set(0, 0, 0);
        if (this.veh.deckPivot) this.veh.deckPivot.position.set(0, 0.12, 0);
        // Crisp sneaker-on-griptape catch stomp at the end of every skate flip!
        if (!RIDES[this.rideIdx].isBmx) {
          this.audio.catchStomp();
          r.cogVelY = -1.6;
        }
      }
    }

    _updateVisualFX(dt) {
      for (let i = this.landRings.length - 1; i >= 0; i--) {
        const rg = this.landRings[i];
        rg.life -= dt;
        const t = Math.max(0, rg.life / rg.maxLife);
        rg.mat.opacity = t * 0.88;
        rg.mesh.scale.setScalar(1 + (1 - t) * 1.3);
        if (rg.life <= 0) {
          this.scene.remove(rg.mesh);
          rg.mesh.geometry.dispose();
          rg.mat.dispose();
          this.landRings.splice(i, 1);
        }
      }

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

      const atm = ATMOSPHERES[this.atmIdx];
      this.dirLight.position.set(r.x + atm.dirOffset[0], r.y + atm.dirOffset[1], atm.dirOffset[2]);
      this.dirLight.target.position.set(r.x + 2, r.y, 0);

      if (this.freezePhotoMode && this.state === 'playing') {
        // Clean magazine-cover orbit on the open viewer (+Z) side so geometry never occludes the pose!
        const isPortrait = window.innerWidth < window.innerHeight;
        this.freezeOrbit += dt * 0.55;
        const rad = isPortrait ? 6.4 : 7.6;
        const ang = Math.sin(this.freezeOrbit) * 0.45;
        this.camera.position.set(
          r.x + Math.sin(ang) * rad,
          r.y + 2.3,
          Math.cos(ang) * rad
        );
        this.camera.lookAt(r.x, r.y + 0.85, 0);
        return;
      }

      const aspect = window.innerWidth / Math.max(1, window.innerHeight);
      const isPortrait = aspect < 0.85;

      if (this.state === 'title') {
        // Frame our full-body streetwear Skater / BMX squarely in the open center window!
        const sway = Math.sin(this.elapsed * 0.5) * 0.85;
        this.camera.position.set(r.x + (isPortrait ? 1.65 : 2.0) + sway, r.y + 2.1, isPortrait ? 9.4 : 8.8);
        this.camera.lookAt(r.x + 0.1, r.y + (isPortrait ? 0.88 : 0.72), 0);
        return;
      }

      // Dynamic MEGA-AIR zoom-out + Frustum-Locked Portrait & Landscape Framing!
      const refY = this.course.sampleRefY(r.x);
      const alt = Math.max(0, r.y - refY);
      const desiredZoom = r.mode === 'air' ? clamp(alt * 0.36 + 0.4, 0, 3.2) : 0;
      this.airZoom = lerp(this.airZoom, desiredZoom, Math.min(1, dt * 4.5));

      const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
      const speedFrac = clamp((r.vx - 8) / 22, 0, 1);

      let camZ;
      let desiredLeadX;
      let targetY;
      let camLagX;
      let camUpY;

      if (isPortrait) {
        // Solve exact Z distance from narrow portrait aspect so we get generous trail preview
        // AND strictly lock skater around 30%-35% from the left edge (never clipped off-screen!)
        const desiredHalfW = 4.7 + this.airZoom * 1.15;
        camZ = clamp(desiredHalfW / (tanHalfFov * Math.max(0.36, aspect)), 17.5, 36.0);
        const actualHalfH = camZ * tanHalfFov;
        const actualHalfW = actualHalfH * aspect;
        desiredLeadX = actualHalfW * (0.28 + speedFrac * 0.10);
        // Place skater cleanly in upper-middle open window (~42% from top) ABOVE combo box & thumb rings!
        targetY = r.y - actualHalfH * 0.085 - this.airZoom * 0.25;
        camLagX = 1.6;
        camUpY = 4.1 + this.airZoom * 1.35;
      } else {
        camZ = 13.5 + this.airZoom * 4.6;
        const actualHalfH = camZ * tanHalfFov;
        const actualHalfW = actualHalfH * aspect;
        desiredLeadX = actualHalfW * (0.36 + speedFrac * 0.10);
        targetY = r.y + 0.65 - this.airZoom * 0.45;
        camLagX = 2.6;
        camUpY = 3.7 + this.airZoom * 1.6;
      }

      // Lerp ONLY the horizontal lead offset (never lag behind r.x!) -> 0 velocity drift!
      this.camLeadX = lerp(this.camLeadX, desiredLeadX, Math.min(1, dt * 5.5));
      this.camTarget.x = r.x + this.camLeadX;
      this.camTarget.y = lerp(this.camTarget.y, targetY, Math.min(1, dt * 7.5));

      const sx = (Math.random() - 0.5) * this.shakeMag;
      const sy = (Math.random() - 0.5) * this.shakeMag;

      this.camera.position.set(
        this.camTarget.x - camLagX + sx,
        this.camTarget.y + camUpY + sy,
        camZ
      );
      this.camera.lookAt(this.camTarget.x, this.camTarget.y, 0);
    }

    _showCallout(text, tone) {
      const el = this.ui.callout;
      el.textContent = text;
      el.className = 'callout show ' + (tone || 'gold');
      clearTimeout(this._calloutTimer);
      this._calloutTimer = setTimeout(() => el.classList.remove('show'), 950);
    }

    _updateComboHUD() {
      const r = this.rider;
      if (r.comboBase > 0) {
        this.ui.comboBox.classList.remove('hidden');
        this.ui.comboCalc.textContent = `${r.comboBase.toLocaleString()} × ${r.comboMult}`;
        this.ui.comboList.textContent = r.comboTricks.join('  +  ');
      } else {
        this.ui.comboBox.classList.add('hidden');
      }
    }

    _updateHUD() {
      const r = this.rider;
      this.ui.scoreText.textContent = this.runStats.score.toLocaleString();
      this.ui.speedText.textContent = `${Math.round(r.vx * 3.4)} km/h`;
      const pct = clamp((r.x / this.course.FINISH_X) * 100, 0, 100);
      this.ui.progressFill.style.width = `${pct.toFixed(1)}%`;
      this.ui.distText.textContent = `${Math.max(0, Math.round(r.x))}m / ${this.course.FINISH_X}m`;

      // Refresh right-hand landing pulse while airborne
      if (r.mode === 'air') this._updateDynamicButtonLabels();

      // First-run contextual smartphone coach hint (auto-vanishes once learned!)
      if (this.ui.coachTip) {
        let tip = '';
        if (r.x < 130) {
          if (!this.coach.jumped && r.mode === 'ground') {
            tip = '左長押しで加速 ／ 右タップで大ジャンプ！';
          } else if (r.mode === 'air' && !this.coach.tricked) {
            tip = '右画面を 上下左右フリック で必殺トリック！';
          } else if (r.mode === 'air' && r.vy < -0.8 && !this.coach.perfected) {
            tip = '着地リングが光ったら 右タップ で PERFECT!!';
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

    _finishRun() {
      this.state = 'finished';
      this.audio.finish();
      this._haptic([25, 40, 35]);
      this.ui.btnPhoto.classList.add('hidden');
      const s = this.runStats;
      const isNewBest = this._saveBest(s.score, s.bestCombo);
      const stars = s.score >= 30000 ? '★★★' : s.score >= 15000 ? '★★☆' : '★☆☆';
      const rank = s.score >= 30000 ? 'SKYLINE LEGEND!'
        : s.score >= 15000 ? 'STREET PRO!'
        : 'TRAIL CLEARED!';

      this.ui.resultStars.textContent = stars;
      this.ui.resultNewBest.classList.toggle('hidden', !isNewBest);
      this.ui.resultTitle.textContent = rank;
      this.ui.resultStats.innerHTML = `
        <div><span>トータルスコア</span><strong>${s.score.toLocaleString()}</strong></div>
        <div><span>ベストコンボ</span><strong>${s.bestCombo.toLocaleString()}</strong></div>
        <div><span>PERFECT着地</span><strong>${s.perfects} 回</strong></div>
        <div><span>クリアタイム</span><strong>${s.time.toFixed(1)} 秒</strong></div>
      `;
      this.ui.resultScreen.classList.remove('hidden');
    }

    _loop(ts) {
      requestAnimationFrame((n) => this._loop(n));
      const rawDt = Math.min(0.05, (ts - this.lastFrameTs) / 1000);
      this.lastFrameTs = ts;
      this._renderGestureCanvas(rawDt);

      if (this.paused) {
        this.renderer.render(this.scene, this.camera);
        return;
      }
      this.elapsed += rawDt;

      if (this.freezePhotoMode && this.state === 'playing') {
        // Frozen in time! Only glide the photo camera around the rider!
        this._updateCamera(rawDt);
        this.renderer.render(this.scene, this.camera);
        return;
      }

      let simDt = rawDt;
      if (this.slowMoTimer > 0) {
        this.slowMoTimer -= rawDt;
        simDt = rawDt * 0.42; // Crisp signature-trick cinematic micro slow-mo!
      }

      if (this.state === 'playing') {
        this._updatePlaying(simDt);
      } else if (this.state === 'title') {
        // Alternate between crisp sideways OlliOlli2 cruising stance and heavy push/pedal!
        const showPush = (Math.floor(this.elapsed / 2.2) % 2) === 0;
        this.input.push = showPush;
        this.rider.vx = showPush ? 12.0 : 14.5;
        this._updateArticulatedPose(rawDt);
        this.input.push = false;
      }

      this._updateVisualFX(this.state === 'playing' ? simDt : rawDt);
      this._updateCamera(rawDt);
      this.renderer.render(this.scene, this.camera);
    }
  }

  function bootTrailGame() {
    if (window.__trailGame || !window.THREE) return;
    const err = document.getElementById('load-error');
    if (err) err.classList.add('hidden');
    window.__trailGame = new UrbanVoxelTrailGame();
  }
  window.__bootTrailGame = bootTrailGame;

  window.addEventListener('DOMContentLoaded', () => {
    if (window.THREE) {
      bootTrailGame();
    } else {
      setTimeout(() => {
        if (!window.__trailGame && !window.THREE) {
          const err = document.getElementById('load-error');
          if (err) err.classList.remove('hidden');
        }
      }, 3500);
    }
  });
})();
