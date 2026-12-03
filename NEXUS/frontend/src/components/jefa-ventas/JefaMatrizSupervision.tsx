import { useState, useEffect, useMemo, useCallback } from 'react';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import Alert from '@mui/material/Alert';
import Snackbar from '@mui/material/Snackbar';
import CircularProgress from '@mui/material/CircularProgress';
import Tooltip from '@mui/material/Tooltip';
import IconButton from '@mui/material/IconButton';
import SvgIcon from '@mui/material/SvgIcon';
import type { SvgIconProps } from '@mui/material/SvgIcon';
import { supervisionService } from '../../services/supervisionService';
import type {
  SupervisionAsignacion,
  UsuarioResumen
} from '../../services/supervisionService';

export interface JefaMatrizSupervisionProps {
  onMatrizActualizada?: () => void;
}

interface GrupoReglaRevisora {
  revisora: UsuarioResumen;
  asignaciones: SupervisionAsignacion[];
}

interface ToastState {
  open: boolean;
  severity: 'success' | 'error' | 'info' | 'warning';
  message: string;
}

function UsersMatrixIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z" />
    </SvgIcon>
  );
}

function DeleteSmallIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 15 }}>
      <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
    </SvgIcon>
  );
}

function EditRuleIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 16 }}>
      <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34a.9959.9959 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />
    </SvgIcon>
  );
}

const formatNombreUsuario = (u?: UsuarioResumen | null): string => {
  if (!u) return 'Sin nombre';
  return `${u.nombre || ''} ${u.apellido || ''}`.trim() || u.email || `ID #${u.id}`;
};

