// ============================================
// Destination Service — All external API wrappers
// + Smart Activity Generator for any destination
// ============================================
// APIs used (all free, no key required for core features):
//   - Nominatim (OpenStreetMap) — geocoding + autocomplete
//   - Open-Meteo — weather + 7-day forecast
//   - REST Countries — country info
//   - OpenTripMap — attractions (optional key via VITE_OPENTRIPMAP_KEY)
// ============================================

// --- Types ---

export interface City {
  name: string;
  country: string;
  state?: string;
  lat: number;
  lon: number;
  displayName: string;
}

export interface WeatherData {
  temperature: number;
  feelsLike: number;
  humidity: number;
  windSpeed: number;
  visibility?: number;
  weatherCode: number;
  description: string;
  icon: string;
  forecast: ForecastDay[];
}

export interface ForecastDay {
  date: string;
  dayName: string;
  tempMax: number;
  tempMin: number;
  weatherCode: number;
  icon: string;
  description: string;
}

export interface Attraction {
  name: string;
  kinds: string;
  lat: number;
  lon: number;
  dist?: number;
  rate?: number;
}

export interface CountryInfo {
  name: string;
  capital: string;
  region: string;
  population: number;
  flag: string;
  timezones: string[];
  currencies: string;
  languages: string;
}

export interface NewsArticle {
  title: string;
  description: string;
  url: string;
  image: string;
  source: string;
  publishedAt: string;
}

export interface Activity {
  time: string;
  title: string;
  description: string;
  duration: string;
  type: string;
  price: number;
  location: string;
  rating: number;
  bookable: boolean;
  coordinates: [number, number];
  localGuide?: string;
}

// --- Weather code to description/icon mapping ---

const weatherDescriptions: Record<number, { desc: string; icon: string }> = {
  0: { desc: 'Clear sky', icon: '☀️' },
  1: { desc: 'Mainly clear', icon: '🌤️' },
  2: { desc: 'Partly cloudy', icon: '⛅' },
  3: { desc: 'Overcast', icon: '☁️' },
  45: { desc: 'Foggy', icon: '🌫️' },
  48: { desc: 'Rime fog', icon: '🌫️' },
  51: { desc: 'Light drizzle', icon: '🌦️' },
  53: { desc: 'Moderate drizzle', icon: '🌦️' },
  55: { desc: 'Dense drizzle', icon: '🌧️' },
  61: { desc: 'Slight rain', icon: '🌦️' },
  63: { desc: 'Moderate rain', icon: '🌧️' },
  65: { desc: 'Heavy rain', icon: '🌧️' },
  71: { desc: 'Slight snow', icon: '🌨️' },
  73: { desc: 'Moderate snow', icon: '❄️' },
  75: { desc: 'Heavy snow', icon: '❄️' },
  80: { desc: 'Slight showers', icon: '🌦️' },
  81: { desc: 'Moderate showers', icon: '🌧️' },
  82: { desc: 'Violent showers', icon: '⛈️' },
  95: { desc: 'Thunderstorm', icon: '⛈️' },
  96: { desc: 'Thunderstorm with hail', icon: '⛈️' },
  99: { desc: 'Thunderstorm with heavy hail', icon: '⛈️' },
};

function getWeatherInfo(code: number) {
  return weatherDescriptions[code] || { desc: 'Unknown', icon: '🌡️' };
}

function getDayName(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { weekday: 'short' });
}

// --- Debounce helper ---
let nominatimLastCall = 0;
async function rateLimitedFetch(url: string): Promise<Response> {
  const now = Date.now();
  const wait = Math.max(0, 1100 - (now - nominatimLastCall));
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  nominatimLastCall = Date.now();
  return fetch(url);
}

// ============================================
// SERVICE
// ============================================

