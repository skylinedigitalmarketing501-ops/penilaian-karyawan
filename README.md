# Monthly Employee Review

Aplikasi mobile-first untuk penilaian kinerja bulanan lintas perusahaan.

## Pengembangan lokal

```sh
npm ci
npm run dev
npm test
npm run build
```

Tanpa konfigurasi Supabase, aplikasi membuka demo dengan data sintetis. Untuk mengaktifkan ruang kerja dengan login, isi `.env.local` berdasarkan `.env.example`.

- [Blueprint](docs/BLUEPRINT.md)
- [Panduan demo P0](docs/IMPLEMENTATION.md)
- [Setup dan pengujian Supabase P1](docs/SUPABASE-P1.md)

Gunakan data sintetis untuk pengujian. Jangan commit data karyawan, kata sandi, token sesi, atau API secret.
