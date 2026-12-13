import { Columns2, Box, Scissors, Play, Pause, RotateCcw } from 'lucide-react';
import { Viewport3D } from './components/Viewport3D';
import { PatternCanvas2D } from './components/PatternCanvas2D';
import { InspectorPanel } from './components/InspectorPanel';
import { useStudioStore } from './store/useStudioStore';
import { usePatternStore } from './store/usePatternStore';

export function App() {
  const layoutMode = useStudioStore((s) => s.layoutMode);
  const setLayoutMode = useStudioStore((s) => s.setLayoutMode);
  const isSimulating = usePatternStore((s) => s.isSimulating);
  const toggleSimulation = usePatternStore((s) => s.toggleSimulation);
  const resetSimulation = usePatternStore((s) => s.resetSimulation);

  return (
    <div className="atelier-shell">
      <header className="atelier-topbar">
        <div className="brand-group">
          <div className="brand-mark">D</div>
          <div>
            <div className="brand-name">DressignerIA</div>
            <div className="brand-sub">Laboratorio 3D de Patronaje y Moda · Fase 4</div>
          </div>
        </div>

        <div className="layout-switcher">
          <button
            type="button"
            className={`layout-btn ${layoutMode === 'split' ? 'active' : ''}`}
            onClick={() => setLayoutMode('split')}
          >
            <Columns2 size={15} />
            <span>Dividido (2D + 3D)</span>
          </button>
          <button
            type="button"
            className={`layout-btn ${layoutMode === '3d' ? 'active' : ''}`}
            onClick={() => setLayoutMode('3d')}
          >
            <Box size={15} />
            <span>Solo 3D</span>
          </button>
          <button
            type="button"
            className={`layout-btn ${layoutMode === '2d' ? 'active' : ''}`}
            onClick={() => setLayoutMode('2d')}
          >
            <Scissors size={15} />
            <span>Solo 2D</span>
          </button>
        </div>

        <div className="topbar-actions">
          <button
            type="button"
            className={`sim-btn ${isSimulating ? 'running' : ''}`}
            onClick={toggleSimulation}
            title={isSimulating ? 'Pausar simulación física' : 'Coser y simular caída de la tela'}
          >
            {isSimulating ? <Pause size={14} /> : <Play size={14} />}
            <span>{isSimulating ? 'Pausar Simulación' : 'Simular / Coser'}</span>
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={resetSimulation}
            title="Reiniciar tela a posición inicial"
          >
            <RotateCcw size={14} />
          </button>
        </div>
      </header>

      <main className={`atelier-workspace layout-${layoutMode}`}>
        {(layoutMode === 'split' || layoutMode === '2d') && (
          <section className="workspace-pane pane-2d">
            <PatternCanvas2D />
          </section>
        )}

        {(layoutMode === 'split' || layoutMode === '3d') && (
          <section className="workspace-pane pane-3d">
            <Viewport3D />
          </section>
        )}

        <InspectorPanel />
      </main>
    </div>
  );
}

export default App;
