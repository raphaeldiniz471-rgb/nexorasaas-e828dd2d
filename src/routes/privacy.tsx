import { createFileRoute } from "@tanstack/react-router";
import { LegalPageShell } from "@/components/legal-page-shell";

export const Route = createFileRoute("/privacy")({
  component: PrivacyPage,
  head: () => ({
    meta: [
      { title: "Política de Privacidade — Nexora" },
      {
        name: "description",
        content:
          "Política de Privacidade da Nexora: entenda como coletamos, usamos, armazenamos e protegemos os seus dados.",
      },
      {
        property: "og:title",
        content: "Política de Privacidade — Nexora",
      },
      {
        property: "og:description",
        content:
          "Política de Privacidade da Nexora: entenda como coletamos, usamos, armazenamos e protegemos os seus dados.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://mynexora.org/privacy" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "Política de Privacidade — Nexora" },
      {
        name: "twitter:description",
        content:
          "Política de Privacidade da Nexora: entenda como coletamos, usamos, armazenamos e protegemos os seus dados.",
      },
    ],
    links: [
      { rel: "canonical", href: "https://mynexora.org/privacy" },
    ],
  }),
});

function PrivacyPage() {
  return (
    <LegalPageShell title="Política de Privacidade" lastUpdated="21 de agosto de 2026">
      <section>
        <h2>1. Introdução</h2>
        <p>
          A Nexora é uma plataforma de infraestrutura para criação de aplicações empresariais. Esta Política de Privacidade explica como coletamos, usamos, armazenamos, compartilhamos e protegemos as informações dos usuários que acessam ou utilizam a Nexora, incluindo dados fornecidos durante o login via Google OAuth.
        </p>
      </section>

      <section>
        <h2>2. Dados que coletamos</h2>
        <p>Coletamos os seguintes tipos de dados:</p>
        <ul>
          <li>
            <strong>Dados de cadastro e conta:</strong> nome, endereço de e-mail, identificador de usuário e informações fornecidas voluntariamente ao criar ou gerenciar projetos.
          </li>
          <li>
            <strong>Dados de autenticação:</strong> quando você escolhe entrar com Google OAuth, recebemos do provedor de identidade o nome, e-mail e identificador de conta, conforme autorizado por você na tela de consentimento do Google.
          </li>
          <li>
            <strong>Dados de uso da plataforma:</strong> logs de acesso, interações com funcionalidades, preferências de configuração e dados técnicos necessários para operação e segurança do serviço.
          </li>
          <li>
            <strong>Conteúdo gerado pelo usuário:</strong> descrições de projetos, documentos, regras de negócio, esquemas de dados e quaisquer outros materiais inseridos na plataforma para criação de aplicações.
          </li>
        </ul>
      </section>

      <section>
        <h2>3. Como usamos os dados</h2>
        <p>Utilizamos os dados para:</p>
        <ul>
          <li>fornecer, operar e manter a plataforma Nexora e as aplicações geradas;</li>
          <li>autenticar usuários e proteger o acesso às contas;</li>
          <li>processar pagamentos, faturamento e gestão de planos, quando aplicável;</li>
          <li>melhorar a experiência do usuário, corrigir erros e desenvolver novas funcionalidades;</li>
          <li>enviar comunicações operacionais, como alertas de segurança, atualizações ou respostas a suporte;</li>
          <li>garantir conformidade legal e prevenir fraudes ou abusos.</li>
        </ul>
      </section>

      <section>
        <h2>4. Google OAuth</h2>
        <p>
          A Nexora permite autenticação através do Google OAuth. Quando você utiliza essa opção, o Google compartilha conosco apenas os dados autorizados na tela de consentimento (normalmente nome, e-mail e identificador de conta). Não acessamos, armazenamos ou solicitamos a senha da sua conta Google.
        </p>
      </section>

      <section>
        <h2>5. Compartilhamento de dados</h2>
        <p>
          Não vendemos dados pessoais. Compartilhamos informações apenas com prestadores de serviço essenciais à operação da plataforma (infraestrutura em nuvem, processamento de pagamentos, provedores de autenticação e suporte), todos vinculados por obrigações de confidencialidade e segurança. Também podemos divulgar dados quando exigido por lei ou ordem judicial.
        </p>
      </section>

      <section>
        <h2>6. Segurança</h2>
        <p>
          Adotamos medidas técnicas e organizacionais para proteger os dados contra acesso não autorizado, alteração, divulgação ou destruição. Entre elas: criptografia em trânsito (TLS/HTTPS), isolamento de dados por ambiente (multi-tenant), políticas de acesso por perfil (RLS) e monitoramento contínuo.
        </p>
      </section>

      <section>
        <h2>7. Cookies e tecnologias similares</h2>
        <p>
          Utilizamos cookies e tecnologias similares para manter a sessão de autenticação, entender padrões de uso e melhorar a performance. Você pode gerenciar as preferências de cookies através do seu navegador.
        </p>
      </section>

      <section>
        <h2>8. Retenção e exclusão</h2>
        <p>
          Mantemos os dados pelo tempo necessário para prestar os serviços, cumprir obrigações legais e resolver disputas. Ao solicitar a exclusão da conta, removemos ou anonimizamos os dados pessoais, salvo quando a legislação exigir a retenção.
        </p>
      </section>

      <section>
        <h2>9. Seus direitos</h2>
        <p>Você pode, a qualquer momento:</p>
        <ul>
          <li>acessar, corrigir ou atualizar seus dados de cadastro;</li>
          <li>solicitar a exclusão da sua conta e dos dados pessoais;</li>
          <li>revogar o acesso do Google OAuth através das configurações da sua conta Google;</li>
          <li>entrar em contato conosco para dúvidas ou exercer seus direitos.</li>
        </ul>
      </section>

      <section>
        <h2>10. Contato</h2>
        <p>
          Para questões sobre privacidade, entre em contato conosco pelo canal de suporte disponível na plataforma ou pelo e-mail indicado na página de contato da Nexora.
        </p>
      </section>

      <section>
        <h2>11. Alterações nesta política</h2>
        <p>
          Podemos atualizar esta Política de Privacidade periodicamente. A data da última revisão aparece no topo da página. Alterações significativas serão comunicadas aos usuários por meio da plataforma ou por e-mail.
        </p>
      </section>
    </LegalPageShell>
  );
}
