# Master Blueprint v1.0 — Monthly Employee Review

Tanggal: 18 Desember 2026. Status: disetujui sebagai baseline teknis *untuk implementasi bertahap*; aturan HR masih perlu validasi.

## 1. Tujuan dan batasan
Aplikasi mobile-first untuk penilaian **kinerja bulanan** karyawan (bukan tes kompetensi). Tiga perusahaan dapat dikelola terpisah oleh manajemen terpusat. Penilaian mencatat skor, bukti, feedback, tren, dan coaching.

**Non-goals v1:** payroll, absensi real-time, keputusan otomatis promosi/sanksi, ranking karyawan yang berbeda jenis pekerjaan, AI scoring, dan sertifikasi.

## 2. Peran / akses
- Super Admin: konfigurasi global, pengelolaan akun dan perusahaan.
- HRD: kelola periode, indikator dan bobot, review, approve/reject hasil, laporan sesuai scope.
- Manager: melihat tim dan agregat departemen di scope-nya; menyetujui hasil jika ditugaskan.
- Supervisor/Leader: mengisi penilaian untuk *assigned employees* saja.
- Karyawan: membaca hasil final miliknya, mengisi acknowledgement dan tanggapan; tidak dapat mengubah angka.
- Direksi: laporan agregat berdasarkan cakupan entitas.
Terapkan server-side RBAC + row-level access; sembunyikan menu di UI saja **tidak cukup**.

## 3. Kategori & bobot default
| Kode | Aspek | Bobot |
|---|---|---:|
| A | Kedisiplinan | 15% |
| B | Produktivitas | 20% |
| C | Kualitas pekerjaan | 20% |
| D | Tanggung jawab | 10% |
| E | Sikap & etika | 10% |
| F | Kerja sama & komunikasi | 10% |
| G | Inisiatif & pengembangan diri | 10% |
| H | K3, kebersihan & kepatuhan | 5% |
Total 100%. Ada 5 indikator per aspek (40 keseluruhan). Set indikator dan bobot dapat dikonfigurasi per job profile; perubahan dibuat sebagai **versi baru**, tidak mengubah snapshot penilaian lama.

## 4. Skor
Skala 1 = sangat kurang, 2 = kurang, 3 = memenuhi standar/baik, 4 = sangat baik, 5 = istimewa. Gunakan BARS khusus tiap indikator pada fase berikutnya dan bukti wajib untuk skor ekstrem (1,2,5).
- Nilai aspek = rata-rata skor indikator *yang berlaku dan terisi* / 5 × 100.
- Nilai total = Σ(nilai aspek × bobot yang berlaku) / Σ(bobot berlaku).
- Jika semua indikator pada aspek N/A, bobot aspek dikeluarkan dan dinormalisasi (bukan otomatis 0).
- Nilai hanya final jika semua indikator wajib terisi dan semua N/A beralasan.
- Skor 3 menghasilkan 60/100; 1 menghasilkan 20/100; kategori: 90–100 A, 80–<90 B, 60–<80 C, 40–<60 D, <40 E.
- Jaga agregat sebagai angka dengan ketelitian; pembulatan hanya saat presentasi.
- Nilai bulan lalu dan delta wajib membandingkan *metodologi yang sama* atau tandai tidak sebanding.
- Keselamatan/kepatuhan kritis dapat memicu flag review tanpa digabungkan otomatis menjadi keputusan disipliner.
- Baca data absensi dengan status izin/cuti sah; jangan anggap izin sah sebagai pelanggaran.

## 5. Siklus assessment
DRAFT → SUBMITTED → UNDER_REVIEW → (RETURNED_TO_SUPERVISOR | APPROVED) → PUBLISHED → ACKNOWLEDGED.
Setelah PUBLISHED nilai terkunci; koreksi memerlukan workflow revisi dengan log lengkap. Unique assessment per (employee,period,version). Atasan tidak menilai diri sendiri. Penilai harus punya assignment aktif; approver tidak boleh menyetujui penilaian dirinya sendiri.