export const destinationService = {

  // --- Geocoding / Autocomplete (GeoDB Free Service) ---
  async searchCities(query: string): Promise<City[]> {
    if (!query || query.length < 2) return [];
    try {
      const url = `http://geodb-free-service.wirefreethought.com/v1/geo/cities?namePrefix=${encodeURIComponent(query)}&limit=5&offset=0&sort=-population`;
      const res = await rateLimitedFetch(url);
      if (!res.ok) return [];
      const data = await res.json();
      return (data.data || []).map((item: any) => ({
        name: item.city,
        country: item.country,
        state: item.region,
        lat: item.latitude,
        lon: item.longitude,
        displayName: `${item.city}, ${item.country}`,
      }));
    } catch (err) {
      console.error('GeoDB search error:', err);
      // Fallback to nominatim
      try {
        const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=5&addressdetails=1&featuretype=city`;
        const res = await fetch(url);
        const data = await res.json();
        return data.map((item: any) => ({
          name: item.address?.city || item.name || query,
          country: item.address?.country || '',
          lat: parseFloat(item.lat),
          lon: parseFloat(item.lon),
          displayName: item.display_name,
        }));
      } catch {
        return [];
      }
    }
  },

  // --- Resolve coordinates for a city name ---
  async resolveCoordinates(cityName: string): Promise<{ lat: number; lon: number; country: string; state: string } | null> {
    try {
      const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(cityName)}&format=json&limit=1&addressdetails=1`;
      const res = await rateLimitedFetch(url);
      if (!res.ok) return null;
      const data = await res.json();
      if (!data.length) return null;
      return {
        lat: parseFloat(data[0].lat),
        lon: parseFloat(data[0].lon),
        country: data[0].address?.country || '',
        state: data[0].address?.state || '',
      };
    } catch {
      return null;
    }
  },

  // --- Weather + 7-day Forecast (Open-Meteo, free, no key) ---
  async getWeather(lat: number, lon: number): Promise<WeatherData | null> {
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,visibility&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=7`;
      const res = await fetch(url);
      if (!res.ok) return null;
      const data = await res.json();
      const current = data.current;
      const daily = data.daily;
      const info = getWeatherInfo(current.weather_code);

      const forecast: ForecastDay[] = (daily?.time || []).map((date: string, i: number) => {
        const dayInfo = getWeatherInfo(daily.weather_code[i]);
        return {
          date,
          dayName: getDayName(date),
          tempMax: Math.round(daily.temperature_2m_max[i]),
          tempMin: Math.round(daily.temperature_2m_min[i]),
          weatherCode: daily.weather_code[i],
          icon: dayInfo.icon,
          description: dayInfo.desc,
        };
      });

      return {
        temperature: Math.round(current.temperature_2m),
        feelsLike: Math.round(current.apparent_temperature),
        humidity: current.relative_humidity_2m,
        windSpeed: Math.round(current.wind_speed_10m),
        visibility: current.visibility ? Math.round(current.visibility / 1000) : undefined,
        weatherCode: current.weather_code,
        description: info.desc,
        icon: info.icon,
        forecast,
      };
    } catch (err) {
      console.error('Weather fetch error:', err);
      return null;
    }
  },

  // --- Country Info (REST Countries, free, no key) ---
  async getCountryInfo(countryName: string): Promise<CountryInfo | null> {
    if (!countryName) return null;
    try {
      const url = `https://restcountries.com/v3.1/name/${encodeURIComponent(countryName)}?fullText=true`;
      const res = await fetch(url);
      if (!res.ok) {
        // Try partial match
        const url2 = `https://restcountries.com/v3.1/name/${encodeURIComponent(countryName)}`;
        const res2 = await fetch(url2);
        if (!res2.ok) return null;
        const data2 = await res2.json();
        if (!data2.length) return null;
        const c = data2[0];
        return {
          name: c.name?.common || countryName,
          capital: c.capital?.[0] || '',
          region: c.region || '',
          population: c.population || 0,
          flag: c.flag || '',
          timezones: c.timezones || [],
          currencies: Object.values(c.currencies || {}).map((cur: any) => cur.name).join(', '),
          languages: Object.values(c.languages || {}).join(', '),
        };
      }
      const data = await res.json();
      if (!data.length) return null;
      const c = data[0];
      return {
        name: c.name?.common || countryName,
        capital: c.capital?.[0] || '',
        region: c.region || '',
        population: c.population || 0,
        flag: c.flag || '',
        timezones: c.timezones || [],
        currencies: Object.values(c.currencies || {}).map((cur: any) => cur.name).join(', '),
        languages: Object.values(c.languages || {}).join(', '),
      };
    } catch {
      return null;
    }
  },

  // --- Attractions (OpenTripMap, optional key) ---
  async getAttractions(lat: number, lon: number, limit = 6): Promise<Attraction[]> {
    const apiKey = (import.meta as any).env?.VITE_OPENTRIPMAP_KEY;
    if (!apiKey) return []; // Graceful fallback — no key, no attractions
    try {
      const url = `https://api.opentripmap.com/0.1/en/places/radius?radius=10000&lon=${lon}&lat=${lat}&rate=3&limit=${limit}&apikey=${apiKey}`;
      const res = await fetch(url);
      if (!res.ok) return [];
      const data = await res.json();
      return (data.features || [])
        .map((f: any) => ({
          name: f.properties?.name || '',
          kinds: f.properties?.kinds || '',
          lat: f.geometry?.coordinates?.[1] || lat,
          lon: f.geometry?.coordinates?.[0] || lon,
          dist: f.properties?.dist,
          rate: f.properties?.rate,
        }))
        .filter((a: Attraction) => a.name && a.name.length > 1);
    } catch {
      return [];
    }
  },

  // --- News (GNews API, optional key) ---
  async getNews(location: string): Promise<NewsArticle[]> {
    const apiKey = (import.meta as any).env?.VITE_GNEWS_KEY;
    if (!apiKey) {
      // Fallback to mock data if no key is provided
      return [
        {
          title: `Discover the Hidden Gems of ${location}`,
          description: `A new travel guide highlights the lesser-known attractions and culinary delights in the heart of ${location}.`,
          url: "#",
          image: "https://images.unsplash.com/photo-1488646953014-85cb44e25828?q=80&w=200&auto=format&fit=crop",
          source: "Travel Weekly",
          publishedAt: new Date().toISOString()
        },
        {
          title: `Upcoming Cultural Festival in ${location}`,
          description: `Locals are preparing for the annual festival that brings together art, music, and traditional performances next month.`,
          url: "#",
          image: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?q=80&w=200&auto=format&fit=crop",
          source: "Global News",
          publishedAt: new Date().toISOString()
        }
      ];
    }
    try {
      const url = `https://gnews.io/api/v4/search?q=${encodeURIComponent(location + ' travel tourism')}&lang=en&max=3&apikey=${apiKey}`;
      const res = await fetch(url);
      if (!res.ok) return [];
      const data = await res.json();
      return (data.articles || []).map((a: any) => ({
        title: a.title,
        description: a.description,
        url: a.url,
        image: a.image,
        source: a.source?.name || "News Source",
        publishedAt: a.publishedAt
      }));
    } catch {
      return [];
    }
  },

  // --- AI Travel Insights (based on weather data) ---
  generateInsights(weather: WeatherData | null, destination: string): string[] {
    const insights: string[] = [];
    if (!weather) {
      insights.push(`Explore ${destination} at your own pace — weather data is being loaded.`);
      return insights;
    }

    const temp = weather.temperature;
    if (temp > 30) insights.push('☀️ It\'s quite hot — stay hydrated and prefer indoor activities during midday.');
    else if (temp > 20) insights.push('🌤️ Great weather for outdoor activities and sightseeing!');
    else if (temp > 10) insights.push('🧥 It\'s cool — bring a jacket for evening walks.');
    else insights.push('❄️ It\'s cold — dress in layers and enjoy cozy indoor experiences.');

    if (weather.humidity > 80) insights.push('💧 High humidity — lightweight, breathable clothing recommended.');
    if (weather.windSpeed > 20) insights.push('🌬️ Windy conditions — secure loose items during outdoor activities.');

    const rainy = weather.forecast.filter(d => [61, 63, 65, 80, 81, 82, 95].includes(d.weatherCode));
    if (rainy.length >= 3) insights.push(`🌧️ Rain expected on ${rainy.length} of the next 7 days — pack an umbrella.`);

    const bestDay = weather.forecast.reduce((best, day) =>
      day.weatherCode < best.weatherCode ? day : best
    , weather.forecast[0]);
    if (bestDay) insights.push(`✨ Best day for sightseeing: ${bestDay.dayName} (${bestDay.description}, ${bestDay.tempMax}°C)`);

    return insights;
  },

  // ============================================
  // SMART ACTIVITY GENERATOR
  // Generates destination-specific activities
  // based on mood, budget, and number of days.
  // No API required — template-based.
  // ============================================
  generateActivities(
    destination: string,
    mood: string,
    budget: string,
    numDays: number
  ): Activity[] {
    const dest = destination || 'your destination';
    const budgetMultiplier = getBudgetMultiplier(budget);

    const templates = moodActivityTemplates[mood] || moodActivityTemplates['explorer'];
    const activities: Activity[] = [];
    const timeSlots = ['8:00 AM', '10:30 AM', '1:00 PM', '3:30 PM', '6:00 PM', '8:30 PM'];

    for (let day = 0; day < numDays; day++) {
      // Pick 4-5 activities per day from templates
      const perDay = Math.min(5, templates.length);
      for (let i = 0; i < perDay; i++) {
        const tplIndex = (day * perDay + i) % templates.length;
        const tpl = templates[tplIndex];
        activities.push({
          time: timeSlots[i % timeSlots.length],
          title: tpl.title.replace('{dest}', dest),
          description: tpl.description.replace('{dest}', dest),
          duration: tpl.duration,
          type: tpl.type,
          price: Math.round(tpl.basePrice * budgetMultiplier),
          location: tpl.location.replace('{dest}', dest),
          rating: tpl.rating,
          bookable: true,
          coordinates: [0, 0], // Will be overridden if coords available
        });
      }
    }

    return activities;
  },
};

