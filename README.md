# Admin IFTECH Solusindo

Panel admin untuk website company profile IFTECH. Kedua aplikasi memakai
database dan Storage Supabase yang sama.

## Menjalankan

```bash
npm install
npx prisma generate
npm run dev
```

## Environment

| Variabel | Guna |
|---|---|
| `DATABASE_URL`, `DIRECT_URL` | Koneksi PostgreSQL Supabase. `DIRECT_URL` untuk migrasi. |
| `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY` | Akses Storage dari server. |
| `AUTH_SECRET` | Teks acak minimal 32 karakter untuk sesi login dan verifikasi dua langkah. Harus sama di semua server. |
| `SUPABASE_PROJECT_REF`, `SUPABASE_ACCESS_TOKEN` | Opsional. Nama, region, dan paket di halaman Server Supabase. |
| `SUPABASE_PLAN` | Opsional. `free` atau `pro`, bila token di atas tidak dipakai. |

Mengganti `AUTH_SECRET` mengeluarkan semua admin. Kode dari aplikasi
authenticator juga berhenti berlaku, jadi masuk dengan kode cadangan, lalu
matikan dan aktifkan lagi verifikasi dua langkah.

## Migrasi

```bash
npx prisma migrate deploy
```

Jalankan sebelum memasang versi baru, lalu pasang website company profile, baru
panel admin. Website versi lama tidak mengenal draf proyek dan jadwal terbit,
sehingga akan menampilkannya.

## Cadangan

- **Harian:** dibuat otomatis saat panel pertama kali dibuka pada hari itu, dan
  disimpan di bucket privat `Iftech-backups`. Isinya semua data dan teks
  artikel, tanpa gambar. 30 terakhir disimpan.
- **Lengkap:** unduh di halaman Cadangan Data, lalu simpan di luar Supabase.
  Isinya semua data dan semua gambar.
- **Pulihkan:** dari halaman yang sama, dari cadangan harian atau dari berkas
  ZIP. Akun admin dan log aktivitas tidak ikut dipulihkan.

`npm run backup` membuat cadangan lengkap ke folder `backups/` dan menyisakan
14 terbaru. Untuk folder lain: `npm run backup -- D:/cadangan`. Supaya berjalan
tiap hari di Windows, jalankan ini sekali di Command Prompt:

```bat
schtasks /create /tn "Cadangan IFTECH" /sc daily /st 20:00 /tr "cmd /c cd /d <folder proyek> && npm run backup"
```

## Semua admin terkunci

`npm run seed` mengembalikan akun `admin` dengan password bawaan dan mematikan
verifikasi dua langkahnya. Setelah masuk, ganti passwordnya di
halaman Akun Saya.
