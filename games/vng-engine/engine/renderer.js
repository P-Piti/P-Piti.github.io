/**
 * VNG v0.1 — Three.js Renderer System
 * 
 * 3D rendering with Three.js: open-air shooting range, player models,
 * targets, lighting, and camera. First-person or top-down perspective.
 */

export class RendererSystem {
  constructor(canvas) {
    this.engine = null;
    this.canvas = canvas;
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.playerMeshes = new Map();
    this.targetMeshes = new Map();
    this.mode = 'topdown';   // 'topdown' or 'fps'
    this.groundMesh = null;
  }

  init(engine) {
    this.engine = engine;
    this._setupThreeJS();
    this._buildRange();
  }

  _setupThreeJS() {
    const THREE = window.THREE;
    if (!THREE) {
      console.warn('[VNG] Three.js not loaded — renderer disabled');
      return;
    }

    // Scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x87CEEB); // Sky blue
    this.scene.fog = new THREE.Fog(0x87CEEB, 50, 150);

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
    this.camera.position.set(50, 60, 30);
    this.camera.lookAt(50, 0, 30);

    // Lighting
    const ambient = new THREE.AmbientLight(0xffffff, 0.6);
    this.scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.0);
    dirLight.position.set(50, 80, 30);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.camera.near = 1;
    dirLight.shadow.camera.far = 150;
    dirLight.shadow.camera.left = -60;
    dirLight.shadow.camera.right = 60;
    dirLight.shadow.camera.top = 60;
    dirLight.shadow.camera.bottom = -60;
    this.scene.add(dirLight);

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

  _buildRange() {
    const THREE = window.THREE;
    if (!THREE || !this.engine?.world) return;

    const world = this.engine.world;

    // Ground plane
    const groundGeo = new THREE.PlaneGeometry(world.worldW, world.worldD);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x4a7c4e, // Grass green
      roughness: 0.9,
      metalness: 0.0,
    });
    this.groundMesh = new THREE.Mesh(groundGeo, groundMat);
    this.groundMesh.rotation.x = -Math.PI / 2;
    this.groundMesh.position.set(world.worldW / 2, 0, world.worldD / 2);
    this.groundMesh.receiveShadow = true;
    this.scene.add(this.groundMesh);

    // Boundary markers (fence posts)
    const postMat = new THREE.MeshStandardMaterial({ color: 0x8B4513, roughness: 0.8 });
    const postGeo = new THREE.CylinderGeometry(0.15, 0.15, 2, 8);
    
    for (let x = 0; x <= world.worldW; x += 10) {
      const post1 = new THREE.Mesh(postGeo, postMat);
      post1.position.set(x, 1, 0);
      post1.castShadow = true;
      this.scene.add(post1);

      const post2 = new THREE.Mesh(postGeo, postMat);
      post2.position.set(x, 1, world.worldD);
      post2.castShadow = true;
      this.scene.add(post2);
    }

    for (let z = 0; z <= world.worldD; z += 10) {
      const post1 = new THREE.Mesh(postGeo, postMat);
      post1.position.set(0, 1, z);
      post1.castShadow = true;
      this.scene.add(post1);

      const post2 = new THREE.Mesh(postGeo, postMat);
      post2.position.set(world.worldW, 1, z);
      post2.castShadow = true;
      this.scene.add(post2);
    }

    // Distance markers on the ground
    const markerMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 });
    for (let dist = 10; dist < world.worldW; dist += 10) {
      const markerGeo = new THREE.PlaneGeometry(0.3, 0.3);
      const marker = new THREE.Mesh(markerGeo, markerMat);
      marker.rotation.x = -Math.PI / 2;
      marker.position.set(dist, 0.01, 30);
      this.scene.add(marker);
    }

    // Cover boxes
    const coverMat = new THREE.MeshStandardMaterial({ color: 0x654321, roughness: 0.7 });
    for (const box of world.staticBoxes) {
      const w = box.maxX - box.minX;
      const d = box.maxZ - box.minZ;
      const geo = new THREE.BoxGeometry(w, 2, d);
      const mesh = new THREE.Mesh(geo, coverMat);
      mesh.position.set(
        (box.minX + box.maxX) / 2,
        1,
        (box.minZ + box.maxZ) / 2
      );
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    }

    // Spawn marker
    const spawnMat = new THREE.MeshBasicMaterial({ color: 0x00ff00, transparent: true, opacity: 0.4 });
    const spawnGeo = new THREE.CircleGeometry(1, 16);
    const spawnMesh = new THREE.Mesh(spawnGeo, spawnMat);
    spawnMesh.rotation.x = -Math.PI / 2;
    spawnMesh.position.set(world.spawns[0].x, 0.02, world.spawns[0].z);
    this.scene.add(spawnMesh);
  }

  render(dt, engine) {
    if (!this.renderer || !this.scene) return;
    const THREE = window.THREE;
    if (!THREE) return;

    // Update player meshes
    this._updatePlayerMeshes(engine, THREE);
    
    // Update target meshes
    this._updateTargetMeshes(engine, THREE);
    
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

  _updateTargetMeshes(engine, THREE) {
    if (!engine.targetManager) return;
    
    const currentIds = new Set();
    
    for (const target of engine.targetManager.targets) {
      currentIds.add(target.id);
      let mesh = this.targetMeshes.get(target.id);

      if (!mesh) {
        // Target: red cylinder on a stand
        const group = new THREE.Group();
        
        // Stand
        const standGeo = new THREE.CylinderGeometry(0.1, 0.1, 1.5, 8);
        const standMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
        const stand = new THREE.Mesh(standGeo, standMat);
        stand.position.y = 0.75;
        stand.castShadow = true;
        group.add(stand);
        
        // Target body
        const bodyGeo = new THREE.CylinderGeometry(0.4, 0.4, 1.2, 16);
        const bodyMat = new THREE.MeshStandardMaterial({
          color: 0xff0000,
          roughness: 0.6,
          emissive: 0x330000,
        });
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.position.y = 1.8;
        body.castShadow = true;
        group.add(body);
        
        mesh = group;
        this.scene.add(mesh);
        this.targetMeshes.set(target.id, mesh);
      }

      mesh.position.set(target.x, 0, target.z);
      
      // Update target appearance based on health
      if (!target.alive) {
        mesh.children[1].material.color.set(0x444444);
        mesh.children[1].material.emissive.set(0x000000);
        mesh.children[1].scale.set(1, 0.3, 1);
        mesh.children[1].position.y = 0.3;
      } else {
        mesh.children[1].material.color.set(0xff0000);
        mesh.children[1].material.emissive.set(0x330000);
        mesh.children[1].scale.set(1, 1, 1);
        mesh.children[1].position.y = 1.8;
      }
    }

    // Remove stale target meshes
    for (const [id, mesh] of this.targetMeshes) {
      if (!currentIds.has(id)) {
        this.scene.remove(mesh);
        mesh.traverse(child => {
          if (child.geometry) child.geometry.dispose();
          if (child.material) child.material.dispose();
        });
        this.targetMeshes.delete(id);
      }
    }
  }

  _updateCamera(engine) {
    if (!this.camera || !engine.world) return;

    if (this.mode === 'topdown') {
      const cx = engine.world.worldW / 2;
      const cz = engine.world.worldD / 2;
      this.camera.position.set(cx, 60, cz + 30);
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
