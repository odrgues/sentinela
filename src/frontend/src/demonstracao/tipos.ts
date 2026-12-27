import type { TipoCiclo } from '../shared/api/tipos/cultura'
import type { Severidade } from '../shared/ui/nivel'
import type { Cultivo } from '../features/lavoura/tipos'

// Uma cultura com as faixas do banco (database/seeds/02_dados_iniciais.sql).
export type CulturaDoCatalogo = {
  id: number
  nome: string
  tipoCiclo: TipoCiclo
  cicloDias: number
  inicioColheitaDias: number | null
  mesInicioColheita: number | null
  mesFimColheita: number | null
  idealMinC: number
  idealMaxC: number
  criticaBaixaC: number
  criticaAltaC: number
  chuvaMinMm: number
  chuvaMaxMm: number
  fonte: string
}

// Um dia da Open-Meteo. A posição na lista diz a data: o primeiro é hoje.
export type DiaPrevisto = { minC: number; maxC: number; chuvaMm: number; codigo: number }

export type AvisoCalculado = {
  tipo: string
  severidade: Severidade
  data: string
  mensagem: string
}

export type LavouraGuardada = {
  id: number
  apelido: string
  culturaId: number
  cidade: string
  uf: string
  latitude: number
  longitude: number
  dataPlantio: string
  areaHa: number | null
  status: Cultivo['status']
  // Vazia quando a Open-Meteo não respondeu.
  previsao: DiaPrevisto[]
  historico: { tipo: string; severidade: Severidade; mensagem: string; diasAtras: number }[]
}
