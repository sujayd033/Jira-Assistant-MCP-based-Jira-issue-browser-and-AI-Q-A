export const dashboardStats = [
  { label: 'Products inspected', value: '1,284', delta: '+18.2%', tone: 'violet' },
  { label: 'Good products', value: '1,104', delta: '86.0% yield', tone: 'emerald' },
  { label: 'Defective products', value: '180', delta: '14.0% defect rate', tone: 'amber' },
  { label: 'Avg. confidence', value: '94.6%', delta: 'Across detections', tone: 'violet' },
]

export const inspectionActivity = [
  { time: '08:00', inspected: 68, defective: 8 },
  { time: '09:00', inspected: 96, defective: 12 },
  { time: '10:00', inspected: 121, defective: 14 },
  { time: '11:00', inspected: 140, defective: 18 },
  { time: '12:00', inspected: 112, defective: 13 },
  { time: '13:00', inspected: 154, defective: 21 },
  { time: '14:00', inspected: 173, defective: 17 },
  { time: '15:00', inspected: 159, defective: 15 },
]

export const defectDistribution = [
  { name: 'Scratch', value: 54, color: '#8b5cf6' },
  { name: 'Crack', value: 38, color: '#a78bfa' },
  { name: 'Dent', value: 29, color: '#fbbf24' },
  { name: 'Contamination', value: 22, color: '#f472b6' },
  { name: 'Missing part', value: 18, color: '#34d399' },
  { name: 'Other', value: 19, color: '#94a3b8' },
]

export const inspectionRecords = [
  {
    id: 'INS-1048',
    product: 'Gear housing A12',
    timestamp: 'Today · 14:32',
    defectType: 'Scratch',
    confidence: '98.2%',
    status: 'Defective',
    model: 'AnomalyNet v0.3 (simulated)',
  },
  {
    id: 'INS-1047',
    product: 'Bracket assembly B07',
    timestamp: 'Today · 14:18',
    defectType: 'None',
    confidence: '99.1%',
    status: 'Good',
    model: 'AnomalyNet v0.3 (simulated)',
  },
  {
    id: 'INS-1046',
    product: 'Sensor cover C22',
    timestamp: 'Today · 13:54',
    defectType: 'Contamination',
    confidence: '96.4%',
    status: 'Review required',
    model: 'AnomalyNet v0.3 (simulated)',
  },
  {
    id: 'INS-1045',
    product: 'Gear housing A12',
    timestamp: 'Today · 13:31',
    defectType: 'Crack',
    confidence: '97.8%',
    status: 'Defective',
    model: 'AnomalyNet v0.3 (simulated)',
  },
]