## 6. Navigasi
Bottom nav mobile: Dashboard, Review, Karyawan, Profil. Desktop: sidebar. Halaman tambahan: detail karyawan, detail review, hasil bulanan, riwayat, coaching, setting indikator, periode, laporan & user management.

## 7. Design system
- UI: Lime #5ED21C, near-black #111411, white #FFFFFF; supporting gray and semantic colors.
- Font: Plus Jakarta Sans 400/500/600/700/800; numeric tabular.
- Grid: mobile-first, bento 2-kolom untuk kartu kecil, single-column form.
- Radius: 16–28px, pill 999px. Blur 20–32px selective on nav, floating sheet and selected cards; fallback solid for accessibility/performance.
- Motion 120–300ms, support prefers-reduced-motion.
- Focus visible, touch target >=44px, aria labels, contrast >= WCAG AA where applicable.
- Dashboard cards, donut score, chart tren, form 5-point, and monthly summary follow supplied iOS-inspired visual reference.
- Do not package or redistribute reference image as a production asset without rights verification.

## 8. Data model (production target)
companies(id,name); departments(id,company_id,name); job_profiles(id,company_id,title); employees(id,company_id,department_id,job_profile_id,employee_no,full_name,active); memberships(user_id,company_id,role); reviewer_assignments(reviewer_id,employee_id,valid_from,valid_to); periods(id,company_id,year,month,status,deadline); aspects(id,code,name); indicators(id,aspect_id,code,label,description,active); indicator_anchors(indicator_id,score,behavior); rubric_versions(id,company_id,job_profile_id,version,status); rubric_items(rubric_version_id,indicator_id,weight,required); assessments(id,employee_id,period_id,reviewer_id,rubric_version_id,status,total_score,submitted_at,approved_by,approved_at); assessment_scores(assessment_id,indicator_id,score,n_a_reason,note); evidence(id,assessment_id,score_id,storage_path,mime_type); comments(id,assessment_id,actor_id,body,visibility); coaching(id,employee_id,assessment_id,action,owner_id,due_date,status); audit_events(id,actor_id,entity_type,entity_id,event,before_json,after_json,created_at).
Use FK constraints, company-scoped policies, unique indexes, checks and immutable published snapshots.

## 9. Backend/API target
Authenticated endpoints /me, /companies, /employees, /periods, /rubrics, /assessments (GET/POST/PATCH), /assessments/:id/submit, /review, /approve, /publish, /acknowledge, /reports, /coaching. Require schema validation (Zod), session refresh, rate limiting, structured audit logging, pagination. Server computes scores; never trust client totals.

## 10. Security & compliance
Production MUST require authenticated sessions, role-scoped authorization, row-level filtering, HTTPS, restricted signed URLs, encrypted backups, least privilege, data retention policy, deletion/correction process, and human oversight. Observe Indonesia's UU No. 27/2022 tentang Pelindungan Data Pribadi. Never put employee datasets or Supabase service-role keys into public repository. .env.local is ignored.

## 11. Implementation slices & acceptance
**P0 — this repository:** blueprint, responsive functional **DEMO frontend**, 40-indicator seeded rubric, editable scoring, local history, CSV export, print preview. Demo data synthetic and storage browser-only. NO authentication, RLS, production database, or real employee records; show explicit demo banner.
**P1:** secure auth + company isolation + schema/migrations + role permissions + seeds; test cross-company isolation.
**P2:** persistent employees, rubric versioning, periods, supervisor assignments, real assessment workflow, submit/approve; tests for RBAC, validation, N/A and immutability.
**P3:** employee portal, 3/6/12 month trends, coaching, PDF/Excel, notifications, accessibility, full E2E.
**P4:** integration with attendance/HRIS (optional) and deployment, monitoring, backup restore and security audit.

Definition of Done: lint/build pass, visual mobile 360px and desktop 1440px, keyboard interaction, no sensitive commits, test scores and role isolation, verified deployment smoke test.

## 12. Outstanding HR decisions
Validate eight aspects, 40 indicator wording, critical safety rules, scoring grade thresholds, proof requirements, approved absence interpretation, privacy/retention, organization assignments, appeal windows, and management reporting scope.
