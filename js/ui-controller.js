/**
 * UI Controller
 * Maps gestures to UI actions (Scroll, Click, Move Cursor).
 */

class UIController {
    constructor() {
        this.cursor = document.querySelector('#gesture-cursor');
        this.scrollContainer = document.querySelector('.scroll-content');
        this.width = window.innerWidth;
        this.height = window.innerHeight;

        // Config
        this.sensitivity = 1.5;
        this.isClicking = false;
        this.lastX = 0;
        this.lastY = 0;

        // Audio
        this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();

        // Scrolling State
        this.scrollVelocity = { x: 0, y: 0 };
        this.isScrolling = false;

        // Selectors
        this.interactables = ['.click-target', 'button', 'a', 'input'];
    }

    playSound(type) {
        if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
        const oscillator = this.audioCtx.createOscillator();
        const gainNode = this.audioCtx.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(this.audioCtx.destination);

        if (type === 'click') {
            oscillator.type = 'sine';
            oscillator.frequency.setValueAtTime(800, this.audioCtx.currentTime);
            oscillator.frequency.exponentialRampToValueAtTime(300, this.audioCtx.currentTime + 0.1);
            gainNode.gain.setValueAtTime(0.3, this.audioCtx.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioCtx.currentTime + 0.1);
            oscillator.start();
            oscillator.stop(this.audioCtx.currentTime + 0.1);
        } else if (type === 'hover') {
            oscillator.type = 'triangle';
            oscillator.frequency.setValueAtTime(200, this.audioCtx.currentTime);
            gainNode.gain.setValueAtTime(0.05, this.audioCtx.currentTime);
            gainNode.gain.linearRampToValueAtTime(0, this.audioCtx.currentTime + 0.05);
            oscillator.start();
            oscillator.stop(this.audioCtx.currentTime + 0.05);
        }
    }

    update(gesture, landmarks, confidence) {
        if (!landmarks) return;

        // 1. Cursor Position (Track Index Tip [8] or Wrist [0])
        const rawX = landmarks[8].x;
        const rawY = landmarks[8].y;

        // Mirror and Scale
        const targetX = (1 - rawX) * this.width;
        const targetY = rawY * this.height;

        // LERP for smooth cursor
        const lerp = 0.15;
        this.lastX = this.lastX + (targetX - this.lastX) * lerp;
        this.lastY = this.lastY + (targetY - this.lastY) * lerp;

        this.cursor.style.transform = `translate(${this.lastX}px, ${this.lastY}px)`;

        // 2. Logic Handling
        if (gesture === "Fist") {
            // STOP EVERYTHING
            this.isScrolling = false;
            this.scrollVelocity = { x: 0, y: 0 };
            this.cursor.style.border = "2px solid red";
            this.clearDirectionIndicator();
        } else {
            this.cursor.style.border = "2px solid white";
        }

        if (gesture === "Pinch") {
            this.triggerClick();
        } else {
            this.releaseClick();
        }

        // 3. Scroll Logic (Robotic Joystick)
        if (gesture === "Open Palm") {
            this.isScrolling = true;
            this.cursor.style.backgroundColor = 'transparent';
            this.cursor.style.border = '2px dashed #00ff00';

            // Center is 0.5, 0.5
            // Joystick Deadzones
            const deadzoneX = 0.15; // 15% deadzone
            const deadzoneY = 0.15;

            const dx = rawX - 0.5; // -0.5 (Right) to 0.5 (Left)
            const dy = rawY - 0.5; // -0.5 (Top) to 0.5 (Bottom)

            // Speed Multiplier - Tune this for feel
            const speedBase = 60;
            const speedExp = 1.5; // Exponential curve for precision at low speed, speed at high

            // X Scroll
            if (Math.abs(dx) > deadzoneX) {
                const sign = Math.sign(dx);
                const magnitude = Math.abs(dx) - deadzoneX;
                // rawX < 0.5 is Right Side -> Scroll Right (positive scrollLeft)
                // dx is negative. so -dx -> positive.
                this.scrollVelocity.x = -sign * Math.pow(magnitude * 2, speedExp) * speedBase;
            } else {
                this.scrollVelocity.x = 0;
            }

            // Y Scroll
            if (Math.abs(dy) > deadzoneY) {
                const sign = Math.sign(dy);
                const magnitude = Math.abs(dy) - deadzoneY;
                // rawY < 0.5 is Top -> Scroll Up (negative scrollTop)
                // dy is negative for Top. So just dy work?
                // dy = -0.3. Scroll Up. We want negative scrollBy.
                this.scrollVelocity.y = sign * Math.pow(magnitude * 2, speedExp) * speedBase;
            } else {
                this.scrollVelocity.y = 0;
            }

            // Apply Scroll
            // Global scroll
            window.scrollBy(this.scrollVelocity.x, this.scrollVelocity.y);
            // Element scroll
            this.handleContainerScroll(this.scrollVelocity.x, this.scrollVelocity.y);

            this.updateDirectionIndicator(this.scrollVelocity.x, this.scrollVelocity.y); // Pass velocities not raw dx/dy

        } else if (gesture !== "Fist") {
            this.isScrolling = false;
            this.clearDirectionIndicator();
            this.cursor.style.border = '2px solid var(--accent-color)';
            this.cursor.style.backgroundColor = 'transparent';
        }

        this.checkHover();
    }

    updateDirectionIndicator(vx, vy) {
        const arrows = {
            up: document.getElementById('arrow-up'),
            down: document.getElementById('arrow-down'),
            left: document.getElementById('arrow-left'),
            right: document.getElementById('arrow-right')
        };

        if (!arrows.up) return;

        Object.values(arrows).forEach(el => el.style.opacity = '0.1');

        // Visual Threshold
        const threshold = 1;

        if (vy < -threshold) arrows.up.style.opacity = '1';
        if (vy > threshold) arrows.down.style.opacity = '1';
        if (vx < -threshold) arrows.left.style.opacity = '1'; // Scroll Left means content moves right, view moves left. Usually scroll -10 moves left.
        if (vx > threshold) arrows.right.style.opacity = '1';
    }

    clearDirectionIndicator() {
        const arrows = document.querySelectorAll('.hud-arrow');
        arrows.forEach(el => el.style.opacity = '0.1');
    }

    handleContainerScroll(dx, dy) {
        const element = document.elementFromPoint(this.lastX, this.lastY);
        if (element && element.closest('.scroll-content')) {
            const container = element.closest('.scroll-content');
            container.scrollTop += dy;
            container.scrollLeft += dx;
        }
    }

    triggerClick() {
        if (!this.isClicking) {
            this.cursor.classList.add('clicking');
            this.isClicking = true;
            this.playSound('click');

            const element = document.elementFromPoint(this.lastX, this.lastY);
            if (element) {
                element.click();
            }
        }
    }

    releaseClick() {
        if (this.isClicking) {
            this.cursor.classList.remove('clicking');
            this.isClicking = false;
        }
    }

    checkHover() {
        const element = document.elementFromPoint(this.lastX, this.lastY);
        if (element) {
            const interactive = element.closest(this.interactables.join(','));
            if (interactive && !interactive.classList.contains('hover-active')) {
                this.cursor.classList.add('hovered');
                interactive.classList.add('hover-active');
                this.playSound('hover');

                document.querySelectorAll('.hover-active').forEach(el => {
                    if (el !== interactive) el.classList.remove('hover-active');
                });
            } else if (!interactive) {
                this.cursor.classList.remove('hovered');
                document.querySelectorAll('.hover-active').forEach(el => el.classList.remove('hover-active'));
            }
        }
    }
}
