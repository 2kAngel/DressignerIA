import { useRef, useState } from 'react';
import { User, Layers, Sun, Upload, RotateCcw, Scissors, Trash2, Eye, EyeOff, Download, Sparkles } from 'lucide-react';
import { SIZE_PRESETS_BY_GENDER, REAL_MODEL_PROFILES, useStudioStore } from '../store/useStudioStore';
import { usePatternStore } from '../store/usePatternStore';
import { exportPatternsAsSvg } from '../export/exporters';
import type { MannequinMeasurements, PrintPatternId, StudioLightingPreset } from '../types/studio';

type InspectorTab = 'avatar' | 'patterns' | 'fabrics' | 'scene';

interface MeasurementSliderConfig {
  key: keyof MannequinMeasurements;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
}

const MEASUREMENT_SLIDERS: MeasurementSliderConfig[] = [
  { key: 'heightCm', label: 'Altura total', min: 145, max: 200, step: 1, unit: 'cm' },
  { key: 'chestCm', label: 'Contorno de pecho', min: 72, max: 130, step: 0.5, unit: 'cm' },
  { key: 'waistCm', label: 'Contorno de cintura', min: 54, max: 115, step: 0.5, unit: 'cm' },
  { key: 'hipsCm', label: 'Contorno de cadera', min: 78, max: 135, step: 0.5, unit: 'cm' },
  { key: 'shoulderWidthCm', label: 'Ancho de hombros', min: 32, max: 54, step: 0.5, unit: 'cm' },
];

