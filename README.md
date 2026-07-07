# 🛡️ System Integrity TD

[![Vite](https://img.shields.io/badge/Vite-6.x-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![React](https://img.shields.io/badge/React-19.x-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.x-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

An immersive, highly polished retro-cyberpunk **Tactical Grid Tower Defense Game** built with React, Vite, Tailwind CSS, and Motion.

Deploy localized defense modules along critical system channels to quarantine and destroy incoming malware packages before they breach the system core!

![System Integrity TD Banner](https://picsum.photos/seed/cyberpunk/1200/630)

---

## 🕹️ Game Overview

In **System Integrity TD**, you are the Lead Security Operator defending a vulnerable central processor. Rogue malware packages are advancing through the circuit lines. You must analyze the ingress paths, manage your **Buffer Gold** resources, and deploy specialized defense modules to safeguard the matrix.

The game features dual ground channels (**Lane A** and **Lane B**) along with a high-priority central **Flying Channel** which bypassed standard ground defenses. Use your strategic wit, keyboard hotkeys, and heavy tactical abilities to secure 20 waves of escalating threats.

---

## ⚡ Key Features

*   **7 Specialized Defense Modules:** From fast-firing Blasters to chain-lightning generators and custom buff-providing Beacons.
*   **8 Diverse Malware Threats:** Fight back against swift reconnaissance units, armored brute-force files, self-replicating splitters, and colossal system bosses.
*   **Dual Ground & Flying Lanes:** Balance defenses between Lane A (top path), Lane B (bottom path), and the central Air Lane (only targetable by anti-air weapons!).
*   **2 High-Impact Tactical Abilities:**
    *   🚀 **Overclock System:** Overcharges all towers to shoot **40% faster** for 8 seconds.
    *   ☄️ **Airstrike:** Launches a heavy tactical bombing run in a target radius (ignores air units).
*   **Adaptive Audio Feedback:** Features a custom retro synthesizer audio engine built on top of the browser's Web Audio API.
*   **Persistence & Statistics:** Tracks and stores your high scores per difficulty parameters inside local memory persistence.
*   **Immersive Cyberpunk Aesthetics:** Elegant custom typography pairing ("Share Tech Mono" + "Inter"), vintage phosphor radar sweeps, custom neon glowing particles, and screen-shake visual impacts.

---

## 🏗️ Tactical Armory (Defense Modules)

| Module | Cost | Base Range | Base Damage | Fire Rate (s) | Type | Tactical Description |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Blaster** | 40G | 2.2 | 11 | 0.65s | Ground | Fast, reliable projectile weapon. Ideal for early setups. |
| **Pulse** | 70G | 1.9 | 16 | 1.30s | Ground Splash | Launches heavy explosive rounds dealing splash damage. |
| **Sniper** | 95G | 4.6 | 50 | 2.80s | **Anti-Air** | Long range, extremely high-damage. Defends against flying units. |
| **Frost** | 60G | 1.9 | 3 | 1.00s | AOE Slow | Chills a whole area, slowing down malware movement speeds. |
| **Chain** | 85G | 2.6 | 14 | 1.10s | **Anti-Air Chain**| Discharges electric currents arcing instantly between multiple enemies. |
| **Poison** | 75G | 2.0 | 4 | 1.00s | Acid Stacking | Injects corrosion stacks bypassing shields and ticking true damage. |
| **Beacon** | 90G | 2.4 | - | Aura | Utility Buff | Fires no weapon, but boosts surrounding towers' damage and fire rates. |

---

## 🦠 Malware Database (Enemy Catalog)

*   🔴 **Basic:** Standard packet files. Low armor but high numbers.
*   🟡 **Fast:** Recon files traversing circuitry lines at high velocities.
*   ⚫ **Tank:** Bulky core dumps requiring concentrated, heavy firepower.
*   🟣 **Flying:** Airborne vectors ignoring ground lanes entirely down the center track.
*   🔵 **Shielded:** Regenerates custom armor barriers when avoiding damage for a short period.
*   🟢 **Splitter:** Self-replicating file that splits into 2 swift **Splitlings** upon termination.
*   💖 **Boss:** Colossal malware arriving every 5 waves. Enrages and moves 70% faster under 30% HP.

---

## ⌨️ Tactical Controls & Hotkeys

For high-speed operation, use the following keybindings directly in the interface:

*   `Q` - Arm Blaster module
*   `W` - Arm Pulse module
*   `E` - Arm Sniper module
*   `R` - Arm Frost module
*   `T` - Arm Chain module
*   `Y` - Arm Poison module
*   `U` - Arm Beacon module
*   `1` - Select / Trigger **Airstrike**
*   `2` - Fire **Overclock** system
*   `Esc` - Clear current weapon/ability selections

---

## 🚀 Getting Started

### Prerequisites

*   Node.js (v18+)
*   npm or yarn

### Installation & Local Run

1. Clone this repository:
   ```bash
   git clone https://github.com/username/system-integrity-td.git
   cd system-integrity-td
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Spin up the local development server:
   ```bash
   npm run dev
   ```

4. Build the application for production deployment:
   ```bash
   npm run build
   ```

---

## 🎨 Visual Language

*   **Void Canvas:** `#0a0f0d` - Deep midnight cybernetic backdrop.
*   **Phosphor Amber:** `#ffb454` - Retro digital terminal display accents.
*   **Danger Red:** `#ff5f5a` - Malware intrusion alarms and damage ticks.
*   **Cohesive Font Selection:** **Share Tech Mono** (for interface status blocks and terminals) paired with **Inter** (for high legibility on parameters and descriptions).

---

Designed with care. **Defend your grid!** 🖥️🛡️
