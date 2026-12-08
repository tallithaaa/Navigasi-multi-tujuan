// Batas maksimal jumlah titik tujuan dalam satu perjalanan
const MAKSIMAL_TUJUAN = 7;

// Kecepatan rata-rata motor untuk perkiraan waktu tempuh di kawasan kampus (km/jam)
const KECEPATAN_MOTOR_KM_PER_JAM = 20;

// Kecepatan visual animasi motor di peta (meter per detik) agar nyaman diamati
const KECEPATAN_ANIMASI_METER_PER_DETIK = 180;

// Warna berbeda untuk setiap ruas rute agar mudah dibedakan di peta dan kartu ruas
const WARNA_RUAS = [
  "#0d9488",
  "#2563eb",
  "#d97706",
  "#db2777",
  "#7c3aed",
  "#dc2626",
  "#059669"
];

// Variabel keadaan (state) aplikasi
let peta = null;
let graphJalan = null;
let grupRute = null;
let titikAwal = null;
let daftarTujuan = [];
let modeAktif = "urutan";
let hasilRuteAktif = null;

// Keadaan untuk fitur jelajah jaringan jalan (BFS / DFS / Pohon)
const urutanJelajah = {};
let timerJelajah = null;

// Keadaan untuk animasi motor (Mendukung Mulai, Jeda/Lanjutkan, dan Ulangi)
let markerMotor = null;
let idAnimasiMotor = null;
let daftarSegmenMotor = [];
let indeksSegmenMotor = 0;
let progresSegmenMotor = 0;
let waktuFrameTerakhir = null;
let statusAnimasi = "siap"; // "siap" | "berjalan" | "jeda" | "selesai"

// Menyimpan objek marker Leaflet berdasarkan id lokasi agar mudah diubah tampilannya
const petaMarker = {};
let timerNotifikasi = null;

// Menampilkan pesan notifikasi kecil di bawah layar (pengganti alert)
function tampilkanNotifikasi(pesan, permanen) {
  const elemenNotif = document.getElementById("notifikasi");
  elemenNotif.textContent = pesan;
  elemenNotif.classList.remove("tersembunyi");

  if (permanen) {
    elemenNotif.classList.add("peringatan");
  } else {
    elemenNotif.classList.remove("peringatan");
  }

  if (timerNotifikasi !== null) {
    clearTimeout(timerNotifikasi);
    timerNotifikasi = null;
  }

  if (!permanen) {
    timerNotifikasi = setTimeout(function () {
      elemenNotif.classList.add("tersembunyi");
    }, 3000);
  }
}

// Mengecek apakah halaman dibuka langsung lewat file:// (double-click).
// Tile OpenStreetMap memblokir file:// (error 403), jadi pengguna diarahkan memakai Live Server.
function cekProtokolFile() {
  if (window.location.protocol === "file:") {
    tampilkanNotifikasi("Buka lewat Live Server agar peta tampil", true);
    return false;
  }
  return true;
}

// Mencari satu objek lokasi di DAFTAR_LOKASI berdasarkan id-nya
function cariLokasiById(idLokasi) {
  for (let i = 0; i < DAFTAR_LOKASI.length; i++) {
    if (DAFTAR_LOKASI[i].id === idLokasi) {
      return DAFTAR_LOKASI[i];
    }
  }
  return null;
}

// Mencari posisi indeks sebuah idLokasi di dalam daftar array (-1 jika tidak ada)
function cariIndeksDiArray(daftar, idLokasi) {
  for (let i = 0; i < daftar.length; i++) {
    if (daftar[i] === idLokasi) {
      return i;
    }
  }
  return -1;
}

// Memformat jarak meter agar mudah dibaca (contoh: "450 m" atau "1,35 km")
function formatJarak(meter) {
  if (meter < 1000) {
    return meter + " m";
  }
  const kilometer = (meter / 1000).toFixed(2).replace(".", ",");
  return kilometer + " km";
}

// Menghitung perkiraan waktu tempuh motor berdasarkan kecepatan rata-rata
function formatWaktuMotor(meter) {
  const jam = (meter / 1000) / KECEPATAN_MOTOR_KM_PER_JAM;
  const menit = Math.ceil(jam * 60);

  if (menit < 1) {
    return "< 1 mnt";
  }
  return "± " + menit + " mnt";
}

// Membuat peta Leaflet yang berpusat di kawasan ITS Sukolilo dengan tile OpenStreetMap
function inisialisasiPeta() {
  peta = L.map("peta", {
    center: [-7.2835, 112.7925],
    zoom: 16,
    zoomControl: false
  });

  L.control.zoom({ position: "bottomright" }).addTo(peta);

  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap contributors"
  }).addTo(peta);

  grupRute = L.layerGroup().addTo(peta);
}

