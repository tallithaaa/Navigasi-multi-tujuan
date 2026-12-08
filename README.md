# JalurKita — Aplikasi Web Navigasi Multi-Tujuan

**JalurKita** adalah aplikasi web navigasi multi-tujuan interaktif di kawasan kampus ITS Sukolilo dan sekitarnya (Surabaya) berbasis peta OpenStreetMap dan Leaflet.js, yang seluruh logika pencarian rutenya dibangun dari nol menggunakan JavaScript murni tanpa API routing eksternal.

---

## Fitur Utama

1. **Pemilihan Titik Awal & Multi-Tujuan (Maksimal 7 Tujuan)**
   - Klik langsung marker di peta atau gunakan kotak pencarian dengan saran otomatis.
   - Klik ulang titik yang dipilih atau gunakan tombol `×` untuk menghapus, serta tombol **Ulang** untuk reset.
2. **Dua Mode Perhitungan Rute**
   - **Sesuai urutan**: mengunjungi tujuan persis mengikuti urutan input pengguna.
   - **Rute tercepat (otomatis / Greedy)**: mengabaikan urutan input dan selalu menuju titik tujuan terdekat lewat jalan dari posisi saat ini.
3. **Visualisasi Peta & Ringkasan Rute**
   - Garis rute berwarna dengan outline putih (ruas lebih awal lebih tebal) dan auto-zoom ke seluruh rute.
   - Pin bernomor di peta otomatis menyesuaikan urutan kunjungan sebenarnya.
   - Ringkasan urutan kunjungan (`S → 1 → 2 → ...`), jarak tiap ruas, daftar lokasi yang dilewati, total jarak, perkiraan waktu tempuh motor (`20 km/jam`), dan perbandingan antar kedua mode.
4. **Animasi Kendaraan (Ikon Motor)**
   - Kontrol lengkap **Mulai Animasi**, **Jeda / Lanjutkan**, dan **Ulangi** dengan status perjalanan (*Siap berangkat*, *Sedang berjalan*, *Dijeda*, *Tiba di tujuan akhir*).
5. **Jelajahi Jaringan Jalan**
   - Animasi penelusuran **BFS**, **DFS**, serta tampilan struktur **Pohon rute (Tree)** dalam bentuk daftar berindentasi.
6. **Responsif Desktop & HP**
   - Panel terstruktur rapi di kiri pada layar desktop, serta kartu atas penuh lebar dan *bottom sheet* pada layar HP.

---

## Cara Menjalankan (Wajib Live Server)

> **Penting:** Aplikasi **wajib** dijalankan melalui server HTTP lokal (seperti ekstensi **Live Server** di VS Code), **bukan** dengan *double-click* file `index.html`.
>
> **Alasannya:** Server tile OpenStreetMap menolak permintaan halaman yang dibuka melalui protokol `file://` dan mengembalikan galat **403 Access Blocked**. Jika dibuka lewat `file://`, aplikasi akan menampilkan notifikasi *"Buka lewat Live Server agar peta tampil"*.

Langkah menjalankan di VS Code:
1. Buka folder proyek ini di **Visual Studio Code**.
2. Pastikan ekstensi **Live Server** (*Ritwick Dey*) sudah terpasang.
3. Klik kanan file `index.html` → pilih **Open with Live Server**.
4. Browser akan terbuka pada alamat seperti `http://127.0.0.1:5500/index.html`.

*(Alternatif lewat terminal jika Python terpasang: jalankan `python -m http.server 5500` di folder proyek lalu buka `http://localhost:5500`.)*

---

## Penjelasan Algoritma & Kaitan Materi Struktur Data

