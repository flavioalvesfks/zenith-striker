/* Controles independentes por pointerId para mover e disparar simultaneamente.
   A entrada é compartilhada com o teclado, sem modificar o motor de pontuação. */
const TOUCH_SETTINGS_KEY = 'zenithTouchSettings';
const DEFAULT_TOUCH_SETTINGS = Object.freeze({ side: 'left', sensitivity: 'normal', size: 'normal' });
const TOUCH_SENSITIVITY = Object.freeze({ low: .75, normal: 1, high: 1.3 });

function normalizeTouchSettings(value) {
    return {
        side: ['left', 'right'].includes(value?.side) ? value.side : DEFAULT_TOUCH_SETTINGS.side,
        sensitivity: ['low', 'normal', 'high'].includes(value?.sensitivity) ? value.sensitivity : DEFAULT_TOUCH_SETTINGS.sensitivity,
        size: ['small', 'normal', 'large'].includes(value?.size) ? value.size : DEFAULT_TOUCH_SETTINGS.size
    };
}
function readTouchSettings() {
    try {
        return normalizeTouchSettings(JSON.parse(localStorage.getItem(TOUCH_SETTINGS_KEY) || 'null'));
    } catch (_) {
        return { ...DEFAULT_TOUCH_SETTINGS };
    }
}

class TouchControls {
    constructor(joystick, knob, fireButton, isActive) {
        this.joystick = joystick;
        this.knob = knob;
        this.fireButton = fireButton;
        this.isActive = isActive;
        this.movePointer = null;
        this.firePointer = null;
        this.keyboardFire = false;
        this.x = 0;
        this.y = 0;
        this.firing = false;
        this.sensitivity = TOUCH_SENSITIVITY.normal;
        this.bind();
    }
    capture(el, id) {
        try { el.setPointerCapture(id); } catch (_) { /* synthetic events / cancelled pointer */ }
    }
    release(el, id) {
        try { if (el.hasPointerCapture(id)) el.releasePointerCapture(id); } catch (_) {}
    }
    updateMove(event) {
        const rect = this.joystick.getBoundingClientRect();
        const radius = Math.max(1, Math.min(rect.width, rect.height) * .5);
        const dx = event.clientX - (rect.left + rect.width / 2);
        const dy = event.clientY - (rect.top + rect.height / 2);
        const length = Math.hypot(dx, dy);
        const strength = Math.min(1, length * this.sensitivity / (radius * .72));
        // Zona morta pequena, aceleração proporcional, magnitude máxima 1.
        const magnitude = strength <= .13 ? 0 : (strength - .13) / .87;
        this.x = length ? dx / length * magnitude : 0;
        this.y = length ? dy / length * magnitude : 0;
        const visual = Math.min(length, radius * .48);
        const px = length ? dx / length * visual : 0;
        const py = length ? dy / length * visual : 0;
        this.knob.style.transform = `translate(calc(-50% + ${px}px), calc(-50% + ${py}px))`;
    }
    clearMove() {
        const id = this.movePointer;
        this.movePointer = null;
        this.x = 0; this.y = 0;
        this.knob.style.transform = 'translate(-50%, -50%)';
        if (id !== null) this.release(this.joystick, id);
    }
    refreshFire() {
        this.firing = this.firePointer !== null || this.keyboardFire;
        this.fireButton.classList.toggle('is-pressed', this.firing);
        this.fireButton.setAttribute('aria-pressed', String(this.firing));
    }
    clearFire() {
        const id = this.firePointer;
        this.firePointer = null;
        this.keyboardFire = false;
        this.refreshFire();
        if (id !== null) this.release(this.fireButton, id);
    }
    reset() {
        this.clearMove();
        this.clearFire();
    }
    bind() {
        const j = this.joystick, f = this.fireButton;
        j.addEventListener('pointerdown', e => {
            if (!this.isActive() || this.movePointer !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
            e.preventDefault();
            this.movePointer = e.pointerId;
            this.capture(j, e.pointerId);
            this.updateMove(e);
        });
        j.addEventListener('pointermove', e => {
            if (e.pointerId !== this.movePointer) return;
            e.preventDefault();
            this.updateMove(e);
        });
        for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
            j.addEventListener(event, e => { if (e.pointerId === this.movePointer) this.clearMove(); });
        }
        f.addEventListener('pointerdown', e => {
            if (!this.isActive() || this.firePointer !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
            e.preventDefault();
            this.firePointer = e.pointerId;
            this.capture(f, e.pointerId);
            this.refreshFire();
        });
        for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
            f.addEventListener(event, e => {
                if (e.pointerId !== this.firePointer) return;
                this.firePointer = null;
                this.refreshFire();
                this.release(f, e.pointerId);
            });
        }
        f.addEventListener('keydown', e => {
            if (!this.isActive() || ![' ', 'Enter'].includes(e.key)) return;
            e.preventDefault(); e.stopPropagation();
            this.keyboardFire = true; this.refreshFire();
        });
        f.addEventListener('keyup', e => {
            if (![' ', 'Enter'].includes(e.key)) return;
            e.preventDefault(); e.stopPropagation();
            this.keyboardFire = false; this.refreshFire();
        });
        f.addEventListener('blur', () => { this.keyboardFire = false; this.refreshFire(); });
        for (const el of [j, f]) el.addEventListener('contextmenu', e => e.preventDefault());
        // Fallback se o navegador não suportar pointer capture.
        window.addEventListener('pointerup', e => {
            if (e.pointerId === this.movePointer) this.clearMove();
            if (e.pointerId === this.firePointer) {
                this.firePointer = null; this.refreshFire();
            }
        });
        window.addEventListener('pointercancel', e => {
            if (e.pointerId === this.movePointer) this.clearMove();
            if (e.pointerId === this.firePointer) {
                this.firePointer = null; this.refreshFire();
            }
        });
    }
}