// Menggambar semua garis jalan (edge) tipis dan samar di peta agar peta tetap bersih
function gambarJaringanJalan() {
  for (let i = 0; i < DAFTAR_JALAN.length; i++) {
    const pasangan = DAFTAR_JALAN[i];
    const lokasiA = cariLokasiById(pasangan[0]);
    const lokasiB = cariLokasiById(pasangan[1]);

    if (lokasiA !== null && lokasiB !== null) {
      const titikGaris = [
        [lokasiA.lat, lokasiA.lng],
        [lokasiB.lat, lokasiB.lng]
      ];

      L.polyline(titikGaris, {
        color: "#64748b",
        weight: 2,
        opacity: 0.45,
        dashArray: "5, 6"
      }).addTo(peta);
    }
  }
}

// Menentukan L.divIcon yang sesuai dengan status lokasi saat ini
function buatIkonMarker(lokasi) {
  if (urutanJelajah[lokasi.id]) {
    return L.divIcon({
      className: "marker-jelajah",
      html: String(urutanJelajah[lokasi.id]),
      iconSize: [26, 26],
      iconAnchor: [13, 13]
    });
  }

  if (lokasi.id === titikAwal) {
    return L.divIcon({
      className: "marker-awal",
      html: "S",
      iconSize: [26, 26],
      iconAnchor: [13, 13]
    });
  }

  const daftarNomor = hasilRuteAktif !== null ? hasilRuteAktif.urutan : daftarTujuan;
  const indeksTujuan = cariIndeksDiArray(daftarNomor, lokasi.id);

  if (indeksTujuan !== -1) {
    const nomorUrut = indeksTujuan + 1;
    return L.divIcon({
      className: "marker-tujuan",
      html: String(nomorUrut),
      iconSize: [26, 26],
      iconAnchor: [13, 13]
    });
  }

  if (lokasi.kategori === "Penghubung") {
    return L.divIcon({
      className: "marker-penghubung",
      iconSize: [10, 10],
      iconAnchor: [5, 5]
    });
  }

  return L.divIcon({
    className: "marker-biasa",
    iconSize: [13, 13],
    iconAnchor: [6.5, 6.5]
  });
}

// Menggambar semua marker sekali saat awal, lalu memasang aksi klik pada tiap marker
function gambarSemuaMarker() {
  for (let i = 0; i < DAFTAR_LOKASI.length; i++) {
    const lokasi = DAFTAR_LOKASI[i];
    const ikon = buatIkonMarker(lokasi);

    const marker = L.marker([lokasi.lat, lokasi.lng], { icon: ikon }).addTo(peta);

    marker.bindTooltip(lokasi.nama, {
      direction: "top",
      offset: [0, -10],
      className: "label-lokasi"
    });

    marker.on("click", function () {
      tanganiKlikMarker(lokasi.id);
    });

    petaMarker[lokasi.id] = marker;
  }
}

// Memperbarui ikon seluruh marker agar cocok dengan status terbaru
function perbaruiSemuaMarker() {
  for (let i = 0; i < DAFTAR_LOKASI.length; i++) {
    const lokasi = DAFTAR_LOKASI[i];
    const marker = petaMarker[lokasi.id];
    if (marker) {
      marker.setIcon(buatIkonMarker(lokasi));
    }
  }
}

// --- Manajemen Kontrol & Animasi Motor (Mulai, Jeda, Ulangi) ---
function perbaruiTampilanKontrolAnimasi() {
  const lencana = document.getElementById("status-animasi");
  const tombolMulai = document.getElementById("tombol-mulai-animasi");
  const tombolJeda = document.getElementById("tombol-jeda-animasi");
  const tombolUlangi = document.getElementById("tombol-ulangi-animasi");

  lencana.classList.remove("selesai", "jeda");

  if (statusAnimasi === "siap") {
    lencana.textContent = "Siap berangkat";
    tombolMulai.disabled = false;
    tombolJeda.disabled = true;
    tombolJeda.textContent = "Jeda";
    tombolUlangi.disabled = true;
  } else if (statusAnimasi === "berjalan") {
    lencana.textContent = "Sedang berjalan";
    tombolMulai.disabled = true;
    tombolJeda.disabled = false;
    tombolJeda.textContent = "Jeda";
    tombolUlangi.disabled = false;
  } else if (statusAnimasi === "jeda") {
    lencana.textContent = "Dijeda";
    lencana.classList.add("jeda");
    tombolMulai.disabled = true;
    tombolJeda.disabled = false;
    tombolJeda.textContent = "Lanjutkan";
    tombolUlangi.disabled = false;
  } else if (statusAnimasi === "selesai") {
    lencana.textContent = "Tiba di tujuan akhir";
    lencana.classList.add("selesai");
    tombolMulai.disabled = false;
    tombolJeda.disabled = true;
    tombolJeda.textContent = "Jeda";
    tombolUlangi.disabled = false;
  }
}

