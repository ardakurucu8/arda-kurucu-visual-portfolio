import QRCode from 'qrcode';
import {translatePage} from '../lang.js';

translatePage({
  en: {
    title: 'Arda Kurucu — Digital card', meta: 'Digital card', tagline: 'moving images.', role: 'Visual Creative — videography, photography & design.',
    options: 'Contact options', works: 'Selected works', start: 'Start a project', save: 'Save contact',
    qrOpen: 'Tap to show QR code', qrTitle: 'Scan to open this card', qrLabel: 'QR code for this card', qrClose: 'Close ×',
  },
  tr: {
    title: 'Arda Kurucu — Dijital kart', meta: 'Dijital kart', tagline: 'hareketli görüntüler.', role: 'Görsel Yaratıcı — video, fotoğraf ve tasarım.',
    options: 'İletişim seçenekleri', works: 'Seçkiler', start: 'Proje başlat', save: 'Kişiyi kaydet',
    qrOpen: 'QR kodu göstermek için dokun', qrTitle: 'Bu kartı açmak için tara', qrLabel: 'Bu kartın QR kodu', qrClose: 'Kapat ×',
  },
});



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
  const url = `${window.location.origin}/card/`;
  QRCode.toCanvas(canvas, url, {width: 560, margin: 1, color: {dark: '#0b0b0a', light: '#f3f1ea'}});
  const open = () => { panel.hidden = false; closeButton.focus(); };
  const close = () => { panel.hidden = true; openButton.focus(); };
  openButton.addEventListener('click', open);
  closeButton.addEventListener('click', close);
  panel.addEventListener('click', (event) => { if (event.target === panel) close(); });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !panel.hidden) close(); });
}

setupQr();
startReel();
