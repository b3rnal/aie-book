/* AURA · Contexto: los "sentidos" del sistema.
 * Reúne hora, zona, país, ubicación, clima, estación, luna y calendario cultural.
 * Todo tiene respaldo offline: si no hay red ni GPS, se infiere desde la zona horaria. */
(function (A) {
  'use strict';
  const { clamp, hashString, Rng, withTimeout } = A.util;

  /** Respaldo de coordenadas por zona horaria (sin red ni permisos). */
  const TZ_TABLE = {
    'America/Mexico_City': [19.43, -99.13, 'Ciudad de México', 'MX'],
    'America/Monterrey': [25.67, -100.31, 'Monterrey', 'MX'],
    'America/Tijuana': [32.51, -117.04, 'Tijuana', 'MX'],
    'America/Cancun': [21.16, -86.85, 'Cancún', 'MX'],
    'America/Merida': [20.97, -89.62, 'Mérida', 'MX'],
    'America/Chihuahua': [28.63, -106.07, 'Chihuahua', 'MX'],
    'America/Hermosillo': [29.07, -110.96, 'Hermosillo', 'MX'],
    'America/Bogota': [4.71, -74.07, 'Bogotá', 'CO'],
    'America/Lima': [-12.05, -77.04, 'Lima', 'PE'],
    'America/Santiago': [-33.45, -70.67, 'Santiago', 'CL'],
    'America/Argentina/Buenos_Aires': [-34.6, -58.38, 'Buenos Aires', 'AR'],
    'America/Sao_Paulo': [-23.55, -46.63, 'São Paulo', 'BR'],
    'America/Caracas': [10.49, -66.88, 'Caracas', 'VE'],
    'America/Guatemala': [14.63, -90.51, 'Guatemala', 'GT'],
    'America/New_York': [40.71, -74.0, 'Nueva York', 'US'],
    'America/Chicago': [41.88, -87.63, 'Chicago', 'US'],
    'America/Denver': [39.74, -104.99, 'Denver', 'US'],
    'America/Los_Angeles': [34.05, -118.24, 'Los Ángeles', 'US'],
    'Europe/Madrid': [40.42, -3.7, 'Madrid', 'ES'],
    'Europe/London': [51.51, -0.13, 'Londres', 'GB'],
    'Europe/Paris': [48.86, 2.35, 'París', 'FR'],
    'Europe/Berlin': [52.52, 13.4, 'Berlín', 'DE'],
    'Asia/Tokyo': [35.68, 139.69, 'Tokio', 'JP'],
    'Asia/Shanghai': [31.23, 121.47, 'Shanghái', 'CN'],
    'Asia/Kolkata': [28.61, 77.21, 'Nueva Delhi', 'IN'],
    'Australia/Sydney': [-33.87, 151.21, 'Sídney', 'AU'],
    UTC: [0, 0, 'Meridiano', ''],
  };

  /** WMO weather code → tipo visual. */
  function classifyWeather(code) {
    if (code == null) return 'clear';
    if (code === 0) return 'clear';
    if (code <= 2) return 'partly';
    if (code === 3) return 'cloudy';
    if (code === 45 || code === 48) return 'fog';
    if (code >= 51 && code <= 57) return 'drizzle';
    if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
    if (code >= 95) return 'storm';
    return 'cloudy';
  }

  const WEATHER_LABEL = {
    clear: 'despejado', partly: 'parcialmente nublado', cloudy: 'nublado', fog: 'niebla',
    drizzle: 'llovizna', rain: 'lluvia', snow: 'nieve', storm: 'tormenta eléctrica',
  };

  function compass(deg) {
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
    return dirs[Math.round(((deg % 360) + 360) % 360 / 45) % 8];
  }

  function moonPhase(date) {
    const synodic = 29.530588853;
    const ref = Date.UTC(2000, 0, 6, 18, 14);
    const days = (date.getTime() - ref) / 86400000;
    const phase = ((days % synodic) + synodic) % synodic / synodic; // 0 = nueva, .5 = llena
    const names = ['luna nueva', 'creciente', 'cuarto creciente', 'gibosa creciente', 'luna llena', 'gibosa menguante', 'cuarto menguante', 'menguante'];
    return { phase, illumination: (1 - Math.cos(phase * Math.PI * 2)) / 2, name: names[Math.round(phase * 8) % 8] };
  }

  function seasonOf(month, lat) {
    const north = ['invierno', 'invierno', 'primavera', 'primavera', 'primavera', 'verano', 'verano', 'verano', 'otoño', 'otoño', 'otoño', 'invierno'];
    const flip = { invierno: 'verano', verano: 'invierno', primavera: 'otoño', otoño: 'primavera' };
    const s = north[month];
    return lat < 0 ? flip[s] : s;
  }

  /** Calendario cultural: la app "sabe" qué se celebra según país y fecha. */
  function culturalMoment(date, country) {
    const m = date.getMonth() + 1, d = date.getDate();
    if ((m === 12 && d >= 1) || (m === 1 && d <= 6)) return { id: 'fiestas', label: 'temporada decembrina', accent: ['#ff3b4e', '#ffd36b'] };
    if (m === 1 && d <= 2) return { id: 'nuevo', label: 'año nuevo', accent: ['#ffd36b', '#ffffff'] };
    if (country === 'MX' && m === 11 && d <= 2) return { id: 'muertos', label: 'Día de Muertos', accent: ['#ff8a00', '#c13cff'] };
    if (m === 10 && d >= 25) return { id: 'halloween', label: 'noche de brujas', accent: ['#ff7a00', '#7a2cff'] };
    if (country === 'MX' && m === 9 && d >= 13 && d <= 16) return { id: 'patrias', label: 'fiestas patrias', accent: ['#00a859', '#e4002b'] };
    if (m === 2 && d === 14) return { id: 'amor', label: 'día del amor', accent: ['#ff4f8b', '#ffb3c7'] };
    return null;
  }

  function dayPart(hour, sunrise, sunset) {
    if (hour < sunrise - 1) return hour < 4 ? 'madrugada' : 'madrugada';
    if (hour < sunrise + 1) return 'amanecer';
    if (hour < 11.5) return 'mañana';
    if (hour < 14) return 'mediodía';
    if (hour < sunset - 1) return 'tarde';
    if (hour < sunset + 0.75) return 'atardecer';
    return 'noche';
  }

  function deviceId() {
    let id = null;
    try { id = localStorage.getItem('aura.device'); } catch (e) { /* almacenamiento bloqueado */ }
    if (!id) {
      id = A.util.uid();
      try { localStorage.setItem('aura.device', id); } catch (e) { /* sigue siendo único en esta sesión */ }
    }
    return id;
  }

  function getPosition(timeoutMs) {
    return new Promise((resolve) => {
      if (!navigator.geolocation) return resolve(null);
      const timer = setTimeout(() => resolve(null), timeoutMs);
      navigator.geolocation.getCurrentPosition(
        (p) => { clearTimeout(timer); resolve({ lat: p.coords.latitude, lon: p.coords.longitude }); },
        () => { clearTimeout(timer); resolve(null); },
        { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 3600e3 },
      );
    });
  }

  async function fetchWeather(lat, lon) {
    const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + lat.toFixed(3) + '&longitude=' + lon.toFixed(3) +
      '&current=temperature_2m,relative_humidity_2m,is_day,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m' +
      '&daily=sunrise,sunset&timezone=auto&forecast_days=1';
    const res = await withTimeout(fetch(url), 5000);
    if (!res.ok) throw new Error('weather ' + res.status);
    const j = await res.json();
    const c = j.current;
    const hm = (iso) => { const t = iso.split('T')[1].split(':'); return +t[0] + t[1] / 60; };
    return {
      temp: c.temperature_2m, humidity: c.relative_humidity_2m, isDay: !!c.is_day,
      precipitation: c.precipitation, code: c.weather_code, cloud: c.cloud_cover,
      windSpeed: c.wind_speed_10m, windDir: c.wind_direction_10m,
      sunrise: j.daily && j.daily.sunrise ? hm(j.daily.sunrise[0]) : 6.8,
      sunset: j.daily && j.daily.sunset ? hm(j.daily.sunset[0]) : 18.6,
      simulated: false,
    };
  }

  async function reverseGeocode(lat, lon) {
    const url = 'https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=' + lat + '&longitude=' + lon + '&localityLanguage=es';
    const res = await withTimeout(fetch(url), 4000);
    if (!res.ok) throw new Error('geo ' + res.status);
    const j = await res.json();
    return { city: j.city || j.locality || null, country: j.countryCode || null };
  }

  /** Clima verosímil cuando no hay red: determinista por día y lugar. */
  function simulateWeather(seed, month, lat) {
    const r = new Rng(seed);
    const season = seasonOf(month, lat);
    const base = { invierno: 9, primavera: 19, verano: 25, otoño: 16 }[season];
    const codes = season === 'invierno' ? [0, 1, 2, 3, 45, 61, 71] : season === 'verano' ? [0, 1, 2, 61, 80, 95] : [0, 1, 2, 3, 51, 61];
    return {
      temp: Math.round((base + r.float(-5, 5)) * 10) / 10, humidity: r.int(30, 90), isDay: true,
      precipitation: 0, code: r.pick(codes), cloud: r.int(0, 100),
      windSpeed: Math.round(r.float(2, 28)), windDir: r.int(0, 359),
      sunrise: 6.8, sunset: 18.6, simulated: true,
    };
  }

  /**
   * Reúne el contexto completo. `opts.geo` pide GPS; `opts.network` permite red.
   * `onStep(msg)` reporta progreso (lo usa el splash para "pensar en voz alta").
   */
  async function gather(opts = {}) {
    const step = opts.onStep || (() => {});
    const now = new Date();
    const tz = (Intl.DateTimeFormat().resolvedOptions().timeZone) || 'UTC';
    const lang = navigator.language || 'es-MX';
    const tzRow = TZ_TABLE[tz] || null;
    const tzCity = tz.split('/').pop().replace(/_/g, ' ');

    let country = (lang.split('-')[1] || (tzRow && tzRow[3]) || '').toUpperCase();
    let city = tzRow ? tzRow[2] : tzCity;
    let lat = tzRow ? tzRow[0] : 19.43, lon = tzRow ? tzRow[1] : -99.13;
    let source = tzRow ? 'zona horaria' : 'respaldo';
    step('Zona horaria detectada: ' + tz);

    if (opts.geo) {
      step('Solicitando posición aproximada…');
      const pos = await getPosition(4500);
      if (pos) {
        lat = pos.lat; lon = pos.lon; source = 'GPS';
        step('Posición: ' + lat.toFixed(2) + ', ' + lon.toFixed(2));
        if (opts.network !== false) {
          try { const g = await reverseGeocode(lat, lon); if (g.city) city = g.city; if (g.country) country = g.country; } catch (e) { /* conservamos lo inferido */ }
        }
      }
    }

    const device = deviceId();
    const dayKey = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
    const daySeed = hashString(device + '|' + dayKey + '|' + tz);

    let weather = null;
    if (opts.network !== false) {
      step('Consultando atmósfera local…');
      try { weather = await fetchWeather(lat, lon); } catch (e) { weather = null; }
    }
    if (!weather) {
      weather = simulateWeather(hashString(dayKey + city), now.getMonth(), lat);
      step('Sin red: clima sintetizado para ' + city);
    } else {
      step('Clima recibido: ' + weather.temp + '°C');
    }

    let countryName = country;
    try { countryName = new Intl.DisplayNames(['es'], { type: 'region' }).of(country) || country; } catch (e) { /* navegador antiguo */ }

    const hour = now.getHours() + now.getMinutes() / 60;
    const ctx = {
      now, tz, lang, device, dayKey, daySeed,
      place: { city, country, countryName, lat, lon, source },
      weather: Object.assign(weather, { kind: classifyWeather(weather.code), label: '' }),
      hour,
      season: seasonOf(now.getMonth(), lat),
      moon: moonPhase(now),
      culture: culturalMoment(now, country),
      overrides: {},
    };
    ctx.weather.label = WEATHER_LABEL[ctx.weather.kind];
    ctx.weather.compass = compass(ctx.weather.windDir);
    ctx.dayPart = dayPart(hour, weather.sunrise, weather.sunset);
    step('Estación: ' + ctx.season + ' · ' + ctx.moon.name);
    return ctx;
  }

  /** Aplica overrides del Laboratorio (hora / clima) sin mutar el contexto real. */
  function effective(ctx) {
    const o = ctx.overrides || {};
    const c = Object.assign({}, ctx, { weather: Object.assign({}, ctx.weather) });
    if (o.hour != null) c.hour = o.hour;
    if (o.weather) {
      c.weather.kind = o.weather;
      c.weather.label = WEATHER_LABEL[o.weather];
      c.weather.simulated = true;
      if (o.weather === 'storm') c.weather.windSpeed = Math.max(c.weather.windSpeed, 35);
      if (o.weather === 'snow') c.weather.temp = Math.min(c.weather.temp, -1);
      if (o.weather === 'clear') c.weather.cloud = 5;
    }
    c.dayPart = dayPart(c.hour, c.weather.sunrise, c.weather.sunset);
    return c;
  }

  A.Context = { gather, effective, classifyWeather, moonPhase, WEATHER_LABEL, clampHour: (h) => clamp(h, 0, 23.99) };
})(window.AURA);
