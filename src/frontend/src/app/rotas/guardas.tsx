import { useEffect, useState } from 'react'
import { Navigate, Outlet } from 'react-router'
import {
  entrarNaDemonstracao,
  lerToken,
  soDemonstracao,
  temTokenDaDemonstracao,
} from '../../shared/api/sessao'
import { Mensagem } from '../../shared/ui/Mensagem'
import { AVISO_DA_DEMONSTRACAO } from './avisoDaDemonstracao'

// As telas da lavoura e da conta: sem token, a pessoa vai para o login. Quando o site é só a
// demonstração, todo mundo passa, e quem chega pela primeira vez vê que os dados são de exemplo.
export function SoQuemEntrou() {
  const [chegouAgora] = useState(() => soDemonstracao() && !temTokenDaDemonstracao())

  // Troca também o token de quem tinha entrado com a conta de verdade.
  useEffect(() => {
    if (chegouAgora) entrarNaDemonstracao()
  }, [chegouAgora])

  if (!soDemonstracao() && !lerToken()) return <Navigate to="/entrar" replace />
  return (
    <>
      {chegouAgora && <Mensagem texto={AVISO_DA_DEMONSTRACAO} />}
      <Outlet />
    </>
  )
}

// Login, cadastro e esqueci a senha: quem já entrou vai direto para o painel.
export function SoQuemNaoEntrou() {
  return soDemonstracao() || lerToken() ? <Navigate to="/" replace /> : <Outlet />
}

// A nova senha abre até para quem já entrou, menos quando o site é só a demonstração.
export function SoComServidor() {
  return soDemonstracao() ? <Navigate to="/" replace /> : <Outlet />
}
