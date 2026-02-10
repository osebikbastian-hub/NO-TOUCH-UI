/**
 * Main Application Entry Point
 * Initializes engines and handles global state.
 */

window.onload = function () {
    const videoElement = document.querySelector('.input_video');
    const canvasElement = document.querySelector('.output_canvas');
    const fpsCounter = document.getElementById('fps-counter');
    const gestureNameEl = document.getElementById('gesture-name');
    const guideItems = document.querySelectorAll('.guide-item');
    const modeIndicator = document.getElementById('mode-indicator');

    let lastTime = Date.now();
    let frameCount = 0;

    const uiController = new UIController();
    const demo3d = new Demo3D('canvas-3d');

    let isNoTouchEnabled = true;
    document.getElementById('toggle-notouch').addEventListener('click', () => {
        isNoTouchEnabled = !isNoTouchEnabled;
        document.getElementById('toggle-notouch').innerText = isNoTouchEnabled ? "Disable No-Touch" : "Enable No-Touch";
        document.querySelector('.cursor').style.display = isNoTouchEnabled ? 'block' : 'none';
        modeIndicator.innerText = isNoTouchEnabled ? "Mode: Active" : "Mode: Disabled";
    });

    // Mode Selector
    const modeBtns = document.querySelectorAll('.mode-btn');
    modeBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            modeBtns.forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');

            const mode = e.target.getAttribute('data-mode');
            modeIndicator.innerText = `Mode: ${mode.charAt(0).toUpperCase() + mode.slice(1)}`;

            const cursor = document.querySelector('.cursor');
            if (mode === 'hospital') {
                cursor.style.backgroundColor = '#00ff88';
                uiController.sensitivity = 1.0;
                modeIndicator.style.color = '#00ff88';
            } else if (mode === 'kiosk') {
                cursor.style.backgroundColor = '#ffcc00';
                uiController.sensitivity = 2.0;
                modeIndicator.style.color = '#ffcc00';
            } else {
                cursor.style.backgroundColor = 'var(--cursor-color)';
                uiController.sensitivity = 1.5;
                modeIndicator.style.color = 'white';
            }
        });
    });

    const onGesture = (gesture, landmarks, confidence) => {
        if (!isNoTouchEnabled) return;

        gestureNameEl.innerText = gesture;
        const confMeter = document.getElementById('confidence-meter');
        if (confMeter) confMeter.innerText = `Conf: ${Math.round(confidence * 100)}%`;

        guideItems.forEach(item => item.classList.remove('active'));
        if (gesture === "Open Palm") document.getElementById('guide-palm').classList.add('active');
        if (gesture === "Fist") document.getElementById('guide-fist').classList.add('active');
        if (gesture === "Point") document.getElementById('guide-point').classList.add('active');
        if (gesture === "Pinch") document.getElementById('guide-pinch').classList.add('active');

        uiController.update(gesture, landmarks, confidence);

        const demoSection = document.getElementById('3d-demo');
        const rect = demoSection.getBoundingClientRect();
        if (rect.top < window.innerHeight && rect.bottom > 0) {
            demo3d.interact(gesture, landmarks);
        }

        frameCount++;
        const now = Date.now();
        if (now - lastTime >= 1000) {
            fpsCounter.innerText = frameCount;
            frameCount = 0;
            lastTime = now;
        }
    };

    const engine = new GestureEngine(videoElement, canvasElement, onGesture);
    engine.start();

    console.log("No-Touch UI System Initialized");
};
