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

/** Which of the two stationary parallel track-rope lanes a cart runs on. */
export type Lane = 'A' | 'B';

export type FaultKind = 'overspeed';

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
  | { kind: 'auto'; enabled: boolean }
  | { kind: 'injectFault'; fault: FaultKind };

export interface SimState {
  phase: Phase;
  /** Cart A arc-length travel along lane A (0 = lower stop, travelLength = upper stop). */
  s: number;
  /** Cart B arc-length travel along lane B; synchronized counter-motion: travelLength - s. */
  sB: number;
  /** Signed line speed for cart A (+ uphill, - downhill). Cart B moves at -v. */
  v: number;
  ropeTravel: number;
  direction: Direction;
  speedScale: number;
  autoDemo: boolean;
  autoStage: 'none' | 'toUpper' | 'dwellUpper' | 'toLower' | 'dwellLower' | 'done';
  dwellRemaining: number;
  swingAngle: number;
  swingRate: number;
  swingAngleB: number;
  swingRateB: number;
  brakeEngaged: boolean;
  estopLatched: boolean;
  /** Simulated overspeed protection latch; blocks drive until Safety reset. */
  overspeedLatched: boolean;
  /** True while the debug fault injection is driving the line above the trip threshold. */
  faultInjection: boolean;
  overspeedTripCount: number;
  message: string;
  /** Wall-clock seconds since the controller was created (not time-scaled). */
  elapsed: number;
  arrivalFlash: number;
  motorAngle: number;
  bullAngle: number;
  returnAngle: number;
  /** CCW-positive guide sheave rotation magnitude; guide B rotates CW (-value). */
  guideAngle: number;
  trolleyWheelAngle: number;
  trolleyWheelAngleB: number;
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
  | 'cartA'
  | 'cartB'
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
