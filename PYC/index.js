// Variables globales del juego
let gameStarted = false;
let gameStartTime = 0;
let gameTimer = null;
let audioContext = null;
let lastBeepTime = 0;
let ghostPosition = { x: 0, y: 0 };
let feedbackType = "audio";

// Inicializar el contexto de audio cuando el usuario interactúe
function initAudio() {
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }
}

// Función para reproducir pitidos según la proximidad
function playBeep(distance) {
  if (!audioContext) return;

  const now = Date.now();
  if (now - lastBeepTime < 50) return; // Evitar demasiados pitidos

  lastBeepTime = now;

  // Calcular frecuencia y volumen basados en la distancia
  const maxDistance = Math.sqrt(400 * 400 + 400 * 400); // Diagonal del área
  const normalizedDistance = Math.min(distance / maxDistance, 1);

  // Frecuencia más alta cuando está más cerca
  const frequency = 200 + (1 - normalizedDistance) * 800;
  const volume = Math.max(0.1, 1 - normalizedDistance);

  const oscillator = audioContext.createOscillator();
  const gainNode = audioContext.createGain();

  oscillator.connect(gainNode);
  gainNode.connect(audioContext.destination);

  oscillator.frequency.setValueAtTime(frequency, audioContext.currentTime);
  oscillator.type = "sine";

  gainNode.gain.setValueAtTime(0, audioContext.currentTime);
  gainNode.gain.linearRampToValueAtTime(
    volume * 0.3,
    audioContext.currentTime + 0.01
  );
  gainNode.gain.exponentialRampToValueAtTime(
    0.001,
    audioContext.currentTime + 0.1
  );

  oscillator.start(audioContext.currentTime);
  oscillator.stop(audioContext.currentTime + 0.1);
}

// Variables para controlar la retroalimentación visual
let lastVibrationTime = 0;
let vibrationTimeout = null;

// Función para activar vibración o efectos visuales mejorados
function triggerVibration(distance) {
  const maxDistance = Math.sqrt(400 * 400 + 400 * 400);
  const normalizedDistance = Math.min(distance / maxDistance, 1);

  // Calcular intensidad basada en proximidad (más cerca = más intenso)
  const intensity = Math.max(0.1, 1 - normalizedDistance);

  // Evitar demasiadas vibraciones seguidas
  const now = Date.now();
  if (now - lastVibrationTime < 100) return;
  lastVibrationTime = now;

  // Limpiar timeout anterior si existe
  if (vibrationTimeout) {
    clearTimeout(vibrationTimeout);
  }

  // Intentar usar la API de vibración si está disponible (principalmente móviles)
  if (
    "vibrate" in navigator &&
    /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent
    )
  ) {
    const vibrationPattern =
      intensity > 0.7 ? [100, 50, 100] : intensity > 0.4 ? [50, 25, 50] : [25];
    navigator.vibrate(vibrationPattern);
  }

  // Efectos visuales mejorados (siempre activos)
  const gameArea = document.getElementById("gameArea");
  const proximityIndicator = document.getElementById("proximityIndicator");
  const proximityText = document.getElementById("proximityText");

  // Limpiar clases anteriores
  gameArea.classList.remove("vibrate", "intense-vibration");
  proximityIndicator.classList.remove("very-close", "close", "far");

  // Actualizar indicador de proximidad
  if (intensity > 0.7) {
    proximityText.textContent = "¡MUY CERCA! 🔥";
    proximityIndicator.classList.add("very-close");
  } else if (intensity > 0.4) {
    proximityText.textContent = "¡Cerca! ⚡";
    proximityIndicator.classList.add("close");
  } else {
    proximityText.textContent = "Busca más... 🔍";
    proximityIndicator.classList.add("far");
  }

  // Aplicar efectos según la intensidad
  if (intensity > 0.7) {
    // Efecto muy intenso cuando está muy cerca
    gameArea.classList.add("intense-vibration");
    gameArea.style.borderColor = "#ff0000";
    gameArea.style.borderWidth = "4px";
    gameArea.style.boxShadow =
      "0 0 25px rgba(255, 0, 0, 1), inset 0 0 20px rgba(255, 0, 0, 0.3)";
    gameArea.style.background = "rgba(255, 200, 200, 0.95)";
  } else if (intensity > 0.4) {
    // Efecto medio cuando está cerca
    gameArea.classList.add("vibrate");
    gameArea.style.borderColor = "#ff6b6b";
    gameArea.style.borderWidth = "3px";
    gameArea.style.boxShadow =
      "0 0 20px rgba(255, 107, 107, 0.8), inset 0 0 15px rgba(255, 107, 107, 0.2)";
    gameArea.style.background = "rgba(255, 255, 255, 0.95)";
  } else {
    // Efecto suave cuando está lejos
    gameArea.classList.add("vibrate");
    gameArea.style.borderColor = "#ffa500";
    gameArea.style.borderWidth = "3px";
    gameArea.style.boxShadow =
      "0 0 15px rgba(255, 165, 0, 0.6), inset 0 0 10px rgba(255, 165, 0, 0.1)";
    gameArea.style.background = "rgba(255, 255, 255, 0.9)";
  }

  // Remover efectos después de un tiempo
  vibrationTimeout = setTimeout(() => {
    gameArea.classList.remove("vibrate", "intense-vibration");
    gameArea.style.borderColor = "#333";
    gameArea.style.borderWidth = "3px";
    gameArea.style.boxShadow = "inset 0 0 20px rgba(0, 0, 0, 0.1)";
    gameArea.style.background = "rgba(255, 255, 255, 0.9)";
  }, 200);
}

