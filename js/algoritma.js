// Semua algoritma navigasi ditulis di file ini tanpa kode tampilan (DOM/Leaflet).
// Tujuannya agar logika struktur data terpisah rapi dari kode antarmuka.

// 1. Menghitung jarak garis lurus antar dua titik koordinat bumi (dalam meter)
// memakai rumus Haversine karena permukaan bumi melengkung, bukan bidang datar.
function hitungJarakMeter(lokasiA, lokasiB) {
  const radiusBumiMeter = 6371000;
  const derajatKeRadian = Math.PI / 180;

  // Langkah 1: Ubah selisih lintang (lat) dan bujur (lng) dari derajat ke radian
  const deltaLat = (lokasiB.lat - lokasiA.lat) * derajatKeRadian;
  const deltaLng = (lokasiB.lng - lokasiA.lng) * derajatKeRadian;

  const lat1 = lokasiA.lat * derajatKeRadian;
  const lat2 = lokasiB.lat * derajatKeRadian;

  // Langkah 2: Hitung komponen tengah rumus Haversine (nilai a)
  const sinSetengahLat = Math.sin(deltaLat / 2);
  const sinSetengahLng = Math.sin(deltaLng / 2);

  const a =
    sinSetengahLat * sinSetengahLat +
    Math.cos(lat1) * Math.cos(lat2) * sinSetengahLng * sinSetengahLng;

  // Langkah 3: Ubah nilai a menjadi sudut pusat (c) dalam radian, lalu kalikan radius bumi
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const jarakMeter = radiusBumiMeter * c;

  // Dibulatkan ke meter terdekat agar mudah dibaca
  return Math.round(jarakMeter);
}

// 2. Membangun representasi Graph dalam bentuk Adjacency List.
// Contoh hasil: { sakinah: [{ ke: "simpang_arh_kertajaya", jarak: 676 }, ...], ... }
function buatGraph(daftarLokasi, daftarJalan) {
  // Jika dipanggil tanpa argumen (misalnya saat tes cepat di Console), pakai data bawaan
  if (!daftarLokasi) {
    daftarLokasi = DAFTAR_LOKASI;
  }
  if (!daftarJalan) {
    daftarJalan = DAFTAR_JALAN;
  }

  const graph = {};
  const petaLokasi = {};

  // Langkah 1: Siapkan daftar tetangga kosong untuk setiap node dan simpan lookup id -> lokasi
  for (let i = 0; i < daftarLokasi.length; i++) {
    const lokasi = daftarLokasi[i];
    graph[lokasi.id] = [];
    petaLokasi[lokasi.id] = lokasi;
  }

  // Langkah 2: Loop setiap pasangan jalan, hitung jaraknya, lalu tambahkan ke kedua arah
  // karena semua jalan di aplikasi ini dapat dilalui dua arah (undirected graph).
  for (let i = 0; i < daftarJalan.length; i++) {
    const idA = daftarJalan[i][0];
    const idB = daftarJalan[i][1];

    const lokasiA = petaLokasi[idA];
    const lokasiB = petaLokasi[idB];

    if (lokasiA && lokasiB) {
      const jarak = hitungJarakMeter(lokasiA, lokasiB);

      graph[idA].push({ ke: idB, jarak: jarak });
      graph[idB].push({ ke: idA, jarak: jarak });
    }
  }

  return graph;
}

// 3. Breadth-First Search (BFS): menelusuri graph lapis demi lapis (melebar) dari titikAwal.
// Memakai struktur antrean (Queue) FIFO agar node yang lebih dekat dalam jumlah langkah dicek duluan.
function bfs(graph, titikAwal) {
  const urutan = [];

  if (!graph[titikAwal]) {
    return urutan;
  }

  // Queue diwakili array biasa: push() untuk masuk belakang, shift() untuk keluar depan
  const antrean = [titikAwal];

  // Catatan node yang sudah pernah masuk antrean agar tidak berputar-putar (infinite loop)
  const dikunjungi = {};
  dikunjungi[titikAwal] = true;

  // Langkah berulang selama masih ada node di dalam antrean
  while (antrean.length > 0) {
    const nodeSekarang = antrean.shift();
    urutan.push(nodeSekarang);

    const daftarTetangga = graph[nodeSekarang];
    for (let i = 0; i < daftarTetangga.length; i++) {
      const idTetangga = daftarTetangga[i].ke;

      if (!dikunjungi[idTetangga]) {
        dikunjungi[idTetangga] = true;
        antrean.push(idTetangga);
      }
    }
  }

  return urutan;
}

