# Aplicación Móvil de Chat con Webhook

## 📱 Descripción

Aplicación móvil de chat que permite enviar mensajes de texto y audio a un webhook de n8n. La aplicación gestiona un ID de sesión único por usuario y muestra las respuestas del webhook en tiempo real.

## ✨ Características Principales

### 1. **Mensajes de Texto**
- Campo de entrada de texto con límite de 1000 caracteres
- Envío de mensajes al webhook con sessionId
- Indicadores de estado: enviando, enviado, error
- Scroll automático a nuevos mensajes

### 2. **Mensajes de Audio**
- Grabación de audio presionando y manteniendo el botón de micrófono
- Contador de duración durante la grabación
- Conversión automática a base64 para envío
- Reproducción de audios grabados con botón de play
- Sin límite de duración

### 3. **Gestión de Sesión**
- Generación automática de ID de sesión único (UUID)
- Persistencia en AsyncStorage entre sesiones
- Visualización de sesión en el header

### 4. **Interfaz de Chat**
- Burbujas de mensaje diferenciadas por tipo:
  - **Usuario**: Azul, alineadas a la derecha
  - **Agente/Webhook**: Gris, alineadas a la izquierda
- Timestamp en cada mensaje
- Estados visuales con iconos:
  - 🔄 Enviando (loading spinner)
  - ✓✓ Enviado (checkmark verde)
  - ⚠️ Error (icono de alerta rojo)

### 5. **Historial de Mensajes**
- Almacenamiento en memoria (no persistente)
- Vista conversacional completa
- Sin almacenamiento en base de datos

## 🔧 Configuración Técnica

### Webhook URL
```
https://n8n.srv991465.hstgr.cloud/webhook/020634b0-50f5-43fe-b52a-9cf6d8edfa81
```

### Formato de Envío (Texto)
```json
{
  "sessionId": "uuid-generado",
  "message": "Texto del mensaje",
  "type": "text"
}
```

### Formato de Envío (Audio)
```json
{
  "sessionId": "uuid-generado",
  "message": "Audio message (duración)",
  "type": "audio",
  "audio": "data:audio/mp4;base64,..."
}
```

### Formato de Respuesta Esperado
El webhook puede responder en dos formatos:

**Formato Array:**
```json
[
  {
    "output": "Respuesta del agente"
  }
]
```

**Formato Objeto:**
```json
{
  "output": "Respuesta del agente"
}
```

La aplicación maneja ambos formatos automáticamente.

## 📦 Dependencias

- **expo-av**: Grabación y reproducción de audio
- **uuid**: Generación de IDs únicos
- **@react-native-async-storage/async-storage**: Almacenamiento local
- **axios**: Peticiones HTTP
- **@expo/vector-icons**: Iconos de la interfaz

## 🎨 Diseño Mobile-First

- **Touch targets**: Mínimo 48px para Android
- **KeyboardAvoidingView**: Manejo automático del teclado
- **SafeAreaView**: Respeto de zonas seguras en iOS
- **Diseño responsive**: Compatible con diferentes tamaños de pantalla

## 🔐 Permisos Requeridos

### iOS
- **Micrófono**: "Record audio messages in chat"

### Android
- **RECORD_AUDIO**: Para grabar mensajes de voz

Los permisos se solicitan automáticamente al usuario la primera vez que intenta grabar audio.

## 🚀 Cómo Usar

### Enviar Mensaje de Texto
1. Escribir el mensaje en el campo de texto
2. Presionar el botón de envío (flecha)
3. El mensaje aparecerá con estado "enviando"
4. Al recibir respuesta, el estado cambiará a "enviado"
5. La respuesta del webhook aparecerá en gris

### Enviar Mensaje de Audio
1. Mantener presionado el botón de micrófono
2. Hablar mientras el contador de duración corre
3. Soltar el botón para detener y enviar
4. El audio se procesará y enviará automáticamente
5. Ver la respuesta del webhook en la conversación

### Reproducir Audio
1. Tocar el botón de play en cualquier mensaje de audio
2. El audio se reproducirá automáticamente

## 🎯 Flujo de la Aplicación

1. **Inicio**: Se genera/recupera el sessionId
2. **Usuario envía mensaje**: 
   - Se crea mensaje con estado "sending"
   - Se envía al webhook con sessionId
   - Estado cambia a "sent" si es exitoso
3. **Webhook responde**:
   - Se procesa la respuesta
   - Se crea mensaje del agente
   - Se añade a la conversación
4. **Historial**: Todos los mensajes permanecen en memoria durante la sesión

## 🎨 Colores del Tema

- **Background**: Negro (#0a0a0a)
- **Header**: Gris oscuro (#1a1a1a)
- **Usuario**: Azul (#007AFF)
- **Agente**: Gris (#333)
- **Input**: Gris oscuro (#2a2a2a)
- **Texto**: Blanco (#fff)

## 📱 Vista Previa

La aplicación muestra:
- Header con título y ID de sesión
- Área de mensajes con scroll automático
- Barra de entrada con:
  - Botón de micrófono (izquierda)
  - Campo de texto (centro)
  - Botón de envío (derecha)

## 🔄 Estados de Mensaje

| Estado | Visual | Descripción |
|--------|--------|-------------|
| sending | 🔄 Spinner | Mensaje en proceso de envío |
| sent | ✓✓ Verde | Mensaje enviado correctamente |
| error | ⚠️ Rojo | Error al enviar mensaje |

## 💡 Notas Importantes

1. **Sin almacenamiento persistente**: Los mensajes se pierden al cerrar la app
2. **SessionId persistente**: Se mantiene entre sesiones
3. **Sin autenticación**: Aplicación anónima con ID de sesión
4. **Manejo de errores**: Alertas visuales para errores de red o permisos
5. **Formato de audio**: Compatible con formatos de alta calidad

## 🐛 Solución de Problemas

### Error de permisos de audio
- Verificar que los permisos estén configurados en `app.json`
- Reiniciar la aplicación después de otorgar permisos

### Error de conexión al webhook
- Verificar conectividad a internet
- Confirmar que la URL del webhook esté activa
- Revisar formato de respuesta del webhook

### Audio no se reproduce
- Verificar que el archivo de audio se haya grabado correctamente
- Comprobar permisos de audio del dispositivo

## 📚 Estructura de Archivos

```
/app/frontend/
├── app/
│   └── index.tsx          # Pantalla principal de chat
├── app.json               # Configuración de Expo con permisos
└── package.json           # Dependencias
```

## 🔮 Mejoras Futuras Posibles

- Persistencia de mensajes en base de datos
- Notificaciones push
- Indicador de "escribiendo..."
- Emojis y stickers
- Envío de imágenes
- Búsqueda en historial
- Temas personalizables
- Exportar conversaciones
