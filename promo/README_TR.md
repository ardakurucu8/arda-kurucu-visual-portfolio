# ardakurucu.com — "Now live" tanıtım filmi

9:16 · 1080×1920 · 30 fps · 18 sn · ses dahil. Her kare koddan üretilir (three.js), Mac'in GPU'suyla render edilir.

## Render (Terminal)

```bash
cd ~/Documents/GitHub/arda-kurucu-visual-portfolio/promo
npm install          # sadece ilk sefer
npm run render
```

Sonuç: `promo/out/ardakurucu-now-live.mp4`

- Terminal başta hangi GPU'nun kullanıldığını yazar (ör. "Apple M…"). "SwiftShader" yazıyorsa GPU devrede değildir, render yavaş olur.
- "No browser found" hatası alırsan bir kere `npx playwright install chromium` çalıştır, sonra `npm run render`'ı tekrarla.
- Hızlı kontrol için: `npm run render:fast` (daha az nokta ve motion blur ile).

## Neler nerede

- `scene.js`: kamera yolu, vadi, kartlar, yazılar, zamanlama
- `assets/clips`: projelerden seçilen 3 saniyelik anlar (`incoming/originals`'tan alındı, bantsız)
- `assets/site`: sitenin mobil ekran görüntüleri
- `assets/score.wav`: müzik ve efektler

`out/` ve `node_modules/` Git'e gitmez (`.gitignore`).
