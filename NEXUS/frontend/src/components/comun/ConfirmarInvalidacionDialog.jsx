import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  SvgIcon,
  Typography,
} from '@mui/material';

function WarningIcon(props) {
  return (
    <SvgIcon {...props} color="warning" sx={{ fontSize: 22 }}>
      <path d="M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z" />
    </SvgIcon>
  );
}

export default function ConfirmarInvalidacionDialog({
  open,
  titulo = 'Confirmar modificación',
  mensaje,
  detalle,
  loading = false,
  onCancel,
  onConfirm,
}) {
  return (
    <Dialog
      open={open}
      onClose={loading ? undefined : onCancel}
      maxWidth="xs"
      fullWidth
      slotProps={{
        paper: {
          sx: { borderRadius: 2.5 },
        },
      }}
    >
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, fontWeight: 700 }}>
        <WarningIcon />
        <span>{titulo}</span>
      </DialogTitle>
      <DialogContent dividers>
        <Alert severity="warning" sx={{ mb: detalle ? 1.5 : 0 }}>
          {mensaje}
        </Alert>
        {detalle ? (
          <Typography variant="body2" color="text.secondary">
            {detalle}
          </Typography>
        ) : null}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onCancel} disabled={loading} color="inherit">
          Cancelar
        </Button>
        <Button onClick={onConfirm} disabled={loading} variant="contained" color="warning">
          {loading ? 'Guardando...' : 'Guardar y continuar'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
