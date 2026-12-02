import QRCode from 'qrcode';
import {translatePage} from '../lang.js';

const words = translatePage({
  en: {
    title: 'Arda Kurucu — Digital card', meta: 'Digital card', tagline: 'moving images.', role: 'Visual Creative — videography, photography & design.',
    options: 'Contact options', works: 'Selected works', start: 'Start a project', save: 'Save contact',
    qrOpen: 'Tap to show QR code', qrTitle: 'Scan to open this card', qrLabel: 'QR code for this card', qrClose: 'Close ×',
    inApp: 'On iPhone only Safari can add a contact from a website. Open this page in Safari and tap Save contact again.', copy: 'Copy link', copied: 'Link copied',
  },
  tr: {
    title: 'Arda Kurucu — Dijital kart', meta: 'Dijital kart', tagline: 'hareketli görüntüler.', role: 'Görsel Yaratıcı — video, fotoğraf ve tasarım.',
    options: 'İletişim seçenekleri', works: 'Seçkiler', start: 'Proje başlat', save: 'Kişiyi kaydet',
    qrOpen: 'QR kodu göstermek için dokun', qrTitle: 'Bu kartı açmak için tara', qrLabel: 'Bu kartın QR kodu', qrClose: 'Kapat ×',
    inApp: 'iPhone’da bir siteden kişi eklemeyi sadece Safari yapabiliyor. Sayfayı Safari’de açıp Kişiyi kaydet’e tekrar dokun.', copy: 'Linki kopyala', copied: 'Link kopyalandı',
  },
}, null, 'tr'); // the card opens in Turkish unless the visitor picked English



// Background reel: a single muted loop. Phones sometimes refuse autoplay (low-power mode,
// data saver); then the still poster stays, and the first touch anywhere starts it.
function startReel() {
  const video = document.querySelector('.reel video');
  if (!video) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { video.removeAttribute('autoplay'); video.pause(); return; }
  video.muted = true;
  const play = () => video.play().catch(() => {});
  play();
  document.addEventListener('touchstart', play, {once: true, passive: true});
  document.addEventListener('visibilitychange', () => { if (!document.hidden) play(); });
}

function setupQr() {
  const panel = document.getElementById('qr');
  const canvas = document.getElementById('qr-canvas');
  const openButton = document.getElementById('qr-open');
  const closeButton = document.getElementById('qr-close');
  // The QR code always opens the Turkish card.
  const url = `${window.location.origin}/card/?lang=tr`;
  QRCode.toCanvas(canvas, url, {width: 560, margin: 1, color: {dark: '#0b0b0a', light: '#f3f1ea'}});
  const open = () => { panel.hidden = false; closeButton.focus(); };
  const close = () => { panel.hidden = true; openButton.focus(); };
  openButton.addEventListener('click', open);
  closeButton.addEventListener('click', close);
  panel.addEventListener('click', (event) => { if (event.target === panel) close(); });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !panel.hidden) close(); });
}

// "Save contact" links to /arda-kurucu.vcf. On iPhone only Safari opens it as a new contact;
// Chrome, the Google app and the browsers built into other apps offer to save the file instead.
// There, hand the file to Safari (iOS 17+ understands x-safari-https://); if nothing happens,
// explain how to open the card in Safari, with a copy-link button.
function setupSave() {
  const save = document.getElementById('save');
  const hint = document.getElementById('save-hint');
  const agent = navigator.userAgent;
  const iPhone = /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1);
  // Only Safari opens a contact file as "New Contact"; Chrome, the Google app, Firefox, Edge and
  // in-app browsers treat it as a plain download ("Save to Files / Drive").
  const safari = /Safari\//.test(agent) && !/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|YaBrowser|DuckDuckGo|Instagram|FBAN|FBAV|FB_IAB|LinkedInApp|Twitter|Snapchat|Line\/|TikTok|musical_ly|Pinterest/.test(agent);
  if (!iPhone || safari) return;
  save.addEventListener('click', (event) => {
    event.preventDefault();
    const file = new URL(save.getAttribute('href'), window.location.href).href;
    let left = false;
    const away = () => { left = true; };
    document.addEventListener('visibilitychange', away, {once: true});
    window.addEventListener('pagehide', away, {once: true});
    window.location.href = `x-safari-${file}`;
    window.setTimeout(() => { if (!left && document.visibilityState === 'visible') showHint(); }, 1500);
  });
  function showHint() {
    const text = words();
    hint.innerHTML = '';
    const message = Object.assign(document.createElement('span'), {textContent: text.inApp});
    const copy = Object.assign(document.createElement('button'), {type: 'button', className: 'mono', textContent: text.copy});
    copy.addEventListener('click', () => {
      const url = `${window.location.origin}/card/`;
      const done = () => { copy.textContent = words().copied; };
      navigator.clipboard?.writeText(url).then(done, () => window.prompt(text.copy, url));
    });
    hint.append(message, copy);
    hint.hidden = false;
  }
}

setupSave();
setupQr();
startReel();
