/* ══════════════════════════════════════════════════
   PHROX DEV — app.js
   Three.js Background + Scroll Animations + UI
   ══════════════════════════════════════════════════ */

'use strict';

/* ──────────────────────────────────────────────────
   1. THREE.JS PARTICLE NETWORK BACKGROUND
   ──────────────────────────────────────────────────*/
(function initThreeJS() {
  const canvas = document.getElementById('bg-canvas');
  if (!canvas || typeof THREE === 'undefined') return;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 1000);
  camera.position.z = 60;

  /* ── Particle System ── */
  const PARTICLE_COUNT = 280;
  const positions = new Float32Array(PARTICLE_COUNT * 3);
  const colors    = new Float32Array(PARTICLE_COUNT * 3);
  const sizes     = new Float32Array(PARTICLE_COUNT);
  const velocities = [];

  const colorPalette = [
    new THREE.Color(0xff4500),   // fire orange
    new THREE.Color(0xff3300),   // fire red
    new THREE.Color(0x00f3ff),   // cyan
    new THREE.Color(0xffaa00),   // fire yellow
    new THREE.Color(0x003344),   // dark cyan
  ];

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const i3 = i * 3;
    const spread = 130;
    positions[i3]     = (Math.random() - 0.5) * spread;
    positions[i3 + 1] = (Math.random() - 0.5) * spread;
    positions[i3 + 2] = (Math.random() - 0.5) * 60;

    const col = colorPalette[Math.floor(Math.random() * colorPalette.length)];
    colors[i3]     = col.r;
    colors[i3 + 1] = col.g;
    colors[i3 + 2] = col.b;

    sizes[i] = Math.random() * 1.6 + 0.4;

    velocities.push({
      x: (Math.random() - 0.5) * 0.012,
      y: (Math.random() - 0.5) * 0.012,
      z: 0,
    });
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color',    new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('size',     new THREE.BufferAttribute(sizes, 1));

  /* Round particle shader */
  const particleMaterial = new THREE.ShaderMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime:   { value: 0 },
      uMouse:  { value: new THREE.Vector2(0, 0) },
    },
    vertexShader: `
      attribute float size;
      varying vec3 vColor;
      uniform float uTime;
      uniform vec2 uMouse;
      void main() {
        vColor = color;
        vec3 pos = position;
        float wave = sin(uTime * 0.4 + pos.x * 0.05 + pos.y * 0.05) * 0.8;
        pos.z += wave;
        // subtle mouse parallax
        pos.x += uMouse.x * (pos.z * 0.002);
        pos.y += uMouse.y * (pos.z * 0.002);
        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_PointSize = size * (280.0 / -mvPosition.z);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float dist = length(uv);
        if (dist > 0.5) discard;
        float alpha = 1.0 - smoothstep(0.2, 0.5, dist);
        gl_FragColor = vec4(vColor, alpha * 0.55);
      }
    `,
  });

  const particleSystem = new THREE.Points(geometry, particleMaterial);
  scene.add(particleSystem);

  /* ── Connection Lines ── */
  const lineMat = new THREE.LineBasicMaterial({
    color: 0x00f3ff,
    transparent: true,
    opacity: 0.06,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const lineGeo = new THREE.BufferGeometry();
  const linePositions = [];
  const MAX_DIST = 22;

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    for (let j = i + 1; j < PARTICLE_COUNT; j++) {
      const i3 = i * 3, j3 = j * 3;
      const dx = positions[i3]     - positions[j3];
      const dy = positions[i3 + 1] - positions[j3 + 1];
      const dz = positions[i3 + 2] - positions[j3 + 2];
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (dist < MAX_DIST) {
        linePositions.push(
          positions[i3], positions[i3 + 1], positions[i3 + 2],
          positions[j3], positions[j3 + 1], positions[j3 + 2]
        );
      }
    }
  }

  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePositions, 3));
  const lines = new THREE.LineSegments(lineGeo, lineMat);
  scene.add(lines);

  /* ── Mouse tracking ── */
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  document.addEventListener('mousemove', (e) => {
    mouse.tx = (e.clientX / window.innerWidth  - 0.5) * 2;
    mouse.ty = -(e.clientY / window.innerHeight - 0.5) * 2;
  });

  /* ── Resize ── */
  function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }
  window.addEventListener('resize', onResize);
  onResize();

  /* ── Animation loop ── */
  let clock = 0;
  function animate() {
    requestAnimationFrame(animate);
    clock += 0.016;

    // Smooth mouse
    mouse.x += (mouse.tx - mouse.x) * 0.04;
    mouse.y += (mouse.ty - mouse.y) * 0.04;

    particleMaterial.uniforms.uTime.value  = clock;
    particleMaterial.uniforms.uMouse.value = new THREE.Vector2(mouse.x, mouse.y);

    // Drift particles
    const posAttr = geometry.getAttribute('position');
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const i3 = i * 3;
      posAttr.array[i3]     += velocities[i].x;
      posAttr.array[i3 + 1] += velocities[i].y;

      // Wrap edges
      if (posAttr.array[i3]     >  65) posAttr.array[i3]     = -65;
      if (posAttr.array[i3]     < -65) posAttr.array[i3]     =  65;
      if (posAttr.array[i3 + 1] >  65) posAttr.array[i3 + 1] = -65;
      if (posAttr.array[i3 + 1] < -65) posAttr.array[i3 + 1] =  65;
    }
    posAttr.needsUpdate = true;

    // Subtle camera drift on mouse
    camera.position.x += (mouse.x * 4 - camera.position.x) * 0.03;
    camera.position.y += (mouse.y * 4 - camera.position.y) * 0.03;
    camera.lookAt(scene.position);

    renderer.render(scene, camera);
  }
  animate();
})();


