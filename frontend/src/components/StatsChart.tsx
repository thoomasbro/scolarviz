import React from 'react';
import { ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, Legend, Tooltip } from 'recharts';
import type { School } from '../types';

interface StatsChartProps {
  schools: School[];
}

const COLORS = ['#3b82f6', '#ef4444', '#10b981']; // Blue, Red, Emerald

export const StatsChart: React.FC<StatsChartProps> = ({ schools }) => {
  if (schools.length === 0) return null;

  // Normalize data for the chart
  // IPS: 60-160 -> normalize to 0-100 roughly
  // Reussite: 0-100 -> as is
  // VA: -5 to 5 -> shift to 0-100 (add 10, multiply by 5?) Let's simplify: simply map raw values for now and let user interpret, or normalize.
  // For readability, we will transform data into a "Score" out of 100 for visualization purposes.

  const data = [
    { subject: 'IPS (Social)', fullMark: 160 },
    { subject: 'Réussite (%)', fullMark: 100 },
    { subject: 'Valeur Ajoutée', fullMark: 20 }, // Artificial scale
    { subject: 'Effectifs (Scale)', fullMark: 1000 },
    { subject: 'Encadrement', fullMark: 100 },
  ];

  const chartData = data.map(dim => {
    const entry: Record<string, string | number> = { subject: dim.subject };
    schools.forEach((school) => {
      let val = 0;
      if (dim.subject === 'IPS (Social)') val = school.stats.ips;
      if (dim.subject === 'Réussite (%)') val = school.stats.reussiteExamen;
      if (dim.subject === 'Valeur Ajoutée') val = (school.stats.valeurAjoutee + 5) * 10; // Shift range [-5, 5] to [0, 100]
      if (dim.subject === 'Effectifs (Scale)') val = school.stats.effectifs / 10; // Scale down
      if (dim.subject === 'Encadrement') val = school.stats.personnel;
      
      entry[`school_${school.id}`] = val;
    });
    return entry;
  });

  return (
    <div className="w-full h-64">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart cx="50%" cy="50%" outerRadius="80%" data={chartData}>
          <PolarGrid stroke="#e2e8f0" />
          <PolarAngleAxis dataKey="subject" tick={{ fill: '#64748b', fontSize: 12 }} />
          <PolarRadiusAxis angle={30} domain={[0, 150]} tick={false} axisLine={false} />
          
          {schools.map((school, index) => (
            <Radar
              key={school.id}
              name={school.name}
              dataKey={`school_${school.id}`}
              stroke={COLORS[index % COLORS.length]}
              fill={COLORS[index % COLORS.length]}
              fillOpacity={0.3}
            />
          ))}
          <Legend />
          <Tooltip 
            contentStyle={{ backgroundColor: 'rgba(255, 255, 255, 0.95)', borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
};
