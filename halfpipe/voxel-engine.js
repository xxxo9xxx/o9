// ============================================================================
// Sprite Stacking -> Voxel Grid -> 3D Greedy Meshing (+ Vertex AO) for Three.js
// ============================================================================
(function (global) {
  'use strict';

  const AO_CURVE = [1.0, 0.86, 0.72, 0.58];

  function parseHexColor(hex) {
    const clean = hex.replace('#', '');
    const num = parseInt(clean, 16);
    return {
      r: ((num >> 16) & 255) / 255,
      g: ((num >> 8) & 255) / 255,
      b: (num & 255) / 255,
    };
  }

  // Convert sRGB channel to linear space so vertexColors look accurate under Three.js lighting
  function srgbToLinear(c) {
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }

  /**
   * Build a compact 3D voxel grid from Sprite-Stacking slices.
   * spec = {
   *   slices: string[][],     // y = 0 (bottom) .. H-1 (top); each slice is rows (z) of chars (x)
   *   palette: { [ch]: '#rrggbb' | { color: '#rrggbb', emissive?: boolean } },
   *   voxelSize?: number,
   *   anchor?: 'bottom-center' | 'center' | [number, number, number]
   * }
   */
  function slicesToVoxelGrid(spec) {
    const slices = spec.slices;
    const sizeY = slices.length;
    let sizeZ = 0;
    let sizeX = 0;
    for (let y = 0; y < sizeY; y++) {
      const rows = slices[y];
      if (rows.length > sizeZ) sizeZ = rows.length;
      for (let z = 0; z < rows.length; z++) {
        if (rows[z].length > sizeX) sizeX = rows[z].length;
      }
    }

    // Palette lookup: index 0 = empty, 1..N = solid colors
    const colorTable = [null];
    const emissiveTable = [false];
    const hexTable = [null];
    const charToId = Object.create(null);

    const paletteKeys = Object.keys(spec.palette || {});
    for (let i = 0; i < paletteKeys.length; i++) {
      const ch = paletteKeys[i];
      const entry = spec.palette[ch];
      const hex = typeof entry === 'string' ? entry : entry.color;
      const isEmissive = typeof entry === 'object' && !!entry.emissive;
      const rgb = parseHexColor(hex);
      const id = colorTable.length;
      charToId[ch] = id;
      colorTable.push({
        r: srgbToLinear(rgb.r),
        g: srgbToLinear(rgb.g),
        b: srgbToLinear(rgb.b),
      });
      emissiveTable.push(isEmissive);
      hexTable.push(hex);
    }

    const data = new Uint16Array(sizeX * sizeY * sizeZ);
    const debrisColors = [];
    let voxelCount = 0;

    for (let y = 0; y < sizeY; y++) {
      const rows = slices[y];
      for (let z = 0; z < rows.length; z++) {
        const row = rows[z];
        for (let x = 0; x < row.length; x++) {
          const ch = row[x];
          if (ch === '.' || ch === ' ') continue;
          const id = charToId[ch];
          if (!id) continue;
          data[x + sizeX * (z + sizeZ * y)] = id;
          voxelCount++;
          if (!emissiveTable[id] || debrisColors.length < 4) {
            debrisColors.push(hexTable[id]);
          }
        }
      }
    }

    return {
      sizeX,
      sizeY,
      sizeZ,
      data,
      colorTable,
      emissiveTable,
      hexTable,
      voxelCount,
      debrisColors: debrisColors.length ? debrisColors : ['#d9d2c5'],
      voxelSize: spec.voxelSize || 0.1,
      anchor: spec.anchor || 'bottom-center',
    };
  }

  /**
   * Optional importer: Convert a real Sprite Stacking PNG strip (horizontal slices)
   * directly into the same voxel grid format for Greedy Meshing.
   */
  function spriteStackImageToVoxelGrid(img, sliceCount, options) {
    const opts = options || {};
    const sw = Math.floor(img.width / sliceCount);
    const sh = img.height;
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const pixels = ctx.getImageData(0, 0, img.width, img.height).data;

    const sizeX = sw;
    const sizeY = sliceCount;
    const sizeZ = sh;
    const data = new Uint16Array(sizeX * sizeY * sizeZ);
    const colorTable = [null];
    const emissiveTable = [false];
    const hexTable = [null];
    const keyToId = Object.create(null);
    const debrisColors = [];
    let voxelCount = 0;

    for (let y = 0; y < sizeY; y++) {
      const xOffset = y * sw;
      for (let z = 0; z < sizeZ; z++) {
        for (let x = 0; x < sizeX; x++) {
          const pIdx = ((z * img.width) + (xOffset + x)) * 4;
          const a = pixels[pIdx + 3];
          if (a < 128) continue;
          const r = pixels[pIdx];
          const g = pixels[pIdx + 1];
          const b = pixels[pIdx + 2];
          const key = (r << 16) | (g << 8) | b;
          let id = keyToId[key];
          if (!id) {
            id = colorTable.length;
            keyToId[key] = id;
            colorTable.push({
              r: srgbToLinear(r / 255),
              g: srgbToLinear(g / 255),
              b: srgbToLinear(b / 255),
            });
            emissiveTable.push(false);
            const hex = '#' + key.toString(16).padStart(6, '0');
            hexTable.push(hex);
          }
          data[x + sizeX * (z + sizeZ * y)] = id;
          voxelCount++;
          if (debrisColors.length < 64) debrisColors.push(hexTable[id]);
        }
      }
    }

    return {
      sizeX,
      sizeY,
      sizeZ,
      data,
      colorTable,
      emissiveTable,
      hexTable,
      voxelCount,
      debrisColors: debrisColors.length ? debrisColors : ['#d9d2c5'],
      voxelSize: opts.voxelSize || 0.08,
      anchor: opts.anchor || 'bottom-center',
    };
  }

  /**
   * True 6-axis 3D Greedy Meshing with baked Voxel Ambient Occlusion.
   * Splits standard matte geometry and emissive glowing geometry cleanly.
   */
  function greedyMeshGrid(grid) {
    const dims = [grid.sizeX, grid.sizeY, grid.sizeZ];
    const sx = grid.sizeX;
    const sz = grid.sizeZ;
    const sy = grid.sizeY;
    const data = grid.data;
    const emissiveTable = grid.emissiveTable;
    const colorTable = grid.colorTable;
    const vs = grid.voxelSize;

    // Resolve anchor offset in voxel units
    let ox = sx * 0.5;
    let oy = 0;
    let oz = sz * 0.5;
    if (grid.anchor === 'center') {
      oy = sy * 0.5;
    } else if (Array.isArray(grid.anchor)) {
      ox = grid.anchor[0];
      oy = grid.anchor[1];
      oz = grid.anchor[2];
    }

    function getVoxel(x, y, z) {
      if (x < 0 || x >= sx || y < 0 || y >= sy || z < 0 || z >= sz) return 0;
      return data[x + sx * (z + sz * y)];
    }

    function isSolidAt(x, y, z) {
      return getVoxel(x, y, z) !== 0;
    }

    function createBucket() {
      return { positions: [], normals: [], colors: [], indices: [], vertCount: 0 };
    }

    const solidBucket = createBucket();
    const emissiveBucket = createBucket();

    let exposedFaces = 0;
    let greedyQuads = 0;

    // Sweep each axis d = 0 (X), 1 (Y), 2 (Z)
    // Cyclic (u, v, d) always satisfies e_u x e_v = +e_d
    const xCoord = [0, 0, 0];
    const qCoord = [0, 0, 0];

    function sampleCornerAO(d, u, v, voxelD, vu, vv, dir, du, dv) {
      const nD = voxelD + dir;
      const p1 = [0, 0, 0];
      const p2 = [0, 0, 0];
      const pc = [0, 0, 0];

      p1[d] = nD; p1[u] = vu + du; p1[v] = vv;
      p2[d] = nD; p2[u] = vu;      p2[v] = vv + dv;
      pc[d] = nD; pc[u] = vu + du; pc[v] = vv + dv;

      const s1 = isSolidAt(p1[0], p1[1], p1[2]);
      const s2 = isSolidAt(p2[0], p2[1], p2[2]);
      if (s1 && s2) return 3;
      const c = isSolidAt(pc[0], pc[1], pc[2]);
      return (s1 ? 1 : 0) + (s2 ? 1 : 0) + (c ? 1 : 0);
    }

    for (let d = 0; d < 3; d++) {
      const u = (d + 1) % 3;
      const v = (d + 2) % 3;
      const dimU = dims[u];
      const dimV = dims[v];
      const mask = new Int32Array(dimU * dimV);

      qCoord[0] = 0; qCoord[1] = 0; qCoord[2] = 0;
      qCoord[d] = 1;

      // Plane sits between slice (xCoord[d]) and slice+1
      for (xCoord[d] = -1; xCoord[d] < dims[d]; ) {
        let n = 0;
        for (xCoord[v] = 0; xCoord[v] < dimV; xCoord[v]++) {
          for (xCoord[u] = 0; xCoord[u] < dimU; xCoord[u]++) {
            const a = getVoxel(xCoord[0], xCoord[1], xCoord[2]);
            const b = getVoxel(
              xCoord[0] + qCoord[0],
              xCoord[1] + qCoord[1],
              xCoord[2] + qCoord[2]
            );

            // Both empty or both solid of same emissive class -> internal hidden face
            const aSolid = a !== 0;
            const bSolid = b !== 0;
            if (aSolid === bSolid) {
              mask[n++] = 0;
            } else {
              exposedFaces++;
              const colorId = aSolid ? a : b;
              const isPos = aSolid; // faces +d if a is solid
              const isEmissive = emissiveTable[colorId];

              // Bake 4-corner AO unless emissive (glowing voxels stay bright!)
              let ao00 = 0, ao10 = 0, ao11 = 0, ao01 = 0;
              if (!isEmissive) {
                const voxelD = isPos ? xCoord[d] : xCoord[d] + 1;
                const dir = isPos ? 1 : -1;
                const vu = xCoord[u];
                const vv = xCoord[v];
                ao00 = sampleCornerAO(d, u, v, voxelD, vu, vv, dir, -1, -1);
                ao10 = sampleCornerAO(d, u, v, voxelD, vu, vv, dir, +1, -1);
                ao11 = sampleCornerAO(d, u, v, voxelD, vu, vv, dir, +1, +1);
                ao01 = sampleCornerAO(d, u, v, voxelD, vu, vv, dir, -1, +1);
              }

              // Pack key: [sign][colorId:12][ao00:2][ao10:2][ao11:2][ao01:2]
              const packed =
                (colorId << 8) |
                (ao00 << 6) |
                (ao10 << 4) |
                (ao11 << 2) |
                ao01;
              mask[n++] = isPos ? packed : -packed;
            }
          }
        }

        // Advance plane coordinate to geometry boundary
        xCoord[d]++;

        // Greedy 2D rectangle merge over mask
        n = 0;
        for (let j = 0; j < dimV; j++) {
          for (let i = 0; i < dimU; ) {
            const c = mask[n];
            if (c !== 0) {
              // Expand width along u
              let w = 1;
              while (i + w < dimU && mask[n + w] === c) {
                w++;
              }
              // Expand height along v
              let h = 1;
              let done = false;
              while (j + h < dimV) {
                for (let k = 0; k < w; k++) {
                  if (mask[n + k + h * dimU] !== c) {
                    done = true;
                    break;
                  }
                }
                if (done) break;
                h++;
              }

              // Unpack quad attributes
              const isPos = c > 0;
              const absC = isPos ? c : -c;
              const colorId = absC >> 8;
              const ao00 = (absC >> 6) & 3;
              const ao10 = (absC >> 4) & 3;
              const ao11 = (absC >> 2) & 3;
              const ao01 = absC & 3;

              const isEmissive = emissiveTable[colorId];
              const bucket = isEmissive ? emissiveBucket : solidBucket;
              const rgb = colorTable[colorId];

              // Quad corner coordinates in voxel space
              const p = [0, 0, 0];
              p[d] = xCoord[d];
              p[u] = i;
              p[v] = j;

              const duVec = [0, 0, 0];
              duVec[u] = w;
              const dvVec = [0, 0, 0];
              dvVec[v] = h;

              const c00 = [p[0], p[1], p[2]];
              const c10 = [p[0] + duVec[0], p[1] + duVec[1], p[2] + duVec[2]];
              const c11 = [p[0] + duVec[0] + dvVec[0], p[1] + duVec[1] + dvVec[1], p[2] + duVec[2] + dvVec[2]];
              const c01 = [p[0] + dvVec[0], p[1] + dvVec[1], p[2] + dvVec[2]];

              const nx = d === 0 ? (isPos ? 1 : -1) : 0;
              const ny = d === 1 ? (isPos ? 1 : -1) : 0;
              const nz = d === 2 ? (isPos ? 1 : -1) : 0;

              // Slight top/bottom tint to accentuate miniature voxel readability
              const faceShade = isEmissive
                ? 1.0
                : ny > 0 ? 1.04 : ny < 0 ? 0.78 : nx !== 0 ? 0.94 : 0.98;

              const corners = [c00, c10, c11, c01];
              const aos = [ao00, ao10, ao11, ao01];
              const baseIdx = bucket.vertCount;

              for (let vi = 0; vi < 4; vi++) {
                const pt = corners[vi];
                bucket.positions.push(
                  (pt[0] - ox) * vs,
                  (pt[1] - oy) * vs,
                  (pt[2] - oz) * vs
                );
                bucket.normals.push(nx, ny, nz);
                const mult = (isEmissive ? 1.0 : AO_CURVE[aos[vi]]) * faceShade;
                bucket.colors.push(
                  Math.min(1, rgb.r * mult),
                  Math.min(1, rgb.g * mult),
                  Math.min(1, rgb.b * mult)
                );
              }
              bucket.vertCount += 4;

              // Choose diagonal that avoids AO interpolation artifacts
              const flipDiag = ao00 + ao11 > ao10 + ao01;
              if (isPos) {
                if (!flipDiag) {
                  bucket.indices.push(baseIdx, baseIdx + 1, baseIdx + 2, baseIdx, baseIdx + 2, baseIdx + 3);
                } else {
                  bucket.indices.push(baseIdx, baseIdx + 1, baseIdx + 3, baseIdx + 1, baseIdx + 2, baseIdx + 3);
                }
              } else {
                if (!flipDiag) {
                  bucket.indices.push(baseIdx, baseIdx + 2, baseIdx + 1, baseIdx, baseIdx + 3, baseIdx + 2);
                } else {
                  bucket.indices.push(baseIdx, baseIdx + 3, baseIdx + 1, baseIdx + 1, baseIdx + 3, baseIdx + 2);
                }
              }

              greedyQuads++;

              // Clear merged region from mask
              for (let l = 0; l < h; l++) {
                for (let k = 0; k < w; k++) {
                  mask[n + k + l * dimU] = 0;
                }
              }
              i += w;
              n += w;
            } else {
              i++;
              n++;
            }
          }
        }
      }
    }

    function bucketToGeometry(bucket) {
      if (bucket.vertCount === 0) return null;
      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.Float32BufferAttribute(bucket.positions, 3));
      geom.setAttribute('normal', new THREE.Float32BufferAttribute(bucket.normals, 3));
      geom.setAttribute('color', new THREE.Float32BufferAttribute(bucket.colors, 3));
      geom.setIndex(bucket.indices);
      geom.computeBoundingSphere();
      return geom;
    }

    const naiveFaces = grid.voxelCount * 6;
    return {
      geometry: bucketToGeometry(solidBucket),
      emissiveGeometry: bucketToGeometry(emissiveBucket),
      debrisColors: grid.debrisColors,
      stats: {
        voxels: grid.voxelCount,
        naiveFaces,
        exposedFaces,
        greedyQuads,
        reductionVsNaive: naiveFaces > 0 ? Math.round((1 - greedyQuads / naiveFaces) * 100) : 0,
        reductionVsCulled: exposedFaces > 0 ? Math.round((1 - greedyQuads / exposedFaces) * 100) : 0,
      },
    };
  }

  /**
   * Registry & cache so each Sprite-Stack model is meshed once and shared across all instances.
   */
  class VoxelAssetLibrary {
    constructor() {
      this.cache = Object.create(null);
      this.totalStats = {
        models: 0,
        voxels: 0,
        naiveFaces: 0,
        exposedFaces: 0,
        greedyQuads: 0,
      };
      this.solidMaterial = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.84,
        metalness: 0.06,
      });
      this.emissiveMaterial = new THREE.MeshBasicMaterial({
        vertexColors: true,
      });
    }

    register(name, spec) {
      const grid = slicesToVoxelGrid(spec);
      const meshed = greedyMeshGrid(grid);
      this.cache[name] = meshed;
      this.totalStats.models++;
      this.totalStats.voxels += meshed.stats.voxels;
      this.totalStats.naiveFaces += meshed.stats.naiveFaces;
      this.totalStats.exposedFaces += meshed.stats.exposedFaces;
      this.totalStats.greedyQuads += meshed.stats.greedyQuads;
      return meshed;
    }

    registerFromSpriteStackImage(name, img, sliceCount, options) {
      const grid = spriteStackImageToVoxelGrid(img, sliceCount, options);
      const meshed = greedyMeshGrid(grid);
      this.cache[name] = meshed;
      return meshed;
    }

    get(name) {
      return this.cache[name];
    }

    createMeshGroup(name, opts) {
      const asset = this.cache[name];
      if (!asset) throw new Error('Unknown voxel model: ' + name);
      const o = opts || {};
      const castShadow = o.castShadow !== false;
      const receiveShadow = o.receiveShadow !== false;
      const mat = o.material || this.solidMaterial;

      if (!asset.emissiveGeometry && !o.forceGroup) {
        const mesh = new THREE.Mesh(asset.geometry, mat);
        mesh.castShadow = castShadow;
        mesh.receiveShadow = receiveShadow;
        return mesh;
      }

      const group = new THREE.Group();
      if (asset.geometry) {
        const mesh = new THREE.Mesh(asset.geometry, mat);
        mesh.castShadow = castShadow;
        mesh.receiveShadow = receiveShadow;
        group.add(mesh);
      }
      if (asset.emissiveGeometry) {
        const emMesh = new THREE.Mesh(asset.emissiveGeometry, this.emissiveMaterial);
        emMesh.castShadow = false;
        emMesh.receiveShadow = false;
        group.add(emMesh);
      }
      return group;
    }

    getSummary() {
      const s = this.totalStats;
      const vsNaive = s.naiveFaces > 0 ? Math.round((1 - s.greedyQuads / s.naiveFaces) * 100) : 0;
      const vsCulled = s.exposedFaces > 0 ? Math.round((1 - s.greedyQuads / s.exposedFaces) * 100) : 0;
      return {
        models: s.models,
        voxels: s.voxels,
        naiveFaces: s.naiveFaces,
        exposedFaces: s.exposedFaces,
        greedyQuads: s.greedyQuads,
        reductionVsNaive: vsNaive,
        reductionVsCulled: vsCulled,
      };
    }
  }

  global.VoxelEngine = {
    slicesToVoxelGrid,
    spriteStackImageToVoxelGrid,
    greedyMeshGrid,
    VoxelAssetLibrary,
  };
})(window);
