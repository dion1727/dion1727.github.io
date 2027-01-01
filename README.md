<a href="https://dion1727.github.io/"><img src="docs/skybound.svg" alt="Dion Agung Kadang — Ideas. Built to move." width="100%"></a>

# Skybound · Dion Agung Kadang

[Portofolio](https://dion1727.github.io/) · [Proyek](https://dion1727.github.io/#work) · [Arcade](https://dion1727.github.io/#arcade) · [GitHub](https://github.com/dion1727)

Gerakkan kursor di atas **BUILT TO**. Partikel huruf akan menjauh, lalu kembali ke tempatnya. Ketuk judul untuk menerbangkan dua pesawat kertas dan mengirim gelombang melewati huruf. Saat kamu menggulir, pesawat kertas bergerak mengikuti jarak gulir. Berhenti di mana saja untuk membaca, termasuk di antara dua bagian. Gulir ke atas untuk menelusuri jalur yang sama ke arah sebaliknya.

## Jelajahi situs

- **Selected work** menampilkan delapan proyek. Pilih nama proyek, geser gambar ke samping, atau gunakan tombol panah. Kamu tetap bisa menggulir ke bawah saat jari menyentuh gambar. Ketuk gambar untuk memperbesar dan tekan Esc untuk menutup.
- **Off the clock** berisi tiga foto. Di bagian profil, seret bola atau ubah gravitasinya.
- **Browser arcade** menyediakan Commit Quest, Pixel Snake, dan Commit Breaker. Gunakan kontrol sentuh atau keyboard.
- **Contact** menampilkan enam tautan sosial. Sorot tautan untuk memunculkan warna platform dan animasi huruf. Buka **Quick links** di bawahnya untuk menampilkan empat pintasan. Tekan Esc untuk menutupnya.
- **Navigasi** menandai bagian yang sedang dibaca. Di desktop, klik tautan atau seret lensa kaca ke nama tujuan. Saat Motion aktif, perpindahan penuh lewat menu berlangsung sekitar dua detik. Gulir atau sentuh layar untuk menghentikan animasinya.
- **Motion** mengatur animasi. Dalam kedua mode, kamu bebas menggulir tanpa pindah otomatis ke bagian berikutnya. Jejak kursor hanya muncul di ruang kosong di belakang konten dan menghilang ketika kursor melewati teks atau tombol. Situs mengikuti preferensi gerak perangkat saat pertama dibuka.

## Jalankan di komputer

Ekstrak ZIP dan buka folder yang berisi `index.html`. Situs statis ini sudah menyertakan hasil kompilasi komponen React. Kamu bisa langsung menjalankannya tanpa memasang Node.js. Font dan gambar sudah tersedia di folder `assets`.

Di Windows dengan Python 3 terpasang, klik dua kali `JALANKAN_WEBSITE_LOKAL.bat`. Di macOS atau Linux, jalankan perintah berikut dari folder situs.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Buka [127.0.0.1:8000](http://127.0.0.1:8000/). Tekan Ctrl+C di terminal untuk menghentikan server.

## Perbarui portofolio

| Bagian | Berkas |
| --- | --- |
| Profil, tautan, daftar dan gambar proyek | `index.html` dan `assets/` |
| Tata letak, kaca, pesawat kertas | `styles.css` |
| Bentuk huruf dan gerak partikel | `particles.js` |
| Navigasi, galeri dan pengaturan gerak | `site.js` |
| Transisi kamera, awan, pintasan dan tautan sosial | `flight.js` dan `flight.css` |
| Jejak kursor dan animasi ketukan | `stardust.js` |
| Ilustrasi langit dan awan | `assets/sky.svg` dan `assets/cloud.svg` |
| Kaca navigasi, lensa dan tombol galeri | `components/GlassSurface.jsx`, `components/GlassSurface.css` dan `components/Skybound.jsx` |
| Transisi proyek | `components/ProjectGallery.jsx`, `components/LiquidDrag.jsx` dan `components/LiquidDrag.css` |
| Permainan, simulasi bola, kalender | `game.js`, `orbit-playground.js`, `radar.js`, `play.css` |
| Sampul README | `docs/skybound.svg` |

Untuk mengubah urutan proyek, sesuaikan urutan gambar beserta deskripsinya dan daftar tombol di `#project-rail`. Jika repositori SELA Atlas, LOGCU Diskal, SHELITS atau Dipasca sudah siap dibagikan, tambahkan tautan di bagian `.project-meta` masing-masing.

## Mengubah komponen React

Komponen ini diadaptasi dari [React Bits](https://reactbits.dev/). LiquidDrag beralih antarpratinjau proyek dalam 0,85 detik dan menggunakan Canvas 2D jika WebGL 2 tidak tersedia. GlassSurface, GlassGroup, dan GlassLens memakai versi ringan khusus navigasi dan tombol galeri. Efek pembiasan memakai filter browser untuk menghindari penggambaran ulang seluruh halaman ketika digulir. Tampilan kaca bisa sedikit berbeda di tiap browser.

File `surfaces.js` dan `surfaces.css` sudah siap dipakai, termasuk di GitHub Pages. Untuk mengubah kode React di `components/`, pasang Node.js dan jalankan dari folder yang berisi `package.json`.

```sh
npm install
npm run build
```

Perintah ini menyusun ulang kedua file dari `components/Skybound.jsx` beserta semua impor CSS. Simpan keduanya bersama perubahan kode sumber. Folder `node_modules` hanya diperlukan di komputer pengembangan.

Paket menyertakan React dan React DOM 19.2.7, JSX Runtime dan Scheduler. Lihat `LICENSE-react.txt` untuk lisensinya.

## GitHub Pages

1. Simpan salinan versi lama. Salin isi paket ini ke direktori utama repositori `dion1727.github.io`, termasuk `.nojekyll` dan folder `.github`. Pastikan `index.html` berada di tingkat teratas.
2. Periksa [daftar sebelum publikasi](PUBLIC_RELEASE_CHECKLIST.md), khususnya foto, tangkapan layar, dan kontak. Tinjau perubahan, lalu commit dan push.
3. Di **Settings → Pages**, pilih **Deploy from a branch → main → /(root)** bila memakai publikasi dari cabang utama.

Kalender dapat memakai salinan terakhir di `data/contributions.json` saat layanan aktivitas GitHub tidak merespons. Jika GitHub Actions aktif dan punya izin tulis, alur kerja `sync-contributions.yml` mengecek data publik setiap jam dan menyimpan perubahan pada berkas tersebut.
