// State and data
const NASA_API_KEY = 'fgAPk0kJBBRbl0mlqNgOV5ElDCqnKXBYcopTgMiT';
let asteroidDatabase = [];
const fictionalDefaults = [
  { id: 'apophis', name: '99942 Apophis (sample)', diameter_km: 0.375, velocity_ms: 31000 },
  { id: 'bennu', name: '101955 Bennu (sample)', diameter_km: 0.49, velocity_ms: 28000 },
  { id: 'city-buster', name: 'City Destroyer (fictional)', diameter_km: 1.5, velocity_ms: 42000 },
  { id: 'global-event', name: 'Global Event (fictional)', diameter_km: 10, velocity_ms: 55000 }
];
let isLoadingAsteroids = false;

let selectedAsteroidId = null;

// DOM references
const landingSection = document.getElementById('landing');
const featuresSection = document.getElementById('features');
const simulatorMain = document.getElementById('simulator');
const launchBtn = document.getElementById('launchBtn');
const skipIntroBtn = document.getElementById('skipIntroBtn');
const navHomeBtn = document.getElementById('navHome');
const navSimulatorBtn = document.getElementById('navSimulator');

const asteroidListEl = document.getElementById('asteroidList');
const asteroidSearchEl = document.getElementById('asteroidSearch');
const visualizeBtn = document.getElementById('visualizeBtn');
const visualizeFab = document.getElementById('visualizeFab');

const metricClass = document.getElementById('metricClass');
const metricEnergy = document.getElementById('metricEnergy');
const metricCrater = document.getElementById('metricCrater');
const metricDamage = document.getElementById('metricDamage');
const metricShock = document.getElementById('metricShock');
// Bottom bar mirrors
const barClass = document.getElementById('barClass');
const barEnergy = document.getElementById('barEnergy');
const barCrater = document.getElementById('barCrater');
const barDamage = document.getElementById('barDamage');
const barShock = document.getElementById('barShock');

// Utility formatting
function formatNumber(num) {
  try {
    return new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(num);
  } catch (_) {
    return String(Math.round(num * 100) / 100);
  }
}

// Physics approximations
// Moving stars animation for home
window.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('starfield');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let w = window.innerWidth;
  let h = window.innerHeight;
  canvas.width = w;
  canvas.height = h;
  // More stars, varied size, color, and twinkle
  const stars = Array.from({length: 180}, () => ({
    x: Math.random() * w,
    y: Math.random() * h,
    r: Math.random() * 1.8 + 0.2,
    speed: Math.random() * 0.3 + 0.1,
    baseAlpha: Math.random() * 0.5 + 0.5,
    twinkle: Math.random() * 2 * Math.PI,
    color: Math.random() < 0.85 ? '#fff' : (Math.random() < 0.5 ? '#ffeedd' : '#aeefff')
  }));
  function animate() {
    ctx.clearRect(0, 0, w, h);
    const t = performance.now() * 0.002;
    for (const star of stars) {
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, 2 * Math.PI);
      // Twinkle effect
      const alpha = star.baseAlpha + 0.3 * Math.sin(t + star.twinkle);
      ctx.globalAlpha = Math.max(0.3, Math.min(1, alpha));
      ctx.fillStyle = star.color;
      ctx.shadowColor = star.color;
      ctx.shadowBlur = star.r * 4;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
      star.y += star.speed;
      if (star.y > h) { star.y = 0; star.x = Math.random() * w; }
    }
    requestAnimationFrame(animate);
  }
  animate();
  window.addEventListener('resize', () => {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w;
    canvas.height = h;
  });
});
function computeImpact(asteroid) {
  const diameterMeters = asteroid.diameter_km * 1000;
  const radiusMeters = diameterMeters / 2;
  const densityKgPerM3 = 3000;
  const volumeM3 = (4 / 3) * Math.PI * Math.pow(radiusMeters, 3);
  const massKg = volumeM3 * densityKgPerM3;
  const velocity = asteroid.velocity_ms;
  const kineticEnergyJoules = 0.5 * massKg * velocity * velocity;
  const megatonTNTJoules = 4.184e15;
  const energyMegatons = kineticEnergyJoules / megatonTNTJoules;

  const craterDiameterKm = Math.max(0.2, asteroid.diameter_km * 18);
  const damageRadiusKm = 6 * Math.cbrt(Math.max(0.001, energyMegatons));
  const shockwaveRangeKm = 12 * Math.cbrt(Math.max(0.001, energyMegatons));

  let impactClass = 'Minor Event';
  if (energyMegatons > 1 && energyMegatons <= 100) impactClass = 'City Destroyer';
  if (energyMegatons > 100 && energyMegatons <= 10000) impactClass = 'Regional Devastation';
  if (energyMegatons > 10000) impactClass = 'Global Event';

  return { impactClass, energyMegatons, craterDiameterKm, damageRadiusKm, shockwaveRangeKm };
}

