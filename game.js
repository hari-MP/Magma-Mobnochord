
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
let contextHint = null;

let puzzleOpen = false;
let puzzleSolved = false;

let sliderValue = 50;
let draggingSlider = false;

let timer = 48;
let lastTime = 0;
let audioContext = null;
let masterGain = null;
let soundEnabled = true;
let soundVolume = 0.65;
let lastSliderSound = 0;

const soundButton = document.getElementById("soundButton");
const soundLabel = document.getElementById("soundLabel");
const volumeControl = document.getElementById("volumeControl");
const pauseButton = document.getElementById("pauseButton");
const fullscreenButton = document.getElementById("fullscreenButton");
const gameStatus = document.getElementById("gameStatus");
const levelValue = document.getElementById("levelValue");
const levelProgress = document.getElementById("levelProgress");
const levelProgressFill = document.getElementById("levelProgressFill");
const timerCard = document.getElementById("timerCard");
const timerValue = document.getElementById("timerValue");
const timerProgress = document.getElementById("timerProgress");
const timerProgressFill = document.getElementById("timerProgressFill");
const touchControls = document.getElementById("touchControls");
const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
let displayedTimer = null;

function updateSoundButton() {
    soundButton.setAttribute("aria-pressed", String(soundEnabled));
    soundButton.setAttribute("aria-label", soundEnabled ? "Sound on" : "Sound off");
    soundLabel.textContent = soundEnabled ? "Sound on" : "Sound off";
}

