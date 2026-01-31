// app.js - Separado del HTML. Clave incrustada (INSEGURA: lectura pública desde el cliente).
const EMBEDDED_KEY = "SIELZ-9f4b2c7d8a1e3f60"; // <<-- clave generada. Cámbiala si quieres.

(() => {
  "use strict";

  // Canvas: animación de partículas
  const canvas = document.getElementById('neuralCanvas');
  const ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;

  function resizeCanvas() {
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resizeCanvas();

  const particles = [];
  const particleCount = 80;
  const connectionDistance = 150;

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

  if (ctx) {
    for (let i = 0; i < particleCount; i++) particles.push(new Particle());

    function connectParticles() {
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < connectionDistance) {
            const opacity = 1 - (dist / connectionDistance);
            ctx.beginPath();
            ctx.strokeStyle = `rgba(29, 68, 184, ${opacity * 0.3})`;
            ctx.lineWidth = 1;
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.stroke();
          }
        }
      }
    }

    function animate() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach(p => { p.update(); p.draw(); });
      connectParticles();
      requestAnimationFrame(animate);
    }
    animate();
    window.addEventListener('resize', resizeCanvas);
  }

  // Toaster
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

  // Lógica de validación (usa endpoints del servidor)
  let currentKeyData = null;
  let countdownInterval = null;

  async function validateKey(keyCode) {
    try {
      showToast('Validando chave...', 'loading');

      // Petición al endpoint. Atención: si el servidor no existe, dará error.
      const res = await fetch(`/api/check_key/${encodeURIComponent(keyCode)}`);
      const data = await res.json();

      if (res.status !== 200 || data.status !== 'valid') {
        throw new Error(data.message || 'Key inválida ou inativa');
      }

      // Si hay un .json público, intenta obtener expiración
      let expiryDate = null;
      try {
        const keysRes = await fetch('/.json');
        if (keysRes.ok) {
          const keysData = await keysRes.json();
          const keyInfo = keysData[keyCode];
          if (keyInfo && keyInfo.expires_at) {
            expiryDate = new Date(keyInfo.expires_at);
          }
        }
      } catch (e) {
        console.log('No se pudo cargar /.json o no existe.');
      }

      currentKeyData = {
        key: keyCode,
        expiryDate: expiryDate ? expiryDate.toISOString() : null
      };

      localStorage.setItem('sielzada_key', keyCode);

      if (expiryDate) {
        showKeyInfoLogin(expiryDate);
      }

      showToast('Acesso liberado!', 'success');
      setTimeout(showMainApp, 1500);

    } catch (err) {
      showToast(err.message || 'Erro ao validar key', 'error');
      const btn = document.getElementById('loginBtn');
      if (btn) { btn.disabled = false; btn.textContent = 'Validar Key'; }
    }
  }

  function showKeyInfoLogin(expiry) {
    const info = document.getElementById('keyInfoLogin');
    const until = document.getElementById('validUntilLogin');
    const left = document.getElementById('timeLeftLogin');
    if (!info || !until || !left) return;
    info.classList.remove('hidden');

    if (expiry && expiry instanceof Date && !isNaN(expiry)) {
      until.textContent = expiry.toLocaleDateString('pt-BR') + ' às ' + expiry.toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'});
      updateCountdown(expiry, left);
      if (countdownInterval) clearInterval(countdownInterval);
      countdownInterval = setInterval(() => updateCountdown(expiry, left), 1000);
    } else {
      until.textContent = 'Carregando...';
      left.textContent = 'Validando dados...';
    }
  }

  function updateCountdown(expiry, el) {
    const now = new Date();
    const diff = expiry - now;
    if (diff <= 0) {
      el.textContent = 'Expirada';
      el.style.color = '#ef4444';
      setTimeout(logout, 2000);
      return;
    }
    const d = Math.floor(diff / 86400000);
    const h = Math.floor((diff % 86400000) / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    el.textContent = `${d}d ${h}h ${m}m ${s}s restantes`;
  }

  function logout() {
    localStorage.clear();
    if (countdownInterval) clearInterval(countdownInterval);
    showToast('Sessão encerrada', 'error');
    setTimeout(() => window.location.reload(), 1000);
  }

  function showMainApp() {
    const loading = document.getElementById('loadingScreen');
    const login = document.getElementById('loginScreen');
    const main = document.getElementById('mainApp');
    if (loading) loading.classList.add('hidden');
    if (login) login.classList.add('hidden');
    if (main) main.classList.remove('hidden');
    initFeatures();
    updateExpirationInfo();
  }

  // Features (mismas definiciones)
  const features = [
    { id: 1, title: "Precisão Full", desc: "Aumenta a precisão da sua mira em até 5x.", icon: "images/recuo.png" },
    { id: 2, title: "Reduzir recuo", desc: "Remove 60% do recuo de armas AR e SMG.", icon: "images/precisao.png" },
    { id: 3, title: "Remover Input lag", desc: "Retira todos os pequenos lags e travamentos do Jogo.", icon: "images/input_lag.png" }
  ];
  let featureStates = Array(features.length).fill(false);

  function initFeatures() {
    const container = document.getElementById('featuresList');
    if (!container) return;
    container.innerHTML = features.map((f, i) => `
      <div class="feature-item">
        <div class="feature-icon-wrapper">
          <img src="${f.icon}" alt="${f.title}" class="feature-icon" onerror="this.style.display='none'">
        </div>
        <div class="feature-info">
          <div class="feature-title">${f.title}</div>
          <div class="feature-desc">${f.desc}</div>
        </div>
        <div class="toggle ${featureStates[i] ? 'active' : ''}" data-index="${i}">
          <div class="toggle-thumb"></div>
        </div>
      </div>
    `).join('');

    document.querySelectorAll('.toggle').forEach(toggle => {
      toggle.addEventListener('click', function() {
        const i = parseInt(this.dataset.index);
        featureStates[i] = !featureStates[i];
        this.classList.toggle('active');
        showToast(featureStates[i] ? `${features[i].title} ativada!` : `${features[i].title} desativada!`);
      });
    });
  }

  document.getElementById('injectBtn')?.addEventListener('click', function() {
    const active = featureStates.filter(s => s).length;
    if (active === 0) return showToast('Ative pelo menos uma função!', 'error');

    this.disabled = true;
    this.textContent = 'Ativando...';
    showToast('Iniciando ativação...', 'loading');

    setTimeout(() => {
      showToast('Ativação concluída!', 'success');
      this.disabled = false;
      this.textContent = 'ABRIR O FREE FIRE';

      setTimeout(() => {
        showToast('Abrindo Free Fire...', 'loading');
        setTimeout(() => {
          window.location.href = 'freefireth://';
        }, 1000);
      }, 500);
    }, 3000);
  });

  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', function() {
      const targetTab = this.dataset.tab;
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      this.classList.add('active');
      document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
      document.getElementById(targetTab)?.classList.add('active');
    });
  });

  function updateExpirationInfo() {
    if (!currentKeyData) return;
    const expiry = currentKeyData.expiryDate ? new Date(currentKeyData.expiryDate) : null;
    const dateEl = document.getElementById('expirationDate');
    const daysEl = document.getElementById('daysLeft');
    if (!dateEl || !daysEl) return;
    if (expiry && !isNaN(expiry)) {
      dateEl.textContent = expiry.toLocaleDateString('pt-BR') + ' às ' + expiry.toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'});
      const diff = expiry - new Date();
      const days = Math.floor(diff / 86400000);
      const hours = Math.floor((diff % 86400000) / 3600000);
      daysEl.textContent = `${days} dias e ${hours} horas restantes`;
    } else {
      dateEl.textContent = 'Carregando...';
      daysEl.textContent = 'Verificando validade...';
    }
  }

  document.getElementById('loginForm')?.addEventListener('submit', e => {
    e.preventDefault();
    const key = document.getElementById('keyInput')?.value.trim();
    const btn = document.getElementById('loginBtn');
    if (!key) return showToast('Digite uma key', 'error');
    if (btn) { btn.disabled = true; btn.textContent = 'Validando...'; }
    validateKey(key);
  });

  // Inicio: mostrar login después de animación y pre-llenar con la key incrustada si no hay guardada
  setTimeout(() => {
    document.getElementById('loadingScreen')?.classList.add('hidden');
    document.getElementById('loginScreen')?.classList.remove('hidden');

    const savedKey = localStorage.getItem('sielzada_key');
    if (savedKey) {
      document.getElementById('keyInput').value = savedKey;
      document.getElementById('loginBtn').textContent = 'Validando...';
      document.getElementById('loginBtn').disabled = true;
      validateKey(savedKey);
    } else if (EMBEDDED_KEY) {
      // Si quieres que la clave incrustada se valide automáticamente, descomenta la línea siguiente:
      // localStorage.setItem('sielzada_key', EMBEDDED_KEY);
      // document.getElementById('keyInput').value = EMBEDDED_KEY;
      // document.getElementById('loginBtn').textContent = 'Validando...';
      // document.getElementById('loginBtn').disabled = true;
      // validateKey(EMBEDDED_KEY);

      // Por defecto sólo pre-llenamos el campo para que el usuario lo copie si lo desea:
      document.getElementById('keyInput').value = EMBEDDED_KEY;
    }
  }, 2000);

})();