import type { DetalheDaLavoura, Enso, PaginaDoHistorico } from '../features/lavoura/tipos'
import type { LavouraNoPainel, Painel } from '../features/painel/tipos'
import type { Cultura } from '../shared/api/tipos/cultura'
import type { Usuario } from '../shared/api/tipos/usuario'
import { hoje } from '../shared/formato/data'
import catalogo from './dados/catalogo.json'
import { guardarEstado, lerEstado } from './estado'
import { buscarPrevisao } from './previsao'
import {
  TEXTO_DA_CONDICAO,
  avisoCurto,
  cicloDias,
  classificar,
  colheitaPrevista,
  condicao,
  descricaoDoCiclo,
  diaAtual,
  explicacaoDoCiclo,
  mesPorExtenso,
  nivelDoDia,
  porque,
  safra,
  semanaDeCalorForte,
  somarDias,
} from './regras'
import type { CulturaDoCatalogo, LavouraGuardada } from './tipos'

// Faz o papel da API na demonstração, com as mesmas rotas e respostas da especificação. Só é
// baixado quando alguém entra na demonstração.

const culturas = catalogo.culturas as CulturaDoCatalogo[]
const TAMANHO_DA_PAGINA = 20

type Pedido = { metodo: string; caminho: string; parametros: URLSearchParams; corpo: unknown }

type DadosDaLavoura = Partial<
  Pick<
    LavouraGuardada,
    | 'apelido'
    | 'culturaId'
    | 'cidade'
    | 'uf'
    | 'latitude'
    | 'longitude'
    | 'dataPlantio'
    | 'areaHa'
    | 'status'
  >
>

