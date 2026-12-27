import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { ThemeProvider } from 'styled-components'
import { describe, expect, it, vi } from 'vitest'
import { servidor } from '../../../../mocks/servidor'
import { tema } from '../../../../styles/tema'
import { BuscaDeEndereco } from './BuscaDeEndereco'

const ENDERECO_DA_BUSCA = 'https://geocoding-api.open-meteo.com/v1/search'

const uberlandia = {
  id: 3445831,
  name: 'Uberlândia',
  latitude: -18.91861,
  longitude: -48.27722,
  feature_code: 'PPL',
  admin1: 'Minas Gerais',
  admin2: 'Uberlândia',
}
const aeroporto = {
  ...uberlandia,
  id: 6300682,
  name: 'Aeroporto de Uberlândia',
  feature_code: 'AIRP',
}

function renderizarBusca() {
  const aoEscolher = vi.fn()
  render(
    <ThemeProvider theme={tema}>
      <BuscaDeEndereco aoEscolher={aoEscolher} />
    </ThemeProvider>,
  )
  return aoEscolher
}

describe('BuscaDeEndereco', () => {
  it('sugere só cidades do Brasil e leva o mapa até a escolhida', async () => {
    let pais: string | null = null
    servidor.use(
      http.get(ENDERECO_DA_BUSCA, ({ request }) => {
        pais = new URL(request.url).searchParams.get('countryCode')
        return HttpResponse.json({ results: [uberlandia, aeroporto] })
      }),
    )
    const aoEscolher = renderizarBusca()

    await userEvent.type(screen.getByLabelText('Buscar cidade'), 'uberl')
    const sugestao = await screen.findByRole('button', { name: 'Uberlândia, Minas Gerais' })

    expect(pais).toBe('BR')
    expect(screen.getAllByRole('button')).toHaveLength(1)
    await userEvent.click(sugestao)
    expect(aoEscolher).toHaveBeenCalledWith({ latitude: -18.91861, longitude: -48.27722 })
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('fica sem sugestões quando nada é encontrado', async () => {
    const respondeu = vi.fn()
    servidor.use(
      http.get(ENDERECO_DA_BUSCA, () => {
        respondeu()
        return HttpResponse.json({ generationtime_ms: 0.4 })
      }),
    )
    renderizarBusca()

    await userEvent.type(screen.getByLabelText('Buscar cidade'), 'xqzw')

    await vi.waitFor(() => expect(respondeu).toHaveBeenCalled())
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