function resetAnimasiMotor() {
  if (idAnimasiMotor !== null) {
    cancelAnimationFrame(idAnimasiMotor);
    idAnimasiMotor = null;
  }

  if (markerMotor !== null && peta !== null) {
    peta.removeLayer(markerMotor);
    markerMotor = null;
  }

  daftarSegmenMotor = [];
  indeksSegmenMotor = 0;
  progresSegmenMotor = 0;
  waktuFrameTerakhir = null;
  statusAnimasi = "siap";
  perbaruiTampilanKontrolAnimasi();
}

// Menghapus gambar rute dan menyembunyikan panel hasil jika input berubah
function bersihkanHasilRute() {
  resetAnimasiMotor();
  hasilRuteAktif = null;
  if (grupRute !== null) {
    grupRute.clearLayers();
  }
  document.getElementById("wadah-hasil").classList.add("tersembunyi");
}

// Menambah atau membatalkan lokasi saat marker di peta diklik
function tanganiKlikMarker(idLokasi) {
  bersihkanHasilRute();

  if (titikAwal === null) {
    const posisiLama = cariIndeksDiArray(daftarTujuan, idLokasi);
    if (posisiLama !== -1) {
      daftarTujuan.splice(posisiLama, 1);
    }
    titikAwal = idLokasi;
    perbaruiTampilan();
    return;
  }

  if (titikAwal === idLokasi) {
    titikAwal = null;
    perbaruiTampilan();
    return;
  }

  const indeksTujuan = cariIndeksDiArray(daftarTujuan, idLokasi);
  if (indeksTujuan !== -1) {
    daftarTujuan.splice(indeksTujuan, 1);
    perbaruiTampilan();
    return;
  }

  if (daftarTujuan.length >= MAKSIMAL_TUJUAN) {
    tampilkanNotifikasi("Maksimal " + MAKSIMAL_TUJUAN + " tujuan sudah tercapai", false);
    return;
  }

  daftarTujuan.push(idLokasi);
  perbaruiTampilan();
}

// Memilih lokasi dari kotak pencarian
function pilihLokasiDariCari(idLokasi) {
  if (titikAwal === null) {
    tanganiKlikMarker(idLokasi);
  } else if (titikAwal === idLokasi) {
    tampilkanNotifikasi("Lokasi ini sudah menjadi titik awal", false);
  } else if (cariIndeksDiArray(daftarTujuan, idLokasi) !== -1) {
    tampilkanNotifikasi("Lokasi ini sudah ada di daftar tujuan", false);
  } else {
    tanganiKlikMarker(idLokasi);
  }

  document.getElementById("input-cari").value = "";
  document.getElementById("daftar-saran").classList.add("tersembunyi");
}

// Menghapus satu tujuan berdasarkan indeksnya (tombol ×)
function hapusTujuan(indeks) {
  bersihkanHasilRute();
  daftarTujuan.splice(indeks, 1);
  perbaruiTampilan();
}

// Menghapus titik awal (tombol × di baris titik awal)
function hapusTitikAwal() {
  bersihkanHasilRute();
  titikAwal = null;
  perbaruiTampilan();
}

// Mengosongkan titik awal, semua tujuan, dan garis rute (tombol Ulang)
function ulangPilihan() {
  bersihkanHasilRute();
  bersihkanPenjelajahan();
  titikAwal = null;
  daftarTujuan = [];
  document.getElementById("input-cari").value = "";
  document.getElementById("daftar-saran").classList.add("tersembunyi");
  perbaruiTampilan();
}

// Menggambar ulang isi kartu pemilihan rute dan info titik mulai penjelajahan
function perbaruiKartuRute() {
  const teksAwal = document.getElementById("teks-titik-awal");
  const tombolHapusAwal = document.getElementById("hapus-titik-awal");
  const garisAwal = document.getElementById("garis-penghubung-awal");
  const wadahTujuan = document.getElementById("wadah-daftar-tujuan");
  const infoJelajah = document.getElementById("info-titik-jelajah");

  if (titikAwal !== null) {
    const lokasiAwal = cariLokasiById(titikAwal);
    teksAwal.textContent = lokasiAwal.nama;
    teksAwal.classList.remove("kosong");
    tombolHapusAwal.classList.remove("tersembunyi");
    infoJelajah.textContent = "Mulai dari: " + lokasiAwal.nama;
  } else {
    teksAwal.textContent = "Klik titik di peta atau cari lokasi";
    teksAwal.classList.add("kosong");
    tombolHapusAwal.classList.add("tersembunyi");
    infoJelajah.textContent = "Mulai dari: Bundaran ITS";
  }

  if (daftarTujuan.length > 0) {
    garisAwal.classList.remove("tersembunyi");
  } else {
    garisAwal.classList.add("tersembunyi");
  }

  wadahTujuan.innerHTML = "";

  for (let i = 0; i < daftarTujuan.length; i++) {
    const lokasi = cariLokasiById(daftarTujuan[i]);
    const adalahTerakhir = i === daftarTujuan.length - 1;

    const baris = document.createElement("div");
    baris.className = "baris-titik";

    const kolomIkon = document.createElement("div");
    kolomIkon.className = "kolom-ikon";

    const pin = document.createElement("span");
    pin.className = "pin-tujuan-ikon";
    pin.textContent = String(i + 1);
    kolomIkon.appendChild(pin);

    if (!adalahTerakhir) {
      const garis = document.createElement("span");
      garis.className = "garis-putus";
      kolomIkon.appendChild(garis);
    }

    const isi = document.createElement("div");
    isi.className = "isi-titik";

    const label = document.createElement("span");
    label.className = "label-kecil";
    label.textContent = "Tujuan " + (i + 1);

    const nama = document.createElement("span");
    nama.className = "nama-titik";
    nama.textContent = lokasi.nama;

    isi.appendChild(label);
    isi.appendChild(nama);

    const tombolHapus = document.createElement("button");
    tombolHapus.className = "tombol-hapus";
    tombolHapus.type = "button";
    tombolHapus.innerHTML = "&times;";
    tombolHapus.title = "Hapus tujuan";
    tombolHapus.setAttribute("aria-label", "Hapus " + lokasi.nama);

    const indeksSekarang = i;
    tombolHapus.onclick = function () {
      hapusTujuan(indeksSekarang);
    };

    baris.appendChild(kolomIkon);
    baris.appendChild(isi);
    baris.appendChild(tombolHapus);
    wadahTujuan.appendChild(baris);
  }
}