export default function JefaMatrizSupervision({
  onMatrizActualizada
}: JefaMatrizSupervisionProps) {
  const [ejecutivas, setEjecutivas] = useState<UsuarioResumen[]>([]);
  const [asignaciones, setAsignaciones] = useState<SupervisionAsignacion[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [guardando, setGuardando] = useState<boolean>(false);
  const [eliminandoId, setEliminandoId] = useState<string | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  const [revisoraSeleccionadaId, setRevisoraSeleccionadaId] = useState<string>('');
  const [revisadasSeleccionadasIds, setRevisadasSeleccionadasIds] = useState<number[]>([]);

  const [toast, setToast] = useState<ToastState>({
    open: false,
    severity: 'success',
    message: ''
  });

  const cargarMatriz = useCallback(async () => {
    try {
      setLoading(true);
      setErrorCarga(null);
      const [listaEjecutivas, listaAsignaciones] = await Promise.all([
        supervisionService.listarEjecutivas(),
        supervisionService.listarAsignaciones()
      ]);
      setEjecutivas(listaEjecutivas);
      setAsignaciones(listaAsignaciones);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al cargar la matriz de supervisión.';
      setErrorCarga(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void cargarMatriz();
  }, [cargarMatriz]);

  // Al cambiar la revisora seleccionada, precargar las compañeras que ya revisa actualmente
  const handleSeleccionarRevisora = (nuevoIdStr: string) => {
    setRevisoraSeleccionadaId(nuevoIdStr);
    if (!nuevoIdStr) {
      setRevisadasSeleccionadasIds([]);
      return;
    }
    const revId = Number(nuevoIdStr);
    const actuales = asignaciones
      .filter((a) => a.activa && a.revisora?.id === revId)
      .map((a) => a.ejecutivaRevisada.id);
    setRevisadasSeleccionadasIds(actuales);
  };

  // Candidatas a revisar (excluye estrictamente a la propia revisora seleccionada)
  const candidatasARevisar = useMemo(() => {
    const revId = Number(revisoraSeleccionadaId);
    return ejecutivas.filter((ej) => ej.id !== revId);
  }, [ejecutivas, revisoraSeleccionadaId]);

  const toggleEjecutivaRevisada = (ejecutivaId: number) => {
    setRevisadasSeleccionadasIds((prev) =>
      prev.includes(ejecutivaId)
        ? prev.filter((id) => id !== ejecutivaId)
        : [...prev, ejecutivaId]
    );
  };

  // Agrupación visual de reglas activas por revisora
  const reglasAgrupadas = useMemo<GrupoReglaRevisora[]>(() => {
    const mapa = new Map<number, GrupoReglaRevisora>();
    asignaciones
      .filter((a) => a.activa && a.revisora && a.ejecutivaRevisada)
      .forEach((asig) => {
        const key = asig.revisora.id;
        const grupo = mapa.get(key);
        if (grupo) {
          grupo.asignaciones.push(asig);
        } else {
          mapa.set(key, {
            revisora: asig.revisora,
            asignaciones: [asig]
          });
        }
      });
    return Array.from(mapa.values());
  }, [asignaciones]);

  const handleGuardarReglas = async () => {
    const revisoraIdNum = Number(revisoraSeleccionadaId);
    if (!revisoraIdNum) {
      setToast({
        open: true,
        severity: 'warning',
        message: 'Selecciona primero a la ejecutiva revisora.'
      });
      return;
    }

    try {
      setGuardando(true);
      await supervisionService.guardarAsignaciones({
        revisoraId: revisoraIdNum,
        ejecutivasRevisadasIds: revisadasSeleccionadasIds,
        reemplazar: true
      });

      const revisoraObj = ejecutivas.find((u) => u.id === revisoraIdNum);
      setToast({
        open: true,
        severity: 'success',
        message:
          revisadasSeleccionadasIds.length > 0
            ? `Reglas de revisión cruzada actualizadas para ${formatNombreUsuario(revisoraObj)}.`
            : `Se limpiaron las asignaciones de supervisión de ${formatNombreUsuario(revisoraObj)}.`
      });

      await cargarMatriz();
      if (onMatrizActualizada) {
        onMatrizActualizada();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudieron guardar las asignaciones.';
      setToast({
        open: true,
        severity: 'error',
        message: msg
      });
    } finally {
      setGuardando(false);
    }
  };

  const handleEliminarAsignacionIndividual = async (asig: SupervisionAsignacion) => {
    try {
      setEliminandoId(asig.id);
      await supervisionService.eliminarAsignacion(asig.id);

      // Si la revisora eliminada está abierta en el editor, sincronizar checkboxes
      if (Number(revisoraSeleccionadaId) === asig.revisora.id) {
        setRevisadasSeleccionadasIds((prev) =>
          prev.filter((id) => id !== asig.ejecutivaRevisada.id)
        );
      }

      setToast({
        open: true,
        severity: 'info',
        message: `Se quitó a ${formatNombreUsuario(asig.ejecutivaRevisada)} de la supervisión de ${formatNombreUsuario(asig.revisora)}.`
      });

      await cargarMatriz();
      if (onMatrizActualizada) {
        onMatrizActualizada();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo eliminar la regla.';
      setToast({
        open: true,
        severity: 'error',
        message: msg
      });
    } finally {
      setEliminandoId(null);
    }
  };

  return (
    <div className="core-panel-card" style={{ marginBottom: '18px', padding: '18px 20px' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
          marginBottom: '14px',
          paddingBottom: '10px',
          borderBottom: '1px solid #e2e8f0'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 34,
              height: 34,
              borderRadius: '8px',
              backgroundColor: '#e0f2fe',
              color: '#0284c7'
            }}
          >
            <UsersMatrixIcon />
          </span>
          <div>
            <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
              Matriz de Revisión Cruzada (ISO/IEC 17025)
            </h3>
            <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#64748b' }}>
              Asigna qué ejecutiva revisa las cotizaciones de sus compañeras (candado activo contra auto-supervisión)
            </p>
          </div>
        </div>

        <Button
          size="small"
          variant="outlined"
          onClick={() => void cargarMatriz()}
          disabled={loading}
          sx={{ textTransform: 'none', fontWeight: 600, borderRadius: '7px' }}
        >
          Actualizar matriz
        </Button>
      </div>

      {errorCarga && (
        <Alert severity="error" sx={{ mb: 2, borderRadius: '8px' }}>
          {errorCarga}
        </Alert>
      )}

      {/* CONFIGURADOR DE REGLA */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(240px, 1fr) minmax(300px, 2fr)',
          gap: '16px',
          backgroundColor: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: '10px',
          padding: '14px 16px',
          marginBottom: '16px'
        }}
      >
        <div>
          <div style={{ fontSize: '12px', fontWeight: 700, color: '#0f2a4a', marginBottom: '8px' }}>
            1. Ejecutiva Revisora (Supervisora)
          </div>
          <TextField
            select
            size="small"
            fullWidth
            label="Seleccionar Revisora"
            value={revisoraSeleccionadaId}
            onChange={(e) => handleSeleccionarRevisora(e.target.value)}
            disabled={loading}
            sx={{ backgroundColor: '#ffffff' }}
          >
            <MenuItem value="">
              <em>-- Elige una ejecutiva revisora --</em>
            </MenuItem>
            {ejecutivas.map((ej) => (
              <MenuItem key={ej.id} value={String(ej.id)}>
                {formatNombreUsuario(ej)} {ej.email ? `(${ej.email})` : ''}
              </MenuItem>
            ))}
          </TextField>
          <div style={{ fontSize: '11px', color: '#64748b', marginTop: '6px', lineHeight: 1.4 }}>
            Al elegir una revisora se cargan sus asignaciones actuales y se bloquea su propio usuario en la lista derecha.
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '10px' }}>
          <div>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#0f2a4a', marginBottom: '8px' }}>
              2. Compañeras cuyas cotizaciones revisará
            </div>

            {!revisoraSeleccionadaId ? (
              <div
                style={{
                  padding: '16px',
                  borderRadius: '8px',
                  border: '1px dashed #cbd5e1',
                  backgroundColor: '#ffffff',
                  color: '#64748b',
                  fontSize: '12px',
                  textAlign: 'center'
                }}
              >
                Selecciona primero una <strong>Ejecutiva Revisora</strong> para habilitar la lista de compañeras.
              </div>
            ) : candidatasARevisar.length === 0 ? (
              <div style={{ fontSize: '12px', color: '#64748b' }}>
                No hay otras ejecutivas activas disponibles para asignar.
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
                  gap: '8px'
                }}
              >
                {candidatasARevisar.map((cand) => {
                  const checked = revisadasSeleccionadasIds.includes(cand.id);
                  return (
                    <label
                      key={cand.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '6px 10px',
                        borderRadius: '8px',
                        border: checked ? '1.5px solid #0284c7' : '1px solid #cbd5e1',
                        backgroundColor: checked ? '#f0f9ff' : '#ffffff',
                        cursor: 'pointer'
                      }}
                    >
                      <Checkbox
                        size="small"
                        checked={checked}
                        onChange={() => toggleEjecutivaRevisada(cand.id)}
                        sx={{ p: 0.25 }}
                      />
                      <div style={{ overflow: 'hidden' }}>
                        <div
                          style={{
                            fontSize: '12px',
                            fontWeight: 700,
                            color: '#0f172a',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                          }}
                        >
                          {formatNombreUsuario(cand)}
                        </div>
                        {cand.email && (
                          <div
                            style={{
                              fontSize: '10.5px',
                              color: '#64748b',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis'
                            }}
                          >
                            {cand.email}
                          </div>
                        )}
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            {revisoraSeleccionadaId && (
              <Button
                size="small"
                variant="text"
                onClick={() => {
                  setRevisoraSeleccionadaId('');
                  setRevisadasSeleccionadasIds([]);
                }}
                disabled={guardando}
                sx={{ textTransform: 'none', color: '#64748b', fontWeight: 600 }}
              >
                Limpiar selección
              </Button>
            )}
            <Button
              size="small"
              variant="contained"
              disabled={!revisoraSeleccionadaId || guardando}
              onClick={() => void handleGuardarReglas()}
              sx={{
                textTransform: 'none',
                fontWeight: 700,
                backgroundColor: '#0284c7',
                borderRadius: '7px',
                '&:hover': { backgroundColor: '#0369a1' }
              }}
            >
              {guardando ? 'Guardando reglas...' : 'Guardar Asignación Cruzada'}
            </Button>
          </div>
        </div>
      </div>

      {/* REGLAS ACTIVAS */}
      <div>
        <div style={{ fontSize: '12.5px', fontWeight: 800, color: '#0f2a4a', marginBottom: '8px' }}>
          Reglas Activas de Supervisión ({asignaciones.length})
        </div>

        {loading ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px', color: '#64748b', fontSize: '12.5px' }}>
            <CircularProgress size={16} /> Cargando asignaciones activas...
          </div>
        ) : reglasAgrupadas.length === 0 ? (
          <div
            style={{
              padding: '14px',
              borderRadius: '8px',
              border: '1px dashed #cbd5e1',
              color: '#64748b',
              fontSize: '12.5px',
              textAlign: 'center'
            }}
          >
            Aún no hay reglas de revisión cruzada configuradas. Selecciona una revisora arriba para comenzar.
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '10px' }}>
            {reglasAgrupadas.map((grupo) => (
              <div
                key={grupo.revisora.id}
                style={{
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                  padding: '10px 12px',
                  backgroundColor: '#ffffff',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <span style={{ fontSize: '11px', fontWeight: 700, color: '#0284c7', textTransform: 'uppercase' }}>
                      Revisora
                    </span>
                    <div style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a' }}>
                      {formatNombreUsuario(grupo.revisora)}
                    </div>
                  </div>
                  <Tooltip title="Editar compañeras asignadas a esta revisora" arrow>
                    <IconButton
                      size="small"
                      onClick={() => handleSeleccionarRevisora(String(grupo.revisora.id))}
                      sx={{ color: '#0284c7', backgroundColor: '#f0f9ff' }}
                    >
                      <EditRuleIcon />
                    </IconButton>
                  </Tooltip>
                </div>

                <div style={{ fontSize: '11.5px', color: '#475569' }}>
                  Supervisa cotizaciones de:
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {grupo.asignaciones.map((asig) => (
                    <span
                      key={asig.id}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '3px 8px',
                        borderRadius: '999px',
                        fontSize: '11.5px',
                        fontWeight: 600,
                        backgroundColor: '#f1f5f9',
                        color: '#0f172a',
                        border: '1px solid #cbd5e1'
                      }}
                    >
                      {formatNombreUsuario(asig.ejecutivaRevisada)}
                      <Tooltip title="Quitar esta asignación" arrow>
                        <IconButton
                          size="small"
                          disabled={eliminandoId === asig.id}
                          onClick={() => void handleEliminarAsignacionIndividual(asig)}
                          sx={{ p: 0.2, ml: 0.2, color: '#64748b', '&:hover': { color: '#ef4444' } }}
                        >
                          <DeleteSmallIcon />
                        </IconButton>
                      </Tooltip>
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Snackbar
        open={toast.open}
        autoHideDuration={4500}
        onClose={() => setToast((p) => ({ ...p, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          onClose={() => setToast((p) => ({ ...p, open: false }))}
          severity={toast.severity}
          variant="filled"
          sx={{ width: '100%' }}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </div>
  );
}