function updateMetrics(asteroid) {
  const r = computeImpact(asteroid);
  if (metricClass) metricClass.textContent = r.impactClass;
  if (metricEnergy) metricEnergy.textContent = `${formatNumber(r.energyMegatons)} Mt TNT`;
  if (metricCrater) metricCrater.textContent = `${formatNumber(r.craterDiameterKm)} km`;
  if (metricDamage) metricDamage.textContent = `${formatNumber(r.damageRadiusKm)} km`;
  if (metricShock) metricShock.textContent = `${formatNumber(r.shockwaveRangeKm)} km`;
  if (barClass) barClass.textContent = r.impactClass;
  if (barEnergy) barEnergy.textContent = `${formatNumber(r.energyMegatons)} Mt`;
  if (barCrater) barCrater.textContent = `${formatNumber(r.craterDiameterKm)} km`;
  if (barDamage) barDamage.textContent = `${formatNumber(r.damageRadiusKm)} km`;
  if (barShock) barShock.textContent = `${formatNumber(r.shockwaveRangeKm)} km`;
}

function renderAsteroidList() {
  asteroidListEl.innerHTML = '';
  if (isLoadingAsteroids) {
    const item = document.createElement('li');
    item.className = 'asteroid-item';
    item.innerHTML = '<span>Loading NASA data…</span><span class="asteroid-meta">please wait</span>';
    asteroidListEl.appendChild(item);
    return;
  }

  const source = asteroidDatabase.length ? asteroidDatabase : fictionalDefaults;
  const query = (asteroidSearchEl?.value || '').trim().toLowerCase();
  const filtered = query ? source.filter((a) => `${a.name}`.toLowerCase().includes(query)) : source;

  filtered.forEach((a) => {
    const item = document.createElement('li');
    item.className = 'asteroid-item';
    item.dataset.id = a.id;
    item.innerHTML = `
      <span>${a.name}</span>
      <span class="asteroid-meta">${a.diameter_km} km • ${Math.round(a.velocity_ms/1000)} km/s</span>
    `;
    item.addEventListener('click', () => {
      document.querySelectorAll('.asteroid-item').forEach((el) => el.classList.remove('active'));
      item.classList.add('active');
      selectedAsteroidId = a.id;
      updateMetrics(a);
      visualizeBtn.disabled = false;
      if (visualizeFab) visualizeFab.disabled = false;
    });
    asteroidListEl.appendChild(item);
  });
}