// Fungsi gabungan agar kartu dan marker peta selalu sinkron setiap kali data berubah
function perbaruiTampilan() {
  perbaruiKartuRute();
  perbaruiSemuaMarker();
}

// Mengubah daftar id jalur menjadi array koordinat [lat, lng] untuk digambar Leaflet
function ubahJalurKeKoordinat(daftarIdJalur) {
  const titikKoordinat = [];
  for (let i = 0; i < daftarIdJalur.length; i++) {
    const lokasi = cariLokasiById(daftarIdJalur[i]);
    if (lokasi !== null) {
      titikKoordinat.push([lokasi.lat, lokasi.lng]);
    }
  }
  return titikKoordinat;
}

// Menggambar garis rute di peta: semua outline putih dulu, baru garis berwarna,
// dan ruas lebih awal dibuat lebih tebal agar tumpukan rute tetap terbaca jelas.
function gambarRuteDiPeta(hasilRute) {
  grupRute.clearLayers();

  const daftarTitikPerRuas = [];
  const semuaKoordinat = [];

  for (let i = 0; i < hasilRute.ruas.length; i++) {
    const koordinatRuas = ubahJalurKeKoordinat(hasilRute.ruas[i].jalur);
    daftarTitikPerRuas.push(koordinatRuas);

    for (let j = 0; j < koordinatRuas.length; j++) {
      semuaKoordinat.push(koordinatRuas[j]);
    }
  }

  // Tahap 1: Gambar semua garis putih (outline) terlebih dahulu
  for (let i = 0; i < daftarTitikPerRuas.length; i++) {
    let tebalWarna = 8 - i * 0.7;
    if (tebalWarna < 4) {
      tebalWarna = 4;
    }
    const tebalPutih = tebalWarna + 4;

    L.polyline(daftarTitikPerRuas[i], {
      color: "#ffffff",
      weight: tebalPutih,
      opacity: 0.95,
      lineCap: "round",
      lineJoin: "round"
    }).addTo(grupRute);
  }

  // Tahap 2: Baru gambar garis berwarna di atas seluruh outline putih
  for (let i = 0; i < daftarTitikPerRuas.length; i++) {
    let tebalWarna = 8 - i * 0.7;
    if (tebalWarna < 4) {
      tebalWarna = 4;
    }
    const warna = WARNA_RUAS[i % WARNA_RUAS.length];

    L.polyline(daftarTitikPerRuas[i], {
      color: warna,
      weight: tebalWarna,
      opacity: 0.92,
      lineCap: "round",
      lineJoin: "round"
    }).addTo(grupRute);
  }

  if (semuaKoordinat.length > 0) {
    peta.fitBounds(semuaKoordinat, {
      padding: [65, 65],
      maxZoom: 17
    });
  }
}

// Menyusun kalimat perbandingan satu baris antara mode aktif dan mode lainnya
function buatTeksPerbandingan(hasilAktif, hasilPembanding) {
  const namaPembanding =
    modeAktif === "greedy" ? "Sesuai urutan" : "Rute tercepat (otomatis)";
  const selisih = hasilPembanding.total - hasilAktif.total;

  if (selisih === 0) {
    return (
      "Jaraknya sama dengan mode " +
      namaPembanding +
      " (" +
      formatJarak(hasilPembanding.total) +
      ")"
    );
  }

  if (selisih > 0) {
    return (
      "Mode ini lebih pendek " +
      formatJarak(selisih) +
      " dibandingkan mode " +
      namaPembanding +
      " (" +
      formatJarak(hasilPembanding.total) +
      ")"
    );
  }

  return (
    "Mode " +
    namaPembanding +
    " lebih pendek " +
    formatJarak(Math.abs(selisih)) +
    " (" +
    formatJarak(hasilPembanding.total) +
    ")"
  );
}

