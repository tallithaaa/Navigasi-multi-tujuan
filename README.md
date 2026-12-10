# JalurKita

Aplikasi web untuk mencari rute ke beberapa tujuan sekaligus di sekitar kampus ITS Sukolilo, Surabaya. Idenya mirip fitur multi tujuan di Grab atau Gojek: pilih satu titik awal, pilih beberapa tujuan, lalu aplikasi menampilkan rutenya.

Peta memakai OpenStreetMap dengan Leaflet.js. Perhitungan rutenya saya tulis sendiri di JavaScript, tanpa API routing dari luar.

## Fitur

- Pilih titik awal dan maksimal 7 tujuan, bisa dengan klik marker di peta atau lewat kotak pencarian.
- Tujuan bisa dihapus dengan klik ulang marker-nya atau tombol ×. Tombol Ulang untuk mulai dari awal.
- Dua mode rute:
  - Sesuai urutan: tujuan dikunjungi sesuai urutan yang dipilih.
  - Rute tercepat: urutan diabaikan, dari posisi sekarang selalu pergi ke tujuan yang paling dekat dulu (greedy).
- Rute digambar di peta dengan warna berbeda tiap ruas. Nomor di marker menyesuaikan urutan kunjungan.
- Panel hasil berisi urutan kunjungan, jarak tiap ruas, total jarak, perkiraan waktu tempuh (motor 20 km/jam), dan perbandingan dengan mode lainnya.
- Animasi motor yang berjalan mengikuti rute (bisa dijeda dan diulang).
- Menu "Jelajahi jaringan jalan" untuk melihat animasi BFS, DFS, dan pohon hasil BFS.
- Tampilan menyesuaikan layar HP.

## Cara Menjalankan

Aplikasi ini perlu dibuka lewat Live Server, tidak bisa langsung double-click `index.html`. Kalau dibuka langsung sebagai file, server peta OpenStreetMap menolak permintaannya sehingga peta tidak muncul (403 Access Blocked).

1. Buka folder proyek di VS Code.
2. Install ekstensi Live Server kalau belum ada.
3. Klik kanan `index.html`, pilih Open with Live Server.

Bisa juga lewat terminal: jalankan `python -m http.server 5500` di folder proyek, lalu buka `http://localhost:5500`.

## Algoritma yang Dipakai

Semua algoritma ada di `js/algoritma.js`.

- Graph: lokasi dan jalan disimpan sebagai graph (adjacency list). Ada 11 titik (8 lokasi dan 3 penghubung) dan 14 jalan dua arah.
- Haversine: menghitung panjang jalan dari koordinat (`hitungJarakMeter`).
- Dijkstra: mencari jalur terpendek dari satu lokasi ke lokasi lain (`dijkstra`).
- Greedy: dipakai di mode rute tercepat, selalu memilih tujuan yang paling dekat dulu (`ruteGreedy`).
- BFS: mengecek apakah semua tujuan bisa dicapai dari titik awal (`bfs`, `semuaTerhubung`).
- DFS: penelusuran graph secara mendalam (`dfs`).
- Tree: hasil BFS disusun jadi pohon dengan titik awal sebagai akarnya (`buatPohon`).

## Greedy Belum Tentu Paling Pendek

Greedy hanya melihat tujuan terdekat dari posisi sekarang, tanpa memikirkan tujuan-tujuan setelahnya. Contohnya di data aplikasi ini:

Titik awal Tower 2 ITS, tujuan Sakinah, Kantin Pusat ITS, dan J One.

Mode rute tercepat (greedy):
1. Tower 2 ITS ke Kantin Pusat ITS = 530 m (lebih dekat daripada ke Sakinah yang 586 m)
2. Kantin Pusat ITS ke J One = 944 m
3. J One ke Sakinah = 1.976 m, karena harus balik jauh lagi ke selatan

Total 3.450 m.

Kalau urutannya Sakinah, Kantin Pusat ITS, lalu J One:
1. Tower 2 ITS ke Sakinah = 586 m
2. Sakinah ke Kantin Pusat ITS = 1.116 m
3. Kantin Pusat ITS ke J One = 944 m

Total 2.646 m.

Jadi di kasus ini greedy malah 804 m lebih jauh. Greedy cepat dan sederhana, tapi tidak selalu menghasilkan rute terpendek. Untuk mendapat rute yang benar-benar paling pendek, semua kemungkinan urutan harus dicoba (masalah ini dikenal sebagai Travelling Salesman Problem).

## Struktur File

```
├── index.html
├── css/
│   └── style.css      tampilan
├── js/
│   ├── data.js        daftar lokasi dan jalan
│   ├── algoritma.js   semua algoritma
│   └── app.js         peta, tombol, dan animasi
└── README.md
```

## Screenshot
<img width="2880" height="1526" alt="TAMPAK UI" src="https://github.com/user-attachments/assets/d18f4183-3e1f-4d9b-bb91-87f3cc84f6d5" />


## Video Demo

https://github.com/user-attachments/assets/8fc6e8e6-9497-4310-9e8c-1d7131ca3a05