function json(corpo: unknown, status = 200) {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function erro(status: number, mensagem: string, campos?: Record<string, string>) {
  return json({ status, mensagem, campos }, status)
}

function culturaDe({ culturaId }: { culturaId: number }) {
  const cultura = culturas.find(({ id }) => id === culturaId)
  if (!cultura) throw new Error(`Cultura ${culturaId} fora do catálogo`)
  return cultura
}

function faseDe(cultura: CulturaDoCatalogo, dia: number | null) {
  if (dia === null) return null
  return (
    catalogo.fases.find(
      (fase) => fase.culturaId === cultura.id && fase.diaInicio <= dia && dia <= fase.diaFim,
    ) ?? null
  )
}

// A rotina de verdade roda às 6h. Antes disso, a previsão é de agora.
function atualizadaEm() {
  const seisHoras = `${hoje()}T06:00:00-03:00`
  return new Date(seisHoras) > new Date() ? new Date().toISOString() : seisHoras
}

function noPainel(lavoura: LavouraGuardada): LavouraNoPainel {
  const cultura = culturaDe(lavoura)
  const dia = diaAtual(cultura, lavoura.dataPlantio, hoje())
  const principal = classificar(cultura, lavoura.previsao, hoje()).at(0)
  return {
    id: lavoura.id,
    apelido: lavoura.apelido,
    cultura: cultura.nome,
    tipoCiclo: cultura.tipoCiclo,
    diaAtual: dia,
    cicloDias: cicloDias(cultura, lavoura.dataPlantio, hoje()),
    safra: safra(cultura, colheitaPrevista(cultura, lavoura.dataPlantio, hoje())),
    latitude: lavoura.latitude,
    longitude: lavoura.longitude,
    fase: faseDe(cultura, dia)?.nome ?? null,
    aviso: principal
      ? {
          tipo: principal.tipo,
          severidade: principal.severidade,
          mensagem: avisoCurto(principal, cultura, hoje()),
        }
      : { tipo: 'sem_previsao', severidade: 'info', mensagem: 'Previsão ainda não disponível' },
  }
}

const ORDEM = { critico: 0, atencao: 1, info: 2 }

function painel() {
  const { usuario, lavouras } = lerEstado()
  const emAndamento = lavouras.filter(({ status }) => status === 'em_andamento')
  const cultivos = emAndamento
    .map(noPainel)
    .sort((a, b) => ORDEM[a.aviso.severidade] - ORDEM[b.aviso.severidade] || a.id - b.id)

  const doTopo = emAndamento.find(({ id }) => id === cultivos.at(0)?.id)
  const tempo = doTopo?.previsao.at(0)
  const condicaoDeHoje = tempo ? condicao(tempo.codigo) : 'nublado'
  const comRisco = cultivos.filter(({ aviso }) => aviso.severidade !== 'info')
  const minuscula = (texto: string) => texto.charAt(0).toLowerCase() + texto.slice(1)

  let frase = 'Semana tranquila: chuva e temperatura dentro do ideal nas suas lavouras.'
  if (cultivos.length === 0) frase = 'Cadastre uma lavoura para ver a semana dela.'
  else if (comRisco.length > 0) {
    frase = comRisco
      .map(({ apelido, aviso }) => `${apelido}: ${minuscula(aviso.mensagem)}.`)
      .join(' ')
  }

  return {
    usuario: { nome: usuario.nome },
    // Sem lavoura não há cidade: a API de verdade também manda nulo.
    hoje: doTopo
      ? {
          cidade: doTopo.cidade,
          uf: doTopo.uf,
          tempC: tempo ? Math.round(tempo.maxC) : null,
          condicao: condicaoDeHoje,
          condicaoTexto: tempo ? TEXTO_DA_CONDICAO[condicaoDeHoje] : 'previsão indisponível',
        }
      : null,
    frase,
    previsaoDisponivel: emAndamento.every(({ previsao }) => previsao.length > 0),
    previsaoAtualizadaEm: atualizadaEm(),
    cultivos,
  } satisfies Omit<Painel, 'hoje'> & { hoje: Painel['hoje'] | null }
}

const CONSELHO =
  ' Em anos assim, o tempo pode fugir do normal da região: vale acompanhar os avisos de perto.'

function ensoDe(cultura: CulturaDoCatalogo, plantio: string): Enso | null {
  const ultimo = catalogo.enso[catalogo.enso.length - 1]
  const [ano, mes] = plantio.split('-').map(Number)
  const doPlantio =
    cultura.tipoCiclo === 'perene'
      ? undefined
      : catalogo.enso.find((item) => item.ano === ano && item.mes === mes)
  const medido = doPlantio ?? ultimo
  const mesMedido = `${medido.ano}-${String(medido.mes).padStart(2, '0')}`
  // Plantio antes do começo da série: sem cartão.
  if (cultura.tipoCiclo !== 'perene' && !doPlantio && plantio < mesMedido) return null

  const nome =
    medido.fase === 'Neutro'
      ? null
      : `${medido.fase === 'El Nino' ? 'um El Niño' : 'uma La Niña'} ${medido.intensidade}`
  const quando = mesPorExtenso(medido.ano, medido.mes)
  let frase: string
  if (doPlantio) {
    frase = nome
      ? `Você plantou em ${quando}, durante ${nome}.${CONSELHO}`
      : `Você plantou em ${quando}, num período neutro: sem El Niño nem La Niña.`
  } else {
    frase = nome
      ? `Em ${quando}, último mês medido, o Pacífico estava em ${nome}.${CONSELHO}`
      : `Em ${quando}, último mês medido, o Pacífico estava neutro: sem El Niño nem La Niña.`
    if (cultura.tipoCiclo !== 'perene') {
      frase = `Você plantou em ${mesPorExtenso(ano, mes)}, e a NOAA ainda não publicou esse mês. ${frase}`
    }
  }

  const daFase = catalogo.orientacoesDoEnso.filter(({ fase }) => fase === medido.fase)
  const orientacao =
    daFase.find(({ culturaId }) => culturaId === cultura.id) ??
    daFase.find(({ culturaId }) => culturaId === null)
  return {
    fase: medido.fase,
    intensidade: medido.intensidade ?? '',
    indice: medido.indice,
    mesPlantio: mesMedido,
    frase,
    efeito: orientacao?.efeito ?? null,
    oQueFazer: orientacao?.texto ?? null,
    fonte: orientacao?.fonte ?? null,
  }
}

function oQueFazer(cultura: CulturaDoCatalogo, tipo: string) {
  const doTipo = catalogo.recomendacoes.filter((item) => item.tipo === tipo)
  return (
    doTipo.find(({ culturaId }) => culturaId === cultura.id) ??
    doTipo.find(({ culturaId }) => culturaId === null)
  )?.texto
}

function detalhe(lavoura: LavouraGuardada): DetalheDaLavoura {
  const cultura = culturaDe(lavoura)
  const { dataPlantio, previsao } = lavoura
  const colheita = colheitaPrevista(cultura, dataPlantio, hoje())
  const dia = diaAtual(cultura, dataPlantio, hoje())
  const calorForte = semanaDeCalorForte(cultura, previsao)
  return {
    id: lavoura.id,
    apelido: lavoura.apelido,
    cultura: cultura.nome,
    culturaId: cultura.id,
    areaHa: lavoura.areaHa,
    municipio: `${lavoura.cidade} – ${lavoura.uf}`,
    latitude: lavoura.latitude,
    longitude: lavoura.longitude,
    status: lavoura.status,
    tipoCiclo: cultura.tipoCiclo,
    dataPlantio,
    colheitaPrevista: colheita,
    diaAtual: dia,
    cicloDias: cicloDias(cultura, dataPlantio, hoje()),
    safra: safra(cultura, colheita),
    explicacaoCiclo: explicacaoDoCiclo(cultura),
    previsaoDisponivel: previsao.length > 0,
    previsaoAtualizadaEm: atualizadaEm(),
    enso: ensoDe(cultura, dataPlantio),
    fase: faseDe(cultura, dia),
    alertas: classificar(cultura, previsao, hoje()).map((aviso) => ({
      ...aviso,
      porque: porque(aviso.tipo, cultura),
      oQueFazer: oQueFazer(cultura, aviso.tipo) ?? null,
    })),
    previsao: previsao.map((diaPrevisto, i) => ({
      data: somarDias(hoje(), i),
      condicao: condicao(diaPrevisto.codigo),
      minC: Math.round(diaPrevisto.minC),
      maxC: Math.round(diaPrevisto.maxC),
      chuvaMm: diaPrevisto.chuvaMm,
      ...nivelDoDia(cultura, diaPrevisto, calorForte),
    })),
    limites: {
      mediaIdealMinC: cultura.idealMinC,
      mediaIdealMaxC: cultura.idealMaxC,
      criticaBaixaC: cultura.criticaBaixaC,
      criticaAltaC: cultura.criticaAltaC,
      chuvaSemanaMinMm: cultura.chuvaMinMm,
      chuvaSemanaMaxMm: cultura.chuvaMaxMm,
    },
    fases: catalogo.fases
      .filter(({ culturaId }) => culturaId === cultura.id)
      .map(({ nome, diaInicio, diaFim }) => ({ nome, diaInicio, diaFim })),
  }
}

function historico(lavoura: LavouraGuardada, parametros: URLSearchParams): PaginaDoHistorico {
  const severidade = parametros.get('severidade')
  const pagina = Number(parametros.get('pagina') ?? 0)
  const daSemana = classificar(culturaDe(lavoura), lavoura.previsao, hoje())
  const anteriores = lavoura.historico.map(({ diasAtras, ...aviso }) => ({
    ...aviso,
    data: somarDias(hoje(), -diasAtras),
  }))
  const todos = [...daSemana, ...anteriores]
    .filter((aviso) => !severidade || aviso.severidade === severidade)
    .sort((a, b) => b.data.localeCompare(a.data))
  return {
    itens: todos.slice(pagina * TAMANHO_DA_PAGINA, (pagina + 1) * TAMANHO_DA_PAGINA),
    total: todos.length,
    pagina,
    tamanho: TAMANHO_DA_PAGINA,
  }
}

function nomeRepetido(apelido: string, menosEsta?: number) {
  return lerEstado().lavouras.some(
    (lavoura) =>
      lavoura.id !== menosEsta && lavoura.apelido.toLowerCase() === apelido.trim().toLowerCase(),
  )
}

const NOME_REPETIDO = 'Você já tem uma lavoura com esse nome.'

function trocarLavoura(nova: LavouraGuardada) {
  const estado = lerEstado()
  guardarEstado({
    ...estado,
    lavouras: estado.lavouras.map((lavoura) => (lavoura.id === nova.id ? nova : lavoura)),
  })
}

async function criarLavoura(dados: Required<DadosDaLavoura>) {
  if (nomeRepetido(dados.apelido)) return erro(409, NOME_REPETIDO, { apelido: NOME_REPETIDO })
  const previsao = await buscarPrevisao(dados.latitude, dados.longitude)
  const estado = lerEstado()
  const nova: LavouraGuardada = {
    id: estado.proximoId,
    apelido: dados.apelido.trim(),
    culturaId: dados.culturaId,
    cidade: dados.cidade,
    uf: dados.uf,
    latitude: dados.latitude,
    longitude: dados.longitude,
    dataPlantio: dados.dataPlantio,
    areaHa: dados.areaHa ?? null,
    status: 'em_andamento',
    previsao,
    historico: [],
  }
  guardarEstado({
    ...estado,
    lavouras: [...estado.lavouras, nova],
    proximoId: estado.proximoId + 1,
  })
  return json(detalhe(nova), 201)
}

async function editarLavoura(lavoura: LavouraGuardada, mudancas: DadosDaLavoura) {
  if (mudancas.apelido && nomeRepetido(mudancas.apelido, lavoura.id)) {
    return erro(409, NOME_REPETIDO, { apelido: NOME_REPETIDO })
  }
  const nova = { ...lavoura, ...mudancas }
  const mudouLugar = nova.latitude !== lavoura.latitude || nova.longitude !== lavoura.longitude
  if (mudouLugar) nova.previsao = await buscarPrevisao(nova.latitude, nova.longitude)
  trocarLavoura(nova)
  return json(detalhe(nova))
}

async function rotasDaLavoura({ metodo, caminho, parametros, corpo }: Pedido) {
  const [, id, sub] = caminho.split('/')
  const lavoura = lerEstado().lavouras.find((item) => item.id === Number(id))
  if (!lavoura) return erro(404, 'Lavoura não encontrada.')
  if (sub === 'alertas') return json(historico(lavoura, parametros))
  if (metodo === 'PATCH') return editarLavoura(lavoura, corpo as DadosDaLavoura)
  if (metodo === 'DELETE') {
    const estado = lerEstado()
    guardarEstado({
      ...estado,
      lavouras: estado.lavouras.filter((item) => item.id !== lavoura.id),
    })
    return new Response(null, { status: 204 })
  }
  return json(detalhe(lavoura))
}

function rotasDoUsuario({ metodo, corpo }: Pedido) {
  if (metodo === 'DELETE') return erro(403, 'Na demonstração, a conta não pode ser excluída.')
  const estado = lerEstado()
  if (metodo === 'PATCH') {
    const usuario = { ...estado.usuario, ...(corpo as Partial<Usuario>) }
    guardarEstado({ ...estado, usuario })
    return json(usuario)
  }
  return json(estado.usuario)
}

export async function responder(pedido: Pedido): Promise<Response> {
  const { metodo, caminho, corpo } = pedido
  if (caminho === 'painel') return json(painel())
  if (caminho === 'usuario/me') return rotasDoUsuario(pedido)
  if (caminho === 'culturas') {
    const lista: Cultura[] = culturas
      .map((cultura) => ({
        id: cultura.id,
        nome: cultura.nome,
        cicloDias: cultura.cicloDias,
        tipoCiclo: cultura.tipoCiclo,
        descricaoCiclo: descricaoDoCiclo(cultura),
      }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
    return json(lista)
  }
  if (caminho === 'cultivos' && metodo === 'POST') {
    return criarLavoura(corpo as Required<DadosDaLavoura>)
  }
  if (caminho.startsWith('cultivos/')) return rotasDaLavoura(pedido)
  if (caminho.startsWith('auth/')) return erro(403, 'Na demonstração, nenhum e-mail é enviado.')
  return erro(404, 'Não encontramos o que você procurou.')
}
