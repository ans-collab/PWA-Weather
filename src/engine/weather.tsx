import { Droplet, MapPinPen, Wind } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { WeatherClient } from "../clients/weatherClient";
import { ILocationData } from "./location.models";
import { getWeatherCondition, IWeatherData } from "./weather.models";

interface WeatherProps {
  location?: ILocationData;
  photographer?: string;
  description?: string;
  changeLocation?: () => void;
}

const isNightTime = (timestamp: string) => {
  const hour = Number(timestamp.slice(11, 13));
  return hour < 6 || hour >= 18;
};

const WeatherAnimation = ({
  weatherCode,
  isNight = false,
}: {
  weatherCode: number;
  isNight?: boolean;
}) => {
  const condition = getWeatherCondition(weatherCode, isNight);

  return (
    <div
      className={`w-full weather-animation ${condition.icon}`}
      role="img"
      aria-label={condition.name}
      style={{ borderRadius: 8, opacity: 0.7 }}
    >
      <span className="weather-animation__sun" />
      <span className="weather-animation__cloud" />
      <span className="weather-animation__precipitation" />
      <span className="weather-animation__lightning" />
      <span className="weather-animation__fog" />
    </div>
  );
};

const formatForecastDate = (date: string) => {
  const forecastDate = new Date(`${date}T12:00:00`);
  const month = String(forecastDate.getMonth() + 1).padStart(2, "0");
  const day = String(forecastDate.getDate()).padStart(2, "0");

  return `${month}/${day}`;
};

const ForecastDetails = ({
  rainChance,
  windSpeed,
  daily = false,
}: {
  rainChance: number;
  windSpeed: number | null | undefined;
  daily?: boolean;
}) => (
  <div className="mt-auto flex flex-col gap-1 self-start font-bold text-white lg:pt-1">
    <div className="flex items-center gap-1">
      <Droplet
        aria-hidden="true"
        className="size-4 shrink-0 fill-current text-cyan-300"
      />
      <span className="sr-only">Chance of rain </span>
      <span>{rainChance}%</span>
    </div>
    <div className="flex items-center gap-1">
      <Wind aria-hidden="true" className="size-4 shrink-0 text-cyan-300" />
      <span className="sr-only">Wind speed </span>
      {windSpeed == null ? (
        <>
          <span aria-hidden="true">—</span>
          <span className="sr-only">unavailable</span>
        </>
      ) : (
        <span>
          {daily && "Up to "}
          {windSpeed} mph
        </span>
      )}
    </div>
  </div>
);

const HorizontalScroll = ({ children }: { children: React.ReactNode }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  useEffect(() => {
    const scrollElement = scrollRef.current;
    if (!scrollElement) {
      return;
    }

    const updateScrollState = () => {
      setCanScrollLeft(scrollElement.scrollLeft > 0);
      setCanScrollRight(
        scrollElement.scrollLeft + scrollElement.clientWidth <
          scrollElement.scrollWidth - 1,
      );
    };

    updateScrollState();
    scrollElement.addEventListener("scroll", updateScrollState, {
      passive: true,
    });
    const resizeObserver = new ResizeObserver(updateScrollState);
    resizeObserver.observe(scrollElement);

    return () => {
      scrollElement.removeEventListener("scroll", updateScrollState);
      resizeObserver.disconnect();
    };
  }, []);

  return (
    <div className="relative">
      <div
        className="flex flex-row gap-2 overflow-x-auto overscroll-x-contain pb-3"
        ref={scrollRef}
      >
        {children}
      </div>
      {canScrollLeft && (
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-12 bg-gradient-to-r from-cyan-400/40 to-transparent" />
      )}
      {canScrollRight && (
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-12 bg-gradient-to-l from-cyan-400/40 to-transparent" />
      )}
    </div>
  );
};

