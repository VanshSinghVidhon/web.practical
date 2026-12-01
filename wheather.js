
const $ = id => document.getElementById(id);
const form = $('searchForm'), input = $('cityInput');
const weather = $('weather'), message = $('message');

const conditions = {
    0:['Clear sky','☀️'],1:['Mainly clear','🌤️'],2:['Partly cloudy','⛅'],
    3:['Overcast','☁️'],45:['Foggy','🌫️'],48:['Foggy','🌫️'],
    51:['Light drizzle','🌦️'],53:['Drizzle','🌦️'],55:['Heavy drizzle','🌧️'],
    61:['Light rain','🌧️'],63:['Rain','🌧️'],65:['Heavy rain','🌧️'],
    71:['Light snow','🌨️'],73:['Snow','❄️'],75:['Heavy snow','❄️'],
    80:['Rain showers','🌦️'],81:['Rain showers','🌧️'],82:['Heavy showers','⛈️'],
    95:['Thunderstorm','⛈️'],96:['Thunderstorm','⛈️'],99:['Heavy thunderstorm','⛈️']
};

function showMessage(text) {
    message.hidden = false;
    message.textContent = text;
    weather.hidden = true;
}

async function getJSON(url) {
    const response = await fetch(url);
    if (!response.ok) throw Error('Unable to get weather data.');
    return response.json();
}

async function searchCity(city) {
    if (!city.trim()) return showMessage('Please enter a city name.');
    showMessage('Searching weather...');

    try {
        const geo = await getJSON(
            `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`
        );

        if (!geo.results?.length) throw Error('City not found. Try another name.');

        const place = geo.results[0];
        await getWeather(place.latitude, place.longitude,
            `${place.name}, ${place.country}`);
    } catch (error) {
        showMessage(error.message || 'Something went wrong. Please try again.');
    }
}

async function getWeather(lat, lon, place) {
    showMessage('Loading weather...');

    try {
        const params = new URLSearchParams({
            latitude:lat, longitude:lon, timezone:'auto',
            current:'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,pressure_msl,is_day',
            daily:'weather_code,temperature_2m_max,temperature_2m_min',
            forecast_days:5
        });

        const data = await getJSON(
            `https://api.open-meteo.com/v1/forecast?${params}`
        );

        displayWeather(data, place);
    } catch {
        showMessage('Could not load weather. Check your internet connection.');
    }
}

function displayWeather(data, place) {
    const c = data.current, d = data.daily;
    const [description, icon] = conditions[c.weather_code] || ['Unknown','🌡️'];

    $('cityName').textContent = place;
    $('date').textContent = new Date().toLocaleDateString(undefined,{
        weekday:'long',day:'numeric',month:'long'
    });
    $('description').textContent = description;
    $('temperature').textContent = `${Math.round(c.temperature_2m)}°C`;
    $('feels').textContent = `Feels like ${Math.round(c.apparent_temperature)}°C`;
    $('icon').textContent = icon;
    $('humidity').textContent = `${c.relative_humidity_2m}%`;
    $('wind').textContent = `${c.wind_speed_10m} km/h`;
    $('pressure').textContent = `${Math.round(c.pressure_msl)} hPa`;

    $('forecast').innerHTML = d.time.map((date,i) => {
        const [desc,emoji] = conditions[d.weather_code[i]] || ['Unknown','🌡️'];
        const day = new Date(date+'T12:00:00').toLocaleDateString(undefined,{weekday:'short'});
        return `<div class="day">
            ${day}<span>${emoji}</span>
            <strong>${Math.round(d.temperature_2m_max[i])}°</strong>
            ${Math.round(d.temperature_2m_min[i])}°<br>
            ${desc}
        </div>`;
    }).join('');

    message.hidden = true;
    weather.hidden = false;
}

form.addEventListener('submit', e => {
    e.preventDefault();
    searchCity(input.value);
});

$('locationBtn').addEventListener('click', () => {
    if (!navigator.geolocation) return showMessage('Location is not supported by your browser.');

    showMessage('Getting your location...');
    navigator.geolocation.getCurrentPosition(
        pos => getWeather(pos.coords.latitude,pos.coords.longitude,'Your Location'),
        () => showMessage('Location access denied. Please allow location permission.')
    );
});

searchCity('Dehradun');
