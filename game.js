
// ==========================================
// MAGMA MONOCHORD
// 2D Puzzle Platformer
// Main Game Logic
// ==========================================

// Get the game canvas
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// Canvas dimensions
const WIDTH = canvas.width;
const HEIGHT = canvas.height;

// ==========================================
// GAME VARIABLES
// ==========================================

let currentLevel = 1;
let gameState = "playing";

let keys = {};

let message = "Explore the cave and find the monochord!";
let messageTimer = 240;

let puzzleOpen = false;
let puzzleSolved = false;

let sliderValue = 50;
let draggingSlider = false;

let timer = 48;
let lastTime = 0;
let audioContext = null;
let soundEnabled = true;
let lastSliderSound = 0;

const soundButton = document.getElementById("soundButton");
const soundLabel = document.getElementById("soundLabel");
const gameStatus = document.getElementById("gameStatus");
const levelValue = document.getElementById("levelValue");
const levelProgress = document.getElementById("levelProgress");
const levelProgressFill = document.getElementById("levelProgressFill");
const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;

function updateSoundButton() {
    soundButton.setAttribute("aria-pressed", String(soundEnabled));
    soundButton.setAttribute("aria-label", soundEnabled ? "Sound on" : "Sound off");
    soundLabel.textContent = soundEnabled ? "Sound on" : "Sound off";
}

function playTone(frequency, duration, type, delay, volume, endFrequency) {
    if (!soundEnabled || !AudioContextConstructor) return;

    if (!audioContext) {
        audioContext = new AudioContextConstructor();
    }

    if (audioContext.state === "suspended") {
        audioContext.resume().catch(function (error) {
            console.error("Could not resume game audio:", error);
        });
    }

    const start = audioContext.currentTime + delay;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (endFrequency) {
        oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration);
    }

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(start);
    oscillator.stop(start + duration);
}

function playSound(name) {
    const sounds = {
        jump: [[390, 0.12, "triangle", 0, 0.055, 590]],
        open: [[330, 0.11, "sine", 0, 0.045], [494, 0.16, "sine", 0.08, 0.04]],
        tune: [[270 + sliderValue * 5, 0.075, "sine", 0, 0.025]],
        success: [[392, 0.18, "triangle", 0, 0.06], [523, 0.2, "triangle", 0.12, 0.06], [659, 0.28, "triangle", 0.24, 0.065]],
        error: [[190, 0.2, "sawtooth", 0, 0.035, 125]],
        level: [[523, 0.13, "sine", 0, 0.045], [659, 0.13, "sine", 0.11, 0.045], [784, 0.22, "sine", 0.22, 0.05]],
        lose: [[220, 0.3, "triangle", 0, 0.05, 165], [165, 0.45, "triangle", 0.23, 0.04, 110]],
        win: [[523, 0.18, "triangle", 0, 0.05], [659, 0.18, "triangle", 0.13, 0.05], [784, 0.18, "triangle", 0.26, 0.05], [1047, 0.42, "triangle", 0.39, 0.06]]
    };

    (sounds[name] || []).forEach(function (tone) {
        playTone(tone[0], tone[1], tone[2], tone[3], tone[4], tone[5]);
    });
}

function playSliderNote() {
    const now = performance.now();
    if (now - lastSliderSound > 75) {
        lastSliderSound = now;
        playSound("tune");
    }
}

function updateLevelProgress() {
    const progress = (currentLevel / TOTAL_LEVELS) * 100;
    levelValue.textContent = String(currentLevel).padStart(2, "0") + " / " + String(TOTAL_LEVELS).padStart(2, "0");
    levelProgress.setAttribute("aria-valuenow", String(currentLevel));
    levelProgressFill.style.width = progress + "%";
}

// ==========================================
// PLAYER
// ==========================================

const player = {
    x: 100,
    y: 380,
    width: 28,
    height: 42,

    speed: 4,
    jumpPower: -12,
    velocityY: 0,

    gravity: 0.55,
    onGround: false
};

// ==========================================
// LEVEL SETTINGS
// ==========================================

