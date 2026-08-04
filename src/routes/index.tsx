import { createFileRoute, redirect } from '@tanstack/react-router';
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute('/')({
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    
    // Se logado, vai para o builder (porta de entrada padrão)
    if (data.session) {
      throw redirect({ to: "/ai-builder" });
    }
    
    // Se deslogado, manda para o auth para ele logar e ser redirecionado de volta
    throw redirect({ to: "/auth" });
  },
});


