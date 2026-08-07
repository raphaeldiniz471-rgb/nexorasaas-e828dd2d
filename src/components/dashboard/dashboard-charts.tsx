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
    <div className="grid gap-6 lg:grid-cols-3">
      <motion.div 
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        className="lg:col-span-2 rounded-[32px] border border-white/5 bg-[#0f0c1a]/60 backdrop-blur-xl p-8 shadow-2xl"
      >
        <div className="flex justify-between items-center mb-8">
          <h3 className="font-bold text-xl text-white">Evolução dos últimos 30 dias</h3>
          <select className="bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-xs text-gray-400 outline-none">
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
                tick={{ fontSize: 11, fill: "#64748b" }} 
                axisLine={false}
                tickLine={false}
              />
              <YAxis 
                tick={{ fontSize: 11, fill: "#64748b" }} 
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  background: "rgba(15, 12, 26, 0.95)",
                  backdropFilter: "blur(12px)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  borderRadius: "20px",
                  fontSize: "12px",
                }}
              />
              <Line
                type="monotone"
                dataKey="Receitas"
                name="Uso"
                stroke="#8b5cf6"
                strokeWidth={4}
                dot={{ r: 5, fill: "#0f0c1a", strokeWidth: 3, stroke: "#8b5cf6" }}
                activeDot={{ r: 7, strokeWidth: 0 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </motion.div>

      <motion.div 
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        className="rounded-[32px] border border-white/5 bg-[#0f0c1a]/60 backdrop-blur-xl p-8 flex flex-col shadow-2xl"
      >
        <h3 className="font-bold text-xl text-white mb-8">Distribuição de uso</h3>
        <div className="flex-1 flex flex-col justify-center items-center">
          <div className="h-[240px] w-[240px] relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={PIE_DATA}
                  innerRadius={80}
                  outerRadius={100}
                  paddingAngle={8}
                  dataKey="value"
                  stroke="none"
                >
                  {PIE_DATA.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <div className="text-4xl font-bold text-white">65%</div>
              <div className="text-[11px] text-gray-500 uppercase tracking-widest font-bold">Total</div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 w-full mt-8">
            {PIE_DATA.map((item) => (
              <div key={item.name} className="flex items-center gap-3">
                <div className="h-3 w-3 rounded-full" style={{ backgroundColor: item.color }} />
                <span className="text-sm text-gray-400">{item.name}</span>
                <span className="text-sm font-bold text-white ml-auto">{item.value}%</span>
              </div>
            ))}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
