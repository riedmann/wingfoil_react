export function ElevationChart() {
  return (
    <div className="w-full h-full bg-white rounded-lg p-6 border border-gray-200">
      <h3 className="text-sm font-semibold text-gray-900 mb-4">Elevation Profile</h3>
      <div className="relative w-full h-full">
        <svg className="w-full h-full" viewBox="0 0 600 150" preserveAspectRatio="none">
          {/* Grid lines */}
          <line x1="0" y1="120" x2="600" y2="120" stroke="#e5e7eb" strokeWidth="1" />
          <line x1="0" y1="90" x2="600" y2="90" stroke="#e5e7eb" strokeWidth="1" />
          <line x1="0" y1="60" x2="600" y2="60" stroke="#e5e7eb" strokeWidth="1" />
          <line x1="0" y1="30" x2="600" y2="30" stroke="#e5e7eb" strokeWidth="1" />
          
          {/* Elevation area */}
          <defs>
            <linearGradient id="elevationGradient" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.05" />
            </linearGradient>
          </defs>
          
          <path
            d="M 0 120 L 0 110 L 50 95 L 100 85 L 150 70 L 200 65 L 250 55 L 300 50 L 350 60 L 400 70 L 450 80 L 500 90 L 550 100 L 600 105 L 600 120 Z"
            fill="url(#elevationGradient)"
          />
          
          <path
            d="M 0 110 L 50 95 L 100 85 L 150 70 L 200 65 L 250 55 L 300 50 L 350 60 L 400 70 L 450 80 L 500 90 L 550 100 L 600 105"
            fill="none"
            stroke="#3b82f6"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        
        {/* Y-axis labels */}
        <div className="absolute left-0 top-0 h-full flex flex-col justify-between text-xs text-gray-500 -ml-12">
          <span>1200m</span>
          <span>900m</span>
          <span>600m</span>
          <span>300m</span>
          <span>0m</span>
        </div>
      </div>
    </div>
  );
}
