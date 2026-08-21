import { createFileRoute } from "@tanstack/react-router";
import { LegalPageShell } from "@/components/legal-page-shell";

export const Route = createFileRoute("/terms")({
  component: TermsPage,
  head: () => ({
    meta: [
      { title: "Termos de Serviço — Nexora" },
      {
        name: "description",
        content:
          "Termos de Serviço da Nexora: regras de uso da plataforma, contas, conteúdo gerado por IA, pagamentos e responsabilidades.",
      },
      {
        property: "og:title",
        content: "Termos de Serviço — Nexora",
      },
      {
        property: "og:description",
        content:
          "Termos de Serviço da Nexora: regras de uso da plataforma, contas, conteúdo gerado por IA, pagamentos e responsabilidades.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://mynexora.org/terms" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "Termos de Serviço — Nexora" },
      {
        name: "twitter:description",
        content:
          "Termos de Serviço da Nexora: regras de uso da plataforma, contas, conteúdo gerado por IA, pagamentos e responsabilidades.",
      },
    ],
    links: [
      { rel: "canonical", href: "https://mynexora.org/terms" },
    ],
  }),
});

function TermsPage() {
  return (
    <LegalPageShell title="Termos de Serviço" lastUpdated="21 de agosto de 2026">
      <section>
        <h2>1. Aceitação dos termos</h2>
        <p>
          Ao acessar ou usar a Nexora, você concorda com estes Termos de Serviço. Se não concordar com qualquer parte, não deve utilizar a plataforma. A Nexora é uma plataforma de infraestrutura para modelagem de regras de negócio, banco de dados, APIs, autenticação e publicação de aplicações empresariais.
        </p>
      </section>

      <section>
        <h2>2. Contas e cadastro</h2>
        <p>
          Para utilizar determinadas funcionalidades, você precisa criar uma conta. Você é responsável por manter a confidencialidade de suas credenciais e por todas as atividades realizadas em sua conta. A Nexora pode oferecer autenticação via Google OAuth; nesse caso, você também está sujeito aos termos do Google.
        </p>
      </section>

      <section>
        <h2>3. Uso permitido</h2>
        <p>Você se compromete a utilizar a Nexora de forma lícita e não:</p>
        <ul>
          <li>violar leis, regulamentos ou direitos de terceiros;</li>
          <li>enviar, armazenar ou processar conteúdo ilegal, ofensivo, difamatório ou prejudicial;</li>
          <li>tentar acessar, interferir ou danificar sistemas, dados ou contas de outros usuários;</li>
          <li>usar a plataforma para distribuir malware, spam ou realizar ataques cibernéticos;</li>
          <li>enganar ou manipular outros usuários por meio de aplicações geradas.</li>
        </ul>
      </section>

      <section>
        <h2>4. Projetos e conteúdo gerado por IA</h2>
        <p>
          A Nexora utiliza inteligência artificial para auxiliar na criação de aplicações, esquemas de dados, regras de negócio e interfaces. Você é responsável pelo conteúdo que insere, pelas configurações que escolhe e pela aplicação final publicada. A Nexora não garante que a aplicação gerada atenderá a todos os requisitos regulatórios específicos do seu setor.
        </p>
      </section>

      <section>
        <h2>5. Propriedade intelectual</h2>
        <p>
          Você mantém a propriedade do conteúdo que inserir na plataforma. A Nexora mantém a propriedade da própria plataforma, código, marcas, design e tecnologia. Sob o plano contratado, você recebe uma licença para usar as aplicações geradas conforme as funcionalidades contratadas.
        </p>
      </section>

      <section>
        <h2>6. Pagamentos e planos</h2>
        <p>
          Algumas funcionalidades podem estar sujeitas a planos pagos. Ao contratar um plano, você concorda com os valores, periodicidade e condições de pagamento informadas no momento da contratação. O não pagamento pode resultar na suspensão ou limitação do acesso.
        </p>
      </section>

      <section>
        <h2>7. Limitações de responsabilidade</h2>
        <p>
          A Nexora se esforça para manter a plataforma disponível, segura e funcional, mas não garante operação ininterrupta ou livre de erros. Na máxima extensão permitida pela lei, a responsabilidade da Nexora é limitada ao valor pago pelo serviço nos últimos 12 meses ou, para planos gratuitos, a zero.
        </p>
      </section>

      <section>
        <h2>8. Suspensão e encerramento</h2>
        <p>
          A Nexora pode suspender ou encerrar contas que violem estes Termos, representem risco de segurança ou atuem de forma fraudulenta. Você pode encerrar sua conta a qualquer momento, sujeito às condições de retenção de dados descritas na Política de Privacidade.
        </p>
      </section>

      <section>
        <h2>9. Alterações no serviço</h2>
        <p>
          A Nexora pode modificar, adicionar ou remover funcionalidades da plataforma a qualquer momento. Sempre que possível, comunicaremos alterações significativas com antecedência através da plataforma ou por e-mail.
        </p>
      </section>

      <section>
        <h2>10. Disposições gerais</h2>
        <p>
          Estes Termos são regidos pelas leis do Brasil. Caso alguma cláusula seja considerada inválida, as demais permanecem em vigor. A tolerância de qualquer violação não constitui renúncia ao direito de exigir o cumprimento futuro.
        </p>
      </section>

      <section>
        <h2>11. Contato</h2>
        <p>
          Dúvidas sobre estes Termos podem ser enviadas através do canal de suporte disponível na plataforma ou do e-mail indicado na página de contato da Nexora.
        </p>
      </section>
    </LegalPageShell>
  );
}