// --- Budget Multiplier ---
function getBudgetMultiplier(budget: string): number {
  const b = (budget || '').toLowerCase().trim();
  if (!b) return 1;
  if (b.includes('low') || b.includes('budget') || b.includes('cheap')) return 0.5;
  if (b.includes('high') || b.includes('luxury') || b.includes('premium')) return 2.5;
  // Try to parse as a number — scale relative to 5000 (medium baseline)
  const num = parseInt(b.replace(/[^0-9]/g, ''), 10);
  if (!isNaN(num) && num > 0) {
    if (num < 2000) return 0.4;
    if (num < 5000) return 0.7;
    if (num < 15000) return 1;
    if (num < 50000) return 1.8;
    return 2.5;
  }
  return 1;
}

// --- Mood Activity Templates ---
interface ActivityTemplate {
  title: string;
  description: string;
  duration: string;
  type: string;
  basePrice: number;
  location: string;
  rating: number;
}

const moodActivityTemplates: Record<string, ActivityTemplate[]> = {
  relaxing: [
    { title: 'Morning Yoga & Meditation', description: 'Start your day with a peaceful yoga session in {dest}', duration: '1 hour', type: 'wellness', basePrice: 800, location: '{dest} Wellness Center', rating: 4.7 },
    { title: 'Spa & Wellness Treatment', description: 'Rejuvenating spa experience with local techniques in {dest}', duration: '2 hours', type: 'wellness', basePrice: 3500, location: '{dest} Spa Resort', rating: 4.8 },
    { title: 'Scenic Nature Walk', description: 'Leisurely walk through the most scenic areas of {dest}', duration: '1.5 hours', type: 'leisure', basePrice: 400, location: '{dest} Nature Trail', rating: 4.5 },
    { title: 'Local Café Brunch', description: 'Relax with a gourmet brunch at a top-rated café in {dest}', duration: '1.5 hours', type: 'food', basePrice: 1200, location: '{dest} Café District', rating: 4.6 },
    { title: 'Sunset Viewing Experience', description: 'Watch a stunning sunset from the best viewpoint in {dest}', duration: '1 hour', type: 'leisure', basePrice: 300, location: '{dest} Viewpoint', rating: 4.9 },
    { title: 'Relaxing Boat Ride', description: 'Gentle cruise through the waterways near {dest}', duration: '2 hours', type: 'leisure', basePrice: 1500, location: '{dest} Waterfront', rating: 4.4 },
  ],
  adventurous: [
    { title: 'Guided Trekking Adventure', description: 'Challenging hike through the terrain near {dest}', duration: '5 hours', type: 'adventure', basePrice: 2500, location: '{dest} Hiking Trail', rating: 4.8 },
    { title: 'Water Sports Experience', description: 'High-adrenaline water sports at {dest}', duration: '3 hours', type: 'adventure', basePrice: 3200, location: '{dest} Water Sports Center', rating: 4.7 },
    { title: 'Rock Climbing & Rappelling', description: 'Scale natural rock formations near {dest} with pro guides', duration: '4 hours', type: 'adventure', basePrice: 2800, location: '{dest} Adventure Park', rating: 4.6 },
    { title: 'ATV / Off-Road Tour', description: 'Explore the rugged terrain around {dest} on an ATV', duration: '2 hours', type: 'adventure', basePrice: 2000, location: '{dest} Off-Road Trail', rating: 4.5 },
    { title: 'Night Adventure Tour', description: 'Explore {dest} after dark with a guided night adventure', duration: '2 hours', type: 'adventure', basePrice: 1500, location: '{dest} Night Trail', rating: 4.4 },
  ],
  social: [
    { title: 'Group City Walking Tour', description: 'Meet fellow travelers on a guided walk through {dest}', duration: '2.5 hours', type: 'social', basePrice: 800, location: '{dest} City Center', rating: 4.6 },
    { title: 'Community Lunch & Exchange', description: 'Share meals and stories with locals in {dest}', duration: '2 hours', type: 'social', basePrice: 1500, location: '{dest} Community Center', rating: 4.8 },
    { title: 'Evening Social Cruise', description: 'Meet fellow travelers on a sunset social cruise in {dest}', duration: '3 hours', type: 'social', basePrice: 2200, location: '{dest} Harbor', rating: 4.5 },
    { title: 'Local Dance / Music Class', description: 'Learn local dance or music with a group in {dest}', duration: '1.5 hours', type: 'social', basePrice: 1000, location: '{dest} Cultural Center', rating: 4.7 },
    { title: 'Pub Crawl & Nightlife', description: 'Guided tour of the best bars and nightlife in {dest}', duration: '3 hours', type: 'social', basePrice: 1200, location: '{dest} Nightlife District', rating: 4.3 },
  ],
  cultural: [
    { title: 'Heritage Walking Tour', description: 'Explore the historical landmarks and architecture of {dest}', duration: '3 hours', type: 'culture', basePrice: 1200, location: '{dest} Heritage Quarter', rating: 4.7 },
    { title: 'Museum & Gallery Visit', description: 'Discover art, history, and culture at top museums in {dest}', duration: '2.5 hours', type: 'culture', basePrice: 800, location: '{dest} Museum District', rating: 4.6 },
    { title: 'Traditional Art Workshop', description: 'Learn traditional art forms from local artisans in {dest}', duration: '2 hours', type: 'culture', basePrice: 1800, location: '{dest} Art Studio', rating: 4.8 },
    { title: 'Temple / Shrine Visit', description: 'Visit the most revered temples and shrines in {dest}', duration: '2 hours', type: 'culture', basePrice: 500, location: '{dest} Spiritual Quarter', rating: 4.5 },
    { title: 'Classical Performance Evening', description: 'Enjoy traditional music or dance performance in {dest}', duration: '2 hours', type: 'culture', basePrice: 1000, location: '{dest} Cultural Hall', rating: 4.7 },
  ],
  luxury: [
    { title: 'Private City Tour', description: 'Exclusive private tour of {dest} with a personal guide', duration: '4 hours', type: 'luxury', basePrice: 8000, location: '{dest} Premium Tours', rating: 4.9 },
    { title: 'Fine Dining Experience', description: 'Multi-course meal at the finest restaurant in {dest}', duration: '2.5 hours', type: 'luxury', basePrice: 6500, location: '{dest} Fine Dining', rating: 4.8 },
    { title: 'Premium Spa & Wellness', description: 'World-class spa treatment at a luxury resort in {dest}', duration: '3 hours', type: 'luxury', basePrice: 8500, location: '{dest} Luxury Spa', rating: 4.9 },
    { title: 'VIP Shopping Experience', description: 'Private appointments at high-end boutiques in {dest}', duration: '3 hours', type: 'luxury', basePrice: 2000, location: '{dest} Shopping District', rating: 4.5 },
    { title: 'Private Yacht / Cruise', description: 'Exclusive yacht experience with personal crew in {dest}', duration: '4 hours', type: 'luxury', basePrice: 15000, location: '{dest} Marina', rating: 4.9 },
  ],
  foodie: [
    { title: 'Street Food Walking Tour', description: 'Discover authentic street food with a local expert in {dest}', duration: '3 hours', type: 'food', basePrice: 1500, location: '{dest} Food Market', rating: 4.7 },
    { title: 'Local Cooking Class', description: 'Learn to cook regional dishes from a local chef in {dest}', duration: '3.5 hours', type: 'food', basePrice: 2800, location: '{dest} Cooking School', rating: 4.8 },
    { title: 'Market Tour & Tasting', description: 'Explore local markets and taste fresh produce in {dest}', duration: '2 hours', type: 'food', basePrice: 800, location: '{dest} Central Market', rating: 4.6 },
    { title: 'Traditional Dining Experience', description: 'Authentic local cuisine at a renowned restaurant in {dest}', duration: '2 hours', type: 'food', basePrice: 2200, location: '{dest} Restaurant Quarter', rating: 4.7 },
    { title: 'Dessert & Café Crawl', description: 'Sample the best local sweets and cafés in {dest}', duration: '2 hours', type: 'food', basePrice: 1000, location: '{dest} Café District', rating: 4.5 },
  ],
  explorer: [
    { title: 'Sunrise Viewpoint Hike', description: 'Early morning hike to catch sunrise over {dest}', duration: '3 hours', type: 'adventure', basePrice: 1200, location: '{dest} Summit Trail', rating: 4.8 },
    { title: 'Hidden Gems City Walk', description: 'Explore lesser-known spots and secret corners of {dest}', duration: '2.5 hours', type: 'culture', basePrice: 800, location: '{dest} Old Town', rating: 4.6 },
    { title: 'Local Market Exploration', description: 'Discover the vibrant local markets and artisans of {dest}', duration: '2 hours', type: 'local', basePrice: 500, location: '{dest} Market Area', rating: 4.5 },
    { title: 'Nature & Wildlife Discovery', description: 'Explore natural habitats and wildlife areas near {dest}', duration: '4 hours', type: 'nature', basePrice: 1800, location: '{dest} Nature Reserve', rating: 4.7 },
    { title: 'Night Market & Live Music', description: 'Experience the vibrant nightlife and local crafts of {dest}', duration: '3 hours', type: 'social', basePrice: 600, location: '{dest} Night Market', rating: 4.4 },
  ],
  local: [
    { title: 'Local Market Morning Tour', description: 'Experience the bustling morning market with local insights in {dest}', duration: '2 hours', type: 'local', basePrice: 400, location: '{dest} Morning Market', rating: 4.5 },
    { title: 'Traditional Craft Workshop', description: 'Learn traditional crafts from local artisans in {dest}', duration: '2.5 hours', type: 'local', basePrice: 800, location: '{dest} Craft Village', rating: 4.8 },
    { title: 'Home-Cooked Local Meal', description: 'Enjoy an authentic meal with a local family in {dest}', duration: '2 hours', type: 'local', basePrice: 650, location: '{dest} Local Home', rating: 4.9 },
    { title: 'Village & Community Walk', description: 'Walk through local neighborhoods and learn daily life in {dest}', duration: '2 hours', type: 'local', basePrice: 400, location: '{dest} Local Village', rating: 4.4 },
    { title: 'Local Festival / Gathering', description: 'Join a local community gathering or festival in {dest}', duration: '2 hours', type: 'local', basePrice: 300, location: '{dest} Community Ground', rating: 4.7 },
  ],
};