// Membuat satu elemen chip lokasi di urutan kunjungan ringkas
function buatChipLokasi(teksLencana, kelasLencana, namaLokasi) {
  const chip = document.createElement("span");
  chip.className = "chip-lokasi";

  const lencana = document.createElement("span");
  lencana.className = "chip-lencana " + kelasLencana;
  lencana.textContent = teksLencana;

  const teks = document.createElement("span");
  teks.textContent = namaLokasi;

  chip.appendChild(lencana);
  chip.appendChild(teks);
  return chip;
}

// Menampilkan panel hasil berisi chip urutan, kartu ruas, total jarak, waktu, & perbandingan
function tampilkanPanelHasil(hasilAktif, hasilPembanding) {
  const wadahHasil = document.getElementById("wadah-hasil");
  const wadahChip = document.getElementById("chip-urutan");
  const wadahRuas = document.getElementById("daftar-ruas-hasil");
  const elemenJarak = document.getElementById("nilai-total-jarak");
  const elemenWaktu = document.getElementById("nilai-waktu-tempuh");
  const elemenBanding = document.getElementById("baris-perbandingan");

  // 1. Susun chip urutan kunjungan: [S] Awal -> [1] Tujuan 1 -> [2] Tujuan 2
  wadahChip.innerHTML = "";
  const lokasiAwal = cariLokasiById(titikAwal);
  wadahChip.appendChild(buatChipLokasi("S", "awal", lokasiAwal.nama));

  for (let i = 0; i < hasilAktif.urutan.length; i++) {
    const panah = document.createElement("span");
    panah.className = "panah-chip";
    panah.textContent = "→";
    wadahChip.appendChild(panah);

    const lokasiTujuan = cariLokasiById(hasilAktif.urutan[i]);
    wadahChip.appendChild(buatChipLokasi(String(i + 1), "tujuan", lokasiTujuan.nama));
  }

  // 2. Susun kartu tiap ruas dengan warna sesuai garis di peta
  wadahRuas.innerHTML = "";

  for (let i = 0; i < hasilAktif.ruas.length; i++) {
    const ruas = hasilAktif.ruas[i];
    const lokasiDari = cariLokasiById(ruas.dari);
    const lokasiKe = cariLokasiById(ruas.ke);
    const warna = WARNA_RUAS[i % WARNA_RUAS.length];

    const namaJalur = [];
    for (let j = 0; j < ruas.jalur.length; j++) {
      const titik = cariLokasiById(ruas.jalur[j]);
      if (titik !== null) {
        namaJalur.push(titik.nama);
      }
    }

    const item = document.createElement("div");
    item.className = "item-ruas";

    const strip = document.createElement("span");
    strip.className = "strip-warna-ruas";
    strip.style.backgroundColor = warna;

    const isi = document.createElement("div");
    isi.className = "isi-ruas";

    const kepala = document.createElement("div");
    kepala.className = "kepala-ruas";

    const judul = document.createElement("span");
    judul.className = "judul-ruas";
    judul.textContent = lokasiDari.nama + " → " + lokasiKe.nama;

    const jarak = document.createElement("span");
    jarak.className = "jarak-ruas";
    jarak.textContent = formatJarak(ruas.jarak);

    kepala.appendChild(judul);
    kepala.appendChild(jarak);

    const detail = document.createElement("div");
    detail.className = "detail-jalur-ruas";
    detail.textContent = "Lewat: " + namaJalur.join(" → ");

    isi.appendChild(kepala);
    isi.appendChild(detail);

    item.appendChild(strip);
    item.appendChild(isi);
    wadahRuas.appendChild(item);
  }

  // 3. Perbarui total jarak, waktu tempuh motor, dan baris perbandingan
  elemenJarak.textContent = formatJarak(hasilAktif.total);
  elemenWaktu.textContent = "Perkiraan motor: " + formatWaktuMotor(hasilAktif.total);
  elemenBanding.textContent = buatTeksPerbandingan(hasilAktif, hasilPembanding);

  perbaruiTampilanKontrolAnimasi();
  wadahHasil.classList.remove("tersembunyi");
}

// Menjalankan pencarian rute untuk kedua mode sekaligus agar bisa langsung dibandingkan
function hitungDanTampilkanRute() {
  if (titikAwal === null) {
    tampilkanNotifikasi("Pilih titik awal terlebih dahulu", false);
    return;
  }

  if (daftarTujuan.length === 0) {
    tampilkanNotifikasi("Tambahkan minimal satu titik tujuan", false);
    return;
  }

  resetAnimasiMotor();

  const hasilUrutan = ruteSesuaiUrutan(graphJalan, titikAwal, daftarTujuan);
  const hasilGreedy = ruteGreedy(graphJalan, titikAwal, daftarTujuan);

  const hasilAktif = modeAktif === "greedy" ? hasilGreedy : hasilUrutan;
  const hasilPembanding = modeAktif === "greedy" ? hasilUrutan : hasilGreedy;

  if (hasilAktif.total === Infinity || hasilAktif.ruas.length === 0) {
    tampilkanNotifikasi("Ada tujuan yang tidak dapat dijangkau dari titik awal", false);
    return;
  }

  hasilRuteAktif = hasilAktif;
  gambarRuteDiPeta(hasilAktif);
  perbaruiSemuaMarker();
  tampilkanPanelHasil(hasilAktif, hasilPembanding);
}

