import { LucideIcon } from "lucide-react";

interface StatCardProps {
  icon: LucideIcon;
  iconColor?: "blue" | "green" | "purple";
  label: string;
  value: string | number;
  unit?: string;
}

const colorClasses = {
  blue: {
    bg: "bg-blue-50",
    icon: "text-blue-600",
  },
  green: {
    bg: "bg-green-50",
    icon: "text-green-600",
  },
  purple: {
    bg: "bg-purple-50",
    icon: "text-purple-600",
  },
};

export function StatCard({
  icon: Icon,
  iconColor = "blue",
  label,
  value,
  unit,
}: StatCardProps) {
  const colors = colorClasses[iconColor];

  return (
    <div className="bg-white rounded-lg p-2 shadow-sm border border-gray-200">
      <div className="flex items-center gap-3">
        <div className={`${colors.bg} p-3 rounded-lg`}>
          <Icon className={`size-6 ${colors.icon}`} />
        </div>
        <div>
          <p className="text-xs text-gray-600">{label}</p>
          <p className="text-xl font-semibold text-gray-900">
            {value}
            {unit && ` ${unit}`}
          </p>
        </div>
      </div>
    </div>
  );
}
