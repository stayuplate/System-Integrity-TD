# 🛡️ SYSTEM INTEGRITY: Channel Defense Terminal v4.8

[![React v19](https://img.shields.io/badge/React-19.0-61dafb.svg?style=flat-round&logo=react)](https://react.dev)
[![TypeScript v5](https://img.shields.io/badge/TypeScript-5.8-blue.svg?style=flat-round&logo=typescript)](https://www.typescriptlang.org)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-4.0-38bdf8.svg?style=flat-round&logo=tailwind-css)](https://tailwindcss.com)
[![Vite](https://img.shields.io/badge/Vite-6.0-646cff.svg?style=flat-round&logo=vite)](https://vite.dev)

A highly polished, ultra-immersive cyberpunk-themed HTML5 Canvas Tower Defense game built using **React 19**, **TypeScript**, **Tailwind CSS**, and **Motion**.

![System Integrity Terminal Banner](https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=1200&h=500&q=80)

---

## 🎮 Game Concept

In **System Integrity**, you assume the role of an Elite Cyber Security Architect. Anomalous digital waveforms and corrupted packet anomalies are attempting to breach the core registry pipelines of the central processor unit. By deploying specialized, high-frequency security defense modules (weapon towers), you must sanitize the active data lanes and preserve system health.

### Key Game Features:
*   **High-Frequency Simulation Engine**: Decoupled from React's state updates using standard `useRef` buffers and high-performance `requestAnimationFrame` render loops, allowing for buttery smooth gameplay.
*   **Atmospheric CRT/VHS Shader Effects**: Implemented directly on the canvas using subtle scanline offsets, screen-shake impulses, horizontal glitches, and localized chromatic aberration when nodes crash.
*   **Modular Web Audio API Synthesizer**: Deep resonant sub-bass growls, sample-and-hold mechanical glitches, bitcrushed sweep filters, and low-frequency oscillator (LFO) ambient background drones that swell with wave intensity.
*   **Advanced Pathfinding & Conduit Logic**: Two parallel ground channels (Lane A & Lane B) alongside an independent overhead flying vector.
*   **Tactical Abilities & Upgrades**: Trigger columns of orbital airstrikes and overclock units' reload speed dynamically using hotkeys.

---

## 🏗️ Technical Architecture

To maintain excellent code quality, separation of concerns, and token-size discipline, the game has been fully refactored into a modular React component layout:

*   **`src/App.tsx`**: Serves as the central game controller, setting up standard hooks, managing global layout transitions (Menu, Selection, Play, End Screen), keyboard triggers, and running the core physics tick simulation.
*   **`src/components/SelectScreen.tsx`**: Difficulty calibration (Easy, Normal, Hard) and local persistence score retrieval.
*   **`src/components/PlayHud.tsx`**: Sleek real-time HUD showing system health, gold reserves, wave progress, and overclock cooldown monitors.
*   **`src/components/ArmoryPanel.tsx`**: Weapons select market, hotkeys guide, and next wave deployment triggers.
*   **`src/components/UpgradePanel.tsx`**: Dynamic module leveling matrix with detailed stat scaling indicators and recycling/refunding capabilities.
*   **`src/audio.ts`**: Pure procedural audio synthesizer running on the standard browser Web Audio API (no heavy external assets required).
*   **`src/types.ts`**: Shared TypeScript declarations for entities, configurations, and effect interfaces.
*   **`src/constants.ts` & `src/utils.ts`**: Helper calculations, grid metrics, custom beacon buff systems, and coordinates maps.

---

## 🛠️ Installation & Setup

Ensure you have **Node.js** (v18+) installed.

1.  **Install dependencies**:
    ```bash
    npm install
    ```
2.  **Launch local development terminal**:
    ```bash
    npm run dev
    ```
3.  **Compile the production bundle**:
    ```bash
    npm run build
    ```
4.  **Launch production preview server**:
    ```bash
    npm run start
    ```

---

## 🚀 Weaponry Inventory & Command Matrix

| Hotkey | Module Type | Cost | Focus Target | Unique Capability |
| :---: | :--- | :---: | :--- | :--- |
| **Q** | **Blaster** | `80G` | Ground & Air | High fire rate, reliable starter module. |
| **W** | **Pulse Bomb** | `130G` | Ground Only | Explodes in a wide radius on impact. |
| **E** | **Sniper Railgun**| `180G` | Ground & Air | Penetrating ultra-range high damage beam. |
| **R** | **Frost Emitter**| `110G` | Ground Only | Emits a sub-zero pulse slow field. |
| **T** | **Chain Lightning**|`160G`| Ground Only | Emits high-voltage arcing shocks. |
| **Y** | **Poison Acid** | `140G` | Ground Only | Inflicts ticking corrosive toxic stacks. |
| **U** | **System Beacon** |`120G`| Support Aura | Speeds up and strengthens surrounding units. |

### ⚡ Tactical Ability Controls:
*   `[1]` **Orbital Airstrike** (24s Cooldown) — Launches a payload of high-explosive charges in a chosen grid column.
*   `[2]` **System Overclock** (20s Cooldown) — Speeds up the reload speed of all deployed modules by `+40%` for `6.5s`.
*   `[ESC]` **Deselect / Cancel** — Closes active weapon shop item or selection interface.

---

## 🏆 Development Principles

*   **Pristine UI Craftsmanship**: Generous negative space, zero-bloat modular panels, and professional display typography (Space Grotesk and Inter).
*   **Zero AI-Slop Design**: No useless telemetry counters, artificial port prints, or fake terminal log lines. True terminal elegance comes from clean grid spacing, subtle glows, and pure mechanical feedback.
*   **Offline-Ready local persistence**: Stores highest system records locally on the user's browser securely using client-side `localStorage`.

---

*System Integrity © 2026. Secured under MIT License.*