/* ──────────────────────────────────────────────────
   2. NAVIGATION
   ──────────────────────────────────────────────────*/
(function initNav() {
  const navbar  = document.getElementById('navbar');
  const ham     = document.getElementById('hamburger');
  const navMenu = document.getElementById('nav-links');
  const links   = document.querySelectorAll('.nav-link');

  // Scroll state
  window.addEventListener('scroll', () => {
    navbar.classList.toggle('scrolled', window.scrollY > 30);
    updateActiveLink();
  }, { passive: true });

  // Hamburger
  if (ham) {
    ham.addEventListener('click', () => {
      const open = navMenu.classList.toggle('open');
      ham.setAttribute('aria-expanded', open);
      ham.querySelectorAll('span').forEach((s, i) => {
        if (open) {
          if (i === 0) s.style.transform = 'translateY(7px) rotate(45deg)';
          if (i === 1) s.style.opacity   = '0';
          if (i === 2) s.style.transform = 'translateY(-7px) rotate(-45deg)';
        } else {
          s.style.transform = '';
          s.style.opacity   = '';
        }
      });
    });
  }

  // Close on link click (mobile)
  links.forEach(link => {
    link.addEventListener('click', () => {
      if (navMenu.classList.contains('open')) {
        navMenu.classList.remove('open');
        ham.querySelectorAll('span').forEach(s => { s.style.transform = ''; s.style.opacity = ''; });
      }
    });
  });

  // Active link tracking
  const sections = ['home','services','work','contact'].map(id => document.getElementById(id)).filter(Boolean);

  function updateActiveLink() {
    const scrollY = window.scrollY + 100;
    let current = sections[0]?.id || 'home';
    sections.forEach(sec => { if (scrollY >= sec.offsetTop) current = sec.id; });
    links.forEach(l => {
      l.classList.toggle('active', l.getAttribute('href') === `#${current}`);
    });
  }

  updateActiveLink();
})();


/* ──────────────────────────────────────────────────
   3. SCROLL REVEAL ANIMATIONS
   ──────────────────────────────────────────────────*/
(function initScrollReveal() {
  const items = document.querySelectorAll('[data-reveal]');
  if (!items.length) return;

  // Delay via data-delay attr
  items.forEach(el => {
    const delay = el.dataset.delay;
    if (delay) el.style.transitionDelay = `${delay}ms`;
  });

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

  items.forEach(el => observer.observe(el));
})();


/* ──────────────────────────────────────────────────
   4. COUNT-UP ANIMATION (Hero Stats)
   ──────────────────────────────────────────────────*/
