/**
 * 3D Viewer Logic (Three.js)
 */

class Demo3D {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        if (!this.container) return; // Fail gracefully

        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(75, this.container.clientWidth / this.container.clientHeight, 0.1, 1000);
        this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true }); // Alpha for transparent bg

        this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
        this.container.appendChild(this.renderer.domElement);

        // Add Objects - Futuristic Icosahedron
        const geometry = new THREE.IcosahedronGeometry(1, 1); // Radius 1, Detail 1
        const material = new THREE.MeshPhongMaterial({
            color: 0x00d2ff,
            wireframe: true,
            transparent: true,
            opacity: 0.8
        });
        this.cube = new THREE.Mesh(geometry, material);
        this.scene.add(this.cube);

        // Inner solid core
        const coreGeo = new THREE.IcosahedronGeometry(0.5, 0);
        const coreMat = new THREE.MeshPhongMaterial({ color: 0xffffff, flatShading: true });
        this.core = new THREE.Mesh(coreGeo, coreMat);
        this.scene.add(this.core);

        // Lights
        const light = new THREE.PointLight(0xffffff, 1, 100);
        light.position.set(10, 10, 10);
        this.scene.add(light);

        const ambientLight = new THREE.AmbientLight(0x404040); // Soft white light
        this.scene.add(ambientLight);

        this.camera.position.z = 3;

        this.animate = this.animate.bind(this);
        this.animate();

        // Handle resize
        window.addEventListener('resize', () => {
            // Checking if container size changed might be needed but skipping for simplicity
        });
    }

    animate() {
        requestAnimationFrame(this.animate);

        // Idle animation
        this.cube.rotation.x += 0.005;
        this.cube.rotation.y += 0.005;
        this.core.rotation.x -= 0.005;
        this.core.rotation.y -= 0.005;

        this.renderer.render(this.scene, this.camera);
    }

    // Called by Gestures to manipulate object
    interact(gesture, landmarks) {
        // "Rotate object" - Rotate Hand (Usually open palm moving L/R or specialized gesture)
        // "Zoom" - Two fingers (Pinch distance ?)

        if (gesture === "Two Fingers" || gesture === "Pinch") {
            // Scale based on Pinch distance? Hard to get reliable relative scale without history
            // Simple demo: Scale up slightly while held
            if (this.cube.scale.x < 1.5) {
                this.cube.scale.multiplyScalar(1.02);
            }
        } else {
            // Reset scale slowly
            if (this.cube.scale.x > 1) {
                this.cube.scale.multiplyScalar(0.98);
            }
        }

        // If 'Fist' or specialized rotation gesture, we could map hand rotation to object rotation
        // For now, let's map Hand X Position to rotation speed boost
        if (gesture === "Open Palm" && landmarks) {
            // Map hand X to rotation
            const handX = landmarks[8].x; // 0 to 1
            // 0.5 is center. 
            // < 0.5 rotate left, > 0.5 rotate right
            const rotationSpeed = (handX - 0.5) * 0.2;
            this.cube.rotation.y += rotationSpeed;
        }
    }
}
