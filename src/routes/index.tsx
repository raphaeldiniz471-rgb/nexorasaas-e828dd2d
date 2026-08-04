import { createFileRoute, redirect } from '@tanstack/react-router';
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute('/')({
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      throw redirect({ to: "/ai-builder" });
    }
    // Para usuários não logados, podemos mostrar a landing ou redirecionar para auth
    // O usuário pediu que abra diretamente o criador, então redirecionamos para auth
    // que por sua vez redirecionará de volta após o login.
    throw redirect({ to: "/auth" });
  },
});

