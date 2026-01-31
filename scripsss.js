// app.js - Versión mejorada y segura (cliente).
// Mantiene las funciones y el deep-link a Free Fire intactos.
// NOTA: guardar claves en cliente es inseguro. EMBEDDED_KEY está aquí por conveniencia.

const EMBEDDED_KEY = "SIELZ-9f4b2c7d8a1e3f60"; // >> puede reemplazarse, el valor se pre-llena en el input (no se valida automáticamente)

(() => {
  "use strict";

  // ----- Utilidades -----
  const TIMEOUT_MS = 10000; // timeout para fetch

  function timeoutFetch(resource, options = {}) {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), TIMEOUT_MS);
    return fetch(resource, { signal: controller.signal, ...options })
      .finally(() => clearTimeout(id));
  }

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') node.className = v;
      else if (k === 'dataset') Object.assign(node.dataset, v);
      else if (k === 'text') node.textContent = v;
      else node.setAttribute(k, v);
    }
    children.forEach(c => node.appendChild(c));
    return node;
  }

  function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    const icon = document.getElementById('toastIcon');
    const msg = document.getElementById('toastMessage');
    if (!toast) return;
    toast.className = `active ${type}`;
    icon.textContent = type === 'success' ? '✓' : type === 'error' ? '✕' : '⟳';
    msg.textContent = message;
    setTimeout(() => toast.classList.remove('active'), 3000);
  }

  // ----- Canvas / Partículas -----
  const canvas = document.getElementById('neuralCanvas');
  const ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
  let particles = [];
  let animFrame = null;
  let particleCount = 80;

  function isMobileOrSmall() {
    return ('ontouchstart' in window) || window.innerWidth < 600;
  }

  function resizeCanvas() {
    if (!canvas || !ctx) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  function initParticles() {
    if (!ctx) return;
    // Reduce carga en móviles
    particleCount = isMobileOrSmall() ? 35 : 80;
    particles = [];
    for (let i = 0; i < particleCount; i++) particles.push(new Particle());
  }

  class Particle {
    constructor() {
      this.x = Math.random() * canvas.width;
      this.y = Math.random() * canvas.height;
      this.vx = (Math.random() - 0.5) * 0.5;
      this.vy = (Math.random() - 0.5) * 0.5;
      this.radius = Math.random() * 2 + 1;
    }
    update() {
      this.x += this.vx;
      this.y += this.vy;
      if (this.x < 0 || this.x > canvas.width) this.vx *= -1;
      if (this.y < 0 || this.y > canvas.height) this.vy *= -1;
    }
    draw() {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      ctx.fillStyle = '#1d44b8';
      ctx.fill();
    }
  }

  function connectParticles() {
    if (!ctx) return;
    const connectionDistance = 150;
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < connectionDistance) {
          const opacity = 1 - (dist / connectionDistance);
          ctx.beginPath();
          ctx.strokeStyle = `rgba(29, 68, 184, ${opacity * 0.25})`;
          ctx.lineWidth = 1;
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.stroke();
        }
      }
    }
  }

  function animate() {
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles.forEach(p => { p.update(); p.draw(); });
    connectParticles();
    animFrame = requestAnimationFrame(animate);
  }

  // Pausar animación cuando la pestaña no está visible
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (animFrame) cancelAnimationFrame(animFrame);
      animFrame = null;
    } else {
      if (!animFrame) animate();
    }
  });

  window.addEventListener('resize', () => {
    resizeCanvas();
    initParticles();
  });

  // Iniciar si el canvas está disponible
  if (ctx) {
    resizeCanvas();
    initParticles();
    // Respeta prefer-reduced-motion
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // no anim
    } else {
      animate();
    }
  }

  // ----- Lógica de validación de keys -----
  let currentKeyData = null;
  let countdownInterval = null;

  function clearCountdown() {
    if (countdownInterval) {
      clearInterval(countdownInterval);
      countdownInterval = null;
    }
  }

  function updateCountdown(expiry, el) {
    const now = new Date();
    const diff = expiry - now;
    if (diff <= 0) {
      el.textContent = 'Expirada';
      el.style.color = '#ef4444';
      setTimeout(() => logout(), 2000);
      return;
    }
    const d = Math.floor(diff / 86400000);
    const h = Math.floor((diff % 86400000) / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    el.textContent = `${d}d ${h}h ${m}m ${s}s restantes`;
  }

  function showKeyInfoLogin(expiry) {
    const info = document.getElementById('keyInfoLogin');
    const until = document.getElementById('validUntilLogin');
    const left = document.getElementById('timeLeftLogin');
    if (!info || !until || !left) return;
    info.classList.remove('hidden');

    if (expiry && expiry instanceof Date && !isNaN(expiry)) {
      until.textContent = expiry.toLocaleDateString('pt-BR') + ' às ' + expiry.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      updateCountdown(expiry, left);
      clearCountdown();
      countdownInterval = setInterval(() => updateCountdown(expiry, left), 1000);
    } else {
      until.textContent = 'Carregando...';
      left.textContent = 'Validando dados...';
    }
  }

  function logout() {
    // Limpiamos sesión local únicamente
    try { sessionStorage.removeItem('sielzada_key'); } catch (e) {}
    clearCountdown();
    showToast('Sessão encerrada', 'error');
    setTimeout(() => window.location.reload(), 1000);
  }

  async function validateKey(keyCode) {
    const btn = document.getElementById('loginBtn');
    try {
      if (btn) { btn.disabled = true; btn.textContent = 'Validando...'; }
      showToast('Validando chave...', 'loading');

      const res = await timeoutFetch(`/api/check_key/${encodeURIComponent(keyCode)}`, { headers: { 'Accept': 'application/json' } });
      if (!res.ok) {
        const txt = await res.text().catch(() => '');
        throw new Error(txt || `Erro: ${res.status}`);
      }
      const data = await res.json().catch(() => null);
      if (!data || data.status !== 'valid') {
        throw new Error((data && data.message) ? data.message : 'Key inválida ou inativa');
      }

      // Intentamos leer /.json (si existe) de forma segura y sin romper la app
      let expiryDate = null;
      try {
        const keysRes = await timeoutFetch('/.json');
        if (keysRes.ok) {
          const keysData = await keysRes.json().catch(() => null);
          if (keysData && Object.prototype.hasOwnProperty.call(keysData, keyCode)) {
            const keyInfo = keysData[keyCode];
            if (keyInfo && keyInfo.expires_at) {
              expiryDate = new Date(keyInfo.expires_at);
            }
          }
        }
      } catch (e) {
        // silencioso: el servidor puede no exponer .json
        console.log('No se pudo cargar /.json o no existe (esto es OK).');
      }

      currentKeyData = { key: keyCode, expiryDate: expiryDate ? expiryDate.toISOString() : null };

      // Guardamos solo en sessionStorage (menos persistente que localStorage)
      try { sessionStorage.setItem('sielzada_key', keyCode); } catch (e) {}

      if (expiryDate) showKeyInfoLogin(expiryDate);

      showToast('Acesso liberado!', 'success');
      setTimeout(showMainApp, 700);

    } catch (err) {
      console.error(err);
      showToast(err && err.message ? err.message : 'Erro ao validar key', 'error');
      if (btn) { btn.disabled = false; btn.textContent = 'Validar Key'; }
    }
  }

  // ----- Render de features sin innerHTML (previene XSS) -----
  const features = [
    { id: 1, title: "Precisão Full", desc: "Aumenta a precisão da sua mira em até 5x.", icon: "images/recuo.png" },
    { id: 2, title: "Reduzir recuo", desc: "Remove 60% do recuo de armas AR e SMG.", icon: "images/precisao.png" },
    { id: 3, title: "Remover Input lag", desc: "Retira todos os pequenos lags e travamentos do Jogo.", icon: "images/input_lag.png" }
  ];
  let featureStates = Array(features.length).fill(false);

  function initFeatures() {
    const container = document.getElementById('featuresList');
    if (!container) return;
    container.innerHTML = ''; // limpio
    features.forEach((f, i) => {
      const item = el('div', { class: 'feature-item' });

      const iconWrap = el('div', { class: 'feature-icon-wrapper' }, [
        el('img', { src: f.icon, alt: f.title, class: 'feature-icon', onerror: '' })
      ]);
      // fallback onerror manejado por atributo en HTML; no inyectamos JS

      const info = el('div', { class: 'feature-info' }, [
        el('div', { class: 'feature-title', text: f.title }),
        el('div', { class: 'feature-desc', text: f.desc })
      ]);

      // Toggle como botón accesible con role="switch"
      const toggleBtn = el('button', {
        class: 'toggle-btn',
        'aria-pressed': 'false',
        'aria-checked': 'false',
        'role': 'switch',
        'dataset': { index: String(i) },
        'type': 'button'
      }, [
        el('span', { class: 'toggle-thumb' })
      ]);

      // Integridad: mantener mismo texto de las funciones (no modificado)
      toggleBtn.addEventListener('click', function () {
        const idx = parseInt(this.dataset.index, 10);
        featureStates[idx] = !featureStates[idx];
        this.setAttribute('aria-checked', featureStates[idx] ? 'true' : 'false');
        this.setAttribute('aria-pressed', featureStates[idx] ? 'true' : 'false');
        showToast(featureStates[idx] ? `${features[idx].title} ativada!` : `${features[idx].title} desativada!`);
      });

      // Soporte teclado (espacio/enter)
      toggleBtn.addEventListener('keydown', function (ev) {
        if (ev.key === ' ' || ev.key === 'Enter') {
          ev.preventDefault();
          this.click();
        }
      });

      item.appendChild(iconWrap);
      item.appendChild(info);
      item.appendChild(toggleBtn);
      container.appendChild(item);
    });
  }

  // ----- Interacciones UI -----
  document.getElementById('injectBtn')?.addEventListener('click', function () {
    const activeCount = featureStates.filter(Boolean).length;
    if (activeCount === 0) return showToast('Ative pelo menos uma função!', 'error');

    const btn = this;
    btn.disabled = true;
    btn.textContent = 'Ativando...';
    showToast('Iniciando ativação...', 'loading');

    setTimeout(() => {
      showToast('Ativação concluída!', 'success');
      btn.disabled = false;
      btn.textContent = 'ABRIR O FREE FIRE';

      setTimeout(() => {
        showToast('Abrindo Free Fire...', 'loading');
        setTimeout(() => {
          // Deep link: NO CAMBIAR (conforme tu pedido)
          window.location.href = 'freefireth://';
        }, 1000);
      }, 500);
    }, 3000);
  });

  // Tabs
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', function () {
      const target = this.dataset.tab;
      document.querySelectorAll('.tab').forEach(t => { t.classList.remove('active'); t.setAttribute('aria-selected','false'); });
      this.classList.add('active'); this.setAttribute('aria-selected','true');

      document.querySelectorAll('.tab-content').forEach(c => { c.classList.remove('active'); c.setAttribute('aria-hidden','true'); });
      const panel = document.getElementById(target);
      if (panel) { panel.classList.add('active'); panel.setAttribute('aria-hidden','false'); }
    });
  });

  // ----- Expiración / info -----
  function updateExpirationInfo() {
    if (!currentKeyData) return;
    const expiry = currentKeyData.expiryDate ? new Date(currentKeyData.expiryDate) : null;
    const dateEl = document.getElementById('expirationDate');
    const daysEl = document.getElementById('daysLeft');
    if (!dateEl || !daysEl) return;
    if (expiry && !isNaN(expiry)) {
      dateEl.textContent = expiry.toLocaleDateString('pt-BR') + ' às ' + expiry.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      const diff = expiry - new Date();
      const days = Math.floor(diff / 86400000);
      const hours = Math.floor((diff % 86400000) / 3600000);
      daysEl.textContent = `${days} dias e ${hours} horas restantes`;
    } else {
      dateEl.textContent = 'Carregando...';
      daysEl.textContent = 'Verificando validade...';
    }
  }

  // ----- Form submit -----
  document.getElementById('loginForm')?.addEventListener('submit', e => {
    e.preventDefault();
    const keyInput = document.getElementById('keyInput');
    const key = keyInput ? keyInput.value.trim() : '';
    if (!key) return showToast('Digite uma key', 'error');
    validateKey(key);
  });

  // ----- Mostrar / ocultar pantallas -----
  function showMainApp() {
    document.getElementById('loadingScreen')?.classList.add('hidden');
    document.getElementById('loginScreen')?.classList.add('hidden');
    document.getElementById('mainApp')?.classList.remove('hidden');
    initFeatures();
    updateExpirationInfo();
  }

  // ----- Inicio -----
  setTimeout(() => {
    document.getElementById('loadingScreen')?.classList.add('hidden');
    document.getElementById('loginScreen')?.classList.remove('hidden');

    // Pre-llenamos con key incrustada si no existe sessionStorage
    const savedKey = (() => { try { return sessionStorage.getItem('sielzada_key'); } catch (e) { return null; } })();
    const keyInput = document.getElementById('keyInput');
    if (savedKey && keyInput) {
      keyInput.value = savedKey;
      // no validamos automáticamente para evitar peticiones no deseadas
    } else if (EMBEDDED_KEY && keyInput) {
      keyInput.value = EMBEDDED_KEY;
      // Si quieres validación automática con la clave incrustada, dime y la activo.
      // Ejemplo (NO activado por defecto):
      // validateKey(EMBEDDED_KEY);
    }
  }, 700);

  // Exponer funciones útiles para debugging (opcional)
  window._sielzada = {
    validateKey,
    logout,
    getFeatureStates: () => featureStates.slice()
  };

})();