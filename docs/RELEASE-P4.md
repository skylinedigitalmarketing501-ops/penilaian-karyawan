# Rilis P4

## Cadangkan dan pulihkan data

Buka **Profil → Cadangan dan pemulihan → Unduh cadangan JSON**. Cadangan versi 1 menyertakan tiga perusahaan, karyawan, draf, catatan, hasil final, riwayat pemeriksaan, dan coaching. File JSON dapat dibaca siapa pun yang memiliki salinannya, jadi simpan di tempat yang aksesnya kamu kelola.

Untuk pindah profil browser, buka aplikasi di profil tujuan dan pilih file JSON di menu yang sama. Aplikasi memeriksa struktur dan menampilkan ringkasan terlebih dahulu. Tombol **Pulihkan data** meminta konfirmasi sebelum mengganti data lokal. Jika profil tujuan berisi data, simpan cadangan profil tujuan sebelum menggantinya.

## Build dan deployment

```sh
npm ci
npm test
npm run build
npm run check:dist
```

GitHub Actions menyiapkan artefak `monthly-employee-review-dist` setelah pemeriksaan lulus. Sajikan isi `dist/` lewat HTTPS atau di `localhost`; jalur aset mendukung root dan subfolder. Deployment hanya memuat aset aplikasi. Data tetap berada di profil browser, terpisah berdasarkan origin (protokol, host, dan port). Saat pindah origin, pindahkan data lewat cadangan JSON.

## Pemeriksaan operasional

Gunakan hasil GitHub Actions untuk memantau tes dan kelengkapan aset rilis. Setelah menerbitkan build, buka URL deployment melalui profil uji baru, periksa dashboard, unduh dan pulihkan cadangan fiktif, lalu uji ekspor Excel. Jangan gunakan data karyawan asli untuk smoke test.

Build produksi memuat font dari aset lokal. Content Security Policy membatasi sumber skrip dan koneksi ke origin aplikasi serta mengizinkan worker lokal untuk ekspor. Penyimpanan browser dan cadangan JSON tidak terenkripsi oleh aplikasi. Untuk deployment tanpa login, gunakan origin yang kamu kelola dan pisahkan dari aplikasi lain.

Integrasi absensi/HRIS bersifat opsional dan memerlukan sistem sumber yang ditentukan. Rilis ini tidak mengaktifkan transfer atau sinkronisasi data eksternal.
