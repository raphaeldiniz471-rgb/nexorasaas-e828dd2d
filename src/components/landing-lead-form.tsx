import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export function LandingLeadForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name || !email) return;
    setLoading(true);
    const { error } = await supabase.from("landing_leads").insert({
      name, email,
      whatsapp: whatsapp || null,
      source: "landing_hero",
      user_agent: typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 200) : null,
    } as never);
    setLoading(false);
    if (error) { toast.error("Não foi possível enviar. Tente novamente."); return; }
    // analytics event
    try {
      window.dispatchEvent(new CustomEvent("nexora:lead_captured", { detail: { source: "landing_hero" } }));
    } catch { /* noop */ }
    setDone(true);
    toast.success("Recebemos seu contato. Em breve entraremos em contato!");
  }

  if (done) {
    return (
      <div className="card-premium rounded-2xl p-6 text-center">
        <p className="text-lg font-medium">Obrigado! Recebemos seu contato.</p>
        <p className="text-sm text-muted-foreground mt-1">Vamos falar com você em breve.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="card-premium rounded-2xl p-6 grid gap-3 sm:grid-cols-2 max-w-3xl mx-auto">
      <Input required placeholder="Seu nome" value={name} onChange={(e) => setName(e.target.value)} minLength={1} maxLength={120} />
      <Input required type="email" placeholder="Seu e-mail" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={255} />
      <Input placeholder="WhatsApp (opcional)" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} maxLength={40} className="sm:col-span-2" />
      <Button type="submit" disabled={loading} className="sm:col-span-2 glow-sm">
        {loading ? "Enviando..." : "Quero começar com a Nexora"}
      </Button>
    </form>
  );
}