const levels = {
    1: {
        name: "THE FIRST RESONANCE",
        targetRatio: 33.33,
        ratioText: "1 : 2",
        timerEnabled: false,
        timerSeconds: 0,
        fog: false,
        ventEnabled: false,
        ventSpeed: 0,
        tolerance: 3
    },

    2: {
        name: "THE CRUSTING PASSAGE",
        targetRatio: 40,
        ratioText: "2 : 3",
        timerEnabled: true,
        timerSeconds: 48,
        fog: true,
        ventEnabled: true,
        ventSpeed: 2,
        tolerance: 3
    },

    3: {
        name: "THE EMBER GALLERY",
        targetRatio: 42.86,
        ratioText: "3 : 4",
        timerEnabled: true,
        timerSeconds: 42,
        fog: true,
        ventEnabled: true,
        ventSpeed: 2.6,
        tolerance: 2.7
    },

    4: {
        name: "THE CINDER CHASM",
        targetRatio: 44.44,
        ratioText: "4 : 5",
        timerEnabled: true,
        timerSeconds: 36,
        fog: true,
        ventEnabled: true,
        ventSpeed: 3.2,
        tolerance: 2.3
    },

    5: {
        name: "THE FINAL OVERTONE",
        targetRatio: 41.67,
        ratioText: "5 : 7",
        timerEnabled: true,
        timerSeconds: 30,
        fog: true,
        ventEnabled: true,
        ventSpeed: 4,
        tolerance: 1.8
    }
};

const TOTAL_LEVELS = Object.keys(levels).length;

// ==========================================
// ENVIRONMENT
// ==========================================

const platforms = [
    { x: 0, y: 430, width: 350, height: 110 },
    { x: 700, y: 430, width: 260, height: 110 }
];

const console = {
    x: 270,
    y: 370,
    width: 55,
    height: 60
};

const bridge = {
    x: 350,
    y: 410,
    width: 350,
    height: 20,
    active: false
};

// ==========================================
// HAZARDS
// ==========================================

let vent = {
    x: 500,
    y: 390,
    width: 35,
    height: 40,
    direction: 1,
    speed: 2
};

// ==========================================
// HELPER FUNCTIONS
// ==========================================

function showMessage(text) {
    message = text;
    messageTimer = 240;
    gameStatus.textContent = text;
}

function drawText(text, x, y, size = 18, color = "white") {
    ctx.fillStyle = color;
    ctx.font = `bold ${size}px Arial`;
    ctx.fillText(text, x, y);
}

function isColliding(a, b) {
    return (
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y
    );
}

// ==========================================
// INPUT
// ==========================================

window.addEventListener("keydown", function (event) {

    if (
        event.target instanceof HTMLElement &&
        event.target.closest("button, input, textarea, select, [contenteditable='true']")
    ) {
        return;
    }

    keys[event.key.toLowerCase()] = true;

    // Prevent arrow keys and space from scrolling
    if (
        event.key === " " ||
        event.key.startsWith("Arrow")
    ) {
        event.preventDefault();
    }

    if (puzzleOpen && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
        sliderValue = Math.max(
            0,
            Math.min(100, sliderValue + (event.key === "ArrowRight" ? 1 : -1))
        );
        playSliderNote();
        return;
    }

    if (event.repeat) return;

    // Jump
    if (
        event.key.toLowerCase() === "w" ||
        event.key === " " ||
        event.key === "ArrowUp"
    ) {
        jump();
    }

    // Interact with monochord
    if (event.key.toLowerCase() === "e") {
        interact();
    }

    // Confirm puzzle
    if (event.key === "Enter" && puzzleOpen) {
        event.preventDefault();
        checkPuzzle();
    }

    // Close puzzle
    if (event.key === "Escape" && puzzleOpen) {
        puzzleOpen = false;
        draggingSlider = false;
    }

    // Restart
    if (event.key.toLowerCase() === "r") {
        restartGame();
    }
});

window.addEventListener("keyup", function (event) {
    keys[event.key.toLowerCase()] = false;
});

window.addEventListener("blur", function () {
    keys = {};
});

const restartButton = document.getElementById("restartButton");

if (restartButton) {
    restartButton.addEventListener("click", restartGame);
}

soundButton.addEventListener("click", function () {
    soundEnabled = !soundEnabled;
    updateSoundButton();
    if (soundEnabled) playSound("success");
});

updateSoundButton();
// ==========================================
// PLAYER MOVEMENT
// ==========================================

