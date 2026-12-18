# Supabase P1

Dokumen ini mengarsipkan konfigurasi P1. Aplikasi aktif menggunakan penyimpanan lokal melalui `main.js`. Konfigurasi Supabase di bawah berlaku untuk implementasi P1 terdahulu.

P1 mencakup login email dan kata sandi, daftar karyawan berdasarkan cakupan perusahaan, periode bulanan, rubrik 8 aspek dengan 40 indikator, dan penyimpanan draf di PostgreSQL. Skala dan bobot awal mengikuti rubrik demo. Validasi kelengkapan, persetujuan, publikasi, dan hasil final karyawan masuk P2.

## Siapkan proyek pengujian

1. Buka proyek dari [Supabase Dashboard](https://supabase.com/dashboard). Untuk proyek yang sudah berisi data, tinjau migrasi dan uji di salinan atau lingkungan pengujian sebelum menerapkannya. Semua objek P1 memakai awalan `mer_`.
2. Terapkan kedua file di `supabase/migrations` secara berurutan. Gunakan Supabase CLI untuk mencatat riwayat penerapan migrasi. Jika memakai SQL Editor pada proyek baru, jalankan isi setiap file sekali dan catat versi yang telah diterapkan sebelum memakai CLI.
3. Di Authentication, nonaktifkan pendaftaran mandiri bila proyek dikhususkan untuk pemakaian internal. Buat akun uji melalui Dashboard dan gunakan ID akun untuk penugasan.
4. Siapkan `mer_companies`, lalu `mer_departments`, `mer_memberships`, `mer_employees`, `mer_periods`, dan `mer_reviewer_assignments` melalui akun administrator database. Gunakan satu bulan dengan `is_open = true` untuk pengujian pengisian. Isi `mer_employees.user_id` jika karyawan memiliki akun. Departemen, keanggotaan penilai, periode, dan karyawan harus berada di perusahaan yang sesuai.
5. Salin `.env.example` ke `.env.local`. Isi `VITE_SUPABASE_URL` dengan Project URL dan `VITE_SUPABASE_PUBLISHABLE_KEY` dengan key berawalan `sb_publishable_`. Jalankan kembali Vite setelah mengubah konfigurasi.

Browser menggunakan publishable key dan sesi pengguna. Rahasia proyek dan kredensial administrator tetap di Supabase atau pengelola rahasia. Nama perusahaan, akun dan data karyawan asli tidak disimpan di repo ini.

## Hak akses P1

| Peran | Akses |
|---|---|
| Admin, HRD | Membaca direktori dan draf di perusahaan tempatnya terdaftar |
| Manajer, supervisor | Membaca karyawan yang ditugaskan dan menyimpan draf miliknya saat periode terbuka |
| Karyawan | Melihat profil karyawannya sendiri di perusahaan tempatnya terdaftar |
| Direksi | Mengakses konteks perusahaan dan periode. Laporan agregat menyusul |
| Administrator database | Mengelola perusahaan, data induk, penugasan, periode dan keanggotaan |

Setiap draf terikat pada satu pasangan karyawan dan periode di perusahaan tersebut. Revisi optimistis mencegah tab yang tertinggal menimpa pembaruan. Draf menyimpan versi rubrik, skor, catatan indikator, serta evaluasi. Skor yang terlihat di form adalah perkiraan. Perhitungan final di server masuk P2.

## Uji penerimaan

- Jalankan `npm test` dan `npm run build`.
- Jalankan `supabase/tests/p1_access.sql` pada database pengujian yang sudah dimigrasi. Skrip memakai fixture fiktif dan mengembalikannya dengan rollback.
- Masuk dengan akun penilai dan pastikan hanya penugasan aktif yang terlihat. Isi draf, muat ulang, dan periksa hasilnya.
- Coba buka draf yang sama dari dua sesi akun penilai. Setelah sesi pertama menyimpan, sesi kedua harus menerima pesan bahwa draf berubah ketika mencoba menyimpan revisi lamanya.
- Masuk dengan akun HRD pada perusahaan yang sama untuk melihat draf. Gunakan akun perusahaan lain untuk memeriksa pemisahan akses.
