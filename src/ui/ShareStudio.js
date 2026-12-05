import QRCode from 'qrcode';
import './share-studio.css';

const icons = {
  link: '<path d="m10 13 4-4m-7 5-1 1a3.5 3.5 0 0 0 5 5l4-4a3.5 3.5 0 0 0 0-5m2-1 1-1a3.5 3.5 0 0 0-5-5L9 8a3.5 3.5 0 0 0 0 5"/>',
  qr: '<path d="M3 3h6v6H3zm12 0h6v6h-6zM3 15h6v6H3zM15 15h2v2h-2zm4 0h2v6h-6v-2M12 3v3m0 6h4M3 12h6m3 5v4"/>',
  card: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m3 7 9 6 9-6"/>',
  save: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  send: '<path d="m21 3-6 18-4-8-8-4ZM11 13 21 3"/>',
};
const icon = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const blobFrom = (canvas) => new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('图片生成失败，请重试。')), 'image/png'));

export function shareUrl(snapshot, address = location.href) {
  const url = new URL(address);
  url.search = ''; url.hash = '';
  Object.entries({ v: '1', ...snapshot }).forEach(([key, value]) => {
    url.searchParams.set(key, key === 'note' ? JSON.stringify(value) : typeof value === 'boolean' ? (value ? '1' : '0') : String(value));
  });
  return url.href;
}