function jump() {

    if (
        player.onGround &&
        gameState === "playing" &&
        !puzzleOpen
    ) {
        player.velocityY = player.jumpPower;
        player.onGround = false;
        playSound("jump");
    }
}

function updatePlayer() {

    if (gameState !== "playing" || puzzleOpen) {
        return;
    }

    // Horizontal movement
    if (keys["a"] || keys["arrowleft"]) {
        player.x -= player.speed;
    }

    if (keys["d"] || keys["arrowright"]) {
        player.x += player.speed;
    }

    // Keep player inside the screen
    player.x = Math.max(
        0,
        Math.min(WIDTH - player.width, player.x)
    );

    // Gravity
    player.velocityY += player.gravity;
    player.y += player.velocityY;

    player.onGround = false;

    // Platform collision
    for (const platform of platforms) {

        const playerBottom = player.y + player.height;

        if (
            player.x + player.width > platform.x &&
            player.x < platform.x + platform.width &&
            playerBottom >= platform.y &&
            playerBottom - player.velocityY <= platform.y
        ) {
            player.y = platform.y - player.height;
            player.velocityY = 0;
            player.onGround = true;
        }
    }

    // Bridge collision
    if (bridge.active) {

        const playerBottom = player.y + player.height;

        if (
            player.x + player.width > bridge.x &&
            player.x < bridge.x + bridge.width &&
            playerBottom >= bridge.y &&
            playerBottom - player.velocityY <= bridge.y
        ) {
            player.y = bridge.y - player.height;
            player.velocityY = 0;
            player.onGround = true;
        }
    }

    // Fall into lava
    if (player.y > HEIGHT) {
        loseGame("You fell into the lava!");
    }
}

// ==========================================
// MONOCHORD INTERACTION
// ==========================================

function interact() {

    if (gameState !== "playing") {
        return;
    }

    const distance = Math.abs(
        (player.x + player.width / 2) -
        (console.x + console.width / 2)
    );

    if (distance < 90 && !puzzleSolved) {

        puzzleOpen = true;
        playSound("open");
        showMessage(
            "Align the string to the " +
            levels[currentLevel].ratioText +
            " ratio."
        );
    }
}

// ==========================================
// PUZZLE MOUSE INPUT
// ==========================================

function getCanvasMousePosition(event) {

    const rect = canvas.getBoundingClientRect();

    return {
        x: (event.clientX - rect.left) *
            (canvas.width / rect.width),

        y: (event.clientY - rect.top) *
            (canvas.height / rect.height)
    };
}

function updateSlider(mouseX) {

    const sliderLeft = 330;
    const sliderWidth = 300;

    sliderValue = (
        (mouseX - sliderLeft) / sliderWidth
    ) * 100;

    sliderValue = Math.max(
        0,
        Math.min(100, sliderValue)
    );

    playSliderNote();
}

canvas.addEventListener("mousedown", function (event) {

    if (!puzzleOpen) return;

    const mouse = getCanvasMousePosition(event);

    if (
        mouse.x >= 320 &&
        mouse.x <= 650 &&
        mouse.y >= 285 &&
        mouse.y <= 370
    ) {
        draggingSlider = true;
        updateSlider(mouse.x);
    }
});

canvas.addEventListener("mousemove", function (event) {

    if (draggingSlider && puzzleOpen) {

        const mouse = getCanvasMousePosition(event);
        updateSlider(mouse.x);
    }
});

window.addEventListener("mouseup", function () {
    draggingSlider = false;
});

// ==========================================
// PUZZLE VALIDATION
// ==========================================

function checkPuzzle() {

    const target = levels[currentLevel].targetRatio;

    const difference = Math.abs(sliderValue - target);

    if (difference <= levels[currentLevel].tolerance) {

        puzzleSolved = true;
        puzzleOpen = false;
        bridge.active = true;
        playSound("success");

        showMessage("RESONANCE SUCCESSFUL! Bridge activated.");

    } else {

        playSound("error");
        showMessage("Incorrect ratio. Adjust the string and try again.");
    }
}

// ==========================================
// DRAW ENVIRONMENT
// ==========================================