// Mengganti mode rute ("urutan" atau "greedy") dan langsung menghitung ulang jika rute sudah ada
function ubahMode(modeBaru) {
  modeAktif = modeBaru;

  const tombolUrutan = document.getElementById("mode-urutan");
  const tombolGreedy = document.getElementById("mode-greedy");

  if (modeAktif === "urutan") {
    tombolUrutan.classList.add("aktif");
    tombolGreedy.classList.remove("aktif");
  } else {
    tombolGreedy.classList.add("aktif");
    tombolUrutan.classList.remove("aktif");
  }

  if (titikAwal !== null && daftarTujuan.length > 0 && hasilRuteAktif !== null) {
    hitungDanTampilkanRute();
  }
}

// --- Animasi Ikon Motor (Mulai, Jeda/Lanjutkan, Ulangi) ---
function buatIkonMotor() {
  const svgMotor =
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0f5132" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<circle cx="5.5" cy="17.5" r="3"></circle>' +
    '<circle cx="18.5" cy="17.5" r="3"></circle>' +
    '<path d="M8.5 17.5h5l3-7h-4l-2 3H7"></path>' +
    '<path d="M15 6h3l1.5 4.5"></path>' +
    "</svg>";

  return L.divIcon({
    className: "marker-kendaraan",
    html: svgMotor,
    iconSize: [34, 34],
    iconAnchor: [17, 17]
  });
}

function kumpulkanSegmenPerjalanan(hasilRute) {
  const daftarLokasiRute = [];

  for (let i = 0; i < hasilRute.ruas.length; i++) {
    const jalur = hasilRute.ruas[i].jalur;
    for (let j = 0; j < jalur.length; j++) {
      if (i > 0 && j === 0) {
        continue;
      }
      const lokasi = cariLokasiById(jalur[j]);
      if (lokasi !== null) {
        daftarLokasiRute.push(lokasi);
      }
    }
  }

  const daftarSegmen = [];
  for (let i = 0; i < daftarLokasiRute.length - 1; i++) {
    const dari = daftarLokasiRute[i];
    const ke = daftarLokasiRute[i + 1];
    const jarak = hitungJarakMeter(dari, ke);
    const durasiMs = Math.max(250, (jarak / KECEPATAN_ANIMASI_METER_PER_DETIK) * 1000);

    daftarSegmen.push({
      dari: [dari.lat, dari.lng],
      ke: [ke.lat, ke.lng],
      durasiMs: durasiMs
    });
  }

  return daftarSegmen;
}

function jalankanLoopAnimasiMotor() {
  statusAnimasi = "berjalan";
  waktuFrameTerakhir = null;
  perbaruiTampilanKontrolAnimasi();

  function langkahAnimasi(waktuSekarang) {
    if (statusAnimasi !== "berjalan") {
      return;
    }

    if (waktuFrameTerakhir === null) {
      waktuFrameTerakhir = waktuSekarang;
    }

    const selisihMs = waktuSekarang - waktuFrameTerakhir;
    waktuFrameTerakhir = waktuSekarang;

    let segmen = daftarSegmenMotor[indeksSegmenMotor];
    progresSegmenMotor = progresSegmenMotor + selisihMs / segmen.durasiMs;

    while (progresSegmenMotor >= 1 && indeksSegmenMotor < daftarSegmenMotor.length) {
      indeksSegmenMotor++;
      if (indeksSegmenMotor >= daftarSegmenMotor.length) {
        const segmenTerakhir = daftarSegmenMotor[daftarSegmenMotor.length - 1];
        markerMotor.setLatLng(segmenTerakhir.ke);
        idAnimasiMotor = null;
        statusAnimasi = "selesai";
        perbaruiTampilanKontrolAnimasi();
        return;
      }
      progresSegmenMotor = progresSegmenMotor - 1;
      segmen = daftarSegmenMotor[indeksSegmenMotor];
    }

    const latBaru =
      segmen.dari[0] + (segmen.ke[0] - segmen.dari[0]) * progresSegmenMotor;
    const lngBaru =
      segmen.dari[1] + (segmen.ke[1] - segmen.dari[1]) * progresSegmenMotor;
    markerMotor.setLatLng([latBaru, lngBaru]);

    idAnimasiMotor = requestAnimationFrame(langkahAnimasi);
  }

  idAnimasiMotor = requestAnimationFrame(langkahAnimasi);
}

