import { THEMES, THEME_ORDER } from '../config/themes.js';

const STORAGE_KEY = 'winter_letter_settings_v1';
const PALETTE = {
  classicEmerald: ['#76b88b', '#f8d47b'],
  pinkGold: ['#e3a0bd', '#f9dda0'],
  auroraIce: ['#7ccedb', '#c2edff'],
  violetNebula: ['#b999dc', '#e4b7ed'],
};
const PATHS = {
  palette: '<circle cx="12" cy="12" r="9"/><path d="M12 21a3 3 0 0 1 0-6h2a3 3 0 0 0 3-3"/><circle cx="7.5" cy="10" r=".6"/><circle cx="10" cy="6.5" r=".6"/><circle cx="15" cy="7.5" r=".6"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  link: '<path d="m10 13 4-4m-7 5-1 1a3.5 3.5 0 0 0 5 5l4-4a3.5 3.5 0 0 0 0-5m2-1 1-1a3.5 3.5 0 0 0-5-5L9 8a3.5 3.5 0 0 0 0 5"/>',
  pen: '<path d="m15 5 4 4M5 19l4-1L20 7a2.8 2.8 0 0 0-4-4L5 14l-1 6 6-1M14 20h7"/>',
  tree: '<path d="m12 3-6 7h3l-5 6h5l-3 4h12l-3-4h5l-5-6h3ZM12 20v2"/>',
  sparkles: '<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5ZM20 2v4m-2-2h4"/>',
  replay: '<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/>',
  reset: '<path d="M3 7h5V2m13 15h-5v5M4 7a9 9 0 0 1 15-2M20 17A9 9 0 0 1 5 19"/>',
  expand: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
  snow: '<path d="M12 2v20M3.4 7l17.2 10M3.4 17 20.6 7M9 4l3 3 3-3M9 20l3-3 3 3M3 10l4-1-1-4m15 9-4 1 1 4M3 14l4 1-1 4m15-9-4-1 1-4"/>',
  photo: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 16-5-5-9 10"/>',
  hand: '<path d="M8 13V6a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v7a6 6 0 0 1-11 3l-5-6a1.5 1.5 0 0 1 2-2l3 3"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
};

function safeStore(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Private mode can disable persistence. */ }
}

function savedSettings() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; } catch { return {}; }
}

const clamp = (value, min, max, fallback) => Number.isFinite(Number(value)) ? Math.min(max, Math.max(min, Number(value))) : fallback;
const validHex = (value) => /^#[a-f0-9]{6}$/i.test(value || '');