| Konsep / Materi | Implementasi di `js/algoritma.js` | Penjelasan Singkat |
|---|---|---|
| **Haversine** | `hitungJarakMeter(lokasiA, lokasiB)` | Menghitung jarak permukaan bumi antar dua titik koordinat `(lat, lng)` dalam satuan meter secara otomatis, sehingga panjang jalan tidak ditulis manual. |
| **Graph (Adjacency List)** | `buatGraph(daftarLokasi, daftarJalan)` | Merepresentasikan 13 lokasi (8 lokasi utama + 5 simpang penghubung) sebagai *node* dan 20 jalan dua arah sebagai *edge* berbobot jarak meter. |
| **Breadth-First Search (BFS)** | `bfs(graph, titikAwal)` & `semuaTerhubung(...)` | Menelusuri graph lapis demi lapis menggunakan **Queue (FIFO)** (`push` dan `shift`). Dipakai untuk animasi penjelajahan menyebar dan memastikan seluruh tujuan terjangkau dari titik awal. |
| **Depth-First Search (DFS)** | `dfs(graph, titikAwal)` | Menelusuri graph sedalam mungkin ke satu cabang sebelum mundur (*backtrack*) menggunakan **rekursi**. |
| **Tree (Pohon Penelusuran)** | `buatPohon(graph, titikAwal)` | Membentuk struktur pohon berakar (`akar`, `induk`, `daftar anak`) dari urutan BFS sehingga hierarki penjangkauan dari titik awal dapat dilihat sebagai daftar berindentasi. |
| **Dijkstra** | `dijkstra(graph, asal, tujuan)` | Mencari jalur terpendek antar dua node pada graph berbobot non-negatif menggunakan loop pencarian minimum sederhana (tanpa heap) dan menyusun jalur mundur dari catatan `sebelumnya`. |
| **Greedy (Nearest Neighbor)** | `ruteGreedy(graph, titikAwal, daftarTujuan)` | Pada setiap langkah selalu memilih tujuan tersisa dengan jarak **lewat jalan** (hasil Dijkstra) paling dekat dari posisi sekarang sampai seluruh tujuan dikunjungi. |

---

## Contoh Nyata: Greedy Tidak Selalu Menghasilkan Rute Terpendek

Algoritma **Greedy (Nearest Neighbor)** hanya melihat pilihan terbaik **saat ini** (*locally optimal*), tanpa mempertimbangkan posisi tujuan-tujuan berikutnya. Pada data jaringan jalan aplikasi ini, hal tersebut dapat dibuktikan langsung dengan kasus berikut:

- **Titik Awal:** `ITS Point`
- **Daftar Tujuan:** `J One`, `Tower 2 ITS`, `Sakinah`

### 1. Hasil Mode Otomatis (Greedy) — **Total: 2.289 m**
1. Dari **ITS Point**, jarak ke **Tower 2 ITS** adalah **418 m** (lewat `Taman INFINITS`), sedangkan ke **J One** adalah **496 m** (lewat `Tower 1 ITS → Simpang Rektorat ITS`). Karena `418 m < 496 m`, Greedy langsung memilih **Tower 2 ITS**.
2. Dari **Tower 2 ITS**, tujuan tersisa yang paling dekat adalah **Sakinah** (**586 m**).
3. Dari **Sakinah**, satu-satunya tujuan tersisa adalah **J One**, sehingga kendaraan harus berbalik jauh ke utara melewati `Tower 2 ITS → Taman INFINITS → Tower 1 ITS → Simpang Rektorat ITS → J One` sepanjang **1.285 m**.
- **Total Greedy:** `418 + 586 + 1.285 =` **`2.289 m`**

### 2. Hasil Urutan `J One → Tower 2 ITS → Sakinah` — **Total: 1.781 m**
1. **ITS Point → J One**: **496 m**
2. **J One → Tower 2 ITS**: **699 m**
3. **Tower 2 ITS → Sakinah**: **586 m**
- **Total:** `496 + 699 + 586 =` **`1.781 m`**

**Kesimpulan:** Pada kasus ini, rute Greedy ternyata **508 meter lebih jauh** dibandingkan mengunjungi `J One` terlebih dahulu. Ini membuktikan bahwa algoritma Greedy cepat dan praktis untuk *nearest neighbor*, tetapi **tidak menjamin solusi optimal global** seperti perhitungan seluruh permutasi (TSP eksak).

---

## Struktur File

```text
├── index.html        # Kerangka antarmuka dan pemuatan script (leaflet -> data -> algoritma -> app)
├── css/
│   └── style.css     # Tampilan desktop & responsif mobile (bottom sheet)
├── js/
│   ├── data.js       # 13 lokasi (8 utama + 5 penghubung) dan 20 ruas jalan dua arah
│   ├── algoritma.js  # Haversine, Graph, BFS, DFS, Tree, Dijkstra, Sesuai Urutan, Greedy
│   └── app.js        # Peta Leaflet, interaksi klik/cari, gambar rute, animasi motor, jelajah jaringan
└── README.md         # Dokumentasi aplikasi dan penjelasan algoritma
```

---

## Screenshot

### Tampilan Desktop
`[Placeholder: tambahkan screenshot tampilan desktop di sini]`

### Tampilan Mobile
`[Placeholder: tambahkan screenshot tampilan mobile / bottom sheet di sini]`

---

## Video Demo

`[Placeholder: tautan video demo aplikasi akan ditambahkan di sini]`
