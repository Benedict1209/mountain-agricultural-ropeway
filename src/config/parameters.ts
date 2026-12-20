export type Classification = 'UPR' | 'UPA' | 'UNC' | 'ILL' | 'ENG' | 'PVAL';

/**
 * Centralised engineering parameter registry.
 *
 * Internal units: metres, radians, seconds, m/s, m/s^2.
 * Display units: feet / metres, converted at the UI boundary.
 *
 * Classification key
 *  UPR  user requirement (fixed)
 *  UPA  user provided, approximate
 *  UNC  unconfirmed - must NOT be silently resolved
 *  ILL  illustrative digital assumption (scene definition, not hardware)
 *  ENG  engineering calculation required before any real build
 *  PVAL professional validation required
 *
 * NOTHING in this file is a hardware specification. The mechanical values
 * define a kinematic illustration only. Motor power, payload rating, rope
 * tension and certification are deliberately left null.
 */
export const params = {
  site: {
    /** UPA ~100 ft site radius. This is the site boundary, NOT the ropeway span. */
    radius: 30.48,
    /** ILL ground plane extent */
    groundExtent: 700,
  },

  mountain: {
    /** ILL hill centre (engineering x,y). The upper terminal sits on its bench. */
    centreX: 5.0,
    centreY: 0.0,
    baseRadiusX: 3.35,
    baseRadiusY: 2.95,
    /** UPA at the top end of the stated 10-15 ft range: 3.35 m = 11.0 ft. */
    height: 3.35,
    /** ILL terminal bench cut elevation, 0.12 m below the station deck top. */
    benchElevation: 2.8,
    benchCentreX: 3.55,
    benchCentreY: 0.1,
    benchRadiusX: 1.95,
    benchRadiusY: 1.72,
    /**
     * UNC The brief also referenced a 10-15 ft (3.05-4.57 m) mountain width.
     * The illustrative footprint below is larger so the hill reads as natural
     * terrain rather than a cone. The discrepancy is deliberately NOT hidden:
     * it is surfaced in the legend and in BUILD_REPORT.md.
     */
    footprintNote:
      'Illustrative base footprint ~6.7 x 5.9 m, larger than the unconfirmed 10-15 ft (3.0-4.6 m) width reference. Unresolved.',
  },

  terminal: {
    lower: {
      /** ILL lower station x. */
      x: -11.0,
      /** UPA 3.02 ft deck, inside the stated 3-4 ft lower-terminal range. */
      deckElevation: 0.92,
      /** ILL deck u-span (uA -1.3 .. uD 3.0) covering the guides, stop and limit switches. */
      deckLength: 4.3,
      deckWidth: 2.4,
      /** ILL bull-wheel centre height above ground; flange underside clears the deck. */
      bullCentreZ: 1.7,
    },
    upper: {
      /** ILL upper station centre, vertically above the upper return wheel. */
      x: 3.6,
      /** ILL upper station deck sits on the cut bench and clears the hill behind it. */
      deckElevation: 3.1,
      deckLength: 3.2,
      deckWidth: 2.4,
    },
  },

  ropeway: {
    /** ILL horizontal distance between wheel centres (47.9 ft). NOT the 100 ft site radius. */
    wheelCentreSpanHorizontal: 14.6,
    /** ILL rise between wheel centres -> working-plane incline 9.53 deg. */
    haulPlaneRise: 2.45,
    /**
     * ILL lateral spacing from the machine centreline to each of the two
     * parallel track-rope lanes (lane A at -laneOffset, lane B at +laneOffset).
     * Equals the bull and return wheel pitch radii so the long uphill and
     * downhill haul-rope legs are true straight tangents.
     * Phase 3B illustrative enlarged value, pending final mechanical design.
     */
    laneOffset: 0.55,
    /**
     * ILL normal offset of both fixed track ropes above the haul-rope plane.
     * Clearance is axial (along the working-plane normal): this offset must
     * clear the wheel-stack half-widths plus the track-rope radius, including
     * the free-span sag; it is not a lateral wheel-rim clearance.
     */
    trackRopeOffsetNormal: 0.38,
    /** ILL visual sag of both fixed track ropes, free span only. */
    trackSag: 0.12,
    sagStartU: 2.28,
    sagEndMargin: 0.7,
    /** ILL track-rope anchor saddles, outboard of both wheel stations. */
    lowerSaddleU: -1.15,
    upperSaddleMargin: 1.15,
    /**
     * ILL carrier travel stops, clear of the lower routing guides and upper
     * support rollers. Phase 3B: the lower stop sits 0.6 m past the A2
     * routing wheel so the parked basket and hanger clear the guide rims
     * (measured >= 59 mm) instead of interpenetrating them.
     */
    lowerStopU: 2.8,
    upperStopMarginU: 1.95,
  },

  rope: {
    /** ENG provisional illustrative diameters; real rope selection TBD. */
    trackDiameter: 0.024,
    haulDiameter: 0.012,
    /** ILL world period of the haul-rope flow markers. */
    markerPeriod: 1.8,
    /** ILL number of strands shown in the technical rope shader. */
    layPeriod: 0.09,
  },

  drive: {
    /**
     * ILL bull wheel pitch radius = lane offset (illustrative enlarged wheel,
     * not a final hardware dimension).
     */
    bullPitchRadius: 0.55,
    /** ILL overall rim/groove/flange axial width. */
    bullWidth: 0.12,
    /** ILL raised retaining-flange height above the rope pitch radius. */
    bullFlangeHeight: 0.06,
    /** ILL radial spoke count (visual assumption, not a manufacturing detail). */
    bullSpokes: 8,
    /**
     * ILL lower-station routing / deflection guide wheel pitch radius.
     * Four routing wheels (two per lane) form the downhill over/under route.
     */
    guidePitchRadius: 0.14,
    guideWidth: 0.07,
    guideFlangeHeight: 0.035,
    guideSpokes: 5,
    /**
     * ILL downhill routing guide centres in rope-frame (u, v), solved so the
     * loop closes with straight lane legs at v = -/+laneOffset:
     *   bull(CCW) -> A1(over,CW) -> A2(under,CCW) -> return(CCW) ->
     *   B1(over,CCW) -> B2(under,CW) -> bull.
     * A2's exit and B1's entry are the long straight lane legs.
     */
    guideRouting: {
      a1: { u: 1.39, v: -0.51 },
      a2: { u: 1.797, v: -0.41 },
      b1: { u: 1.434, v: 0.41 },
      b2: { u: 1.096, v: 0.57 },
    },
    /**
     * ILL uphill support roller positions, measured downhill from the upper
     * return-wheel centre (u = planeDistance - offset). Two per lane; each
     * roller sits outboard of its lane so the straight haul rope rests on it
     * with zero wrap. These are tangent supports, not loop circles.
     */
    guideSupportOffsets: [1.5, 0.98] as const,
    /** ILL drive train scene dimensions. */
    motorShaftRadius: 0.085,
    motorLength: 0.66,
    motorBodyRadius: 0.17,
    gearboxRatio: 20,
    brakeDiscRadius: 0.15,
    brakeDiscThickness: 0.022,
    couplingRadius: 0.075,
    gearboxWidth: 0.3,
    gearboxHeight: 0.28,
  },

  returnWheel: {
    /** ILL upper return wheel pitch radius = lane offset (illustrative enlarged wheel). */
    pitchRadius: 0.55,
    width: 0.12,
    flangeHeight: 0.06,
    spokes: 8,
  },

  trolley: {
    /**
     * ILL clearly-labelled enlarged grooved/flanged wheels. These are
     * illustrative presentation dimensions, not selected commercial wheels.
     */
    wheelRadius: 0.12,
    wheelbase: 0.38,
    frameLength: 0.58,
    frameWidth: 0.22,
    frameHeight: 0.2,
    /** ILL grip drop below the track rope centreline, equals track offset. */
    gripDrop: 0.38,
    gripLateral: 0,
    clampLength: 0.16,
    /**
     * ILL placeholder retention (hold-down) geometry until the final
     * offset retention / anti-derailment detail is mechanically confirmed.
     */
    retentionGap: 0.03,
    retentionThickness: 0.016,
    retentionWidth: 0.05,
  },

  carrier: {
    pivotDrop: 0.1,
    /**
     * ILL hanger bar length. Phase 3B: 0.26 -> 0.325 m drops the basket 65 mm
     * so the basket's rear-wall top slat passes below the haul rope (which
     * runs ~39 mm inside the old top slat at the rear of the load) instead of
     * grazing through it.
     */
    hangerLength: 0.325,
    basketDepth: 0.28,
    basketLength: 0.58,
    basketWidth: 0.44,
    swingClampDeg: 5,
    swingDamping: 0.32,
    effectivePendulumLength: 0.5,
  },

  payload: {
    /** UPR nominal target only, not a verified safe working load. */
    maxKg: 200,
    defaultDescendingKg: 200,
    defaultAscendingKg: 150,
    /** ILL standard gravity used only for idealized demonstration calculations. */
    gravity: 9.81,
  },

  sim: {
    /** ILL simulated line speed. Not a design speed. */
    nominalSpeed: 0.3,
    accel: 0.25,
    decel: 0.25,
    emergencyDecel: 2.0,
    speedScales: [0.5, 1, 2, 4] as const,
    dwellSeconds: 1.6,
    /**
     * ILL rest threshold for reset commands. A safety reset or demo reset is
     * refused while the monitored line speed exceeds this value, so a reset can
     * never teleport a machine that is still moving or still braking.
     */
    restSpeed: 0.01,
    /** s bounded per-frame simulation delta (wall-clock, before time scaling). */
    maxFrameDelta: 0.05,
    /** ILL hanger swing excitation gain. */
    swingGain: 0.55,
    /**
     * ILL simulated overspeed governor trip threshold, as a multiple of the
     * unscaled nominal line speed. The 0.5x/1x/2x/4x speed presets are time
     * scaling only and never change the monitored physical line speed.
     */
    overspeedFactor: 1.25,
    /**
     * ILL debug fault-injection target as a multiple of the unscaled nominal
     * line speed. Forces the drive past the trip threshold so the simulated
     * overspeed protection can be demonstrated.
     */
    faultSpeedFactor: 1.6,
  },

  /**
   * Preliminary design inputs agreed for PHASE 2. These are targets and
   * questions to carry into engineering review, NOT validated ratings.
   */
  designInputs: {
    agriculturalPayloadTargetKg: 200,
    payloadStatus: 'Provisional target — pending confirmation and engineering validation; not a validated load rating',
    spanFtApprox: 48,
    spanStatus: 'Illustrative horizontal wheel-centre span ≈ 14.6 m (47.9 ft); not a surveyed dimension',
    siteRadiusFtApprox: 100,
    siteStatus: 'Reference site boundary only — not the ropeway span',
    mountainHeightRangeFt: '10–15',
    lowerTerminalHeightRangeFt: '3–4',
    electricalSupply: 'Not yet confirmed — voltage, phases, frequency, fault level and supply capacity to be verified on site',
    operatingSpeed: 'Not yet confirmed — the simulated 0.30 m/s line speed is illustrative only',
    budgetProjectMinLakh: 9.0,
    budgetProjectTargetLakh: 9.5,
    budgetProjectMaxLakh: 10.0,
    budgetCombinedProgrammeLakh: 15.0,
    note: 'Payload target (200 kg) is the goods payload only and excludes the carrier, hanger and rigging dead mass. Total suspended moving mass must be calculated once carrier dead weight is selected.',
  },

  /**
   * Every value here is intentionally null. These are the numbers a supplier
   * would have to supply and a professional engineer would have to validate.
   * They are never invented anywhere in this prototype.
   */
  engineering: {
    payloadCapacityKg: null as number | null,
    carrierDeadWeightKg: null as number | null,
    motorPowerKw: null as number | null,
    motorTorqueNm: null as number | null,
    brakeHoldingTorqueNm: null as number | null,
    gearboxRatingNm: null as number | null,
    trackRopeTensionKn: null as number | null,
    haulRopeTensionKn: null as number | null,
    foundationLoadsKn: null as number | null,
    towerFootingDesign: null as string | null,
    slopeStabilityFos: null as number | null,
    windLoad: null as number | null,
    ropeCertification: null as string | null,
  },

  budget: {
    /** UPR combined budget across the two hardware projects (this ropeway + the other hardware project). */
    combinedLakh: 15.0,
    projectMinLakh: 9.0,
    projectTargetLakh: 9.5,
    projectMaxLakh: 10.0,
    projectCurrency: 'INR',
  },
} as const;

export const FOOT_TO_M = 0.3048;
export const ft = (feet: number): number => feet * FOOT_TO_M;
export const mToFt = (m: number): number => m / FOOT_TO_M;
export const DEG = Math.PI / 180;
export const RAD = 180 / Math.PI;