// Función para calcular la distancia entre dos puntos
function calculateDistance(x1, y1, x2, y2) {
  return Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
}

// Función para manejar el movimiento del mouse/touch
function handleMove(event) {
  if (!gameStarted) return;

  const gameArea = document.getElementById("gameArea");
  const rect = gameArea.getBoundingClientRect();

  let clientX, clientY;

  if (event.type === "mousemove") {
    clientX = event.clientX;
    clientY = event.clientY;
  } else if (event.type === "touchmove") {
    event.preventDefault();
    clientX = event.touches[0].clientX;
    clientY = event.touches[0].clientY;
  }

  // Calcular posición relativa dentro del área de juego
  const x = clientX - rect.left;
  const y = clientY - rect.top;

  // Calcular distancia al fantasma
  const distance = calculateDistance(x, y, ghostPosition.x, ghostPosition.y);

  // Aplicar retroalimentación según el tipo seleccionado
  switch (feedbackType) {
    case "audio":
      playBeep(distance);
      break;
    case "vibration":
      triggerVibration(distance);
      break;
    case "combined":
      playBeep(distance);
      triggerVibration(distance);
      break;
  }
}

// Función para manejar clic/touch en el fantasma
function handleClick(event) {
  if (!gameStarted) return;

  const gameArea = document.getElementById("gameArea");
  const rect = gameArea.getBoundingClientRect();

  let clientX, clientY;

  // Prevenir comportamiento por defecto para eventos touch
  event.preventDefault();

  if (event.type === "click") {
    clientX = event.clientX;
    clientY = event.clientY;
  } else if (event.type === "touchend") {
    // Usar las coordenadas del último toque
    const touch = event.changedTouches[0];
    clientX = touch.clientX;
    clientY = touch.clientY;
  }

  // Calcular posición relativa dentro del área de juego
  const x = clientX - rect.left;
  const y = clientY - rect.top;

  // Aumentar el área de detección y mejorar la precisión
  const distance = calculateDistance(x, y, ghostPosition.x, ghostPosition.y);
  const hitArea = 90; // Aumentar área de detección a 30px

  console.log('Distancia al fantasma:', distance); // Para debugging

  if (distance <= hitArea) {
    // Asegurarse de que el fantasma sea visible antes de terminar
    const ghost = document.getElementById("ghost");
    ghost.style.background = 'var(--accent-gradient)';
    
    // Pequeño delay para asegurar la visibilidad
    setTimeout(() => {
      endGame();
    }, 100);
  }
}

// Función para generar posición aleatoria del fantasma
function generateGhostPosition() {
  const gameArea = document.getElementById("gameArea");
  const margin = 20; // Margen para evitar que el fantasma esté muy cerca del borde

  ghostPosition.x =
    margin + Math.random() * (gameArea.offsetWidth - 2 * margin);
  ghostPosition.y =
    margin + Math.random() * (gameArea.offsetHeight - 2 * margin);

  const ghost = document.getElementById("ghost");
  ghost.style.left = ghostPosition.x + "px";
  ghost.style.top = ghostPosition.y + "px";
}

