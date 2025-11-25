import React from 'react';
import { SchoolType, type School } from '../types';
import { GraduationCap, Users, TrendingUp, Building2, X } from 'lucide-react';
import clsx from 'clsx';

interface SchoolCardProps {
  school: School;
  selected: boolean;
  onToggleSelect: (school: School) => void;
  colorIndex?: number; // Used to match chart colors
}

const TYPE_COLORS = {
  [SchoolType.PRIMAIRE]: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  [SchoolType.COLLEGE]: 'bg-blue-100 text-blue-800 border-blue-200',
  [SchoolType.LYCEE]: 'bg-purple-100 text-purple-800 border-purple-200',
};

const CHART_COLORS = ['border-blue-500', 'border-red-500', 'border-emerald-500'];

export const SchoolCard: React.FC<SchoolCardProps> = ({ school, selected, onToggleSelect, colorIndex }) => {
  return (
    <div 
      className={clsx(
        "relative p-4 rounded-xl border-2 transition-all duration-200 shadow-sm bg-white hover:shadow-md cursor-pointer group",
        selected && typeof colorIndex === 'number' ? CHART_COLORS[colorIndex] : "border-slate-100 hover:border-slate-300"
      )}
      onClick={() => onToggleSelect(school)}
    >
      <div className="flex justify-between items-start mb-2">
        <div>
          <span className={clsx("text-xs font-bold px-2 py-0.5 rounded-full uppercase tracking-wide", TYPE_COLORS[school.type])}>
            {school.type}
          </span>
          <span className="ml-2 text-xs font-medium text-slate-500 uppercase">{school.sector}</span>
        </div>
        {selected && (
          <div className="bg-slate-900 text-white p-1 rounded-full">
            <X size={12} />
          </div>
        )}
      </div>

      <h3 className="font-bold text-slate-900 leading-tight mb-1">{school.name}</h3>
      <p className="text-xs text-slate-500 mb-4 flex items-center gap-1">
        <Building2 size={12} />
        {school.address}
      </p>

      <div className="grid grid-cols-2 gap-3 text-sm">
        <div className="flex flex-col">
          <span className="text-xs text-slate-400">IPS</span>
          <span className="font-semibold text-slate-700 flex items-center gap-1">
             {school.stats.ips}
          </span>
        </div>
        <div className="flex flex-col">
          <span className="text-xs text-slate-400">Réussite</span>
          <span className="font-semibold text-slate-700 flex items-center gap-1">
            <GraduationCap size={14} className="text-slate-400" />
            {school.stats.reussiteExamen}%
          </span>
        </div>
        <div className="flex flex-col">
          <span className="text-xs text-slate-400">Effectifs</span>
          <span className="font-semibold text-slate-700 flex items-center gap-1">
            <Users size={14} className="text-slate-400" />
            {school.stats.effectifs}
          </span>
        </div>
        <div className="flex flex-col">
          <span className="text-xs text-slate-400">Valeur Ajoutée</span>
          <span className={clsx("font-semibold flex items-center gap-1", school.stats.valeurAjoutee >= 0 ? "text-green-600" : "text-red-500")}>
            <TrendingUp size={14} className={school.stats.valeurAjoutee >= 0 ? "text-green-600" : "text-red-500"} />
            {school.stats.valeurAjoutee > 0 ? '+' : ''}{school.stats.valeurAjoutee}
          </span>
        </div>
      </div>

      {school.type === SchoolType.COLLEGE && (
        <div className="mt-4 pt-4 border-t border-slate-100">
          <h4 className="text-xs font-bold text-slate-500 uppercase mb-2">Détails DNB (Brevet)</h4>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Taux de réussite</span>
              <span className="font-medium">
                {school.stats.dnb_taux_reussite}% 
                <span className={clsx("ml-1", (school.stats.dnb_va_taux_reussite || 0) >= 0 ? "text-green-600" : "text-red-500")}>
                  ({(school.stats.dnb_va_taux_reussite || 0) > 0 ? '+' : ''}{school.stats.dnb_va_taux_reussite})
                </span>
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Note à l'écrit</span>
              <span className="font-medium">
                {school.stats.dnb_note_ecrit}/20
                <span className={clsx("ml-1", (school.stats.dnb_va_note_ecrit || 0) >= 0 ? "text-green-600" : "text-red-500")}>
                  ({(school.stats.dnb_va_note_ecrit || 0) > 0 ? '+' : ''}{school.stats.dnb_va_note_ecrit})
                </span>
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Accès 6ème → 3ème</span>
              <span className="font-medium">{school.stats.dnb_taux_acces}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Taux de présence</span>
              <span className="font-medium">{school.stats.dnb_part_presents}%</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
