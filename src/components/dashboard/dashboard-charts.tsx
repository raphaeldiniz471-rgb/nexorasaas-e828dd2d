import { motion } from "framer-motion";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell } from "recharts";

const PIE_DATA = [
  { name: "Sites", value: 40, color: "#8b5cf6" },
  { name: "IA", value: 25, color: "#06b6d4" },
  { name: "Criativos", value: 20, color: "#f59e0b" },
  { name: "Outros", value: 15, color: "#64748b" },
];

export function DashboardCharts({ lineData }: { lineData: any[] }) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <motion.div 
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        className="lg:col-span-2 rounded-3xl border border-border/40 bg-card/40 p-6"
      >
        <div className="flex justify-between items-center mb-6">
          <h3 className="font-bold text-lg">Evolução dos últimos 30 dias</h3>
          <select className="bg-muted/40 border border-border/60 rounded-lg px-2 py-1 text-[11px] outline-none">
            <option>IA Utilizada (%)</option>
            <option>Projetos</option>
          </select>
        </div>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={lineData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
              <XAxis 
                dataKey="d" 
                tick={{ fontSize: 10, fill: "#64748b" }} 
                axisLine={false}
                tickLine={false}
              />
              <YAxis 
                tick={{ fontSize: 10, fill: "#64748b" }} 
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  background: "rgba(15, 12, 26, 0.9)",
                  backdropFilter: "blur(8px)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  borderRadius: "16px",
                  fontSize: "12px",
                }}
              />
              <Line
                type="monotone"
                dataKey="Receitas"
                name="Uso"
                stroke="#8b5cf6"
                strokeWidth={3}
                dot={{ r: 4, fill: "#8b5cf6", strokeWidth: 2, stroke: "#fff" }}
                activeDot={{ r: 6, strokeWidth: 0 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </motion.div>

      <motion.div 
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        className="rounded-3xl border border-border/40 bg-card/40 p-6 flex flex-col"
      >
        <h3 className="font-bold text-lg mb-6">Distribuição de uso</h3>
        <div className="flex-1 flex flex-col justify-center">
          <div className="h-[220px] relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={PIE_DATA}
                  innerRadius={65}
                  outerRadius={85}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {PIE_DATA.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} stroke="none" />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <div className="text-3xl font-bold">65%</div>
              <div className="text-[10px] text-muted-foreground uppercase font-medium">Total</div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 mt-6">
            {PIE_DATA.map((item) => (
              <div key={item.name} className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} />
                <span className="text-xs text-muted-foreground">{item.name}</span>
                <span className="text-xs font-bold ml-auto">{item.value}%</span>
              </div>
            ))}
          </div>
        </div>
        <button className="text-xs text-violet-400 font-medium mt-6 hover:underline self-start">Ver mais ›</button>
      </motion.div>
    </div>
  );
}
