export type Phase =
  | 'IDLE'
  | 'READY_LOWER'
  | 'LOADING'
  | 'ACCEL_UP'
  | 'MOVING_UP'
  | 'DECEL_UP'
  | 'UPPER_ARRIVAL'
  | 'UNLOADING_UP'
  | 'READY_UPPER'
  | 'ACCEL_DOWN'
  | 'MOVING_DOWN'
  | 'DECEL_DOWN'
  | 'LOWER_ARRIVAL'
  | 'STOPPED'
  | 'ESTOP'
  | 'FAULT';

export type Direction = 'up' | 'down' | 'none';

export type Command =
  | { kind: 'start' }
  | { kind: 'uphill' }
  | { kind: 'downhill' }
  | { kind: 'stop' }
  | { kind: 'returnHome' }
  | { kind: 'estop' }
  | { kind: 'reset' }
  | { kind: 'resetDemo' }
  | { kind: 'speed'; scale: number }
  | { kind: 'auto'; enabled: boolean };

export interface SimState {
  phase: Phase;
  s: number;
  v: number;
  ropeTravel: number;
  direction: Direction;
  speedScale: number;
  autoDemo: boolean;
  autoStage: 'none' | 'toUpper' | 'dwellUpper' | 'toLower' | 'dwellLower' | 'done';
  dwellRemaining: number;
  swingAngle: number;
  swingRate: number;
  brakeEngaged: boolean;
  estopLatched: boolean;
  message: string;
  elapsed: number;
  arrivalFlash: number;
  motorAngle: number;
  bullAngle: number;
  returnAngle: number;
  guideAngle: number;
  trolleyWheelAngle: number;
  tripCount: number;
}

export interface DerivedGeometry {
  theta: number;
  cosTheta: number;
  sinTheta: number;
  planeDistance: number;
  lowerBull: Vec3;
  upperReturn: Vec3;
  bullRadius: number;
  returnRadius: number;
  guideRadius: number;
  laneOffset: number;
  lowerStopU: number;
  upperStopU: number;
  travelLength: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type CameraPresetId =
  | 'overview'
  | 'isometric'
  | 'front'
  | 'side'
  | 'top'
  | 'mountain'
  | 'upper'
  | 'lower'
  | 'motor'
  | 'bull'
  | 'return'
  | 'guides'
  | 'trolley'
  | 'cargo'
  | 'terminations'
  | 'follow';

export type VisualMode = 'realistic' | 'technical' | 'principle' | 'dimensions';

export interface ComponentInfo {
  id: string;
  name: string;
  category: string;
  purpose: string;
  note: string;
  preset: CameraPresetId;
  classification: string;
}
