# Monthly Employee Review

Aplikasi penilaian kinerja bulanan untuk tiga perusahaan. Aplikasi langsung membuka dashboard. Ubah nama perusahaan dari menu **Profil**, lalu tambahkan karyawan dan pilih periode dari menu **Karyawan**.

## Alur penilaian

Pilih perusahaan dan bulan di menu **Review**. Isi draf, lalu ajukan untuk pemeriksaan. Pada layar pemeriksaan, setujui hasil atau kembalikan ke draf dengan alasan revisi. Setelah disetujui, finalisasi agar hasil masuk ke dashboard, riwayat bulanan, dan ekspor CSV.

Mode pribadi menggunakan tahapan status lokal. Pemeriksaan dan persetujuan dilakukan oleh pengguna yang sama dalam profil browser tersebut. Ringkasan menyimpan skor, bobot, catatan pendukung, alasan N/A, dan waktu perubahan status. Hasil final lama tetap bisa dibuka.

## Laporan dan tindak lanjut

Di **Laporan**, pilih perusahaan, karyawan, bulan akhir, dan rentang 3, 6, atau 12 bulan. Tren menggunakan hasil final yang tercatat pada setiap bulan. Bulan yang belum memiliki hasil tampil kosong. Gunakan **Ekspor Excel** untuk mengunduh tren, detail penilaian, dan tindak lanjut, atau **Cetak / PDF** untuk memakai dialog cetak browser.

Tambahkan target dan tenggat dari ringkasan penilaian final. Target muncul di Laporan dan dapat ditandai selesai setelah hasil tindak lanjut diisi. Panel Laporan menampilkan seluruh periode coaching untuk perusahaan atau karyawan yang dipilih. Pengingat di Dashboard tampil ketika aplikasi dibuka dan ada tenggat dalam tujuh hari atau sudah lewat.

## Pengembangan lokal

```sh
npm ci
npm run dev
npm test
npm run build
```

Draf, nama perusahaan, daftar karyawan, dan hasil tersimpan di profil browser yang digunakan. Perangkat atau profil browser lain memiliki penyimpanan sendiri. Hasil final dapat diekspor sebagai CSV.

- [Akses offline dan pemasangan P5](docs/OFFLINE-P5.md)
- [Cadangan, pemulihan, dan deployment P4](docs/RELEASE-P4.md)
- [Blueprint](docs/BLUEPRINT.md)
- [Arsip implementasi Supabase P1](docs/SUPABASE-P1.md)

Kode di repo ini dapat digunakan dengan data fiktif saat menguji. Simpan data karyawan dan arsip CSV di perangkat yang kamu kelola.

## Ruang Kinerja di Supabase

Build produksi menggunakan Supabase Auth dengan tautan masuk email dan ruang kerja pribadi di PostgreSQL. Data dibatasi per akun yang diberi akses dan perubahan dari perangkat lama tidak dapat menimpa revisi yang lebih baru. Buka tautan email di perangkat yang ingin dipakai.

Terapkan migrasi `20261218000300_personal_workspace.sql`, daftarkan email pemilik di `mer_workspace_access` lewat administrator Supabase, dan tambahkan URL produksi sebagai redirect yang diizinkan di Supabase Auth. Isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY` saat build. Skrip hanya memerlukan publishable key.

Build tanpa konfigurasi Supabase membuka aplikasi lokal. Pada build produksi, gunakan tautan arsip browser dari layar masuk untuk mengunduh cadangan lama, lalu pulihkan cadangan dari **Pengaturan** setelah masuk ke Supabase.
