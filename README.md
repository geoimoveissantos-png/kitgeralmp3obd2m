# Knight AI — K.I.T.T. Tesla Cockpit

Aplicação web React + TypeScript + Express inspirada no painel de **Knight Rider (K.I.T.T.)** integrado a um cockpit estilo **Tesla**, com telemetria animada, módulos de voz em áudio real, síntese neural via FishAudio / Gemini TTS e comandos inteligentes via Gemini API.

## Funcionalidades

- **Scanner de Vigilância Halógeno (8 células)**: Animação contínua com persistência luminosa e resposta dinâmica aos modos `NORMAL CRUISE`, `AUTO CRUISE`, `PURSUIT` e `TURBO BOOST`.
- **Console Central K.I.T.T.**: Modulador de voz em LED de 3 colunas sincronizado ao áudio, botões de modo de condução e pods iluminados (`AIR`, `OIL`, `S1`, `S2`, `P1`–`P4`).
- **Canvas Tesla x K.I.T.T.**: Visualização de pista em perspectiva com radar Doppler, alvos adjacentes, silhueta superior do Pontiac Trans Am, modo Ski (`P2`), contramedidas Micro-Jam (`P3`), aero-fins Super Pursuit (`P4`) e propulsores Turbo Boost (`P1`).
- **Telemetria de Bordo**: 10 pods diagnósticos (`ALT`, `OIL PRESS`, `OIL TEMP`, `EGT`, `FUEL`, `AUX`, `SAT COMM`, `ACC`, `RADAR`, `MPI`) e medidor vertical de potência.
- **6 Módulos de Comando & Áudio**: `Módulo Segurança`, `Módulo Limpeza`, `Módulo Chuva`, `Módulo Posto`, `Módulo Policial` e `Módulo Pédebreque`, acionáveis por toque ou comando de voz/texto.
- **Comunicação IA & Estúdio de Voz**: Integração server-side com `@google/genai` (`gemini-4-hydrogen` e `gemini-3.8-flash-lite-tts`), proxy FishAudio (`/api/tts/fishaudio`) e síntese local via Web Speech API, além de entrada por microfone e música tema com ducking automático.

## Variáveis de Ambiente

Configure no painel Secrets do AI Studio ou no arquivo `.env`:

- `GEMINI_API_KEY`: Chave da API Gemini usada no servidor para comandos inteligentes e Gemini TTS.
- `FISHAUDIO_API_KEY`: Chave da API FishAudio para síntese de voz neural em nuvem (opcional; faz fallback para voz local quando ausente).

## Execução

```bash
npm install
npm run dev
```

O servidor Express + Vite inicia na porta `3000` (`http://0.0.0.0:3000`).
