# Asistente IA — Toñito (ICAYS NEXUS)

Carpeta dedicada para centralizar la documentación, guías de comportamiento y prompts de mejoras del asistente IA **Toñito** (Vertex AI / Gemini).

## Ubicaciones dedicadas en el proyecto
- **Documentación y guías maestras:** `asistente_ai/`
- **Backend (prompts `.md` y servicios de IA):**
  - `backend/src/main/resources/prompts/` (archivos `.md` de personalidad, mapa de NEXUS y reglas técnicas)
  - `backend/src/main/java/com/nexus/backend/service/VertexAiGeminiService.java`
  - `backend/src/main/java/com/nexus/backend/controller/AiAsistenteController.java`
- **Frontend (UI flotante y servicios):**
  - `frontend/src/components/asistente_ai/` (botón y ventana flotante global de Toñito)
  - `frontend/src/services/aiAsistenteService.ts`
