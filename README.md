# Arena

Telefonlarda oynanan, adil sıralı, garantili biten emlak oyunu (2–6 oyuncu).

## Çalıştırma
    node server.js          # PORT=3000 (bağımlılık yok, Node 18+)
Telefonlardan `http://<bilgisayar-IP>:3000` (aynı Wi-Fi) ya da barındırma servisine yükle (`npm start`).
Oda aç → kodu/linki paylaş → herkes katılınca "Oyunu başlat".

## Dosyalar
- engine.js: kural motoru + denge simülasyonu için bot mantığı
- game.js: sıra akışı, zamanlayıcı, açık artırma, takas, inşaat
- server.js: HTTP + SSE (anlık durum) + POST eylemler, odalar bellekte
- public/: mobil PWA arayüzü
- final.js / tune.js / sim.js: denge simülasyonları, fuzz.js: kararlılık testi
