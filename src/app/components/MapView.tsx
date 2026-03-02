export function MapView() {
  return (
    <div className="relative w-full h-full bg-gradient-to-br from-blue-50 to-green-50 rounded-lg overflow-hidden border border-gray-200">
      {/* Map placeholder with decorative elements */}
      <div className="absolute inset-0 flex items-center justify-center">
        <svg className="w-full h-full opacity-20" viewBox="0 0 800 600" preserveAspectRatio="none">
          {/* Grid pattern */}
          <defs>
            <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#94a3b8" strokeWidth="0.5"/>
            </pattern>
          </defs>
          <rect width="800" height="600" fill="url(#grid)" />
        </svg>
      </div>
      
      {/* Track path visualization */}
      <svg className="absolute inset-0 w-full h-full" viewBox="0 0 800 600" preserveAspectRatio="xMidYMid meet">
        <path
          d="M 100 400 Q 200 300 300 350 T 500 280 T 700 250"
          fill="none"
          stroke="#3b82f6"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Start marker */}
        <circle cx="100" cy="400" r="8" fill="#10b981" stroke="white" strokeWidth="2" />
        {/* End marker */}
        <circle cx="700" cy="250" r="8" fill="#ef4444" stroke="white" strokeWidth="2" />
        
        {/* Waypoint markers */}
        <circle cx="300" cy="350" r="5" fill="#3b82f6" opacity="0.6" />
        <circle cx="500" cy="280" r="5" fill="#3b82f6" opacity="0.6" />
      </svg>
      
      {/* Map controls overlay */}
      <div className="absolute top-4 right-4 flex flex-col gap-2">
        <button className="bg-white p-2 rounded-lg shadow-md hover:bg-gray-50 transition-colors">
          <svg className="size-5 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
        </button>
        <button className="bg-white p-2 rounded-lg shadow-md hover:bg-gray-50 transition-colors">
          <svg className="size-5 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
          </svg>
        </button>
      </div>
      
      {/* Legend */}
      <div className="absolute bottom-4 left-4 bg-white/95 backdrop-blur-sm rounded-lg p-3 shadow-md">
        <div className="flex gap-4 text-xs">
          <div className="flex items-center gap-1.5">
            <div className="size-3 rounded-full bg-green-500"></div>
            <span className="text-gray-700">Start</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="size-3 rounded-full bg-red-500"></div>
            <span className="text-gray-700">End</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="h-0.5 w-4 bg-blue-500"></div>
            <span className="text-gray-700">Track</span>
          </div>
        </div>
      </div>
    </div>
  );
}
