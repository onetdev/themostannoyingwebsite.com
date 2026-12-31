import { trafficConfig } from './traffic';

export const renderConfig = {
  glb: {
    basePath: '/assets/egg-tower/models',
    /** Cache-busting revision appended to every GLB URL; bump on re-export. */
    version: '14',
  },
  camera: {
    /** Isometric elevation: classic 2:1 diamond (`atan(1/√2)` ≈ 35.264°). */
    isoPitch: Math.atan(1 / Math.SQRT2),
    near: 0.1,
    far: 320,
    /** Height above the focus the rig keeps constant while orbiting. */
    orbitHeight: 26,
    focusHeight: 0.6,
    /** Frame-rate independent follow decay rate (1/s). */
    followSpeed: 6,
    /** Default horizontal cells framed across the viewport at start. */
    defaultVisibleCells: 14,
    /** Fully zoomed in: about 6 cells across. */
    minVisibleCells: 6,
    /** Yaw snap duration in seconds. */
    yawSnapSeconds: 0.3,
    /** Smoothing rate for wheel/keyboard zoom (1/s). */
    zoomSmoothSpeed: 9,
    /** Classic isometric yaw around the vertical axis. */
    baseYaw: -Math.PI / 4,
    /** Billboards pitch back by the camera pitch to stay upright. */
    billboardPitch: -Math.atan(1 / Math.SQRT2),
  },
  shadow: {
    /** Tallest caster on the farm, in world units (data centre towers). */
    casterHeight: 7,
    /** Distance of the light from the island centre. */
    lightDistance: 120,
    /** Shadow map padding around the caster volume. */
    frustumMargin: 4,
  },
  controls: {
    /** Exponential wheel zoom sensitivity per normalised pixel of deltaY. */
    wheelZoomSensitivity: 0.0006,
    /** Clamp per event so momentum spikes cannot jump the zoom. */
    wheelDeltaClamp: 240,
    /** Keyboard zoom step per key press. */
    keyZoomStep: 1.07,
    /** Right-drag pixels per 90° rotation step. */
    dragRotateThreshold: 60,
  },
  world: {
    /** Flat decal plane size for ground-level overlays. */
    groundWidth: 76,
    groundDepth: 64,
    /** Island block height in world units (top at y = 0, bottom at y = -2). */
    islandHeight: 2,
    /** Depth of the light turf lip band at the top of each side wall. */
    islandLipDepth: 0.18,
    skyDomeRadius: 180,
    waterMargin: 80,
  },
  atlas: {
    tileSize: 256,
    columns: 6,
    rows: 3,
  },
  traffic: {
    carColorCount: 5,
    carPoolSize: 4,
    /** Fixed free-flow speed shared by every ambient car. */
    speed: trafficConfig.speed,
    /** Body box dimensions used for bumper-to-bumper following gaps. */
    carLength: 1.6,
    carWidth: 0.82,
    /** Bumper gap at or below which a follower stops completely. */
    followMinGap: 1.2,
    /** Extra cushion stopping band so queues settle at 0 instead of creeping. */
    followStopBuffer: 0.08,
    /** Bumper gap at or above which a follower cruises at full speed. */
    followComfortGap: 3.5,
    /** Small safety margin around the truck's blocking footprint. */
    truckBlockerMargin: 0.15,
    minDelay: 0.6,
    maxDelay: 3.5,
    /** Half car length inset from the road end so cars stay on the island. */
    edgeInset: 0.85,
    /** Distance over which cars fade in from / fade out to the road ends. */
    edgeFadeDistance: 2.2,
  },
  customers: {
    /** Distance walked from spawn / left to exit over which customers fade. */
    fadeDistance: 2.4,
  },
};
