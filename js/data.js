// Daftar semua titik lokasi (node) di kawasan ITS Sukolilo dan sekitarnya.
// Koordinat di bawah ini adalah perkiraan awal dan perlu diverifikasi lewat Google Maps / OSM.
const DAFTAR_LOKASI = [
  // --- 8 Lokasi Utama ---
  {
    id: "sakinah",
    nama: "Sakinah",
    kategori: "Supermarket",
    lat: -7.29044,
    lng: 112.79636
  },
  {
    id: "taman_infinits",
    nama: "Taman INFINITS",
    kategori: "Taman",
    lat: -7.28360,
    lng: 112.79490
  },
  {
    id: "its_point",
    nama: "ITS Point",
    kategori: "Kafe",
    lat: -7.28195,
    lng: 112.79610
  },
  {
    id: "j_one",
    nama: "J One",
    kategori: "Kuliner",
    lat: -7.28080,
    lng: 112.79180
  },
  {
    id: "tower_2",
    nama: "Tower 2 ITS",
    kategori: "Gedung",
    lat: -7.28528,
    lng: 112.79530
  },
  {
    id: "tower_1",
    nama: "Tower 1 ITS",
    kategori: "Gedung",
    lat: -7.28165,
    lng: 112.79410
  },
  {
    id: "kantin_pusat",
    nama: "Kantin Pusat ITS",
    kategori: "Kuliner",
    lat: -7.28040,
    lng: 112.79340
  },
  {
    id: "puncak_kertajaya",
    nama: "Apartemen Puncak Kertajaya",
    kategori: "Hunian",
    lat: -7.28769,
    lng: 112.78616
  },

  // --- 5 Titik Penghubung (Persimpangan / Gerbang) ---
  {
    id: "bundaran_its",
    nama: "Bundaran ITS",
    kategori: "Penghubung",
    lat: -7.27931,
    lng: 112.79047
  },
  {
    id: "simpang_arh_kertajaya",
    nama: "Simpang ARH – Kertajaya",
    kategori: "Penghubung",
    lat: -7.28790,
    lng: 112.79080
  },
  {
    id: "simpang_perumdos",
    nama: "Simpang Perumdos ITS",
    kategori: "Penghubung",
    lat: -7.28380,
    lng: 112.79160
  },
  {
    id: "simpang_rektorat",
    nama: "Simpang Rektorat ITS",
    kategori: "Penghubung",
    lat: -7.28130,
    lng: 112.79280
  },
  {
    id: "simpang_danau8",
    nama: "Simpang Danau 8 ITS",
    kategori: "Penghubung",
    lat: -7.28450,
    lng: 112.79450
  }
];

// Daftar ruas jalan (edge) dua arah yang ditulis sebagai pasangan id lokasi.
// Kita memakai id (bukan koordinat) agar data koordinat cukup diubah di satu tempat saja.
// Jarak antar titik tidak ditulis manual, nanti dihitung otomatis di algoritma.js.
const DAFTAR_JALAN = [
  ["puncak_kertajaya", "simpang_arh_kertajaya"],
  ["simpang_arh_kertajaya", "sakinah"],
  ["simpang_arh_kertajaya", "bundaran_its"],
  ["simpang_arh_kertajaya", "simpang_perumdos"],
  ["sakinah", "tower_2"],
  ["sakinah", "its_point"],
  ["bundaran_its", "simpang_perumdos"],
  ["bundaran_its", "j_one"],
  ["simpang_perumdos", "j_one"],
  ["j_one", "simpang_rektorat"],
  ["simpang_perumdos", "simpang_danau8"],
  ["simpang_rektorat", "kantin_pusat"],
  ["simpang_rektorat", "tower_1"],
  ["kantin_pusat", "tower_1"],
  ["tower_1", "its_point"],
  ["tower_1", "taman_infinits"],
  ["taman_infinits", "its_point"],
  ["taman_infinits", "simpang_danau8"],
  ["simpang_danau8", "tower_2"],
  ["taman_infinits", "tower_2"]
];