function drawBackground() {

    const gradient = ctx.createLinearGradient(
        0, 0, 0, HEIGHT
    );

    gradient.addColorStop(0, "#160d20");
    gradient.addColorStop(0.6, "#32151b");
    gradient.addColorStop(1, "#5a2010");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Background volcanic rocks
    ctx.fillStyle = "#21141b";

    ctx.beginPath();
    ctx.moveTo(0, 300);
    ctx.lineTo(100, 220);
    ctx.lineTo(210, 290);
    ctx.lineTo(350, 190);
    ctx.lineTo(480, 280);
    ctx.lineTo(620, 200);
    ctx.lineTo(760, 280);
    ctx.lineTo(880, 190);
    ctx.lineTo(960, 260);
    ctx.lineTo(960, 430);
    ctx.lineTo(0, 430);
    ctx.closePath();
    ctx.fill();
}

// ==========================================
// DRAW LAVA
// ==========================================

function drawLava() {

    ctx.fillStyle = "#e84b0c";

    ctx.fillRect(350, 430, 350, 110);

    // Lava glow
    ctx.fillStyle = "#ff8c24";

    for (let i = 0; i < 7; i++) {

        const x = 365 + i * 50;
        const y = 445 + Math.sin(Date.now() / 250 + i) * 8;

        ctx.beginPath();
        ctx.ellipse(x, y, 20, 6, 0, 0, Math.PI * 2);
        ctx.fill();
    }
}

// ==========================================
// DRAW PLATFORMS
// ==========================================

function drawPlatforms() {

    for (const platform of platforms) {

        ctx.fillStyle = "#34313a";

        ctx.fillRect(
            platform.x,
            platform.y,
            platform.width,
            platform.height
        );

        ctx.fillStyle = "#62545a";

        ctx.fillRect(
            platform.x,
            platform.y,
            platform.width,
            9
        );
    }
}

// ==========================================
// DRAW MONOCHORD CONSOLE
// ==========================================

function drawConsole() {

    ctx.fillStyle = "#51434a";

    ctx.fillRect(
        console.x,
        console.y,
        console.width,
        console.height
    );

    ctx.fillStyle = "#ffb52e";

    ctx.fillRect(
        console.x + 8,
        console.y + 10,
        console.width - 16,
        7
    );

    drawText("E", console.x + 20, console.y - 10, 15, "#ffffff");

    // Decorative monochord string
    ctx.strokeStyle = "#ffd477";
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(console.x + 5, console.y + 35);
    ctx.lineTo(console.x + 50, console.y + 35);
    ctx.stroke();
}

// ==========================================
// DRAW BRIDGE
// ==========================================

function drawBridge() {

    if (!bridge.active) return;

    ctx.fillStyle = "#b4a59a";

    ctx.fillRect(
        bridge.x,
        bridge.y,
        bridge.width,
        bridge.height
    );

    ctx.fillStyle = "#e2c6a0";

    ctx.fillRect(
        bridge.x,
        bridge.y,
        bridge.width,
        5
    );

    // Bridge support lines
    ctx.strokeStyle = "#74666a";
    ctx.lineWidth = 3;

    for (let i = 0; i < 7; i++) {

        const x = bridge.x + i * 55;

        ctx.beginPath();
        ctx.moveTo(x, bridge.y + 5);
        ctx.lineTo(x + 12, bridge.y + bridge.height);
        ctx.stroke();
    }
}

// ==========================================
// DRAW PLAYER
// ==========================================

function drawPlayer() {

    // Body
    ctx.fillStyle = "#e8e0d5";

    ctx.fillRect(
        player.x,
        player.y,
        player.width,
        player.height
    );

    // Head
    ctx.fillStyle = "#f0c9a5";

    ctx.beginPath();

    ctx.arc(
        player.x + 14,
        player.y + 7,
        10,
        0,
        Math.PI * 2
    );

    ctx.fill();

    // Eyes
    ctx.fillStyle = "#21151a";

    ctx.fillRect(player.x + 18, player.y + 5, 3, 3);

    // Legs
    ctx.fillStyle = "#29232b";

    ctx.fillRect(
        player.x + 3,
        player.y + 32,
        9,
        10
    );

    ctx.fillRect(
        player.x + 17,
        player.y + 32,
        9,
        10
    );
}

// ==========================================
// BASALT VENT HAZARD
// ==========================================

