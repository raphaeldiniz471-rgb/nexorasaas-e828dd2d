import { renderEmail, EVENT_TEMPLATE } from "../src/lib/email/templates";
import { sendWithResend, defaultFrom } from "../src/lib/email/resend.server";
const { subject, html } = renderEmail(EVENT_TEMPLATE.USER_CREATED, {
  user_name: "Raphael", dashboard_url: "https://mynexora.org/area",
  pro_url: "https://mynexora.org/planos", current_year: 2026,
});
console.log("from:", defaultFrom(), "| subject:", subject, "| html:", html.length);
console.log(await sendWithResend({ to: "raphaeldiniz471@gmail.com", subject, html }));
