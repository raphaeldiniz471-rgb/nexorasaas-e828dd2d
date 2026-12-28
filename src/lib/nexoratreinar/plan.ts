// Motor puro do Nexora Treinar: treino e dieta determinísticos a partir da anamnese.
export type NtProfile = {
  height_cm: number; weight_kg: number; age: number; sex: string; trains: boolean;
  days_per_week: number; intensity: string; level: string; goal: string; premium?: boolean;
};
export type Exercise = { name: string; sets: number; reps: string; rest: string };
export type WorkoutDay = { title: string; focus: string; exercises: Exercise[] };
export type Meal = { time: string; name: string; items: string[] };

const LIB: Record<string, string[]> = {
  peito: ["Supino reto", "Supino inclinado com halteres", "Crucifixo na máquina", "Flexão de braço"],
  costas: ["Puxada frontal", "Remada curvada", "Remada baixa", "Pulldown braço estendido"],
  pernas: ["Agachamento livre", "Leg press", "Cadeira extensora", "Mesa flexora", "Panturrilha em pé"],
  ombros: ["Desenvolvimento com halteres", "Elevação lateral", "Elevação frontal"],
  biceps: ["Rosca direta", "Rosca martelo"],
  triceps: ["Tríceps na polia", "Tríceps francês"],
  gluteos: ["Elevação pélvica", "Stiff", "Afundo"],
  core: ["Prancha", "Abdominal crunch"],
};

const SPLITS: Record<number, Array<[string, string[]]>> = {
  2: [["Corpo inteiro A", ["pernas", "peito", "costas", "core"]], ["Corpo inteiro B", ["gluteos", "ombros", "costas", "biceps", "triceps"]]],
  3: [["A — Peito, ombros e tríceps", ["peito", "ombros", "triceps"]], ["B — Costas e bíceps", ["costas", "biceps", "core"]], ["C — Pernas e glúteos", ["pernas", "gluteos"]]],
  4: [["A — Superiores (empurrar)", ["peito", "ombros", "triceps"]], ["B — Inferiores", ["pernas", "core"]], ["C — Superiores (puxar)", ["costas", "biceps"]], ["D — Glúteos e posterior", ["gluteos", "pernas"]]],
  5: [["A — Peito", ["peito", "triceps"]], ["B — Costas", ["costas", "biceps"]], ["C — Pernas", ["pernas"]], ["D — Ombros e core", ["ombros", "core"]], ["E — Glúteos e posterior", ["gluteos"]]],
};

export function buildWorkout(p: NtProfile): WorkoutDay[] {
  const days = Math.min(5, Math.max(2, p.days_per_week >= 6 ? 5 : p.days_per_week));
  const per = p.level === "avancado" ? 3 : p.level === "intermediario" ? 2 : 2;
  const sets = p.level === "iniciante" ? 3 : p.level === "intermediario" ? 4 : 4;
  const hyper = p.goal === "hipertrofia";
  const reps = hyper ? (p.level === "avancado" ? "6–10" : "8–12") : "12–15";
  const rest = hyper ? (p.intensity === "alta" ? "90s" : "60–90s") : "30–45s";
  const out = SPLITS[days].map(([title, groups]) => ({
    title,
    focus: groups.join(", "),
    exercises: groups.flatMap((g) => LIB[g].slice(0, g === "core" || g === "biceps" || g === "triceps" ? Math.min(2, per) : per)).map((name) => ({ name, sets: name === "Prancha" ? 3 : sets, reps: name === "Prancha" ? "30–45s" : reps, rest })),
  }));
  if (!hyper) out.forEach((d) => d.exercises.push({ name: "Cardio (esteira/bike)", sets: 1, reps: p.intensity === "alta" ? "25 min intervalado" : "20–30 min moderado", rest: "—" }));
  return out;
}

export function buildDiet(p: NtProfile) {
  const bmr = 10 * p.weight_kg + 6.25 * p.height_cm - 5 * p.age + (p.sex === "f" ? -161 : 5);
  const act = !p.trains ? 1.375 : p.days_per_week >= 5 ? 1.725 : p.days_per_week >= 3 ? 1.55 : 1.4;
  const tdee = bmr * act;
  const kcal = Math.round(p.goal === "hipertrofia" ? tdee + 300 : tdee - 450);
  const protein = Math.round(p.weight_kg * (p.goal === "hipertrofia" ? 2 : 2.2));
  const fat = Math.round(p.weight_kg * 0.8);
  const carbs = Math.max(50, Math.round((kcal - protein * 4 - fat * 9) / 4));
  const water = (p.weight_kg * 0.035).toFixed(1);
  const g = (base: number) => Math.round((base * kcal) / 2200 / 10) * 10;
  const meals: Meal[] = [
    { time: "07:00", name: "Café da manhã", items: [`${p.goal === "hipertrofia" ? 3 : 2} ovos mexidos`, `${g(60)} g de pão integral ou aveia`, "1 fruta"] },
    { time: "10:00", name: "Lanche", items: ["1 iogurte natural", `${g(30)} g de castanhas ou granola`] },
    { time: "12:30", name: "Almoço", items: [`${g(150)} g de frango, peixe ou carne magra`, `${g(150)} g de arroz ou batata`, "Feijão (1 concha)", "Salada à vontade"] },
    { time: "16:00", name: "Pré-treino", items: ["1 banana", `${g(40)} g de aveia ou pão`, "Café (opcional)"] },
    { time: "19:30", name: "Jantar", items: [`${g(150)} g de proteína magra`, `${g(100)} g de carboidrato (arroz, batata-doce ou macarrão)`, "Legumes cozidos"] },
    { time: "22:00", name: "Ceia", items: [p.goal === "hipertrofia" ? "Iogurte ou leite + 1 colher de pasta de amendoim" : "Chá + 1 iogurte natural"] },
  ];
  return { kcal, protein, carbs, fat, water, bmr: Math.round(bmr), meals };
}

export function bmi(p: NtProfile) { const h = p.height_cm / 100; return +(p.weight_kg / (h * h)).toFixed(1); }
