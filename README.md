# ActionCraft — Uzaktan Geliştirme & GitHub Actions Stüdyosu

Bu proje, yerel bir bilgisayar kullanmadan tamamen **Antigravity bulut VM**, **Gemini** ve **GitHub Actions** ile uçtan uca geliştirilmiştir.

## Neler İçerir?

1. **Tasarımcı & Canlı YAML Üreteci**: Hazır CI/CD şablonları (`Node.js CI`, `GitHub Pages`, `Docker Build`), tetikleyiciler (`push`, `pull_request`, `workflow_dispatch`, `schedule`), runner seçimi ve anlık geçerli `.github/workflows/*.yml` çıktısı.
2. **Güvenlik & Performans Denetçisi**: En az yetki (`permissions`), eski çalışma iptali (`concurrency`), önbellek (`cache: npm`), zaman aşımı (`timeout-minutes`) ve döngüsel bağımlılık denetimi + tek tıkla otomatik düzeltme.
3. **Canlı DAG Pipeline Simülatörü**: Bağımlılık sırasına göre paralel çalışan aşamalar, gerçek zamanlı adım konsolu ve `fail-fast` hata enjeksiyonu testi.
4. **Canlı GitHub Actions Telemetrisi**: Herhangi bir açık GitHub deposunun (varsayılan: `muskec06/actioncraft-demo`) canlı GitHub Actions çalışma geçmişini sorgular.

## Gerçek GitHub Actions İş Akışları

- [`.github/workflows/ci.yml`](.github/workflows/ci.yml): Her `push` ve `pull_request` üzerinde paralel ESLint + TypeScript tip kontrolü, Node `20` & `22` matris Vitest testleri, GitHub Step Summary raporlaması ve `dist/` artifact yüklemesi çalıştırır.
- [`.github/workflows/pages.yml`](.github/workflows/pages.yml): Depo ayarlarından **Settings → Pages → Source: GitHub Actions** açıldığında tek tıkla canlı yayına alır.

## Yerel Komutlar

```bash
npm install
npm run dev           # Geliştirme sunucusu
npm test              # Vitest birim testleri
npm run lint          # ESLint kontrolü
npm run typecheck     # TypeScript kontrolü
npm run build         # Üretim derlemesi
```
