# Monthly Employee Review

Aplikasi penilaian kinerja bulanan untuk tiga perusahaan. Aplikasi langsung membuka dashboard. Ubah nama perusahaan dari menu **Profil**, lalu tambahkan karyawan dan pilih periode dari menu **Karyawan**.

## Alur penilaian

Pilih perusahaan dan bulan di menu **Review**. Isi draf, lalu ajukan untuk pemeriksaan. Pada layar pemeriksaan, setujui hasil atau kembalikan ke draf dengan alasan revisi. Setelah disetujui, finalisasi agar hasil masuk ke dashboard, riwayat bulanan, dan ekspor CSV.

Mode pribadi menggunakan tahapan status lokal. Pemeriksaan dan persetujuan dilakukan oleh pengguna yang sama dalam profil browser tersebut. Ringkasan menyimpan skor, bobot, catatan pendukung, alasan N/A, dan waktu perubahan status. Hasil final lama tetap bisa dibuka.

## Pengembangan lokal

```sh
npm ci
npm run dev
npm test
npm run build
```

Draf, nama perusahaan, daftar karyawan, dan hasil tersimpan di profil browser yang digunakan. Perangkat atau profil browser lain memiliki penyimpanan sendiri. Hasil final dapat diekspor sebagai CSV.

- [Blueprint](docs/BLUEPRINT.md)
- [Arsip implementasi Supabase P1](docs/SUPABASE-P1.md)

Kode di repo ini dapat digunakan dengan data fiktif saat menguji. Simpan data karyawan dan arsip CSV di perangkat yang kamu kelola.