export class Atelier {
  constructor(experience, controls) {
    this.experience = experience;
    this.controls = controls;
    this.custom = false;
    this.treeColor = document.getElementById('color-tree');
    this.starColor = document.getElementById('color-star');
    this.speed = document.getElementById('range-speed');
    this.glow = document.getElementById('range-glow');
    this.snow = document.getElementById('toggle-snow');

    document.querySelectorAll('[data-icon]').forEach((node) => {
      node.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[node.dataset.icon] || ''}</svg>`;
    });

    this.restore();
    this.syncLetter();
    this.bind();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      experience.setAutoRotate(false);
      experience.introDuration = 0.1;
      controls.syncRotateUI();
    }
    if (new URLSearchParams(location.search).get('v') === '1') {
      this.toast('收到一份来自 Celestelvy 的祝福，愿你圣诞快乐。');
    }
    if (import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) {
      document.getElementById('btn-tree-share').classList.remove('hidden');
      document.getElementById('btn-tree-share-manage').classList.remove('hidden');
    }
  }

  restore() {
    const query = new URLSearchParams(location.search);
    const fromLink = query.get('v') === '1';
    const saved = fromLink ? Object.fromEntries(query) : savedSettings();
    if (!this.controls.shared) {
      const theme = Object.hasOwn(THEMES, saved.theme) ? saved.theme : 'classicEmerald';
      this.experience.setTheme(theme);
      this.controls.applyThemeUI(theme);
      this.syncPalette();
      if (validHex(saved.tree) && validHex(saved.star)) {
        this.treeColor.value = saved.tree;
        this.starColor.value = saved.star;
        this.applyCustom();
      }
      if (fromLink) {
        if (query.has('title')) {
          this.controls.savedGreeting = query.get('title').slice(0, 120) || '圣诞快乐';
          this.controls.greetingEl.textContent = this.controls.savedGreeting;
        }
        try {
          const note = JSON.parse(query.get('note'));
          if (typeof note?.to === 'string' && Array.isArray(note.lines)) {
            this.controls.blessing = { to: note.to.slice(0, 40), lines: note.lines.filter((s) => typeof s === 'string').slice(0, 12).map((s) => s.slice(0, 160)) };
          }
        } catch { /* Invalid link data falls back to the local greeting. */ }
      }
    } else {
      this.syncPalette();
    }
    this.speed.value = clamp(saved.speed, 0.2, 2, 0.7);
    this.glow.value = clamp(saved.glow, 0.2, 1.4, 0.65);
    this.setSnow(saved.snow !== false && saved.snow !== '0');
    this.updateAmbience();
  }

  bind() {
    this.bindAppearance();
    document.getElementById('theme-group').addEventListener('click', (event) => {
      if (!event.target.closest('.theme-dot')) return;
      this.custom = false;
      this.syncPalette();
      this.persist();
    });
    [this.treeColor, this.starColor].forEach((input) => input.addEventListener('input', () => {
      this.applyCustom();
      this.persist();
    }));
    [this.speed, this.glow].forEach((input) => input.addEventListener('input', () => {
      this.updateAmbience();
      this.persist();
    }));
    this.snow.addEventListener('click', () => {
      this.setSnow(this.snow.getAttribute('aria-checked') !== 'true');
      this.persist();
    });
    document.getElementById('view-tree').addEventListener('click', () => {
      this.experience.setMode('TREE');
      this.controls.syncModeUI();
    });
    document.getElementById('view-scatter').addEventListener('click', () => {
      this.experience.setMode('SCATTER');
      this.controls.syncModeUI();
    });
    document.addEventListener('blessing-saved', () => this.syncLetter());
    document.getElementById('btn-save-card').addEventListener('click', () => this.saveCard());
    document.getElementById('btn-share-card').addEventListener('click', () => this.share());
    document.getElementById('btn-mobile-share').addEventListener('click', () => this.share());
    document.getElementById('btn-about').addEventListener('click', () => document.getElementById('about-dialog').showModal());
    document.addEventListener('keydown', (event) => {
      if (event.key.toLowerCase() !== 's' || event.ctrlKey || event.metaKey || event.altKey) return;
      const active = document.activeElement;
      if (active?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(active?.tagName) || document.querySelector('dialog[open], .photo-modal:not(.hidden)')) return;
      event.preventDefault();
      this.saveCard();
    });
    document.querySelectorAll('.photo-modal').forEach((modal) => {
      new MutationObserver(() => {
        if (!modal.classList.contains('hidden')) {
          this.modalReturnFocus = document.activeElement;
          modal.querySelector('input:not([type=file]), textarea, button')?.focus();
        } else if (this.modalReturnFocus instanceof HTMLElement) {
          this.modalReturnFocus.focus();
        }
      }).observe(modal, { attributes: true, attributeFilter: ['class'] });
      modal.addEventListener('keydown', (event) => {
        if (event.key !== 'Tab') return;
        const nodes = [...modal.querySelectorAll('button:not(.hidden), input, textarea, a[href], select')].filter((node) => node.getClientRects().length);
        const first = nodes[0]; const last = nodes.at(-1);
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      });
    });
  }

  bindAppearance() {
    this.letterSizeObserver = new ResizeObserver(() => {
      const letter = document.querySelector('.letter-column').getBoundingClientRect();
      document.documentElement.style.setProperty('--letter-bottom', `${Math.ceil(letter.bottom)}px`);
    });
    this.letterSizeObserver.observe(document.querySelector('.letter-column'));
    const panel = document.getElementById('appearance-panel');
    const trigger = document.getElementById('btn-appearance');
    trigger.addEventListener('click', () => this.setAppearance(panel.hidden));
    document.getElementById('btn-appearance-close').addEventListener('click', () => this.setAppearance(false, true));
    const tabs = [...panel.querySelectorAll('[role=tab]')];
    const activate = (selected) => {
      for (const tab of tabs) {
        const active = tab === selected;
        tab.setAttribute('aria-selected', String(active));
        tab.tabIndex = active ? 0 : -1;
        document.getElementById(tab.getAttribute('aria-controls')).hidden = !active;
      }
    };
    for (const tab of tabs) {
      tab.addEventListener('click', () => activate(tab));
      tab.addEventListener('keydown', (event) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const next = event.key === 'Home' ? tabs[0] : event.key === 'End' ? tabs.at(-1) : tabs[(tabs.indexOf(tab) + 1) % tabs.length];
        activate(next);
        next.focus();
      });
    }
    document.addEventListener('pointerdown', (event) => {
      if (panel.hidden || panel.contains(event.target) || trigger.contains(event.target)) return;
      this.setAppearance(false);
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !panel.hidden) this.setAppearance(false, true);
    });
    document.addEventListener('toolbar-visibility', () => this.setAppearance(false));
    this.panelSizeObserver = new ResizeObserver(() => {
      if (!panel.hidden) document.documentElement.style.setProperty('--appearance-height', `${panel.getBoundingClientRect().height}px`);
    });
    this.panelSizeObserver.observe(panel);
    const handle = panel.querySelector('.panel-handle');
    handle.addEventListener('pointerdown', (event) => {
      this.sheetStart = event.clientY;
      handle.setPointerCapture(event.pointerId);
    });
    handle.addEventListener('pointerup', (event) => {
      if (this.sheetStart !== undefined && event.clientY - this.sheetStart > 35) this.setAppearance(false, true);
      this.sheetStart = undefined;
    });
    handle.addEventListener('pointercancel', () => { this.sheetStart = undefined; });
  }

  setAppearance(open, returnFocus = false) {
    document.getElementById('appearance-panel').hidden = !open;
    document.getElementById('btn-appearance').setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('appearance-open', open);
    if (returnFocus) document.getElementById('btn-appearance').focus();
  }

  syncPalette() {
    const id = this.experience.themeId;
    [this.treeColor.value, this.starColor.value] = PALETTE[id] || PALETTE.classicEmerald;
    document.getElementById('theme-caption').textContent = `${String(THEME_ORDER.indexOf(id) + 1).padStart(2, '0')} — ${THEMES[id].name}`;
    this.syncColorLabels();
  }

  syncColorLabels() {
    document.getElementById('color-tree-value').textContent = this.treeColor.value.toUpperCase();
    document.getElementById('color-star-value').textContent = this.starColor.value.toUpperCase();
  }

  applyCustom() {
    this.custom = true;
    this.experience.setCustomColors(this.treeColor.value, this.starColor.value);
    this.syncColorLabels();
    this.controls.themeButtons.forEach((button) => { button.classList.remove('active'); button.setAttribute('aria-pressed', 'false'); });
    document.getElementById('theme-caption').textContent = '✧ — 我的冬日配色';
  }

  updateAmbience() {
    const speed = Number(this.speed.value); const glow = Number(this.glow.value);
    this.experience.motionSpeed = speed;
    this.experience.compositeMat.uniforms.u_exposure.value = 0.36 + glow * 0.65;
    this.experience.compositeMat.uniforms.u_bloomStrength.value = 0.12 + glow * 0.38;
    document.getElementById('speed-value').textContent = speed < 0.55 ? '慢慢来' : speed < 1.15 ? '轻柔' : '雀跃';
    document.getElementById('glow-value').textContent = glow < 0.5 ? '微光' : glow < 1 ? '恰好' : '璀璨';
    [this.speed, this.glow].forEach((input) => {
      const percentage = (Number(input.value) - Number(input.min)) / (Number(input.max) - Number(input.min)) * 100;
      input.style.background = `linear-gradient(to right,#b5bf8b ${percentage}%,#b4c09625 ${percentage}%)`;
    });
  }

