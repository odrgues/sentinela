import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { lerToken, naDemonstracao } from '../../shared/api/sessao'
import { abrirApp } from '../../test/abrirApp'
import { jaEntrou } from '../../test/sessao'

describe('/demonstracao', () => {
  it('abre o painel direto e avisa que os dados são de exemplo', async () => {
    const roteador = abrirApp('/demonstracao')

    expect(await screen.findByRole('heading', { level: 1, name: /, Marcos$/ })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Dados de exemplo')
    expect(roteador.state.location.pathname).toBe('/')
  })

  it('também se entra pelo botão do login', async () => {
    abrirApp('/entrar')

    await userEvent.click(await screen.findByRole('link', { name: 'Ver demonstração' }))

    expect(await screen.findByRole('heading', { level: 1, name: /, Marcos$/ })).toBeInTheDocument()
  })

  it('não tira da conta quem já entrou de verdade', async () => {
    jaEntrou()
    const token = lerToken()
    abrirApp('/demonstracao')

    expect(await screen.findByRole('heading', { level: 1, name: /, João$/ })).toBeInTheDocument()
    expect(lerToken()).toBe(token)
    expect(naDemonstracao()).toBe(false)
  })
})
