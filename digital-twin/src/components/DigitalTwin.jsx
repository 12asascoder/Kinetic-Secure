/**
 * DigitalTwin.jsx — Active State Visualization (VISUALIZATION > TWIN)
 * Node graph showing Door, Core Hub, Lights, and Alarm with 
 * real-time animated state transitions.
 * Matches the bottom section of the design image.
 */
import React, { useEffect, useState, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Box, Cone } from '@react-three/drei';
import * as THREE from 'three';
import {
  IconLock, IconUnlock, IconLightbulb, IconAlertTriangle,
  IconCamera, IconShield
} from './Icons.jsx';

// ── Device Node component ──────────────────────────────
function DeviceNode({ id, label, subLabel, Icon, colorClass, animClass, status, statusColor }) {
  return (
    <div className="device-node" id={id} style={{ minWidth: 60 }}>
      <div className={`device-icon-wrapper ${colorClass} ${animClass}`}>
        <Icon size={20} />
      </div>
      <div className="device-label">{label}</div>
      <div className="device-status-text" style={{ color: statusColor }}>
        {subLabel}
      </div>
      {status && (
        <div style={styles.statusChip}>
          {status}
        </div>
      )}
    </div>
  );
}

// ── SVG connector line ─────────────────────────────────
function Connector({ active, color = '#D4CDB8', style }) {
  return (
    <div style={{
      flex: '0 0 auto',
      height: 1,
      background: active ? color : '#D4CDB8',
      transition: 'background 0.5s ease',
      ...style,
    }} />
  );
}

