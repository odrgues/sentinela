import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Cultivo, DetalheDaLavoura, PaginaDoHistorico } from '../features/lavoura/tipos'
import type { Painel } from '../features/painel/tipos'
import { servidor } from '../mocks/servidor'
import { chamarApi } from '../shared/api/cliente'
import { entrarNaDemonstracao } from '../shared/api/sessao'
import { hoje } from '../shared/formato/data'

const OPEN_METEO = 'https://api.open-meteo.com/v1/forecast'

const NOVA = {
  apelido: 'Roça do teste',
  culturaId: 3,
  dataPlantio: hoje(),
  latitude: -19.7,
  longitude: -47.9,
  cidade: 'Uberaba',
  uf: 'MG',
}

function previsaoDoPonto() {
  return http.get(OPEN_METEO, () =>
    HttpResponse.json({
      daily: {
        temperature_2m_min: Array(7).fill(20),
        temperature_2m_max: Array(7).fill(30),
        precipitation_sum: Array(7).fill(5),
        weather_code: Array(7).fill(61),
      },
    }),
  )
}

const abrirPainel = () => chamarApi<Painel>('painel')

// O MSW dos testes recusa pedido sem resposta combinada: se a demonstração chamasse a API, falharia.
describe('demonstração', () => {
  beforeEach(() => entrarNaDemonstracao())

  it('abre o painel com 12 lavouras, da mais grave para a mais leve', async () => {
    const { cultivos } = await abrirPainel()
    const niveis = cultivos.map(({ aviso }) => aviso.severidade)

    expect(niveis).toEqual([
      ...Array(3).fill('critico'),
      ...Array(6).fill('atencao'),
      ...Array(3).fill('info'),
    ])
  })

  it('toda lavoura abre com 7 dias de previsão e o "O que fazer" de cada aviso', async () => {
    const { cultivos } = await abrirPainel()
    for (const { id } of cultivos) {
      const lavoura = await chamarApi<DetalheDaLavoura>(`cultivos/${id}`)
      expect(lavoura.previsao).toHaveLength(7)
      expect(lavoura.previsao[0].data).toBe(hoje())
      expect(lavoura.alertas.every(({ oQueFazer }) => oQueFazer)).toBe(true)
    }
  })

  it('a lavoura nova entra no painel com a previsão do ponto', async () => {
    servidor.use(previsaoDoPonto())
    const { id } = await chamarApi<Cultivo>('cultivos', { metodo: 'POST', corpo: NOVA })

    const { cultivos } = await abrirPainel()
    expect(cultivos).toHaveLength(13)
    expect(cultivos.find((lavoura) => lavoura.id === id)?.aviso.severidade).toBe('info')
  })

  it('sem a Open-Meteo, salva a lavoura e avisa que falta a previsão', async () => {
    servidor.use(http.get(OPEN_METEO, () => HttpResponse.error()))
    const nova = await chamarApi<DetalheDaLavoura>('cultivos', { metodo: 'POST', corpo: NOVA })

    expect(nova.previsaoDisponivel).toBe(false)
    expect((await abrirPainel()).previsaoDisponivel).toBe(false)
  })

  it('recusa nome repetido, sem ligar para maiúsculas', async () => {
    await expect(
      chamarApi('cultivos', {
        metodo: 'POST',
        corpo: { ...NOVA, apelido: 'talhão soja norte' },
      }),
    ).rejects.toMatchObject({ status: 409 })
  })

  it('editar muda a lavoura, colher tira do painel e excluir apaga', async () => {
    await chamarApi('cultivos/1', { metodo: 'PATCH', corpo: { apelido: 'Outro nome' } })
    expect((await chamarApi<DetalheDaLavoura>('cultivos/1')).apelido).toBe('Outro nome')

    await chamarApi('cultivos/1', { metodo: 'PATCH', corpo: { status: 'colhido' } })
    await chamarApi('cultivos/2', { metodo: 'DELETE' })

    expect((await abrirPainel()).cultivos).toHaveLength(10)
    expect((await chamarApi<DetalheDaLavoura>('cultivos/1')).status).toBe('colhido')
    await expect(chamarApi('cultivos/2')).rejects.toMatchObject({ status: 404 })
  })

  it('filtra o histórico pelo nível', async () => {
    const criticos = await chamarApi<PaginaDoHistorico>('cultivos/1/alertas', {
      parametros: { severidade: 'critico' },
    })

    expect(criticos.itens.map(({ tipo }) => tipo)).toEqual(['calor'])
  })

  it('não finge que mandou e-mail nem que excluiu a conta', async () => {
    await expect(chamarApi('auth/esqueci-senha', { metodo: 'POST' })).rejects.toThrow(
      'nenhum e-mail é enviado',
    )
    await expect(chamarApi('usuario/me', { metodo: 'DELETE' })).rejects.toThrow(
      'não pode ser excluída',
    )
  })
})
