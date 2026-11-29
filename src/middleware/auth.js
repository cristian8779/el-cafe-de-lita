import jwt from 'jsonwebtoken';

export function requireAdmin(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ mensaje: 'Tu sesión no está activa. Inicia sesión para continuar.', codigo: 'SESION_REQUERIDA' });
  try {
    const datosToken = jwt.verify(token, process.env.SECRETO_JWT || process.env.JWT_SECRET);
    if (datosToken.rol !== 'administrador') return res.status(403).json({ mensaje: 'Esta sección es solo para la administración del café.' });
    req.administrador = datosToken;
    next();
  } catch {
    return res.status(401).json({ mensaje: 'Tu sesión se cerró por seguridad. Vuelve a iniciar sesión para continuar.', codigo: 'SESION_VENCIDA' });
  }
}