function playTone(frequency, duration, type, delay, volume, endFrequency) {
    if (!soundEnabled || !AudioContextConstructor) return;

    if (!audioContext) {
        audioContext = new AudioContextConstructor();
        masterGain = audioContext.createGain();
        masterGain.gain.value = soundVolume;
        masterGain.connect(audioContext.destination);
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
    gain.connect(masterGain);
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
    const level = levels[currentLevel];
    levelValue.textContent = String(currentLevel).padStart(2, "0") + " / " + String(TOTAL_LEVELS).padStart(2, "0");
    levelProgress.setAttribute("aria-valuenow", String(currentLevel));
    levelProgressFill.style.width = progress + "%";
    timerCard.hidden = !level.timerEnabled;
    timerProgress.setAttribute("aria-valuemax", String(level.timerSeconds || 1));
}

function updateTimerDisplay() {
    if (!levels[currentLevel].timerEnabled) return;

    const remaining = Math.max(0, Math.ceil(timer));
    if (remaining === displayedTimer) return;
    displayedTimer = remaining;

    const total = levels[currentLevel].timerSeconds;
    timerValue.textContent = remaining + "s";
    timerProgress.setAttribute("aria-valuenow", String(remaining));
    timerProgressFill.style.width = (remaining / total * 100) + "%";
    timerCard.classList.toggle("urgent", remaining <= 10);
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
    contextHint = null;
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

    if (event.key.toLowerCase() === "p") {
        togglePause();
    }

    if (event.key.toLowerCase() === "m") {
        toggleSound();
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

touchControls.addEventListener("pointerdown", function (event) {
    const button = event.target.closest("[data-action]");
    if (!button) return;

    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    const action = button.dataset.action;

    if (action === "left" || action === "right") {
        keys[action === "left" ? "a" : "d"] = true;
    } else if (action === "jump") {
        jump();
    } else if (action === "interact") {
        interact();
    }
});

function releaseTouchControl(event) {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    if (button.dataset.action === "left") keys.a = false;
    if (button.dataset.action === "right") keys.d = false;
}

touchControls.addEventListener("pointerup", releaseTouchControl);
touchControls.addEventListener("pointercancel", releaseTouchControl);

const restartButton = document.getElementById("restartButton");

if (restartButton) {
    restartButton.addEventListener("click", restartGame);
}

pauseButton.addEventListener("click", togglePause);

function toggleSound() {
    soundEnabled = !soundEnabled;
    updateSoundButton();
    if (soundEnabled) playSound("success");
}

soundButton.addEventListener("click", toggleSound);

volumeControl.addEventListener("input", function () {
    soundVolume = Number(volumeControl.value) / 100;
    if (masterGain) {
        masterGain.gain.setTargetAtTime(soundVolume, audioContext.currentTime, 0.025);
    }
});

const gameFrame = document.querySelector(".game-frame");
fullscreenButton.disabled = !document.fullscreenEnabled ||
    !gameFrame.requestFullscreen ||
    !document.exitFullscreen;

function updateFullscreenButton() {
    const isFullscreen = document.fullscreenElement === gameFrame;
    const label = isFullscreen ? "Exit fullscreen" : "Enter fullscreen";
    fullscreenButton.setAttribute("aria-label", label);
    fullscreenButton.setAttribute("title", label);
}

fullscreenButton.addEventListener("click", function () {
    if (document.fullscreenElement === gameFrame) {
        document.exitFullscreen().catch(function (error) {
            console.error("Could not exit fullscreen:", error);
        });
    } else {
        gameFrame.requestFullscreen().catch(function (error) {
            console.error("Could not enter fullscreen:", error);
        });
    }
});

document.addEventListener("fullscreenchange", updateFullscreenButton);
updateFullscreenButton();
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

function updateContextHint() {
    if (gameState !== "playing" || puzzleOpen || puzzleSolved || messageTimer > 0) return;

    const distance = Math.abs(
        (player.x + player.width / 2) -
        (console.x + console.width / 2)
    );
    const nextHint = distance < 90 ? "Press E or tap Tune to align the monochord." : "";

    if (nextHint !== contextHint) {
        contextHint = nextHint;
        gameStatus.textContent = nextHint || "Solve each resonance puzzle, activate the bridge, and reach the exit to advance.";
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

canvas.addEventListener("pointerdown", function (event) {

    if (!puzzleOpen) return;

    const mouse = getCanvasMousePosition(event);

    if (
        mouse.x >= 320 &&
        mouse.x <= 650 &&
        mouse.y >= 285 &&
        mouse.y <= 370
    ) {
        draggingSlider = true;
        canvas.setPointerCapture(event.pointerId);
        updateSlider(mouse.x);
    }
});

canvas.addEventListener("pointermove", function (event) {

    if (draggingSlider && puzzleOpen) {

        const mouse = getCanvasMousePosition(event);
        updateSlider(mouse.x);
    }
});

canvas.addEventListener("pointerdown", function () {
    canvas.focus({ preventScroll: true });
});

window.addEventListener("pointerup", function () {
    draggingSlider = false;
});

window.addEventListener("pointercancel", function () {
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

function drawRockLayer(points, color) {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let index = 1; index < points.length; index++) {
        ctx.lineTo(points[index][0], points[index][1]);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
}

function drawBackground() {

    const time = Date.now() / 1000;
    const gradient = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    gradient.addColorStop(0, "#160d20");
    gradient.addColorStop(0.58, "#30171c");
    gradient.addColorStop(1, "#713019");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    const glow = ctx.createRadialGradient(515, 350, 8, 515, 350, 310);
    glow.addColorStop(0, "rgba(255, 91, 24, 0.3)");
    glow.addColorStop(1, "rgba(255, 91, 24, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(200, 80, 620, 370);

    drawRockLayer([
        [0, 328], [72, 269], [116, 281], [185, 212], [235, 270],
        [320, 188], [386, 257], [452, 231], [520, 285], [595, 208],
        [657, 253], [734, 194], [809, 267], [883, 209], [960, 257],
        [960, 430], [0, 430]
    ], "#25171d");

    drawRockLayer([
        [0, 357], [0, 324], [65, 305], [122, 329], [190, 273],
        [253, 327], [323, 289], [385, 335], [449, 289], [508, 326],
        [575, 276], [640, 321], [715, 285], [774, 334], [842, 287],
        [914, 329], [960, 302], [960, 430], [0, 430]
    ], "#382027");

    const volcano = ctx.createLinearGradient(440, 205, 610, 380);
    volcano.addColorStop(0, "#594047");
    volcano.addColorStop(0.45, "#352329");
    volcano.addColorStop(1, "#25191f");
    drawRockLayer([
        [365, 370], [407, 326], [436, 299], [464, 253], [482, 227],
        [499, 253], [532, 286], [566, 310], [612, 370]
    ], "#302027");
    ctx.beginPath();
    ctx.moveTo(365, 370);
    ctx.lineTo(464, 253);
    ctx.lineTo(482, 227);
    ctx.lineTo(499, 253);
    ctx.lineTo(532, 286);
    ctx.lineTo(566, 310);
    ctx.lineTo(612, 370);
    ctx.closePath();
    ctx.fillStyle = volcano;
    ctx.fill();

    ctx.strokeStyle = "rgba(206, 112, 76, 0.25)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(424, 335);
    ctx.lineTo(459, 300);
    ctx.lineTo(473, 278);
    ctx.moveTo(544, 326);
    ctx.lineTo(520, 305);
    ctx.stroke();

    const craterGlow = ctx.createRadialGradient(485, 258, 2, 485, 258, 55);
    craterGlow.addColorStop(0, "rgba(255, 189, 84, 0.8)");
    craterGlow.addColorStop(0.24, "rgba(255, 87, 30, 0.45)");
    craterGlow.addColorStop(1, "rgba(255, 87, 30, 0)");
    ctx.fillStyle = craterGlow;
    ctx.fillRect(420, 200, 140, 120);
    ctx.fillStyle = "#25151a";
    ctx.beginPath();
    ctx.ellipse(483, 252, 22, 7, -0.12, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(45, 28, 37, 0.56)";
    for (let puff = 0; puff < 5; puff++) {
        const drift = Math.sin(time * 0.18 + puff) * 8;
        const rise = (time * 5 + puff * 22) % 70;
        ctx.beginPath();
        ctx.ellipse(483 + drift, 235 - rise, 15 + puff * 2, 11 + puff, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    drawRockLayer([
        [0, 402], [75, 384], [128, 397], [202, 365], [274, 399],
        [345, 379], [410, 402], [483, 378], [552, 399], [626, 372],
        [700, 403], [776, 376], [845, 398], [918, 373], [960, 391],
        [960, 430], [0, 430]
    ], "#20171d");
}

// ==========================================
// DRAW LAVA
// ==========================================

function drawLava() {

    const time = Date.now() / 1000;
    const lava = ctx.createLinearGradient(0, 430, 0, HEIGHT);
    lava.addColorStop(0, "#ff9b35");
    lava.addColorStop(0.16, "#ff571c");
    lava.addColorStop(0.55, "#d52d12");
    lava.addColorStop(1, "#762014");
    ctx.fillStyle = lava;
    ctx.fillRect(350, 430, 350, 110);

    ctx.save();
    ctx.shadowColor = "#ff7130";
    ctx.shadowBlur = 20;
    ctx.strokeStyle = "rgba(255, 191, 82, 0.85)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(350, 438);
    for (let x = 350; x <= 700; x += 35) {
        ctx.lineTo(x, 436 + Math.sin(time * 1.8 + x * 0.025) * 4);
    }
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "rgba(73, 31, 28, 0.72)";
    const crust = [
        [[354, 440], [380, 434], [404, 442], [398, 452], [367, 451]],
        [[422, 434], [446, 438], [459, 449], [447, 456], [423, 449]],
        [[584, 439], [615, 433], [641, 442], [633, 451], [598, 450]],
        [[658, 436], [683, 440], [698, 446], [691, 456], [663, 451]]
    ];
    crust.forEach(function (plate) {
        ctx.beginPath();
        ctx.moveTo(plate[0][0], plate[0][1]);
        for (let point = 1; point < plate.length; point++) {
            ctx.lineTo(plate[point][0], plate[point][1]);
        }
        ctx.closePath();
        ctx.fill();
    });

    ctx.lineWidth = 2;
    for (let stream = 0; stream < 4; stream++) {
        const x = 385 + stream * 78;
        const drift = Math.sin(time * 1.2 + stream) * 9;
        ctx.strokeStyle = stream % 2 ? "rgba(255, 183, 63, 0.6)" : "rgba(255, 103, 30, 0.75)";
        ctx.beginPath();
        ctx.moveTo(x, 460);
        ctx.bezierCurveTo(x + drift, 480, x - drift, 505, x + drift * 0.4, 535);
        ctx.stroke();
    }

    for (let ember = 0; ember < 12; ember++) {
        const x = 365 + ((ember * 67 + time * (14 + ember % 4)) % 320);
        const y = 418 - ((time * (18 + ember % 3) + ember * 27) % 95);
        const size = ember % 3 === 0 ? 2.5 : 1.5;
        ctx.fillStyle = ember % 2 ? "rgba(255, 166, 65, 0.8)" : "rgba(255, 92, 35, 0.72)";
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
    }
}

// ==========================================
// DRAW PLATFORMS
// ==========================================

function drawPlatforms() {

    for (const platform of platforms) {

        const stone = ctx.createLinearGradient(0, platform.y, 0, platform.y + platform.height);
        stone.addColorStop(0, "#52404a");
        stone.addColorStop(0.18, "#393039");
        stone.addColorStop(1, "#211e27");
        ctx.fillStyle = stone;
        ctx.fillRect(
            platform.x,
            platform.y,
            platform.width,
            platform.height
        );

        ctx.beginPath();
        ctx.moveTo(platform.x, platform.y + 8);
        for (let offset = 0; offset <= platform.width; offset += 28) {
            const ridge = platform.y + 3 + Math.sin(offset * 0.075 + platform.x) * 2;
            ctx.lineTo(Math.min(platform.x + offset, platform.x + platform.width), ridge);
        }
        ctx.lineTo(platform.x + platform.width, platform.y + 12);
        ctx.lineTo(platform.x, platform.y + 12);
        ctx.closePath();
        ctx.fillStyle = "#80645c";
        ctx.fill();

        ctx.strokeStyle = "rgba(227, 155, 103, 0.48)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(platform.x, platform.y + 12);
        ctx.lineTo(platform.x + platform.width, platform.y + 12);
        ctx.stroke();

        ctx.strokeStyle = "rgba(139, 112, 111, 0.34)";
        ctx.lineWidth = 2;
        for (let seam = 0; seam < platform.width; seam += 58) {
            const seamX = platform.x + seam + 25;
            ctx.beginPath();
            ctx.moveTo(seamX, platform.y + 27);
            ctx.lineTo(seamX - 7, platform.y + 39);
            ctx.lineTo(seamX + 3, platform.y + 46);
            ctx.stroke();
        }

        ctx.fillStyle = "rgba(210, 149, 104, 0.28)";
        for (let fleck = 0; fleck < platform.width; fleck += 37) {
            ctx.fillRect(platform.x + fleck + 9, platform.y + 22 + (fleck % 3) * 7, 7, 2);
        }

        ctx.fillStyle = "rgba(17, 15, 20, 0.34)";
        ctx.fillRect(
            platform.x,
            platform.y + platform.height - 8,
            platform.width,
            8
        );
    }
}

// ==========================================
// DRAW MONOCHORD CONSOLE
// ==========================================

function drawConsole() {

    const glow = ctx.createRadialGradient(console.x + 28, console.y + 16, 2, console.x + 28, console.y + 16, 48);
    glow.addColorStop(0, "rgba(255, 184, 70, 0.32)");
    glow.addColorStop(1, "rgba(255, 184, 70, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(console.x - 20, console.y - 20, 95, 95);

    ctx.fillStyle = "#241f27";
    ctx.fillRect(
        console.x - 3,
        console.y + 4,
        console.width + 6,
        console.height - 2
    );

    const consoleStone = ctx.createLinearGradient(console.x, console.y, console.x + console.width, console.y + console.height);
    consoleStone.addColorStop(0, "#78605b");
    consoleStone.addColorStop(0.45, "#4d3b3e");
    consoleStone.addColorStop(1, "#302a33");
    ctx.fillStyle = consoleStone;
    ctx.fillRect(
        console.x + 8,
        console.y + 7,
        console.width - 16,
        45
    );

    ctx.strokeStyle = "#b58b70";
    ctx.lineWidth = 2;
    ctx.strokeRect(console.x + 11, console.y + 10, console.width - 22, 38);

    ctx.fillStyle = "#211a20";
    ctx.fillRect(console.x + 13, console.y + 14, console.width - 26, 28);
    ctx.fillStyle = "#ffb52e";
    ctx.fillRect(console.x + 14, console.y + 17, console.width - 28, 4);
    ctx.fillStyle = "#ffe4a0";
    ctx.fillRect(console.x + 17, console.y + 18, console.width - 34, 1);

    ctx.fillStyle = "#d18c4f";
    ctx.fillRect(console.x + 9, console.y + 32, 4, 10);
    ctx.fillRect(console.x + console.width - 13, console.y + 32, 4, 10);
    ctx.strokeStyle = "#ffe0a0";
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.moveTo(console.x + 11, console.y + 36);
    ctx.quadraticCurveTo(console.x + 28, console.y + 33, console.x + 44, console.y + 36);
    ctx.stroke();

    ctx.fillStyle = "#edb85a";
    for (let bolt = 0; bolt < 4; bolt++) {
        ctx.beginPath();
        ctx.arc(console.x + 5 + (bolt % 2) * 45, console.y + 12 + Math.floor(bolt / 2) * 38, 1.5, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.fillStyle = "#f3d9b2";
    drawText("E", console.x + 22, console.y - 8, 12, "#fff0cd");
}

// ==========================================
// DRAW BRIDGE
// ==========================================

function drawBridge() {

    if (!bridge.active) return;

    const bridgeGlow = ctx.createLinearGradient(0, bridge.y - 5, 0, bridge.y + 35);
    bridgeGlow.addColorStop(0, "rgba(255, 195, 107, 0.3)");
    bridgeGlow.addColorStop(1, "rgba(255, 87, 30, 0)");
    ctx.fillStyle = bridgeGlow;
    ctx.fillRect(bridge.x, bridge.y - 5, bridge.width, 40);

    const plankWidth = 48;
    for (let i = 0; i < bridge.width; i += plankWidth) {
        const x = bridge.x + i;
        const width = Math.min(plankWidth - 3, bridge.width - i);
        const plank = ctx.createLinearGradient(x, bridge.y, x, bridge.y + bridge.height);
        plank.addColorStop(0, i % 2 ? "#e1c49b" : "#c5aa8b");
        plank.addColorStop(1, "#716266");
        ctx.fillStyle = plank;
        ctx.fillRect(x, bridge.y, width, bridge.height);
        ctx.fillStyle = "rgba(255, 239, 195, 0.65)";
        ctx.fillRect(x, bridge.y, width, 3);

        ctx.fillStyle = "#52494f";
        ctx.beginPath();
        ctx.arc(x + 6, bridge.y + 9, 1.5, 0, Math.PI * 2);
        ctx.arc(x + width - 6, bridge.y + 9, 1.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "rgba(83, 66, 66, 0.72)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 2, bridge.y + 13);
        ctx.lineTo(x + width - 7, bridge.y + 18);
        ctx.stroke();
    }

    ctx.strokeStyle = "#66575b";
    ctx.lineWidth = 3;
    for (let support = 0; support < 7; support++) {
        const x = bridge.x + support * 55;
        ctx.beginPath();
        ctx.moveTo(x, bridge.y + 19);
        ctx.lineTo(x + 12, bridge.y + 28);
        ctx.stroke();
    }
}

// ==========================================
// DRAW PLAYER
// ==========================================

function drawPlayer() {

    const x = player.x;
    const y = player.y;
    const moving = player.onGround && (keys["a"] || keys["d"] || keys["arrowleft"] || keys["arrowright"]);
    const stride = moving ? Math.sin(Date.now() / 75) * 3 : 0;
    const bodyBob = moving ? Math.abs(Math.sin(Date.now() / 75)) * 1.5 : Math.sin(Date.now() / 420) * 0.6;

    ctx.fillStyle = "rgba(15, 10, 13, 0.35)";
    ctx.beginPath();
    ctx.ellipse(x + 14, y + 42, 16 - bodyBob, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#49352f";
    ctx.fillRect(x + 22, y + 17, 8, 16);
    ctx.fillStyle = "#9c5837";
    ctx.fillRect(x + 24, y + 19, 5, 9);
    ctx.fillStyle = "#d99b58";
    ctx.fillRect(x + 24, y + 18, 5, 2);

    ctx.strokeStyle = "#472d2a";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 25 - bodyBob);
    ctx.lineTo(x + 4 - stride, y + 34);
    ctx.moveTo(x + 21, y + 24 - bodyBob);
    ctx.lineTo(x + 25 + stride, y + 32);
    ctx.stroke();

    ctx.fillStyle = "#b95e36";
    ctx.beginPath();
    ctx.moveTo(x + 6, y + 15);
    ctx.quadraticCurveTo(x + 14, y + 12, x + 23, y + 16);
    ctx.lineTo(x + 22, y + 30);
    ctx.quadraticCurveTo(x + 14, y + 34, x + 6, y + 29);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#e18948";
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 17);
    ctx.quadraticCurveTo(x + 13, y + 15, x + 18, y + 17);
    ctx.lineTo(x + 17, y + 28);
    ctx.lineTo(x + 9, y + 28);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#f1c36e";
    ctx.fillRect(x + 7, y + 27, 16, 3);

    ctx.fillStyle = "#33252a";
    ctx.fillRect(x + 8 + stride, y + 31, 6, 8);
    ctx.fillRect(x + 17 - stride, y + 31, 6, 8);
    ctx.fillStyle = "#17141a";
    ctx.beginPath();
    ctx.moveTo(x + 6 + stride, y + 38);
    ctx.lineTo(x + 14 + stride, y + 38);
    ctx.lineTo(x + 15 + stride, y + 42);
    ctx.lineTo(x + 4 + stride, y + 42);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 16 - stride, y + 38);
    ctx.lineTo(x + 23 - stride, y + 38);
    ctx.lineTo(x + 26 - stride, y + 42);
    ctx.lineTo(x + 15 - stride, y + 42);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#d4a56b";
    ctx.fillRect(x + 5, y + 40, 8, 1);
    ctx.fillRect(x + 17, y + 40, 7, 1);

    ctx.fillStyle = "#dbad83";
    ctx.beginPath();
    ctx.ellipse(x + 15, y + 9, 8.5, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#4a3531";
    ctx.beginPath();
    ctx.ellipse(x + 15, y + 6, 10, 7, 0, Math.PI, Math.PI * 2);
    ctx.lineTo(x + 5, y + 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#d17b43";
    ctx.fillRect(x + 5, y + 8, 20, 3);
    ctx.fillStyle = "#29343a";
    ctx.beginPath();
    ctx.ellipse(x + 16, y + 10, 6.5, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f3c76e";
    ctx.fillRect(x + 19, y + 9, 2, 1);
    ctx.fillStyle = "#fff0bc";
    ctx.beginPath();
    ctx.arc(x + 7, y + 7, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 224, 166, 0.55)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 10, y + 18);
    ctx.lineTo(x + 10, y + 25);
    ctx.moveTo(x + 18, y + 20);
    ctx.lineTo(x + 18, y + 24);
    ctx.stroke();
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

    const heat = ctx.createRadialGradient(vent.x + 18, vent.y + 3, 1, vent.x + 18, vent.y + 3, 40);
    heat.addColorStop(0, "rgba(255, 91, 26, 0.6)");
    heat.addColorStop(1, "rgba(255, 91, 26, 0)");
    ctx.fillStyle = heat;
    ctx.fillRect(vent.x - 20, vent.y - 20, 75, 65);

    ctx.fillStyle = "#201d25";
    ctx.beginPath();
    ctx.moveTo(vent.x - 3, vent.y + vent.height);
    ctx.lineTo(vent.x + 2, vent.y + 8);
    ctx.lineTo(vent.x + 10, vent.y + 3);
    ctx.lineTo(vent.x + 18, vent.y + 7);
    ctx.lineTo(vent.x + 26, vent.y);
    ctx.lineTo(vent.x + 37, vent.y + 10);
    ctx.lineTo(vent.x + vent.width + 3, vent.y + vent.height);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "#51434a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(vent.x + 8, vent.y + 17);
    ctx.lineTo(vent.x + 13, vent.y + 26);
    ctx.lineTo(vent.x + 7, vent.y + 34);
    ctx.moveTo(vent.x + 27, vent.y + 12);
    ctx.lineTo(vent.x + 23, vent.y + 23);
    ctx.lineTo(vent.x + 31, vent.y + 33);
    ctx.stroke();

    const pulse = 0.55 + Math.sin(Date.now() / 120) * 0.2;
    ctx.fillStyle = `rgba(255, 103, 27, ${pulse})`;
    ctx.beginPath();
    ctx.ellipse(vent.x + 18, vent.y + 7, 11, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 160, 63, 0.75)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(vent.x + 9, vent.y + 2);
    ctx.quadraticCurveTo(vent.x + 4, vent.y - 9, vent.x + 10, vent.y - 18);
    ctx.moveTo(vent.x + 22, vent.y + 1);
    ctx.quadraticCurveTo(vent.x + 31, vent.y - 10, vent.x + 25, vent.y - 20);
    ctx.stroke();
}

// ==========================================
// DRAW FOG
// ==========================================

function drawFog() {

    if (levels[currentLevel].fog) {
        const fogGradient = ctx.createLinearGradient(300, 0, 850, 0);
        fogGradient.addColorStop(0, "rgba(190,190,190,0)");
        fogGradient.addColorStop(0.5, "rgba(170,190,198,0.08)");
        fogGradient.addColorStop(1, "rgba(190,190,190,0.24)");
        ctx.fillStyle = fogGradient;
        ctx.fillRect(300, 100, 660, 330);
    }

    const time = Date.now() / 1000;
    for (let ash = 0; ash < 16; ash++) {
        const x = (ash * 73 + time * (8 + ash % 4)) % WIDTH;
        const y = 110 + ((ash * 47 + time * (12 + ash % 3)) % 320);
        const flicker = 0.3 + (Math.sin(time * 2 + ash) + 1) * 0.25;
        ctx.fillStyle = `rgba(255, ${130 + ash % 3 * 25}, 75, ${flicker})`;
        ctx.beginPath();
        ctx.arc(x, y, ash % 4 === 0 ? 1.8 : 1, 0, Math.PI * 2);
        ctx.fill();
    }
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
    displayedTimer = null;
    updateTimerDisplay();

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
    pauseButton.textContent = "Pause";
    pauseButton.setAttribute("aria-label", "Pause game");
    startLevel(1);
    showMessage("Game restarted! Find the monochord.");
}

function togglePause() {
    if (gameState === "playing") {
        gameState = "paused";
        pauseButton.textContent = "Resume";
        pauseButton.setAttribute("aria-label", "Resume game");
        showMessage("Game paused.");
    } else if (gameState === "paused") {
        gameState = "playing";
        pauseButton.textContent = "Pause";
        pauseButton.setAttribute("aria-label", "Pause game");
        showMessage("Back to the expedition.");
    }
}

let pausedByVisibility = false;
document.addEventListener("visibilitychange", function () {
    if (document.hidden && gameState === "playing") {
        pausedByVisibility = true;
        togglePause();
    } else if (!document.hidden && pausedByVisibility) {
        pausedByVisibility = false;
        togglePause();
    }
});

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
        updateTimerDisplay();
    }

    if (messageTimer > 0) {
        messageTimer--;
    }

    updateContextHint();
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

    if (gameState === "paused") {
        drawOverlay("PAUSED", "The cave can wait.", "Press P or choose Resume.");
    }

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