export function InspectorPanel() {
  const [activeTab, setActiveTab] = useState<InspectorTab>('avatar');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const avatarMode = useStudioStore((s) => s.avatarMode);
  const avatarGender = useStudioStore((s) => s.avatarGender);
  const measurements = useStudioStore((s) => s.measurements);
  const customModel = useStudioStore((s) => s.customModel);
  const mannequinColor = useStudioStore((s) => s.mannequinColor);
  const showMeasurementRings = useStudioStore((s) => s.showMeasurementRings);
  const lightingPreset = useStudioStore((s) => s.lightingPreset);
  const showGrid = useStudioStore((s) => s.showGrid);
  const showWireframe = useStudioStore((s) => s.showWireframe);
  const fabricPresets = useStudioStore((s) => s.fabricPresets);
  const activeFabricId = useStudioStore((s) => s.activeFabricId);
  const customFabricColor = useStudioStore((s) => s.customFabricColor);
  const printPattern = useStudioStore((s) => s.printPattern);
  const secondaryPrintColor = useStudioStore((s) => s.secondaryPrintColor);
  const printScale = useStudioStore((s) => s.printScale);
  const weaveIntensity = useStudioStore((s) => s.weaveIntensity);

  const setAvatarMode = useStudioStore((s) => s.setAvatarMode);
  const setAvatarGender = useStudioStore((s) => s.setAvatarGender);
  const updateMeasurement = useStudioStore((s) => s.updateMeasurement);
  const applySizePreset = useStudioStore((s) => s.applySizePreset);
  const resetMeasurements = useStudioStore((s) => s.resetMeasurements);
  const setCustomModel = useStudioStore((s) => s.setCustomModel);
  const setMannequinColor = useStudioStore((s) => s.setMannequinColor);
  const toggleMeasurementRings = useStudioStore((s) => s.toggleMeasurementRings);
  const setLightingPreset = useStudioStore((s) => s.setLightingPreset);
  const toggleGrid = useStudioStore((s) => s.toggleGrid);
  const toggleWireframe = useStudioStore((s) => s.toggleWireframe);
  const setActiveFabricId = useStudioStore((s) => s.setActiveFabricId);
  const setCustomFabricColor = useStudioStore((s) => s.setCustomFabricColor);
  const setPrintPattern = useStudioStore((s) => s.setPrintPattern);
  const setSecondaryPrintColor = useStudioStore((s) => s.setSecondaryPrintColor);
  const setPrintScale = useStudioStore((s) => s.setPrintScale);
  const setWeaveIntensity = useStudioStore((s) => s.setWeaveIntensity);
  const requestExportGlb = useStudioStore((s) => s.requestExportGlb);

  const activePreset = usePatternStore((s) => s.activePreset);
  const pieces = usePatternStore((s) => s.pieces);
  const seams = usePatternStore((s) => s.seams);
  const selectedPieceId = usePatternStore((s) => s.selectedPieceId);
  const showPiecesIn3D = usePatternStore((s) => s.showPiecesIn3D);
  const meshResolutionCm = usePatternStore((s) => s.meshResolutionCm);
  const setSelectedPieceId = usePatternStore((s) => s.setSelectedPieceId);
  const setShowPiecesIn3D = usePatternStore((s) => s.setShowPiecesIn3D);
  const setMeshResolutionCm = usePatternStore((s) => s.setMeshResolutionCm);
  const togglePieceVisible3D = usePatternStore((s) => s.togglePieceVisible3D);
  const updatePiecePlacement3D = usePatternStore((s) => s.updatePiecePlacement3D);
  const removePiece = usePatternStore((s) => s.removePiece);
  const removeSeam = usePatternStore((s) => s.removeSeam);
  const loadPreset = usePatternStore((s) => s.loadPreset);

  const selectedPiece = pieces.find((p) => p.id === selectedPieceId) ?? null;

  const handleLoadHalterStrassExample = () => {
    setAvatarGender('female');
    applySizePreset('S');
    const sMeasurements = SIZE_PRESETS_BY_GENDER.female.S;
    loadPreset('halter-strass', sMeasurements, 'female');
    setMeshResolutionCm(2.0);
    setActiveFabricId('mulberry-silk');
    setCustomFabricColor('#6b1022');
    setPrintPattern('strass');
    setSecondaryPrintColor('#fda4af');
    setPrintScale(4.0);
    setWeaveIntensity(1.3);
    setLightingPreset('runway');
  };

  const handleFileImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext !== 'glb' && ext !== 'obj') {
      alert('Por favor selecciona un archivo .glb o .obj');
      return;
    }
    const maxBytes = 50 * 1024 * 1024;
    if (file.size > maxBytes) {
      alert('El archivo supera los 50 MB recomendados para dispositivos móviles.');
      event.target.value = '';
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setCustomModel({
      name: file.name,
      format: ext,
      triangleCount: 0,
      objectUrl,
    });
    event.target.value = '';
  };

  const handleLoadSampleObj = () => {
    setCustomModel({
      name: 'busto_ejemplo.obj',
      format: 'obj',
      triangleCount: 0,
      objectUrl: './samples/busto_ejemplo.obj',
    });
  };

  return (
    <aside className="inspector-panel">
      <div className="inspector-tabs">
        <button
          type="button"
          className={`inspector-tab ${activeTab === 'avatar' ? 'active' : ''}`}
          onClick={() => setActiveTab('avatar')}
        >
          <User size={15} />
          <span>Maniquí</span>
        </button>
        <button
          type="button"
          className={`inspector-tab ${activeTab === 'patterns' ? 'active' : ''}`}
          onClick={() => setActiveTab('patterns')}
        >
          <Scissors size={15} />
          <span>Piezas</span>
        </button>
        <button
          type="button"
          className={`inspector-tab ${activeTab === 'fabrics' ? 'active' : ''}`}
          onClick={() => setActiveTab('fabrics')}
        >
          <Layers size={15} />
          <span>Telas</span>
        </button>
        <button
          type="button"
          className={`inspector-tab ${activeTab === 'scene' ? 'active' : ''}`}
          onClick={() => setActiveTab('scene')}
        >
          <Sun size={15} />
          <span>Estudio</span>
        </button>
      </div>

      <div className="inspector-content">
        {activeTab === 'avatar' && (
          <div className="inspector-section">
            <div className="section-header-row">
              <h3>Modelo Corporal</h3>
              <button
                type="button"
                className="text-btn"
                onClick={resetMeasurements}
                title="Restablecer talla M"
              >
                <RotateCcw size={13} />
                <span>Reset</span>
              </button>
            </div>

            <div className="mode-toggle-group">
              <button
                type="button"
                className={`mode-btn ${avatarMode === 'parametric' ? 'active' : ''}`}
                onClick={() => setAvatarMode('parametric')}
              >
                Paramétrico
              </button>
              <button
                type="button"
                className={`mode-btn ${avatarMode === 'custom' ? 'active' : ''}`}
                onClick={() => setAvatarMode('custom')}
              >
                Modelo 3D (.glb/.obj)
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".glb,.obj"
              style={{ display: 'none' }}
              onChange={handleFileImport}
            />

            {avatarMode === 'parametric' ? (
              <>
                <div className="mode-toggle-group">
                  <button
                    type="button"
                    className={`mode-btn ${avatarGender === 'female' ? 'active' : ''}`}
                    onClick={() => {
                      setAvatarGender('female');
                      loadPreset(activePreset, SIZE_PRESETS_BY_GENDER.female.M, 'female');
                    }}
                  >
                    Mujer
                  </button>
                  <button
                    type="button"
                    className={`mode-btn ${avatarGender === 'male' ? 'active' : ''}`}
                    onClick={() => {
                      setAvatarGender('male');
                      loadPreset(activePreset, SIZE_PRESETS_BY_GENDER.male.M, 'male');
                    }}
                  >
                    Hombre
                  </button>
                </div>

                <div className="preset-chips">
                  {Object.keys(SIZE_PRESETS_BY_GENDER[avatarGender]).map((size) => (
                    <button
                      key={size}
                      type="button"
                      className="chip-btn"
                      onClick={() => {
                        applySizePreset(size);
                        const nextM = SIZE_PRESETS_BY_GENDER[avatarGender][size];
                        if (nextM) {
                          loadPreset(activePreset, nextM, avatarGender);
                        }
                      }}
                    >
                      {size}
                    </button>
                  ))}
                </div>

                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 6 }}>
                    Modelos Reales (Medidas Agencia)
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {REAL_MODEL_PROFILES.map((profile) => (
                      <button
                        key={profile.id}
                        type="button"
                        className="mini-preset-btn"
                        onClick={() => {
                          setAvatarGender(profile.gender);
                          Object.entries(profile.measurements).forEach(([k, v]) => {
                            updateMeasurement(k as keyof MannequinMeasurements, v);
                          });
                          setMannequinColor(profile.skinColor);
                          loadPreset(activePreset, profile.measurements, profile.gender);
                        }}
                      >
                        {profile.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="sliders-list">
                  {MEASUREMENT_SLIDERS.map((item) => {
                    const value = measurements[item.key];
                    return (
                      <label key={item.key} className="slider-field">
                        <div className="slider-label-row">
                          <span>{item.label}</span>
                          <strong>
                            {value} {item.unit}
                          </strong>
                        </div>
                        <input
                          type="range"
                          min={item.min}
                          max={item.max}
                          step={item.step}
                          value={value}
                          onChange={(e) => updateMeasurement(item.key, Number(e.target.value))}
                        />
                      </label>
                    );
                  })}
                </div>

                <div className="divider" />

                <div className="control-row">
                  <span>Tono / Color del maniquí</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    {['#d9d4cc', '#f0cfc0', '#d8b298', '#a67458', '#5c3c2e'].map((tone) => (
                      <button
                        key={tone}
                        type="button"
                        title={`Tono ${tone}`}
                        onClick={() => setMannequinColor(tone)}
                        style={{
                          width: 18,
                          height: 18,
                          borderRadius: '50%',
                          background: tone,
                          border:
                            mannequinColor === tone
                              ? '2px solid var(--accent)'
                              : '1px solid var(--border-strong)',
                          cursor: 'pointer',
                          padding: 0,
                        }}
                      />
                    ))}
                    <input
                      type="color"
                      value={mannequinColor}
                      onChange={(e) => setMannequinColor(e.target.value)}
                      className="color-input"
                    />
                  </div>
                </div>

                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={showMeasurementRings}
                    onChange={toggleMeasurementRings}
                  />
                  <span>Mostrar guías de pecho/cintura/cadera</span>
                </label>
              </>
            ) : (
              <div className="custom-model-box">
                {customModel ? (
                  <div className="custom-model-info">
                    <div className="model-name">{customModel.name}</div>
                    <div className="model-meta">Formato: .{customModel.format.toUpperCase()}</div>
                  </div>
                ) : (
                  <p className="muted-text">Ningún modelo externo cargado aún.</p>
                )}
                <button
                  type="button"
                  className="primary-btn"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={15} />
                  <span>{customModel ? 'Cambiar modelo (.glb / .obj)' : 'Importar .glb / .obj'}</span>
                </button>
                <button
                  type="button"
                  className="mode-btn"
                  onClick={handleLoadSampleObj}
                >
                  Probar con busto de ejemplo (.obj)
                </button>
              </div>
            )}
          </div>
        )}

        {activeTab === 'patterns' && (
          <div className="inspector-section">
            <h3>Malla 3D y Piezas</h3>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={showPiecesIn3D}
                onChange={(e) => setShowPiecesIn3D(e.target.checked)}
              />
              <span>Mostrar piezas trianguladas en 3D</span>
            </label>

            <label className="slider-field" style={{ marginBottom: 14 }}>
              <div className="slider-label-row">
                <span>Densidad de malla</span>
                <strong>{meshResolutionCm.toFixed(1)} cm</strong>
              </div>
              <input
                type="range"
                min={2.0}
                max={5.0}
                step={0.5}
                value={meshResolutionCm}
                onChange={(e) => setMeshResolutionCm(Number(e.target.value))}
              />
            </label>

            <div className="piece-list">
              {pieces.map((piece) => (
                <div
                  key={piece.id}
                  className={`piece-row ${piece.id === selectedPieceId ? 'active' : ''}`}
                  onClick={() => setSelectedPieceId(piece.id)}
                >
                  <span className="piece-dot" style={{ backgroundColor: piece.strokeColor }} />
                  <span className="piece-name">{piece.name}</span>
                  <div className="piece-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        togglePieceVisible3D(piece.id);
                      }}
                      title="Mostrar/ocultar en 3D"
                    >
                      {piece.visible3D ? <Eye size={13} /> : <EyeOff size={13} />}
                    </button>
                    {pieces.length > 1 && (
                      <button
                        type="button"
                        className="icon-btn danger"
                        onClick={(e) => {
                          e.stopPropagation();
                          removePiece(piece.id);
                        }}
                        title="Eliminar pieza"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {selectedPiece && (
              <>
                <div className="divider" />
                <h3>Posición 3D: {selectedPiece.name}</h3>
                <div className="sliders-list">
                  <label className="slider-field">
                    <div className="slider-label-row">
                      <span>Altura (Y)</span>
                      <strong>{selectedPiece.placement3D.position[1].toFixed(2)} m</strong>
                    </div>
                    <input
                      type="range"
                      min={0.4}
                      max={1.65}
                      step={0.01}
                      value={selectedPiece.placement3D.position[1]}
                      onChange={(e) =>
                        updatePiecePlacement3D(selectedPiece.id, {
                          position: [
                            selectedPiece.placement3D.position[0],
                            Number(e.target.value),
                            selectedPiece.placement3D.position[2],
                          ],
                        })
                      }
                    />
                  </label>
                  <label className="slider-field">
                    <div className="slider-label-row">
                      <span>Distancia (Z)</span>
                      <strong>{selectedPiece.placement3D.position[2].toFixed(2)} m</strong>
                    </div>
                    <input
                      type="range"
                      min={-0.45}
                      max={0.45}
                      step={0.01}
                      value={selectedPiece.placement3D.position[2]}
                      onChange={(e) =>
                        updatePiecePlacement3D(selectedPiece.id, {
                          position: [
                            selectedPiece.placement3D.position[0],
                            selectedPiece.placement3D.position[1],
                            Number(e.target.value),
                          ],
                        })
                      }
                    />
                  </label>
                  <label className="slider-field">
                    <div className="slider-label-row">
                      <span>Curvatura envolvente</span>
                      <strong>
                        {selectedPiece.placement3D.wrapRadius === 0
                          ? 'Plana'
                          : `${(selectedPiece.placement3D.wrapRadius * 100).toFixed(0)} cm`}
                      </strong>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={0.45}
                      step={0.01}
                      value={selectedPiece.placement3D.wrapRadius}
                      onChange={(e) =>
                        updatePiecePlacement3D(selectedPiece.id, {
                          wrapRadius: Number(e.target.value),
                        })
                      }
                    />
                  </label>
                </div>
              </>
            )}

            <div className="divider" />
            <h3>Costuras ({seams.length})</h3>
            {seams.length === 0 ? (
              <p className="muted-text">Usa la herramienta "Coser" en el panel 2D para unir bordes.</p>
            ) : (
              <div className="piece-list">
                {seams.map((seam) => (
                  <div key={seam.id} className="piece-row">
                    <span className="piece-name">{seam.label}</span>
                    <button
                      type="button"
                      className="icon-btn danger"
                      onClick={() => removeSeam(seam.id)}
                      title="Eliminar costura"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="divider" />
            <h3>Exportar</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <button
                type="button"
                className="mode-btn"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7 }}
                onClick={() => exportPatternsAsSvg(pieces, activePreset)}
              >
                <Download size={14} />
                <span>Exportar Patrones 2D (.svg)</span>
              </button>
              <button
                type="button"
                className="primary-btn"
                onClick={requestExportGlb}
              >
                <Download size={14} />
                <span>Exportar Prenda 3D (.glb)</span>
              </button>
            </div>
          </div>
        )}

        {activeTab === 'fabrics' && (
          <div className="inspector-section">
            <h3>Biblioteca Local de Telas</h3>
            <p className="muted-text">
              Preselección de materiales PBR y propiedades físicas para las piezas (Fase 3-4).
            </p>

            <div className="fabric-list">
              {fabricPresets.map((fabric) => {
                const isSelected = fabric.id === activeFabricId;
                return (
                  <button
                    key={fabric.id}
                    type="button"
                    className={`fabric-card ${isSelected ? 'active' : ''}`}
                    onClick={() => setActiveFabricId(fabric.id)}
                  >
                    <span
                      className="fabric-swatch"
                      style={{ backgroundColor: isSelected ? customFabricColor : fabric.color }}
                    />
                    <div className="fabric-details">
                      <div className="fabric-name">{fabric.name}</div>
                      <div className="fabric-specs">
                        {fabric.category} · {fabric.weightGsm} g/m² · Caída {Math.round(fabric.drapeFactor * 100)}%
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="divider" />

            <div className="control-row">
              <span>Color base</span>
              <input
                type="color"
                value={customFabricColor}
                onChange={(e) => setCustomFabricColor(e.target.value)}
                className="color-input"
              />
            </div>

            <div className="divider" />
            <h3>Estampado Local</h3>
            <div className="mode-toggle-group" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
              {(
                [
                  { id: 'solid', label: 'Liso' },
                  { id: 'stripes', label: 'Rayas' },
                  { id: 'plaid', label: 'Cuadros' },
                  { id: 'polka', label: 'Lunares' },
                  { id: 'chevron', label: 'Chevron' },
                  { id: 'waves', label: 'Ondas' },
                  { id: 'strass', label: 'Strass' },
                ] as { id: PrintPatternId; label: string }[]
              ).map((pat) => (
                <button
                  key={pat.id}
                  type="button"
                  className={`mode-btn ${printPattern === pat.id ? 'active' : ''}`}
                  onClick={() => setPrintPattern(pat.id)}
                >
                  {pat.label}
                </button>
              ))}
            </div>

            {printPattern !== 'solid' && (
              <>
                <div className="control-row">
                  <span>Color del estampado</span>
                  <input
                    type="color"
                    value={secondaryPrintColor}
                    onChange={(e) => setSecondaryPrintColor(e.target.value)}
                    className="color-input"
                  />
                </div>
                <label className="slider-field" style={{ marginBottom: 12 }}>
                  <div className="slider-label-row">
                    <span>Escala del estampado</span>
                    <strong>{printScale.toFixed(1)}x</strong>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={8.0}
                    step={0.5}
                    value={printScale}
                    onChange={(e) => setPrintScale(Number(e.target.value))}
                  />
                </label>
              </>
            )}

            <label className="slider-field">
              <div className="slider-label-row">
                <span>Relieve del tejido (PBR)</span>
                <strong>{Math.round(weaveIntensity * 100)}%</strong>
              </div>
              <input
                type="range"
                min={0}
                max={2}
                step={0.1}
                value={weaveIntensity}
                onChange={(e) => setWeaveIntensity(Number(e.target.value))}
              />
            </label>
          </div>
        )}

        {activeTab === 'scene' && (
          <div className="inspector-section">
            <h3>Iluminación de Estudio</h3>
            <div className="lighting-options">
              {(
                [
                  { id: 'studio', label: 'Estudio Neutro' },
                  { id: 'warm', label: 'Taller Cálido' },
                  { id: 'runway', label: 'Pasarela Oscura' },
                ] as { id: StudioLightingPreset; label: string }[]
              ).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={`mode-btn ${lightingPreset === preset.id ? 'active' : ''}`}
                  onClick={() => setLightingPreset(preset.id)}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="divider" />

            <h3>Visualización</h3>
            <label className="checkbox-row">
              <input type="checkbox" checked={showGrid} onChange={toggleGrid} />
              <span>Mostrar rejilla del suelo (metros)</span>
            </label>
            <label className="checkbox-row">
              <input type="checkbox" checked={showWireframe} onChange={toggleWireframe} />
              <span>Modo malla (Wireframe)</span>
            </label>

            <div className="divider" />
            <h3>Información Legal</h3>
            <a
              href="./privacy.html"
              target="_blank"
              rel="noreferrer"
              className="mode-btn"
              style={{ display: 'block', textDecoration: 'none' }}
            >
              Política de Privacidad
            </a>
          </div>
        )}
      </div>

      <div className="inspector-examples-footer">
        <div className="examples-header">
          <Sparkles size={13} className="accent-icon" />
          <span>Ejemplos de Diseño</span>
        </div>
        <button
          type="button"
          className={`example-card ${activePreset === 'halter-strass' ? 'active' : ''}`}
          onClick={handleLoadHalterStrassExample}
        >
          <span
            className="example-swatch"
            style={{
              background:
                'radial-gradient(circle at 30% 30%, #fda4af 1px, transparent 1.5px), radial-gradient(circle at 70% 65%, #ffffff 1px, transparent 1.5px), linear-gradient(135deg, #7f1328, #4a0916)',
            }}
          />
          <div className="example-info">
            <div className="example-title">Vestido Halter Cruzado Strass</div>
            <div className="example-sub">95% Poliéster · 5% Elastano · Cristal strass</div>
          </div>
        </button>
      </div>
    </aside>
  );
}
