import { createFileRoute } from "@tanstack/react-router";
import { ExperienceOnboarding } from "@/components/experience/onboarding";

export const Route = createFileRoute("/_authenticated/onboarding")({
  head: () => ({ meta: [
    { title: "Personalize sua Nexora" },
    { name: "description", content: "Configure seu nome, objetivos, estilo e idioma na Nexora." },
    { property: "og:title", content: "Personalize sua Nexora" },
    { property: "og:description", content: "Configure sua experiência Nexora." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: ExperienceOnboarding,
});