// Variables globales
let model = null;
let isCameraActive = false;
let stream = null;

// Elementos del DOM
const elements = {
    video: document.getElementById('video'),
    canvas: document.getElementById('canvas'),
    toggleCameraBtn: document.getElementById('toggleCamera'),
    captureBtn: document.getElementById('capturePhoto'),
    fileInput: document.getElementById('fileInput'),
    uploadArea: document.getElementById('uploadArea'),
    uploadedImage: document.getElementById('uploadedImage'),
    resultsSection: document.getElementById('resultsSection'),
    resultImage: document.getElementById('resultImage'),
    predictions: document.getElementById('predictions'),
    analyzeAgainBtn: document.getElementById('analyzeAgain'),
    loadingOverlay: document.getElementById('loadingOverlay'),
    loadingText: document.getElementById('loadingText'),
    statusIndicator: document.getElementById('statusIndicator'),
    statusText: document.getElementById('statusText'),
    cameraIcon: document.getElementById('cameraIcon'),
    cameraText: document.getElementById('cameraText')
};

// Inicialización de la aplicación
document.addEventListener('DOMContentLoaded', async () => {
    console.log('🚀 Iniciando aplicación...');
    await initializeApp();
    setupEventListeners();
});

// Inicializar la aplicación
async function initializeApp() {
    try {
        updateStatus('loading', 'Cargando modelo MobileNet...');
        showLoading('Cargando modelo de IA...');

        // Cargar el modelo MobileNet
        model = await mobilenet.load();

        updateStatus('ready', 'Modelo cargado - Listo para usar');
        hideLoading();

        console.log('✅ Modelo MobileNet cargado exitosamente');

        // Mostrar mensaje de bienvenida
        setTimeout(() => {
            updateStatus('ready', 'Listo para clasificar imágenes');
        }, 2000);

    } catch (error) {
        console.error('❌ Error al cargar el modelo:', error);
        updateStatus('error', 'Error al cargar el modelo');
        hideLoading();

        // Mostrar error al usuario
        showError('Error al cargar el modelo de IA. Por favor, recarga la página.');
    }
}

// Configurar event listeners
function setupEventListeners() {
    // Botón de cámara
    elements.toggleCameraBtn.addEventListener('click', toggleCamera);

    // Botón de captura
    elements.captureBtn.addEventListener('click', capturePhoto);

    // Input de archivo
    elements.fileInput.addEventListener('change', handleFileSelect);

    // Área de drag & drop
    setupDragAndDrop();

    // Botón de analizar de nuevo
    elements.analyzeAgainBtn.addEventListener('click', resetToHome);

    // Detectar cambio de tamaño de ventana para ajustar canvas
    window.addEventListener('resize', adjustCanvasSize);
}

// Configurar drag and drop
function setupDragAndDrop() {
    const uploadArea = elements.uploadArea;

    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        uploadArea.addEventListener(eventName, preventDefaults, false);
    });

    ['dragenter', 'dragover'].forEach(eventName => {
        uploadArea.addEventListener(eventName, () => {
            uploadArea.classList.add('dragover');
        }, false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        uploadArea.addEventListener(eventName, () => {
            uploadArea.classList.remove('dragover');
        }, false);
    });

    uploadArea.addEventListener('drop', handleDrop, false);
}

function preventDefaults(e) {
    e.preventDefault();
    e.stopPropagation();
}

function handleDrop(e) {
    const files = e.dataTransfer.files;
    if (files.length > 0) {
        handleFile(files[0]);
    }
}

// Alternar cámara
async function toggleCamera() {
    if (!isCameraActive) {
        await startCamera();
    } else {
        stopCamera();
    }
}

