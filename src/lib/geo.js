(function () {
  "use strict";

  const KEYS = { geocoder: "YANDEX_GEOCODER_KEY", suggest: "YANDEX_SUGGEST_KEY" };
  const has = (k) => KEYS[k] && !/^YANDEX_/.test(KEYS[k]);
  const KZ_BBOX = "46.4,40.5~87.4,55.5";
  const POS = "flex_geo";

  const STORES = [
    { id: "0", name: "Магазин FLEX, ТРЦ Forum", city: "Алматы", coords: [76.9353, 43.2337] },
    { id: "1", name: "Магазин FLEX, БЦ TRIUMPH", city: "Алматы", coords: [76.9601, 43.23162] },
    { id: "2", name: "Магазин FLEX, ТРЦ Atakent mall", city: "Алматы", coords: [76.90918, 43.22533] },
    { id: "3", name: "Магазин FLEX, ТРЦ MEGA Alma-Ata", city: "Алматы", coords: [76.89197, 43.20245] },
    { id: "4", name: "Магазин FLEX, ТРЦ Глобус", city: "Алматы", coords: [76.90573, 43.24038] },
    { id: "5", name: "Магазин FLEX, ТРЦ Aport Mall West", city: "Алматы", coords: [76.77769, 43.23379] },
    { id: "6", name: "Магазин FLEX, ТРЦ Aport Mall East", city: "Алматы", coords: [77.024113, 43.315001] },
    { id: "7", name: "Магазин FLEX, ТРЦ MOSKVA Metropolitan", city: "Алматы", coords: [76.863332, 43.226844] },
    { id: "8", name: "Магазин FLEX, ТРЦ MART Village", city: "Алматы", coords: [76.955392, 43.337076] },
  ];

  const distance = ([lon1, lat1], [lon2, lat2]) => {
    const r = Math.PI / 180;
    const a = Math.sin((lat2 - lat1) * r / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin((lon2 - lon1) * r / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(a));
  };

  const km = (d) => (d < 10 ? d.toFixed(1) : Math.round(d)) + " км";

  const geocode = async (text) => {
    const u = `https://geocode-maps.yandex.ru/v1/?apikey=${KEYS.geocoder}&format=json&results=1&lang=ru_RU&bbox=${KZ_BBOX}&rspn=1&geocode=${encodeURIComponent(text)}`;
    const j = await (await fetch(u)).json();
    const p = j.response.GeoObjectCollection.featureMember[0];
    return p ? p.GeoObject.Point.pos.split(" ").map(Number) : null;
  };

  const tidy = (s) => s.replace(/^Казахстан,\s*/, "");

  const suggest = async (q) => {
    if (has("suggest")) {
      const u = `https://suggest-maps.yandex.ru/v1/suggest?apikey=${KEYS.suggest}&text=${encodeURIComponent(q)}&lang=ru&results=5&types=house,street&print_address=1&bbox=${KZ_BBOX}&strict_bounds=1`;
      const j = await (await fetch(u)).json();
      return (j.results || []).map((r) => tidy(r.address?.formatted_address || r.title.text));
    }
    const u = `https://geocode-maps.yandex.ru/v1/?apikey=${KEYS.geocoder}&format=json&results=5&lang=ru_RU&bbox=${KZ_BBOX}&rspn=1&geocode=${encodeURIComponent(q)}`;
    const j = await (await fetch(u)).json();
    return j.response.GeoObjectCollection.featureMember
      .filter((m) => /house|street/.test(m.GeoObject.metaDataProperty.GeocoderMetaData.kind))
      .map((m) => tidy(m.GeoObject.metaDataProperty.GeocoderMetaData.text));
  };

  const nearest = (coords, maxKm = 50) => {
    const best = STORES.map((s) => ({ ...s, km: distance(coords, s.coords) })).sort((a, b) => a.km - b.km)[0];
    return best && best.km <= maxKm ? best : null;
  };

  const readJSON = (k, store) => { try { return JSON.parse(store.getItem(k)); } catch (e) { return null; } };

  const point = () => {
    const pos = readJSON(POS, sessionStorage);
    if (pos) return pos;
    const a = readJSON("flex_address", localStorage) || readJSON("flex_address", sessionStorage);
    return a && a.coords ? a.coords : null;
  };

  const locate = () => new Promise((res) => {
    if (!navigator.geolocation) return res(null);
    navigator.geolocation.getCurrentPosition((p) => {
      const c = [p.coords.longitude, p.coords.latitude];
      try { sessionStorage.setItem(POS, JSON.stringify(c)); } catch (e) {}
      document.dispatchEvent(new CustomEvent("flex:geo", { detail: c }));
      res(c);
    }, () => res(null), { timeout: 10000, maximumAge: 600000 });
  });

  const permitted = async () => {
    try { return (await navigator.permissions.query({ name: "geolocation" })).state; } catch (e) { return "prompt"; }
  };

  const watch = async () => {
    try {
      const st = await navigator.permissions.query({ name: "geolocation" });
      st.addEventListener("change", () => { if (st.state === "granted") locate(); });
    } catch (e) {}
  };

  window.flexGeo = { STORES, distance, km, point, locate, permitted, nearest, watch };

  if (has("geocoder")) {
    window.flexAddressApi = {
      suggest,
      async nearestStore(address) {
        const c = await geocode(address);
        if (!c) return null;
        const s = nearest(c);
        return s ? { id: s.id, name: s.name, coords: c } : null;
      },
    };
  }
})();
