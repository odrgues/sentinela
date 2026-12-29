// O token JWT que o login devolve. Sair é só apagar o token.
const CHAVE_DO_TOKEN = 'sentinela.token'

export function lerToken(): string | null {
  try {
    return localStorage.getItem(CHAVE_DO_TOKEN)
  } catch {
    // armazenamento bloqueado: a pessoa precisa entrar de novo
    return null
  }
}

export function guardarToken(token: string) {
  try {
    localStorage.setItem(CHAVE_DO_TOKEN, token)
  } catch {
    // armazenamento bloqueado: o login vale só até recarregar
  }
}

export function apagarToken() {
  try {
    localStorage.removeItem(CHAVE_DO_TOKEN)
  } catch {
    // armazenamento bloqueado: não tinha nada guardado
  }
}

// Quem entra pela demonstração tem este token no lugar do JWT: a chamarApi responde com os dados
// de exemplo (src/demonstracao), sem falar com o servidor. Sair apaga o token e volta ao normal.
const TOKEN_DA_DEMONSTRACAO = 'demonstracao'

export function entrarNaDemonstracao() {
  guardarToken(TOKEN_DA_DEMONSTRACAO)
}

export function naDemonstracao() {
  return soDemonstracao() || temTokenDaDemonstracao()
}

export function temTokenDaDemonstracao() {
  return lerToken() === TOKEN_DA_DEMONSTRACAO
}

// Com a API desligada, o site publicado é só a demonstração: abre no painel e não tem login.
export function soDemonstracao() {
  return import.meta.env.VITE_SO_DEMONSTRACAO === 'ligada'
}

// Avisa a casca que o token venceu, para ela levar a pessoa de volta ao login.
export const SESSAO_VENCIDA = 'sentinela:sessao-vencida'

export function encerrarSessaoVencida() {
  apagarToken()
  window.dispatchEvent(new Event(SESSAO_VENCIDA))
}