// Iniciar cámara
async function startCamera() {
    try {
        updateStatus('loading', 'Activando cámara...');

        const constraints = {
            video: {
                width: { ideal: 640 },
                height: { ideal: 480 },
                facingMode: 'environment' // Cámara trasera en móviles
            }
        };

        stream = await navigator.mediaDevices.getUserMedia(constraints);
        elements.video.srcObject = stream;

        elements.video.onloadedmetadata = () => {
            adjustCanvasSize();
        };

        isCameraActive = true;
        elements.toggleCameraBtn.innerHTML = `
            <span>⏹️</span>
            <span>Detener Cámara</span>
        `;
        elements.captureBtn.disabled = false;

        updateStatus('ready', 'Cámara activa - Listo para capturar');

    } catch (error) {
        console.error('❌ Error al acceder a la cámara:', error);
        updateStatus('error', 'Error al acceder a la cámara');

        let errorMessage = 'No se pudo acceder a la cámara.';

        if (error.name === 'NotAllowedError') {
            errorMessage = 'Permiso denegado. Por favor, permite el acceso a la cámara.';
        } else if (error.name === 'NotFoundError') {
            errorMessage = 'No se encontró una cámara en tu dispositivo.';
        }

        showError(errorMessage);
    }
}

// Detener cámara
function stopCamera() {
    if (stream) {
        stream.getTracks().forEach(track => track.stop());
        stream = null;
    }

    elements.video.srcObject = null;
    isCameraActive = false;
    elements.toggleCameraBtn.innerHTML = `
        <span>📹</span>
        <span>Activar Cámara</span>
    `;
    elements.captureBtn.disabled = true;

    updateStatus('ready', 'Cámara desactivada');
}

// Ajustar tamaño del canvas
function adjustCanvasSize() {
    if (elements.video.videoWidth && elements.video.videoHeight) {
        elements.canvas.width = elements.video.videoWidth;
        elements.canvas.height = elements.video.videoHeight;
    }
}

// Capturar foto de la cámara
function capturePhoto() {
    if (!isCameraActive || !elements.video.srcObject) {
        showError('La cámara no está activa');
        return;
    }

    adjustCanvasSize();
    const ctx = elements.canvas.getContext('2d');
    ctx.drawImage(elements.video, 0, 0);

    // Convertir canvas a blob y clasificar
    elements.canvas.toBlob(blob => {
        const imageUrl = URL.createObjectURL(blob);
        classifyImage(imageUrl, 'Captura de Cámara');
    }, 'image/jpeg', 0.8);
}

// Manejar selección de archivo
function handleFileSelect(event) {
    const file = event.target.files[0];
    if (file) {
        handleFile(file);
    }
}

// Manejar archivo (tanto desde input como drag&drop)
function handleFile(file) {
    if (!file.type.startsWith('image/')) {
        showError('Por favor selecciona un archivo de imagen válido');
        return;
    }

    // Verificar tamaño del archivo (máximo 10MB)
    if (file.size > 10 * 1024 * 1024) {
        showError('El archivo es demasiado grande. Máximo 10MB.');
        return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
        const imageUrl = e.target.result;
        elements.uploadedImage.src = imageUrl;
        elements.uploadedImage.style.display = 'block';

        // Clasificar la imagen después de un breve delay
        setTimeout(() => {
            classifyImage(imageUrl, file.name);
        }, 500);
    };
    reader.readAsDataURL(file);
}

// Clasificar imagen usando MobileNet
async function classifyImage(imageUrl, imageName) {
    if (!model) {
        showError('El modelo no está cargado. Por favor espera...');
        return;
    }

    try {
        showLoading('Analizando imagen...');
        updateStatus('loading', 'Clasificando imagen...');

        // Crear elemento de imagen para clasificación
        const img = new Image();
        img.crossOrigin = 'anonymous';

        img.onload = async () => {
            try {
                console.log('🔍 Clasificando imagen:', imageName);

                // Realizar predicción
                const predictions = await model.classify(img);
                console.log('📊 Predicciones:', predictions);

                // Mostrar resultados
                displayResults(imageUrl, predictions, imageName);
                hideLoading();
                updateStatus('ready', 'Clasificación completada');

            } catch (error) {
                console.error('❌ Error en clasificación:', error);
                hideLoading();
                updateStatus('error', 'Error en clasificación');
                showError('Error al clasificar la imagen');
            }
        };

        img.onerror = () => {
            hideLoading();
            updateStatus('error', 'Error al cargar imagen');
            showError('Error al cargar la imagen');
        };

        img.src = imageUrl;

    } catch (error) {
        console.error('❌ Error al clasificar:', error);
        hideLoading();
        updateStatus('error', 'Error al clasificar');
        showError('Error al procesar la imagen');
    }
}

