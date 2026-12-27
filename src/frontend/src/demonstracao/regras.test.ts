import { describe, expect, it } from 'vitest'
import catalogo from './dados/catalogo.json'
import lavouras from './dados/lavouras.json'
import { avisoCurto, classificar, descricaoDoCiclo } from './regras'
import type { CulturaDoCatalogo } from './tipos'

const culturas = catalogo.culturas as CulturaDoCatalogo[]
const HOJE = '2026-10-29' // quinta

// O que o backend gravou para estas mesmas previsões (database/seeds/05_conta_demonstracao.sql).
const DO_BACKEND: Record<string, string[]> = {
  'Talhão Soja Norte': [
    'Semana de calor forte: máximas de 35,7 °C em média, acima do limite de 35 °C para soja. O pico é de 37 °C no sábado (31/10).',
    'Pouca chuva: só 12 mm previstos na semana. O mínimo para soja é 26,5 mm.',
  ],
  'Milharal da Divisa': [
    'Semana mais fria que o ideal para milho: média de 23,4 °C, abaixo de 24 °C.',
    'Chuva demais: 88 mm previstos na semana. O máximo para milho é 47,1 mm.',
  ],
  'Fazenda Cerrado 2': ['Tudo certo esta semana: chuva e temperatura dentro do ideal para soja.'],
  'Algodão do Oeste': [
    'Pouca chuva: só 6 mm previstos na semana. O mínimo para algodão é 27,2 mm.',
  ],
  'Feijão da Serra': [
    'Frio de 8 °C na sexta (30/10), abaixo do limite de 12 °C para feijão.',
    'Frio de 9 °C no sábado (31/10), abaixo do limite de 12 °C para feijão.',
    'Semana mais fria que o ideal para feijão: média de 15,2 °C, abaixo de 18 °C.',
  ],
  'Trigal de Passo Fundo': [
    'Frio de 3 °C no sábado (31/10). Risco de geada para trigo, que sofre abaixo de 5 °C.',
    'Frio de 4 °C no domingo (01/11). Risco de geada para trigo, que sofre abaixo de 5 °C.',
    'Semana mais fria que o ideal para trigo: média de 13,3 °C, abaixo de 15 °C.',
    'Chuva demais: 22 mm previstos na semana. O máximo para trigo é 21,6 mm.',
  ],
  'Café do Cerrado Mineiro': [
    'Tudo certo esta semana: chuva e temperatura dentro do ideal para café.',
  ],
  'Canavial Ribeirão': [
    'Pouca chuva: só 17 mm previstos na semana. O mínimo para cana-de-açúcar é 28,8 mm.',
  ],
  'Estufa de Morango': ['Chuva demais: 64 mm previstos na semana. O máximo para morango é 23 mm.'],
  'Tomate de Atibaia': ['Tudo certo esta semana: chuva e temperatura dentro do ideal para tomate.'],
  'Horta Hidropônica': [
    'Semana mais quente que o ideal para alface: média de 26,2 °C, acima de 25 °C.',
  ],
  'Bananal do Vale': ['Chuva demais: 57 mm previstos na semana. O máximo para banana é 41,5 mm.'],
}

function culturaDe(id: number) {
  return culturas.find((cultura) => cultura.id === id)!
}

describe('regras da demonstração', () => {
  it.each(lavouras)('$apelido tem os mesmos avisos que o backend gerou', (lavoura) => {
    const avisos = classificar(culturaDe(lavoura.culturaId), lavoura.previsao, HOJE)

    expect(avisos.map(({ mensagem }) => mensagem)).toEqual(DO_BACKEND[lavoura.apelido])
  })

  it('o aviso curto fala em amanhã', () => {
    const feijao = lavouras.find(({ apelido }) => apelido === 'Feijão da Serra')!
    const cultura = culturaDe(feijao.culturaId)

    expect(avisoCurto(classificar(cultura, feijao.previsao, HOJE)[0], cultura, HOJE)).toBe(
      'Frio forte amanhã',
    )
  })

  it('descreve o ciclo de cada tipo de cultura', () => {
    const descricao = (nome: string) =>
      descricaoDoCiclo(culturas.find((cultura) => cultura.nome === nome)!)

    expect(descricao('Soja')).toBe('Ciclo de 120 dias')
    expect(descricao('Café')).toBe('Perene · colheita de maio a agosto')
    expect(descricao('Morango')).toBe('Colhe a partir de 70 dias, por 5 meses')
    expect(descricao('Cana-de-açúcar')).toBe('Ciclo de 12 ou 18 meses')
  })
})
