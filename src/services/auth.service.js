import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import Admin from '../models/Admin.js';
import Cliente from '../models/Cliente.js';

function crearError(mensaje, status = 400) {
  const error = new Error(mensaje);
  error.status = status;
  return error;
}

function validarDatosRegistro({ nombre, correo, password, contrasena }) {
  const clave = password ?? contrasena;
  if (typeof nombre !== 'string' || !nombre.trim() || typeof correo !== 'string' || !correo.trim() || typeof clave !== 'string' || !clave) {
    throw crearError('Nombre, correo y contraseña son obligatorios.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) throw crearError('El correo no tiene un formato válido.');
  if (clave.length < 12) throw crearError('La contraseña debe tener al menos 12 caracteres.');
  return clave;
}

function usuarioPublico(usuario) {
  const datos = usuario.toObject();
  delete datos.hashContrasena;
  return datos;
}

export async function registrar(datos) {
  const clave = validarDatosRegistro(datos);
  const correo = datos.correo.trim().toLowerCase();
  if (await Cliente.exists({ correo }) || await Admin.exists({ correo })) throw crearError('El correo ya está registrado.', 409);

  // Asegura que MongoDB haya creado el índice único del rol antes de elegir al primer administrador.
  await Admin.init();
  const hashContrasena = await bcrypt.hash(clave, 12);
  if (!(await Admin.exists({}))) {
    try {
      const administrador = await Admin.create({ nombre: datos.nombre.trim(), correo, hashContrasena });
      return usuarioPublico(administrador);
    } catch (error) {
      if (error.code !== 11000) throw error;
      const administradorExistente = await Admin.findOne({});
      if (!administradorExistente) throw error;
      if (administradorExistente.correo === correo) throw crearError('El correo ya está registrado.', 409);
    }
  }

  try {
    const cliente = await Cliente.create({ nombre: datos.nombre.trim(), correo, hashContrasena, rol: 'cliente' });
    return usuarioPublico(cliente);
  } catch (error) {
    if (error.code === 11000) throw crearError('El correo ya está registrado.', 409);
    throw error;
  }
}

export async function iniciarSesion(correoIngresado, contrasena) {
  if (typeof correoIngresado !== 'string' || !correoIngresado.trim()) throw crearError('Escribe tu correo electrónico para continuar.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correoIngresado.trim())) throw crearError('Revisa el correo: debe tener un formato como nombre@ejemplo.com.');
  if (typeof contrasena !== 'string' || !contrasena) throw crearError('Escribe tu contraseña para continuar.');
  const correo = correoIngresado.trim().toLowerCase();
  const administrador = await Admin.findOne({ correo }).select('+hashContrasena');
  const cliente = administrador ? null : await Cliente.findOne({ correo }).select('+hashContrasena');
  const usuario = administrador || cliente;
  if (!usuario || !(await bcrypt.compare(contrasena, usuario.hashContrasena))) throw crearError('No pudimos iniciar sesión. Revisa tu correo y contraseña e inténtalo de nuevo.', 401);

  const rol = administrador ? 'administrador' : 'cliente';
  const secretoJwt = process.env.SECRETO_JWT || process.env.JWT_SECRET;
  if (!secretoJwt) throw crearError('Falta configurar SECRETO_JWT en .env', 500);
  const token = jwt.sign({ sub: usuario.id, rol }, secretoJwt, { expiresIn: '8h' });
  return { usuario: { id: usuario.id, nombre: usuario.nombre, correo: usuario.correo, rol }, token };
}
