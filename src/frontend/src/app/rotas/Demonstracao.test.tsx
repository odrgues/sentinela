import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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

describe('site só com a demonstração', () => {
  beforeEach(() => vi.stubEnv('VITE_SO_DEMONSTRACAO', 'ligada'))
  afterEach(() => vi.unstubAllEnvs())

  it.each([
    '/',
    '/entrar',
    '/cadastro',
    '/esqueci-senha',
    '/nova-senha?token=abc',
    '/demonstracao',
  ])('%s abre direto no painel, com o aviso de dados de exemplo', async (caminho) => {
    const roteador = abrirApp(caminho)

    expect(await screen.findByRole('heading', { level: 1, name: /, Marcos$/ })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Dados de exemplo')
    expect(roteador.state.location.pathname).toBe('/')
  })

  it('quem tinha entrado com a conta de verdade também vê a demonstração', async () => {
    jaEntrou()
    abrirApp('/')

    expect(await screen.findByRole('heading', { level: 1, name: /, Marcos$/ })).toBeInTheDocument()
  })

  it('a conta não oferece sair, trocar a senha nem excluir', async () => {
    abrirApp('/conta')

    expect(await screen.findByRole('button', { name: 'Salvar' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Sair/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Trocar minha senha' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Excluir minha conta' })).not.toBeInTheDocument()
  })
})
