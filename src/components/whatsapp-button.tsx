import { MessageCircle } from "lucide-react";

const WHATSAPP_URL =
  "https://wa.me/5521997002538?text=" +
  encodeURIComponent("Olá, vim pela Nexora e quero agendar uma avaliação.");

export function WhatsAppButton() {
  return (
    <a
      href={WHATSAPP_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="fixed bottom-6 right-6 z-50 inline-flex items-center gap-2 rounded-full bg-[#25D366] px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-[#25D366]/30 hover:scale-105 transition-transform"
    >
      <MessageCircle className="h-4 w-4" />
      Agendar Avaliação
    </a>
  );
}
