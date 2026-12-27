import { useState } from 'react'
import { Navigate } from 'react-router'
import { entrarNaDemonstracao, lerToken, naDemonstracao } from '../../shared/api/sessao'

const AVISO = 'Dados de exemplo. Pode mexer à vontade.'

// Entra antes de desenhar, porque o painel já confere o token. Quem está com a conta de verdade
// aberta continua nela.
export function Demonstracao() {
  const [entrou] = useState(() => {
    if (!lerToken()) entrarNaDemonstracao()
    return naDemonstracao()
  })
  return <Navigate to="/" replace state={entrou ? { mensagem: AVISO } : null} />
}
