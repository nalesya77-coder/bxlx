# Panduan Keamanan BXL Official

Simpan file ini di repo (boleh Private). Isinya tidak memuat password apa pun.

## Yang sudah dijaga otomatis oleh website
- Password disimpan terenkripsi (scrypt). Tidak ada yang bisa melihatnya, termasuk owner dan developer.
- Satu akun hanya aktif di satu HP. Login dari HP baru harus disetujui dari HP lama.
- Akun terkunci 15 menit setelah 5 kali salah password.
- Batas percobaan login, daftar, dan tukar kode per perangkat (anti tebak-tebakan).
- Header keamanan: anti iframe (clickjacking), anti sniff, HTTPS paksa, CSP.
- Semua aksi owner dan Co-Owner dicatat (Dashboard Owner, tab Keamanan).
- Kunci API bot (BOT_API_KEY) dicek dengan perbandingan aman dan dibatasi per IP.
- Owner dan Co-Owner tidak bisa dihapus lewat fitur hapus akun.

## Wajib kamu kerjakan (hanya kamu yang bisa)
1. Vercel, Settings, Environment Variables, isi:
   - OWNER_PASSWORD: password owner baru, minimal 12 huruf. Setelah diisi, Redeploy.
   - BOT_API_KEY: kunci acak minimal 20 huruf untuk bot.
   - Tab Keamanan di dashboard akan menampilkan tanda hijau kalau keduanya sudah benar.
2. GitHub: ubah repo menjadi Private (Settings, paling bawah, Change visibility).
3. Aktifkan 2FA (verifikasi 2 langkah) di GitHub, Vercel, dan Upstash.
4. Ganti password yang pernah terlihat di chat atau screenshot:
   - Owner: lewat OWNER_PASSWORD (poin 1).
   - Co-Owner Aurelia: Profil, Ganti password.
5. Putar ulang token Upstash (Upstash, database, Reset token), update di Vercel, Redeploy.
6. Cek riwayat commit di GitHub secara berkala. Kalau ada commit yang bukan kamu, segera ganti semua password dan token.
7. Pastikan domain bxl.web.id menunjuk ke project Vercel milik kamu sendiri.

## Kebiasaan aman
- Jangan kirim password, token, atau isi file .env ke siapa pun, termasuk di chat.
- Isi Data Produk jangan memakai password yang dipakai di tempat lain.
- Kalau ada aktivitas aneh di tab Keamanan, tekan "Keluar dari semua perangkat", lalu ganti password.
- Hati-hati dengan link "verifikasi" atau "hadiah" yang meminta login.