function updateVent() {

    const level = levels[currentLevel];

    if (!level.ventEnabled || gameState !== "playing") {
        return;
    }

    vent.speed = level.ventSpeed;
    vent.x += vent.speed * vent.direction;

    if (vent.x > 650) {
        vent.direction = -1;
    }

    if (vent.x < 390) {
        vent.direction = 1;
    }

    // Check player collision
    if (bridge.active && isColliding(player, vent)) {
        loseGame("A basalt vent blocked your path!");
    }
}

function drawVent() {

    if (!levels[currentLevel].ventEnabled) return;

    ctx.fillStyle = "#25232b";

    ctx.fillRect(
        vent.x,
        vent.y,
        vent.width,
        vent.height
    );

    // Glowing vent top
    ctx.fillStyle = "#ff5b1a";

    ctx.fillRect(
        vent.x + 5,
        vent.y,
        vent.width - 10,
        8
    );

    // Heat effect
    ctx.strokeStyle = "#ff8a35";
    ctx.lineWidth = 2;

    ctx.beginPath();

    ctx.moveTo(vent.x + 10, vent.y - 5);
    ctx.lineTo(vent.x + 5, vent.y - 15);

    ctx.moveTo(vent.x + 25, vent.y - 5);
    ctx.lineTo(vent.x + 30, vent.y - 15);

    ctx.stroke();
}

// ==========================================
// DRAW FOG
// ==========================================

function drawFog() {

    if (!levels[currentLevel].fog) return;

    const fogGradient = ctx.createLinearGradient(
        300, 0, 850, 0
    );

    fogGradient.addColorStop(0, "rgba(190,190,190,0)");
    fogGradient.addColorStop(0.5, "rgba(170,170,170,0.12)");
    fogGradient.addColorStop(1, "rgba(190,190,190,0.3)");

    ctx.fillStyle = fogGradient;

    ctx.fillRect(300, 100, 660, 330);
}

// ==========================================
// HUD
// ==========================================

function drawHUD() {

    ctx.fillStyle = "rgba(0,0,0,0.65)";
    ctx.fillRect(15, 15, 350, 90);

    drawText(
        "MAGMA MONOCHORD",
        30,
        40,
        19,
        "#ffb52e"
    );

    drawText(
        "LEVEL " + currentLevel + "/" + TOTAL_LEVELS + " : " + levels[currentLevel].name,
        30,
        65,
        13
    );

    drawText(
        puzzleSolved ? "BRIDGE: ACTIVE" : "BRIDGE: LOCKED",
        30,
        88,
        13,
        puzzleSolved ? "#80ff9a" : "#ff8b70"
    );

    if (levels[currentLevel].timerEnabled) {

        drawText(
            "TIME: " + Math.ceil(timer) + "s",
            800,
            40,
            20,
            "#ffbd57"
        );
    }
}

// ==========================================
// PUZZLE WINDOW
// ==========================================

function drawPuzzle() {

    if (!puzzleOpen) return;

    // Dark background overlay
    ctx.fillStyle = "rgba(0,0,0,0.8)";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Puzzle panel
    ctx.fillStyle = "#29232b";
    ctx.fillRect(250, 160, 460, 250);

    ctx.strokeStyle = "#ffad36";
    ctx.lineWidth = 3;
    ctx.strokeRect(250, 160, 460, 250);

    drawText(
        "MONOCHORD RESONANCE",
        330,
        200,
        24,
        "#ffbd55"
    );

    const targetRatio = levels[currentLevel].targetRatio;
    drawText(
        "Target Ratio: " + levels[currentLevel].ratioText +
        " (" + targetRatio.toFixed(1) + "%)",
        350,
        240,
        20
    );

    // Slider line
    ctx.fillStyle = "#827078";
    ctx.fillRect(330, 315, 300, 8);

    // Target marker
    const targetX = 330 + (targetRatio / 100) * 300;
    ctx.fillStyle = "#fff0c7";
    ctx.fillRect(targetX - 2, 302, 4, 34);

    // Slider position
    const sliderX = 330 + (sliderValue / 100) * 300;

    ctx.fillStyle = "#ffb52e";

    ctx.beginPath();
    ctx.arc(sliderX, 319, 12, 0, Math.PI * 2);
    ctx.fill();

    // Current value
    drawText(
        "Position: " + Math.round(sliderValue) + "%",
        400,
        355,
        17,
        "#ffffff"
    );

    drawText(
        "Use \u2190 / \u2192 or drag; ENTER confirms",
        300,
        385,
        14,
        "#d6c6bc"
    );
}