export class ShareStudio {
  constructor(atelier) {
    this.atelier = atelier;
    this.run = 0;
    this.urls = [];
    this.dialog = document.createElement('dialog');
    this.dialog.id = 'share-studio';
    this.dialog.className = 'share-studio';
    this.dialog.setAttribute('aria-labelledby', 'share-studio-title');
    this.dialog.innerHTML = `
      <div class="share-studio-heading"><div><span class="eyebrow">SEND A LITTLE CHRISTMAS</span><h2 id="share-studio-title">把这份浪漫，送给你</h2></div><form method="dialog"><button class="panel-close" aria-label="关闭分享窗口">×</button></form></div>
      <p class="share-intro">配色与祝福，都会跟着这份心意抵达。</p>
      <div class="share-tabs" role="tablist" aria-label="分享方式"><button type="button" id="share-tab-qr" role="tab" aria-selected="true" aria-controls="share-panel-qr">${icon('qr')}二维码</button><button type="button" id="share-tab-card" role="tab" aria-selected="false" aria-controls="share-panel-card" tabindex="-1">${icon('card')}圣诞贺卡</button></div>
      <div id="share-panel-qr" role="tabpanel" aria-labelledby="share-tab-qr"><div class="qr-preview-wrap"><div class="share-qr-paper"><span class="qr-brand">Celestelvy</span><img id="share-qr-image" alt="扫码打开专属圣诞树" hidden/><div id="share-qr-loading" class="share-loading">正在把祝福装进二维码…</div><span class="qr-invitation">扫一扫，收下这份圣诞浪漫</span></div></div><div class="share-image-actions"><button type="button" id="share-save-qr" class="share-primary" disabled>${icon('save')}保存二维码</button><button type="button" id="share-send-qr" class="share-secondary" hidden>${icon('send')}分享二维码</button></div></div>
      <div id="share-panel-card" role="tabpanel" aria-labelledby="share-tab-card" hidden><div class="card-preview-wrap"><img id="share-card-image" alt="Celestelvy 专属圣诞贺卡，包含圣诞树、祝福与分享二维码" hidden/><div id="share-card-loading" class="share-loading">正在点亮你的圣诞贺卡…</div></div><div class="share-image-actions"><button type="button" id="share-save-card" class="share-primary" disabled>${icon('save')}保存贺卡</button><button type="button" id="share-send-card" class="share-secondary" hidden>${icon('send')}分享贺卡</button></div><p class="share-mobile-tip">手机可长按贺卡保存图片，或使用系统分享。</p></div>
      <div class="share-link-row"><input id="share-url" readonly aria-label="圣诞树分享链接"/><button type="button" id="share-copy-link" title="复制分享链接">${icon('link')}复制链接</button></div>
      <button type="button" id="share-system-link" class="share-system-link" hidden>${icon('send')}发送给朋友</button>
      <p id="share-studio-status" class="share-status" role="status" aria-live="polite"></p><p class="share-privacy">扫码可查看配色与祝福；照片仅保存在你的设备上。</p>`;
    document.body.append(this.dialog);
    this.get = (id) => this.dialog.querySelector(`#${id}`);
    this.tabs = [...this.dialog.querySelectorAll('[role=tab]')];
    this.tabs.forEach((tab) => {
      tab.addEventListener('click', () => this.select(tab.id.endsWith('card') ? 'card' : 'qr'));
      tab.addEventListener('keydown', (event) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const next = event.key === 'Home' ? 'qr' : event.key === 'End' ? 'card' : tab.id.endsWith('card') ? 'qr' : 'card';
        this.select(next); this.get(`share-tab-${next}`).focus();
      });
    });
    this.get('share-copy-link').addEventListener('click', () => this.copyLink());
    this.get('share-system-link').addEventListener('click', () => this.sendLink());
    for (const kind of ['qr', 'card']) {
      this.get(`share-save-${kind}`).addEventListener('click', () => this.download(kind));
      this.get(`share-send-${kind}`).addEventListener('click', () => this.sendImage(kind));
    }
    this.dialog.addEventListener('click', (event) => {
      if (event.target !== this.dialog) return;
      const rect = this.dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) this.dialog.close();
    });
    this.dialog.addEventListener('close', () => { this.run++; this.release(); });
  }

  release() {
    this.urls.forEach((url) => URL.revokeObjectURL(url));
    this.urls = [];
    this.files = {};
  }

  select(kind) {
    for (const tab of this.tabs) {
      const active = tab.id === `share-tab-${kind}`;
      tab.setAttribute('aria-selected', String(active)); tab.tabIndex = active ? 0 : -1;
      this.get(tab.getAttribute('aria-controls')).hidden = !active;
    }
    this.dialog.scrollTop = 0;
  }

  async open() {
    this.release();
    const run = ++this.run;
    this.select('qr');
    this.status('');
    for (const kind of ['qr', 'card']) {
      this.get(`share-${kind}-image`).hidden = true;
      this.get(`share-${kind}-loading`).hidden = false;
      this.get(`share-${kind}-loading`).textContent = kind === 'qr' ? '正在把祝福装进二维码…' : '正在点亮你的圣诞贺卡…';
      this.get(`share-save-${kind}`).disabled = true;
      this.get(`share-send-${kind}`).hidden = true;
    }
    this.snapshot = this.atelier.shareSnapshot();
    this.url = shareUrl(this.snapshot);
    this.get('share-url').value = this.url;
    this.get('share-system-link').hidden = typeof navigator.share !== 'function';
    if (!this.dialog.open) this.dialog.showModal();
    // Capture before awaiting networking so the card belongs to this exact share.
    let card;
    try { card = this.atelier.createCard(); } catch { /* QR and link sharing remain available. */ }
    let resolvedUrl = this.url;
    try {
      const response = await fetch(new URL('api/share', document.baseURI), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(this.snapshot), signal: AbortSignal.timeout(6000),
      });
      if (response.ok) {
        const result = await response.json();
        if (typeof result.path === 'string' && /^\/s\/[A-Za-z0-9_-]{16}$/.test(result.path)) {
          resolvedUrl = new URL(result.path, location.origin).href;
        }
      }
    } catch { /* The complete URL works if the short-link service is unavailable. */ }
    if (run !== this.run) return;
    this.url = resolvedUrl;
    this.get('share-url').value = this.url;
    try {
      const qr = document.createElement('canvas');
      await QRCode.toCanvas(qr, this.url, { width: 640, margin: 4, errorCorrectionLevel: 'M', color: { dark: '#183325', light: '#ffffff' } });
      if (run !== this.run) return;
      const qrBlob = await blobFrom(qr);
      await this.setImage('qr', qrBlob, run);
      if (run !== this.run) return;
      this.get('share-qr-image').dataset.url = this.url;
      if (card) {
        // Add a quiet footer with a generous, unmodified QR quiet zone.
        const poster = document.createElement('canvas'); poster.width = 1200; poster.height = 1880;
        const paint = poster.getContext('2d');
        paint.fillStyle = '#0b201b'; paint.fillRect(0, 0, 1200, 1880); paint.drawImage(card, 0, 0);
        paint.strokeStyle = '#687557'; paint.strokeRect(48, 1599, 1104, 233);
        paint.fillStyle = '#d3c295'; paint.font = 'italic 34px Georgia,serif'; paint.fillText('A little Christmas, just for you.', 96, 1683);
        paint.fillStyle = '#b3bea2'; paint.font = '21px "Microsoft YaHei",sans-serif'; paint.fillText('扫一扫，打开属于你的圣诞树', 96, 1732);
        paint.font = '16px "Segoe UI",sans-serif'; paint.fillStyle = '#8d9e80'; paint.fillText(new URL(this.url).hostname, 96, 1774);
        paint.imageSmoothingEnabled = false; paint.drawImage(qr, 920, 1621, 190, 190);
        await this.setImage('card', await blobFrom(poster), run);
      } else {
        this.get('share-card-loading').textContent = '贺卡暂时无法生成，请关闭后重试。';
      }
    } catch {
      if (run !== this.run) return;
      this.get('share-qr-loading').textContent = '二维码生成失败，仍可复制链接分享。';
      this.status('祝福较长时建议缩短正文后重新生成二维码。');
      if (card) await this.setImage('card', await blobFrom(card), run);
    }
  }

  async setImage(kind, blob, run) {
    if (run !== this.run) return;
    const url = URL.createObjectURL(blob); this.urls.push(url);
    const image = this.get(`share-${kind}-image`); image.src = url; image.hidden = false;
    this.get(`share-${kind}-loading`).hidden = true;
    this.get(`share-save-${kind}`).disabled = false;
    const file = new File([blob], kind === 'qr' ? 'Celestelvy-QRCode.png' : 'Celestelvy-Greeting.png', { type: 'image/png' });
    this.files[kind] = { blob, file, url };
    let supported = false;
    try { supported = typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] }); } catch { /* Unsupported image sharing. */ }
    this.get(`share-send-${kind}`).hidden = !supported;
  }

  status(text) { this.get('share-studio-status').textContent = text; }

  async copyLink() {
    try {
      await navigator.clipboard.writeText(this.get('share-url').value);
      this.status('链接已复制，送给你想念的人吧。');
    } catch {
      this.get('share-url').focus(); this.get('share-url').select();
      this.status('请长按或按 Ctrl+C 复制选中的链接。');
    }
  }

  sendLink() {
    // Invoke synchronously from the tap to preserve iOS user activation.
    navigator.share({ title: 'Celestelvy · 圣诞祝福', text: this.snapshot.title, url: this.get('share-url').value })
      .then(() => this.status('祝福已送出。'))
      .catch((error) => this.status(error.name === 'AbortError' ? '已取消分享。' : '暂时无法系统分享，请复制链接。'));
  }

  sendImage(kind) {
    const data = this.files[kind];
    if (!data) return;
    navigator.share({ files: [data.file] })
      .then(() => this.status('已打开系统分享，选择要发送的应用即可。'))
      .catch((error) => this.status(error.name === 'AbortError' ? '已取消分享，图片仍可保存。' : '当前应用无法分享这张图片，请保存后发送。'));
  }

  download(kind) {
    const data = this.files[kind];
    if (!data) return;
    const anchor = document.createElement('a');
    anchor.href = data.url; anchor.download = data.file.name;
    document.body.append(anchor); anchor.click(); anchor.remove();
    this.status(kind === 'card' ? '贺卡已开始保存；手机也可长按上方图片保存后发送。' : '二维码已开始保存，可发送给朋友扫码。');
  }
}
