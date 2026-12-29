import { useState } from 'react'
import { Navigate } from 'react-router'
import {
  entrarNaDemonstracao,
  lerToken,
  naDemonstracao,
  soDemonstracao,
} from '../../shared/api/sessao'
import { AVISO_DA_DEMONSTRACAO } from './avisoDaDemonstracao'

// Entra antes de desenhar, porque o painel já confere o token. Quem está com a conta de verdade
// aberta continua nela.
export function Demonstracao() {
  const [entrou] = useState(() => {
    if (!lerToken() || soDemonstracao()) entrarNaDemonstracao()
    return naDemonstracao()
  })
  return <Navigate to="/" replace state={entrou ? { mensagem: AVISO_DA_DEMONSTRACAO } : null} />
}