// ==========================================
// EXIT AND WIN CONDITION
// ==========================================

function checkExit() {

    if (!bridge.active || gameState !== "playing") {
        return;
    }

    if (player.x + player.width >= 850) {

        if (currentLevel < TOTAL_LEVELS) {
            playSound("level");
            startLevel(currentLevel + 1);
        } else {
            gameState = "won";
            playSound("win");
        }
    }
}

// ==========================================
// LEVEL SETUP
// ==========================================

function startLevel(levelNumber) {

    currentLevel = levelNumber;
    const level = levels[currentLevel];
    updateLevelProgress();

    player.x = 100;
    player.y = 380;
    player.velocityY = 0;

    puzzleSolved = false;
    puzzleOpen = false;

    bridge.active = false;

    sliderValue = 50;

    timer = level.timerSeconds;

    vent.x = 500;
    vent.direction = 1;
    vent.speed = level.ventSpeed;

    showMessage(
        "Level " + currentLevel + ": " + level.name +
        (level.ventEnabled ? ". Watch the moving vent!" : ".")
    );
}

// ==========================================
// WIN AND LOSE STATES
// ==========================================

function loseGame(reason) {

    if (gameState !== "playing") return;

    gameState = "lost";
    playSound("lose");
    showMessage(reason);
}

function restartGame() {

    gameState = "playing";
    startLevel(1);
    showMessage("Game restarted! Find the monochord.");
}

// ==========================================
// GAME UPDATE
// ==========================================

function update(deltaTime) {

    if (gameState !== "playing") return;

    updatePlayer();

    updateVent();

    checkExit();

    if (levels[currentLevel].timerEnabled && !puzzleSolved) {

        timer -= deltaTime / 1000;

        if (timer <= 0) {
            timer = 0;
            loseGame("Time is up! Restart and try again.");
        }
    }

    if (messageTimer > 0) {
        messageTimer--;
    }
}

// ==========================================
// GAME DRAW
// ==========================================

function draw() {

    ctx.clearRect(0, 0, WIDTH, HEIGHT);

    drawBackground();

    drawLava();

    drawPlatforms();

    drawBridge();

    drawConsole();

    drawVent();

    drawFog();

    drawPlayer();

    drawHUD();

    drawPuzzle();

    // Message bar
    if (messageTimer > 0) {

        ctx.fillStyle = "rgba(0,0,0,0.7)";
        ctx.fillRect(220, 475, 520, 42);

        ctx.textAlign = "center";

        drawText(
            message,
            WIDTH / 2 - ctx.measureText(message).width / 2,
            502,
            16,
            "#ffffff"
        );

        ctx.textAlign = "left";
    }

    // Win screen
    if (gameState === "won") {

        drawOverlay(
            "YOU COMPLETED MAGMA MONOCHORD!",
            "All five volcanic chambers have been conquered.",
            "Press R to play again."
        );
    }

    // Lose screen
    if (gameState === "lost") {

        drawOverlay(
            "GAME OVER",
            message,
            "Press R to restart."
        );
    }
}

// ==========================================
// GAME OVERLAY
// ==========================================

function drawOverlay(title, subtitle, instruction) {

    ctx.fillStyle = "rgba(0,0,0,0.85)";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    ctx.textAlign = "center";

    drawText(
        title,
        WIDTH / 2 - ctx.measureText(title).width / 2,
        220,
        27,
        "#ffb52e"
    );

    drawText(
        subtitle,
        WIDTH / 2 - ctx.measureText(subtitle).width / 2,
        270,
        17,
        "#ffffff"
    );

    drawText(
        instruction,
        WIDTH / 2 - ctx.measureText(instruction).width / 2,
        320,
        16,
        "#d8c9c0"
    );

    ctx.textAlign = "left";
}

// ==========================================
// MAIN GAME LOOP
// ==========================================

function gameLoop(timestamp) {

    const deltaTime = lastTime
        ? Math.min(timestamp - lastTime, 50)
        : 16;

    lastTime = timestamp;

    update(deltaTime);

    draw();

    requestAnimationFrame(gameLoop);
}

// ==========================================
// START GAME
// ==========================================

showMessage("Welcome to Magma Monochord! Move with A and D.");

requestAnimationFrame(gameLoop);
