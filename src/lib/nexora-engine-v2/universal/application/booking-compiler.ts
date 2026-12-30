import { renderBookingApp, type BookingSpec } from "../../booking";
import type { V2Input } from "../../index";
import type { UniversalIR } from "../../ir/schema";
import type { UniversalContract, UniversalCreation } from "../../universal-engine";

export function isBookingApplication(ir: UniversalIR): boolean {
  return ir.application?.lane === "booking";
}

/** Compila somente os dados declarados no IR validado, reutilizando o executor nativo. */
export function compileUniversalBooking(
  ir: UniversalIR,
  input: V2Input,
  contract: UniversalContract,
): UniversalCreation {
  const application = ir.application;
  if (application?.lane !== "booking") {
    return { ok: false, reason: "INVALID_BOOKING_CONTRACT", stages: ["universal:ir"], contract };
  }

  const booking = application.booking;
  const bookingServices = booking.services.length
    ? booking.services
    : [{ name: "Atendimento Geral", minutes: 30, priceCents: null, priceBrl: null, category: null }];

  if (
    booking.hours.open >= booking.hours.close ||
    bookingServices.some((service) => service.minutes < 10 || service.minutes > 480)
  ) {
    return { ok: false, reason: "INVALID_BOOKING_CONTRACT", stages: ["universal:ir"], contract };
  }

  const spec: BookingSpec = {
    brand: application.brand,
    tagline: application.tagline,
    services: bookingServices.map((service) => ({
      name: service.name,
      price: service.priceCents != null ? service.priceCents / 100 : null,
      minutes: service.minutes,
      category: service.category,
    })),
    staff: booking.staff.map((member) => ({ name: member.name, role: member.role })),
    open: booking.hours.open,
    close: booking.hours.close,
    closed: booking.closedDays,
    wa: booking.whatsapp ?? "",
    source: "nativo",
  };

  const html = renderBookingApp(spec, {
    prompt: input.prompt,
    hero: input.visuals?.hero ?? null,
  });
  const matches = [...html.matchAll(/<script type="application\/json" id="bk-data">([\s\S]*?)<\/script>/g)];
  if (
    matches.length !== 1 ||
    !matches[0]?.[1] ||
    !html.includes('<body data-app="booking">')
  ) {
    return {
      ok: false,
      reason: "INVALID_BOOKING_MANIFEST",
      stages: ["universal:ir", "universal:application", "universal:booking"],
      contract,
    };
  }

  try {
    JSON.parse(matches[0][1]);
  } catch {
    return {
      ok: false,
      reason: "INVALID_BOOKING_MANIFEST",
      stages: ["universal:ir", "universal:application", "universal:booking"],
      contract,
    };
  }

  return {
    ok: true,
    html,
    stages: ["universal:ir", "universal:application", "universal:booking", "gate"],
    repaired: [],
    contract,
  };
}
