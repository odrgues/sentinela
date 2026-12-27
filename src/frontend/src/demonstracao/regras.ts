import type { NivelDoDia } from '../features/lavoura/tipos'
import { diaDaSemana, diaEMes } from '../shared/formato/data'
import type { Condicao } from '../shared/ui/tempo'
import type { AvisoCalculado, CulturaDoCatalogo, DiaPrevisto } from './tipos'

// As mesmas regras do backend (ClassificadorDeAlertas, Textos e CicloDaCultura), para a
// demonstração funcionar sem ele. Mudou lá, muda aqui.

const MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
]

export function mesPorExtenso(ano: number, mes: number) {
  return `${MESES[mes - 1]} de ${ano}`
}

// ---- Datas no formato da API (2026-10-18). Em UTC, para o horário de verão não tirar um dia. ----

const UM_DIA = 86_400_000

function emMilissegundos(data: string) {
  const [ano, mes, dia] = data.split('-').map(Number)
  return Date.UTC(ano, mes - 1, dia)
}

export function somarDias(data: string, dias: number) {
  return new Date(emMilissegundos(data) + dias * UM_DIA).toISOString().slice(0, 10)
}

export function diasEntre(inicio: string, fim: string) {
  return Math.round((emMilissegundos(fim) - emMilissegundos(inicio)) / UM_DIA)
}

// ---- Textos ----

// 36 fica "36"; 9.45 vira "9,5".
function numero(valor: number) {
  return String(Math.round(valor * 10) / 10).replace('.', ',')
}

function diaComArtigo(data: string) {
  const dia = diaDaSemana(data)
  return `${dia === 'sábado' || dia === 'domingo' ? 'no' : 'na'} ${dia}`
}

function quandoRelativo(data: string, hoje: string) {
  if (data === hoje) return 'hoje'
  if (data === somarDias(hoje, 1)) return 'amanhã'
  return diaComArtigo(data)
}