function mulaiAnimasiMotor() {
  if (hasilRuteAktif === null || hasilRuteAktif.ruas.length === 0) {
    return;
  }

  resetAnimasiMotor();
  daftarSegmenMotor = kumpulkanSegmenPerjalanan(hasilRuteAktif);
  if (daftarSegmenMotor.length === 0) {
    return;
  }

  markerMotor = L.marker(daftarSegmenMotor[0].dari, {
    icon: buatIkonMotor(),
    zIndexOffset: 1000
  }).addTo(peta);

  jalankanLoopAnimasiMotor();
}

function jedaAtauLanjutAnimasiMotor() {
  if (statusAnimasi === "berjalan") {
    if (idAnimasiMotor !== null) {
      cancelAnimationFrame(idAnimasiMotor);
      idAnimasiMotor = null;
    }
    waktuFrameTerakhir = null;
    statusAnimasi = "jeda";
    perbaruiTampilanKontrolAnimasi();
  } else if (statusAnimasi === "jeda") {
    jalankanLoopAnimasiMotor();
  }
}

function ulangiAnimasiMotor() {
  mulaiAnimasiMotor();
}

// --- Panel "Jelajahi jaringan jalan" (BFS, DFS, dan Pohon Rute) ---
function ambilTitikMulaiJelajah() {
  if (titikAwal !== null) {
    return titikAwal;
  }
  return "bundaran_its";
}

function bersihkanPenjelajahan() {
  if (timerJelajah !== null) {
    clearInterval(timerJelajah);
    timerJelajah = null;
  }

  const daftarKunci = Object.keys(urutanJelajah);
  for (let i = 0; i < daftarKunci.length; i++) {
    delete urutanJelajah[daftarKunci[i]];
  }

  const tombolAksi = document.querySelectorAll(".tombol-jelajah-aksi");
  for (let i = 0; i < tombolAksi.length; i++) {
    tombolAksi[i].classList.remove("aktif");
  }

  document.getElementById("isi-jelajah").classList.add("tersembunyi");
  document.getElementById("isi-jelajah").innerHTML = "";
  document.getElementById("tombol-bersih-jelajah").classList.add("tersembunyi");

  perbaruiSemuaMarker();
}

function jalankanAnimasiPenelusuran(jenis) {
  bersihkanPenjelajahan();

  const mulaiId = ambilTitikMulaiJelajah();
  const urutan =
    jenis === "bfs" ? bfs(graphJalan, mulaiId) : dfs(graphJalan, mulaiId);

  const tombolAktif =
    jenis === "bfs"
      ? document.getElementById("tombol-bfs")
      : document.getElementById("tombol-dfs");
  tombolAktif.classList.add("aktif");

  const isiJelajah = document.getElementById("isi-jelajah");
  isiJelajah.classList.remove("tersembunyi");
  document.getElementById("tombol-bersih-jelajah").classList.remove("tersembunyi");

  const keterangan =
    jenis === "bfs"
      ? "Menyebar lapis demi lapis dari titik mulai:"
      : "Menyelam ke satu cabang dulu lalu mundur:";

  isiJelajah.innerHTML = "<strong>" + keterangan + "</strong><div id='jejak-jelajah'></div>";

  let indeks = 0;
  const namaTerkumpul = [];

  timerJelajah = setInterval(function () {
    if (indeks >= urutan.length) {
      clearInterval(timerJelajah);
      timerJelajah = null;
      return;
    }

    const idNode = urutan[indeks];
    urutanJelajah[idNode] = indeks + 1;
    perbaruiSemuaMarker();

    const lokasi = cariLokasiById(idNode);
    namaTerkumpul.push((indeks + 1) + ". " + lokasi.nama);
    document.getElementById("jejak-jelajah").textContent = namaTerkumpul.join(" → ");

    indeks++;
  }, 420);
}

function buatElemenDaftarPohon(dataPohon, idSimpul, adalahAkar) {
  const li = document.createElement("li");
  li.className = "item-pohon";

  const lokasi = cariLokasiById(idSimpul);
  const label = document.createElement("span");
  label.className = adalahAkar ? "label-pohon akar" : "label-pohon";
  label.textContent = lokasi.nama;
  li.appendChild(label);

  const anakAnak = dataPohon.simpul[idSimpul].anak;
  if (anakAnak.length > 0) {
    const ulAnak = document.createElement("ul");
    for (let i = 0; i < anakAnak.length; i++) {
      ulAnak.appendChild(buatElemenDaftarPohon(dataPohon, anakAnak[i], false));
    }
    li.appendChild(ulAnak);
  }

  return li;
}

function tampilkanPohonRute() {
  bersihkanPenjelajahan();

  const mulaiId = ambilTitikMulaiJelajah();
  const dataPohon = buatPohon(graphJalan, mulaiId);

  document.getElementById("tombol-pohon").classList.add("aktif");
  document.getElementById("tombol-bersih-jelajah").classList.remove("tersembunyi");

  const isiJelajah = document.getElementById("isi-jelajah");
  isiJelajah.innerHTML = "";

  if (dataPohon.akar !== null) {
    const ulUtama = document.createElement("ul");
    ulUtama.className = "daftar-pohon";
    ulUtama.appendChild(buatElemenDaftarPohon(dataPohon, dataPohon.akar, true));
    isiJelajah.appendChild(ulUtama);
  }

  isiJelajah.classList.remove("tersembunyi");
}

