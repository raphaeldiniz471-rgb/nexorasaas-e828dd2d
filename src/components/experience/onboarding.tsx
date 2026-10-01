import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Check, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { useSettings } from "@/components/settings-provider";
import { EXPERIENCE_VERSION, LANGUAGES, type ExperienceStyle, type Language } from "@/lib/experience";
import { cn } from "@/lib/utils";

const USER_TYPES = ["Meu negócio", "Minha empresa", "Trabalho profissionalmente", "Projetos pessoais", "Estudos", "Criar conteúdo", "Quero conhecer a Nexora", "Outro"];
const ROLES = ["Proprietário", "Gestor", "Marketing", "Vendas", "Design", "Tecnologia", "Outro"];
const GOALS = ["Criar sites", "Criar páginas de vendas", "Criar criativos", "Criar PDFs", "Criar apresentações", "Criar cursos", "Automatizar tarefas", "Usar ferramentas de IA", "Criar projetos", "Marketing e vendas", "Outros"];
const STYLES: Array<{ value: ExperienceStyle; title: string; text: string }> = [
  { value: "professional", title: "Profissional", text: "Elegante, premium e sofisticada." },
  { value: "practical", title: "Prática", text: "Rápida, objetiva e focada em produtividade." },
  { value: "playful", title: "Lúdica", text: "Criativa, visual e interativa." },
];

export function ExperienceOnboarding() {
  const navigate = useNavigate();
  const { profile, setExperienceStyle, setLanguage, refreshExperience } = useSettings();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState(profile.display_name ?? "");
  const [userType, setUserType] = useState(profile.user_type ?? "");
  const [role, setRole] = useState(profile.role_context ?? "");
  const [goals, setGoals] = useState<string[]>(profile.primary_goals);
  const [style, setStyle] = useState<ExperienceStyle>(profile.experience_style);
  const [language, setLanguageState] = useState<Language>(profile.preferred_language);
  const canContinue = step === 0 ? name.trim().length >= 2 : step === 1 ? Boolean(userType) : step === 2 ? goals.length > 0 : true;

  const finish = async () => {
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setSaving(false); return; }
    const { error } = await supabase.from("profiles").update({
      display_name: name.trim(), full_name: name.trim(), user_type: userType, role_context: role || null,
      primary_goals: goals, experience_style: style, preferred_language: language,
      onboarding_completed: true, onboarding_version: EXPERIENCE_VERSION, onboarding_step: 5,
    }).eq("id", user.id);
    if (!error) { await refreshExperience(); await navigate({ to: "/dashboard", replace: true }); }
    setSaving(false);
  };

  return <main className="min-h-dvh bg-background text-foreground"><div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-5 py-6 sm:px-8">
    <header className="flex items-center justify-between"><span className="text-lg font-semibold">NEXORA</span><span className="text-sm text-muted-foreground">{step + 1} de 5</span></header>
    <Progress value={(step + 1) * 20} className="mt-4 h-1" />
    <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center py-10">
      {step === 0 && <div className="space-y-7"><div><Sparkles className="mb-3 h-7 w-7 text-primary"/><h1 className="text-3xl font-semibold sm:text-4xl">Como você gostaria de ser chamado?</h1><p className="mt-2 text-muted-foreground">Vamos personalizar a Nexora para você.</p></div><Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Seu nome" className="h-12 text-base" maxLength={80}/></div>}
      {step === 1 && <div className="space-y-6"><div><h1 className="text-3xl font-semibold sm:text-4xl">Como você pretende usar a Nexora?</h1><p className="mt-2 text-muted-foreground">Escolha a opção mais próxima da sua rotina.</p></div><div className="grid gap-3 sm:grid-cols-2">{USER_TYPES.map((item) => <Button key={item} variant={userType === item ? "default" : "outline"} className="h-auto min-h-12 justify-start whitespace-normal py-3" onClick={() => { setUserType(item); if (item !== "Minha empresa") setRole(""); }}>{item}</Button>)}</div>{userType === "Minha empresa" && <div className="flex flex-wrap gap-2">{ROLES.map((item) => <Button key={item} size="sm" variant={role === item ? "default" : "outline"} onClick={() => setRole(item)}>{item}</Button>)}</div>}</div>}
      {step === 2 && <div className="space-y-6"><div><h1 className="text-3xl font-semibold sm:text-4xl">O que você pretende fazer principalmente?</h1><p className="mt-2 text-muted-foreground">Você pode escolher mais de uma opção.</p></div><div className="grid gap-3 sm:grid-cols-2">{GOALS.map((item) => { const selected = goals.includes(item); return <Button key={item} variant={selected ? "default" : "outline"} className="h-12 justify-between" onClick={() => setGoals(selected ? goals.filter((goal) => goal !== item) : [...goals, item])}>{item}{selected && <Check/>}</Button>; })}</div></div>}
      {step === 3 && <div className="space-y-6"><h1 className="text-3xl font-semibold sm:text-4xl">Como você quer que a Nexora seja para você?</h1><div className="grid gap-4 md:grid-cols-3">{STYLES.map((item) => <Button key={item.value} variant="outline" onClick={() => { setStyle(item.value); void setExperienceStyle(item.value); }} className={cn("h-auto min-h-48 flex-col items-start justify-end whitespace-normal p-5 text-left", style === item.value && "border-primary bg-accent")}><span className="text-lg font-semibold">{item.title}</span><span className="mt-1 text-sm text-muted-foreground">{item.text}</span></Button>)}</div></div>}
      {step === 4 && <div className="space-y-6"><div><h1 className="text-3xl font-semibold sm:text-4xl">Qual idioma você prefere usar na Nexora?</h1><p className="mt-2 text-muted-foreground">A interface e a IA usarão este idioma como padrão.</p></div><div className="grid gap-3 sm:grid-cols-2">{LANGUAGES.map((item) => <Button key={item.value} variant={language === item.value ? "default" : "outline"} className="h-12 justify-between" onClick={() => { setLanguageState(item.value); void setLanguage(item.value); }}>{item.label}{language === item.value && <Check/>}</Button>)}</div></div>}
    </section>
    <footer className="flex justify-between border-t border-border pt-5"><Button variant="ghost" disabled={step === 0 || saving} onClick={() => setStep(step - 1)}><ArrowLeft/>Voltar</Button><Button disabled={!canContinue || saving} onClick={() => step === 4 ? void finish() : setStep(step + 1)}>{saving ? "Salvando…" : step === 4 ? "Entrar na Nexora" : "Continuar"}<ArrowRight/></Button></footer>
  </div></main>;
}