// ── Main Digital Twin ──────────────────────────────────
export function DigitalTwin({ devices, decision, onOverride }) {
  const [mode, setMode] = useState('2D'); // '2D' | '3D'
  const [overriding, setOverriding] = useState(null);

  const door  = devices?.door  || { locked: true };
  const light = devices?.light || { on: false, brightness: 0 };
  const alarm = devices?.alarm || { active: true, triggered: false };
  const cam   = devices?.camera || { operational: true, recording: true };

  // Decision-based colors
  const decisionColor = {
    ALLOW:   '#21B042',
    DENY:    '#E52112',
    ALERT:   '#D4A017',
    LIMITED: '#2005A2',
  }[decision?.decision] || '#D4CDB8';

  // Door state
  const doorColorClass = door.locked ? 'active-red' : 'active-green';
  const doorAnim       = door.locked ? '' : 'animate-pulse-green';
  const doorLabel      = door.locked ? 'LOCKED' : 'UNLOCKED';
  const doorStatusCol  = door.locked ? 'var(--color-tertiary)' : 'var(--color-secondary)';

  // Light state
  const lightColorClass = light.on ? 'active-yellow' : '';
  const lightAnim       = light.on ? 'animate-light-glow' : '';
  const lightLabel      = light.on ? `ON / ${light.brightness}%` : 'OFF / 0%';
  const lightStatusCol  = light.on ? 'var(--color-alert-yellow)' : 'var(--color-text-faint)';

  // Alarm state
  const alarmColorClass = alarm.triggered ? 'active-red' : alarm.active ? 'active-red' : '';
  const alarmAnim       = alarm.triggered ? 'animate-alarm-flash' : '';
  const alarmLabel      = alarm.triggered ? 'TRIGGERED' : alarm.active ? 'ARMED_SYS' : 'DISARMED';
  const alarmStatusCol  = alarm.triggered ? 'var(--color-tertiary)' : alarm.active ? 'var(--color-tertiary)' : 'var(--color-secondary)';

  // Camera state
  const camColorClass = cam.operational ? 'active-blue' : 'active-red';
  const camLabel      = cam.operational ? 'ONLINE' : 'OFFLINE';
  const camStatusCol  = cam.operational ? 'var(--color-primary)' : 'var(--color-tertiary)';

  const handleOverride = async (device, stateKey, value) => {
    setOverriding(device);
    try {
      await onOverride(device, { [stateKey]: value });
    } finally {
      setOverriding(null);
    }
  };

  return (
    <div className="panel">
      {/* Header */}
      <div className="panel-header">
        <div>
          <div className="section-label">Visualization › Twin</div>
          <div className="section-title">Active State</div>
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <div className="segmented-control" style={{ fontSize: 9 }}>
            {['2D', '3D'].map(m => (
              <button
                key={m}
                className={mode === m ? 'active' : ''}
                onClick={() => setMode(m)}
                style={{ padding: '4px 10px', fontSize: 9 }}
              >
                {m} MODE
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Node Graph */}
      <div style={styles.graphContainer}>
        {mode === '2D' ? (
          <TwinGraph2D
            door={{ colorClass: doorColorClass, anim: doorAnim, label: doorLabel, statusCol: doorStatusCol }}
            light={{ colorClass: lightColorClass, anim: lightAnim, label: lightLabel, statusCol: lightStatusCol }}
            alarm={{ colorClass: alarmColorClass, anim: alarmAnim, label: alarmLabel, statusCol: alarmStatusCol }}
            cam={{ colorClass: camColorClass, label: camLabel, statusCol: camStatusCol }}
            decisionColor={decisionColor}
            decision={decision}
            handleOverride={handleOverride}
            overriding={overriding}
            rawDevices={{ door, light, alarm, cam }}
          />
        ) : (
          <TwinGraph3D
            rawDevices={{ door, light, alarm, cam }}
            decision={decision}
          />
        )}
      </div>

      {/* Legend */}
      <div style={styles.legend}>
        {[
          { color: 'var(--color-secondary)', label: 'ALLOW / ACTIVE' },
          { color: 'var(--color-tertiary)', label: 'DENY / LOCKED' },
          { color: 'var(--color-alert-yellow)', label: 'ALERT / CAUTION' },
          { color: 'var(--color-primary)', label: 'LIMITED / SYSTEM' },
        ].map(({ color, label }) => (
          <div key={label} style={styles.legendItem}>
            <div style={{ ...styles.legendDot, background: color }} />
            <span style={styles.legendText}>{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── 2D Graph View ─────────────────────────────────────
function TwinGraph2D({ door, light, alarm, cam, decisionColor, decision, handleOverride, overriding, rawDevices }) {
  return (
    <div style={styles.graph2D}>
      {/* Top row: Door — CoreHub — Light */}
      <div style={styles.topRow}>
        {/* Door */}
        <div style={styles.nodeWithBtn}>
          <DeviceNode
            id="twin-node-door"
            label="FRONT_ENTRY"
            subLabel={door.label}
            Icon={rawDevices.door.locked ? IconLock : IconUnlock}
            colorClass={door.colorClass}
            animClass={door.anim}
            statusColor={door.statusCol}
          />
          <button
            style={styles.overrideBtn}
            onClick={() => handleOverride('door', 'locked', !rawDevices.door.locked)}
            disabled={overriding === 'door'}
          >
            {rawDevices.door.locked ? 'UNLOCK' : 'LOCK'}
          </button>
        </div>

        {/* Connector */}
        <div style={styles.hConnector}>
          <div style={{ ...styles.hLine, background: decisionColor, opacity: 0.6 }} />
        </div>

        {/* Core Hub */}
        <div style={styles.coreHubWrapper}>
          <div style={styles.coreHub} id="twin-node-hub">
            <IconShield size={18} />
            <span style={styles.coreLabel}>CORE_HUB</span>
          </div>
          {decision && (
            <div style={{ ...styles.hubDecision, color: decisionColor }}>
              {decision.decision || '—'}
            </div>
          )}
        </div>

        {/* Connector */}
        <div style={styles.hConnector}>
          <div style={{ ...styles.hLine, background: decisionColor, opacity: 0.6 }} />
        </div>

        {/* Light */}
        <div style={styles.nodeWithBtn}>
          <DeviceNode
            id="twin-node-light"
            label="LIVING_RM"
            subLabel={light.label}
            Icon={IconLightbulb}
            colorClass={light.colorClass}
            animClass={light.anim}
            statusColor={light.statusCol}
          />
          <button
            style={styles.overrideBtn}
            onClick={() => handleOverride('light', 'on', !rawDevices.light.on)}
            disabled={overriding === 'light'}
          >
            {rawDevices.light.on ? 'OFF' : 'ON'}
          </button>
        </div>
      </div>

      {/* Vertical connector down from hub */}
      <div style={styles.vConnectorRow}>
        <div style={{ width: 52 + 40 + 48 }} /> {/* spacer for left column */}
        <div style={styles.vConnector}>
          <div style={{ ...styles.vLine, background: decisionColor, opacity: 0.5 }} />
        </div>
      </div>

      {/* Bottom row: Alarm (centered below hub) */}
      <div style={styles.bottomRow}>
        <div style={styles.nodeWithBtn}>
          <DeviceNode
            id="twin-node-alarm"
            label="PERIMETER_ALARM"
            subLabel={alarm.label}
            Icon={IconAlertTriangle}
            colorClass={alarm.colorClass}
            animClass={alarm.anim}
            statusColor={alarm.statusCol}
          />
          <button
            style={{ ...styles.overrideBtn, ...(rawDevices.alarm.triggered ? styles.overrideBtnDanger : {}) }}
            onClick={() => handleOverride('alarm', 'triggered', !rawDevices.alarm.triggered)}
            disabled={overriding === 'alarm'}
          >
            {rawDevices.alarm.triggered ? 'SILENCE' : 'TRIGGER'}
          </button>
        </div>

        <div style={{ width: 24 }} />

        {/* Camera */}
        <div style={styles.nodeWithBtn}>
          <DeviceNode
            id="twin-node-camera"
            label="CAM_ENTRANCE"
            subLabel={cam.label}
            Icon={IconCamera}
            colorClass={cam.colorClass}
            animClass={rawDevices.cam?.operational ? 'animate-pulse-green' : ''}
            statusColor={cam.statusCol}
          />
          <div style={styles.camStatus}>
            <span
              className={`dot ${rawDevices.cam?.operational ? 'dot-green animate-pulse-green' : 'dot-red animate-pulse-red'}`}
            />
            <span style={styles.camLabel}>
              {rawDevices.cam?.recording ? 'REC' : 'IDLE'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── 3D-style View (Web 3D perspective) ────────────────
function HouseScene({ door, light, alarm, cam, glowColor }) {
  const doorRef = useRef();
  const alertLightRef = useRef();

  useFrame((state, delta) => {
    if (doorRef.current) {
      // Physically swing the door hinge smoothly
      const targetRotation = door.locked ? 0 : Math.PI / 2;
      doorRef.current.rotation.y += (targetRotation - doorRef.current.rotation.y) * delta * 5;
    }
    if (alarm.triggered && alertLightRef.current) {
      // Strobe the alarm siren
      alertLightRef.current.intensity = 15 + Math.sin(state.clock.elapsedTime * 10) * 10;
    }
  });

  return (
    <group>
      <ambientLight intensity={0.3} />
      <directionalLight position={[10, 15, 10]} intensity={0.4} />
      
      {/* Floor Yard */}
      <Box args={[30, 0.5, 30]} position={[0, -0.25, 0]} material-color="#1A201A" />
      <gridHelper args={[30, 30, '#2A2C40', '#141526']} position={[0, 0.01, 0]} />

      <group position={[0, 0, 0]}>
        {/* Main House Base Ground */}
        <Box args={[12, 0.5, 10]} position={[0, 0.25, 0]} material-color="#3A3C4A" />
        
        {/* Solid Walls */}
        <Box args={[11.5, 4, 0.5]} position={[0, 2.5, -4.75]} material-color="#E2DFD2" />
        <Box args={[0.5, 4, 9.5]} position={[-5.5, 2.5, 0]} material-color="#E2DFD2" />
        <Box args={[0.5, 4, 9.5]} position={[5.5, 2.5, 0]} material-color="#E2DFD2" />
        
        {/* Front Wall (Split for door and window) */}
        <Box args={[4, 4, 0.5]} position={[-3.75, 2.5, 4.75]} material-color="#E2DFD2" />
        <Box args={[4.5, 4, 0.5]} position={[3.5, 2.5, 4.75]} material-color="#E2DFD2" />
        <Box args={[3, 1, 0.5]} position={[-0.25, 4, 4.75]} material-color="#E2DFD2" />
        
        {/* Solid Pyramid Roof */}
        <Cone args={[9, 4, 4]} rotation={[0, Math.PI / 4, 0]} position={[0, 6.5, 0]} material-color="#2A2C40" />

        {/* Living Room Window Glass (Transparent) */}
        <Box args={[3, 2, 0.2]} position={[3.5, 2.5, 4.8]} material-color="#ADD8E6" material-transparent material-opacity={0.3} />

        {/* The Animated Door (Hinge Pivot) */}
        <group position={[-1.75, 2.5, 4.75]} ref={doorRef}>
          <Box args={[1.5, 3, 0.2]} position={[0.75, -0.5, 0]} material-color={door.locked ? "#A22522" : "#21B042"} />
          <Box args={[0.2, 0.2, 0.4]} position={[1.3, -0.5, 0]} material-color="#FFD700" />
        </group>

        {/* Physical Indoor Light source casting out of windows */}
        {light.on && (
           <pointLight position={[3.5, 2.5, 2]} intensity={(light.brightness / 10) + 2} color="#FFD700" distance={15} decay={2} />
        )}

        {/* Core Hub Module inside */}
        <Box position={[0, 1.5, 0]} args={[1, 1, 1]} material-color={glowColor} material-emissive={glowColor} material-emissiveIntensity={0.8} />

        {/* Camera Module Array */}
        {cam.operational && (
          <group position={[-5, 4.5, 5.5]}>
            <Box args={[0.4, 0.4, 0.8]} material-color="#111" />
            <Cone args={[2, 6, 16]} position={[0, -2, 2]} rotation={[Math.PI / 4, 0, 0]} material-color="#2005A2" material-transparent material-opacity={0.2} />
          </group>
        )}

        {/* Exterior Red Alarm Siren on Roof */}
        {alarm.triggered && (
           <group position={[0, 8.5, 0]}>
             <Box args={[0.5,0.5,0.5]} material-color="#E52112" material-emissive="#E52112" material-emissiveIntensity={2} />
             <pointLight ref={alertLightRef} position={[0, 0, 0]} intensity={20} color="#E52112" distance={30} decay={1} />
           </group>
        )}
      </group>

      <OrbitControls enableZoom={true} autoRotate={alarm.triggered} autoRotateSpeed={6.0} maxPolarAngle={Math.PI / 2 - 0.05} />
    </group>
  );
}

function TwinGraph3D({ rawDevices, decision }) {
  const { door, light, alarm, cam } = rawDevices;
  const decisionColors = {
    ALLOW: '#21B042', DENY: '#E52112', ALERT: '#D4A017', LIMITED: '#2005A2'
  };
  const glowColor = decisionColors[decision?.decision] || '#2A2C40';

  return (
    <div style={{ height: 350, width: '100%', background: '#0D0E1A', borderRadius: 8, overflow: 'hidden' }}>
      <Canvas camera={{ position: [0, 8, 16], fov: 45 }}>
        <HouseScene door={door} light={light} alarm={alarm} cam={cam} glowColor={glowColor} />
      </Canvas>
    </div>
  );
}

const styles = {
  graphContainer: {
    minHeight: 240,
    marginBottom: 12,
  },

  // 2D styles
  graph2D: {
    display: 'flex', flexDirection: 'column', gap: 0,
    alignItems: 'center',
    padding: '16px 8px',
  },
  topRow: {
    display: 'flex', alignItems: 'center', gap: 0, width: '100%',
    justifyContent: 'center',
  },
  nodeWithBtn: {
    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
  },
  overrideBtn: {
    padding: '3px 8px',
    background: 'var(--color-bg-alt)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius-sm)',
    fontFamily: 'var(--font-mono)', fontSize: 8, fontWeight: 600,
    letterSpacing: '0.06em', textTransform: 'uppercase',
    color: 'var(--color-text-muted)', cursor: 'pointer',
    transition: 'all 0.15s',
  },
  overrideBtnDanger: {
    background: 'var(--color-tertiary-muted)',
    color: 'var(--color-tertiary)',
    borderColor: 'rgba(229,33,18,0.3)',
  },
  hConnector: {
    flex: 1, maxWidth: 40, display: 'flex', alignItems: 'center',
  },
  hLine: {
    height: 1, width: '100%', transition: 'background 0.5s ease',
  },
  coreHubWrapper: {
    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
  },
  coreHub: {
    width: 52, height: 52,
    background: 'var(--color-primary)',
    borderRadius: 'var(--radius-sm)',
    display: 'flex', flexDirection: 'column',
    alignItems: 'center', justifyContent: 'center', gap: 2,
    color: '#fff',
    boxShadow: '0 0 16px var(--color-primary-glow)',
  },
  coreLabel: {
    fontFamily: 'var(--font-mono)', fontSize: 7, fontWeight: 700,
    letterSpacing: '0.05em', color: 'rgba(255,255,255,0.8)',
  },
  hubDecision: {
    fontFamily: 'var(--font-mono)', fontSize: 9, fontWeight: 700,
    letterSpacing: '0.06em',
  },
  vConnectorRow: {
    display: 'flex', width: '100%', justifyContent: 'center',
    height: 24, alignItems: 'center',
  },
  vConnector: {
    display: 'flex', justifyContent: 'center', flex: 0,
    width: 52,
  },
  vLine: { width: 1, height: 24, transition: 'background 0.5s ease' },
  bottomRow: {
    display: 'flex', alignItems: 'flex-start',
    justifyContent: 'center', gap: 0,
  },
  camStatus: {
    display: 'flex', alignItems: 'center', gap: 4,
    marginTop: 2,
  },
  camLabel: {
    fontFamily: 'var(--font-mono)', fontSize: 8, fontWeight: 600,
    textTransform: 'uppercase', letterSpacing: '0.06em',
    color: 'var(--color-text-muted)',
  },

  // 3D styles
  graph3D: {
    background: 'var(--color-dark-bg)',
    borderRadius: 'var(--radius-md)',
    overflow: 'hidden',
    minHeight: 220,
    padding: 16,
    position: 'relative',
  },
  scene3D: {
    position: 'relative',
    height: 200,
    perspective: 600,
  },
  floor3D: {
    position: 'absolute',
    bottom: 0, left: 0, right: 0,
    height: 2,
    background: 'linear-gradient(90deg, transparent, #2A2C40, transparent)',
  },
  panel3D: {
    position: 'absolute',
    top: '25%', width: 80, height: 100,
    background: 'rgba(20,21,38,0.8)',
    border: '2px solid',
    borderRadius: 4,
    display: 'flex', flexDirection: 'column',
    alignItems: 'center', justifyContent: 'center',
    gap: 6,
  },
  doorPanel3D: {},
  panel3DLabel: { fontSize: 20 },
  panel3DName: {
    fontFamily: 'var(--font-mono)', fontSize: 7, fontWeight: 700,
    color: '#8A8E9A', textTransform: 'uppercase', letterSpacing: '0.06em',
  },
  panel3DStatus: {
    fontFamily: 'var(--font-mono)', fontSize: 9, fontWeight: 600, color: '#C8C4BB',
  },
  hub3D: {
    position: 'absolute',
    top: '20%', left: '50%', transform: 'translateX(-50%)',
    width: 88, height: 88,
    background: 'rgba(32,5,162,0.25)',
    border: '2px solid',
    borderRadius: 8,
    display: 'flex', flexDirection: 'column',
    alignItems: 'center', justifyContent: 'center', gap: 4,
  },
  hub3DIcon: { fontSize: 22 },
  hub3DLabel: {
    fontFamily: 'var(--font-mono)', fontSize: 7, fontWeight: 700,
    color: '#8A8E9A', textTransform: 'uppercase',
  },
  hub3DDecision: {
    fontFamily: 'var(--font-mono)', fontSize: 10, fontWeight: 700,
  },
  alarmOverlay3D: {
    position: 'absolute', inset: 0,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    background: 'rgba(229,33,18,0.1)',
    fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 700,
    color: '#E52112',
    animation: 'alarm-flash 0.8s ease-in-out infinite',
    pointerEvents: 'none',
  },

  // Legend
  legend: {
    display: 'flex', flexWrap: 'wrap', gap: 8,
    padding: '10px 0 0',
    borderTop: '1px solid var(--color-border)',
  },
  legendItem: { display: 'flex', alignItems: 'center', gap: 5 },
  legendDot: { width: 8, height: 8, borderRadius: 2 },
  legendText: {
    fontFamily: 'var(--font-mono)', fontSize: 8, fontWeight: 500,
    textTransform: 'uppercase', letterSpacing: '0.04em',
    color: 'var(--color-text-muted)',
  },
};