// 4. Depth-First Search (DFS): menelusuri graph sedalam mungkin ke satu cabang sebelum mundur.
// Menggunakan rekursi (call stack) sebagai pengganti struktur Stack manual.
function dfs(graph, titikAwal) {
  const urutan = [];

  if (!graph[titikAwal]) {
    return urutan;
  }

  const dikunjungi = {};

  function telusuri(nodeSekarang) {
    // Tandai langsung saat masuk agar cabang lain tidak mengunjungi node ini lagi
    dikunjungi[nodeSekarang] = true;
    urutan.push(nodeSekarang);

    const daftarTetangga = graph[nodeSekarang];
    for (let i = 0; i < daftarTetangga.length; i++) {
      const idTetangga = daftarTetangga[i].ke;

      if (!dikunjungi[idTetangga]) {
        telusuri(idTetangga);
      }
    }
  }

  telusuri(titikAwal);
  return urutan;
}

// 5. Mengecek apakah semua lokasi di daftarTujuan dapat dicapai dari titikAwal.
// Memakai hasil BFS karena BFS menjangkau seluruh node yang terhubung dalam satu komponen graph.
function semuaTerhubung(graph, titikAwal, daftarTujuan) {
  // Jika daftarTujuan tidak diisi, cek keterhubungan ke seluruh node yang ada di graph
  if (!daftarTujuan) {
    daftarTujuan = Object.keys(graph);
  }

  if (daftarTujuan.length === 0) {
    return true;
  }

  // Langkah 1: Jalankan BFS dari titikAwal untuk mendapat semua node yang bisa dicapai
  const hasilBfs = bfs(graph, titikAwal);

  // Langkah 2: Simpan hasil BFS ke objek lookup agar pengecekan tiap tujuan cepat
  const bisaDicapai = {};
  for (let i = 0; i < hasilBfs.length; i++) {
    bisaDicapai[hasilBfs[i]] = true;
  }

  // Langkah 3: Jika ada satu saja tujuan yang tidak ada di hasil BFS, berarti belum terhubung
  for (let i = 0; i < daftarTujuan.length; i++) {
    const idTujuan = daftarTujuan[i];
    if (!bisaDicapai[idTujuan]) {
      return false;
    }
  }

  return true;
}