(function initCountUp() {
  const nums = document.querySelectorAll('.stat-num[data-count]');
  if (!nums.length) return;

  function easeOutQuart(t) { return 1 - Math.pow(1 - t, 4); }

  function animateNum(el) {
    const target = parseInt(el.dataset.count, 10);
    const duration = 1400;
    const start = performance.now();

    function tick(now) {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      el.textContent = Math.round(easeOutQuart(progress) * target);
      if (progress < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  const obs = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        animateNum(entry.target);
        obs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.5 });

  nums.forEach(el => obs.observe(el));
})();


/* ──────────────────────────────────────────────────
   5. FIRE PARTICLES AROUND AVATAR
   ──────────────────────────────────────────────────*/
(function initFireParticles() {
  const container = document.getElementById('fire-particles');
  if (!container) return;

  const PARTICLE_COUNT = 22;
  const particles = [];

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const p = document.createElement('div');
    p.className = 'fire-particle';

    const size  = Math.random() * 6 + 3;
    const hue   = Math.floor(Math.random() * 40 + 10); // yellow → orange range
    const sat   = 100;
    const light = Math.floor(Math.random() * 20 + 50);

    // Distribute around the edges
    const angle  = (i / PARTICLE_COUNT) * 360;
    const radius = Math.random() * 30 + 40;
    const x = 50 + Math.cos((angle * Math.PI) / 180) * radius;
    const y = 50 + Math.sin((angle * Math.PI) / 180) * radius;

    Object.assign(p.style, {
      width:  `${size}px`,
      height: `${size}px`,
      left:   `${x}%`,
      top:    `${y}%`,
      background: `hsl(${hue}, ${sat}%, ${light}%)`,
      boxShadow: `0 0 ${size * 2}px hsl(${hue}, 100%, ${light + 10}%)`,
      animationDuration:  `${Math.random() * 1.2 + 0.8}s`,
      animationDelay:     `${Math.random() * 1.5}s`,
    });

    container.appendChild(p);
    particles.push(p);
  }
})();


/* ──────────────────────────────────────────────────
   6. SERVICE CARD MAGNETIC HOVER
   ──────────────────────────────────────────────────*/
(function initCardMagnetic() {
  const cards = document.querySelectorAll('.service-card');

  cards.forEach(card => {
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      const cx   = rect.left + rect.width  / 2;
      const cy   = rect.top  + rect.height / 2;
      const dx   = (e.clientX - cx) / (rect.width  / 2);
      const dy   = (e.clientY - cy) / (rect.height / 2);

      card.style.transform = `
        translateY(-8px)
        rotateX(${-dy * 4}deg)
        rotateY(${dx * 4}deg)
      `;
    });

    card.addEventListener('mouseleave', () => {
      card.style.transform = '';
      card.style.transition = '0.5s cubic-bezier(0.4,0,0.2,1)';
      setTimeout(() => { card.style.transition = ''; }, 500);
    });
  });
})();


/* ──────────────────────────────────────────────────
   7. AVATAR IMAGE LOAD FALLBACK
   ──────────────────────────────────────────────────*/
(function initAvatarFallback() {
  const img = document.getElementById('avatar-img');
  if (!img) return;

  // If the src fails (e.g. direct file open without server),
  // replace with a stylized CSS placeholder
  img.addEventListener('error', () => {
    const frame = img.parentElement;
    img.style.display = 'none';

    const placeholder = document.createElement('div');
    Object.assign(placeholder.style, {
      width: '100%',
      height: '100%',
      background: `
        radial-gradient(circle at 35% 35%, rgba(255,69,0,0.3), transparent 60%),
        radial-gradient(circle at 65% 65%, rgba(0,243,255,0.15), transparent 60%),
        linear-gradient(135deg, #1a0505 0%, #0a0505 100%)
      `,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    });

    placeholder.innerHTML = `
      <svg width="80" height="80" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="40" cy="28" r="16" stroke="#ff4500" stroke-width="1.5" fill="rgba(255,69,0,0.1)"/>
        <path d="M12 68C12 52 26 44 40 44C54 44 68 52 68 68" stroke="#ff4500" stroke-width="1.5" stroke-linecap="round" fill="none"/>
        <circle cx="40" cy="28" r="8" fill="rgba(0,243,255,0.15)"/>
      </svg>
    `;

    frame.appendChild(placeholder);
  });
})();


/* ──────────────────────────────────────────────────
   8. SMOOTH SCROLL OFFSET (for sticky nav)
   ──────────────────────────────────────────────────*/
(function initSmoothScroll() {
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', (e) => {
      const target = document.querySelector(anchor.getAttribute('href'));
      if (!target) return;
      e.preventDefault();
      const navH = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--nav-h'), 10) || 72;
      const top  = target.getBoundingClientRect().top + window.scrollY - navH;
      window.scrollTo({ top, behavior: 'smooth' });
    });
  });
})();
