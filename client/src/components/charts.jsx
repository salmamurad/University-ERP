import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "./ui.jsx";

const PALETTE = ["#0f766e", "#2563eb", "#f59e0b", "#dc2626", "#7e22ce", "#0891b2", "#65a30d", "#db2777"];

export function SimpleBarChart({
  data,
  xKey,
  yKey,
  name,
  color = "#0f766e",
  height = 250,
  layout = "horizontal",
}) {
  if (!data || data.length === 0) {
    return <div className="chart-empty"><EmptyState title="No data to display" description="Charts update as soon as records are created." /></div>;
  }

  if (layout === "vertical") {
    return (
      <div style={{ width: "100%", height }}>
        <ResponsiveContainer>
          <BarChart data={data} layout="vertical" margin={{ top: 6, right: 16, bottom: 6, left: 8 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} />
            <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: "#64748b" }} />
            <YAxis dataKey={xKey} type="category" width={130} tick={{ fontSize: 11, fill: "#64748b" }} />
            <Tooltip cursor={{ fill: "#f8fafc" }} />
            <Bar dataKey={yKey} name={name || yKey} fill={color} radius={[0, 6, 6, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  }

  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey={xKey} tick={{ fontSize: 12, fill: "#64748b" }} />
          <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#64748b" }} />
          <Tooltip cursor={{ fill: "#f8fafc" }} />
          <Bar dataKey={yKey} name={name || yKey} fill={color} radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DonutChart({
  data,
  nameKey = "status",
  valueKey = "count",
  height = 250,
}) {
  if (!data || data.length === 0) {
    return <div className="chart-empty"><EmptyState title="No data to display" description="Charts update as soon as records are created." /></div>;
  }

  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer>
        <PieChart>
          <Pie
            data={data}
            dataKey={valueKey}
            nameKey={nameKey}
            cx="50%"
            cy="50%"
            innerRadius={55}
            outerRadius={85}
            paddingAngle={3}
            label
          >
            {data.map((entry, index) => (
              <Cell key={`${entry[nameKey]}-${index}`} fill={PALETTE[index % PALETTE.length]} />
            ))}
          </Pie>
          <Tooltip />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