// NASA NEO integration
async function fetchNasaFeed(apiKey) {
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const dd = String(today.getDate()).padStart(2, '0');
  const dateStr = `${yyyy}-${mm}-${dd}`;
  const url = `https://api.nasa.gov/neo/rest/v1/feed?start_date=${dateStr}&end_date=${dateStr}&api_key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`NASA feed ${res.status}`);
  const data = await res.json();
  const grouped = data.near_earth_objects || {};
  const items = Object.values(grouped).flat();
  return items;
}

function mapNeoToAsteroid(neo) {
  const id = neo.neo_reference_id || neo.id || `${neo.name}-${Math.random().toString(36).slice(2)}`;
  const name = neo.name || `NEO ${id}`;
  const diameterKm =
    neo.estimated_diameter?.kilometers?.estimated_diameter_max ||
    neo.estimated_diameter?.kilometers?.estimated_diameter_min || 0.1;
  const ca = Array.isArray(neo.close_approach_data) && neo.close_approach_data.length ? neo.close_approach_data[0] : null;
  const velKps = ca?.relative_velocity?.kilometers_per_second ? parseFloat(ca.relative_velocity.kilometers_per_second) : 20; // fallback 20 km/s
  const velocityMs = velKps * 1000;
  return { id: String(id), name, diameter_km: Number(diameterKm.toFixed(3)), velocity_ms: velocityMs };
}

async function loadAsteroidsFromNasa(preferStoredKey = true) {
  if (isLoadingAsteroids) return;
  isLoadingAsteroids = true;
  renderAsteroidList();
  try {
    let apiKey = NASA_API_KEY || (preferStoredKey ? (localStorage.getItem('nasa_api_key') || '') : '');
    if (!apiKey) apiKey = 'DEMO_KEY';
    let neos = await fetchNasaFeed(apiKey);
    if (!Array.isArray(neos) || neos.length === 0) throw new Error('Empty NEO list');
    // Sort by size desc and take top 25 for nicer list
    neos.sort((a, b) => {
      const ad = a.estimated_diameter?.kilometers?.estimated_diameter_max || 0;
      const bd = b.estimated_diameter?.kilometers?.estimated_diameter_max || 0;
      return bd - ad;
    });
    asteroidDatabase = neos.slice(0, 25).map(mapNeoToAsteroid);
  } catch (_) {
    // Fallback silently to samples
    asteroidDatabase = [];
  } finally {
    isLoadingAsteroids = false;
    renderAsteroidList();
  }
}

async function ensureNasaKeyAndReloadIfNeeded() {
  if (asteroidDatabase.length) return;
  if (NASA_API_KEY) {
    await loadAsteroidsFromNasa(true);
  } else {
    let apiKey = localStorage.getItem('nasa_api_key') || '';
    if (!apiKey) {
      apiKey = window.prompt('Enter your NASA API Key (or leave blank to use DEMO_KEY):', '') || '';
      if (apiKey) {
        try { localStorage.setItem('nasa_api_key', apiKey); } catch (_) {}
      }
    }
    await loadAsteroidsFromNasa(true);
  }
}

// GSAP interactions
function setupAnimations() {
  [launchBtn, visualizeBtn, visualizeFab].filter(Boolean).forEach((btn) => {
    btn.addEventListener('mouseenter', () => gsap.to(btn, { duration: 0.2, scale: 1.03 }));
    btn.addEventListener('mouseleave', () => gsap.to(btn, { duration: 0.2, scale: 1.0 }));
  });

  launchBtn.addEventListener('click', () => {
    const tl = gsap.timeline();
    tl.to('#landing', { duration: 0.4, opacity: 0, y: -20, ease: 'power2.in' })
      .set('#landing', { display: 'none' })
      .to('#features', { duration: 0.3, opacity: 0, display: 'none' }, '<')
      .set('#simulator', { display: 'grid' })
      .fromTo('#simulator', { opacity: 0, y: 20 }, { duration: 0.5, opacity: 1, y: 0, ease: 'power2.out' })
      .call(() => {
        onResize();
        renderer.setAnimationLoop(animate);
        // Load NASA data when simulator opens (uses stored key or DEMO_KEY)
        ensureNasaKeyAndReloadIfNeeded();
        try { document.body.classList.add('no-scroll'); } catch (_) {}
      });
  });

  // Skip intro: jump straight to simulator without animations
  if (skipIntroBtn) {
    skipIntroBtn.addEventListener('click', () => {
      landingSection.style.display = 'none';
      featuresSection.style.display = 'none';
      simulatorMain.style.display = 'grid';
      simulatorMain.style.opacity = '1';
      onResize();
      renderer.setAnimationLoop(animate);
      ensureNasaKeyAndReloadIfNeeded();
      try { document.body.classList.add('no-scroll'); } catch (_) {}
      window.scrollTo({ top: 0, behavior: 'instant' });
    });
  }

  // Header nav buttons
  if (navHomeBtn) {
    navHomeBtn.addEventListener('click', () => {
      simulatorMain.style.display = 'none';
      landingSection.style.display = '';
      featuresSection.style.display = '';
      gsap.to('#landing', { opacity: 1, duration: 0.2 });
      gsap.to('#features', { opacity: 1, duration: 0.2 });
      try { document.body.classList.remove('no-scroll'); } catch (_) {}
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }
  if (navSimulatorBtn) {
    navSimulatorBtn.addEventListener('click', () => {
      landingSection.style.display = 'none';
      featuresSection.style.display = 'none';
      simulatorMain.style.display = 'grid';
      simulatorMain.style.opacity = '1';
      onResize();
      renderer.setAnimationLoop(animate);
      ensureNasaKeyAndReloadIfNeeded();
      try { document.body.classList.add('no-scroll'); } catch (_) {}
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }
}

// Three.js setup
let scene, camera, renderer, earthMesh, pointLight, nightMesh, sunLight, cloudsMesh, atmosphereMesh, outerAtmosphere;
let starLayers = [];
const canvas = document.getElementById('scene');

function initThree() {
  scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x000000, 60, 140);

  const aspect = window.innerWidth / window.innerHeight;
  camera = new THREE.PerspectiveCamera(55, aspect, 0.1, 2000);
  camera.position.set(0, 0, 38);

  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.4;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const ambient = new THREE.AmbientLight(0xffffff, 0.4);
  scene.add(ambient);

  sunLight = new THREE.DirectionalLight(0xffffff, 1.2);
  sunLight.position.set(25, 15, 25);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 0.5;
  sunLight.shadow.camera.far = 50;
  scene.add(sunLight);

  pointLight = new THREE.PointLight(0xffffff, 0.6, 0, 3);
  pointLight.position.set(20, 12, 20);
  scene.add(pointLight);

  // Add rim lighting for better definition
  const rimLight = new THREE.DirectionalLight(0xffffff, 0.3);
  rimLight.position.set(-20, -10, -20);
  scene.add(rimLight);

  const earthGeometry = new THREE.SphereGeometry(12, 64, 64);
  const loader = new THREE.TextureLoader();
  loader.crossOrigin = 'anonymous';

  const urls = {
    color: 'https://threejs.org/examples/textures/planets/earth_atmos_2048.jpg',
    normal: 'https://threejs.org/examples/textures/planets/earth_normal_2048.jpg',
    spec: 'https://threejs.org/examples/textures/planets/earth_specular_2048.jpg',
    night: 'https://threejs.org/examples/textures/planets/earth_lights_2048.png'
  };

  let texColor, texNormal, texSpec, texNight;
  try {
    texColor = loader.load(urls.color);
    texColor.colorSpace = THREE.SRGBColorSpace;
    texNormal = loader.load(urls.normal);
    texSpec = loader.load(urls.spec);
    texNight = loader.load(urls.night);
    texNight.colorSpace = THREE.SRGBColorSpace;
  } catch (_) {}

  const fallbackMaterial = new THREE.MeshStandardMaterial({ 
    color: 0x888888, 
    roughness: 0.7, 
    metalness: 0.2,
    envMapIntensity: 0.3
  });
  const earthMaterial = (texColor)
    ? new THREE.MeshStandardMaterial({ 
        map: texColor, 
        normalMap: texNormal || null, 
        roughness: 0.6, 
        metalness: 0.2,
        envMapIntensity: 0.4,
        emissive: new THREE.Color(0x224422), // subtle greenish glow
        emissiveIntensity: 0.07
      })
    : fallbackMaterial;
  earthMesh = new THREE.Mesh(earthGeometry, earthMaterial);
  earthMesh.castShadow = true;
  earthMesh.receiveShadow = true;
  scene.add(earthMesh);

  // Add subtle night lights overlay (if available)
  if (texNight) {
    const nightMat = new THREE.MeshBasicMaterial({ map: texNight, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false });
    nightMesh = new THREE.Mesh(earthGeometry.clone(), nightMat);
    scene.add(nightMesh);
  } else {
    nightMesh = null;
  }

  // Clouds layer - simplified without external texture
  try {
    const cloudsMat = new THREE.MeshBasicMaterial({ 
      color: 0xffffff, // white clouds
      transparent: true, 
      opacity: 0.12, 
      depthWrite: false 
    });
    cloudsMesh = new THREE.Mesh(new THREE.SphereGeometry(12.12, 64, 64), cloudsMat);
    scene.add(cloudsMesh);
  } catch (_) { cloudsMesh = null; }

  // Atmosphere glow - enhanced
  atmosphereMesh = new THREE.Mesh(
    new THREE.SphereGeometry(12.4, 48, 48),
    new THREE.MeshBasicMaterial({ 
      color: 0x88ccee, // soft blue atmosphere
      transparent: true, 
      opacity: 0.07, 
      blending: THREE.AdditiveBlending, 
      depthWrite: false 
    })
  );
  scene.add(atmosphereMesh);

  // Add outer atmosphere ring for depth
  outerAtmosphere = new THREE.Mesh(
    new THREE.SphereGeometry(12.6, 32, 32),
    new THREE.MeshBasicMaterial({ 
      color: 0xffffff, 
      transparent: true, 
      opacity: 0.03, 
      blending: THREE.AdditiveBlending, 
      depthWrite: false 
    })
  );
  scene.add(outerAtmosphere);

  // Enhanced starfield with varying sizes and brightness

  // CSS stars are now handled in styles.css

  // Drag to rotate
  let isDragging = false;
  let previousMousePosition = { x: 0, y: 0 };

  canvas.addEventListener('mousedown', (e) => { isDragging = true; previousMousePosition = { x: e.clientX, y: e.clientY }; });
  window.addEventListener('mouseup', () => { isDragging = false; });
  window.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    const deltaMove = { x: e.clientX - previousMousePosition.x, y: e.clientY - previousMousePosition.y };
    const rotationSpeed = 0.005;
    earthMesh.rotation.y += deltaMove.x * rotationSpeed;
    earthMesh.rotation.x += deltaMove.y * rotationSpeed;
    if (nightMesh) nightMesh.rotation.copy(earthMesh.rotation);
    if (cloudsMesh) cloudsMesh.rotation.copy(earthMesh.rotation);
    if (atmosphereMesh) atmosphereMesh.rotation.copy(earthMesh.rotation);
    if (outerAtmosphere) outerAtmosphere.rotation.copy(earthMesh.rotation);
    previousMousePosition = { x: e.clientX, y: e.clientY };
  });

  // Zoom - only when mouse is over the canvas
  canvas.addEventListener('wheel', (e) => {
    const delta = Math.sign(e.deltaY);
    camera.position.z = THREE.MathUtils.clamp(camera.position.z + delta * 1.5, 16, 120);
  }, { passive: true });

  window.addEventListener('resize', onResize);
}

function createStarLayers() {
  console.log('Creating star layers...');
  
  // Create a simple, highly visible star field first
  const starGeo = new THREE.BufferGeometry();
  const starCount = 3000;
  const positions = new Float32Array(starCount * 3);
  
  for (let i = 0; i < starCount; i++) {
    const r = 200 + Math.random() * 1000;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos((Math.random() * 2) - 1);
    
    positions[i*3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i*3+1] = r * Math.sin(phi) * Math.sin(theta);
    positions[i*3+2] = r * Math.cos(phi);
  }
  
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  
  const starMat = new THREE.PointsMaterial({ 
    color: 0xffffff,
    size: 3.0, 
    sizeAttenuation: false, 
    transparent: true, 
    opacity: 1.0
  });
  
  const stars = new THREE.Points(starGeo, starMat);
  stars.userData = { 
    speed: 0.003, 
    originalPositions: positions.slice()
  };
  
  scene.add(stars);
  starLayers.push(stars);
  
  console.log('Star layers created:', starLayers.length);
  console.log('Stars added to scene, total objects:', scene.children.length);
}

function onResize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
}

function animate() {
  // Animate Earth rotation
  earthMesh.rotation.y += 0.0018;
  if (nightMesh) nightMesh.rotation.copy(earthMesh.rotation);
  if (cloudsMesh) cloudsMesh.rotation.copy(earthMesh.rotation);
  if (atmosphereMesh) atmosphereMesh.rotation.copy(earthMesh.rotation);
  if (outerAtmosphere) outerAtmosphere.rotation.copy(earthMesh.rotation);
  
  renderer.render(scene, camera);
}

// Impact visualization helpers
function getImpactPointOnVisibleHemisphere() {
  const earthRadius = 12;
  const toEarth = new THREE.Vector3().subVectors(earthMesh.position, camera.position).normalize();
  // Impact slightly offset for visual interest
  const yaw = (Math.random() - 0.5) * 0.5;
  const pitch = (Math.random() - 0.5) * 0.3;
  const euler = new THREE.Euler(pitch, yaw, 0, 'YXZ');
  toEarth.applyEuler(euler).normalize();
  const point = new THREE.Vector3().copy(earthMesh.position).add(toEarth.multiplyScalar(earthRadius));
  return point;
}

function kmToSceneRingRadius(kilometers) {
  const earthRadius = 12; // scene units
  const earthRadiusKm = 6371; // real km
  const theta = THREE.MathUtils.clamp(kilometers / earthRadiusKm, 0, Math.PI / 2);
  const proj = Math.tan(theta) * earthRadius; // tangent plane approximation
  return THREE.MathUtils.clamp(proj, 0.01, 200);
}

function createSurfaceRing(impactPoint, radiusKm, color, lifetimeSec) {
  const normal = new THREE.Vector3().subVectors(impactPoint, earthMesh.position).normalize();
  const base = kmToSceneRingRadius(radiusKm);
  const ringGeo = new THREE.RingGeometry(Math.max(0.001, base * 0.2), base * 0.2, 96);
  const ringMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide, emissive: color });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
  ring.quaternion.copy(quat);
  ring.position.copy(impactPoint);
  scene.add(ring);
  const dur = lifetimeSec || 1.6;
  // Animate expansion and fade
  gsap.to(ring.scale, {
    x: base / (base * 0.2),
    y: base / (base * 0.2),
    duration: dur,
    ease: 'power2.out',
    onComplete: () => {
      // Remove ring after scale animation in case opacity animation fails
      scene.remove(ring);
      ring.geometry.dispose();
      ring.material.dispose();
    }
  });
  gsap.to(ring.material, {
    opacity: 0,
    duration: dur,
    ease: 'power2.out',
    delay: 0.1
  });
  // Play boom sound
  try {
    const boom = new Audio('https://cdn.pixabay.com/audio/2022/03/15/audio_115b6c7b7b.mp3');
    boom.volume = 0.25;
    boom.play();
  } catch (_) {}
  return ring;
}

function createFlash(impactPoint) {
  const flashGeo = new THREE.SphereGeometry(0.3, 16, 16);
  const flashMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 });
  const flash = new THREE.Mesh(flashGeo, flashMat);
  flash.position.copy(impactPoint);
  scene.add(flash);
  gsap.to(flash.scale, { x: 20, y: 20, z: 20, duration: 0.5, ease: 'power3.out' });
  gsap.to(flash.material, { opacity: 0, duration: 0.6, ease: 'power2.in', delay: 0.1, onComplete: () => { scene.remove(flash); flash.geometry.dispose(); flash.material.dispose(); } });
}

function createAsteroidMesh(diameterKm) {
  const radius = Math.max(0.03, Math.min(0.8, (diameterKm / 10) * 0.8));
  const geo = new THREE.IcosahedronGeometry(radius, 2);
  const mat = new THREE.MeshStandardMaterial({ 
    color: 0x777777, 
    roughness: 0.8, 
    metalness: 0.3,
    envMapIntensity: 0.2
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;

  // Add a simple trail using line segments
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(60), 3));
  const trailMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 });
  const trail = new THREE.Line(trailGeo, trailMat);
  trail.userData = { index: 0 };
  mesh.add(trail);

  mesh.userData.updateTrail = function updateTrail() {
    const pos = trail.geometry.attributes.position.array;
    for (let i = pos.length - 3; i >= 3; i--) pos[i] = pos[i - 3];
    pos[0] = mesh.position.x;
    pos[1] = mesh.position.y;
    pos[2] = mesh.position.z;
    trail.geometry.attributes.position.needsUpdate = true;
  };

  return mesh;
}

function simulateImpact(asteroid) {
  const earthRadius = 12;
  const impactPoint = getImpactPointOnVisibleHemisphere();
  const dir = new THREE.Vector3().subVectors(impactPoint, camera.position).normalize();
  const start = new THREE.Vector3().copy(impactPoint).add(dir.clone().multiplyScalar(140));

  const rock = createAsteroidMesh(asteroid.diameter_km);
  rock.position.copy(start);
  scene.add(rock);

  // Spin as it falls
  gsap.to(rock.rotation, { x: Math.random() * Math.PI * 4, y: Math.random() * Math.PI * 4, z: Math.random() * Math.PI * 2, duration: 2.5, ease: 'none', repeat: -1 });

  // Duration based on velocity; clamp for UX
  const distance = start.distanceTo(impactPoint);
  const duration = THREE.MathUtils.clamp((distance / Math.max(1000, asteroid.velocity_ms)) * 10, 0.8, 3.2);

  visualizeBtn.disabled = true;
  if (visualizeFab) visualizeFab.disabled = true;

  const baseLightIntensity = pointLight.intensity;
  gsap.to(rock.position, {
    x: impactPoint.x,
    y: impactPoint.y,
    z: impactPoint.z,
    duration,
    ease: 'power2.in',
    onUpdate: () => {
      // Subtle camera nudge
      camera.position.z = THREE.MathUtils.clamp(camera.position.z - 0.002, 16, 120);
      if (rock.userData.updateTrail) rock.userData.updateTrail();
    },
    onComplete: () => {
      // Impact effects
      const impactBurst = gsap.timeline();
      impactBurst.to(pointLight, { intensity: 2.0, duration: 0.12, ease: 'power2.out' })
                 .to(pointLight, { intensity: baseLightIntensity, duration: 0.35, ease: 'power2.in' }, '>-0.02');

      // Camera shake
      const shake = { x: camera.position.x, y: camera.position.y };
      gsap.fromTo(camera.position, { x: shake.x + 0.2, y: shake.y - 0.2 }, { x: shake.x, y: shake.y, duration: 0.35, ease: 'power2.out' });

      createFlash(impactPoint);
      
        // Big explosion sphere
        const explosionGeo = new THREE.SphereGeometry(0.3, 24, 24);
        const explosionMat = new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.85, emissive: 0xffa500 });
        const explosion = new THREE.Mesh(explosionGeo, explosionMat);
        explosion.position.copy(impactPoint);
        scene.add(explosion);
        gsap.to(explosion.scale, { x: 8, y: 8, z: 8, duration: 1.2, ease: 'power2.out' });
        gsap.to(explosion.material, { opacity: 0, duration: 1.2, ease: 'power2.out', onComplete: () => { scene.remove(explosion); explosion.geometry.dispose(); explosion.material.dispose(); } });
      
      
        // Particle burst
        try {
          const particleCount = 220;
          const pGeo = new THREE.BufferGeometry();
          const pPos = new Float32Array(particleCount * 3);
          for (let i = 0; i < particleCount; i++) {
            pPos[i*3] = impactPoint.x;
            pPos[i*3+1] = impactPoint.y;
            pPos[i*3+2] = impactPoint.z;
          }
          pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
          const pMat = new THREE.PointsMaterial({ color: 0xffe066, size: 1.2, transparent: true, opacity: 0.95, sizeAttenuation: true });
          const particles = new THREE.Points(pGeo, pMat);
          scene.add(particles);
          const dirs = new Float32Array(particleCount * 3);
          for (let i = 0; i < particleCount; i++) {
            const v = new THREE.Vector3((Math.random()-0.5), (Math.random()-0.5), (Math.random()-0.5)).normalize().multiplyScalar(THREE.MathUtils.randFloat(8, 22));
            dirs[i*3] = v.x; dirs[i*3+1] = v.y; dirs[i*3+2] = v.z;
          }
          const startTime = performance.now();
          function explode() {
            const t = (performance.now() - startTime) / 1000;
            const pos = pGeo.attributes.position.array;
            for (let i = 0; i < particleCount; i++) {
              pos[i*3] = impactPoint.x + dirs[i*3] * t;
              pos[i*3+1] = impactPoint.y + dirs[i*3+1] * t;
              pos[i*3+2] = impactPoint.z + dirs[i*3+2] * t;
            }
            pGeo.attributes.position.needsUpdate = true;
            pMat.opacity = Math.max(0, 0.95 - t * 0.8);
            if (t < 1.4) requestAnimationFrame(explode); else { scene.remove(particles); pGeo.dispose(); }
          }
          explode();
        } catch (_) {}
      
        // Layered sound effects
        try {
          const boom = new Audio('https://cdn.pixabay.com/audio/2022/03/15/audio_115b6c7b7b.mp3');
          boom.volume = 0.35;
          boom.play();
          setTimeout(() => {
            const rumble = new Audio('https://cdn.pixabay.com/audio/2022/10/16/audio_126b7b7b7b.mp3');
            rumble.volume = 0.18;
            rumble.play();
          }, 350);
        } catch (_) {}

      // Compute physics-driven effects
      const result = computeImpact(asteroid);
      const craterRadiusKm = Math.max(0.05, result.craterDiameterKm / 2);
      const damageRadiusKm = Math.max(0.05, result.damageRadiusKm);
      const shockRadiusKm = Math.max(0.05, result.shockwaveRangeKm);
        // Show newspaper drop-in after impact
        const newspaper = document.getElementById('newspaper');
        if (newspaper) {
          newspaper.style.display = 'block';
          newspaper.style.animation = 'none';
          // Force reflow to restart animation
          void newspaper.offsetWidth;
          newspaper.style.animation = 'newspaperDrop 1s cubic-bezier(.68,-0.55,.27,1.55) forwards';
        }

        // Fill modal with impact data
        document.getElementById('craterSize').textContent = result.craterDiameterKm.toFixed(2);
        document.getElementById('damageRadius').textContent = result.damageRadiusKm.toFixed(2);
        document.getElementById('shockwaveRange').textContent = result.shockwaveRangeKm.toFixed(2);
      
        // Random funny text
        const funnyTexts = [
          'Local pigeons say: "It was a blast!"',
          'Breaking: Meteor interrupts cat nap, cat unimpressed.',
          'Experts recommend: Duck and cover, then take a selfie!',
          'Asteroid impact: Free fireworks for everyone!',
          'Earth: 1, Asteroid: 0. But it was close!',
          'Meteor crash: Ice cream sales spike in crater zone.',
          'Aliens spotted leaving Yelp review: "Too explosive."',
          'Asteroid impact: Local squirrels demand hazard pay.',
          'Breaking: Meteor crash sets new record for loudest "boom".',
          'Asteroid: "I just wanted to say hi!"',
          'Meteor impact: Free parking in crater, limited time only.'
        ];
        const funnyText = funnyTexts[Math.floor(Math.random() * funnyTexts.length)];
        document.querySelector('.funny-text').textContent = funnyText;

        // Newspaper click handler
        if (newspaper && !newspaper._handlerAdded) {
          newspaper.addEventListener('click', function() {
            document.getElementById('newspaperModal').style.display = 'flex';
          });
          newspaper._handlerAdded = true;
        }
        // Modal close handler
        const closeBtn = document.getElementById('closeNewspaper');
        if (closeBtn && !closeBtn._handlerAdded) {
          closeBtn.addEventListener('click', function() {
            document.getElementById('newspaperModal').style.display = 'none';
          });
          closeBtn._handlerAdded = true;
        }

      // Rings: crater, damage, shockwave
      createSurfaceRing(impactPoint, craterRadiusKm, 0xffffff, 2.2);
      createSurfaceRing(impactPoint, damageRadiusKm, 0xcccccc, 2.6);
      createSurfaceRing(impactPoint, shockRadiusKm, 0x888888, 3.0);

      // Particle explosion
      try {
        const particleCount = 180;
        const pGeo = new THREE.BufferGeometry();
        const pPos = new Float32Array(particleCount * 3);
        for (let i = 0; i < particleCount; i++) {
          pPos[i*3] = impactPoint.x;
          pPos[i*3+1] = impactPoint.y;
          pPos[i*3+2] = impactPoint.z;
        }
        pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
        const pMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.8, transparent: true, opacity: 0.95, sizeAttenuation: true });
        const particles = new THREE.Points(pGeo, pMat);
        scene.add(particles);

        const dirs = new Float32Array(particleCount * 3);
        for (let i = 0; i < particleCount; i++) {
          const v = new THREE.Vector3((Math.random()-0.5), (Math.random()-0.5), (Math.random()-0.5)).normalize().multiplyScalar(THREE.MathUtils.randFloat(6, 16));
          dirs[i*3] = v.x; dirs[i*3+1] = v.y; dirs[i*3+2] = v.z;
        }
        const startTime = performance.now();
        function explode() {
          const t = (performance.now() - startTime) / 1000;
          const pos = pGeo.attributes.position.array;
          for (let i = 0; i < particleCount; i++) {
            pos[i*3] = impactPoint.x + dirs[i*3] * t;
            pos[i*3+1] = impactPoint.y + dirs[i*3+1] * t;
            pos[i*3+2] = impactPoint.z + dirs[i*3+2] * t;
          }
          pGeo.attributes.position.needsUpdate = true;
          pMat.opacity = Math.max(0, 0.95 - t * 0.8);
          if (t < 1.2) requestAnimationFrame(explode); else { scene.remove(particles); pGeo.dispose(); }
        }
        explode();
      } catch (_) {}

      // Earth jolt
      gsap.to(earthMesh.rotation, { x: earthMesh.rotation.x + 0.12, y: earthMesh.rotation.y + 0.18, duration: 0.35, ease: 'power3.out' });

      // HUD legend update
      try {
        const overlay = document.getElementById('overlay');
        const craterDepthKm = Math.max(0.02, result.craterDiameterKm * 0.2);
        const legendHtml = `
          <div><strong>Impact Class:</strong> ${result.impactClass}</div>
          <div><strong>Energy:</strong> ${formatNumber(result.energyMegatons)} Mt TNT</div>
          <div style="display:flex; gap:10px; align-items:center; margin-top:6px;">
            <span style="display:inline-block; width:10px; height:10px; background:#ffffff; border-radius:50%;"></span>
            <span>Crater: ${formatNumber(result.craterDiameterKm)} km diameter • ~${formatNumber(craterDepthKm)} km depth</span>
          </div>
          <div style="display:flex; gap:10px; align-items:center;">
            <span style="display:inline-block; width:10px; height:10px; background:#cccccc; border-radius:50%;"></span>
            <span>Damage radius: ${formatNumber(damageRadiusKm)} km</span>
          </div>
          <div style="display:flex; gap:10px; align-items:center;">
            <span style="display:inline-block; width:10px; height:10px; background:#888888; border-radius:50%;"></span>
            <span>Shockwave range: ${formatNumber(shockRadiusKm)} km</span>
          </div>
        `;
        const original = overlay.getAttribute('data-original') || '';
        if (!original) {
          overlay.setAttribute('data-original', overlay.innerHTML);
        }
        overlay.innerHTML = (original || overlay.innerHTML) + legendHtml;
        overlay.style.boxShadow = '0 0 40px rgba(255,255,255,0.25)';
        gsap.delayedCall(4, () => {
          const stored = overlay.getAttribute('data-original');
          if (stored) overlay.innerHTML = stored;
          overlay.style.boxShadow = '';
        });
      } catch (_) {}

      // Remove asteroid on impact
      scene.remove(rock);
      rock.geometry.dispose();
      rock.material.dispose();

      // Re-enable button shortly after
      gsap.delayedCall(0.5, () => { visualizeBtn.disabled = false; if (visualizeFab) visualizeFab.disabled = false; });
    }
  });
}

function visualizeImpact() {
  if (!selectedAsteroidId) return;
  const all = asteroidDatabase.length ? asteroidDatabase : fictionalDefaults;
  const asteroid = all.find((a) => a.id === selectedAsteroidId);
  if (!asteroid) return;
  simulateImpact(asteroid);
}

visualizeBtn.addEventListener('click', visualizeImpact);
if (visualizeFab) visualizeFab.addEventListener('click', visualizeImpact);

// Bootstrap
renderAsteroidList();
setupAnimations();
initThree();
// Preload NASA data in background (non-blocking). Will use provided key or DEMO_KEY.
loadAsteroidsFromNasa(true);

// Search binding
if (asteroidSearchEl) {
  asteroidSearchEl.addEventListener('input', () => {
    renderAsteroidList();
  });
}