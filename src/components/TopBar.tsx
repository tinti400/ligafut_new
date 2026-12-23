'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabaseLiga'
import { lerSessao } from '@/utils/sessao'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

export default function TopBar() {
  const [nomeTime, setNomeTime] = useState('Meu Clube')
  const [saldo, setSaldo] = useState(0)
  const [posicao, setPosicao] = useState('-')

  const router = useRouter()

  useEffect(() => {
    const sessao = lerSessao()
    const nome = sessao?.nome_time || (sessao?.administrador ? 'Administrador' : 'Sem clube')
    setNomeTime(nome)

    // Saldo e posição vêm do banco: o login nunca gravou saldo/posicao
    // no localStorage, por isso o cabeçalho mostrava sempre R$ 0 e #-.
    const idTime = sessao?.time_id || null
    ;(async () => {
      try {
        if (idTime) {
          const { data } = await supabase.from('times').select('saldo').eq('id', idTime).maybeSingle()
          if (data) setSaldo(Number(data.saldo || 0))
        }
        const res = await fetch(`/api/classificacao-liga?temporada=1&ligaId=${encodeURIComponent(localStorage.getItem('liga_id') || '')}`)
        if (res.ok) {
          const lista = (await res.json()) as any[]
          const ordenada = [...lista].sort(
            (a, b) =>
              (b.pontos || 0) - (a.pontos || 0) ||
              (b.gols_pro || 0) - (b.gols_contra || 0) - ((a.gols_pro || 0) - (a.gols_contra || 0))
          )
          const idx = ordenada.findIndex(
            (it) => (it.times?.nome || '').toLowerCase() === String(nome).toLowerCase()
          )
          if (idx >= 0) setPosicao(String(idx + 1))
        }
      } catch (e) {
        console.error('Erro ao carregar saldo/ranking do cabeçalho:', e)
      }
    })()
  }, [])

  const formatar = (valor: number) => {
    return valor.toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    })
  }

  return (
    <div className="sticky top-0 z-50 w-full backdrop-blur-md bg-black/60 border-b border-white/10">

      <div className="flex items-center justify-between px-4 md:px-8 py-3">

        {/* ESQUERDA */}
        <div className="flex items-center gap-3">

          {/* Logo */}
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-green-500 to-yellow-400 flex items-center justify-center font-bold">
            LF
          </div>

          {/* Nome */}
          <div>
            <p className="text-sm text-gray-400">{nomeTime === 'Administrador' ? 'Administração' : 'Seu Clube'}</p>
            <h1 className="text-lg font-bold leading-none">{nomeTime}</h1>
          </div>
        </div>

        {/* CENTRO */}
        <div className="hidden md:flex items-center gap-8">

          <div className="text-center">
            <p className="text-xs text-gray-400">Saldo</p>
            <p className="font-bold text-green-400">{formatar(saldo)}</p>
          </div>

          <div className="text-center">
            <p className="text-xs text-gray-400">Ranking</p>
            <p className="font-bold text-yellow-400">#{posicao}</p>
          </div>

        </div>

        {/* DIREITA */}
        <div className="flex items-center gap-3">

          {/* BOTÃO BID */}
          <button
            onClick={() => router.push('/leilao')}
            className="relative px-4 py-2 rounded-xl bg-gradient-to-r from-blue-500 to-blue-700 font-bold text-sm overflow-hidden"
          >
            BID AO VIVO

            {/* efeito pulsando */}
            <span className="absolute inset-0 animate-ping bg-blue-400 opacity-20 rounded-xl"></span>
          </button>

        </div>
      </div>

      {/* MOBILE EXTRA */}
      <div className="md:hidden flex justify-around pb-2 text-xs text-center">

        <div>
          <p className="text-gray-400">Saldo</p>
          <p className="text-green-400 font-bold">{formatar(saldo)}</p>
        </div>

        <div>
          <p className="text-gray-400">Ranking</p>
          <p className="text-yellow-400 font-bold">#{posicao}</p>
        </div>

      </div>

    </div>
  )
}