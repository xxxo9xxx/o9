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

  // =========================================================================
  // Main Urban Voxel Trail Game
  // =========================================================================
  class UrbanVoxelTrailGame {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.audio = new window.TrailAudio();

      this.atmIdx = 0;
      this.rideIdx = 1; // Showcase Skateboard weight-transfer by default (BMX 1 tap away!)
      this.pixelMode = false;
      this.freezePhotoMode = false;
      this.freezeOrbit = 0;
      this.state = 'title'; // 'title' | 'playing' | 'finished'

      this.elapsed = 0;
      this.lastFrameTs = performance.now();
      this.shakeMag = 0;
      this.airZoom = 0;
      this.slowMoTimer = 0;

      this.input = { back: false, push: false };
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
      this.camera.aspect = w / h;
      this.camera.fov = w < h ? 45 : 33;
      this.camera.updateProjectionMatrix();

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

      this.L_THIGH = 7.2 * VS;
      this.L_SHIN  = 8.2 * VS;
      this.L_UARM  = 5.4 * VS;
      this.L_FARM  = 5.4 * VS;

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
      this.skel.headPivot.position.set(0.01, 10.2 * VS, 0);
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
        // SKATEBOARD: TRUE OLLIOLLI2 SIDEWAYS A-FRAME STANCE!
        // Index 0 = Back/Tail Leg (-X), Index 1 = Front/Nose Leg (+X) -> crisp athletic triangle silhouette!
        [{ xOff: -0.115, zOff: 0.02 }, { xOff: 0.115, zOff: -0.02 }].forEach((cfg) => {
          const thighPivot = new THREE.Group();
          thighPivot.position.set(cfg.xOff, 0.02, cfg.zOff);
          thighPivot.add(this.assets.createMeshGroup('skate_thigh'));

          const shinPivot = new THREE.Group();
          shinPivot.position.set(0, -this.L_THIGH, 0);
          shinPivot.add(this.assets.createMeshGroup('skate_shin'));
          thighPivot.add(shinPivot);

          this.skel.hips.add(thighPivot);
          this.skel.legs.push({ thighPivot, shinPivot, xOff: cfg.xOff, zOff: cfg.zOff });
        });

        // Broad sideways shoulders along X (index 0 = trailing back arm -X, index 1 = leading front arm +X)
        [{ xOff: -0.195, zOff: -0.02 }, { xOff: 0.195, zOff: 0.02 }].forEach((cfg) => {
          const upperPivot = new THREE.Group();
          upperPivot.position.set(cfg.xOff, 9.0 * VS, cfg.zOff);
          upperPivot.add(this.assets.createMeshGroup('skate_upper_arm'));

          const forePivot = new THREE.Group();
          forePivot.position.set(0, -this.L_UARM, 0);
          forePivot.add(this.assets.createMeshGroup('skate_fore_arm'));
          upperPivot.add(forePivot);

          this.skel.torsoPivot.add(upperPivot);
          this.skel.arms.push({ upperPivot, forePivot, xOff: cfg.xOff, zOff: cfg.zOff });
        });

        // 3-Segment Wind-Fluttering Street Scarf trailing behind the skater's collar!
        let parentNode = this.skel.torsoPivot;
        for (let s = 0; s < 3; s++) {
          const segPivot = new THREE.Group();
          if (s === 0) segPivot.position.set(-0.08, 9.6 * VS, -0.07);
          else segPivot.position.set(-4.3 * VS, 0, 0);
          const segMesh = this.assets.createMeshGroup('skate_scarf', { castShadow: false });
          segMesh.scale.set(1, 1 - s * 0.12, 1 - s * 0.12);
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

      document.querySelectorAll('.ride-choice').forEach((el, i) => {
        el.classList.toggle('active', i === this.rideIdx);
      });
      const rBtn = document.getElementById('btn-ride');
      if (rBtn) rBtn.textContent = `${ride.label} [R]`;

      this._updateDynamicButtonLabels();
    }

    // Dynamic Context-Aware Trick Button Labels (reveals Signature Tricks when holding ◀ / ▶!)
    _updateDynamicButtonLabels() {
      const isBmx = RIDES[this.rideIdx].isBmx;
      const inAir = this.rider && this.rider.mode === 'air';
      const fBtn = document.getElementById('btn-flip');
      const wBtn = document.getElementById('btn-whip');
      const pBtn = document.getElementById('btn-push');
      if (!fBtn || !wBtn || !pBtn) return;

      pBtn.innerHTML = isBmx ? '<strong>▶ PEDAL</strong><small>立ち漕ぎ / 前傾</small>' : '<strong>▶ PUSH</strong><small>プッシュ / 前傾</small>';

      if (isBmx) {
        if (inAir && this.input.back) {
          fBtn.innerHTML = '<strong>NO-HANDER!</strong><small>◀ + J</small>';
          wBtn.innerHTML = '<strong>SUPERMAN!!</strong><small>◀ + K</small>';
        } else if (inAir && this.input.push) {
          fBtn.innerHTML = '<strong>TOBOGGAN!</strong><small>▶ + J</small>';
          wBtn.innerHTML = '<strong>CAN-CAN!</strong><small>▶ + K</small>';
        } else {
          fBtn.innerHTML = '<strong>BARSPIN</strong><small>[J] ◀▶で変化</small>';
          wBtn.innerHTML = '<strong>TAILWHIP</strong><small>[K] ◀▶で変化</small>';
        }
      } else {
        const onRail = this.rider && this.rider.mode === 'grind';
        const onGround = this.rider && this.rider.mode === 'ground';
        if (onRail) {
          fBtn.innerHTML = '<strong>GRIND SWITCH!</strong><small>[J] 技切替</small>';
          wBtn.innerHTML = '<strong>GRIND SWITCH!</strong><small>[K] 技切替</small>';
        } else if (onGround) {
          fBtn.innerHTML = '<strong>180° REVERT!</strong><small>[J] リバート</small>';
          wBtn.innerHTML = '<strong>MANUAL!</strong><small>[K] マニュアル</small>';
        } else if (inAir && this.input.back) {
          fBtn.innerHTML = '<strong>HEELFLIP!</strong><small>◀ + J</small>';
          wBtn.innerHTML = '<strong>CHRIST AIR!!</strong><small>◀ + K</small>';
        } else if (inAir && this.input.push) {
          fBtn.innerHTML = '<strong>HARDFLIP!</strong><small>▶ + J</small>';
          wBtn.innerHTML = '<strong>BENIHANA!!</strong><small>▶ + K</small>';
        } else {
          fBtn.innerHTML = '<strong>KICKFLIP</strong><small>[J] ◀▶で変化</small>';
          wBtn.innerHTML = '<strong>INDY / SHUV</strong><small>[K] ◀▶で変化</small>';
        }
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
      this.playerRoot.position.set(this.rider.x, this.rider.y, 0);
      this.pitchGroup.rotation.set(0, 0, this.rider.pitch);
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
        this.skel.headPivot.rotation.y = -torsoTwistY * 0.6;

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
        // SKATEBOARD: TRUE OLLIOLLI 2 SIDEWAYS A-FRAME STANCE, PUSH, BONE-OUT OLLIE,
        // MANUAL / NOSE MANUAL, 180 REVERT, 6-STANCE GRINDS & WIND-FLUTTERING SCARF!
        // =================================================================
        if (r.revertTimer > 0) {
          r.revertTimer = Math.max(0, r.revertTimer - dt);
          const rp = 1 - r.revertTimer / 0.26;
          // Snappy 180° revert ground spin with urethane slide sparks!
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

        if (r.grindSwitchHop > 0) {
          r.grindSwitchHop = Math.max(0, r.grindSwitchHop - dt);
        }
        const hopLift = r.grindSwitchHop > 0 ? Math.sin((r.grindSwitchHop / 0.16) * Math.PI) * 0.28 : 0;
        this.riderGroup.position.y = hopLift;
        this.vehicleGroup.position.y = hopLift;

        const isManual = r.mode === 'ground' && !!r.manualMode;
        const isPushing = r.mode === 'ground' && !isManual && (this.input.push || r.vx < 11.4) && !this.input.back;
        if (isPushing) {
          r.pushPhase += (5.8 + r.vx * 0.14) * dt;
          const curCycle = Math.floor(r.pushPhase / (Math.PI * 2));
          const inCycle = r.pushPhase % (Math.PI * 2);
          if (inCycle > 0.5 && inCycle < 1.35 && r.lastPushStep !== curCycle) {
            r.lastPushStep = curCycle;
            if (this.state === 'playing') {
              this.audio.pushStep(false);
              this.spawnSparks(r.x - 0.28, r.y + 0.05, 0.26, ['#e8ecf5', '#ffd15c'], 5, 0.65);
            }
          }
        } else {
          r.pushPhase = 0;
          r.lastPushStep = -1;
        }

        // Authentic OlliOlli2 4-Stage Ollie curve:
        // Stage 1 (0..0.10s): Back foot snaps tail DOWN -> nose rockets UP (+0.58 rad!)
        // Stage 2 (0.10..0.36s): Front leg bones-out nose forward-down (-0.16 rad!) while back knee tucks super high!
        const popSnap = (r.mode === 'air' && r.olliePopTimer > 0.25) ? (r.olliePopTimer - 0.25) / 0.11 : 0;
        const boneOut = (r.mode === 'air' && !trk && r.olliePopTimer <= 0.25 && r.airTime > 0.10)
          ? clamp((r.airTime - 0.10) * 3.5, 0, 1) * clamp(1 - Math.max(0, -r.vy - 4) * 0.12, 0.2, 1)
          : 0;

        // Board pitch & deck positioning (Ollie pop, Bone-Out, Manual, 6-Stance Grinds!)
        if (this.veh.deckPivot && !trk) {
          this.veh.deckPivot.position.set(0, 0.12, 0);
          if (r.mode === 'air') {
            const targetZ = popSnap > 0 ? popSnap * 0.56 : -boneOut * 0.20;
            this.veh.deckPivot.rotation.z = lerp(this.veh.deckPivot.rotation.z, targetZ, Math.min(1, dt * 20));
            this.veh.deckPivot.rotation.y = lerp(this.veh.deckPivot.rotation.y, 0, Math.min(1, dt * 14));
            this.veh.deckPivot.rotation.x = lerp(this.veh.deckPivot.rotation.x, 0, Math.min(1, dt * 14));
          } else if (r.mode === 'grind') {
            // 6 Distinct OlliOlli2 Grind Silhouettes!
            // 0: 50-50, 1: BOARDSLIDE (90°), 2: NOSEGRIND, 3: 5-0 (tail wheelie!), 4: CROOKED, 5: BLUNTSLIDE!
            const dY = r.grindStyle === 1 ? Math.PI * 0.48 : r.grindStyle === 4 ? 0.38 : r.grindStyle === 5 ? Math.PI * 0.45 : 0;
            const dZ = r.grindStyle === 2 ? -0.24 : r.grindStyle === 3 ? 0.30 : r.grindStyle === 4 ? -0.22 : r.grindStyle === 5 ? 0.48 : 0;
            this.veh.deckPivot.rotation.y = lerp(this.veh.deckPivot.rotation.y, dY, Math.min(1, dt * 16));
            this.veh.deckPivot.rotation.z = lerp(this.veh.deckPivot.rotation.z, dZ, Math.min(1, dt * 16));
            this.veh.deckPivot.rotation.x = lerp(this.veh.deckPivot.rotation.x, 0, Math.min(1, dt * 16));
          } else if (isManual) {
            // Crisp Manual (nose up +0.26) or Nose Manual (tail up -0.24) with live balance micro-wobble!
            const wobble = Math.sin(this.elapsed * 9.5) * 0.045;
            const manZ = (r.manualMode === 'nose' ? -0.24 : 0.26) + wobble;
            this.veh.deckPivot.rotation.z = lerp(this.veh.deckPivot.rotation.z, manZ, Math.min(1, dt * 16));
            this.veh.deckPivot.rotation.y = lerp(this.veh.deckPivot.rotation.y, 0, Math.min(1, dt * 14));
            this.veh.deckPivot.rotation.x = 0;
          } else {
            this.veh.deckPivot.rotation.z = lerp(this.veh.deckPivot.rotation.z, 0, Math.min(1, dt * 18));
            this.veh.deckPivot.rotation.y = lerp(this.veh.deckPivot.rotation.y, 0, Math.min(1, dt * 18));
            this.veh.deckPivot.rotation.x = lerp(this.veh.deckPivot.rotation.x, 0, Math.min(1, dt * 18));
          }
        }

        // Center-of-Gravity horizontal & vertical weight shift!
        const pushPhaseMod = r.pushPhase % (Math.PI * 2);
        const pushDip = isPushing ? Math.sin(clamp(pushPhaseMod / Math.PI, 0, 1) * Math.PI) * 0.19 : 0;

        let targetShiftX = 0;
        if (isPushing) targetShiftX = 0.20; // Heavy weight squarely over planted front foot!
        else if (isManual) targetShiftX = r.manualMode === 'nose' ? 0.19 : -0.19;
        else if (r.mode === 'grind' && (r.grindStyle === 2 || r.grindStyle === 4)) targetShiftX = 0.19;
        else if (r.mode === 'grind' && (r.grindStyle === 3 || r.grindStyle === 5)) targetShiftX = -0.20;
        else if (r.mode === 'ground') targetShiftX = -r.crouchAmt * 0.10;
        r.cogShiftX = lerp(r.cogShiftX, targetShiftX, Math.min(1, dt * 14));

        // Hips rotate forward slightly when pushing, open cleanly sideways (+Z) in OlliOlli2 stance!
        const pushYaw = isPushing ? -0.78 : 0;
        this.skel.hips.rotation.y = lerp(this.skel.hips.rotation.y, pushYaw, Math.min(1, dt * 12));

        let hipX = r.cogShiftX;
        let hipY = (r.mode === 'air' ? 1.02 : 0.87) - pushDip - r.crouchAmt * 0.24 + r.cogSpringY;
        let torsoLean = isPushing
          ? -0.38 - pushDip * 0.8
          : isManual
          ? (r.manualMode === 'nose' ? -0.22 : 0.14)
          : r.mode === 'ground'
          ? -0.06 - r.crouchAmt * 0.28
          : -0.10 + popSnap * 0.22;

        // Forward torso fold (tilt slightly toward +Z when crouching deeply like OlliOlli2!)
        let torsoPitchX = r.crouchAmt * 0.34 + (isPushing ? 0.18 : 0);
        // Counter-rotation yaw on Boardslide / Bluntslide (shoulders & eyes lock down the street!)
        let torsoYaw = (r.mode === 'grind' && (r.grindStyle === 1 || r.grindStyle === 5))
          ? -0.45
          : isPushing
          ? Math.cos(r.pushPhase) * 0.22
          : -0.16;

        // Signature Freeze-Frame Skateboard Silhouettes!
        if (trk === 'christair') {
          hipX = lerp(hipX, 0.0, trkEnv);
          hipY = lerp(hipY, 1.24, trkEnv);
          torsoLean = lerp(torsoLean, 0.12, trkEnv);
          torsoPitchX = 0;
          torsoYaw = 0;
        } else if (trk === 'benihana') {
          hipX = lerp(hipX, 0.10, trkEnv);
          hipY = lerp(hipY, 0.96, trkEnv);
          torsoLean = lerp(torsoLean, -0.28, trkEnv);
        } else if (trk === 'indy' || trk === 'melon') {
          hipY = lerp(hipY, 0.78, trkEnv);
          torsoPitchX = lerp(torsoPitchX, 0.45, trkEnv);
        }

        this.skel.hips.position.set(hipX, hipY, 0);
        this.skel.torsoPivot.rotation.set(torsoPitchX, torsoYaw, torsoLean);
        // Head ALWAYS turns cleanly to stare down the street (+X) with swagger!
        this.skel.headPivot.rotation.set(-torsoPitchX * 0.65, -torsoYaw * 0.85, -torsoLean * 0.78);

        // Animate 3-Segment Wind-Fluttering Street Scarf!
        if (this.skel.scarfSegs && this.skel.scarfSegs.length) {
          const windAngle = clamp(Math.atan2(-r.vy * 0.65, Math.max(5, r.vx)), -0.75, 0.92);
          const flutterAmp = clamp(0.14 + r.vx * 0.012, 0.15, 0.36);
          for (let s = 0; s < this.skel.scarfSegs.length; s++) {
            const seg = this.skel.scarfSegs[s];
            const wave = Math.sin(this.elapsed * 16.5 - s * 1.45) * flutterAmp;
            seg.rotation.z = (s === 0 ? windAngle - torsoLean * 0.7 : 0) + wave;
            seg.rotation.y = Math.cos(this.elapsed * 11 - s * 1.1) * 0.18;
          }
        }

        const legBack = this.skel.legs[0];  // xOff = -0.115 (tail leg)
        const legFront = this.skel.legs[1]; // xOff = +0.115 (nose leg)
        legBack.thighPivot.rotation.x = 0;
        legFront.thighPivot.rotation.x = 0;

        // Wide athletic OlliOlli2 stance across the deck bolts!
        let frontFootX = 0.34, frontFootY = 0.19;
        let backFootX = -0.34, backFootY = 0.19;
        let backKneeSign = -1; // Wide A-frame squat: front knee flares +X, back knee flares -X!

        if (r.mode === 'air') {
          if (trk === 'christair') {
            frontFootX = lerp(0.32, 0.08, trkEnv);
            frontFootY = lerp(0.42, 0.38, trkEnv);
            backFootX = lerp(-0.32, -0.08, trkEnv);
            backFootY = lerp(0.42, 0.38, trkEnv);
          } else if (trk === 'benihana') {
            // Iconic Benihana: front leg extended on nose, BACK leg kicked dramatically far behind!
            frontFootX = 0.38;
            frontFootY = 0.26;
            backFootX = lerp(-0.32, -0.76, trkEnv);
            backFootY = lerp(0.28, 0.64, trkEnv);
            backKneeSign = +1;
          } else if (trk === 'kickflip' || trk === 'heelflip' || trk === 'treflip' || trk === 'laserflip' || trk === 'varial' || trk === 'hardflip') {
            // OlliOlli2 Flip Flick! Front foot kicks visibly out past nose while board floats spinning underneath!
            const flick = Math.sin(clamp(trkProg * 1.35, 0, 1) * Math.PI);
            frontFootX = 0.34 + flick * (trk === 'heelflip' || trk === 'laserflip' ? 0.24 : 0.18);
            frontFootY = 0.34 + flick * 0.24;
            backFootX = -0.32 - (trk === 'treflip' ? flick * 0.18 : 0);
            backFootY = 0.36 + flick * 0.18;
          } else if (boneOut > 0.05) {
            // ICONIC BONE-OUT OLLIE! Front leg pushes nose forward-down, back knee tucks super high!
            frontFootX = 0.42 + boneOut * 0.08;
            frontFootY = 0.28 - boneOut * 0.06;
            backFootX = -0.26;
            backFootY = 0.36 + boneOut * 0.24;
          } else {
            // Explosive Tail Pop -> Tuck!
            frontFootX = 0.32;
            frontFootY = popSnap > 0 ? 0.42 : 0.44;
            backFootX = -0.34 - popSnap * 0.08;
            backFootY = popSnap > 0 ? 0.03 : 0.40;
          }
        } else if (isPushing) {
          // Heavy front-leg weight load + sweeping asphalt kick push!
          backKneeSign = +1;
          frontFootX = 0.26;
          frontFootY = 0.19;
          legBack.thighPivot.position.z = 0.18; // Steps off deck onto camera-side pavement!
          if (pushPhaseMod < Math.PI) {
            const p = pushPhaseMod / Math.PI;
            backFootX = lerp(0.26, -0.66, p);
            backFootY = 0.01;
          } else {
            const p = (pushPhaseMod - Math.PI) / Math.PI;
            backFootX = lerp(-0.66, 0.26, p);
            backFootY = 0.04 + Math.sin(p * Math.PI) * 0.34;
          }
        } else {
          legBack.thighPivot.position.z = 0.02;
          if (isManual) {
            if (r.manualMode === 'nose') {
              frontFootX = 0.36; frontFootY = 0.16;
              backFootX = -0.30; backFootY = 0.32;
            } else {
              frontFootX = 0.30; frontFootY = 0.34;
              backFootX = -0.36; backFootY = 0.15;
            }
          } else if (r.mode === 'grind') {
            if (r.grindStyle === 2 || r.grindStyle === 4) {
              frontFootX = 0.38; frontFootY = 0.14;
              backFootX = -0.28; backFootY = 0.30;
            } else if (r.grindStyle === 3 || r.grindStyle === 5) {
              frontFootX = 0.26; frontFootY = 0.36;
              backFootX = -0.36; backFootY = 0.14;
            }
          }
        }

        const hipFX = hipX + legFront.xOff;
        const hipBX = hipX + legBack.xOff;
        const ikF = solve2BoneIK(hipFX, hipY, frontFootX, frontFootY, this.L_THIGH, this.L_SHIN, +1);
        legFront.thighPivot.rotation.z = ikF.a1;
        legFront.shinPivot.rotation.z = ikF.a2;

        const ikB = solve2BoneIK(hipBX, hipY, backFootX, backFootY, this.L_THIGH, this.L_SHIN, backKneeSign);
        legBack.thighPivot.rotation.z = ikB.a1;
        legBack.shinPivot.rotation.z = ikB.a2;

        // Expressive OlliOlli2 Arms (mounted at broad sideways shoulders xOff = ±0.195!)
        const shDist = 9.0 * VS;
        this.skel.arms.forEach((arm, idx) => {
          // idx 0 = back arm (-X), idx 1 = front arm (+X)
          const shX = hipX + arm.xOff * Math.cos(torsoLean) - shDist * Math.sin(torsoLean);
          const shY = hipY + arm.xOff * Math.sin(torsoLean) + shDist * Math.cos(torsoLean);
          const elbowSign = idx === 1 ? -1 : +1; // Both elbows hang naturally downward!

          let handX, handY;
          arm.upperPivot.rotation.x = 0;

          if (trk === 'christair') {
            handX = shX + (idx === 1 ? 0.52 : -0.52);
            handY = shY + 0.14;
            arm.upperPivot.rotation.x = (idx === 1 ? 0.35 : -0.35) * trkEnv;
          } else if (trk === 'benihana') {
            if (idx === 0) {
              // Back hand grabs tail while back leg kicks out!
              handX = -0.28;
              handY = 0.22;
            } else {
              handX = shX + 0.48;
              handY = shY + 0.26;
            }
          } else if (trk === 'indy' || trk === 'melon') {
            if (idx === 0) {
              handX = trk === 'indy' ? 0.06 : -0.14;
              handY = 0.24;
            } else {
              handX = shX + 0.46;
              handY = shY + 0.34;
            }
          } else if (r.mode === 'air') {
            // Explosive OlliOlli2 V-arms on Pop -> cool asymmetric surf balance in air!
            const spreadY = popSnap > 0 ? 0.34 : 0.16;
            handX = shX + (idx === 1 ? 0.48 : -0.48);
            handY = shY + spreadY + Math.sin(this.elapsed * 9 + idx * 2.2) * 0.06;
          } else if (r.mode === 'grind' || isManual) {
            // Wide expressive tightrope balance arms!
            const bal = Math.sin(this.elapsed * 12 + idx * 3.1) * 0.11;
            handX = shX + (idx === 1 ? 0.54 : -0.54);
            handY = shY + 0.04 + bal;
          } else if (isPushing) {
            const sw = (idx === 1 ? -1 : 1) * Math.cos(r.pushPhase) * 0.42;
            handX = shX + sw + 0.06;
            handY = shY - 0.32 + Math.abs(sw) * 0.2;
          } else if (r.crouchAmt > 0.2) {
            // Deep coiled OlliOlli2 crouch: arms dip low across front of knees ready to explode up!
            handX = shX + (idx === 1 ? -0.14 : 0.14);
            handY = shY - 0.48;
          } else {
            // Swaggering relaxed skate flow with landing shock-rebound spread!
            const shock = Math.max(0, -r.cogSpringY) * 1.6;
            handX = shX + (idx === 1 ? 0.34 + shock : -0.34 - shock);
            handY = shY - 0.24 + shock * 0.65;
          }

          const ik = solve2BoneIK(shX, shY, handX, handY, this.L_UARM, this.L_FARM, elbowSign);
          arm.upperPivot.rotation.z = wrapAngle(ik.a1 - torsoLean);
          arm.forePivot.rotation.z = ik.a2;
        });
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
      const btn = document.getElementById('btn-atmosphere');
      if (btn) btn.textContent = `${a.label} [T]`;
    }

    togglePixelMode() {
      this.pixelMode = !this.pixelMode;
      this._resize();
      const btn = document.getElementById('btn-pixel');
      if (btn) btn.textContent = this.pixelMode ? 'ドット調 [P]' : '高精細 [P]';
    }

    toggleFreezePhoto() {
      if (this.state !== 'playing') return;
      this.freezePhotoMode = !this.freezePhotoMode;
      this.freezeOrbit = 0;
      document.body.classList.toggle('photo-mode', this.freezePhotoMode);
      const btn = document.getElementById('btn-photo');
      if (btn) {
        btn.classList.toggle('active-photo', this.freezePhotoMode);
        btn.textContent = this.freezePhotoMode ? '▶ 再開 [F]' : '📷 瞬間停止 [F]';
      }
      if (this.freezePhotoMode) {
        this._showCallout('FREEZE FRAME!', 'cyan');
      }
    }

    // =========================================================================
    // UI Binding & Input
    // =========================================================================
    _bindUI() {
      this.ui = {
        titleScreen: document.getElementById('screen-title'),
        hud: document.getElementById('hud'),
        resultScreen: document.getElementById('screen-result'),
        scoreText: document.getElementById('score-text'),
        speedText: document.getElementById('speed-text'),
        progressFill: document.getElementById('progress-fill'),
        distText: document.getElementById('dist-text'),
        comboBox: document.getElementById('combo-box'),
        comboCalc: document.getElementById('combo-calc'),
        comboList: document.getElementById('combo-list'),
        callout: document.getElementById('callout-banner'),
        resultTitle: document.getElementById('result-title'),
        resultStats: document.getElementById('result-stats'),
        techPill: document.getElementById('tech-stats'),
      };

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
        this.state = 'title';
        this.ui.resultScreen.classList.add('hidden');
        this.ui.hud.classList.add('hidden');
        this.ui.titleScreen.classList.remove('hidden');
        this._resetRun(0);
      });

      document.querySelectorAll('.ride-choice').forEach((btn, idx) => {
        btn.addEventListener('click', () => {
          this.audio.unlock();
          this.selectRide(idx);
          this.audio.trick(idx + 1);
        });
      });

      document.getElementById('btn-ride').addEventListener('click', () => {
        this.audio.unlock();
        this.selectRide(this.rideIdx + 1);
        this.audio.trick(2);
      });
      document.getElementById('btn-atmosphere').addEventListener('click', () => {
        this.applyAtmosphere(this.atmIdx + 1);
      });
      document.getElementById('btn-pixel').addEventListener('click', () => {
        this.togglePixelMode();
      });
      const photoBtn = document.getElementById('btn-photo');
      if (photoBtn) {
        photoBtn.addEventListener('click', () => this.toggleFreezePhoto());
      }
      const muteBtn = document.getElementById('btn-mute');
      muteBtn.addEventListener('click', () => {
        const m = this.audio.toggleMute();
        muteBtn.textContent = m ? '音OFF [M]' : '音ON [M]';
      });

      const bindHold = (id, key) => {
        const el = document.getElementById(id);
        const setOn = (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.audio.unlock();
          this.input[key] = true;
          el.classList.add('pressed');
          this._updateDynamicButtonLabels();
        };
        const setOff = (e) => {
          e.preventDefault();
          this.input[key] = false;
          el.classList.remove('pressed');
          this._updateDynamicButtonLabels();
        };
        el.addEventListener('pointerdown', setOn);
        el.addEventListener('pointerup', setOff);
        el.addEventListener('pointerleave', setOff);
        el.addEventListener('pointercancel', setOff);
      };
      bindHold('btn-back', 'back');
      bindHold('btn-push', 'push');

      const bindTap = (id, fn) => {
        const el = document.getElementById(id);
        el.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.audio.unlock();
          el.classList.add('pressed');
          if (this.state === 'playing' && !this.freezePhotoMode) fn();
        });
        const release = () => el.classList.remove('pressed');
        el.addEventListener('pointerup', release);
        el.addEventListener('pointerleave', release);
        el.addEventListener('pointercancel', release);
      };
      bindTap('btn-jump', () => this.actionJumpOrLand());
      bindTap('btn-flip', () => this.actionFlipTrick());
      bindTap('btn-whip', () => this.actionWhipTrick());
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
        if (code === 'KeyF') { this.toggleFreezePhoto(); return; }
        if (code === 'KeyT') { this.applyAtmosphere(this.atmIdx + 1); return; }
        if (code === 'KeyP') { this.togglePixelMode(); return; }
        if (code === 'KeyR') { this.selectRide(this.rideIdx + 1); return; }
        if (code === 'KeyM') {
          const m = this.audio.toggleMute();
          const mb = document.getElementById('btn-mute');
          if (mb) mb.textContent = m ? '音OFF [M]' : '音ON [M]';
          return;
        }

        if (this.state === 'title' && (code === 'Space' || code === 'Enter')) {
          e.preventDefault();
          this.audio.unlock();
          this.startRun();
          return;
        }

        if (this.state === 'playing' && !this.freezePhotoMode) {
          if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') {
            e.preventDefault();
            this.audio.unlock();
            this.actionJumpOrLand();
          } else if (code === 'KeyJ' || code === 'KeyZ') {
            e.preventDefault();
            this.audio.unlock();
            this.actionFlipTrick();
          } else if (code === 'KeyK' || code === 'KeyX') {
            e.preventDefault();
            this.audio.unlock();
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
      document.body.classList.remove('photo-mode');
      const pb = document.getElementById('btn-photo');
      if (pb) { pb.classList.remove('active-photo'); pb.textContent = '📷 瞬間停止 [F]'; }
      this._resetRun(0);
      this.state = 'playing';
      this.ui.titleScreen.classList.add('hidden');
      this.ui.resultScreen.classList.add('hidden');
      this.ui.hud.classList.remove('hidden');
      this._showCallout('SKYSCRAPER DROP IN!!', 'gold');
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
        this.freezeOrbit += dt * 0.55;
        const rad = 7.6;
        const ang = Math.sin(this.freezeOrbit) * 0.45;
        this.camera.position.set(
          r.x + Math.sin(ang) * rad,
          r.y + 2.4,
          Math.cos(ang) * rad
        );
        this.camera.lookAt(r.x, r.y + 0.85, 0);
        return;
      }

      if (this.state === 'title') {
        // Showcase the full articulated pushing Skater / pedaling BMX cleanly in the upper half!
        const sway = Math.sin(this.elapsed * 0.5) * 1.1;
        this.camera.position.set(r.x + 2.3 + sway, r.y + 2.3, 9.6);
        this.camera.lookAt(r.x + 0.3, r.y - 0.35, 0);
        return;
      }

      // Dynamic MEGA-AIR zoom-out so even 22m Canal Jumps keep landing ramps crystal clear!
      const refY = this.course.sampleRefY(r.x);
      const alt = Math.max(0, r.y - refY);
      const desiredZoom = r.mode === 'air' ? clamp(alt * 0.38 + 0.45, 0, 3.4) : 0;
      this.airZoom = lerp(this.airZoom, desiredZoom, Math.min(1, dt * 4.5));

      const lookAheadX = 4.0 + r.vx * 0.15 + this.airZoom * 1.35;
      const targetX = r.x + lookAheadX;
      const targetY = r.y + 0.75 - this.airZoom * 0.55;
      this.camTarget.x = lerp(this.camTarget.x, targetX, Math.min(1, dt * 8.5));
      this.camTarget.y = lerp(this.camTarget.y, targetY, Math.min(1, dt * 7.0));

      const sx = (Math.random() - 0.5) * this.shakeMag;
      const sy = (Math.random() - 0.5) * this.shakeMag;

      this.camera.position.set(
        this.camTarget.x - 2.8 + sx,
        this.camTarget.y + 3.7 + this.airZoom * 1.65 + sy,
        13.5 + this.airZoom * 4.6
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
    }

    _finishRun() {
      this.state = 'finished';
      this.audio.finish();
      const s = this.runStats;
      const rank = s.score >= 35000 ? 'S — SKYLINE LEGEND!'
        : s.score >= 20000 ? 'A — URBAN PRO!'
        : s.score >= 10000 ? 'B — BOLD RIDER!'
        : 'C — TRAIL CLEARED!';

      this.ui.resultTitle.textContent = `FINISH! — ${rank}`;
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
