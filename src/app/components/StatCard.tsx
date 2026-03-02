import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  icon: LucideIcon;
  label: string;
  value: string;
  unit?: string;
}

export function StatCard({ icon: Icon, label, value, unit }: StatCardProps) {
  return (
    <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm text-gray-600 mb-1">{label}</p>
          <div className="flex items-baseline gap-1">
            <span className="text-3xl font-semibold text-gray-900">{value}</span>
            {unit && <span className="text-sm text-gray-500">{unit}</span>}
          </div>
        </div>
        <div className="bg-blue-50 p-3 rounded-lg">
          <Icon className="size-6 text-blue-600" />
        </div>
      </div>
    </div>
  );
}
