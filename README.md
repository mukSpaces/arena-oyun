# Adana-Poly

Telefonlarda oynanan, adil sıralı, garantili biten emlak oyunu (2–6 oyuncu, bot desteği), Adana mahalleleriyle.

## Çalıştırma
    node server.js          # PORT=3000 (bağımlılık yok, Node 18+)
Oda aç → kodu/linki paylaş → lobide oyun ayarlarını seç → "Oyunu başlat".

## Dosyalar
- engine.js: kural motoru (simülasyon + canlı oyun aynı kurallar)
- game.js: sıra akışı, zamanlayıcı, açık artırma, takas, kredi, bot zekası
- server.js: HTTP + SSE + POST, odalar bellekte, ayar doğrulama
- public/: mobil PWA (app.js, sheets.js, sfx.js, style.css)
- final.js / tune.js: denge simülasyonları, fuzz.js: kararlılık testi
- build.js: tek dosyalık paket (dist/arena-tek.js)
