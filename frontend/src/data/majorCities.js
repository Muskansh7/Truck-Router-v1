// Major US Cities for instant autocomplete
// Prioritized by metro population and trucking relevance
export const MAJOR_CITIES = [
  // Tier 1: Major metros (population > 5M) - highest priority
  { name: 'New York, NY', lat: 40.7128, lon: -74.0060, state: 'NY', tier: 1 },
  { name: 'Los Angeles, CA', lat: 34.0522, lon: -118.2437, state: 'CA', tier: 1 },
  { name: 'Chicago, IL', lat: 41.8781, lon: -87.6298, state: 'IL', tier: 1 },
  { name: 'Houston, TX', lat: 29.7604, lon: -95.3698, state: 'TX', tier: 1 },
  { name: 'Phoenix, AZ', lat: 33.4484, lon: -112.0740, state: 'AZ', tier: 1 },
  { name: 'Philadelphia, PA', lat: 39.9526, lon: -75.1652, state: 'PA', tier: 1 },
  { name: 'San Antonio, TX', lat: 29.4241, lon: -98.4936, state: 'TX', tier: 1 },
  { name: 'San Diego, CA', lat: 32.7157, lon: -117.1611, state: 'CA', tier: 1 },
  { name: 'Dallas, TX', lat: 32.7767, lon: -96.7970, state: 'TX', tier: 1 },
  { name: 'San Jose, CA', lat: 37.3382, lon: -121.8863, state: 'CA', tier: 1 },

  // Tier 2: Large metros (2-5M) - high priority
  { name: 'Austin, TX', lat: 30.2672, lon: -97.7431, state: 'TX', tier: 2 },
  { name: 'Jacksonville, FL', lat: 30.3322, lon: -81.6557, state: 'FL', tier: 2 },
  { name: 'Fort Worth, TX', lat: 32.7555, lon: -97.3308, state: 'TX', tier: 2 },
  { name: 'Columbus, OH', lat: 39.9612, lon: -82.9988, state: 'OH', tier: 2 },
  { name: 'Charlotte, NC', lat: 35.2271, lon: -80.8431, state: 'NC', tier: 2 },
  { name: 'San Francisco, CA', lat: 37.7749, lon: -122.4194, state: 'CA', tier: 2 },
  { name: 'Indianapolis, IN', lat: 39.7684, lon: -86.1581, state: 'IN', tier: 2 },
  { name: 'Seattle, WA', lat: 47.6062, lon: -122.3321, state: 'WA', tier: 2 },
  { name: 'Denver, CO', lat: 39.7392, lon: -104.9903, state: 'CO', tier: 2 },
  { name: 'Washington, DC', lat: 38.9072, lon: -77.0369, state: 'DC', tier: 2 },
  { name: 'Boston, MA', lat: 42.3601, lon: -71.0589, state: 'MA', tier: 2 },
  { name: 'El Paso, TX', lat: 31.7619, lon: -106.4850, state: 'TX', tier: 2 },
  { name: 'Nashville, TN', lat: 36.1627, lon: -86.7816, state: 'TN', tier: 2 },
  { name: 'Detroit, MI', lat: 42.3314, lon: -83.0458, state: 'MI', tier: 2 },
  { name: 'Oklahoma City, OK', lat: 35.4676, lon: -97.5164, state: 'OK', tier: 2 },
  { name: 'Portland, OR', lat: 45.5152, lon: -122.6784, state: 'OR', tier: 2 },
  { name: 'Las Vegas, NV', lat: 36.1699, lon: -115.1398, state: 'NV', tier: 2 },
  { name: 'Memphis, TN', lat: 35.1495, lon: -90.0490, state: 'TN', tier: 2 },
  { name: 'Louisville, KY', lat: 38.2527, lon: -85.7585, state: 'KY', tier: 2 },
  { name: 'Baltimore, MD', lat: 39.2904, lon: -76.6122, state: 'MD', tier: 2 },

  // Tier 3: Medium metros (1-2M) - trucking hubs
  { name: 'Milwaukee, WI', lat: 43.0389, lon: -87.9065, state: 'WI', tier: 3 },
  { name: 'Albuquerque, NM', lat: 35.0844, lon: -106.6504, state: 'NM', tier: 3 },
  { name: 'Tucson, AZ', lat: 32.2226, lon: -110.9747, state: 'AZ', tier: 3 },
  { name: 'Fresno, CA', lat: 36.7378, lon: -119.7871, state: 'CA', tier: 3 },
  { name: 'Sacramento, CA', lat: 38.5816, lon: -121.4944, state: 'CA', tier: 3 },
  { name: 'Mesa, AZ', lat: 33.4152, lon: -111.8315, state: 'AZ', tier: 3 },
  { name: 'Kansas City, MO', lat: 39.0997, lon: -94.5786, state: 'MO', tier: 3 },
  { name: 'Atlanta, GA', lat: 33.7490, lon: -84.3880, state: 'GA', tier: 3 },
  { name: 'Long Beach, CA', lat: 33.7701, lon: -118.1937, state: 'CA', tier: 3 },
  { name: 'Colorado Springs, CO', lat: 38.8339, lon: -104.8214, state: 'CO', tier: 3 },
  { name: 'Raleigh, NC', lat: 35.7796, lon: -78.6382, state: 'NC', tier: 3 },
  { name: 'Miami, FL', lat: 25.7617, lon: -80.1918, state: 'FL', tier: 3 },
  { name: 'Virginia Beach, VA', lat: 36.8529, lon: -75.9780, state: 'VA', tier: 3 },
  { name: 'Omaha, NE', lat: 41.2565, lon: -95.9345, state: 'NE', tier: 3 },
  { name: 'Oakland, CA', lat: 37.8044, lon: -122.2712, state: 'CA', tier: 3 },
  { name: 'Minneapolis, MN', lat: 44.9778, lon: -93.2650, state: 'MN', tier: 3 },
  { name: 'Tulsa, OK', lat: 36.1540, lon: -95.9928, state: 'OK', tier: 3 },
  { name: 'Arlington, TX', lat: 32.7357, lon: -97.1081, state: 'TX', tier: 3 },
  { name: 'Tampa, FL', lat: 27.9506, lon: -82.4572, state: 'FL', tier: 3 },
  { name: 'New Orleans, LA', lat: 29.9511, lon: -90.0715, state: 'LA', tier: 3 },
  { name: 'Wichita, KS', lat: 37.6872, lon: -97.3301, state: 'KS', tier: 3 },

  // Tier 4: Key trucking/logistics hubs
  { name: 'Cleveland, OH', lat: 41.4993, lon: -81.6944, state: 'OH', tier: 4 },
  { name: 'St. Louis, MO', lat: 38.6270, lon: -90.1994, state: 'MO', tier: 4 },
  { name: 'Cincinnati, OH', lat: 39.1031, lon: -84.5120, state: 'OH', tier: 4 },
  { name: 'Pittsburgh, PA', lat: 40.4406, lon: -79.9959, state: 'PA', tier: 4 },
  { name: 'Salt Lake City, UT', lat: 40.7608, lon: -111.8910, state: 'UT', tier: 4 },
  { name: 'Orlando, FL', lat: 28.5383, lon: -81.3792, state: 'FL', tier: 4 },
  { name: 'San Juan, PR', lat: 18.4655, lon: -66.1057, state: 'PR', tier: 4 },
  { name: 'Hartford, CT', lat: 41.7658, lon: -72.6734, state: 'CT', tier: 4 },
  { name: 'Richmond, VA', lat: 37.5407, lon: -77.4360, state: 'VA', tier: 4 },
  { name: 'Rochester, NY', lat: 43.1566, lon: -77.6088, state: 'NY', tier: 4 },
  { name: 'Buffalo, NY', lat: 42.8864, lon: -78.8784, state: 'NY', tier: 4 },
  { name: 'Providence, RI', lat: 41.8240, lon: -71.4128, state: 'RI', tier: 4 },
  { name: 'Des Moines, IA', lat: 41.5868, lon: -93.6250, state: 'IA', tier: 4 },
  { name: 'Albany, NY', lat: 42.6526, lon: -73.7562, state: 'NY', tier: 4 },
  { name: 'Syracuse, NY', lat: 43.0481, lon: -76.1474, state: 'NY', tier: 4 },
  { name: 'Dayton, OH', lat: 39.7589, lon: -84.1916, state: 'OH', tier: 4 },
  { name: 'Akron, OH', lat: 41.0814, lon: -81.5190, state: 'OH', tier: 4 },
  { name: 'Toledo, OH', lat: 41.6528, lon: -83.5379, state: 'OH', tier: 4 },
  { name: 'Youngstown, OH', lat: 41.0998, lon: -80.6495, state: 'OH', tier: 4 },
  { name: 'Canton, OH', lat: 40.7989, lon: -81.3784, state: 'OH', tier: 4 },

  // Additional trucking corridors
  { name: 'Laredo, TX', lat: 27.5306, lon: -99.4803, state: 'TX', tier: 3 },
  { name: 'El Paso, TX', lat: 31.7619, lon: -106.4850, state: 'TX', tier: 3 },
  { name: 'Brownsville, TX', lat: 25.9018, lon: -97.4975, state: 'TX', tier: 4 },
  { name: 'McAllen, TX', lat: 26.2034, lon: -98.2300, state: 'TX', tier: 4 },
  { name: 'Corpus Christi, TX', lat: 27.8006, lon: -97.3964, state: 'TX', tier: 4 },
  { name: 'Amarillo, TX', lat: 35.2211, lon: -101.8313, state: 'TX', tier: 4 },
  { name: 'Lubbock, TX', lat: 33.5779, lon: -101.8552, state: 'TX', tier: 4 },
  { name: 'Odessa, TX', lat: 31.8457, lon: -102.3676, state: 'TX', tier: 4 },
  { name: 'Midland, TX', lat: 31.9974, lon: -102.0779, state: 'TX', tier: 4 },
  { name: 'Abilene, TX', lat: 32.4487, lon: -99.7331, state: 'TX', tier: 4 },
  { name: 'Beaumont, TX', lat: 30.0802, lon: -94.1266, state: 'TX', tier: 4 },
  { name: 'Tyler, TX', lat: 32.3513, lon: -95.3011, state: 'TX', tier: 4 },
  { name: 'Waco, TX', lat: 31.5493, lon: -97.1467, state: 'TX', tier: 4 },
  { name: 'College Station, TX', lat: 30.6280, lon: -96.3344, state: 'TX', tier: 4 },
  { name: 'Bryan, TX', lat: 30.6744, lon: -96.3700, state: 'TX', tier: 4 },
  { name: 'Killeen, TX', lat: 31.1171, lon: -97.7278, state: 'TX', tier: 4 },
  { name: 'Temple, TX', lat: 31.0982, lon: -97.3428, state: 'TX', tier: 4 },
  { name: 'San Angelo, TX', lat: 31.4638, lon: -100.4370, state: 'TX', tier: 4 },
  { name: 'Victoria, TX', lat: 28.8053, lon: -97.0036, state: 'TX', tier: 4 },
  { name: 'Eagle Pass, TX', lat: 28.7091, lon: -100.4995, state: 'TX', tier: 4 },
  { name: 'Del Rio, TX', lat: 29.3627, lon: -100.8969, state: 'TX', tier: 4 },
];

// Convert to autocomplete format
export function getLocalCities(query) {
  const q = query.toLowerCase().trim();
  if (q.length < 1) return [];

  return MAJOR_CITIES
    .filter(city => city.name.toLowerCase().includes(q))
    .sort((a, b) => {
      // Prioritize by tier first
      if (a.tier !== b.tier) return a.tier - b.tier;
      // Then by name match position (starts with query first)
      const aStarts = a.name.toLowerCase().startsWith(q);
      const bStarts = b.name.toLowerCase().startsWith(q);
      if (aStarts !== bStarts) return aStarts ? -1 : 1;
      // Then by name length (shorter = more specific)
      return a.name.length - b.name.length;
    })
    .slice(0, 8)
    .map(city => ({
      display_name: city.name,
      latitude: city.lat,
      longitude: city.lon,
      source: 'local',
      tier: city.tier,
    }));
}