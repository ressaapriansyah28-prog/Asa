# Asa

Aplikasi untuk mewujudkan impian hidup dengan metode OKR. Tulis impian besar (Objective), pecah jadi hasil yang terukur (Key Result), lalu jalani lewat target harian, mingguan, atau bulanan.

## Fitur

- **Impian dan KR**: buat impian dalam 3 langkah. KR bisa berupa angka (naik atau turun) atau selesai/belum.
- **Target berkala**: aplikasi menghitung saran jumlah per hari, minggu, atau bulan dari sisa KR dan tenggat. Bisa ditambah kebiasaan pendukung.
- **Evaluasi**: target yang terlewat dimunculkan untuk dicari sebabnya, lalu diringankan, dipertahankan, atau dikejar.
- **Apresiasi**: pujian, perayaan, dan 9 penghargaan.
- **Catatan**: curhat, lesson learned, dan syukur, lengkap dengan mood dan pencarian.
- Mode terang dan gelap, bisa dipasang di layar utama HP, dan tetap terbuka saat offline.

## Pasang di GitHub Pages

1. Buat repository baru di GitHub, misalnya `asa`, pilih **Public**.
2. Klik **Add file > Upload files**, lalu seret semua **isi** folder ini (bukan foldernya). `index.html` harus ada di halaman paling depan repository.
3. Klik **Commit changes**.
4. Buka **Settings > Pages**. Di **Branch** pilih `main` dan `/ (root)`, lalu **Save**.
5. Tunggu sebentar. Alamatnya `https://USERNAME.github.io/asa/`.

Lewat terminal:

```bash
git init -b main
git add .
git commit -m "Versi pertama Asa"
git remote add origin https://github.com/USERNAME/asa.git
git push -u origin main
```

## Pasang di HP

- **iPhone**: buka alamatnya di Safari, tekan Bagikan, lalu **Tambah ke Layar Utama**.
- **Android**: buka di Chrome, lalu tekan **Pasang** di Beranda (atau menu titik tiga, **Instal aplikasi**).

Di iPhone langkah ini penting: Safari bisa menghapus data situs yang lama tidak dibuka kalau belum dipasang. Pasang dulu, baru isi datanya.

## Aplikasi Android (APK)

`.github/workflows/apk.yml` merakit APK setiap kali kode berubah dan menaruhnya di **Releases** sebagai `asa.apk`. Butuh satu secret bernama `ASA_KUNCI` (Settings > Secrets and variables > Actions). Kunci ini jangan pernah ditaruh di dalam repository.

## Data dan privasi

Semua data tersimpan di browser perangkat (localStorage), tidak ada yang dikirim ke GitHub atau server lain. Akibatnya data tidak ikut pindah antar perangkat. Pakai **Pengaturan > Unduh cadangan** dan **Pulihkan dari cadangan**. File cadangan berisi curhatmu juga, jadi jangan diunggah ke repository.

## Isi kode

| File | Isi |
| --- | --- |
| `index.html` | Kerangka halaman |
| `css/style.css` | Tampilan. Warna ada di blok paling atas |
| `js/logic.js` | Hitungan OKR, periode, saran target, evaluasi, penghargaan |
| `js/store.js` | Simpan, muat, dan data contoh |
| `js/app.js` | Halaman, formulir, dan tombol |
| `js/motion.js` | Animasi gelembung kaca dan transisi |
| `sw.js`, `manifest.webmanifest`, `icons/` | Supaya bisa dipasang dan dibuka offline |

Tidak perlu build atau instal apa pun. Untuk mencoba di komputer, klik dua kali `index.html`.
