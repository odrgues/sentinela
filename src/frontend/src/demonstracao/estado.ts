import type { Usuario } from '../shared/api/tipos/usuario'
import { hoje } from '../shared/formato/data'
import lavourasDeExemplo from './dados/lavouras.json'
import { somarDias } from './regras'
import type { LavouraGuardada } from './tipos'

type Estado = { usuario: Usuario; lavouras: LavouraGuardada[]; proximoId: number }

// Vale para a aba: recarregar a página mantém o que a pessoa mudou, e fechar a aba apaga.
const CHAVE = 'sentinela.demonstracao'

function inicial(): Estado {
  const lavouras = lavourasDeExemplo.map(({ diasDesdeOPlantio, ...lavoura }, i) => ({
    ...lavoura,
    id: i + 1,
    dataPlantio: somarDias(hoje(), -diasDesdeOPlantio),
    status: 'em_andamento',
  })) as LavouraGuardada[]
  return {
    usuario: {
      id: 1,
      nome: 'Marcos',
      email: 'marcos@exemplo.com',
      whatsappNumero: null,
      avisosWhatsapp: true,
    },
    lavouras,
    proximoId: lavouras.length + 1,
  }
}

let emMemoria: Estado | null = null

export function lerEstado(): Estado {
  if (emMemoria) return emMemoria
  try {
    const guardado = sessionStorage.getItem(CHAVE)
    if (guardado) emMemoria = JSON.parse(guardado) as Estado
  } catch {
    // armazenamento bloqueado ou texto estragado: começa dos exemplos
  }
  emMemoria ??= inicial()
  return emMemoria
}

export function guardarEstado(estado: Estado) {
  emMemoria = estado
  try {
    sessionStorage.setItem(CHAVE, JSON.stringify(estado))
  } catch {
    // armazenamento bloqueado: vale até recarregar
  }
}

export function recomecar() {
  emMemoria = null
  try {
    sessionStorage.removeItem(CHAVE)
  } catch {
    // armazenamento bloqueado: não tinha nada guardado
  }
}
