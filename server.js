const express = require('express');
const axios = require('axios');
const path = require('path');
const app = express();
const PORT = process.env.PORT || 3000;

// View Engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Static Files
app.use(express.static(path.join(__dirname, 'public')));

// Middleware to parse body
app.use(express.urlencoded({ extended: true }));

// Helper function for Weather Codes (WMO)
const getWeatherInfo = (code) => {
    const codes = {
        0: { label: "Clear Sky", icon: "☀️" },
        1: { label: "Mainly Clear", icon: "🌤️" },
        2: { label: "Partly Cloudy", icon: "⛅" },
        3: { label: "Overcast", icon: "☁️" },
        45: { label: "Fog", icon: "🌫️" },
        48: { label: "Depositing Rime Fog", icon: "🌫️" },
        51: { label: "Light Drizzle", icon: "🌦️" },
        53: { label: "Moderate Drizzle", icon: "🌦️" },
        55: { label: "Dense Drizzle", icon: "🌧️" },
        61: { label: "Slight Rain", icon: "🌧️" },
        63: { label: "Moderate Rain", icon: "🌧️" },
        65: { label: "Heavy Rain", icon: "⛈️" },
        71: { label: "Slight Snow", icon: "🌨️" },
        73: { label: "Moderate Snow", icon: "🌨️" },
        75: { label: "Heavy Snow", icon: "❄️" },
        95: { label: "Thunderstorm", icon: "⚡" },
        96: { label: "Thunderstorm + Hail", icon: "⛈️" },
        99: { label: "Heavy Thunderstorm", icon: "⛈️" },
    };
    return codes[code] || { label: "Unknown", icon: "❓" };
};

// Routes

// Home Page
app.get('/', (req, res) => {
    res.render('index', {
        weather: null,
        error: null,
        title: "SkyCast | Premium Weather Forecast"
    });
});

// Search Route (Redirects to readable URL for SEO)
app.post('/search', (req, res) => {
    const city = req.body.city;
    if (!city) return res.redirect('/');
    res.redirect(`/weather/${encodeURIComponent(city)}`);
});

// Weather Result Page (SSR)
app.get('/weather/:city', async (req, res) => {
    const cityQuery = req.params.city;

    try {
        // 1. Geocoding
        // NOTE: Open-Meteo is a free API that does NOT require an API Key.
        // That is why you do not see an API key file in this project.
        const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityQuery)}&count=1&language=en&format=json`;
        const geoRes = await axios.get(geoUrl);

        if (!geoRes.data.results || geoRes.data.results.length === 0) {
            return res.render('index', {
                weather: null,
                error: `Could not find location: "${cityQuery}". Please try again.`,
                title: "Location Not Found - SkyCast"
            });
        }

        const location = geoRes.data.results[0];
        const { latitude, longitude, name, country } = location;

        // 2. Weather Data
        const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset&timezone=auto`;
        const weatherRes = await axios.get(weatherUrl);
        const weatherData = weatherRes.data;

        // Prepare data for view
        const viewModel = {
            city: name,
            country: country,
            current: {
                ...weatherData.current,
                info: getWeatherInfo(weatherData.current.weather_code)
            },
            daily: weatherData.daily.time.map((t, i) => ({
                date: t,
                max: weatherData.daily.temperature_2m_max[i],
                min: weatherData.daily.temperature_2m_min[i],
                code: weatherData.daily.weather_code[i],
                info: getWeatherInfo(weatherData.daily.weather_code[i])
            })).slice(1) // Skip today
        };

        res.render('weather', {
            weather: viewModel,
            error: null,
            title: `Weather in ${name}, ${country} - SkyCast Forecast`
        });

    } catch (err) {
        console.error(err);
        res.render('index', {
            weather: null,
            error: "An error occurred while fetching weather data.",
            title: "Error - SkyCast"
        });
    }
});

// Static Pages
app.get('/about', (req, res) => {
    res.render('about', { title: "About Us - SkyCast" });
});

app.get('/contact', (req, res) => {
    res.render('contact', { title: "Contact Us - SkyCast" });
});

app.get('/privacy', (req, res) => {
    res.render('privacy', { title: "Privacy Policy - SkyCast" });
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
