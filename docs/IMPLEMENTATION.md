# Implementasi P0 (demo)

## Jalankan secara lokal

```bash
npm install
npm run dev
```

Buka alamat yang diberikan Vite. Untuk pemeriksaan:

```bash
npm test
npm run build
```

## Modul yang sudah dibuat

- Dashboard, metrik review selesai, dan grafik rata-rata per periode (data simulasi)
- Daftar enam karyawan simulasi dari tiga perusahaan
- Form 40 indikator dalam 8 aspek dengan skor 1–5, N/A beralasan, dan catatan wajib skor ekstrem
- Penilaian dengan bobot 100%, ringkasan aspek, riwayat bulanan, delta skor
- Catatan evaluasi, penyimpanan final demo, cetak/PDF melalui dialog browser, ekspor CSV
- LocalStorage untuk draft dan hasil *hanya di browser perangkat pengguna*

## Batasan penting

P0 **belum layak untuk data nyata**: tanpa login, API, database, persetujuan HRD, role isolation maupun enkripsi data browser. Semua contoh karyawan fiktif. Nilai final demo tidak bisa diedit kecuali menghapus semua data demo. Tidak ada sinkronisasi antarperangkat. Hasil cetak memakai print-to-PDF browser, bukan PDF server.

## P1 selanjutnya

Auth dan role, PostgreSQL dengan tenant isolation, master data dan periode persisten, CRUD indikator berversi. Rancang migrasi dan validasi sebelum go-live.
