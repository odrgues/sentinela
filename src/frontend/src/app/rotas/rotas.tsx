import type { RouteObject } from 'react-router'
import { Cadastro } from '../../features/acesso/Cadastro'
import { Entrar } from '../../features/acesso/Entrar'
import { MinhaConta } from '../../features/conta/MinhaConta'
import { EsqueciSenha } from '../../features/acesso/EsqueciSenha'
import { NovaSenha } from '../../features/acesso/NovaSenha'
import { DetalheDaLavoura } from '../../features/lavoura/DetalheDaLavoura'
import { EditarLavoura } from '../../features/lavoura/EditarLavoura'
import { NovaLavoura } from '../../features/lavoura/NovaLavoura'
import { Painel } from '../../features/painel/Painel'
import { Casca } from '../../shared/layout/Casca'
import { SoComServidor, SoQuemEntrou, SoQuemNaoEntrou } from './guardas'
import { ErroNaTela } from './ErroNaTela'
import { NaoEncontrada } from './NaoEncontrada'
import { Demonstracao } from './Demonstracao'

// Uma rota por tela do canvas. A tela chama de "lavoura" o que a API chama de "cultivo".
export const rotas: RouteObject[] = [
  {
    element: <SoQuemNaoEntrou />,
    errorElement: <ErroNaTela />,
    children: [
      { path: '/entrar', element: <Entrar /> },
      { path: '/cadastro', element: <Cadastro /> },
      { path: '/esqueci-senha', element: <EsqueciSenha /> },
    ],
  },
  // O link do portfólio: entra direto no painel, com dados de exemplo e sem servidor.
  { path: '/demonstracao', element: <Demonstracao /> },
  // O link do e-mail abre mesmo com alguém logado: "Trocar minha senha" passa por aqui.
  { element: <SoComServidor />, children: [{ path: '/nova-senha', element: <NovaSenha /> }] },
  {
    element: <SoQuemEntrou />,
    children: [
      {
        element: <Casca janelaDaConta={<MinhaConta />} />,
        children: [
          {
            // Se uma tela quebrar, o erro aparece dentro da Casca, com a barra do topo.
            errorElement: <ErroNaTela />,
            children: [
              // A conta abre numa janela por cima do painel.
              {
                path: '/',
                element: <Painel />,
                children: [{ path: 'conta', element: <MinhaConta /> }],
              },
              { path: '/lavouras/nova', element: <NovaLavoura /> },
              { path: '/lavouras/:id', element: <DetalheDaLavoura /> },
              { path: '/lavouras/:id/editar', element: <EditarLavoura /> },
            ],
          },
        ],
      },
    ],
  },
  { path: '*', element: <NaoEncontrada /> },
]
