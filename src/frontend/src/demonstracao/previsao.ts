import type { DiaPrevisto } from './tipos'

type RespostaDaOpenMeteo = {
  daily: {
    temperature_2m_min: (number | null)[]
    temperature_2m_max: (number | null)[]
    precipitation_sum: (number | null)[]
    weather_code: (number | null)[]
  }
}

const LIMITE_DE_ESPERA = 8_000

// A previsão de verdade do ponto, para a lavoura que a pessoa cadastra na demonstração. A
// Open-Meteo não pede chave. Se ela falhar, a lavoura fica sem previsão, como no backend.
export async function buscarPrevisao(latitude: number, longitude: number): Promise<DiaPrevisto[]> {
  const parametros = new URLSearchParams({
    latitude: latitude.toFixed(6),
    longitude: longitude.toFixed(6),
    daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code',
    timezone: 'America/Sao_Paulo',
    forecast_days: '7',
  })
  try {
    const resposta = await fetch(`https://api.open-meteo.com/v1/forecast?${parametros}`, {
      signal: AbortSignal.timeout(LIMITE_DE_ESPERA),
    })
    if (!resposta.ok) return []
    const { daily } = (await resposta.json()) as RespostaDaOpenMeteo
    return daily.temperature_2m_min.flatMap((minC, i) => {
      const maxC = daily.temperature_2m_max[i]
      if (minC === null || maxC === null) return []
      return {
        minC,
        maxC,
        chuvaMm: daily.precipitation_sum[i] ?? 0,
        codigo: daily.weather_code[i] ?? 3,
      }
    })
  } catch {
    return []
  }
}