// Mostrar resultados
function displayResults(imageUrl, predictions, imageName) {
    // Mostrar imagen en results
    elements.resultImage.src = imageUrl;
    elements.resultImage.alt = `Imagen clasificada: ${imageName}`;

    // Limpiar predicciones anteriores
    elements.predictions.innerHTML = '';

    // Mostrar top 3 predicciones
    const topPredictions = predictions.slice(0, 3);

    topPredictions.forEach((prediction, index) => {
        const confidence = Math.round(prediction.probability * 100);
        const isTopPrediction = index === 0;

        const predictionElement = document.createElement('div');
        predictionElement.className = `prediction-item ${isTopPrediction ? 'top-prediction' : ''}`;

        predictionElement.innerHTML = `
            <span class="prediction-label">${prediction.className}</span>
            <span class="prediction-confidence">${confidence}%</span>
        `;

        // Animación de entrada
        predictionElement.style.opacity = '0';
        predictionElement.style.transform = 'translateY(20px)';
        elements.predictions.appendChild(predictionElement);

        // Animar entrada con delay
        setTimeout(() => {
            predictionElement.style.transition = 'all 0.5s ease-out';
            predictionElement.style.opacity = '1';
            predictionElement.style.transform = 'translateY(0)';
        }, index * 150);
    });

    // Mostrar sección de resultados
    elements.resultsSection.style.display = 'block';

    // Scroll suave hacia resultados
    elements.resultsSection.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });

    // Detener cámara si está activa para ahorrar recursos
    if (isCameraActive) {
        stopCamera();
    }
}

// Resetear a pantalla principal
function resetToHome() {
    elements.resultsSection.style.display = 'none';
    elements.uploadedImage.style.display = 'none';
    elements.uploadedImage.src = '';
    elements.fileInput.value = '';
    elements.predictions.innerHTML = '';

    // Scroll hacia arriba
    window.scrollTo({ top: 0, behavior: 'smooth' });

    updateStatus('ready', 'Listo para nueva clasificación');
}

// Funciones de UI
function showLoading(message = 'Cargando...') {
    elements.loadingText.textContent = message;
    elements.loadingOverlay.style.display = 'flex';
}

function hideLoading() {
    elements.loadingOverlay.style.display = 'none';
}

function updateStatus(type, message) {
    elements.statusText.textContent = message;
    const statusDot = elements.statusIndicator.querySelector('.status-dot');

    // Remover clases anteriores
    statusDot.classList.remove('ready', 'error');

    if (type === 'ready') {
        statusDot.classList.add('ready');
    } else if (type === 'error') {
        statusDot.classList.add('error');
    }
}

function showError(message) {
    // Crear elemento de error temporal
    const errorElement = document.createElement('div');
    errorElement.className = 'error-toast';
    errorElement.innerHTML = `
        <div class="glass-card" style="background: rgba(248, 113, 113, 0.9); color: white; padding: 15px; margin: 10px; border-radius: 10px; box-shadow: 0 4px 20px rgba(248, 113, 113, 0.4);">
            <strong>⚠️ Error:</strong> ${message}
        </div>
    `;

    errorElement.style.position = 'fixed';
    errorElement.style.top = '20px';
    errorElement.style.left = '50%';
    errorElement.style.transform = 'translateX(-50%)';
    errorElement.style.zIndex = '2000';
    errorElement.style.animation = 'fadeInUp 0.3s ease-out';

    document.body.appendChild(errorElement);

    // Remover después de 5 segundos
    setTimeout(() => {
        errorElement.style.animation = 'fadeOut 0.3s ease-in';
        setTimeout(() => {
            if (document.body.contains(errorElement)) {
                document.body.removeChild(errorElement);
            }
        }, 300);
    }, 5000);
}