// 6. Algoritma Dijkstra: mencari jalur terpendek (berdasarkan total jarak meter)
// dari node 'asal' ke node 'tujuan'. Versi sederhana memakai loop biasa (tanpa heap).
// Mengembalikan objek { jarak, jalur }.
function dijkstra(graph, asal, tujuan) {
  // Pengaman jika asal atau tujuan tidak terdaftar di graph
  if (!graph[asal] || !graph[tujuan]) {
    return { jarak: Infinity, jalur: [] };
  }

  // Kasus khusus: jika asal dan tujuan sama, jaraknya 0 meter
  if (asal === tujuan) {
    return { jarak: 0, jalur: [asal] };
  }

  const daftarNode = Object.keys(graph);
  const jarakTerpendek = {};
  const sebelumnya = {};
  const sudahDiproses = {};

  // Langkah 1: Awalnya semua node dianggap berjarak tak hingga (belum diketahui)
  // dan belum punya catatan node sebelumnya.
  for (let i = 0; i < daftarNode.length; i++) {
    const idNode = daftarNode[i];
    jarakTerpendek[idNode] = Infinity;
    sebelumnya[idNode] = null;
    sudahDiproses[idNode] = false;
  }

  // Jarak dari titik asal ke dirinya sendiri selalu 0
  jarakTerpendek[asal] = 0;

  // Langkah 2: Ulangi pemilihan node belum diproses yang jarak sementara-nya paling kecil
  while (true) {
    let nodeTerdekat = null;
    let jarakMinimal = Infinity;

    // Cari node yang belum diproses dengan nilai jarakTerpendek paling kecil
    for (let i = 0; i < daftarNode.length; i++) {
      const idNode = daftarNode[i];
      if (!sudahDiproses[idNode] && jarakTerpendek[idNode] < jarakMinimal) {
        jarakMinimal = jarakTerpendek[idNode];
        nodeTerdekat = idNode;
      }
    }

    // Jika tidak ada lagi node yang bisa dijangkau, atau tujuan sudah terpilih sebagai
    // node terkecil (jaraknya sudah pasti optimal), hentikan pencarian.
    if (nodeTerdekat === null || nodeTerdekat === tujuan) {
      break;
    }

    // Tandai node ini selesai diproses agar tidak dicek ulang
    sudahDiproses[nodeTerdekat] = true;

    // Langkah 3: Periksa semua tetangga dari nodeTerdekat (proses relaksasi).
    // Jika lewat nodeTerdekat menghasilkan jarak lebih pendek, perbarui catatannya.
    const daftarTetangga = graph[nodeTerdekat];
    for (let i = 0; i < daftarTetangga.length; i++) {
      const tetangga = daftarTetangga[i];
      const idTetangga = tetangga.ke;

      if (!sudahDiproses[idTetangga]) {
        const jarakBaru = jarakTerpendek[nodeTerdekat] + tetangga.jarak;

        if (jarakBaru < jarakTerpendek[idTetangga]) {
          jarakTerpendek[idTetangga] = jarakBaru;
          sebelumnya[idTetangga] = nodeTerdekat;
        }
      }
    }
  }

  // Jika jarak ke tujuan masih Infinity, berarti tidak ada jalur yang menghubungkan keduanya
  if (jarakTerpendek[tujuan] === Infinity) {
    return { jarak: Infinity, jalur: [] };
  }

  // Langkah 4: Susun jalur secara mundur dari 'tujuan' mengikuti catatan 'sebelumnya'
  const jalurMundur = [];
  let posisiSekarang = tujuan;

  while (posisiSekarang !== null) {
    jalurMundur.push(posisiSekarang);
    posisiSekarang = sebelumnya[posisiSekarang];
  }

  // Balik urutannya agar menjadi dari 'asal' ke 'tujuan'
  const jalur = [];
  for (let i = jalurMundur.length - 1; i >= 0; i--) {
    jalur.push(jalurMundur[i]);
  }

  return {
    jarak: jarakTerpendek[tujuan],
    jalur: jalur
  };
}

// 8. Mode Sesuai Urutan: mengunjungi semua tujuan persis sesuai urutan input pengguna.
// Tiap ruas perjalanan (dari posisi sekarang ke tujuan berikutnya) dicari jalur
// terpendeknya lewat jalan memakai Dijkstra.
// Mengembalikan { urutan: [...], ruas: [{ dari, ke, jarak, jalur }, ...], total }.
function ruteSesuaiUrutan(graph, titikAwal, daftarTujuan) {
  if (!titikAwal || !daftarTujuan || daftarTujuan.length === 0) {
    return { urutan: [], ruas: [], total: 0 };
  }

  // Pastikan seluruh tujuan bisa dijangkau dari titik awal sebelum menghitung tiap ruas
  if (!semuaTerhubung(graph, titikAwal, daftarTujuan)) {
    return { urutan: [], ruas: [], total: Infinity };
  }

  const urutan = [];
  const ruas = [];
  let total = 0;
  let posisiSekarang = titikAwal;

  // Hitung jalur Dijkstra satu per satu sesuai urutan yang dimasukkan pengguna
  for (let i = 0; i < daftarTujuan.length; i++) {
    const tujuanBerikutnya = daftarTujuan[i];
    const hasilRuas = dijkstra(graph, posisiSekarang, tujuanBerikutnya);

    if (hasilRuas.jarak === Infinity) {
      return { urutan: [], ruas: [], total: Infinity };
    }

    urutan.push(tujuanBerikutnya);
    ruas.push({
      dari: posisiSekarang,
      ke: tujuanBerikutnya,
      jarak: hasilRuas.jarak,
      jalur: hasilRuas.jalur
    });

    total = total + hasilRuas.jarak;
    posisiSekarang = tujuanBerikutnya;
  }

  return {
    urutan: urutan,
    ruas: ruas,
    total: total
  };
}