function togglePanelJelajah() {
  const panel = document.getElementById("panel-jelajah");
  const tombol = document.getElementById("tombol-jelajah");
  const sedangTersembunyi = panel.classList.contains("tersembunyi");

  if (sedangTersembunyi) {
    panel.classList.remove("tersembunyi");
    tombol.setAttribute("aria-expanded", "true");
  } else {
    panel.classList.add("tersembunyi");
    tombol.setAttribute("aria-expanded", "false");
  }
}

// Menampilkan daftar saran otomatis saat pengguna mengetik di kotak pencarian
function tampilkanSaranCari(kataKunci) {
  const wadahSaran = document.getElementById("daftar-saran");
  const teks = kataKunci.trim().toLowerCase();

  wadahSaran.innerHTML = "";

  if (teks === "") {
    wadahSaran.classList.add("tersembunyi");
    return;
  }

  let jumlahCocok = 0;

  for (let i = 0; i < DAFTAR_LOKASI.length; i++) {
    const lokasi = DAFTAR_LOKASI[i];
    const namaCocok = lokasi.nama.toLowerCase().indexOf(teks) !== -1;

    if (namaCocok) {
      jumlahCocok++;
      const item = document.createElement("div");
      item.className = "item-saran";

      const namaSpan = document.createElement("span");
      namaSpan.textContent = lokasi.nama;

      const kategoriSpan = document.createElement("span");
      kategoriSpan.className = "item-saran-kategori";
      kategoriSpan.textContent = lokasi.kategori;

      item.appendChild(namaSpan);
      item.appendChild(kategoriSpan);

      item.onclick = function () {
        pilihLokasiDariCari(lokasi.id);
      };

      wadahSaran.appendChild(item);
    }
  }

  if (jumlahCocok === 0) {
    const kosong = document.createElement("div");
    kosong.className = "item-saran";
    kosong.textContent = "Lokasi tidak ditemukan";
    wadahSaran.appendChild(kosong);
  }

  wadahSaran.classList.remove("tersembunyi");
}

// Memasang semua event listener antarmuka pengguna
function pasangInteraksiAntarmuka() {
  document.getElementById("tombol-ulang").addEventListener("click", ulangPilihan);
  document.getElementById("hapus-titik-awal").addEventListener("click", hapusTitikAwal);
  document.getElementById("tombol-cari-rute").addEventListener("click", hitungDanTampilkanRute);

  document.getElementById("tombol-mulai-animasi").addEventListener("click", mulaiAnimasiMotor);
  document.getElementById("tombol-jeda-animasi").addEventListener("click", jedaAtauLanjutAnimasiMotor);
  document.getElementById("tombol-ulangi-animasi").addEventListener("click", ulangiAnimasiMotor);

  document.getElementById("mode-urutan").addEventListener("click", function () {
    ubahMode("urutan");
  });
  document.getElementById("mode-greedy").addEventListener("click", function () {
    ubahMode("greedy");
  });

  document.getElementById("tombol-jelajah").addEventListener("click", togglePanelJelajah);
  document.getElementById("tutup-jelajah").addEventListener("click", togglePanelJelajah);
  document.getElementById("tombol-bfs").addEventListener("click", function () {
    jalankanAnimasiPenelusuran("bfs");
  });
  document.getElementById("tombol-dfs").addEventListener("click", function () {
    jalankanAnimasiPenelusuran("dfs");
  });
  document.getElementById("tombol-pohon").addEventListener("click", tampilkanPohonRute);
  document
    .getElementById("tombol-bersih-jelajah")
    .addEventListener("click", bersihkanPenjelajahan);

  const inputCari = document.getElementById("input-cari");
  const wadahSaran = document.getElementById("daftar-saran");

  inputCari.addEventListener("input", function () {
    tampilkanSaranCari(inputCari.value);
  });

  document.addEventListener("click", function (event) {
    if (!event.target.closest(".area-cari")) {
      wadahSaran.classList.add("tersembunyi");
    }
  });
}

// Titik masuk utama saat halaman selesai dimuat
function mulaiAplikasi() {
  const amanDibuka = cekProtokolFile();
  if (!amanDibuka) {
    return;
  }

  graphJalan = buatGraph(DAFTAR_LOKASI, DAFTAR_JALAN);
  inisialisasiPeta();
  gambarJaringanJalan();
  gambarSemuaMarker();
  pasangInteraksiAntarmuka();
  perbaruiTampilan();
}

// Jalankan mulaiAplikasi setelah seluruh elemen HTML siap
document.addEventListener("DOMContentLoaded", mulaiAplikasi);
