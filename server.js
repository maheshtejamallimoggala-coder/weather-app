"use strict";

const http = require("node:http");

const HOST = "127.0.0.1";
const PORT = Number(process.env.API_PORT || 3001);
const REQUEST_TIMEOUT_MS = 12000;
const OPEN_METEO_ENDPOINT = "https://api.open-meteo.com/v1/forecast";
const MET_NO_ENDPOINT =
  "https://api.met.no/weatherapi/locationforecast/2.0/compact";

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy": "geolocation=(self)",
  });
  response.end(JSON.stringify(payload));
}

async function fetchJson(url) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`Weather provider returned status ${response.status}.`);
  }
  return response.json();
}

async function getWeather(latitude, longitude) {
  const openMeteoParams = new URLSearchParams({
    latitude: latitude.toFixed(4),
    longitude: longitude.toFixed(4),
    current: [
      "temperature_2m",
      "relative_humidity_2m",
      "apparent_temperature",
      "wind_speed_10m",
      "wind_direction_10m",
      "weather_code",
      "surface_pressure",
      "is_day",
    ].join(","),
    daily: ["weather_code", "temperature_2m_max", "temperature_2m_min"].join(
      ",",
    ),
    timezone: "auto",
    forecast_days: 6,
  });

  try {
    const data = await fetchJson(
      `${OPEN_METEO_ENDPOINT}?${openMeteoParams.toString()}`,
    );
    if (!data.current || !data.daily) {
      throw new Error("Open-Meteo returned incomplete weather data.");
    }
    return { source: "open-meteo", data };
  } catch (primaryError) {
    const metNoParams = new URLSearchParams({
      lat: latitude.toFixed(4),
      lon: longitude.toFixed(4),
    });

    try {
      const data = await fetchJson(
        `${MET_NO_ENDPOINT}?${metNoParams.toString()}`,
      );
      if (!Array.isArray(data?.properties?.timeseries)) {
        throw new Error("MET Norway returned incomplete weather data.");
      }
      return { source: "backup", data };
    } catch (fallbackError) {
      console.error("Both weather providers failed.", {
        primaryError,
        fallbackError,
      });
      throw new Error(
        "Live weather is temporarily unavailable from both weather services.",
      );
    }
  }
}

const server = http.createServer(async (request, response) => {
  const requestUrl = new URL(request.url, `http://${request.headers.host}`);

  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    sendJson(response, 405, { error: "Method not allowed." });
    return;
  }

  if (requestUrl.pathname !== "/api/weather") {
    sendJson(response, 404, { error: "Not found." });
    return;
  }

  const latitudeValue = requestUrl.searchParams.get("latitude");
  const longitudeValue = requestUrl.searchParams.get("longitude");
  const latitude = Number(latitudeValue);
  const longitude = Number(longitudeValue);
  if (
    latitudeValue === null ||
    longitudeValue === null ||
    !latitudeValue.trim() ||
    !longitudeValue.trim() ||
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90 ||
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180
  ) {
    sendJson(response, 400, {
      error: "Provide valid latitude and longitude coordinates.",
    });
    return;
  }

  try {
    sendJson(response, 200, await getWeather(latitude, longitude));
  } catch (error) {
    sendJson(response, 503, { error: error.message });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`SkyCast weather API listening at http://${HOST}:${PORT}`);
});

server.on("error", (error) => {
  console.error("Could not start the SkyCast weather API.", error);
  process.exitCode = 1;
});
