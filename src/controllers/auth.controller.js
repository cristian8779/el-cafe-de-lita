import * as servicioAutenticacion from '../services/auth.service.js';

export async function registrar(req, res) {
  try {
    const usuario = await servicioAutenticacion.registrar(req.body);
    const esAdministrador = usuario.rol === 'administrador';
    res.status(201).json({
      ok: true,
      mensaje: esAdministrador ? 'Administrador registrado correctamente. Ya puedes iniciar sesión.' : 'Cliente registrado correctamente. Ya puedes iniciar sesión.',
      [esAdministrador ? 'administrador' : 'cliente']: usuario
    });
  } catch (error) {
    const status = error.status || (error.code === 11000 ? 409 : 500);
    const mensaje = error.code === 11000 ? 'Este correo ya está registrado.' : status >= 500 ? 'No pudimos completar el registro en este momento. Inténtalo de nuevo más tarde.' : error.message;
    res.status(status).json({ ok: false, mensaje: mensaje || 'Revisa los datos e inténtalo de nuevo.' });
  }
}

export async function iniciarSesion(req, res) {
  try {
    const contrasena = req.body.password ?? req.body.contrasena;
    const respuesta = await servicioAutenticacion.iniciarSesion(req.body.correo, contrasena);
    res.status(200).json({ ok: true, mensaje: `¡Bienvenido, ${respuesta.usuario.nombre}!`, ...respuesta });
  } catch (error) {
    const status = error.status || 500;
    const mensaje = status >= 500 ? 'No pudimos iniciar sesión en este momento. Inténtalo de nuevo más tarde.' : error.message;
    res.status(status).json({ ok: false, mensaje: mensaje || 'Revisa tu correo y contraseña e inténtalo de nuevo.' });
  }
}
