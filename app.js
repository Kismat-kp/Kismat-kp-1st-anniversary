/* ==========================================================================
   1st Anniversary & New Year Interactive Surprise — Application Engine
   Dual-mode: Recipient 6-Stage Journey + Creator Customization Studio
   Zero external backend required — localStorage + compressed URL hash + exports
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY = 'ny_anniv_surprise_v1';
  const HASH_PREFIX = '#gift=';
  const MAX_SAFE_HASH_LEN = 26000; // Practical safe cap across modern browsers

  const DEFAULT_PHOTOS = {
    1: 'assets/memory-1.jpg',
    2: 'assets/memory-2.jpg',
    3: 'assets/memory-3.jpg',
    hug: 'assets/hug-welcome.jpg',
  };

  // Fallback SVG data URIs if any image file is moved/unavailable
  function makeFallbackSvg(label, c1, c2) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 460">
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/>
      </linearGradient></defs>
      <rect width="400" height="460" fill="url(#g)"/>
      <circle cx="200" cy="200" r="68" fill="#fff" fill-opacity="0.28"/>
      <path d="M200 232l-6-5.5C172 206 158 193 158 177c0-13 10-23 23-23 7 0 14 3.5 19 9 5-5.5 12-9 19-9 13 0 23 10 23 23 0 16-14 29-36 49.5l-6 5.5z" fill="#fff" fill-opacity="0.88"/>
      <text x="200" y="310" font-family="Georgia,serif" font-size="20" fill="#fff" text-anchor="middle" opacity="0.92">${label}</text>
    </svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  const DEFAULT_STATE = {
    herName: 'My Love',
    myName: 'Forever Yours',
    lockTime: '12:00',
    lockDate: 'Thursday, January 1',
    notif1: 'Mostly our late-night chats. Again.',
    notif2Title: 'New Year + 1st Anniversary',
    notif2: 'One big question is still waiting...',
    notif3Title: '365 Days Together',
    notif3: 'Same favorite smile, 1,000+ times.',
    heroNotif: 'Someone special sent you a New Year & Anniversary surprise — Tap to open',
    welcomeTitle: 'Happy New Year & Happy 1st Anniversary, My Love',
    welcomeText:
      'I built this tiny corner of the internet just for us. Take a deep breath, smile, and walk with me through our very first year together.',
    letterSalutation: 'Dear {her},',
    letterBody: [
      "As the clock strikes midnight and a brand-new year begins, my favorite thought isn't about resolutions or fireworks — it's about the fact that I get to step into January 1st right beside you.",
      'Today marks one whole year of us. Three hundred and sixty-five days of late-night laughs, soft silences that felt like home, tiny inside jokes, and growing side by side into something I never want to let go of.',
      'Thank you for turning the most ordinary Tuesdays into magic, for making me laugh louder than I thought possible, and for being the sweetest part of every single day this year.',
    ].join('\n\n'),
    letterSignoff: 'Forever yours,',
    certTitle: 'Certificate of Official Forever-ness & 1st Anniversary',
    certSubtitle: 'Read carefully, tick honestly',
    certItems: [
      'Survived one full year of his jokes and still laughs every time.',
      "Officially wins every argument (even when she doesn't).",
      'Turns every ordinary day into the best part of his year.',
      'Agrees to enter the New Year and every year after as his favorite person — no takebacks, no expiry.',
    ],
    certTerm: 'Forever',
    certNotice: 'None',
    certEffective: 'January 1st',
    boardTitle: '365 Days of Little Moments, Pinned Just for You',
    captions: ['My Favorite Person', 'One Year of Magic', 'You + Me into the New Year'],
    reasons: [
      'The way your smile fixes even my longest days.',
      'How effortlessly you make everywhere feel like home.',
      'Your kind heart and the gentle way you care.',
      'The sound of your laugh — my favorite song all year.',
    ],
    reflection:
      "You're not just my partner — you're my best friend, my safe place, and my greatest blessing.",
    withYou: [
      'Laughing louder',
      'Worrying less',
      'Smiling more',
      'Loving deeper',
    ],
    proposalIntro:
      "We just finished our very first year together, and I don't want to start this New Year—or any future year—without asking you this...",
    proposalQuestion: 'Will you be mine forever?',
    proposalSubquestion: 'Will you marry me?',
    yesLabel: 'YES! Forever & Always 💕',
    dodgeLabel: 'Let me think... 🙈',
    celebrateNote:
      "Here's to every laugh, every midnight talk, and every New Year waiting ahead of us.",
    // Custom uploaded photos (data URLs). null means use bundled default asset
    photos: { 1: null, 2: null, 3: null },
  };

  let state = loadInitialState();
  let currentStage = 1;
  let checkedPromises = [false, false, false, false];
  let envelopeOpened = false;
  let dodgeAttempts = 0;
  let dodgeConverted = false;
  let saidYes = false;
  let lockedRecipientMode = false;
  let toastTimer = null;
  let autosaveTimer = null;

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  /* ==========================================================================
     PERSISTENCE: localStorage + Compressed URL Hash
     ========================================================================== */

  function cloneDefaults() {
    return JSON.parse(JSON.stringify(DEFAULT_STATE));
  }

  function mergeState(parsed) {
    const base = cloneDefaults();
    if (!parsed || typeof parsed !== 'object') return base;
    for (const key of Object.keys(base)) {
      if (key === 'photos') {
        if (parsed.photos && typeof parsed.photos === 'object') {
          base.photos = {
            1: typeof parsed.photos[1] === 'string' ? parsed.photos[1] : null,
            2: typeof parsed.photos[2] === 'string' ? parsed.photos[2] : null,
            3: typeof parsed.photos[3] === 'string' ? parsed.photos[3] : null,
          };
        }
      } else if (Array.isArray(base[key])) {
        if (Array.isArray(parsed[key]) && parsed[key].length) {
          base[key] = parsed[key].slice(0, base[key].length).map((v) => String(v ?? ''));
          while (base[key].length < DEFAULT_STATE[key].length) {
            base[key].push(DEFAULT_STATE[key][base[key].length]);
          }
        }
      } else if (typeof parsed[key] === 'string') {
        base[key] = parsed[key];
      }
    }
    return base;
  }

  function loadInitialState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return mergeState(JSON.parse(saved));
    } catch (err) {
      console.warn('Could not read localStorage:', err);
    }
    return cloneDefaults();
  }

  function saveLocal() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      const badge = $('#autosave-badge');
      if (badge) {
        badge.textContent = '● Auto-saved';
        badge.style.color = '#4c8262';
      }
    } catch (err) {
      const badge = $('#autosave-badge');
      if (badge) {
        badge.textContent = '● Storage full (use smaller photos)';
        badge.style.color = '#b24b5f';
      }
    }
  }

  function scheduleSave() {
    const badge = $('#autosave-badge');
    if (badge) badge.textContent = '● Saving...';
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(saveLocal, 240);
  }

  // Base64URL helpers
  function bytesToBase64Url(bytes) {
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function base64UrlToBytes(b64) {
    const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
    const bin = atob(padded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  async function encodeStateToHash(payload) {
    const json = JSON.stringify(payload);
    const raw = new TextEncoder().encode(json);
    if (typeof CompressionStream !== 'undefined') {
      try {
        const cs = new CompressionStream('deflate-raw');
        const writer = cs.writable.getWriter();
        writer.write(raw);
        writer.close();
        const buf = await new Response(cs.readable).arrayBuffer();
        return 'z.' + bytesToBase64Url(new Uint8Array(buf));
      } catch (_) {
        // Fallback below
      }
    }
    return 'r.' + bytesToBase64Url(raw);
  }

  async function decodeStateFromHash(hashStr) {
    const body = hashStr.slice(HASH_PREFIX.length);
    const isCompressed = body.startsWith('z.');
    const rawPayload = body.startsWith('z.') || body.startsWith('r.') ? body.slice(2) : body;
    const bytes = base64UrlToBytes(rawPayload);
    let jsonBytes = bytes;
    if (isCompressed && typeof DecompressionStream !== 'undefined') {
      const ds = new DecompressionStream('deflate-raw');
      const writer = ds.writable.getWriter();
      writer.write(bytes);
      writer.close();
      jsonBytes = new Uint8Array(await new Response(ds.readable).arrayBuffer());
    }
    return JSON.parse(new TextDecoder().decode(jsonBytes));
  }

  // Resize/compress uploaded image file or existing dataURL
  function compressImageSource(src, maxSide, quality) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff9f5';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        // Prefer WebP when supported for crisp smaller files, else JPEG
        let out = canvas.toDataURL('image/webp', quality);
        if (!out.startsWith('data:image/webp')) {
          out = canvas.toDataURL('image/jpeg', quality);
        }
        resolve(out);
      };
      img.onerror = reject;
      img.src = src;
    });
  }

  async function buildShareableUrl() {
    const base = window.location.href.split('#')[0].split('?')[0];
    // Try packing compact thumbnails + all text first
    let includedPhotos = false;
    const compactPayload = JSON.parse(JSON.stringify(state));

    if (state.photos[1] || state.photos[2] || state.photos[3]) {
      try {
        const thumbs = { 1: null, 2: null, 3: null };
        for (const slot of [1, 2, 3]) {
          if (state.photos[slot]) {
            thumbs[slot] = await compressImageSource(state.photos[slot], 240, 0.56);
          }
        }
        compactPayload.photos = thumbs;
        const encodedWithPhotos = await encodeStateToHash(compactPayload);
        if (encodedWithPhotos.length <= MAX_SAFE_HASH_LEN) {
          includedPhotos = true;
          return {
            url: `${base}${HASH_PREFIX}${encodedWithPhotos}`,
            length: encodedWithPhotos.length,
            includedPhotos: true,
          };
        }
      } catch (err) {
        console.warn('Thumbnail compression skipped:', err);
      }
    }

    // Fallback: ultra-compact text-only URL hash
    compactPayload.photos = { 1: null, 2: null, 3: null };
    const encodedText = await encodeStateToHash(compactPayload);
    return {
      url: `${base}${HASH_PREFIX}${encodedText}`,
      length: encodedText.length,
      includedPhotos: !(state.photos[1] || state.photos[2] || state.photos[3]),
      hadLargePhotos: !!(state.photos[1] || state.photos[2] || state.photos[3]),
    };
  }

  /* ==========================================================================
     TEXT INTERPOLATION & RENDERING
     ========================================================================== */

  function interp(str) {
    return String(str || '')
      .replace(/\{her\}/gi, state.herName || 'My Love')
      .replace(/\{me\}/gi, state.myName || 'Yours');
  }

  function photoSrc(slot) {
    return state.photos[slot] || DEFAULT_PHOTOS[slot];
  }

  function renderApp() {
    // Stage 1
    $('#ui-lock-time').textContent = state.lockTime || '12:00';
    $('#ui-lock-date').textContent = state.lockDate || 'Thursday, January 1';
    $('#ui-notif-1').textContent = interp(state.notif1);
    $('#ui-notif-2-title').textContent = interp(state.notif2Title);
    $('#ui-notif-2').textContent = interp(state.notif2);
    $('#ui-notif-3-title').textContent = interp(state.notif3Title);
    $('#ui-notif-3').textContent = interp(state.notif3);

    const heroEl = $('#ui-hero-notif');
    const heroRaw = interp(state.heroNotif);
    if (heroRaw.includes('—')) {
      const parts = heroRaw.split('—');
      heroEl.innerHTML = `${escapeHtml(parts[0].trim())} — <strong>${escapeHtml(parts.slice(1).join('—').trim())}</strong>`;
    } else {
      heroEl.textContent = heroRaw;
    }

    // Stage 2
    $('#ui-welcome-title').textContent = interp(state.welcomeTitle);
    $('#ui-welcome-text').textContent = interp(state.welcomeText);
    const hugImg = $('#ui-hug-img');
    hugImg.onerror = () => {
      hugImg.onerror = null;
      hugImg.src = makeFallbackSvg('Warm Hug ♥', '#f5c7d5', '#e9c3a8');
    };
    if (window.__PRELOADED_HUG__) {
      hugImg.src = window.__PRELOADED_HUG__;
    }

    // Stage 3
    $('#ui-letter-salutation').textContent = interp(state.letterSalutation);
    const bodyContainer = $('#ui-letter-body');
    const paragraphs = interp(state.letterBody)
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean);
    bodyContainer.innerHTML = paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('');
    $('#ui-letter-signoff').textContent = interp(state.letterSignoff);
    $('#ui-letter-sender').textContent = state.myName || 'Forever Yours';

    // Stage 4
    $('#ui-cert-title').textContent = interp(state.certTitle);
    $('#ui-cert-subtitle').textContent = interp(state.certSubtitle);
    $('#ui-cert-her').textContent = state.herName || 'My Love';
    $('#ui-cert-me').textContent = state.myName || 'Your Person';
    $('#ui-cert-term').textContent = state.certTerm || 'Forever';
    $('#ui-cert-notice').textContent = state.certNotice || 'None';
    $('#ui-cert-effective').textContent = state.certEffective || 'January 1st';
    renderChecklist();

    // Stage 5
    $('#ui-board-title').textContent = interp(state.boardTitle);
    [1, 2, 3].forEach((slot) => {
      const img = $(`#ui-photo-${slot}`);
      const thumb = $(`#thumb-photo-${slot}`);
      const src = photoSrc(slot);
      img.onerror = () => {
        img.onerror = null;
        img.src = makeFallbackSvg(`Memory ${slot}`, '#eab6c7', '#d8a684');
      };
      img.src = src;
      if (thumb) {
        thumb.onerror = () => {
          thumb.onerror = null;
          thumb.src = makeFallbackSvg(`Memory ${slot}`, '#eab6c7', '#d8a684');
        };
        thumb.src = src;
      }
      $(`#ui-cap-${slot}`).textContent = interp(state.captions[slot - 1] || '');
    });

    $('#ui-reasons-list').innerHTML = state.reasons
      .filter((r) => r.trim())
      .map((r) => `<li>${escapeHtml(interp(r))}</li>`)
      .join('');
    $('#ui-reflection').textContent = interp(state.reflection);
    $('#ui-withyou-list').innerHTML = state.withYou
      .filter((r) => r.trim())
      .map((r) => `<li>${escapeHtml(interp(r))}</li>`)
      .join('');

    // Stage 6
    $('#ui-proposal-intro').textContent = interp(state.proposalIntro);
    $('#ui-proposal-question').textContent = interp(state.proposalQuestion);
    const subQ = $('#ui-proposal-subquestion');
    const subText = interp(state.proposalSubquestion).trim();
    subQ.textContent = subText;
    subQ.style.display = subText ? 'block' : 'none';
    $('#ui-yes-label').textContent = interp(state.yesLabel);
    if (!dodgeConverted) {
      $('#ui-dodge-label').textContent = interp(state.dodgeLabel);
    }
    $('#ui-celebrate-names').textContent = `${state.herName || 'My Love'} & ${state.myName || 'Your Person'}`;
    $('#ui-celebrate-date').textContent = `${state.certEffective || 'January 1st'} · Our Forever Chapter`;
    $('#ui-celebrate-note').textContent = interp(state.celebrateNote);

    document.title = `Happy New Year & Happy 1st Anniversary, ${state.herName || 'My Love'}`;
  }

  function renderChecklist() {
    const list = $('#cert-checklist');
    list.innerHTML = '';
    state.certItems.forEach((item, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cert-item' + (checkedPromises[idx] ? ' checked' : '');
      btn.setAttribute('aria-pressed', String(checkedPromises[idx]));
      btn.innerHTML = `
        <span class="cert-box" aria-hidden="true">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
        </span>
        <span class="cert-item-text">${escapeHtml(interp(item))}</span>
      `;
      btn.addEventListener('click', () => {
        checkedPromises[idx] = !checkedPromises[idx];
        btn.classList.toggle('checked', checkedPromises[idx]);
        btn.setAttribute('aria-pressed', String(checkedPromises[idx]));
        playSoftChime(checkedPromises[idx] ? 660 + idx * 55 : 360, 0.08);
        updateCertGate();
      });
      list.appendChild(btn);
    });
    updateCertGate();
  }

  function updateCertGate() {
    const count = checkedPromises.filter(Boolean).length;
    const msg = $('#cert-gate-msg');
    const btn = $('#btn-cert-continue');
    if (count === 4) {
      msg.textContent = '✓ All 4 promises ticked — officially sealed!';
      msg.classList.add('complete');
      btn.classList.remove('locked');
    } else {
      msg.innerHTML = `Tick all 4 promises to make it official (<span id="cert-count">${count}</span>/4)`;
      msg.classList.remove('complete');
      btn.classList.add('locked');
    }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[c]));
  }

  /* ==========================================================================
     STAGE NAVIGATION & AMBIENT ATMOSPHERE
     ========================================================================== */

  function goToStage(num) {
    const target = Math.max(1, Math.min(6, Number(num)));
    currentStage = target;

    $$('.stage').forEach((el) => {
      const isActive = Number(el.dataset.stage) === target;
      el.classList.toggle('active', isActive);
      if (isActive) {
        const scroller = el.querySelector('.stage-scroll');
        if (scroller) scroller.scrollTop = 0;
      }
    });

    document.body.classList.remove('stage-1', 'stage-2', 'stage-3', 'stage-4', 'stage-5', 'stage-6');
    document.body.classList.add(`stage-${target}`);

    $$('.stage-dots .dot').forEach((dot) => {
      dot.classList.toggle('active', Number(dot.dataset.dot) === target);
    });
    $$('.rail-stage-btn').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.goto) === target);
    });

    const metaTheme = $('#meta-theme-color');
    if (metaTheme) {
      metaTheme.content = target === 1 || target === 6 ? '#140c14' : target === 5 ? '#eadac8' : '#fdeef2';
    }

    spawnAmbientParticles(target);

    if (target === 6) {
      startGentleFireworks();
    } else if (!saidYes) {
      stopAmbientFireworks();
    }
  }

  function initLockStars() {
    const container = $('#lock-stars');
    if (!container) return;
    container.innerHTML = '';
    for (let i = 0; i < 34; i++) {
      const star = document.createElement('span');
      star.className = 'lock-star';
      star.style.left = Math.random() * 100 + '%';
      star.style.top = Math.random() * 58 + '%';
      const sz = 1.5 + Math.random() * 2;
      star.style.width = sz + 'px';
      star.style.height = sz + 'px';
      star.style.animationDelay = (Math.random() * 4).toFixed(2) + 's';
      star.style.animationDuration = (2.4 + Math.random() * 2.8).toFixed(2) + 's';
      container.appendChild(star);
    }
  }

  function spawnAmbientParticles(stageNum) {
    const layer = $('#ambient-layer');
    layer.innerHTML = '';
    if (stageNum === 1) return;

    const presets = {
      2: { chars: ['♥', '✦', '·'], colors: ['#e394ac', '#d9b186', '#f2b8c9'], count: 14 },
      3: { chars: ['♥', '✦'], colors: ['#e4a0b4', '#d8b48c'], count: 9 },
      4: { chars: ['✦', '·'], colors: ['#d6a676', '#e6a8bc'], count: 8 },
      5: { chars: ['✦', '♥'], colors: ['#d49c68', '#d988a0'], count: 7 },
      6: { chars: ['✦', '·', '♥'], colors: ['#fde4c8', '#f5b0c6', '#fff6ed'], count: 18 },
    };

    const p = presets[stageNum] || presets[2];
    for (let i = 0; i < p.count; i++) {
      const el = document.createElement('span');
      el.className = 'ambient-particle';
      el.textContent = p.chars[i % p.chars.length];
      el.style.color = p.colors[i % p.colors.length];
      el.style.left = Math.random() * 94 + 3 + '%';
      el.style.fontSize = (9 + Math.random() * 10).toFixed(1) + 'px';
      el.style.setProperty('--drift', (Math.random() * 54 - 27).toFixed(0) + 'px');
      el.style.animationDuration = (8 + Math.random() * 8).toFixed(2) + 's';
      el.style.animationDelay = (-Math.random() * 12).toFixed(2) + 's';
      layer.appendChild(el);
    }
  }

  /* ==========================================================================
     STAGE 2: ENVELOPE INTERACTION
     ========================================================================== */

  function openEnvelope() {
    if (envelopeOpened) return;
    envelopeOpened = true;
    playSoftChime(523.25, 0.14);
    setTimeout(() => playSoftChime(659.25, 0.12), 130);
    setTimeout(() => playSoftChime(783.99, 0.16), 270);

    const wrapper = $('#envelope-wrapper');
    const scene = $('#envelope-scene');
    const card = $('#welcome-card');
    wrapper.classList.add('opening');

    setTimeout(() => {
      scene.classList.add('opened');
      card.classList.add('revealed');
      card.setAttribute('aria-hidden', 'false');
    }, 640);
  }

  function resetEnvelope() {
    envelopeOpened = false;
    const wrapper = $('#envelope-wrapper');
    const scene = $('#envelope-scene');
    const card = $('#welcome-card');
    wrapper.classList.remove('opening');
    scene.classList.remove('opened');
    card.classList.remove('revealed');
    card.setAttribute('aria-hidden', 'true');
  }

  /* ==========================================================================
     STAGE 6: PLAYFUL DODGE BUTTON + CELEBRATION + FIREWORKS CANVAS
     ========================================================================== */

  const dodgePhrases = [
    'Are you sure? 🥺',
    'Wait... think again! 💭',
    'My heart is racing! 😅',
    'Nice try, click YES! 😉',
  ];

  function handleDodgeInteraction(e) {
    if (dodgeConverted) {
      triggerYesCelebration();
      return;
    }
    e.preventDefault();
    dodgeAttempts += 1;
    const btn = $('#btn-dodge');
    const label = $('#ui-dodge-label');
    const note = $('#dodge-note');

    if (dodgeAttempts >= 4) {
      dodgeConverted = true;
      btn.style.transform = 'translate(0px, 0px)';
      btn.classList.add('converted');
      label.textContent = 'Nice try, click YES! 😉';
      note.textContent = "Okay okay, I'll stop moving — you know the right answer 💕";
      playSoftChime(784, 0.1);
      return;
    }

    const tx = Math.round((Math.random() > 0.5 ? 1 : -1) * (28 + Math.random() * 44));
    const ty = Math.round(-6 + Math.random() * 18);
    btn.style.transform = `translate(${tx}px, ${ty}px) rotate(${(Math.random() * 8 - 4).toFixed(1)}deg)`;
    label.textContent = dodgePhrases[dodgeAttempts - 1];
    note.textContent = dodgeAttempts === 1 ? 'Oops, slippery button!' : dodgeAttempts === 2 ? 'That one is shy...' : 'One more try!';
    playSoftChime(440 - dodgeAttempts * 25, 0.06);
  }

  function triggerYesCelebration() {
    if (!saidYes) {
      saidYes = true;
      $('#proposal-card').classList.add('hidden');
      $('#celebration-card').classList.remove('hidden');
      $('#btn-proposal-back').style.opacity = '0.6';
      playCelebrationChord();
    }
    launchCelebrationBurst(true);
    setTimeout(() => launchCelebrationBurst(false), 550);
    setTimeout(() => launchCelebrationBurst(false), 1200);
  }

  // Canvas Fireworks & Confetti Particle System
  const fxCanvas = $('#fx-canvas');
  const fxCtx = fxCanvas.getContext('2d');
  let particles = [];
  let fxRafId = null;
  let fwIntervalId = null;

  function resizeFxCanvas() {
    const frame = $('#phone-frame');
    const rect = frame.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    fxCanvas.width = Math.max(1, Math.floor(rect.width * dpr));
    fxCanvas.height = Math.max(1, Math.floor(rect.height * dpr));
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function ensureFxLoop() {
    if (!fxRafId) {
      resizeFxCanvas();
      fxRafId = requestAnimationFrame(stepFx);
    }
  }

  function spawnFirework(cx, cy, count, palette) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
      const speed = 1.4 + Math.random() * 4.2;
      particles.push({
        type: 'spark',
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.6,
        size: 1.8 + Math.random() * 2.4,
        color: palette[Math.floor(Math.random() * palette.length)],
        life: 1,
        decay: 0.011 + Math.random() * 0.014,
        gravity: 0.055,
      });
    }
    ensureFxLoop();
  }

  function spawnConfettiBurst(count) {
    const frame = $('#phone-frame');
    const w = frame.clientWidth || 400;
    const h = frame.clientHeight || 800;
    const palette = ['#f5a6bf', '#fde2c4', '#e07094', '#fff5ef', '#d9a16c', '#ffccd9'];
    for (let i = 0; i < count; i++) {
      const isHeart = Math.random() < 0.28;
      particles.push({
        type: isHeart ? 'heart' : 'confetti',
        x: w * 0.5 + (Math.random() - 0.5) * 140,
        y: h * 0.44 + (Math.random() - 0.5) * 40,
        vx: (Math.random() - 0.5) * 7.6,
        vy: -(3.2 + Math.random() * 6.8),
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.22,
        size: isHeart ? 7 + Math.random() * 5 : 4 + Math.random() * 5,
        color: palette[Math.floor(Math.random() * palette.length)],
        life: 1,
        decay: 0.006 + Math.random() * 0.007,
        gravity: 0.14,
      });
    }
    ensureFxLoop();
  }

  function launchCelebrationBurst(withConfetti) {
    resizeFxCanvas();
    const w = $('#phone-frame').clientWidth || 400;
    const h = $('#phone-frame').clientHeight || 800;
    const palettes = [
      ['#ffe5cf', '#f7b4c8', '#ffffff', '#e6ad78'],
      ['#ffc5d8', '#fff4e6', '#f28dad', '#ffd3a5'],
    ];
    spawnFirework(w * (0.22 + Math.random() * 0.56), h * (0.18 + Math.random() * 0.22), 34, palettes[0]);
    setTimeout(() => {
      spawnFirework(w * (0.2 + Math.random() * 0.6), h * (0.15 + Math.random() * 0.28), 30, palettes[1]);
    }, 220);
    if (withConfetti) spawnConfettiBurst(64);
  }

  function startGentleFireworks() {
    if (fwIntervalId) return;
    const fireOnce = () => {
      if (currentStage !== 6) return;
      const w = $('#phone-frame').clientWidth || 400;
      const h = $('#phone-frame').clientHeight || 800;
      spawnFirework(
        w * (0.16 + Math.random() * 0.68),
        h * (0.12 + Math.random() * 0.28),
        18,
        ['#fde2c4', '#f4aec4', '#fff7f0']
      );
    };
    setTimeout(fireOnce, 400);
    fwIntervalId = setInterval(fireOnce, 2900);
  }

  function stopAmbientFireworks() {
    if (fwIntervalId) {
      clearInterval(fwIntervalId);
      fwIntervalId = null;
    }
  }

  function drawMiniHeart(ctx, x, y, size, color, alpha, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.fillStyle = color;
    const s = size * 0.5;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.7);
    ctx.bezierCurveTo(-s * 1.4, -s * 0.2, -s * 1.2, -s * 1.2, 0, -s * 0.45);
    ctx.bezierCurveTo(s * 1.2, -s * 1.2, s * 1.4, -s * 0.2, 0, s * 0.7);
    ctx.fill();
    ctx.restore();
  }

  function stepFx() {
    const w = $('#phone-frame').clientWidth || 400;
    const h = $('#phone-frame').clientHeight || 800;
    fxCtx.clearRect(0, 0, w, h);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.vx *= 0.985;
      p.life -= p.decay;

      if (p.life <= 0 || p.y > h + 40) {
        particles.splice(i, 1);
        continue;
      }

      if (p.type === 'spark') {
        fxCtx.save();
        fxCtx.globalAlpha = Math.max(0, p.life);
        fxCtx.fillStyle = p.color;
        fxCtx.shadowColor = p.color;
        fxCtx.shadowBlur = 8;
        fxCtx.beginPath();
        fxCtx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        fxCtx.fill();
        fxCtx.restore();
      } else if (p.type === 'confetti') {
        p.rot += p.vrot;
        fxCtx.save();
        fxCtx.translate(p.x, p.y);
        fxCtx.rotate(p.rot);
        fxCtx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.3));
        fxCtx.fillStyle = p.color;
        fxCtx.fillRect(-p.size / 2, -p.size * 0.3, p.size, p.size * 0.6);
        fxCtx.restore();
      } else if (p.type === 'heart') {
        p.rot += p.vrot * 0.5;
        drawMiniHeart(fxCtx, p.x, p.y, p.size * 1.4, p.color, Math.min(1, p.life * 1.25), p.rot);
      }
    }

    if (particles.length > 0) {
      fxRafId = requestAnimationFrame(stepFx);
    } else {
      fxRafId = null;
    }
  }

  /* ==========================================================================
     RETINA CANVAS 2D EXPORTS (100% Reliable, Zero Taint, Works Offline)
     ========================================================================== */

  function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight) {
    const words = String(text || '').split(/\s+/);
    let line = '';
    let curY = y;
    for (let i = 0; i < words.length; i++) {
      const test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, curY);
        line = words[i];
        curY += lineHeight;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, x, curY);
    return curY;
  }

  function downloadCertificatePng() {
    const W = 1200;
    const H = 1520;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // Warm cream parchment background
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#fffdf9');
    bg.addColorStop(0.5, '#fbf2e7');
    bg.addColorStop(1, '#f6e6dc');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle paper grain dots
    ctx.fillStyle = 'rgba(160, 110, 92, 0.03)';
    for (let i = 0; i < 650; i++) {
      ctx.fillRect((i * 73) % W, (i * 137) % H, 2, 2);
    }

    // Ornate double rose-gold borders
    ctx.strokeStyle = '#c49266';
    ctx.lineWidth = 5;
    ctx.strokeRect(54, 54, W - 108, H - 108);
    ctx.strokeStyle = 'rgba(196, 146, 102, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(74, 74, W - 148, H - 148);

    // Corner brackets
    ctx.strokeStyle = '#c49266';
    ctx.lineWidth = 4;
    const corners = [
      [92, 92, 1, 1],
      [W - 92, 92, -1, 1],
      [92, H - 92, 1, -1],
      [W - 92, H - 92, -1, -1],
    ];
    corners.forEach(([x, y, dx, dy]) => {
      ctx.beginPath();
      ctx.moveTo(x + 36 * dx, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + 36 * dy);
      ctx.stroke();
    });

    // Embossed Crest Seal
    ctx.save();
    ctx.translate(W / 2, 198);
    ctx.fillStyle = 'rgba(201, 108, 135, 0.12)';
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c96c87';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, 66, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, Math.PI * 2);
    ctx.stroke();
    drawMiniHeart(ctx, 0, 4, 42, '#c96c87', 1, 0);
    ctx.restore();

    // Kicker
    ctx.textAlign = 'center';
    ctx.fillStyle = '#c49266';
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('OFFICIAL RECORD  ·  EST. JANUARY 1', W / 2, 314);

    // Title
    ctx.fillStyle = '#35232b';
    ctx.font = '600 54px Georgia, serif';
    let y = wrapCanvasText(ctx, interp(state.certTitle), W / 2, 392, 920, 68);

    // Subtitle
    ctx.fillStyle = '#7c5966';
    ctx.font = 'italic 32px Georgia, serif';
    ctx.fillText(interp(state.certSubtitle), W / 2, y + 58);

    // Awarded To Pill
    ctx.fillStyle = 'rgba(201, 108, 135, 0.11)';
    roundRect(ctx, W / 2 - 360, y + 92, 720, 68, 34);
    ctx.fill();
    ctx.fillStyle = '#684754';
    ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`Awarded to ${state.herName}  ·  Issued by ${state.myName}`, W / 2, y + 135);

    // Divider
    ctx.strokeStyle = 'rgba(196, 146, 102, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(160, y + 206);
    ctx.lineTo(W / 2 - 34, y + 206);
    ctx.moveTo(W / 2 + 34, y + 206);
    ctx.lineTo(W - 160, y + 206);
    ctx.stroke();
    ctx.fillStyle = '#c49266';
    ctx.font = '28px Georgia, serif';
    ctx.fillText('✦', W / 2, y + 215);

    // Checklist Boxes
    let itemY = y + 266;
    ctx.textAlign = 'left';
    state.certItems.forEach((item, idx) => {
      const boxH = 114;
      ctx.fillStyle = checkedPromises[idx] ? '#fff5f8' : 'rgba(255,255,255,0.8)';
      ctx.strokeStyle = checkedPromises[idx] ? 'rgba(201, 108, 135, 0.6)' : 'rgba(196, 146, 102, 0.35)';
      ctx.lineWidth = 2;
      roundRect(ctx, 136, itemY, W - 272, boxH, 18);
      ctx.fill();
      ctx.stroke();

      // Checkbox
      const bx = 172;
      const by = itemY + 34;
      ctx.fillStyle = checkedPromises[idx] ? '#c96c87' : '#fff';
      ctx.strokeStyle = checkedPromises[idx] ? '#c96c87' : '#c49266';
      ctx.lineWidth = 3;
      roundRect(ctx, bx, by, 44, 44, 10);
      ctx.fill();
      ctx.stroke();

      if (checkedPromises[idx]) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(bx + 11, by + 23);
        ctx.lineTo(bx + 19, by + 32);
        ctx.lineTo(bx + 34, by + 13);
        ctx.stroke();
      }

      ctx.fillStyle = '#35232b';
      ctx.font = '500 26px "Plus Jakarta Sans", sans-serif';
      wrapCanvasText(ctx, interp(item), 240, itemY + 49, W - 404, 34);
      itemY += boxH + 22;
    });

    // Footer metadata line
    const footY = H - 205;
    ctx.strokeStyle = 'rgba(196, 146, 102, 0.5)';
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(136, footY);
    ctx.lineTo(W - 136, footY);
    ctx.stroke();
    ctx.setLineDash([]);

    const cols = [
      ['TERM', state.certTerm || 'Forever', 280],
      ['NOTICE PERIOD', state.certNotice || 'None', W / 2],
      ['EFFECTIVE', state.certEffective || 'January 1st', W - 280],
    ];
    ctx.textAlign = 'center';
    cols.forEach(([label, val, cx]) => {
      ctx.fillStyle = '#967883';
      ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(label, cx, footY + 52);
      ctx.fillStyle = '#35232b';
      ctx.font = '700 32px Georgia, serif';
      ctx.fillText(val, cx, footY + 96);
    });

    triggerCanvasDownload(canvas, `1st-anniversary-certificate-${slug(state.herName)}.png`);
    showToast('Certificate saved as PNG 💕');
  }

  function downloadMomentCardPng() {
    const W = 1200;
    const H = 1500;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#1c0f1d');
    bg.addColorStop(0.5, '#3b1c2e');
    bg.addColorStop(1, '#1c101b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Dreamy bokeh orbs
    const orbs = [
      [220, 260, 240, 'rgba(247, 198, 174, 0.22)'],
      [980, 420, 290, 'rgba(229, 122, 158, 0.22)'],
      [340, 1180, 260, 'rgba(229, 166, 112, 0.18)'],
    ];
    orbs.forEach(([x, y, r, color]) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'transparent');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    });

    // Subtle sparkle stars
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = `rgba(255, 244, 232, ${0.2 + ((i * 19) % 7) * 0.1})`;
      ctx.beginPath();
      ctx.arc((i * 179) % W, (i * 251) % H, 1.5 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }

    // Card frame
    ctx.strokeStyle = 'rgba(255, 224, 212, 0.42)';
    ctx.lineWidth = 3;
    roundRect(ctx, 84, 84, W - 168, H - 168, 44);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f6d5b8';
    ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('✦  FOREVER BEGINS NOW  ✦', W / 2, 260);

    drawMiniHeart(ctx, W / 2, 385, 86, '#f08bab', 0.95, 0);

    ctx.fillStyle = '#fff5f8';
    ctx.font = '600 78px Georgia, serif';
    ctx.fillText('She Said YES!', W / 2, 540);

    ctx.fillStyle = '#f9cfe0';
    ctx.font = 'italic 44px Georgia, serif';
    ctx.fillText('Happy New Year &', W / 2, 636);
    ctx.fillText('Happy 1st Anniversary', W / 2, 694);

    ctx.fillStyle = '#ffe5d0';
    ctx.font = '600 58px Georgia, serif';
    ctx.fillText(`${state.herName} & ${state.myName}`, W / 2, 860);

    ctx.fillStyle = 'rgba(255, 230, 218, 0.72)';
    ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`${(state.certEffective || 'JANUARY 1ST').toUpperCase()}  ·  YEAR ONE TO FOREVER`, W / 2, 932);

    ctx.fillStyle = 'rgba(255, 244, 248, 0.88)';
    ctx.font = 'italic 34px Georgia, serif';
    wrapCanvasText(ctx, `"${interp(state.celebrateNote)}"`, W / 2, 1080, 820, 50);

    ctx.fillStyle = 'rgba(255, 224, 212, 0.52)';
    ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('SAVED WITH ALL MY LOVE ♥', W / 2, 1340);

    triggerCanvasDownload(canvas, `she-said-yes-${slug(state.herName)}.png`);
    showToast('Keepsake card saved as PNG ✨');
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function triggerCanvasDownload(canvas, filename) {
    const a = document.createElement('a');
    a.download = filename;
    a.href = canvas.toDataURL('image/png');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  function slug(s) {
    return (s || 'keepsake').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'keepsake';
  }

  /* ==========================================================================
     SOFT ROMANTIC AMBIENT MUSIC (Web Audio API Music-Box / Pad Engine)
     ========================================================================== */

  let audioCtx = null;
  let musicPlaying = false;
  let musicTimer = null;
  let musicStep = 0;

  // Tender Fmaj7 -> Dm7 -> Bbmaj7 -> Csus4/C arpeggio notes (Hz)
  const MUSIC_PATTERN = [
    [174.61, 261.63, 329.63, 440.0],   // Fmaj7
    [146.83, 220.0, 261.63, 349.23],   // Dm7
    [116.54, 174.61, 220.0, 293.66],   // Bbmaj7
    [130.81, 196.0, 261.63, 329.63],   // C
  ];

  function ensureAudioCtx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playSoftChime(freq, gainPeak = 0.09) {
    if (!musicPlaying && gainPeak < 0.09) return;
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gainPeak, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.5);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 1.55);
  }

  function playMusicTick() {
    const ctx = ensureAudioCtx();
    if (!ctx || !musicPlaying) return;
    const bar = Math.floor(musicStep / 4) % MUSIC_PATTERN.length;
    const noteIdx = musicStep % 4;
    const freq = MUSIC_PATTERN[bar][noteIdx];
    const now = ctx.currentTime;

    // Warm music-box fundamental + gentle octave shimmer
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(noteIdx === 0 ? 0.055 : 0.036, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (noteIdx === 0 ? 2.8 : 1.7));

    osc.connect(filter);
    overtone.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 2.9);
    overtone.stop(now + 2.9);

    musicStep += 1;
  }

  function playCelebrationChord() {
    if (!musicPlaying) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      setTimeout(() => playSoftChime(f, 0.08), idx * 95);
    });
  }

  const bgMusic = new Audio('assets/my-song.mp4');
  bgMusic.loop = true;
  bgMusic.preload = 'auto';
  bgMusic.volume = 0.6;

  function toggleMusic() {
    musicPlaying = !musicPlaying;
    const btn = $('#music-toggle');
    btn.classList.toggle('playing', musicPlaying);
    btn.setAttribute('aria-pressed', String(musicPlaying));

    if (musicPlaying) {
      bgMusic.play().catch(() => showToast('Could not play the song'));
      showToast('Our song is playing ♪');
    } else {
      bgMusic.pause();
      showToast('Music muted');
    }
  }
  /* ==========================================================================
     CREATOR SETUP MODE (CUSTOMIZATION STUDIO)
     ========================================================================== */

  function populateStudioInputs() {
    $('#in-her-name').value = state.herName;
    $('#in-my-name').value = state.myName;
    $('#in-lock-time').value = state.lockTime;
    $('#in-lock-date').value = state.lockDate;
    $('#in-notif-1').value = state.notif1;
    $('#in-notif-2').value = state.notif2;
    $('#in-notif-3').value = state.notif3;
    $('#in-welcome-title').value = state.welcomeTitle;
    $('#in-welcome-text').value = state.welcomeText;

    $('#in-letter-salutation').value = state.letterSalutation;
    $('#in-letter-body').value = state.letterBody;
    $('#in-letter-signoff').value = state.letterSignoff;

    $('#in-cert-title').value = state.certTitle;
    $('#in-cert-subtitle').value = state.certSubtitle;
    [0, 1, 2, 3].forEach((i) => {
      $(`#in-cert-item-${i + 1}`).value = state.certItems[i] || '';
    });
    $('#in-cert-term').value = state.certTerm;
    $('#in-cert-notice').value = state.certNotice;
    $('#in-cert-effective').value = state.certEffective;

    $('#in-board-title').value = state.boardTitle;
    [1, 2, 3].forEach((s) => {
      $(`#in-cap-${s}`).value = state.captions[s - 1] || '';
    });
    $('#in-reasons').value = state.reasons.join('\n');
    $('#in-reflection').value = state.reflection;
    $('#in-withyou').value = state.withYou.join('\n');

    $('#in-proposal-intro').value = state.proposalIntro;
    $('#in-proposal-question').value = state.proposalQuestion;
    $('#in-proposal-subquestion').value = state.proposalSubquestion;
    $('#in-yes-label').value = state.yesLabel;
    $('#in-dodge-label').value = state.dodgeLabel;
    $('#in-celebrate-note').value = state.celebrateNote;
  }

  function bindStudioInputs() {
    const mapText = [
      ['#in-her-name', 'herName', 1],
      ['#in-my-name', 'myName', 3],
      ['#in-lock-time', 'lockTime', 1],
      ['#in-lock-date', 'lockDate', 1],
      ['#in-notif-1', 'notif1', 1],
      ['#in-notif-2', 'notif2', 1],
      ['#in-notif-3', 'notif3', 1],
      ['#in-welcome-title', 'welcomeTitle', 2],
      ['#in-welcome-text', 'welcomeText', 2],
      ['#in-letter-salutation', 'letterSalutation', 3],
      ['#in-letter-body', 'letterBody', 3],
      ['#in-letter-signoff', 'letterSignoff', 3],
      ['#in-cert-title', 'certTitle', 4],
      ['#in-cert-subtitle', 'certSubtitle', 4],
      ['#in-cert-term', 'certTerm', 4],
      ['#in-cert-notice', 'certNotice', 4],
      ['#in-cert-effective', 'certEffective', 4],
      ['#in-board-title', 'boardTitle', 5],
      ['#in-reflection', 'reflection', 5],
      ['#in-proposal-intro', 'proposalIntro', 6],
      ['#in-proposal-question', 'proposalQuestion', 6],
      ['#in-proposal-subquestion', 'proposalSubquestion', 6],
      ['#in-yes-label', 'yesLabel', 6],
      ['#in-dodge-label', 'dodgeLabel', 6],
      ['#in-celebrate-note', 'celebrateNote', 6],
    ];

    mapText.forEach(([sel, key]) => {
      const el = $(sel);
      if (!el) return;
      el.addEventListener('input', () => {
        state[key] = el.value;
        renderApp();
        scheduleSave();
      });
    });

    [0, 1, 2, 3].forEach((i) => {
      $(`#in-cert-item-${i + 1}`).addEventListener('input', (e) => {
        state.certItems[i] = e.target.value;
        renderApp();
        scheduleSave();
      });
    });

    [1, 2, 3].forEach((slot) => {
      $(`#in-cap-${slot}`).addEventListener('input', (e) => {
        state.captions[slot - 1] = e.target.value;
        renderApp();
        scheduleSave();
      });
    });

    $('#in-reasons').addEventListener('input', (e) => {
      state.reasons = e.target.value.split('\n').slice(0, 6);
      renderApp();
      scheduleSave();
    });

    $('#in-withyou').addEventListener('input', (e) => {
      state.withYou = e.target.value.split('\n').slice(0, 6);
      renderApp();
      scheduleSave();
    });

    // Photo Uploads
    $$('[data-upload]').forEach((input) => {
      input.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const slot = Number(input.dataset.upload);
        try {
          const reader = new FileReader();
          reader.onload = async () => {
            const compressed = await compressImageSource(reader.result, 880, 0.8);
            state.photos[slot] = compressed;
            renderApp();
            saveLocal();
            showToast(`Photo ${slot} updated! 📸`);
          };
          reader.readAsDataURL(file);
        } catch (err) {
          showToast('Could not read that image');
        }
        input.value = '';
      });
    });

    $$('[data-reset-photo]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slot = Number(btn.dataset.resetPhoto);
        state.photos[slot] = null;
        renderApp();
        saveLocal();
        showToast(`Photo ${slot} reset to default`);
      });
    });

    // Studio tab switching + preview jump hint
    const tabStageMap = { intro: 1, letter: 3, cert: 4, photos: 5, proposal: 6 };
    $$('.studio-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        const target = tab.dataset.tab;
        $$('.studio-tab').forEach((t) => {
          t.classList.toggle('active', t === tab);
          t.setAttribute('aria-selected', String(t === tab));
        });
        $$('.studio-pane').forEach((p) => {
          p.classList.toggle('active', p.dataset.pane === target);
        });
        if (tabStageMap[target] && window.innerWidth >= 900) {
          goToStage(tabStageMap[target]);
        }
      });
    });
  }

  function openStudio() {
    if (lockedRecipientMode) return;
    populateStudioInputs();
    $('#studio-panel').classList.add('open');
    $('#studio-panel').setAttribute('aria-hidden', 'false');
    document.body.classList.add('studio-open');
  }

  function closeStudio() {
    $('#studio-panel').classList.remove('open');
    $('#studio-panel').setAttribute('aria-hidden', 'true');
    document.body.classList.remove('studio-open');
  }

  async function handleGenerateShareLink() {
    const out = $('#out-share-link');
    const title = $('#share-status-title');
    const desc = $('#share-status-desc');
    try {
      const result = await buildShareableUrl();
      out.value = result.url;
      await copyText(result.url);

      if (result.hadLargePhotos) {
        title.textContent = 'Text link copied (photos kept local)';
        desc.textContent =
          'Your 3 uploaded photos were larger than a safe URL length, so this link encodes all custom text while keeping photos saved in localStorage. Use "Export Standalone HTML" or "Save Backup" to share full-resolution photos across devices!';
        showToast('Share link copied (text only) 🔗');
      } else {
        title.textContent = `Share link ready (${(result.length / 1024).toFixed(1)} KB)`;
        desc.textContent =
          result.includedPhotos && (state.photos[1] || state.photos[2] || state.photos[3])
            ? 'All your custom text AND compact versions of your 3 uploaded photos are packed directly inside this link!'
            : 'All your custom text is packed directly into the link hash. Send it straight to her!';
        showToast('Shareable link copied! 💕');
      }
    } catch (err) {
      showToast('Could not generate link');
    }
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) {}
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    return true;
  }

  async function exportStandaloneHtml() {
    if (window.location.protocol === 'file:') {
      showToast('Serve locally (http://) or use Save Backup (.json)');
      return;
    }
    try {
      const [htmlRes, cssRes, jsRes] = await Promise.all([
        fetch('index.html'),
        fetch('styles.css'),
        fetch('app.js'),
      ]);
      if (!htmlRes.ok || !cssRes.ok || !jsRes.ok) throw new Error('Fetch failed');
      let html = await htmlRes.text();
      const css = await cssRes.text();
      const js = await jsRes.text();
      const exportState = JSON.parse(JSON.stringify(state));
      // Inline default memory photos + hug illustration so standalone HTML is 100% self-contained
      for (const slot of [1, 2, 3]) {
        if (!exportState.photos[slot]) {
          try {
            exportState.photos[slot] = await compressImageSource(DEFAULT_PHOTOS[slot], 820, 0.78);
          } catch (_) {}
        }
      }
      let hugDataUrl = null;
      try {
        hugDataUrl = await compressImageSource(DEFAULT_PHOTOS.hug, 640, 0.82);
      } catch (_) {}
      const injected = `<script>window.__PRELOADED_SURPRISE__ = ${JSON.stringify(exportState).replace(/</g, '\\u003c')};window.__PRELOADED_HUG__ = ${JSON.stringify(hugDataUrl)};</script>`;
      html = html.replace('<link rel="stylesheet" href="styles.css" />', `<style>\n${css}\n</style>`);
      html = html.replace('<script src="app.js"></script>', `${injected}\n<script>\n${js}\n</script>`);

      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `for-${slug(state.herName)}-1st-anniversary.html`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
      showToast('Standalone HTML exported! 🎁');
    } catch (err) {
      showToast('Export needs a local server; try Save Backup (.json)');
    }
  }

  function exportJsonBackup() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `anniversary-backup-${slug(state.herName)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    showToast('Backup saved (.json)');
  }

  function importJsonBackup(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        state = mergeState(parsed);
        saveLocal();
        renderApp();
        populateStudioInputs();
        showToast('Backup loaded! ✨');
      } catch (_) {
        showToast('Invalid backup JSON file');
      }
    };
    reader.readAsText(file);
  }

  function showToast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  /* ==========================================================================
     LIGHTBOX
     ========================================================================== */

  function openLightbox(slot) {
    const src = photoSrc(slot);
    $('#lightbox-img').src = src;
    $('#lightbox-cap').textContent = interp(state.captions[slot - 1] || '');
    $('#lightbox').classList.add('open');
    $('#lightbox').setAttribute('aria-hidden', 'false');
  }

  function closeLightbox() {
    $('#lightbox').classList.remove('open');
    $('#lightbox').setAttribute('aria-hidden', 'true');
  }

  /* ==========================================================================
     BOOTSTRAP
     ========================================================================== */

  function wireEvents() {
    // Stage 1 -> Stage 2
    $('#btn-open-surprise').addEventListener('click', () => {
      playSoftChime(587.33, 0.11);
      goToStage(2);
    });

    // Stage 2 Envelope
    $('#envelope-wrapper').addEventListener('click', openEnvelope);
    $('#envelope-wrapper').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openEnvelope();
      }
    });
    $('#btn-to-letter').addEventListener('click', () => goToStage(3));

    // Generic navigation buttons
    $$('[data-goto]').forEach((btn) => {
      btn.addEventListener('click', () => goToStage(Number(btn.dataset.goto)));
    });

    // Stage 4 gate + download
    $('#btn-cert-continue').addEventListener('click', () => {
      const done = checkedPromises.filter(Boolean).length;
      if (done < 4) {
        const card = $('#certificate-card');
        card.classList.remove('shake');
        void card.offsetWidth;
        card.classList.add('shake');
        showToast(`Tick all 4 promises first (${done}/4) 💕`);
        return;
      }
      goToStage(5);
    });
    $('#btn-download-cert').addEventListener('click', downloadCertificatePng);

    // Stage 5 Polaroid Lightbox
    $$('[data-photo-zoom]').forEach((fig) => {
      fig.addEventListener('click', () => openLightbox(Number(fig.dataset.photoZoom)));
      fig.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openLightbox(Number(fig.dataset.photoZoom));
        }
      });
    });
    $('#lightbox-close').addEventListener('click', closeLightbox);
    $('#lightbox').addEventListener('click', (e) => {
      if (e.target === $('#lightbox')) closeLightbox();
    });

    // Stage 6 Proposal
    $('#btn-yes').addEventListener('click', triggerYesCelebration);
    const dodgeBtn = $('#btn-dodge');
    dodgeBtn.addEventListener('mouseenter', (e) => {
      if (window.matchMedia('(hover: hover)').matches && !dodgeConverted) {
        handleDodgeInteraction(e);
      }
    });
    dodgeBtn.addEventListener('click', handleDodgeInteraction);

    $('#btn-save-moment').addEventListener('click', downloadMomentCardPng);
    $('#btn-more-confetti').addEventListener('click', () => {
      launchCelebrationBurst(true);
      playCelebrationChord();
    });
    $('#btn-replay').addEventListener('click', () => {
      saidYes = false;
      dodgeAttempts = 0;
      dodgeConverted = false;
      checkedPromises = [false, false, false, false];
      $('#proposal-card').classList.remove('hidden');
      $('#celebration-card').classList.add('hidden');
      $('#btn-dodge').classList.remove('converted');
      $('#btn-dodge').style.transform = '';
      $('#dodge-note').textContent = '';
      $('#btn-proposal-back').style.opacity = '1';
      resetEnvelope();
      renderApp();
      goToStage(1);
    });

    // Music Toggle
    $('#music-toggle').addEventListener('click', toggleMusic);

    // Studio controls
    $('#open-studio-desktop').addEventListener('click', openStudio);
    $('#open-studio-mobile').addEventListener('click', openStudio);
    $('#studio-close').addEventListener('click', closeStudio);
    $('#btn-studio-done').addEventListener('click', closeStudio);
    $('#copy-link-desktop').addEventListener('click', handleGenerateShareLink);
    $('#btn-generate-link').addEventListener('click', handleGenerateShareLink);
    $('#btn-preview-recipient').addEventListener('click', () => {
      closeStudio();
      resetEnvelope();
      goToStage(1);
      showToast('Previewing exact recipient experience ✨');
    });
    $('#btn-export-html').addEventListener('click', exportStandaloneHtml);
    $('#btn-export-json').addEventListener('click', exportJsonBackup);
    $('#in-import-json').addEventListener('change', (e) => {
      importJsonBackup(e.target.files?.[0]);
      e.target.value = '';
    });
    $('#btn-reset-all').addEventListener('click', () => {
      if (!confirm('Reset all custom text and uploaded photos back to defaults?')) return;
      state = cloneDefaults();
      localStorage.removeItem(STORAGE_KEY);
      renderApp();
      populateStudioInputs();
      showToast('Reset to defaults');
    });

    // Escape key closes lightbox/studio
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeLightbox();
        closeStudio();
      }
    });

    window.addEventListener('resize', resizeFxCanvas);
  }

  async function init() {
    initLockStars();

    // Support standalone HTML preloaded payload
    if (window.__PRELOADED_SURPRISE__) {
      state = mergeState(window.__PRELOADED_SURPRISE__);
      lockedRecipientMode = true;
      document.body.classList.add('locked-recipient');
    }

    // Check URL hash for shared recipient experience
    if (window.location.hash && window.location.hash.startsWith(HASH_PREFIX)) {
      try {
        const decoded = await decodeStateFromHash(window.location.hash);
        state = mergeState(decoded);
        lockedRecipientMode = !window.location.search.includes('studio=1');
        if (lockedRecipientMode) {
          document.body.classList.add('locked-recipient');
        }
      } catch (err) {
        console.warn('Failed to parse shared link hash:', err);
      }
    } else if (window.location.search.includes('view=1')) {
      lockedRecipientMode = true;
      document.body.classList.add('locked-recipient');
    }

    renderApp();
    bindStudioInputs();
    wireEvents();
    resizeFxCanvas();

    if (window.location.search.includes('studio=1') && !lockedRecipientMode) {
      openStudio();
    }
  }

  init();
})();