export const Weather = ({
  location,
  photographer,
  description,
  changeLocation,
}: WeatherProps) => {
  const currentConditionsRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [weather, setWeather] = useState<IWeatherData | null>(null);
  const [weatherSummary, setWeatherSummary] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isChangeLocationDialogOpen, setIsChangeLocationDialogOpen] =
    useState(false);
  const textColor = "text-white";
  const locationBackgroundColor = "rgba(4, 4, 5, 0.47)";
  const panelBackgroundColor = "rgba(79, 102, 186, 0.47)";

  const latitude = location?.latitude;
  const longitude = location?.longitude;
  useEffect(() => {
    if (latitude == null || longitude == null) return;

    setError(null);
    const cacheKey = `weather:${latitude.toFixed(2)}:${longitude.toFixed(2)}`;
    const cachedWeather = localStorage.getItem(cacheKey);
    let hasCachedWeather = false;

    if (cachedWeather) {
      try {
        setWeather(JSON.parse(cachedWeather) as IWeatherData);
        hasCachedWeather = true;
        setLoading(false);
      } catch {
        localStorage.removeItem(cacheKey);
      }
    }

    const initialize = async () => {
      try {
        const weatherData = await WeatherClient.getWeather(
          longitude,
          latitude,
        );
        setWeather(weatherData);

        if (weatherData) {
          localStorage.setItem(cacheKey, JSON.stringify(weatherData));
        }

        setLoading(false);
      } catch (e: any) {
        console.error("Weather: Error fetching weather data", e);
        if (!hasCachedWeather) {
          setError(
            navigator.onLine
              ? "Weather is temporarily unavailable."
              : "You're offline and no cached weather is available.",
          );
        }
        setLoading(false);
      }
    };

    initialize();
  }, [latitude, longitude]);

  useEffect(() => {
    if (!weather) {
      return;
    }

    const abortController = new AbortController();
    const loadWeatherSummary = async () => {
      try {
        const summaryResponse = await fetch("/api/weather-summary", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(weather),
          signal: abortController.signal,
        });

        if (!summaryResponse.ok) {
          throw new Error(
            `Weather summary request failed (${summaryResponse.status})`,
          );
        }

        const summaryData: { summary?: unknown } = await summaryResponse.json();
        if (typeof summaryData.summary !== "string") {
          throw new Error("Weather summary response was invalid");
        }

        setWeatherSummary(summaryData.summary);
      } catch (summaryError) {
        if (!abortController.signal.aborted) {
          console.error(
            "Weather: Error fetching weather summary",
            summaryError,
          );
        }
      }
    };

    void loadWeatherSummary();

    return () => {
      abortController.abort();
    };
  }, [weather]);

  useEffect(() => {
    if (!loading) {
      currentConditionsRef.current?.scrollIntoView({
        block: "end",
        behavior: "smooth",
      });
    }
  }, [loading]);

  if (loading) {
    return (
      <div className="fixed inset-0 z-20 flex items-center justify-center">
        <div
          className="p-8 text-white bold rounded-lg"
          style={{ backgroundColor: panelBackgroundColor }}
        >
          <div
            className="flex items-center justify-center gap-5 rounded-lg p-8 text-blue-600"
            role="status"
            style={{ backgroundColor: "transparent" }}
          >
            <div
              className={`flex items-center justify-center gap-4 text-2xl text-left ${textColor} text-shadow-lg text-shadow-black font-bold`}
            >
              <div className="relative h-16 w-16 animate-[spin_4s_linear_infinite]">
                {[0, 45, 90, 135, 180, 225, 270, 315].map((rotation) => (
                  <div
                    className="absolute inset-0"
                    key={rotation}
                    style={{ transform: `rotate(${rotation}deg)` }}
                  >
                    <div className="mx-auto h-4 w-2 rounded-full bg-amber-400" />
                  </div>
                ))}
                <div className="absolute inset-0 m-auto h-10 w-10 rounded-full bg-amber-300 shadow-[0_0_0_5px_rgba(251,191,36,0.2)]" />
              </div>
              <span className="text-2xl font-bold">Loading weather...</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-x-hidden overflow-y-auto">
      {/* Change location dialog */}
      {isChangeLocationDialogOpen && (
        <div
          aria-labelledby="change-location-title"
          aria-modal="true"
          className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
        >
          <div className="w-full max-w-sm rounded-lg bg-white p-6 text-slate-900 shadow-2xl">
            <h2 className="text-xl font-bold" id="change-location-title">
              Change location?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Choose a new location to update your forecast.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                onClick={() => setIsChangeLocationDialogOpen(false)}
                type="button"
              >
                Cancel
              </button>
              <button
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700"
                onClick={() => {
                  setIsChangeLocationDialogOpen(false);
                  changeLocation?.();
                }}
                type="button"
              >
                Change location
              </button>
            </div>
          </div>
        </div>
      )}
      <div className="relative flex min-h-0 flex-1 flex-col items-start justify-start p-3 m:p-10">
        {/* Error display */}
        {error && (
          <div
            className="p-8 text-white bold rounded-2xl"
            style={{ backgroundColor: panelBackgroundColor }}
          >
            <div className="text-base">Weather is not available.</div>
            <div className="text-3xl">{error}</div>
            <button className="mt-4 underline" onClick={changeLocation}>Change location</button>
          </div>
        )}

        {!error && (
          <>
            <div className="grid h-[60vh] w-full mb-8">
              {/* Photgrapher and description display */}
              {photographer && (
                <div className="sticky text-lg top-2 z-10 col-start-1 row-start-1 ml-auto h-fit w-[90%] self-start rounded bg-black/60 p-3 text-right text-white">
                  <div className="mb-[5px] text-left text-xl">
                    "{description}"
                  </div>
                  <div>~ {photographer} from pexels.com</div>
                </div>
              )}

              {/* Location display */}
              {/* <div
                className={`col-start-1 row-start-1 flex h-full w-full flex-row items-center justify-center text-center text-xl ${textColor}`}
              >
                {location
                  ? `${location.address.city}, ${location.address.state}`
                  : "Location not available"}
                <button
                  aria-label="Change location"
                  className="cursor-pointer"
                  onClick={() => {
                    setIsChangeLocationDialogOpen(true);
                  }}
                  title="Change location"
                  type="button"
                >
                  <MapPinPen />
                </button>
              </div> */}
            </div>

            {/* Weather summary */}
            {weatherSummary && (
              <div
                className="flex min-h-[16vh] w-full items-center justify-start text-left p-6 mb-4 rounded-lg"
                style={{ backgroundColor: panelBackgroundColor }}
              >
                <div className="text-base leading-relaxed text-cyan-50 text-xl">
                  {weatherSummary}
                </div>
              </div>
            )}

            {/* Top panel */}
            <div
              className="z-10 mb-3 min-w-[240px] scroll-mb-3 rounded-lg p-6 font-bold"
              ref={currentConditionsRef}
              style={{ backgroundColor: panelBackgroundColor }}
            >
              <div
                className={`flex flex-row gap-3 text-xl text-left ${textColor} text-shadow-lg text-shadow-black`}
              >
                {location
                  ? `${location.address.city}, ${location.address.state}`
                  : "Location not available"}
                <button
                  aria-label="Change location"
                  className="cursor-pointer rounded-full bg-cyan-300/10 p-1 shadow-[0_0_8px_3px_rgba(34,211,238,0.45)]"
                  style={{ color: "cyan" }}
                  onClick={() => {
                    setIsChangeLocationDialogOpen(true);
                  }}
                  title="Change location"
                  type="button"
                >
                  <MapPinPen />
                </button>
              </div>

              {weather ? (
                <div className="mt-5 text-start text-white">
                  <div className="flex flex-row gap-3 items-center">
                    <div className="text-6xl text-shadow-lg text-shadow-black font-bold">
                      {weather.current.temperature_2m}&deg;F
                    </div>
                    <div className="text-lg text-shadow-lg text-shadow-black">
                      Feels like {weather.current.apparent_temperature}&deg;F
                    </div>
                  </div>
                  <div
                    className={`bold ${textColor} text-shadow-lg text-shadow-black font-bold`}
                  >
                    <div className="my-4 flex items-center justify-between gap-5">
                      <WeatherAnimation
                        weatherCode={weather.current.weather_code}
                        isNight={isNightTime(weather.current.time)}
                      />
                      <span className="text-2xl">
                        {
                          getWeatherCondition(
                            weather.current.weather_code,
                            isNightTime(weather.current.time),
                          ).name
                        }
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-5 text-2xl">Weather data unavailable</div>
              )}
            </div>

            {/* Today's Forecast panel */}
            {weather && (
              <div
                className={`p-6 bold rounded-lg mt-2 w-full`}
                style={{ backgroundColor: panelBackgroundColor }}
              >
                <div
                  className={`mb-3 text-lg md:text-xl ${textColor} text-shadow-lg text-shadow-black font-bold`}
                >
                  Hourly Forecast
                </div>
                <HorizontalScroll>
                  {weather.hourly.time.slice(0, 24).map((date, index) => (
                    <div
                      className="flex flex-col shrink-0 items-center gap-1 rounded-xl bg-black/60 p-2 text-left lg:items-start lg:gap-0 w-[150px]"
                      key={date}
                    >
                      <div className="flex flex-row justify-beween gap-2">
                        <div className={`font-bold ${textColor}`}>
                          {new Date(date).toLocaleTimeString("en-US", {
                            hour: "numeric",
                          })}
                        </div>
                      </div>
                      <div className="w-full justify-self-center lg:mx-auto">
                        <WeatherAnimation
                          weatherCode={weather.hourly.weather_code[index]}
                          isNight={isNightTime(date)}
                        />
                      </div>
                      <div className={`font-bold ${textColor} lg:mt-1`}>
                        {
                          getWeatherCondition(
                            weather.hourly.weather_code[index],
                            isNightTime(date),
                          ).name
                        }
                      </div>
                      <div className={`self-stretch text-center font-bold ${textColor} lg:mt-1`}>
                        {weather.hourly.temperature_2m[index]}&deg;F
                      </div>
                      <ForecastDetails
                        rainChance={weather.hourly.precipitation_probability[index]}
                        windSpeed={weather.hourly.wind_speed_10m?.[index]}
                      />
                    </div>
                  ))}
                </HorizontalScroll>
              </div>
            )}

            {/* 7 Day Forecast panel */}
            {weather && (
              <div
                className={`p-6 bold rounded-lg mt-5 w-full`}
                style={{ backgroundColor: panelBackgroundColor }}
              >
                <div
                  className={`mb-3 text-lg md:text-xl ${textColor} text-shadow-lg text-shadow-black font-bold`}
                >
                  7 Day Forecast
                </div>
                <HorizontalScroll>
                  {weather.daily.time.slice(0, 7).map((date, index) => (
                    <div
                      className="flex flex-col shrink-0 items-center gap-1 rounded-xl bg-black/60 p-2 text-left lg:items-start lg:gap-0 w-[150px]"
                      key={date}
                    >
                      <div className="flex flex-row justify-beween gap-2">
                        <div className={`font-bold ${textColor}`}>
                          {new Date(`${date}T12:00:00`).toLocaleDateString(
                            undefined,
                            { weekday: "short" },
                          )}
                        </div>
                        <div className={`text-xs ${textColor}`}>
                          {formatForecastDate(date)}
                        </div>
                      </div>
                      <div className="w-full justify-self-center lg:mx-auto">
                        <WeatherAnimation
                          weatherCode={weather.daily.weather_code[index]}
                        />
                      </div>
                      <div className={`font-bold ${textColor} lg:mt-1`}>
                        {
                          getWeatherCondition(weather.daily.weather_code[index])
                            .name
                        }
                      </div>
                      <div className={`self-stretch text-center font-bold ${textColor} lg:mt-1`}>
                        {weather.daily.temperature_2m_max[index]}&deg; /{" "}
                        {weather.daily.temperature_2m_min[index]}&deg;F
                      </div>
                      <ForecastDetails
                        rainChance={weather.daily.precipitation_probability_max[index]}
                        windSpeed={weather.daily.wind_speed_10m_max?.[index]}
                        daily
                      />
                    </div>
                  ))}
                </HorizontalScroll>
              </div>
            )}
          </>
        )}
      </div>

      <div className="flex w-full shrink-0 flex-row justify-center text-base">
        <div className="rounded bg-black/60 px-2 py-1 text-sm text-white m-1">
          Weather provided by Open-Meteo
        </div>
      </div>
    </div>
  );
};
