import { openWeatherService } from './openWeatherService'
import type { WeatherService } from './WeatherService'

export const weatherService: WeatherService = openWeatherService

export type { WeatherService }