function fonteCurta(fonte: string) {
  return fonte.split(/ —| –|,|;| \(/)[0].trim()
}

function minusculas(cultura: CulturaDoCatalogo) {
  return cultura.nome.toLowerCase()
}

// Limite de frio de até 5 °C no ar é geada na planta; mais alto (banana, 10 °C) é friagem.
function frioEGeada(cultura: CulturaDoCatalogo) {
  return cultura.criticaBaixaC <= 5
}

export function porque(tipo: string, c: CulturaDoCatalogo) {
  const fonte = ` Fonte: ${fonteCurta(c.fonte)}.`
  const media = c.tipoCiclo === 'perene' ? 'uma média anual' : 'uma média'
  const faixa = `${media} entre ${numero(c.idealMinC)} °C e ${numero(c.idealMaxC)} °C`
  const chuva = `${numero(c.chuvaMinMm)} a ${numero(c.chuvaMaxMm)} mm de chuva por semana`
  const para = `Para ${minusculas(c)}, o ideal é ${faixa}`

  switch (tipo) {
    case 'geada':
      return `${para}; abaixo de ${numero(c.criticaBaixaC)} °C a planta sofre dano pelo frio.${fonte}`
    case 'frio':
      return `${para}. Abaixo disso a planta cresce mais devagar.${fonte}`
    case 'calor':
      return `${para}; com máximas acima de ${numero(c.criticaAltaC)} °C ao longo da semana, a planta sofre com o calor.${fonte}`
    case 'chuva_excessiva':
    case 'deficit_hidrico':
      return `A lavoura de ${minusculas(c)} precisa de ${chuva}.${fonte}`
    default:
      return `Temperatura e chuva da semana dentro da faixa ideal: ${faixa}, e ${chuva}.${fonte}`
  }
}

// O aviso curto do cartão do painel.
export function avisoCurto(aviso: AvisoCalculado, cultura: CulturaDoCatalogo, hoje: string) {
  const quando = quandoRelativo(aviso.data, hoje)
  switch (aviso.tipo) {
    case 'geada':
      return `${frioEGeada(cultura) ? 'Risco de geada' : 'Frio forte'} ${quando}`
    case 'calor':
      return aviso.severidade === 'critico'
        ? `Calor forte ${quando}`
        : 'Semana mais quente que o ideal'
    case 'frio':
      return 'Semana mais fria que o ideal'
    case 'chuva_excessiva':
      return 'Chuva demais na semana'
    case 'deficit_hidrico':
      return 'Pouca chuva na semana'
    default:
      return 'Tudo certo esta semana'
  }
}

// ---- A classificação da semana ----

function media(valores: number[]) {
  return valores.reduce((soma, valor) => soma + valor, 0) / valores.length
}

function mediaDoDia(dia: DiaPrevisto) {
  return (dia.minC + dia.maxC) / 2
}

function mediaDasMaximas(dias: DiaPrevisto[]) {
  return media(dias.map(({ maxC }) => maxC))
}

export function semanaDeCalorForte(cultura: CulturaDoCatalogo, dias: DiaPrevisto[]) {
  return dias.length > 0 && mediaDasMaximas(dias) > cultura.criticaAltaC
}

const PESO = { critico: 3, atencao: 2, info: 1 }

// Os avisos da semana, do mais grave para o mais leve.
export function classificar(
  c: CulturaDoCatalogo,
  dias: DiaPrevisto[],
  hoje: string,
): AvisoCalculado[] {
  if (dias.length === 0) return []
  const avisos: AvisoCalculado[] = []
  const nome = minusculas(c)

  dias.forEach(({ minC }, i) => {
    if (minC >= c.criticaBaixaC) return
    const data = somarDias(hoje, i)
    const frio = `Frio de ${numero(minC)} °C ${diaComArtigo(data)} (${diaEMes(data)})`
    avisos.push({
      tipo: 'geada',
      severidade: 'critico',
      data,
      mensagem: frioEGeada(c)
        ? `${frio}. Risco de geada para ${nome}, que sofre abaixo de ${numero(c.criticaBaixaC)} °C.`
        : `${frio}, abaixo do limite de ${numero(c.criticaBaixaC)} °C para ${nome}.`,
    })
  })

  if (semanaDeCalorForte(c, dias)) {
    const maxima = Math.max(...dias.map(({ maxC }) => maxC))
    const data = somarDias(
      hoje,
      dias.findIndex(({ maxC }) => maxC === maxima),
    )
    avisos.push({
      tipo: 'calor',
      severidade: 'critico',
      data,
      mensagem: `Semana de calor forte: máximas de ${numero(mediaDasMaximas(dias))} °C em média, acima do limite de ${numero(c.criticaAltaC)} °C para ${nome}. O pico é de ${numero(maxima)} °C ${diaComArtigo(data)} (${diaEMes(data)}).`,
    })
  }

  const daSemana = (tipo: string, mensagem: string) =>
    avisos.push({ tipo, severidade: 'atencao', data: hoje, mensagem })
  const mediaDaSemana = media(dias.map(mediaDoDia))
  const chuva = dias.reduce((soma, { chuvaMm }) => soma + chuvaMm, 0)

  // Na perene, a faixa ideal é média anual: só os limites críticos geram aviso de temperatura.
  if (c.tipoCiclo !== 'perene') {
    if (mediaDaSemana < c.idealMinC) {
      daSemana(
        'frio',
        `Semana mais fria que o ideal para ${nome}: média de ${numero(mediaDaSemana)} °C, abaixo de ${numero(c.idealMinC)} °C.`,
      )
    } else if (
      mediaDaSemana > c.idealMaxC &&
      !avisos.some(({ tipo, data }) => tipo === 'calor' && data === hoje)
    ) {
      daSemana(
        'calor',
        `Semana mais quente que o ideal para ${nome}: média de ${numero(mediaDaSemana)} °C, acima de ${numero(c.idealMaxC)} °C.`,
      )
    }
  }

  if (chuva > c.chuvaMaxMm) {
    daSemana(
      'chuva_excessiva',
      `Chuva demais: ${numero(chuva)} mm previstos na semana. O máximo para ${nome} é ${numero(c.chuvaMaxMm)} mm.`,
    )
  } else if (chuva < c.chuvaMinMm) {
    daSemana(
      'deficit_hidrico',
      `Pouca chuva: só ${numero(chuva)} mm previstos na semana. O mínimo para ${nome} é ${numero(c.chuvaMinMm)} mm.`,
    )
  }

  if (avisos.length === 0) {
    avisos.push({
      tipo: 'favoravel',
      severidade: 'info',
      data: hoje,
      mensagem: `Tudo certo esta semana: chuva e temperatura dentro do ideal para ${nome}.`,
    })
  }
  return avisos.sort(
    (a, b) => PESO[b.severidade] - PESO[a.severidade] || a.data.localeCompare(b.data),
  )
}

export function nivelDoDia(
  c: CulturaDoCatalogo,
  dia: DiaPrevisto,
  calorForte: boolean,
): { nivel: NivelDoDia; frase: string } {
  if (dia.minC < c.criticaBaixaC) {
    return {
      nivel: 'critico',
      frase: frioEGeada(c) ? 'Frio forte: risco de geada' : 'Frio forte: risco',
    }
  }
  if (dia.maxC > c.criticaAltaC) {
    return calorForte
      ? { nivel: 'critico', frase: 'Calor forte: risco' }
      : { nivel: 'atencao', frase: 'Calor acima do limite' }
  }
  if (c.tipoCiclo !== 'perene') {
    if (mediaDoDia(dia) > c.idealMaxC) return { nivel: 'atencao', frase: 'Mais quente que o ideal' }
    if (mediaDoDia(dia) < c.idealMinC) return { nivel: 'atencao', frase: 'Mais frio que o ideal' }
  }
  return {
    nivel: 'ok',
    frase: dia.chuvaMm >= 10 ? 'Dentro do ideal, com chuva' : 'Dentro do ideal',
  }
}

// ---- O tempo do dia, pelo weather_code da Open-Meteo ----

export function condicao(codigo: number): Condicao {
  if (codigo === 0) return 'sol'
  if (codigo <= 2) return 'sol_nuvens'
  if (codigo === 3 || codigo === 45 || codigo === 48) return 'nublado'
  if (codigo >= 95) return 'tempestade'
  return 'chuva'
}

export const TEXTO_DA_CONDICAO: Record<Condicao, string> = {
  sol: 'céu limpo',
  sol_nuvens: 'sol com poucas nuvens',
  nublado: 'nublado',
  chuva: 'chuva',
  tempestade: 'tempestade',
}

// ---- O ciclo ----

function temSafra(c: CulturaDoCatalogo) {
  return c.tipoCiclo === 'perene' && c.mesInicioColheita !== null
}

export function colheitaPrevista(c: CulturaDoCatalogo, plantio: string, hoje: string) {
  if (c.tipoCiclo === 'cana') {
    return somarDias(plantio, Number(plantio.slice(5, 7)) <= 3 ? 540 : 365)
  }
  if (c.tipoCiclo === 'continua') return somarDias(plantio, c.inicioColheitaDias ?? c.cicloDias)
  if (!temSafra(c)) return somarDias(plantio, c.cicloDias)
  const ano = Number(hoje.slice(0, 4))
  const inicio = `-${String(c.mesInicioColheita).padStart(2, '0')}-01`
  return hoje < `${ano}${inicio}` ? `${ano}${inicio}` : `${ano + 1}${inicio}`
}

// Nulo na perene, que não tem "Dia X de Y".
export function cicloDias(c: CulturaDoCatalogo, plantio: string, hoje: string) {
  if (c.tipoCiclo === 'perene') return null
  if (c.tipoCiclo === 'continua') return c.cicloDias
  return diasEntre(plantio, colheitaPrevista(c, plantio, hoje))
}

export function diaAtual(c: CulturaDoCatalogo, plantio: string, hoje: string) {
  const ciclo = cicloDias(c, plantio, hoje)
  return ciclo === null ? null : Math.max(0, Math.min(diasEntre(plantio, hoje), ciclo))
}

// Café com colheita em maio de 2027: "2026/27".
export function safra(c: CulturaDoCatalogo, colheita: string) {
  if (!temSafra(c)) return null
  const ano = Number(colheita.slice(0, 4))
  return `${ano - 1}/${String(ano % 100).padStart(2, '0')}`
}

function mesesDeColheita(c: CulturaDoCatalogo) {
  return `${MESES[(c.mesInicioColheita ?? 1) - 1]} a ${MESES[(c.mesFimColheita ?? 1) - 1]}`
}

export function explicacaoDoCiclo(c: CulturaDoCatalogo) {
  return temSafra(c) ? `A colheita vai de ${mesesDeColheita(c)}.` : null
}

export function descricaoDoCiclo(c: CulturaDoCatalogo) {
  const emMeses = (dias: number) => Math.round(dias / 30)
  if (c.tipoCiclo === 'cana') return 'Ciclo de 12 ou 18 meses'
  if (c.tipoCiclo === 'continua') {
    const inicio = c.inicioColheitaDias ?? 0
    return `Colhe a partir de ${inicio} dias, por ${emMeses(c.cicloDias - inicio)} meses`
  }
  if (c.tipoCiclo === 'perene') {
    return temSafra(c)
      ? `Perene · colheita de ${mesesDeColheita(c)}`
      : `Perene · primeira colheita em cerca de ${emMeses(c.cicloDias)} meses`
  }
  return `Ciclo de ${c.cicloDias} dias`
}
