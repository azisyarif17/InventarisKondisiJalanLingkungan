// ============================
// WEBGIS DESA - JALAN (REVISI ANTI-ERROR)
// ============================

(function () {
  // ---- 1) Init map
  const map = L.map("map", { preferCanvas: true });

  // ---- 2) Basemap ESRI
  L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    { maxZoom: 20, attribution: "Tiles © Esri" }
  ).addTo(map);

  // ---- 3) Zoom awal (koordinat yang kamu kasih)
  // N 00°37'21.3”  E 117°17'16.9”
  const startLat = 0 + (37 / 60) + (21.3 / 3600);
  const startLng = 117 + (17 / 60) + (16.9 / 3600);

  // ini zoom awal (ubah kalau mau lebih dekat/jauh)
  map.setView([startLat, startLng], 11);

  // ============================
  // WARNA BLOK
  // ============================
  function getColorByBlok(blok) {
    const b = String(blok || "").trim().toUpperCase();
    switch (b) {
      case "A": return "#e41a1c"; // merah
      case "B": return "#377eb8"; // biru
      case "C": return "#4daf4a"; // hijau
      case "D": return "#ff7f00"; // oranye
      case "E": return "#984ea3"; // ungu
      case "F": return "#bbffcc"; // HIJAU TOSCA (hapus ff belakang biar aman)
      case "G": return "#dd00ff"; // pink
      case "H": return "#2e0e33"; // black ungu
      case "I": return "#71e3f7"; // biru tosca
      case "J": return "#686323"; // coklat
      case "K": return "#eeff00"; // kuning
      case "L": return "#8f2f3f"; // pink maroon
      case "M": return "#4d4d4d"; // abu abu
      case "N": return "#ffffff"; // putih
      case "O": return "#000000"; // hitam
      default:  return "#ff0000";
    }
  }

  // ============================
  // POPUP
  // ============================
  function safe(v) {
    return (v === undefined || v === null || String(v).trim() === "") ? "-" : v;
  }

  function getKlasifikasi(props) {
    return (
      props["Klasifikasi Jalan"] ??
      props["Klasifikasi_Jalan"] ??
      props["KlasifikasiJalan"] ??
      props["Jalan"] ??
      "JALAN LINGKUNGAN"
    );
  }

  function popupHTML(p) {
    const fotoName = String(p.FOTO || "").trim();
    const fotoSrc = fotoName ? `FOTO/${encodeURIComponent(fotoName)}` : "";

    return `
      <div style="font-family:Arial,sans-serif;font-size:13px;line-height:1.35;min-width:260px">
        <div style="font-weight:800;font-size:16px;margin-bottom:8px">Informasi Jalan</div>
        <div>No : ${safe(p.No)}</div>
        <div>Nama Desa : ${safe(p["Nama Desa"] ?? p.Nama_Desa)}</div>
        <div>Blok : ${safe(p.Blok)}</div>
        <div>Panjang : ${safe(p.Panjang)}</div>
        <div>Lebar : ${safe(p.Lebar)}</div>
        <div>Kondisi : ${safe(p.Kondisi)}</div>
        <div>Klasifikasi Jalan : ${safe(getKlasifikasi(p))}</div>

        <hr style="margin:10px 0;border:none;border-top:1px solid #ddd">

        <div style="font-weight:700;margin-bottom:6px">Foto:</div>
        ${
          fotoSrc
            ? `<img src="${fotoSrc}" class="popup-img"
                   loading="lazy"
                   onerror="this.outerHTML='<div style=&quot;color:#777&quot;>Foto tidak ditemukan: ${fotoName}</div>'">`
            : `<div style="color:#777">Tidak ada nama foto di atribut FOTO</div>`
        }
      </div>
    `;
  }

  // ============================
  // LEGEND (GARIS, bukan kotak)
  // ============================
  const legend = L.control({ position: "bottomright" });
  legend.onAdd = function () {
    const div = L.DomUtil.create("div", "legend");
    div.innerHTML = `<div style="font-weight:800;margin-bottom:8px">Legenda Blok</div>`;

    const blocks = ["A","B","C","D","E","F","G","H","I","J","K","L","M","N","O"];
    blocks.forEach((blok) => {
      const color = getColorByBlok(blok);
      div.innerHTML += `
        <div style="display:flex;align-items:center;margin-bottom:6px">
          <span style="display:inline-block;width:28px;border-top:4px solid ${color};margin-right:8px"></span>
          <span>Blok ${blok}</span>
        </div>
      `;
    });

    L.DomEvent.disableClickPropagation(div);
    L.DomEvent.disableScrollPropagation(div);
    return div;
  };
  legend.addTo(map);

  // ============================
  // MEASURE (kalau plugin gagal load, tidak bikin blank)
  // ============================
  try {
    if (L.Control && L.Control.Measure) {
      new L.Control.Measure({
        position: "topleft",
        primaryLengthUnit: "meters",
        secondaryLengthUnit: "kilometers",
        primaryAreaUnit: "sqmeters",
        secondaryAreaUnit: "hectares"
      }).addTo(map);
    } else {
      console.warn("leaflet-measure belum ter-load.");
    }
  } catch (e) {
    console.warn("Measure error:", e);
  }

  // ============================
  // SEARCH (kalau plugin gagal load, tidak bikin blank)
  // ============================
  try {
    if (L.Control && L.Control.geocoder) {
      L.Control.geocoder({
        position: "topleft",
        defaultMarkGeocode: true,
        placeholder: "Cari lokasi..."
      })
        .on("markgeocode", function (e) {
          const bbox = e.geocode.bbox;
          const poly = L.polygon([
            bbox.getSouthEast(),
            bbox.getNorthEast(),
            bbox.getNorthWest(),
            bbox.getSouthWest()
          ]);
          map.fitBounds(poly.getBounds());
        })
        .addTo(map);
    } else {
      console.warn("leaflet-control-geocoder belum ter-load.");
    }
  } catch (e) {
    console.warn("Geocoder error:", e);
  }

  // ============================
  // LOAD GEOJSON (No_1 – No_72)
  // ============================
  const layerGroup = L.featureGroup().addTo(map);

  for (let i = 1; i <= 72; i++) {
    const url = `data/No_${i}.geojson`;

    fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`Gagal load ${url} (${res.status})`);
        return res.json();
      })
      .then((geojson) => {
        const layer = L.geoJSON(geojson, {
          style: (feature) => {
            const props = feature?.properties || {};
            return {
              color: getColorByBlok(props.Blok),
              weight: 4,
              opacity: 0.95
            };
          },
          onEachFeature: (f, l) => {
            l.bindPopup(popupHTML(f.properties), { maxWidth: 420 });
          }
        });

        layer.addTo(layerGroup);
      })
      .catch((err) => {
        // Kalau ada file yang tidak ada, tidak bikin peta blank
        console.warn(err.message);
      });
  }
})();