// Funciones de utilidad
function formatClassName(className) {
    // Limpiar y formatear nombres de clase
    return className
        .split(',')[0] // Tomar solo la primera parte si hay múltiples
        .split('(')[0] // Remover paréntesis
        .trim()
        .toLowerCase()
        .replace(/[_-]/g, ' ')
        .replace(/\b\w/g, l => l.toUpperCase()); // Capitalizar primera letra de cada palabra
}

// Manejo de errores globales
window.addEventListener('error', (event) => {
    console.error('❌ Error global:', event.error);
    updateStatus('error', 'Error inesperado');
});

window.addEventListener('unhandledrejection', (event) => {
    console.error('❌ Promise rechazada:', event.reason);
    updateStatus('error', 'Error en operación asíncrona');
});

// Cleanup al cerrar la página
window.addEventListener('beforeunload', () => {
    if (stream) {
        stream.getTracks().forEach(track => track.stop());
    }
});

// Detectar si el dispositivo tiene cámara
navigator.mediaDevices.enumerateDevices()
    .then(devices => {
        const hasCamera = devices.some(device => device.kind === 'videoinput');
        if (!hasCamera) {
            console.log('📱 No se detectó cámara en el dispositivo');
            elements.toggleCameraBtn.style.display = 'none';
            elements.captureBtn.style.display = 'none';
        }
    })
    .catch(error => {
        console.warn('⚠️ No se pudo detectar dispositivos:', error);
    });

// Funciones adicionales para mejorar la experiencia
function preloadModel() {
    // Precarga el modelo en segundo plano si no está cargado
    if (!model) {
        mobilenet.load().then(loadedModel => {
            model = loadedModel;
            console.log('✅ Modelo precargado exitosamente');
        }).catch(error => {
            console.error('❌ Error en precarga:', error);
        });
    }
}

// Analytics simples (opcional)
function trackEvent(eventName, data = {}) {
    console.log(`📊 Evento: ${eventName}`, data);

    // Aquí podrías integrar Google Analytics, Mixpanel, etc.
    // gtag('event', eventName, data);
}

// Optimización de rendimiento
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Versión optimizada del resize handler
const debouncedResize = debounce(adjustCanvasSize, 250);
window.removeEventListener('resize', adjustCanvasSize);
window.addEventListener('resize', debouncedResize);

// Información del dispositivo para debugging
console.log('🔧 Información del dispositivo:', {
    userAgent: navigator.userAgent,
    screen: `${screen.width}x${screen.height}`,
    devicePixelRatio: window.devicePixelRatio,
    language: navigator.language,
    platform: navigator.platform,
    webgl: !!window.WebGLRenderingContext,
    webgl2: !!window.WebGL2RenderingContext
});

// Chequear soporte de características necesarias
function checkBrowserSupport() {
    const features = {
        getUserMedia: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
        webgl: !!window.WebGLRenderingContext,
        fileReader: !!window.FileReader,
        canvas: !!document.createElement('canvas').getContext,
        promises: typeof Promise !== 'undefined',
        fetch: typeof fetch !== 'undefined'
    };

    console.log('🌐 Soporte del navegador:', features);

    const unsupportedFeatures = Object.entries(features)
        .filter(([key, value]) => !value)
        .map(([key]) => key);

    if (unsupportedFeatures.length > 0) {
        console.warn('⚠️ Características no soportadas:', unsupportedFeatures);
        showError(`Tu navegador no soporta: ${unsupportedFeatures.join(', ')}. Por favor actualiza tu navegador.`);
    }

    return unsupportedFeatures.length === 0;
}

// Ejecutar chequeo de soporte
checkBrowserSupport();

console.log('🎉 Aplicación inicializada correctamente');