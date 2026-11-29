# API de El Café de Lita

Backend inicial con Node.js, Express y MongoDB Atlas. El frontend React consumirá las rutas bajo `/api`.

## Panel de administración React

El frontend está en `frontend/` y usa Vite. Para ejecutarlo en desarrollo:

1. En una terminal, inicia el backend desde la raíz con `npm run dev`.
2. En otra terminal: `cd frontend`, `npm install` y `npm run dev`.
3. Abre la dirección local que muestra Vite (por defecto `http://localhost:5173`).
4. Inicia sesión con la cuenta de administrador creada mediante `POST /api/auth/registro`.

Si el backend no está en `http://localhost:3000/api`, copia `frontend/.env.example` a `frontend/.env` y configura `VITE_API_URL`. La primera entrega incluye login de administrador y dashboard conectado a los pedidos; desde allí se pueden cambiar el estado y marcar los pagos recibidos.

La tienda pública se abre en `/` e incluye menú por categorías, carrito y envío de pedidos. El panel administrativo está en `/admin` y el login en `/admin/login`.

## Preparación

1. Instalar una versión LTS de Node.js.
2. Ejecutar `npm install`.
3. Copiar `.env.example` a `.env` y configurar `URI_MONGODB`, `SECRETO_JWT` y los datos del administrador inicial. Si ya tienes `.env` con nombres en inglés, el backend conserva compatibilidad con esos nombres.
4. En MongoDB Atlas, permitir la conexión desde el entorno donde se ejecutará la API y usar un usuario de base de datos con permisos limitados a esta base.
5. Crear la primera cuenta desde Postman con `POST /api/auth/registro`; el primer registro será administrador.
6. Ejecutar `npm run dev` durante el desarrollo o `npm start` para iniciar el servidor.

No subir `.env` ni incluir credenciales de Atlas en React. El backend calcula los precios y la tarifa desde datos almacenados/configuración del servidor; no confía en totales enviados por el navegador.

## Rutas principales

| Método | Ruta | Acceso | Uso |
|---|---|---|---|
| GET | `/api/health` | Público | Estado del servicio |
| POST | `/api/auth/registro` | Público | Primer registro crea administrador; los siguientes crean clientes |
| POST | `/api/auth/login` | Público | Inicio de sesión de administrador o cliente |
| GET | `/api/categories` | Público | Categorías activas |
| POST/PATCH | `/api/categories` | Administrador | Crear o editar categoría |
| GET | `/api/products` | Público | Productos activos; acepta `?categoria=<id>` y `?disponible=true` |
| POST/PATCH | `/api/products` | Administrador | Crear o editar producto |
| POST | `/api/products/:id/imagen` | Administrador | Subir o reemplazar imagen de producto |
| POST | `/api/categories/:id/imagen` | Administrador | Subir o reemplazar imagen de categoría |
| POST | `/api/orders` | Público | Crear pedido; el servidor calcula precios y domicilio |
| GET | `/api/orders` | Administrador | Consultar pedidos; acepta `?estado=recibido` |
| PATCH | `/api/orders/:id/status` | Administrador | Actualizar estado |
| PATCH | `/api/orders/:id/payment` | Administrador | Marcar pago `pending` o `paid` |
| GET/PATCH | `/api/settings` | Administrador | Consultar y guardar tarifa, opciones de entrega y datos del café |
| GET | `/api/settings/public` | Público | Consultar tarifa y opciones de entrega habilitadas |

Para rutas de administrador, enviar `Authorization: Bearer <token>`.

En Postman, enviar un JSON a `POST /api/auth/registro` con `nombre`, `correo` y `password` (mínimo 12 caracteres). Si aún no existe administrador, ese primer registro obtiene el rol `administrador`; todos los siguientes obtienen el rol `cliente`. MongoDB aplica un índice único al rol de administrador para impedir que registros simultáneos creen más de uno. La respuesta incluye `ok`, `mensaje` y el objeto `administrador` o `cliente`, sin devolver la contraseña ni iniciar sesión automáticamente.

El backend asigna el rol y no acepta que el cliente lo elija en el cuerpo de la petición. Las contraseñas se guardan como hash bcrypt. El inicio de sesión en `/api/auth/login` funciona para ambos roles y devuelve un token.

Para subir una imagen, enviar `multipart/form-data` con el campo `imagen` y el token de administrador. Se aceptan JPG, PNG, WEBP y AVIF hasta 5 MB. Los archivos quedan organizados en Cloudinary bajo `el-cafe-de-lita/productos` o `el-cafe-de-lita/categorias`; la API guarda la URL segura y el identificador del recurso en MongoDB. Al reemplazar una imagen, intenta eliminar la anterior.

Antes de subirlas a Cloudinary, el backend corrige la orientación, limita las imágenes a 1600 × 1600 píxeles y las convierte a WebP. Si el archivo optimizado todavía supera aproximadamente 400 KB, reduce gradualmente la calidad para ahorrar espacio.

La integración utiliza las variables `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` y `CLOUDINARY_API_SECRET`. La clave secreta solo se utiliza en el backend. El SDK oficial de Cloudinary permite configurar estas credenciales en Node.js y subir archivos mediante `upload_stream` ([documentación](https://cloudinary.com/documentation/node_integration)).

## Contrato de creación de pedido

```json
{
  "cliente": { "nombre": "Nombre del cliente", "telefono": "3001234567" },
  "productos": [{ "productoId": "ID_DE_MONGODB", "cantidad": 2 }],
  "tipoEntrega": "domicilio",
  "direccion": { "detalle": "Dirección", "indicaciones": "Indicaciones" },
  "observaciones": "Sin observaciones"
}
```

`tipoEntrega` acepta `domicilio` o `recogida`. En domicilio se añade `TARIFA_DOMICILIO_COP` (por defecto 3000 COP). El pago se registra inicialmente como `pendiente`, para pagarse al recibir o recoger.

## Decisiones pendientes

- Definir zona de cobertura de domicilios y si la tarifa de $3.000 aplica a todas las direcciones.
- Confirmar si los clientes pedirán como invitados (recomendado para el primer alcance).
- Acordar reglas de cancelación, horarios y datos finales del menú.
- En producción, servir la API por HTTPS y configurar `ORIGEN_CLIENTE` con el dominio real de React.