// 7. Membangun struktur Tree (pohon penelusuran) dari hasil BFS mulai titikAwal.
// Setiap simpul di dalam pohon menyimpan id-nya, id induk (null untuk akar), dan daftar anak.
function buatPohon(graph, titikAwal) {
  if (!graph[titikAwal]) {
    return { akar: null, simpul: {} };
  }

  const antrean = [titikAwal];
  const dikunjungi = {};
  dikunjungi[titikAwal] = true;

  const simpul = {};
  simpul[titikAwal] = {
    id: titikAwal,
    induk: null,
    anak: []
  };

  // Jalankan BFS sambil mencatat siapa menemukan siapa (induk -> anak)
  while (antrean.length > 0) {
    const indukSekarang = antrean.shift();
    const daftarTetangga = graph[indukSekarang];

    for (let i = 0; i < daftarTetangga.length; i++) {
      const idAnak = daftarTetangga[i].ke;

      if (!dikunjungi[idAnak]) {
        dikunjungi[idAnak] = true;
        simpul[indukSekarang].anak.push(idAnak);
        simpul[idAnak] = {
          id: idAnak,
          induk: indukSekarang,
          anak: []
        };
        antrean.push(idAnak);
      }
    }
  }

  return {
    akar: titikAwal,
    simpul: simpul
  };
}

// 9. Mode Otomatis (Greedy / Nearest Neighbor): urutan input diabaikan.
// Dari posisi saat ini, selalu pilih tujuan yang jarak LEWAT JALAN-nya paling dekat
// (dihitung memakai Dijkstra, bukan jarak garis lurus), diulang hingga semua tujuan dikunjungi.
// Mengembalikan format sama: { urutan: [...], ruas: [{ dari, ke, jarak, jalur }, ...], total }.
function ruteGreedy(graph, titikAwal, daftarTujuan) {
  if (!titikAwal || !daftarTujuan || daftarTujuan.length === 0) {
    return { urutan: [], ruas: [], total: 0 };
  }

  if (!semuaTerhubung(graph, titikAwal, daftarTujuan)) {
    return { urutan: [], ruas: [], total: Infinity };
  }

  // Salin daftarTujuan agar array asli milik pengguna tidak ikut terubah
  const sisaTujuan = [];
  for (let i = 0; i < daftarTujuan.length; i++) {
    sisaTujuan.push(daftarTujuan[i]);
  }

  const urutan = [];
  const ruas = [];
  let total = 0;
  let posisiSekarang = titikAwal;

  // Selama masih ada tujuan yang belum dikunjungi, cari yang paling dekat dari posisiSekarang
  while (sisaTujuan.length > 0) {
    let indeksTerdekat = -1;
    let hasilTerdekat = null;

    for (let i = 0; i < sisaTujuan.length; i++) {
      const calonTujuan = sisaTujuan[i];
      const hasilCalon = dijkstra(graph, posisiSekarang, calonTujuan);

      if (hasilTerdekat === null || hasilCalon.jarak < hasilTerdekat.jarak) {
        hasilTerdekat = hasilCalon;
        indeksTerdekat = i;
      }
    }

    if (hasilTerdekat === null || hasilTerdekat.jarak === Infinity) {
      return { urutan: [], ruas: [], total: Infinity };
    }

    const tujuanTerpilih = sisaTujuan[indeksTerdekat];
    urutan.push(tujuanTerpilih);
    ruas.push({
      dari: posisiSekarang,
      ke: tujuanTerpilih,
      jarak: hasilTerdekat.jarak,
      jalur: hasilTerdekat.jalur
    });

    total = total + hasilTerdekat.jarak;
    posisiSekarang = tujuanTerpilih;

    // Hapus tujuan yang sudah dikunjungi dari daftar sisa
    sisaTujuan.splice(indeksTerdekat, 1);
  }

  return {
    urutan: urutan,
    ruas: ruas,
    total: total
  };
}
