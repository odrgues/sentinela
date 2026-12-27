import { Search } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { useTheme } from 'styled-components'
import { SoParaLeitor } from '../../../../shared/ui/SoParaLeitor'
import type { Ponto } from '../../tipos'
import * as S from './BuscaDeEndereco.styles'

const ESPERA_AO_DIGITAR = 300
const MINIMO_DE_LETRAS = 3
const MAXIMO_DE_SUGESTOES = 5

type Sugestao = { id: string; texto: string; ponto: Ponto }

type LugarDaOpenMeteo = {
  id: number
  name: string
  latitude: number
  longitude: number
  feature_code?: string
  admin1?: string
  admin2?: string
}

// "Uberlândia, Minas Gerais". O município só entra quando o lugar é um distrito dele.
function textoDo(lugar: LugarDaOpenMeteo) {
  const partes = [lugar.name, lugar.admin2, lugar.admin1]
  return [...new Set(partes.filter(Boolean))].join(', ')
}

// O serviço também conhece aeroportos e fazendas; os códigos que começam com PPL são os de
// cidade, distrito e povoado.
const ehPovoado = (lugar: LugarDaOpenMeteo) => lugar.feature_code?.startsWith('PPL') ?? false

async function buscarCidades(texto: string, sinal: AbortSignal): Promise<Sugestao[]> {
  const parametros = new URLSearchParams({
    name: texto.trim(),
    count: '10',
    language: 'pt',
    countryCode: 'BR',
  })
  const resposta = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${parametros}`, {
    signal: sinal,
  })
  // Sem nenhum lugar encontrado, a resposta vem sem o campo "results".
  const { results = [] } = (await resposta.json()) as { results?: LugarDaOpenMeteo[] }
  return results
    .filter(ehPovoado)
    .slice(0, MAXIMO_DE_SUGESTOES)
    .map((lugar) => ({
      id: String(lugar.id),
      texto: textoDo(lugar),
      ponto: { latitude: lugar.latitude, longitude: lugar.longitude },
    }))
}

// "Buscar cidade", pela Open-Meteo, a mesma da previsão. Escolher uma sugestão leva o mapa até
// lá; quem marca a lavoura continua sendo o marcador do meio.
export function BuscaDeEndereco({ aoEscolher }: { aoEscolher: (ponto: Ponto) => void }) {
  const tema = useTheme()
  const id = useId()
  const [texto, setTexto] = useState('')
  const [sugestoes, setSugestoes] = useState<Sugestao[]>([])
  // O texto da sugestão escolhida: com ele no campo, a lista não abre de novo.
  const [escolhido, setEscolhido] = useState<string | null>(null)

  const buscando = texto.trim().length >= MINIMO_DE_LETRAS && texto !== escolhido

  useEffect(() => {
    if (!buscando) return
    const controle = new AbortController()
    const relogio = setTimeout(async () => {
      try {
        setSugestoes(await buscarCidades(texto, controle.signal))
      } catch {
        if (!controle.signal.aborted) setSugestoes([])
      }
    }, ESPERA_AO_DIGITAR)
    return () => {
      clearTimeout(relogio)
      controle.abort()
    }
  }, [texto, buscando])

  function escolher(sugestao: Sugestao) {
    setTexto(sugestao.texto)
    setEscolhido(sugestao.texto)
    setSugestoes([])
    aoEscolher(sugestao.ponto)
  }

  return (
    <>
      <S.Busca>
        <SoParaLeitor as="label" htmlFor={id}>
          Buscar cidade
        </SoParaLeitor>
        <Search size={tema.icone.busca} aria-hidden />
        <S.Entrada
          id={id}
          type="search"
          placeholder="Buscar cidade"
          autoComplete="off"
          value={texto}
          onChange={(evento) => setTexto(evento.target.value)}
        />
      </S.Busca>
      {buscando && sugestoes.length > 0 && (
        <S.Sugestoes aria-label="Sugestões">
          {sugestoes.map((sugestao) => (
            <li key={sugestao.id}>
              <S.Sugestao type="button" onClick={() => escolher(sugestao)}>
                {sugestao.texto}
              </S.Sugestao>
            </li>
          ))}
        </S.Sugestoes>
      )}
    </>
  )
}