// Función para iniciar el juego
function startGame() {
  // Obtener tipo de retroalimentación seleccionado
  const selectedFeedback = document.querySelector(
    'input[name="feedback"]:checked'
  );
  feedbackType = selectedFeedback.value;

  // Inicializar audio si es necesario
  if (feedbackType === "audio" || feedbackType === "combined") {
    initAudio();
  }

  // Ocultar menú y mostrar área de juego
  document.getElementById("menu").style.display = "none";
  document.getElementById("gameArea").style.display = "block";

  // Generar posición del fantasma
  generateGhostPosition();

  // Iniciar cronómetro
  gameStarted = true;
  gameStartTime = Date.now();
  gameTimer = setInterval(updateTimer, 100);

  // Agregar event listeners
  const gameArea = document.getElementById("gameArea");
  
  // Remover listeners existentes primero
  gameArea.removeEventListener("mousemove", handleMove);
  gameArea.removeEventListener("click", handleClick);
  gameArea.removeEventListener("touchmove", handleMove);
  gameArea.removeEventListener("touchend", handleClick);

  // Añadir nuevos listeners
  gameArea.addEventListener("mousemove", handleMove);
  gameArea.addEventListener("click", handleClick);
  gameArea.addEventListener("touchmove", handleMove, { passive: false });
  gameArea.addEventListener("touchend", handleClick, { passive: false });
}

// Función para actualizar el cronómetro
function updateTimer() {
  if (!gameStarted) return;

  const currentTime = Date.now();
  const elapsedTime = (currentTime - gameStartTime) / 1000;

  // Aquí podrías mostrar el tiempo en pantalla si quisieras
  // Por ahora solo lo guardamos para mostrarlo al final
}

// Función para terminar el juego
function endGame() {
  gameStarted = false;
  clearInterval(gameTimer);

  // Calcular tiempo total
  const totalTime = (Date.now() - gameStartTime) / 1000;

  // Mostrar fantasma encontrado
  const ghost = document.getElementById("ghost");
  ghost.classList.add("found");

  // Mostrar mensaje de victoria después de un breve delay
  setTimeout(() => {
    document.getElementById(
      "timeDisplay"
    ).textContent = `Tiempo: ${totalTime.toFixed(2)} segundos`;
    document.getElementById("overlay").style.display = "block";
    document.getElementById("victoryMessage").style.display = "block";
  }, 500);

  // Remover event listeners
  const gameArea = document.getElementById("gameArea");
  gameArea.removeEventListener("mousemove", handleMove);
  gameArea.removeEventListener("click", handleClick);
  gameArea.removeEventListener("touchmove", handleMove);
  gameArea.removeEventListener("touchend", handleClick);
}

// Función para jugar otra vez
function playAgain() {
  // Ocultar mensaje de victoria
  document.getElementById("overlay").style.display = "none";
  document.getElementById("victoryMessage").style.display = "none";

  // Mostrar menú
  document.getElementById("menu").style.display = "block";
  document.getElementById("gameArea").style.display = "none";

  // Resetear fantasma
  const ghost = document.getElementById("ghost");
  ghost.classList.remove("found");
  ghost.style.background = "transparent";

  // Resetear indicador de proximidad
  const proximityIndicator = document.getElementById("proximityIndicator");
  const proximityText = document.getElementById("proximityText");
  proximityIndicator.classList.remove("very-close", "close", "far");
  proximityText.textContent = "¡Busca el fantasma!";

  // Resetear variables
  gameStarted = false;
  gameStartTime = 0;
  if (gameTimer) {
    clearInterval(gameTimer);
    gameTimer = null;
  }
}

// Inicialización cuando se carga la página
document.addEventListener("DOMContentLoaded", function () {
  console.log("👻 ¡Caza del Fantasma Invisible cargado!");
  console.log("🎮 Mueve el cursor dentro del área para encontrar al fantasma");
  console.log("🔊 Los pitidos te guiarán hacia él");
});
