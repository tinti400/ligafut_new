/// src/app/api/login/route.ts

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { rateLimitMemoria, ipDoRequest } from "@/lib/sessaoServidor";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(req: NextRequest) {
  try {
    const { usuario, senha } = await req.json();

    if (!usuario || !senha) {
      return NextResponse.json({ error: "Usuário e senha são obrigatórios." }, { status: 400 });
    }

    // Freio anti força-bruta (best effort, em memória por instância):
    // 10 tentativas / 15 min por IP+usuário.
    const chave = `login:${ipDoRequest(req)}:${String(usuario).trim().toLowerCase()}`;
    if (!rateLimitMemoria(chave, 10, 15 * 60 * 1000)) {
      return NextResponse.json(
        { error: "Muitas tentativas. Aguarde alguns minutos e tente de novo." },
        { status: 429 }
      );
    }

    // Via RPC (hash no banco); tabela usuarios sem acesso direto com RLS.
    const { data, error } = await supabase.rpc("autenticar_usuario", {
      p_usuario: String(usuario).trim().toLowerCase(),
      p_senha: String(senha),
    });

    if (error || !data?.ok) {
      return NextResponse.json({ error: "Usuário ou senha inválidos." }, { status: 401 });
    }

    return NextResponse.json({
      sucesso: true,
      id: data.usuario_id,
      usuario: data.usuario,
      nome: data.nome,
      administrador: data.administrador,
      clubes: data.clubes,
      precisa_trocar_senha: data.precisa_trocar_senha,
      // Token de sessão emitido pelo banco (tabela sessoes): o cliente guarda
      // e manda no header x-proliga-sessao. Null se o RPC ainda não emite.
      sessao_token: data.sessao_token ?? data.token_sessao ?? data.token ?? null,
      nome_exibicao: data.nome_exibicao ?? null,
      auth_version: data.auth_version ?? null,
      papel_torneio: data.papel_torneio ?? null
    });
  } catch (err: any) {
    console.error("Erro inesperado na API de login:", err.message);
    return NextResponse.json({ error: "Erro interno do servidor." }, { status: 500 });
  }
}