  setSnow(enabled) {
    this.experience.snowEnabled = enabled;
    this.experience.treeParticles.uniforms.u_snow.value = enabled ? 1 : 0;
    this.snow.setAttribute('aria-checked', String(enabled));
  }

  persist() {
    safeStore(STORAGE_KEY, this.settings());
  }

  settings() {
    return {
      theme: this.experience.themeId,
      ...(this.custom ? { tree: this.treeColor.value, star: this.starColor.value } : {}),
      speed: Number(this.speed.value), glow: Number(this.glow.value), snow: this.experience.snowEnabled,
    };
  }

  syncLetter() {
    document.getElementById('letter-to').textContent = this.controls.blessing.to;
    document.getElementById('letter-message').textContent = this.controls.blessing.lines.join('\n');
  }

  toast(message) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.add('visible');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => toast.classList.remove('visible'), 4200);
  }

  async share() {
    const url = new URL(location.href);
    url.search = ''; url.hash = '';
    url.searchParams.set('v', '1');
    const settings = this.settings();
    Object.entries(settings).forEach(([key, value]) => url.searchParams.set(key, typeof value === 'boolean' ? (value ? '1' : '0') : String(value)));
    url.searchParams.set('title', this.controls.greetingEl.textContent.trim().slice(0, 120));
    url.searchParams.set('note', JSON.stringify(this.controls.blessing));
    try {
      await navigator.clipboard.writeText(url.href);
      this.toast('来信链接已复制，包含配色与祝福；照片仅保存在本机。');
    } catch {
      let dialog = document.getElementById('local-share-dialog');
      if (!dialog) {
        dialog = document.createElement('dialog'); dialog.id = 'local-share-dialog'; dialog.className = 'tree-share-dialog';
        dialog.innerHTML = '<div class="photo-modal-header"><strong>分享 Celestelvy 圣诞祝福</strong><form method="dialog"><button class="cam-close" aria-label="关闭">×</button></form></div><p class="photo-modal-tip">复制下方链接，送出你的配色和祝福。照片仅保存在本机。</p><input class="blessing-input" readonly aria-label="来信分享链接" style="margin-top:16px" />';
        document.body.append(dialog);
      }
      dialog.querySelector('input').value = url.href;
      dialog.showModal(); dialog.querySelector('input').select();
    }
  }

  async saveCard() {
    const button = document.getElementById('btn-save-card');
    if (button.disabled) return;
    button.disabled = true;
    try {
      const frame = this.experience.captureTreePosterFrame();
      const poster = document.createElement('canvas'); poster.width = 1200; poster.height = 1600;
      const ctx = poster.getContext('2d');
      if (!ctx) throw new Error('浏览器暂时无法生成贺卡');
      ctx.fillStyle = '#0b201b'; ctx.fillRect(0, 0, 1200, 1600);
      ctx.strokeStyle = '#687557'; ctx.lineWidth = 1; ctx.strokeRect(48, 48, 1104, 1504);
      ctx.fillStyle = '#cbb782'; ctx.textAlign = 'center'; ctx.font = '18px "Segoe UI",sans-serif';
      ctx.fillText('✳   Celestelvy   /   A LITTLE CHRISTMAS', 600, 112);
      ctx.fillStyle = '#ece8d7'; ctx.font = '72px Georgia,serif'; ctx.fillText('A little Christmas,', 600, 224);
      ctx.fillStyle = '#d3c295'; ctx.font = 'italic 76px Georgia,serif'; ctx.fillText('a little magic.', 600, 310);
      // Fit the captured WebGL frame without stretching its perspective.
      const scale = Math.min(1050 / frame.width, 830 / frame.height);
      const width = frame.width * scale; const height = frame.height * scale;
      const tree = document.createElement('canvas'); tree.width = 1050; tree.height = 830;
      const treeCtx = tree.getContext('2d');
      treeCtx.drawImage(frame, (1050 - width) / 2, (830 - height) / 2, width, height);
      treeCtx.globalCompositeOperation = 'destination-in';
      const mask = treeCtx.createRadialGradient(525, 395, 200, 525, 395, 555);
      mask.addColorStop(0, '#000'); mask.addColorStop(0.65, '#000'); mask.addColorStop(1, 'transparent');
      treeCtx.fillStyle = mask; treeCtx.fillRect(0, 0, 1050, 830);
      ctx.drawImage(tree, 75, 338);
      ctx.strokeStyle = '#748362'; ctx.beginPath(); ctx.moveTo(420, 1167); ctx.lineTo(780, 1167); ctx.stroke();
      ctx.fillStyle = '#e4e4cd'; ctx.font = '32px "Microsoft YaHei",sans-serif';
      const title = this.controls.greetingEl.textContent.trim() || '圣诞快乐';
      this.drawWrapped(ctx, title, 600, 1231, 900, 43, 2);
      ctx.font = '18px "Microsoft YaHei",sans-serif'; ctx.fillStyle = '#b0bca1';
      ctx.fillText(this.controls.blessing.to, 600, 1342, 900);
      ctx.font = '23px "Microsoft YaHei",sans-serif'; ctx.fillStyle = '#c5cdb4';
      this.drawWrapped(ctx, this.controls.blessing.lines.join('  '), 600, 1387, 900, 38, 3);
      ctx.font = 'italic 22px Georgia,serif'; ctx.fillStyle = '#c5b580'; ctx.fillText('With love, always.  ·  December 25', 600, 1520);
      const blob = await new Promise((resolve) => poster.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('贺卡导出失败，请重试');
      const url = URL.createObjectURL(blob); const anchor = document.createElement('a');
      anchor.href = url; anchor.download = 'Celestelvy-Christmas.png'; document.body.append(anchor); anchor.click(); anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      this.toast('贺卡已生成，愿这一刻温暖你的冬天。');
    } catch (error) {
      this.toast(error.message || '贺卡生成失败，请稍后重试。');
    } finally {
      button.disabled = false;
    }
  }

  drawWrapped(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
    const chars = Array.from(text); let line = ''; let count = 0;
    for (let i = 0; i < chars.length; i++) {
      if (ctx.measureText(line + chars[i]).width > maxWidth && line) {
        if (++count >= maxLines) { ctx.fillText(line.slice(0, -1) + '…', x, y); return; }
        ctx.fillText(line, x, y); y += lineHeight; line = '';
      }
      line += chars[i];
    }
    ctx.fillText(line, x, y);
  }
}
