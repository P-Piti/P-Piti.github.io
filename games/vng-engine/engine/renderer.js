/**
 * VNG v0.1 — Three.js Renderer System
 * 
 * 3D rendering with Three.js: map visualization, player models (capsules),
 * lighting, and camera. First-person or top-down perspective.
 */

export class RendererSystem {
  constructor(canvas) {
    this.engine = null;
    this.canvas = canvas;
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.playerMeshes = new Map();
    this.itemMeshes = new Map();
    this.crateMeshes = new Map();
    this.bodyMeshes = new Map();
    this.mapGroup = null;
    this.mode = 'topdown';   // 'topdown' or 'fps'
  }

  init(engine) {
    this.engine = engine;
    this._setupThreeJS();
    this._buildMap();
  }

  _setupThreeJS() {
    const THREE = window.THREE;
    if (!THREE) {
      console.warn('[VNG] Three.js not loaded — renderer disabled');
      return;
    }

    // Scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0b0f);
    this.scene.fog = new THREE.Fog(0x0a0b0f, 30, 80);

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this._resize();

    // Camera (top-down initially)
    const aspect = this.canvas.clientWidth / this.canvas.clientHeight;
    this.camera = new THREE.PerspectiveCamera(50, aspect, 0.1, 200);
    this.camera.position.set(0, 40, 20);
    this.camera.lookAt(0, 0, 0);

    // Lighting
    const ambient = new THREE.AmbientLight(0x334455, 0.6);
    this.scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xffeedd, 1.2);
    dirLight.position.set(20, 30, 10);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.camera.near = 1;
    dirLight.shadow.camera.far = 80;
    dirLight.shadow.camera.left = -40;
    dirLight.shadow.camera.right = 40;
    dirLight.shadow.camera.top = 40;
    dirLight.shadow.camera.bottom = -40;
    this.scene.add(dirLight);

    // Point light for atmosphere
    const pointLight = new THREE.PointLight(0xff6644, 0.4, 40);
    pointLight.position.set(0, 10, 0);
    this.scene.add(pointLight);

    // Handle resize
    window.addEventListener('resize', () => this._resize());
  }

  _resize() {
    if (!this.renderer) return;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    this.renderer.setSize(w, h, false);
    if (this.camera) {
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
  }

  _buildMap() {
    const THREE = window.THREE;
    if (!THREE || !this.engine?.world) return;

    const world = this.engine.world;
    this.mapGroup = new THREE.Group();

    // Floor
    const floorGeo = new THREE.PlaneGeometry(world.worldW, world.worldD);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x1a1c22,
      roughness: 0.9,
      metalness: 0.1,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(world.worldW / 2, 0, world.worldD / 2);
    floor.receiveShadow = true;
    this.mapGroup.add(floor);

    // Walls
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x3a3d45, roughness: 0.7 });
    const wallHeight = 3;

    for (const box of world.staticBoxes) {
      const w = box.maxX - box.minX;
      const d = box.maxZ - box.minZ;
      const geo = new THREE.BoxGeometry(w, wallHeight, d);
      const mesh = new THREE.Mesh(geo, wallMat);
      mesh.position.set(
        (box.minX + box.maxX) / 2,
        wallHeight / 2,
        (box.minZ + box.maxZ) / 2
      );
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.mapGroup.add(mesh);
    }

    // Spawn markers
    const spawnMat = new THREE.MeshBasicMaterial({ color: 0x44ff88, transparent: true, opacity: 0.3 });
    for (const spawn of world.spawns) {
      const geo = new THREE.CircleGeometry(0.4, 16);
      const mesh = new THREE.Mesh(geo, spawnMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(spawn.x, 0.01, spawn.z);
      this.mapGroup.add(mesh);
    }

    // Center the scene
    const cx = world.worldW / 2;
    const cz = world.worldD / 2;
    this.mapGroup.position.set(0, 0, 0);
    this.camera?.position.set(cx, 40, cz + 20);
    this.camera?.lookAt(cx, 0, cz);

    this.scene.add(this.mapGroup);
  }

  render(dt, engine) {
    if (!this.renderer || !this.scene) return;
    const THREE = window.THREE;
    if (!THREE) return;

    // Update player meshes
    this._updatePlayerMeshes(engine, THREE);
    this._updateCamera(engine);

    this.renderer.render(this.scene, this.camera);
  }

  _updatePlayerMeshes(engine, THREE) {
    const em = engine.entityManager;
    const currentIds = new Set();

    for (const player of em.players.values()) {
      currentIds.add(player.id);
      let mesh = this.playerMeshes.get(player.id);

      if (!mesh) {
        const geo = new THREE.CapsuleGeometry(0.35, 1.0, 4, 8);
        const mat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(player.identity.color),
          roughness: 0.5,
          metalness: 0.3,
          emissive: new THREE.Color(player.identity.color).multiplyScalar(0.15),
        });
        mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        this.scene.add(mesh);
        this.playerMeshes.set(player.id, mesh);
      }

      mesh.position.set(player.transform.x, 0.85, player.transform.z);
      mesh.rotation.y = player.transform.yaw;

      // Dead → red and flat
      if (!player.health.alive) {
        mesh.material.color.set(0x660000);
        mesh.material.emissive.set(0x330000);
        mesh.scale.set(1, 0.2, 1);
        mesh.position.y = 0.15;
      } else if (player.health.down) {
        mesh.scale.set(1, 0.5, 1);
        mesh.position.y = 0.4;
      } else {
        mesh.scale.set(1, 1, 1);
        mesh.position.y = 0.85;
        mesh.material.color.set(player.identity.color);
      }
    }

    // Remove stale meshes
    for (const [id, mesh] of this.playerMeshes) {
      if (!currentIds.has(id)) {
        this.scene.remove(mesh);
        mesh.geometry.dispose();
        mesh.material.dispose();
        this.playerMeshes.delete(id);
      }
    }
  }

  _updateCamera(engine) {
    if (!this.camera || !engine.world) return;
    const world = engine.world;
    const cx = world.worldW / 2;
    const cz = world.worldD / 2;

    if (this.mode === 'topdown') {
      this.camera.position.set(cx, 40, cz + 20);
      this.camera.lookAt(cx, 0, cz);
    } else if (this.mode === 'fps') {
      // Follow first alive player
      const player = [...engine.entityManager.players.values()].find(p => p.health.alive);
      if (player) {
        const t = player.transform;
        const eyeHeight = t.crouch ? 1.2 : 1.6;
        this.camera.position.set(t.x, eyeHeight, t.z);
        const lookX = t.x - Math.sin(t.yaw) * 5;
        const lookZ = t.z - Math.cos(t.yaw) * 5;
        this.camera.lookAt(lookX, eyeHeight - Math.sin(t.pitch) * 5, lookZ);
      }
    }
  }

  dispose() {
    if (this.renderer) {
      this.renderer.dispose();
    }
  }
}
