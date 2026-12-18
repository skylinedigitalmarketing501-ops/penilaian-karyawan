# P5 — Akses offline dan pemasangan

Fase ini menerapkan PWA dan optimasi mobile pada mode pribadi setelah P4. Jalankan build produksi di HTTPS atau localhost. Setelah aplikasi dibuka dengan internet, **Profil → Pasang aplikasi** menampilkan status kesiapan offline. Jika browser menyediakan tombol pemasangan, tombol muncul di panel tersebut.

Aset aplikasi, font, ikon, serta kode ekspor Excel disimpan saat service worker selesai memasang cache. Penilaian dan coaching menggunakan penyimpanan browser yang sama seperti versi sebelumnya. Membuka aplikasi untuk pertama kalinya membutuhkan koneksi. Jika cache atau data situs dibersihkan, buka aplikasi dengan internet lagi dan gunakan cadangan JSON untuk memulihkan data bila diperlukan.

Setiap build memiliki versi cache tersendiri. Ketika pembaruan siap, tutup semua tab atau jendela dari aplikasi dan buka kembali agar versi baru mengambil alih. Pembaruan aset tidak mengganti data penilaian. Gunakan URL hosting yang sama agar profil browser menemukan data yang sama.

## Verifikasi

```sh
npm ci
npm test
npm run build
npm run check:dist
```

Di build produksi, buka aplikasi dan tunggu status offline siap. Matikan koneksi, muat ulang, ubah draf, lalu ekspor Excel dan cadangan JSON. Sambungkan lagi internet dan pastikan draf masih dapat dilanjutkan.
