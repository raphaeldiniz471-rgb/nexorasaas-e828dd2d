import agenteDeTransito from "@/assets/course-covers/agente-de-transito.jpg.asset.json";
import bombeiroMilitar from "@/assets/course-covers/bombeiro-militar.jpg.asset.json";
import camarasMunicipais from "@/assets/course-covers/camaras-municipais.jpg.asset.json";
import guardaMunicipal from "@/assets/course-covers/guarda-municipal.jpg.asset.json";
import inss from "@/assets/course-covers/inss.jpg.asset.json";
import policiaCivil from "@/assets/course-covers/policia-civil.jpg.asset.json";
import policiaFederal from "@/assets/course-covers/policia-federal.jpg.asset.json";
import policiaPenal from "@/assets/course-covers/policia-penal.jpg.asset.json";
import policiaRodoviariaFederal from "@/assets/course-covers/policia-rodoviaria-federal.jpg.asset.json";
import prefeituras from "@/assets/course-covers/prefeituras.jpg.asset.json";
import tecnicoAdministrativo from "@/assets/course-covers/tecnico-administrativo.jpg.asset.json";
import tribunais from "@/assets/course-covers/tribunais.jpg.asset.json";

export function normalizeCourseName(name: string) {
  return name.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
}

const COURSE_COVERS: Record<string, string> = {
  "policia federal": policiaFederal.url,
  "policia rodoviaria federal": policiaRodoviariaFederal.url,
  "agente de transito": agenteDeTransito.url,
  "bombeiro militar": bombeiroMilitar.url,
  "policia penal": policiaPenal.url,
  "policia civil": policiaCivil.url,
  "guarda municipal": guardaMunicipal.url,
  "camaras municipais": camarasMunicipais.url,
  prefeituras: prefeituras.url,
  tribunais: tribunais.url,
  inss: inss.url,
  "tecnico administrativo": tecnicoAdministrativo.url,
};

export function getCourseCover(name: string, coverUrl?: string | null) {
  return coverUrl?.trim() || COURSE_COVERS[normalizeCourseName(name)] || null;
}