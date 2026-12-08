import * as THREE from "three";
import { OrbitControls } from
    "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from
    "three/addons/loaders/GLTFLoader.js";

// ---------------------------------------------------
// Scene
// ---------------------------------------------------

let spaceship;
let spaceshipMixer;
let spaceshipTakeoff = false;
let spaceshipLaunching = false;
let spaceshipEntryTime = 0;
const playerEntryStart = new THREE.Vector3();
const playerEntryTarget = new THREE.Vector3();
const playerEntryScale = new THREE.Vector3();
let spaceshipEngine;
let spaceshipEngineLight;
let takeoffTime = 0;
let alien;
let alienMixer;
let alienStartTime;
let playerMixer;
let playerIdleAction;
let playerWalkAction;
let playerRunAction;
let playerShootAction;
let playerDeathAction;
let playerCurrentAction;
let playerIsShooting = false;
let lockedRobot = null;
const robots = [];
const robotActions = [];
const explosions = [];
const maxActiveExplosions = 4;

const detectionRange = 24;
const robotSpeed = 0.08;
const maxRobotShadowLights = 2;

const clock = new THREE.Clock();

const playerBox = new THREE.Box3();
const obstacleBox = new THREE.Box3();
const robotCollisionBox = new THREE.Box3();
const prisonerPathBox = new THREE.Box3();
const prisonerPathCenter = new THREE.Vector3();
const prisonerPathSize = new THREE.Vector3(1.6, 2, 1.6);

const raycaster = new THREE.Raycaster();
const rayInteractionObjects = [];

const collectibles = [];
const healthPickups = [];
const healthRestore = 25;
const bluePowerSources = [];
const prisonKeys = [];
const prisonCells = [];
const prisonKeyLocations = [
    { x: 45, z: 55 },
    { x: -50, z: 45 },
    { x: 54, z: -8 },
    { x: 84, z: 25 },
    { x: -86, z: 48 },
    { x: 86, z: 48 }
];
const prisonCellLocations = [
    { x: -56, z: -48 },
    { x: 56, z: -44 },
    { x: -88, z: -60 },
    { x: 88, z: -60 },
    { x: -86, z: 86 },
    { x: 86, z: 86 }
];

let blueCharge = 20;
let blueChargeCapacity = 100;
let lastBlueRecharge = 0;

let crystalsCollected = 0;
const totalCrystals = 5;
let keysCollected = 0;
const totalPrisonKeys = prisonKeyLocations.length;
let prisonersFreed = 0;
const totalPrisoners = prisonCellLocations.length;

let missionComplete = false;
let playerHealth = 100;
let freeMapCameraEnabled = false;
const followCameraHeight = 6;
const followCameraDistance = 16;

const maxHealth = 100;
const robotDamage = 10;
const attackCooldown = 1500;

let lastDamageTime = 0;
let gameOver = false;

const scene =
    new THREE.Scene();

const skyboxLoader =
    new THREE.CubeTextureLoader();

const skybox =
    skyboxLoader.load([
        "./skybox/space_rt.png",
        "./skybox/space_lf.png",
        "./skybox/space_up.png",
        "./skybox/space_dn.png",
        "./skybox/space_ft.png",
        "./skybox/space_bk.png"
    ]);

scene.background =
    skybox;

    scene.fog =
    new THREE.Fog(
        0x191923,
        180,
        750
    );


// ---------------------------------------------------
// Camera
// ---------------------------------------------------

const camera =
    new THREE.PerspectiveCamera(
        60,
        window.innerWidth /
        window.innerHeight,
        0.1,
        1000
    );

camera.position.set(
    0,
    18,
    150
);

// ---------------------------------------------------
// Audio
// ---------------------------------------------------

const listener = new THREE.AudioListener();

camera.add(listener);

const audioLoader = new THREE.AudioLoader();

const backgroundMusic = new THREE.Audio(listener);
const collectSound = new THREE.Audio(listener);
let backgroundMusicEnabled = true;
let pickupSoundsEnabled = true;
let audioUnlocked = false;

function updateBackgroundMusic()
{
    if(!backgroundMusicEnabled)
    {
        if(backgroundMusic.isPlaying)
        {
            backgroundMusic.stop();
        }

        return;
    }

    if(audioUnlocked &&
        backgroundMusic.buffer &&
        !backgroundMusic.isPlaying)
    {
        backgroundMusic.play();
    }
}

function playPickupSound()
{
    if(!pickupSoundsEnabled || !collectSound.buffer)
    {
        return;
    }

    if(collectSound.isPlaying)
    {
        collectSound.stop();
    }

    collectSound.play();
}

audioLoader.load(
    "./audio/background.mp3",

    function(buffer)
    {
        backgroundMusic.setBuffer(buffer);
        backgroundMusic.setLoop(true);
        backgroundMusic.setVolume(0.3);
        updateBackgroundMusic();
    }
);

audioLoader.load(
    "./audio/collect.mp3",

    function(buffer)
    {
        collectSound.setBuffer(buffer);
        collectSound.setVolume(0.6);
    }
);

// ---------------------------------------------------
// Renderer
// ---------------------------------------------------

const renderer =
    new THREE.WebGLRenderer({
        antialias: true
    });

renderer.setSize(
    window.innerWidth,
    window.innerHeight
);

renderer.shadowMap.enabled =
    true;

renderer.shadowMap.type =
    THREE.PCFShadowMap;

document.body.appendChild(
    renderer.domElement
);

// ---------------------------------------------------
// Alien Dialogue
// ---------------------------------------------------

const alienDialogue =
    document.createElement("div");

const alienIntroMessage =
    "Alien: The robots forced us to mine these crystals. " +
    "Find the prison keys, free all " + totalPrisoners +
    " miners, collect the energy crystals, and get back to your ship!";

alienDialogue.textContent = alienIntroMessage;

Object.assign(alienDialogue.style, {
    position: "fixed",
    bottom: "30px",
    left: "50%",
    transform: "translateX(-50%)",
    width: "70%",
    padding: "20px",
    background: "rgba(20, 24, 38, 0.95)",
    border: "2px solid #55ccff",
    borderRadius: "8px",
    color: "#ffffff",
    fontFamily: "monospace",
    fontSize: "18px",
    textAlign: "center",
    zIndex: "10",
    display: "none",
    pointerEvents: "none"
});

document.body.appendChild(alienDialogue);

// ---------------------------------------------------
// Controls
// ---------------------------------------------------

const controls =
    new OrbitControls(
        camera,
        renderer.domElement
    );

controls.enableDamping =
    true;

// ---------------------------------------------------
// GLTF Loader
// ---------------------------------------------------

const gltfLoader =
    new GLTFLoader();

const textureLoader =
    new THREE.TextureLoader();

const groundTexture =
    textureLoader.load("./textures/ground.jpg");

const groundNormal =
    textureLoader.load("./textures/ground_normal.jpg");

const groundRoughness =
    textureLoader.load("./textures/ground_roughness.jpg");

const rockTexture =
    textureLoader.load("./textures/rock.jpg");

const rockNormal =
    textureLoader.load("./textures/rock_normal.jpg");

const rockRoughness =
    textureLoader.load("./textures/rock_roughness.jpg");

const metalTexture =
    textureLoader.load("./textures/metal.jpg");

const craterTexture =
    textureLoader.load("./textures/crater.jpg");

groundTexture.colorSpace = THREE.SRGBColorSpace;
rockTexture.colorSpace = THREE.SRGBColorSpace;
metalTexture.colorSpace = THREE.SRGBColorSpace;
craterTexture.colorSpace = THREE.SRGBColorSpace;

// Ground texture settings

const groundMaps = [
    groundTexture,
    groundNormal,
    groundRoughness
];

groundMaps.forEach((texture) => {

    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;

    texture.repeat.set(140, 140);

    texture.anisotropy =
        renderer.capabilities.getMaxAnisotropy();
});

let player;
const keys = {};
const playerSpeed = 0.15;
const playerRunSpeed = playerSpeed * 2;

const objectiveStatus =
    document.createElement("div");

objectiveStatus.textContent =
    "Crystals 0/5 | Keys 0/" + totalPrisonKeys +
    " | Miners freed 0/" + totalPrisoners + " | E: interact";

Object.assign(
    objectiveStatus.style,
    {
        position: "fixed",
        top: "20px",
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: "10",
        padding: "10px 16px",
        borderRadius: "6px",
        background: "rgba(20, 24, 38, 0.88)",
        color: "#dff7ff",
        fontFamily: "monospace",
        fontSize: "16px",
        textAlign: "center",
        pointerEvents: "none"
    }
);

document.body.appendChild(
    objectiveStatus
);

function updateObjectiveStatus()
{
    objectiveStatus.textContent =
        "Crystals " + crystalsCollected + "/5 | Keys " +
        keysCollected + "/" + totalPrisonKeys + " | Miners freed " +
        prisonersFreed + "/" + totalPrisoners + " | E: interact";

    if(crystalsCollected === totalCrystals &&
        prisonersFreed === totalPrisoners)
    {
        objectiveStatus.textContent =
            "All crystals recovered and miners freed! Return to your ship.";
    }
}

const weaponStatus =
    document.createElement("div");

Object.assign(
    weaponStatus.style,
    {
        position: "fixed",
        right: "20px",
        bottom: "20px",
        zIndex: "10",
        padding: "10px 14px",
        borderRadius: "6px",
        background: "rgba(20, 24, 38, 0.88)",
        color: "#72ddff",
        fontFamily: "monospace",
        fontSize: "16px",
        pointerEvents: "none"
    }
);

weaponStatus.textContent =
    "Laser: F / Space | Blue Charge: 20/100";

document.body.appendChild(
    weaponStatus
);

const settingsControls =
    document.createElement("div");

Object.assign(settingsControls.style, {
    position: "fixed",
    top: "20px",
    right: "20px",
    zIndex: "11",
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    padding: "10px 12px",
    borderRadius: "6px",
    background: "rgba(20, 24, 38, 0.88)",
    color: "#ffffff",
    fontFamily: "monospace",
    fontSize: "14px"
});

const backgroundMusicToggle =
    document.createElement("input");

backgroundMusicToggle.type = "checkbox";
backgroundMusicToggle.checked = backgroundMusicEnabled;
backgroundMusicToggle.addEventListener("change", () => {
    backgroundMusicEnabled = backgroundMusicToggle.checked;

    if(backgroundMusicEnabled)
    {
        audioUnlocked = true;
    }

    updateBackgroundMusic();
});

const backgroundMusicLabel =
    document.createElement("label");

backgroundMusicLabel.style.cursor = "pointer";
backgroundMusicLabel.append(
    backgroundMusicToggle,
    document.createTextNode(" Background music")
);

const pickupSoundsToggle =
    document.createElement("input");

pickupSoundsToggle.type = "checkbox";
pickupSoundsToggle.checked = pickupSoundsEnabled;
pickupSoundsToggle.addEventListener("change", () => {
    pickupSoundsEnabled = pickupSoundsToggle.checked;

    if(!pickupSoundsEnabled && collectSound.isPlaying)
    {
        collectSound.stop();
    }
});

const pickupSoundsLabel =
    document.createElement("label");

pickupSoundsLabel.style.cursor = "pointer";
pickupSoundsLabel.append(
    pickupSoundsToggle,
    document.createTextNode(" Pickup sounds")
);

const orbitControlsToggle =
    document.createElement("input");

orbitControlsToggle.type = "checkbox";
orbitControlsToggle.checked = freeMapCameraEnabled;
orbitControlsToggle.addEventListener("change", () => {
    freeMapCameraEnabled = orbitControlsToggle.checked;

    if(freeMapCameraEnabled)
    {
        controls.target.set(0, 0, 0);
        camera.position.set(0, 200, 250);
    }
    else if(player)
    {
        controls.target.set(
            player.position.x,
            player.position.y + 2,
            player.position.z
        );
        camera.position.set(
            player.position.x,
            player.position.y + followCameraHeight,
            player.position.z + followCameraDistance
        );
    }
    else
    {
        controls.target.set(0, 0, 0);
        camera.position.set(58, 9, 68);
    }

    controls.update();
});

const orbitControlsLabel =
    document.createElement("label");

orbitControlsLabel.style.cursor = "pointer";
orbitControlsLabel.append(
    orbitControlsToggle,
    document.createTextNode(" Free map camera")
);

settingsControls.append(
    backgroundMusicLabel,
    pickupSoundsLabel,
    orbitControlsLabel
);

document.body.appendChild(settingsControls);

const instructionsPanel =
    document.createElement("aside");

instructionsPanel.id = "instructions-panel";
instructionsPanel.setAttribute("aria-label", "Game instructions");

Object.assign(instructionsPanel.style, {
    position: "fixed",
    top: "100px",
    left: "20px",
    zIndex: "11",
    boxSizing: "border-box",
    width: "220px",
    maxWidth: "calc(100vw - 40px)",
    maxHeight: "calc(100vh - 170px)",
    overflowY: "auto",
    padding: "12px",
    border: "1px solid #55ccff",
    borderRadius: "10px",
    background: "rgba(25, 30, 43, 0.94)",
    boxShadow: "0 8px 24px rgba(0, 0, 0, 0.3)",
    color: "#f2f6ff",
    fontFamily: "monospace",
    fontSize: "13px",
    lineHeight: "1.45",
    pointerEvents: "auto"
});

const instructionsTitle =
    document.createElement("div");

instructionsTitle.textContent = "SPACE EXPLORER";
Object.assign(instructionsTitle.style, {
    marginBottom: "9px",
    color: "#ffffff",
    fontSize: "14px",
    fontWeight: "bold",
    letterSpacing: "0.04em"
});
instructionsPanel.appendChild(instructionsTitle);

function appendInstructionSection(title, entries)
{
    const section =
        document.createElement("section");

    Object.assign(section.style, {
        marginTop: "9px",
        paddingTop: "8px",
        borderTop: "1px solid rgba(200, 220, 245, 0.2)"
    });

    const heading =
        document.createElement("div");

    heading.textContent = title;
    Object.assign(heading.style, {
        marginBottom: "4px",
        color: "#ffffff",
        fontWeight: "bold"
    });
    section.appendChild(heading);

    for(const entry of entries)
    {
        const line =
            document.createElement("div");

        line.textContent = entry.text;

        if(entry.color)
        {
            line.style.color = entry.color;
        }

        section.appendChild(line);
    }

    instructionsPanel.appendChild(section);
}

appendInstructionSection("Controls", [
    { text: "WASD - Move" },
    { text: "Hold Shift - Run" },
    { text: "Left-click - Identify creature" },
    { text: "Right-click - Lock robot target" },
    { text: "Mouse drag - Rotate camera" },
    { text: "Scroll - Zoom" },
    { text: "E - Interact / collect" },
    { text: "F / Space - Fire laser" },
    { text: "H - Toggle instructions" }
]);

appendInstructionSection("Crystal Types", [
    { text: "Yellow - Spaceship energy", color: "#ffdf4d" },
    { text: "Blue - Laser charge", color: "#70d9ff" },
    { text: "Green - Restore health", color: "#45f28b" }
]);

appendInstructionSection("Mission", [
    { text: "Collect " + totalCrystals + " yellow crystals." },
    { text: "Find " + totalPrisonKeys + " prison keys." },
    { text: "Rescue all " + totalPrisoners + " miners." },
    { text: "Return to your spaceship." }
]);

document.body.appendChild(instructionsPanel);

const instructionsToggleButton =
    document.createElement("button");

instructionsToggleButton.type = "button";
instructionsToggleButton.setAttribute(
    "aria-controls",
    instructionsPanel.id
);
instructionsToggleButton.setAttribute("aria-expanded", "true");

let instructionsVisible = true;

function setInstructionsVisible(visible)
{
    instructionsVisible = visible;
    instructionsPanel.style.display =
        instructionsVisible ? "block" : "none";
    instructionsToggleButton.textContent =
        instructionsVisible
            ? "Hide instructions (H)"
            : "Show instructions (H)";
    instructionsToggleButton.setAttribute(
        "aria-expanded",
        String(instructionsVisible)
    );
}

Object.assign(instructionsToggleButton.style, {
    position: "fixed",
    left: "20px",
    bottom: "20px",
    zIndex: "12",
    padding: "9px 12px",
    border: "1px solid rgba(130, 155, 190, 0.55)",
    borderRadius: "20px",
    background: "rgba(25, 30, 43, 0.94)",
    color: "#f2f6ff",
    fontFamily: "monospace",
    fontSize: "12px",
    fontWeight: "bold",
    cursor: "pointer"
});

instructionsToggleButton.addEventListener("click", () => {
    setInstructionsVisible(!instructionsVisible);
});

document.body.appendChild(instructionsToggleButton);
setInstructionsVisible(true);

// ---------------------------------------------------
// Player Health UI
// ---------------------------------------------------

const healthContainer =
    document.createElement("div");

Object.assign(healthContainer.style, {
    position: "fixed",
    top: "20px",
    left: "20px",
    width: "200px",
    padding: "12px",
    background: "rgba(20, 24, 38, 0.88)",
    color: "#ffffff",
    fontFamily: "monospace",
    borderRadius: "6px",
    zIndex: "10"
});

const healthText =
    document.createElement("div");

healthText.textContent = "Health: 100/100";

const healthBackground =
    document.createElement("div");

Object.assign(healthBackground.style, {
    width: "100%",
    height: "15px",
    background: "#333333",
    marginTop: "8px",
    borderRadius: "4px"
});

const healthBar =
    document.createElement("div");

Object.assign(healthBar.style, {
    width: "100%",
    height: "100%",
    background: "#39cc66",
    borderRadius: "4px",
    transition: "width 0.2s"
});

healthBackground.appendChild(healthBar);

healthContainer.appendChild(healthText);
healthContainer.appendChild(healthBackground);

document.body.appendChild(healthContainer);

const damageOverlay =
    document.createElement("div");

Object.assign(damageOverlay.style, {
    position: "fixed",
    inset: "0",
    background:
        "radial-gradient(transparent 30%, rgba(255, 0, 0, 0.65))",
    opacity: "0",
    transition: "opacity 0.2s",
    pointerEvents: "none",
    zIndex: "9"
});

document.body.appendChild(damageOverlay);

const interactionStatus =
    document.createElement("div");

Object.assign(
    interactionStatus.style,
    {
        position: "fixed",
        left: "50%",
        bottom: "70px",
        transform: "translateX(-50%)",
        zIndex: "10",
        minWidth: "220px",
        padding: "8px 12px",
        borderRadius: "6px",
        background: "rgba(20, 24, 38, 0.88)",
        color: "#dff7ff",
        fontFamily: "monospace",
        fontSize: "15px",
        textAlign: "center",
        pointerEvents: "none",
        display: "none"
    }
);

document.body.appendChild(
    interactionStatus
);

// ---------------------------------------------------
// Basic Planet Ground
// ---------------------------------------------------

const craterFeatures = [];

const ground =
    new THREE.Mesh(
        new THREE.PlaneGeometry(
            280,
            280,
            280,
            280
        ),

        new THREE.MeshStandardMaterial({
            map: groundTexture,

            normalMap: groundNormal,

            normalScale:
                new THREE.Vector2(1.2, 1.2),

            roughnessMap: groundRoughness,

            color: 0xdddddd,

            roughness: 1,

            metalness: 0,

            vertexColors: true
        })
    );

ground.geometry.setAttribute(
    "color",
    new THREE.Float32BufferAttribute(
        new Float32Array(
            ground.geometry.attributes.position.count * 3
        ).fill(1),
        3
    )
);

ground.rotation.x =
    -Math.PI / 2;

ground.receiveShadow =
    true;

scene.add(
    ground
);

// ---------------------------------------------------
// Alien Planet Environment
// ---------------------------------------------------

// Large rocks
const rockMaterial =
    new THREE.MeshStandardMaterial({
        map: rockTexture,

        normalMap: rockNormal,

        normalScale:
            new THREE.Vector2(1.5, 1.5),

        roughnessMap: rockRoughness,

        color: 0x777788,

        roughness: 1,

        metalness: 0,

        flatShading: true
    });

const terrainObstacles = [];
const terrainObstacleBounds = new Map();
const terrainObstacleCollisionBounds = new Map();
const terrainRockColliders = new Map();

craterFeatures.push({
    x: 10,
    z: 12,
    radius: 5.5,
    depth: 3.2,
    seed: 0.4
});

craterFeatures.push({
    x: -14,
    z: 10,
    radius: 4.5,
    depth: 2.6,
    seed: 1.7
});

function deformGroundForCraters()
{
    const positions =
        ground.geometry.attributes.position;
    const colors =
        ground.geometry.attributes.color;

    for(let vertexIndex = 0; vertexIndex < positions.count; vertexIndex++)
    {
        const x = positions.getX(vertexIndex);
        const z = -positions.getY(vertexIndex);
        let height = positions.getZ(vertexIndex);
        let darkness = 0;

        for(const crater of craterFeatures)
        {
            const offsetX = x - crater.x;
            const offsetZ = z - crater.z;
            const distance =
                Math.hypot(offsetX, offsetZ);
            const angle =
                Math.atan2(offsetZ, offsetX);
            const edgeVariation =
                1 +
                Math.sin(angle * 5 + crater.seed) * 0.07 +
                Math.sin(angle * 9 - crater.seed) * 0.04;
            const craterProgress =
                distance / (crater.radius * edgeVariation);

            if(craterProgress >= 1)
            {
                continue;
            }

            const bowl =
                -crater.depth *
                Math.pow(1 - craterProgress * craterProgress, 2);
            const rimProgress =
                (craterProgress - 0.87) / 0.13;
            const rim =
                crater.depth * 0.16 *
                (1 + Math.sin(angle * 7 + crater.seed) * 0.25) *
                Math.exp(-rimProgress * rimProgress / 2);

            height += bowl + rim;
            darkness =
                Math.max(
                    darkness,
                    0.94 * Math.pow(1 - craterProgress, 0.4)
                );
        }

        positions.setZ(vertexIndex, height);
        colors.setXYZ(
            vertexIndex,
            1 - darkness * 0.72,
            1 - darkness * 0.84,
            1 - darkness * 0.92
        );
    }

    positions.needsUpdate = true;
    colors.needsUpdate = true;
    ground.geometry.computeVertexNormals();
    ground.geometry.computeBoundingSphere();
}


// Alien crystal formations
const crystalMaterial =
    new THREE.MeshStandardMaterial({
        color: 0x55ccff,
        emissive: 0x2299ff,
        emissiveIntensity: 0.8,
        roughness: 0.3
    });

function createBluePowerSource(
    x,
    z,
    rotation = 0,
    scaleX = 0.8,
    scaleZ = 0.8,
    floatPhase = 0
)
{
    const crystal =
        new THREE.Mesh(
            new THREE.OctahedronGeometry(0.8),
            crystalMaterial
        );

    crystal.position.set(x, 1.5, z);
    crystal.scale.set(scaleX, 2, scaleZ);
    crystal.rotation.y = rotation;
    crystal.userData.floatPhase = floatPhase;

    scene.add(crystal);
    bluePowerSources.push(crystal);
}

createBluePowerSource(-6, 6);
createBluePowerSource(6, -10);

// ---------------------------------------------------
// Procedural Alien Terrain
// ---------------------------------------------------

let terrainSeed = 444;
const robotPatrolRockRelocations = new Map([
    [0, { x: -58, z: 32 }],
    [6, { x: -84, z: 32 }],
    [9, { x: 68, z: -2 }],
    [22, { x: 80, z: -36 }],
    [42, { x: 48, z: -24 }]
]);

function randomTerrain()
{
    terrainSeed =
        (terrainSeed * 1664525 + 1013904223) % 4294967296;

    return terrainSeed / 4294967296;
}

function isPrisonYard(x, z)
{
    return prisonCellLocations.some((location) =>
        Math.hypot(x - location.x, z - location.z) < 12
    );
}

function createRockField(count)
{
    for(let i = 0; i < count; i++)
    {
        const angle = randomTerrain() * Math.PI * 2;
        const radius = 24 + randomTerrain() * 76;
        let x = Math.cos(angle) * radius;
        let z = Math.sin(angle) * radius;

        if(isPrisonYard(x, z))
        {
            i--;
            continue;
        }

        const patrolRelocation =
            robotPatrolRockRelocations.get(i);

        if(patrolRelocation)
        {
            x = patrolRelocation.x;
            z = patrolRelocation.z;
        }

        const rock = new THREE.Mesh(
            new THREE.DodecahedronGeometry(
                0.5 + randomTerrain() * 1.6,
                0
            ),
            rockMaterial
        );

        rock.position.set(
            x,
            0.3 + randomTerrain(),
            z
        );

        rock.scale.set(
            0.7 + randomTerrain() * 1.8,
            0.5 + randomTerrain() * 1.5,
            0.7 + randomTerrain() * 1.8
        );

        rock.rotation.set(
            randomTerrain(),
            randomTerrain() * Math.PI,
            randomTerrain()
        );
        rock.userData.robotCollisionShape = "rock";

        rock.castShadow = true;
        rock.receiveShadow = true;
        terrainObstacles.push(rock);
        scene.add(rock);
    }
}

function createCrystalField(count)
{
    for(let i = 0; i < count; i++)
    {
        const angle = randomTerrain() * Math.PI * 2;
        const radius = 18 + randomTerrain() * 87;
        const x = Math.cos(angle) * radius;
        const z = Math.sin(angle) * radius;
        const height = 0.8 + randomTerrain() * 2.4;

        if(isPrisonYard(x, z))
        {
            i--;
            continue;
        }

        const floatPhase =
            height + randomTerrain() * Math.PI * 2;
        const scaleX = 0.72 + randomTerrain() * 0.16;
        const scaleZ = 0.72 + randomTerrain() * 0.16;
        const rotation = randomTerrain() * Math.PI;

        createBluePowerSource(
            x,
            z,
            rotation,
            scaleX,
            scaleZ,
            floatPhase
        );
    }
}

function createDistantCraters(count)
{
    for(let i = 0; i < count; i++)
    {
        const angle = randomTerrain() * Math.PI * 2;
        const radius = 68 + randomTerrain() * 37;
        const size = 2 + randomTerrain() * 4;
        const seed =
            randomTerrain() + randomTerrain();
        const x = Math.cos(angle) * radius;
        const z = Math.sin(angle) * radius;

        craterFeatures.push({
            x,
            z,
            radius: size + 2.5,
            depth: 2.2 + size * 0.25,
            seed
        });
    }
}

function createPrisonPerimeter()
{
    const wallMaterial = new THREE.MeshStandardMaterial({
         map: metalTexture,
        color: 0xaaaaaa,
        roughness: 0.65,
        metalness: 0.5
    });

    function addWall(x, z, alongX)
    {
        const wall = new THREE.Group();
        const barGeometry = new THREE.BoxGeometry(0.24, 8, 0.24);
        const railGeometry = new THREE.BoxGeometry(
            alongX ? 18 : 0.3,
            0.28,
            alongX ? 0.3 : 18
        );

        for(let offset = -8.25; offset <= 8.25; offset += 1.5)
        {
            const bar = new THREE.Mesh(barGeometry, wallMaterial);
            bar.position.set(
                alongX ? offset : 0,
                0,
                alongX ? 0 : offset
            );
            bar.castShadow = true;
            wall.add(bar);
        }

        for(const height of [-3.6, 0, 3.6])
        {
            const rail = new THREE.Mesh(railGeometry, wallMaterial);
            rail.position.y = height;
            rail.castShadow = true;
            wall.add(rail);
        }

        wall.position.set(x, 4, z);
        scene.add(wall);
        terrainObstacles.push(wall);
    }

    for(let coordinate = -99; coordinate <= 99; coordinate += 18)
    {
        addWall(coordinate, -108, true);
        addWall(-108, coordinate, false);
        addWall(108, coordinate, false);

        if(Math.abs(coordinate) > 27)
        {
            addWall(coordinate, 108, true);
        }
    }

    const gateBeam = new THREE.Mesh(
        new THREE.BoxGeometry(72, 0.8, 1.2),
        wallMaterial
    );

    gateBeam.position.set(0, 8.2, 108);
    scene.add(gateBeam);

    createAssemblyTower(-108, -108, true);
    createAssemblyTower(108, -108, true);
    createAssemblyTower(-108, 108, true);
    createAssemblyTower(108, 108, true);
}

function createStarField()
{
    const starCount = 1500;
    const positions = new Float32Array(starCount * 3);

    for(let i = 0; i < starCount; i++)
    {
        const angle = randomTerrain() * Math.PI * 2;
        const radius = 300 + randomTerrain() * 600;
        positions[i * 3] = Math.cos(angle) * radius;
        positions[i * 3 + 1] = 80 + randomTerrain() * 500;
        positions[i * 3 + 2] = Math.sin(angle) * radius;
    }

    const starGeometry = new THREE.BufferGeometry();
    starGeometry.setAttribute(
        "position",
        new THREE.BufferAttribute(positions, 3)
    );

    scene.add(new THREE.Points(
        starGeometry,
        new THREE.PointsMaterial({
            fog: false,
            color: 0xdde6ff,
            size: 1.4,
            sizeAttenuation: true,
            transparent: true,
            opacity: 0.85
        })
    ));
}

createRockField(45);
createCrystalField(28);
createDistantCraters(10);
deformGroundForCraters();
createPrisonPerimeter();
createStarField();

// ---------------------------------------------------
// Mining Equipment
// ---------------------------------------------------

const miningEquipmentMaterial =
    new THREE.MeshStandardMaterial({
        map: metalTexture,
        color: 0x778899,
        roughness: 0.7,
        metalness: 0.4
    });

const drillBodyMaterial =
    new THREE.MeshStandardMaterial({
        color: 0x596a78,
        metalness: 0.85,
        roughness: 0.32
    });

const drillFlightMaterial =
    new THREE.MeshStandardMaterial({
        color: 0xb7c7d4,
        metalness: 0.9,
        roughness: 0.24
    });

function createMiningDrill(x, z)
{
    const machine = new THREE.Group();

    const base =
        new THREE.Mesh(
            new THREE.BoxGeometry(5, 1, 4),
            miningEquipmentMaterial
        );

    base.position.y = 0.5;

    const support =
        new THREE.Mesh(
            new THREE.BoxGeometry(1, 6, 1),
            miningEquipmentMaterial
        );

    support.position.set(-1.5, 3, 0);

    const arm =
        new THREE.Mesh(
            new THREE.BoxGeometry(4, 0.8, 1),
            miningEquipmentMaterial
        );

    arm.position.set(0, 6, 0);

    const drillMotor =
        new THREE.Mesh(
            new THREE.CylinderGeometry(0.75, 0.55, 0.6, 12),
            drillBodyMaterial
        );

    drillMotor.position.set(1.5, 5.55, 0);

    const drillShaft =
        new THREE.Mesh(
            new THREE.CylinderGeometry(0.38, 0.38, 3.1, 12),
            drillBodyMaterial
        );

    drillShaft.position.set(1.5, 3.7, 0);

    const drillPoint =
        new THREE.Mesh(
            new THREE.ConeGeometry(0.68, 1.3, 12),
            drillFlightMaterial
        );

    drillPoint.rotation.x = Math.PI;
    drillPoint.position.set(1.5, 1.5, 0);

    const helixPoints = [];
    const helixTurns = 3.5;
    const helixSegments = 112;

    for(let i = 0; i <= helixSegments; i++)
    {
        const progress = i / helixSegments;
        const angle = progress * helixTurns * Math.PI * 2;
        const y = 5.15 - progress * 2.9;

        helixPoints.push(
            new THREE.Vector3(
                1.5 + Math.cos(angle) * 0.72,
                y,
                Math.sin(angle) * 0.72
            )
        );
    }

    const drillFlight =
        new THREE.Mesh(
            new THREE.TubeGeometry(
                new THREE.CatmullRomCurve3(helixPoints),
                helixSegments,
                0.14,
                8,
                false
            ),
            drillFlightMaterial
        );

    machine.add(
        base,
        support,
        arm,
        drillMotor,
        drillShaft,
        drillPoint,
        drillFlight
    );
    machine.position.set(x, 0, z);

    machine.traverse((child) => {

        if(child.isMesh)
        {
            child.castShadow = true;
            child.receiveShadow = true;
        }
    });

    scene.add(machine);
    terrainObstacles.push(machine);
}

createMiningDrill(-25, -55);
createMiningDrill(25, -55);
createMiningDrill(-40, 20);

// ---------------------------------------------------
// Background Planet
// ---------------------------------------------------

function createGasGiantTexture()
{
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 512;

    const context = canvas.getContext("2d");
    const atmosphere = context.createLinearGradient(
        0,
        0,
        0,
        canvas.height
    );

    atmosphere.addColorStop(0, "#55436f");
    atmosphere.addColorStop(0.16, "#9a7d9f");
    atmosphere.addColorStop(0.28, "#d0aebe");
    atmosphere.addColorStop(0.39, "#796287");
    atmosphere.addColorStop(0.53, "#c8a0b1");
    atmosphere.addColorStop(0.66, "#655174");
    atmosphere.addColorStop(0.8, "#c9aec3");
    atmosphere.addColorStop(0.91, "#806b96");
    atmosphere.addColorStop(1, "#4d3e67");

    context.fillStyle = atmosphere;
    context.fillRect(0, 0, canvas.width, canvas.height);

    for(let band = 0; band < 34; band++)
    {
        const baseY = band * canvas.height / 34;
        const wave = band * 0.71;

        context.beginPath();

        for(let x = 0; x <= canvas.width; x += 16)
        {
            const phase = x / canvas.width * Math.PI * 2;
            const y =
                baseY +
                Math.sin(phase * 3 + wave) * 5 +
                Math.sin(phase * 7 - wave) * 2;

            if(x === 0)
            {
                context.moveTo(x, y);
            }
            else
            {
                context.lineTo(x, y);
            }
        }

        context.strokeStyle =
            band % 2 === 0
                ? "rgba(255, 230, 245, 0.2)"
                : "rgba(39, 25, 58, 0.22)";
        context.lineWidth = 3 + band % 4 * 2;
        context.stroke();
    }

    context.save();
    context.translate(315, 248);
    context.rotate(-0.08);
    context.fillStyle = "rgba(75, 43, 82, 0.45)";
    context.beginPath();
    context.ellipse(0, 0, 82, 28, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = "rgba(244, 194, 205, 0.65)";
    context.lineWidth = 8;
    context.beginPath();
    context.ellipse(-4, -2, 63, 17, 0, 0.15, Math.PI * 1.8);
    context.stroke();
    context.restore();

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

const planetTexture = createGasGiantTexture();

const planet =
    new THREE.Mesh(
        new THREE.SphereGeometry(45, 48, 48),

        new THREE.MeshStandardMaterial({
            fog: false,
            map: planetTexture,
            emissive: 0x140d20,
            roughness: 0.8
        })
    );

planet.position.set(
    -110,
    85,
    -220
);

scene.add(planet);

// Planet Rings

const planetRings =
    new THREE.Mesh(
        new THREE.RingGeometry(
            55,
            85,
            64
        ),

        new THREE.MeshBasicMaterial({
            fog: false,
            color: 0xc2a5df,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.65
        })
    );

planetRings.rotation.x =
    Math.PI / 2.5;

planetRings.rotation.y = 0.3;

planet.add(planetRings);


// ---------------------------------------------------
// Distant Moon
// ---------------------------------------------------

function createDesertPlanetTexture()
{
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 256;

    const context = canvas.getContext("2d");
    const atmosphere = context.createLinearGradient(
        0,
        0,
        0,
        canvas.height
    );

    atmosphere.addColorStop(0, "#6f3e39");
    atmosphere.addColorStop(0.22, "#c77a59");
    atmosphere.addColorStop(0.42, "#e0ae78");
    atmosphere.addColorStop(0.61, "#a95342");
    atmosphere.addColorStop(0.8, "#d18b62");
    atmosphere.addColorStop(1, "#633b3b");

    context.fillStyle = atmosphere;
    context.fillRect(0, 0, canvas.width, canvas.height);

    for(let band = 0; band < 24; band++)
    {
        const baseY = band * canvas.height / 24;
        const phase = band * 0.83;

        context.beginPath();

        for(let x = 0; x <= canvas.width; x += 12)
        {
            const wavePhase =
                x / canvas.width * Math.PI * 2;
            const y =
                baseY +
                Math.sin(wavePhase * 2 + phase) * 5 +
                Math.sin(wavePhase * 5 - phase) * 2;

            if(x === 0)
            {
                context.moveTo(x, y);
            }
            else
            {
                context.lineTo(x, y);
            }
        }

        context.strokeStyle =
            band % 2 === 0
                ? "rgba(255, 213, 159, 0.22)"
                : "rgba(76, 35, 38, 0.24)";
        context.lineWidth = 2 + band % 3 * 2;
        context.stroke();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

const desertPlanetTexture =
    createDesertPlanetTexture();

const moon =
    new THREE.Mesh(
        new THREE.SphereGeometry(18, 32, 32),

        new THREE.MeshStandardMaterial({
            fog: false,
            map: desertPlanetTexture,
            color: 0xffd0a1,
            emissive: 0x24100a,
            roughness: 1
        })
    );

moon.position.set(
    130,
    65,
    -240
);

scene.add(moon);

// Third Background Planet
const thirdPlanet =
    new THREE.Mesh(
        new THREE.SphereGeometry(26, 40, 40),
        new THREE.MeshStandardMaterial({
            fog: false,
            map: rockTexture,
            normalMap: rockNormal,
            roughnessMap: rockRoughness,
            color: 0x91aebb,
            roughness: 0.95
        })
    );

thirdPlanet.position.set(
    10,
    75,
    -230
);

scene.add(thirdPlanet);

// ---------------------------------------------------
// Collectible Energy Crystals
// ---------------------------------------------------

const collectibleMaterial =
    new THREE.MeshStandardMaterial({
        color: 0xffdd44,
        emissive: 0xffaa00,
        emissiveIntensity: 0.8,
        roughness: 0.3
    });

function createCollectible(x, z)
{
    const crystal =
        new THREE.Mesh(
            new THREE.OctahedronGeometry(0.8),
            collectibleMaterial
        );

    crystal.position.set(
        x,
        1.5,
        z
    );

    crystal.scale.set(
        0.8,
        2,
        0.8
    );

    scene.add(crystal);

    collectibles.push(crystal);
}

createCollectible(10, 30);
createCollectible(-30, -24);
createCollectible(50, -40);
createCollectible(-70, 40);
createCollectible(70, 70);

// ---------------------------------------------------
// Health Pickups
// ---------------------------------------------------

const healthMaterial =
    new THREE.MeshStandardMaterial({
        color: 0x44ff77,
        emissive: 0x22aa44,
        emissiveIntensity: 0.8,
        roughness: 0.3
    });

function createHealthPickup(x, z)
{
    const crystal =
        new THREE.Mesh(
            new THREE.OctahedronGeometry(0.8),
            healthMaterial
        );

    crystal.position.set(x, 1.5, z);
    crystal.scale.set(0.8, 2, 0.8);

    scene.add(crystal);
    healthPickups.push(crystal);
}

createHealthPickup(-20, 35);
createHealthPickup(30, 25);
createHealthPickup(-42, -35);
createHealthPickup(40, -60);
createHealthPickup(20, 80);
createHealthPickup(-65, 15);

// ---------------------------------------------------
// Prison Keys and Cells
// ---------------------------------------------------

const prisonKeyMaterial =
    new THREE.MeshStandardMaterial({
        color: 0xffd34d,
        emissive: 0x8c5a00,
        emissiveIntensity: 0.8,
        metalness: 0.7,
        roughness: 0.3
    });

const cellMaterial =
    new THREE.MeshStandardMaterial({
        map: metalTexture,
        color: 0xaaaaaa,
        metalness: 0.5,
        roughness: 0.65
    });

function createPrisonBarInstances(geometry, placements)
{
    const bars =
        new THREE.InstancedMesh(
            geometry,
            cellMaterial,
            placements.length
        );
    const transform = new THREE.Object3D();

    placements.forEach((placement, index) => {
        transform.position.set(
            placement.x,
            placement.y,
            placement.z
        );
        transform.rotation.y = placement.rotationY || 0;
        transform.updateMatrix();
        bars.setMatrixAt(index, transform.matrix);
    });

    bars.instanceMatrix.needsUpdate = true;
    bars.computeBoundingBox();
    bars.computeBoundingSphere();
    bars.castShadow = true;
    bars.receiveShadow = true;

    return bars;
}

function createPrisonKey(x, z)
{
    const key = new THREE.Group();

    const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.35, 0.09, 8, 18),
        prisonKeyMaterial
    );

    ring.position.y = 0.3;

    const shaft = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.75, 0.14),
        prisonKeyMaterial
    );

    shaft.position.y = -0.22;

    const tooth = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.12, 0.14),
        prisonKeyMaterial
    );

    tooth.position.set(0.16, -0.43, 0);
    key.add(ring, shaft, tooth);
    key.position.set(x, 1.3, z);
    scene.add(key);
    prisonKeys.push(key);
}

function createPrisonCell(x, z)
{
    const group = new THREE.Group();
    const floor = new THREE.Mesh(
        new THREE.BoxGeometry(5.5, 0.25, 5.5),
        cellMaterial
    );

    floor.position.y = 0.125;
    group.add(floor);

    const barGeometry =
        new THREE.BoxGeometry(0.16, 3.8, 0.16);

    const barOffsets = [];

    for(let offset = -2; offset <= 2; offset += 0.8)
    {
        barOffsets.push(offset);
    }

    const perimeterPlacements = [];

    for(const offset of barOffsets)
    {
        perimeterPlacements.push({
            x: offset,
            y: 2,
            z: -2.6
        });

        for(const side of [-1, 1])
        {
            perimeterPlacements.push({
                x: side * 2.6,
                y: 2,
                z: offset
            });
        }
    }

    group.add(
        createPrisonBarInstances(
            barGeometry,
            perimeterPlacements
        )
    );

    const roofBarX = new THREE.BoxGeometry(5.2, 0.16, 0.16);
    const roofPlacements = [];

    for(const offset of barOffsets)
    {
        roofPlacements.push({
            x: 0,
            y: 3.9,
            z: offset
        });
        roofPlacements.push({
            x: offset,
            y: 3.9,
            z: 0,
            rotationY: Math.PI / 2
        });
    }

    group.add(
        createPrisonBarInstances(
            roofBarX,
            roofPlacements
        )
    );

    const door = new THREE.Group();
    door.position.z = 2.6;
    const doorPlacements = [];

    for(const offset of barOffsets)
    {
        doorPlacements.push({
            x: offset,
            y: 2,
            z: 0
        });
    }

    door.add(
        createPrisonBarInstances(
            barGeometry,
            doorPlacements
        )
    );

    const lock = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 0.65, 0.3),
        new THREE.MeshStandardMaterial({
            color: 0xc84444,
            emissive: 0x4a1111,
            metalness: 0.5
        })
    );

    lock.position.set(0, 1.4, 0.2);
    door.add(lock);
    group.add(door);
    group.position.set(x, 0, z);
    scene.add(group);
    terrainObstacles.push(group);

    const cell = {
        group,
        door,
        prisoner: null,
        prisonerAnimations: [],
        prisonerMixer: null,
        prisonerRunAction: null,
        freed: false,
        escaped: false,
        escapeStarted: false,
        escapePath: [],
        escapeWaypointIndex: 0
    };

    // Prison cell warning light

const warningLight =
    new THREE.Mesh(
        new THREE.SphereGeometry(0.3, 16, 16),

        new THREE.MeshStandardMaterial({
            color: 0xff3333,
            emissive: 0xff0000,
            emissiveIntensity: 2
        })
    );

warningLight.position.set(0, 4.3, 2.6);

group.add(warningLight);

cell.warningLight = warningLight;

    group.traverse((child) => {
        if(child.isMesh)
        {
            child.castShadow = true;
            child.receiveShadow = true;
        }
    });

    lock.userData.interactionType = "door";
    lock.userData.cell = cell;
    rayInteractionObjects.push(lock);

    prisonCells.push(cell);

    gltfLoader.load(
        "./models/alien.glb",

        function(gltf)
        {
            const prisoner = gltf.scene;

            prisoner.scale.setScalar(1.2);
            prisoner.position.set(0, 0, -0.7);

            prisoner.traverse((child) => {
                if(child.isMesh)
                {
                    child.castShadow = true;
                    child.receiveShadow = true;
                }
            });

            group.add(prisoner);
            cell.prisoner = prisoner;
            cell.prisonerAnimations = gltf.animations;

            if(cell.freed)
            {
                startPrisonerEscape(cell);
            }
        },
        undefined,
        function(error)
        {
            console.error(
                "Unable to load alien prisoner model:",
                error
            );
        }
    );
}

prisonKeyLocations.forEach((location) => {
    createPrisonKey(location.x, location.z);
});

prisonCellLocations.forEach((location) => {
    createPrisonCell(location.x, location.z);
});

// ---------------------------------------------------
// Astronaut Player
// ---------------------------------------------------

gltfLoader.load(
    "./models/astronaut.glb",

    function(gltf)
    {
        player =
            gltf.scene;

        player.scale.setScalar(
            2
        );

        let spawnPosition =
            new THREE.Vector3(0, 0, 124);

        let spawnFound = false;

        for(let radius = 0; radius <= 30 && !spawnFound; radius += 2)
        {
            for(let angle = 0; angle < Math.PI * 2; angle += Math.PI / 8)
            {
                const candidate =
                    new THREE.Vector3(
                        spawnPosition.x + Math.cos(angle) * radius,
                        0,
                        spawnPosition.z + Math.sin(angle) * radius
                    );

                playerBox.setFromCenterAndSize(
                    new THREE.Vector3(candidate.x, 1, candidate.z),
                    new THREE.Vector3(1.5, 2, 1.5)
                );

                let blocked = false;

                for(const obstacle of terrainObstacles)
                {
                    if(obstacleIntersectsPlayerBox(obstacle))
                    {
                        blocked = true;
                        break;
                    }
                }

                if(!blocked && playerBoxIntersectsCrater())
                {
                    blocked = true;
                }

                if(!blocked)
                {
                    spawnPosition = candidate;
                    spawnFound = true;
                    break;
                }
            }
        }

        player.position.copy(spawnPosition);

        player.rotation.y =
            Math.PI;

        if(!freeMapCameraEnabled)
        {
            controls.target.set(
                player.position.x,
                player.position.y + 2,
                player.position.z
            );
            camera.position.set(
                player.position.x,
                player.position.y + followCameraHeight,
                player.position.z + followCameraDistance
            );
        }

        player.traverse((child) => {
            if(child.isMesh)
            {
                child.castShadow = true;
                child.receiveShadow = true;
            }
        });

        scene.add(player);

        const idleAnimation =
            gltf.animations.find((animation) =>
                /(^|[|_])idle$/i.test(animation.name)
            ) || gltf.animations.find((animation) =>
                /idle/i.test(animation.name)
            );
        const walkAnimation =
            gltf.animations.find((animation) =>
                /walk/i.test(animation.name)
            );
        const runAnimation =
            gltf.animations.find((animation) =>
                /(^|[|_])run$/i.test(animation.name)
            );
        const shootAnimation =
            gltf.animations.find((animation) =>
                /shoot/i.test(animation.name)
            );
        const deathAnimation =
            gltf.animations.find((animation) =>
                /death/i.test(animation.name)
            );

        if(idleAnimation || walkAnimation || runAnimation ||
            shootAnimation || deathAnimation)
        {
            playerMixer =
                new THREE.AnimationMixer(player);

            if(idleAnimation)
            {
                playerIdleAction =
                    playerMixer.clipAction(idleAnimation);
                playerIdleAction.setLoop(
                    THREE.LoopRepeat,
                    Infinity
                );
            }

            if(walkAnimation || runAnimation)
            {
                playerWalkAction =
                    playerMixer.clipAction(
                        walkAnimation || runAnimation
                    );
                playerWalkAction.setLoop(
                    THREE.LoopRepeat,
                    Infinity
                );
            }

            if(runAnimation)
            {
                playerRunAction =
                    playerMixer.clipAction(runAnimation);
                playerRunAction.setLoop(
                    THREE.LoopRepeat,
                    Infinity
                );
            }

            if(shootAnimation)
            {
                playerShootAction =
                    playerMixer.clipAction(shootAnimation);
                playerShootAction.setLoop(
                    THREE.LoopOnce,
                    1
                );
                playerShootAction.clampWhenFinished = true;

                playerMixer.addEventListener("finished", (event) => {
                    if(event.action === playerShootAction)
                    {
                        playerIsShooting = false;
                    }
                });
            }

            if(deathAnimation)
            {
                playerDeathAction =
                    playerMixer.clipAction(deathAnimation);
                playerDeathAction.setLoop(
                    THREE.LoopOnce,
                    1
                );
                playerDeathAction.clampWhenFinished = true;
            }

            playerCurrentAction =
                playerIdleAction || playerWalkAction;
            playerCurrentAction?.play();
        }

        faceAlienTowardPlayer();
    }
);

// ---------------------------------------------------
// Spaceship
// ---------------------------------------------------

gltfLoader.load(
    "./models/spaceship.glb",

    function(gltf)
    {
        spaceship = gltf.scene;

        spaceship.position.set(
            0,
            -0.5,
            -28
        );

        spaceship.scale.setScalar(
            0.7
        );

        spaceship.userData.interactionType = "spaceship";
        rayInteractionObjects.push(spaceship);

        scene.add(spaceship);
    }
);

// ---------------------------------------------------
// Friendly Alien
// ---------------------------------------------------

gltfLoader.load(
    "./models/alien.glb",

    function(gltf)
    {
        alien = gltf.scene;

        alien.position.set(
            -3,
            0,
            121
        );

        alien.scale.setScalar(2);

        scene.add(alien);

        const idleAnimation =
            gltf.animations.find((animation) =>
                /idle/i.test(animation.name)
            ) || gltf.animations[0];

        if(idleAnimation)
        {
            alienMixer =
                new THREE.AnimationMixer(alien);

            alienMixer.clipAction(idleAnimation).play();
        }

        faceAlienTowardPlayer();
    }
);

function faceAlienTowardPlayer()
{
    if(alien && player)
    {
        alien.rotation.y =
            Math.atan2(
                player.position.x - alien.position.x,
                player.position.z - alien.position.z
            );
    }
}

function showCharacterMessage(event, lockOnRobot)
{
        const canvasBounds =
            renderer.domElement.getBoundingClientRect();
        const pointer =
            new THREE.Vector2(
                ((event.clientX - canvasBounds.left) /
                    canvasBounds.width) * 2 - 1,
                -((event.clientY - canvasBounds.top) /
                    canvasBounds.height) * 2 + 1
            );

        const prisoners =
            prisonCells
                .map((cell) => cell.prisoner)
                .filter(Boolean);
        const clickableCharacters =
            [...robots, ...prisoners];

        if(alien)
        {
            clickableCharacters.push(alien);
        }

        if(clickableCharacters.length === 0)
        {
            return;
        }

        camera.updateMatrixWorld();
        scene.updateMatrixWorld(true);
        raycaster.setFromCamera(pointer, camera);
        raycaster.far = camera.far;

        const hits =
            raycaster.intersectObjects(clickableCharacters, true);

        if(hits.length === 0)
        {
            return;
        }

        let target = hits[0].object;

        while(target &&
            !clickableCharacters.includes(target))
        {
            target = target.parent;
        }

        if(!target)
        {
            return;
        }

        let message = alienIntroMessage;

        if(target !== alien)
        {
            const robot = robots.find((candidate) =>
                candidate === target
            );

            if(robot)
            {
                message = robot.userData.isTowerGuard
                    ? "Tower guard robot: An armed sentinel watching over the prison."
                    : "Patrol robot: An alien guard searching the area.";

                if(lockOnRobot)
                {
                    const targetPosition =
                        robot.getWorldPosition(new THREE.Vector3());
                    targetPosition.y += robot.userData.isTowerGuard
                        ? 1
                        : 1.5;

                    if(player &&
                        !robot.userData.destroyed &&
                        targetPosition.distanceTo(player.position) <= 30)
                    {
                        lockedRobot = robot;
                        message += " Target locked. Your next laser shot will hit it.";
                    }
                    else
                    {
                        lockedRobot = null;
                        message += robot.userData.destroyed
                            ? " This robot is already offline."
                            : " Move closer to lock on.";
                    }
                }
            }
            else
            {
                if(lockOnRobot)
                {
                    lockedRobot = null;
                }

                const cell = prisonCells.find((candidate) =>
                    candidate.prisoner === target
                );

                if(cell)
                {
                    message = cell.freed
                        ? "Rescued miner: This prisoner has been freed and is escaping."
                        : "Prisoner: An alien miner trapped in a cell. Find a key and interact with the cell door to free them.";
                }
            }
        }

        alienDialogue.textContent = message;
        alienStartTime = Date.now();
        alienDialogue.style.display = "block";
}

renderer.domElement.addEventListener(
    "click",
    (event) => showCharacterMessage(event, false)
);

renderer.domElement.addEventListener(
    "contextmenu",
    (event) => {
        event.preventDefault();
        showCharacterMessage(event, true);
    }
);

function updatePlayerAnimation(isMoving, isRunning)
{
    if(gameOver || playerIsShooting)
    {
        return;
    }

    const nextAction =
        isMoving && isRunning && playerRunAction
            ? playerRunAction
            : isMoving && playerWalkAction
                ? playerWalkAction
                : playerIdleAction;

    if(!nextAction || nextAction === playerCurrentAction)
    {
        return;
    }

    if(playerCurrentAction)
    {
        playerCurrentAction.fadeOut(0.2);
    }

    nextAction.reset().fadeIn(0.2).play();
    playerCurrentAction = nextAction;
}

function playPlayerShootAnimation()
{
    if(!playerShootAction)
    {
        return;
    }

    playerIsShooting = true;

    if(playerCurrentAction &&
        playerCurrentAction !== playerShootAction)
    {
        playerCurrentAction.fadeOut(0.08);
    }

    playerShootAction.stop();
    playerShootAction.reset().fadeIn(0.05).play();
    playerCurrentAction = playerShootAction;
}

function playPlayerDeathAnimation()
{
    if(!playerDeathAction)
    {
        return;
    }

    playerIsShooting = false;

    if(playerCurrentAction &&
        playerCurrentAction !== playerDeathAction)
    {
        playerCurrentAction.fadeOut(0.1);
    }

    playerDeathAction.reset().fadeIn(0.1).play();
    playerCurrentAction = playerDeathAction;
}

// ---------------------------------------------------
// Robot Enemies
// ---------------------------------------------------

function createRobot(
    x,
    z,
    patrolCenter,
    patrolRadius,
    patrolPhase,
    isTowerGuard = false
)
{
    gltfLoader.load(
        isTowerGuard
            ? "./models/robot2.glb"
            : "./models/robot.glb",

        function(gltf)
        {
            const robot = gltf.scene;
            const towerTop = 8.1;

            robot.position.set(
                x,
                isTowerGuard ? towerTop : 0,
                z
            );

            robot.scale.setScalar(3);
            robot.userData.isTowerGuard = isTowerGuard;
            robot.userData.patrolCenter =
                patrolCenter.clone();
            robot.userData.patrolRadius =
                patrolRadius;
            robot.userData.patrolPhase =
                patrolPhase;
            robot.userData.nextShotTime = 0;
            robot.userData.nextRockShadowCheck = 0;
            robot.userData.rockInSearchlight = false;
            robot.userData.patrolStartTime =
                Date.now() * 0.001;
            robot.userData.lightDirection =
                new THREE.Vector3(0, 0, 1);
            robot.userData.searchlightAngle =
                isTowerGuard ? 0.62 : 0.48;

            const searchlight = new THREE.SpotLight(
                0xff5038,
                isTowerGuard ? 2400 : 1000,
                isTowerGuard ? 60 : detectionRange,
                robot.userData.searchlightAngle,
                isTowerGuard ? 0.4 : 0.55,
                1.5
            );

            searchlight.position.set(0, 1.2, 0);
            searchlight.target.position.set(
                x,
                0.5,
                z + 1
            );

            searchlight.castShadow = false;
            const shadowMapSize = 256;
            searchlight.shadow.mapSize.set(
                shadowMapSize,
                shadowMapSize
            );
            searchlight.shadow.camera.near = 0.5;
            searchlight.shadow.camera.far = searchlight.distance;
            searchlight.shadow.bias = -0.0001;
            searchlight.shadow.normalBias = 0.02;

            robot.add(searchlight);
            scene.add(searchlight.target);
            robot.userData.searchlight = searchlight;

            robot.traverse((child) => {
                if(child.isMesh)
                {
                    child.castShadow = true;
                    child.receiveShadow = true;
                }
            });

            scene.add(robot);

            robot.userData.interactionType = "robot";
            rayInteractionObjects.push(robot);
            robots.push(robot);

            const mixer =
                new THREE.AnimationMixer(robot);

            robot.userData.mixer = mixer;

            if(gltf.animations.length > 0)
            {
                const action =
                    mixer.clipAction(
                        gltf.animations[0]
                    );

                robotActions.push(action);
            }
            else
            {
                robotActions.push(null);
            }
        }
    );
}

function createAssemblyTower(x, z, hasGuard = false)
{
    const tower =
        new THREE.Group();

    const base =
        new THREE.Mesh(
            new THREE.CylinderGeometry(2.2, 2.8, 1.6, 8),
            new THREE.MeshStandardMaterial({
                color: 0x667080,
                roughness: 0.65,
                metalness: 0.7
            })
        );

        base.position.y = 0.8;

    const mast =
        new THREE.Mesh(
            new THREE.CylinderGeometry(0.55, 0.85, 7.2, 8),
            new THREE.MeshStandardMaterial({
                color: 0x929ca8,
                roughness: 0.45,
                metalness: 0.8
            })
        );

        mast.position.y = 4.8;

    for(const part of [base, mast])
    {
        part.castShadow = true;
        part.receiveShadow = true;
    }

    tower.add(base, mast);

    for(const legX of [-1.65, 1.65])
    {
        for(const legZ of [-1.65, 1.65])
        {
            const leg =
                new THREE.Mesh(
                    new THREE.BoxGeometry(0.32, 6.4, 0.32),
                    new THREE.MeshStandardMaterial({
                        color: 0x7f8995,
                        roughness: 0.55,
                        metalness: 0.75
                    })
                );

            leg.position.set(legX, 3.2, legZ);
            leg.castShadow = true;
            leg.receiveShadow = true;
            tower.add(leg);
        }
    }

    for(const railOffset of [-2.15, 2.15])
    {
        const railX =
            new THREE.Mesh(
                new THREE.BoxGeometry(4.3, 0.16, 0.16),
                base.material
            );

        railX.position.set(0, 7.75, railOffset);
        tower.add(railX);

        const railZ =
            new THREE.Mesh(
                new THREE.BoxGeometry(0.16, 0.16, 4.3),
                base.material
            );

        railZ.position.set(railOffset, 7.75, 0);
        tower.add(railZ);
    }

    if(hasGuard)
    {
        const platform =
            new THREE.Mesh(
                new THREE.CylinderGeometry(2.5, 2.8, 0.45, 8),
                new THREE.MeshStandardMaterial({
                    map: metalTexture,
                    color: 0x667080,
                    roughness: 0.65,
                    metalness: 0.7
                })
            );

        platform.position.y = 7.775;
        platform.castShadow = true;
        platform.receiveShadow = true;
        tower.add(platform);

        createRobot(
            x,
            z,
            new THREE.Vector3(x, 0, z),
            0,
            Math.atan2(-z, -x),
            true
        );
    }
    else
    {
        const beacon =
            new THREE.Mesh(
                new THREE.OctahedronGeometry(0.55),
                new THREE.MeshStandardMaterial({
                    color: 0x55ccff,
                    emissive: 0x227799,
                    emissiveIntensity: 1.2
                })
            );

        beacon.position.y = 8.1;
        beacon.castShadow = true;
        beacon.receiveShadow = true;
        tower.add(beacon);
    }

    tower.position.set(x, 0, z);
    scene.add(tower);
    terrainObstacles.push(tower);
}

for(let i = 0; i < 6; i++)
{
    createAssemblyTower(-60 + i * 24, -76);
}

cacheTerrainObstacleBounds();

prisonCellLocations.forEach((location) => {
    for(let patrolIndex = 0; patrolIndex < 3; patrolIndex++)
    {
        const patrolPhase =
            patrolIndex * Math.PI * 2 / 3;
        const patrolRadius =
            8 + patrolIndex * 3;

        createRobot(
            location.x + Math.cos(patrolPhase) * patrolRadius,
            location.z + Math.sin(patrolPhase) * patrolRadius,
            new THREE.Vector3(location.x, 0, location.z),
            patrolRadius,
            patrolPhase
        );
    }
});

prisonKeyLocations.forEach((location) => {
    for(let patrolIndex = 0; patrolIndex < 2; patrolIndex++)
    {
        const patrolPhase =
            patrolIndex * Math.PI;
        const patrolRadius =
            5 + patrolIndex * 3;

        createRobot(
            location.x + Math.cos(patrolPhase) * patrolRadius,
            location.z + Math.sin(patrolPhase) * patrolRadius,
            new THREE.Vector3(location.x, 0, location.z),
            patrolRadius,
            patrolPhase
        );
    }
});

// ---------------------------------------------------
// Lighting
// ---------------------------------------------------

const ambientLight =
    new THREE.AmbientLight(
        0xffffff,
        0.3
    );

scene.add(
    ambientLight
);

const directionalLight =
    new THREE.DirectionalLight(
        0xffffff,
        0.7
    );

directionalLight.castShadow =
    true;

directionalLight.target.position.set(0, 0, 0);
directionalLight.shadow.mapSize.set(1024, 1024);
directionalLight.shadow.camera.left = -150;
directionalLight.shadow.camera.right = 150;
directionalLight.shadow.camera.top = 150;
directionalLight.shadow.camera.bottom = -150;
directionalLight.shadow.camera.near = 0.5;
directionalLight.shadow.camera.far = 400;
directionalLight.shadow.bias = -0.0001;
directionalLight.shadow.normalBias = 0.02;
directionalLight.shadow.camera.updateProjectionMatrix();

scene.add(
    directionalLight
);
scene.add(directionalLight.target);

// ---------------------------------------------------
// Industrial Lighting
// ---------------------------------------------------

function createIndustrialLight(x, y, z, color)
{
    const light =
        new THREE.PointLight(
            color,
            100,
            25
        );

    light.position.set(x, y, z);

    scene.add(light);
}

createIndustrialLight(-25, 5, -55, 0x55ccff);
createIndustrialLight(25, 5, -55, 0x55ccff);
createIndustrialLight(-40, 5, 20, 0x55ccff);

createIndustrialLight(0, 5, -28, 0xffaa44);

const sunOrbitRadius = 180;
const sunOrbitHeight = 160;
const sunOrbitSpeed = 0.06;
let sunOrbitAngle = 0;

const sun =
    new THREE.Mesh(
        new THREE.SphereGeometry(14, 24, 16),
        new THREE.MeshBasicMaterial({
            map: craterTexture,
            color: 0xdce8ff,
            toneMapped: false
        })
    );

sun.castShadow = false;
scene.add(sun);

function updateSunOrbit(delta)
{
    sunOrbitAngle =
        (sunOrbitAngle + delta * sunOrbitSpeed) %
        (Math.PI * 2);

    directionalLight.position.set(
        Math.cos(sunOrbitAngle) * sunOrbitRadius,
        sunOrbitHeight,
        Math.sin(sunOrbitAngle) * sunOrbitRadius
    );

    sun.position.copy(directionalLight.position);
}

updateSunOrbit(0);

// ---------------------------------------------------
// Keyboard Controls
// ---------------------------------------------------

window.addEventListener(
    "keydown",
    (event) => {

        if(event.target instanceof HTMLInputElement &&
            event.target.type === "checkbox")
        {
            return;
        }

        if(event.target instanceof HTMLButtonElement &&
            (event.code === "Space" || event.key === "Enter"))
        {
            return;
        }

        if(event.key.toLowerCase() === "r" &&
        (gameOver || missionComplete))
        {
            window.location.reload();
            return;
        }

        keys[event.key.toLowerCase()] = true;

        if(event.key.toLowerCase() === "h" && !event.repeat)
        {
            setInstructionsVisible(!instructionsVisible);
        }

        audioUnlocked = true;
        updateBackgroundMusic();

        if(event.key.toLowerCase() === "e"
            && !event.repeat)
        {
            checkInteraction();
        }

        if((event.code === "KeyF" || event.code === "Space")
            && !event.repeat)
        {
            event.preventDefault();
            fireLaser();
        }
    }
);

window.addEventListener(
    "keyup",
    (event) => {
        keys[event.key.toLowerCase()] = false;
    }
);

// ---------------------------------------------------
// Raycasting Interaction
// ---------------------------------------------------

function getForwardRayHit(range, objects)
{
    if(!player)
    {
        return null;
    }

    player.updateMatrixWorld(true);

    const direction =
        new THREE.Vector3(0, 0, 1);

    direction.applyQuaternion(
        player.getWorldQuaternion(
            new THREE.Quaternion()
        )
    );

    const origin =
        new THREE.Vector3(
            player.position.x,
            1.5,
            player.position.z
        );

    raycaster.set(origin, direction);
    raycaster.far = range;

    const activeObjects =
    objects.filter((object) =>
        !object.userData.destroyed
    );

    const hits =
        raycaster.intersectObjects(
        activeObjects,
        true
    );

    return hits.length > 0 ? hits[0] : null;
}

function findRootInteractionObject(hitObject)
{
    let target = hitObject;

    while(target.parent && !target.userData.interactionType)
    {
        target = target.parent;
    }

    return target.userData.interactionType
        ? target
        : null;
}

function updateInteractionPrompt()
{
    if(gameOver || missionComplete)
    {
        interactionStatus.style.display = "none";
        return;
    }

    const hit =
        getForwardRayHit(8, rayInteractionObjects);

    if(!hit)
    {
        interactionStatus.style.display = "none";
        return;
    }

    const target =
        findRootInteractionObject(hit.object);

    if(!target)
    {
        interactionStatus.style.display = "none";
        return;
    }

    if(target.userData.interactionType === "door")
    {
        const cell = target.userData.cell;

        if(cell && !cell.freed)
        {
            interactionStatus.textContent =
                "E: unlock prison cell";
            interactionStatus.style.display = "block";
            return;
        }
    }

    if(target.userData.interactionType === "spaceship")
    {
        const ready =
            crystalsCollected === totalCrystals &&
            prisonersFreed === totalPrisoners;

        interactionStatus.textContent = ready
            ? "E: complete mission"
            : "Spaceship | recover crystals and free miners";
        interactionStatus.style.display = "block";
        return;
    }

    interactionStatus.style.display = "none";
}

// ---------------------------------------------------
// Spaceship Takeoff Animation
// ---------------------------------------------------

function startSpaceshipTakeoff()
{
    if(!spaceship || spaceshipTakeoff)
    {
        return;
    }

    spaceshipTakeoff = true;
    spaceshipLaunching = false;
    spaceshipEntryTime = 0;
    playerEntryStart.copy(player.position);
    playerEntryTarget.copy(spaceship.position);
    playerEntryTarget.y = player.position.y;
    playerEntryScale.copy(player.scale);
}

function beginSpaceshipLaunch()
{
    spaceshipLaunching = true;
    takeoffTime = 0;

    const startY = spaceship.position.y;

    const takeoffTrack =
        new THREE.NumberKeyframeTrack(
            ".position[y]",
            [0, 1, 2, 3, 4, 5, 6],
            [
                startY,
                startY + 1,
                startY + 4,
                startY + 12,
                startY + 30,
                startY + 75,
                startY + 200
            ]
        );

    const takeoffClip =
        new THREE.AnimationClip(
            "SpaceshipTakeoff",
            6,
            [takeoffTrack]
        );

    spaceshipMixer =
        new THREE.AnimationMixer(spaceship);

    const action =
        spaceshipMixer.clipAction(takeoffClip);

    action.setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true;

    action.play();

    // Glowing engine flame
    spaceshipEngine =
        new THREE.Mesh(
            new THREE.ConeGeometry(0.8, 4, 16),

            new THREE.MeshBasicMaterial({
                color: 0x55ccff,
                transparent: true,
                opacity: 0.9
            })
        );

    spaceshipEngine.rotation.x = Math.PI;

    scene.add(spaceshipEngine);

    // Engine light
    spaceshipEngineLight =
        new THREE.PointLight(
            0x55ccff,
            150,
            20
        );

    scene.add(spaceshipEngineLight);

    objectiveStatus.textContent =
        "All objectives complete! Spaceship launching...";
}

function updateSpaceshipTakeoff(delta)
{
    if(!spaceshipTakeoff)
    {
        return;
    }

    if(!spaceshipLaunching)
    {
        spaceshipEntryTime += delta;

        const progress =
            Math.min(spaceshipEntryTime / 1.5, 1);
        const easedProgress =
            progress * progress;

        player.position.lerpVectors(
            playerEntryStart,
            playerEntryTarget,
            easedProgress
        );
        player.scale.copy(playerEntryScale)
            .multiplyScalar(1 - easedProgress);

        if(progress >= 1)
        {
            player.visible = false;
            beginSpaceshipLaunch();
        }

        return;
    }

    takeoffTime += delta;

    if(spaceshipMixer)
    {
        spaceshipMixer.update(delta);
    }

    // Keep the engine flame underneath the ship
    spaceshipEngine.position.copy(
        spaceship.position
    );

    spaceshipEngine.position.y -= 2;

    // Flickering engine effect
    spaceshipEngine.scale.y =
        1 + Math.random() * 0.5;

    spaceshipEngine.material.opacity =
        0.7 + Math.random() * 0.3;

    spaceshipEngineLight.position.copy(
        spaceshipEngine.position
    );

    spaceshipEngineLight.intensity =
        100 + Math.random() * 100;

    // End the takeoff after six seconds
    if(takeoffTime >= 6)
    {
        spaceship.visible = false;

        scene.remove(spaceshipEngine);
        scene.remove(spaceshipEngineLight);

        spaceshipEngine.geometry.dispose();
        spaceshipEngine.material.dispose();

        spaceshipTakeoff = false;
        spaceshipLaunching = false;

        objectiveStatus.textContent =
            "MISSION COMPLETE! You escaped the planet " +
            "and rescued all " + totalPrisoners +
            " miners! Press R to restart.";

        objectiveStatus.style.background =
            "rgba(52, 180, 120, 0.92)";
    }
}

function checkInteraction()
{
    if(!player || missionComplete || gameOver)
    {
        return;
    }

    if(collectHealthPickup())
    {
        return;
    }

    const directHit =
        getForwardRayHit(8, rayInteractionObjects);

    if(directHit)
    {
        const directTarget =
            findRootInteractionObject(directHit.object);

        if(directTarget &&
            directTarget.userData.interactionType === "spaceship")
        {
            if(crystalsCollected === totalCrystals &&
            prisonersFreed === totalPrisoners)
            {
                missionComplete = true;

                interactionStatus.style.display = "none";

                startSpaceshipTakeoff();
            }
            else
            {
                objectiveStatus.textContent =
                    "Return when every crystal is recovered and every miner is freed!";
            }
            return;
        }

        if(directTarget &&
            directTarget.userData.interactionType === "door")
        {
            const nearbyCell = directTarget.userData.cell;

            if(nearbyCell && !nearbyCell.freed)
            {
                if(keysCollected === 0)
                {
                    objectiveStatus.textContent =
                        "Cell locked. Find a glowing key! | Keys " +
                        keysCollected + "/" + totalPrisonKeys +
                        " | E: interact";
                    return;
                }

                keysCollected--;
                prisonersFreed++;
                nearbyCell.freed = true;
                nearbyCell.door.position.x = 5;

                nearbyCell.warningLight.material.color.setHex(
                0x33ff66
                );

                nearbyCell.warningLight.material.emissive.setHex(
                0x00ff44
                );

                removeTerrainObstacle(nearbyCell.group);
                startPrisonerEscape(nearbyCell);

                updateObjectiveStatus();

                playPickupSound();
                return;
            }
        }

    }

    let nearbyKey = null;
    let nearestKeyDistance = 4.5;

    prisonKeys.forEach((key) => {
        const distance = Math.hypot(
            player.position.x - key.position.x,
            player.position.z - key.position.z
        );

        if(distance < nearestKeyDistance)
        {
            nearbyKey = key;
            nearestKeyDistance = distance;
        }
    });

    if(nearbyKey)
    {
        scene.remove(nearbyKey);
        prisonKeys.splice(prisonKeys.indexOf(nearbyKey), 1);
        keysCollected++;
        updateObjectiveStatus();

        playPickupSound();

        return;
    }

    let nearbyCell = null;
    let nearestCellDistance = 7;

    prisonCells.forEach((cell) => {
        if(cell.freed)
        {
            return;
        }

        const distance = Math.hypot(
            player.position.x - cell.group.position.x,
            player.position.z - cell.group.position.z
        );

        if(distance < nearestCellDistance)
        {
            nearbyCell = cell;
            nearestCellDistance = distance;
        }
    });

    if(nearbyCell)
    {
        if(keysCollected === 0)
        {
            objectiveStatus.textContent =
                "Cell locked. Find a glowing key! | Keys " +
                keysCollected + "/" + totalPrisonKeys +
                " | E: interact";
            return;
        }

        keysCollected--;
        prisonersFreed++;
        nearbyCell.freed = true;
        nearbyCell.door.position.x = 5;

        nearbyCell.warningLight.material.color.setHex(
        0x33ff66
        );

        nearbyCell.warningLight.material.emissive.setHex(
        0x00ff44
        );

        removeTerrainObstacle(nearbyCell.group);
        startPrisonerEscape(nearbyCell);

        updateObjectiveStatus();

        playPickupSound();

        return;
    }

    player.updateMatrixWorld(true);

    const direction =
        new THREE.Vector3(0, 0, 1);

    direction.applyQuaternion(
        player.getWorldQuaternion(
            new THREE.Quaternion()
        )
    );

    const origin =
        new THREE.Vector3(
            player.position.x,
            1.5,
            player.position.z
        );

    raycaster.set(
        origin,
        direction
    );

    raycaster.far = 7;

    const blueHits =
        raycaster.intersectObjects(
            bluePowerSources,
            false
        );

    let blueCrystal =
        blueHits.length > 0
            ? blueHits[0].object
            : null;

    if(!blueCrystal)
    {
        let nearestBlueDistance = 4;

        bluePowerSources.forEach((candidate) => {
            const toCrystal =
                candidate.position.clone().sub(origin);

            const forwardDistance =
                toCrystal.dot(direction);

            if(forwardDistance >= -1 && forwardDistance <= raycaster.far)
            {
                const closestPoint =
                    origin.clone().add(
                        direction.clone().multiplyScalar(forwardDistance)
                    );

                const rayDistance =
                    closestPoint.distanceTo(candidate.position);

                if(rayDistance < nearestBlueDistance)
                {
                    nearestBlueDistance = rayDistance;
                    blueCrystal = candidate;
                }
            }
        });
    }

    if(blueCrystal)
    {
        scene.remove(blueCrystal);

        bluePowerSources.splice(
            bluePowerSources.indexOf(blueCrystal),
            1
        );

        removeTerrainObstacle(blueCrystal);

        blueCharge =
            Math.min(blueChargeCapacity, blueCharge + 25);

        weaponStatus.textContent =
            "Blue crystal collected! Charge: " +
            blueCharge + "/" + blueChargeCapacity;
        weaponStatus.style.color = "#72ddff";

        playPickupSound();

        return;
    }

    const hits =
        raycaster.intersectObjects(
            collectibles,
            false
        );

    let crystal =
        hits.length > 0
            ? hits[0].object
            : null;

    // Use the ray itself for a forgiving pickup radius. This avoids
    // requiring the exact ray line to pass through the crystal mesh.
    if(!crystal)
    {
        let nearestRayDistance = 2.2;

        collectibles.forEach((candidate) => {
            const toCrystal =
                candidate.position.clone().sub(origin);

            const forwardDistance =
                toCrystal.dot(direction);

            if(forwardDistance >= -1 && forwardDistance <= raycaster.far)
            {
                const closestPoint =
                    origin.clone().add(
                        direction.clone().multiplyScalar(forwardDistance)
                    );

                const rayDistance =
                    closestPoint.distanceTo(candidate.position);

                if(rayDistance < nearestRayDistance)
                {
                    nearestRayDistance = rayDistance;
                    crystal = candidate;
                }
            }
        });
    }

    if(crystal)
    {

        scene.remove(crystal);

        collectibles.splice(
            collectibles.indexOf(crystal),
            1
        );

        crystalsCollected++;
        updateObjectiveStatus();

        playPickupSound();

    }
}

// ---------------------------------------------------
// Robot Explosion Effect
// ---------------------------------------------------

function createExplosion(position)
{
    if(explosions.length >= maxActiveExplosions)
    {
        const oldest = explosions.shift();
        scene.remove(oldest.points);
        oldest.geometry.dispose();
        oldest.material.dispose();
    }

    const particleCount = 18;
    const positions = new Float32Array(particleCount * 3);
    const velocities = [];

    for(let i = 0; i < particleCount; i++)
    {
        const offset = i * 3;
        positions[offset] = 0;
        positions[offset + 1] = 0;
        positions[offset + 2] = 0;

        velocities.push(
            new THREE.Vector3(
                (Math.random() - 0.5) * 8,
                2 + Math.random() * 5,
                (Math.random() - 0.5) * 8
            )
        );
    }

    const geometry =
        new THREE.BufferGeometry();

    geometry.setAttribute(
        "position",
        new THREE.BufferAttribute(positions, 3).setUsage(
            THREE.DynamicDrawUsage
        )
    );

    const material =
        new THREE.PointsMaterial({
            color: Math.random() < 0.5
                ? 0xff6600
                : 0xffdd00,
            size: 0.8,
            transparent: true,
            opacity: 1,
            depthWrite: false,
            sizeAttenuation: true
        });

    const points =
        new THREE.Points(geometry, material);

    points.position.copy(position);
    points.position.y += 1.5;
    scene.add(points);

    explosions.push({
        points,
        geometry,
        material,
        velocities,
        age: 0
    });
}

function updateExplosions(delta)
{
    for(let i = explosions.length - 1; i >= 0; i--)
    {
        const explosion = explosions[i];

        explosion.age += delta;

        const remaining =
            Math.max(0, 1 - explosion.age);

        const positionAttribute =
            explosion.geometry.attributes.position;

        for(let particleIndex = 0;
            particleIndex < explosion.velocities.length;
            particleIndex++)
        {
            const velocity =
                explosion.velocities[particleIndex];

            velocity.y -= 8 * delta;

            const offset = particleIndex * 3;

            positionAttribute.array[offset] +=
                velocity.x * delta;
            positionAttribute.array[offset + 1] +=
                velocity.y * delta;
            positionAttribute.array[offset + 2] +=
                velocity.z * delta;
        }

        positionAttribute.needsUpdate = true;
        explosion.material.opacity = remaining;
        explosion.material.size = 0.8 * (0.5 + remaining * 0.5);

        if(explosion.age >= 1)
        {
            scene.remove(explosion.points);
            explosion.geometry.dispose();
            explosion.material.dispose();
            explosions.splice(i, 1);
        }
    }
}

function fireLaser()
{
    if(gameOver || missionComplete)
    {
    return;
    }
    if(!player || blueCharge < 5)
    {
        weaponStatus.textContent =
            "Laser needs blue-crystal charge";
        weaponStatus.style.color = "#ff7788";
        return;
    }

    blueCharge -= 5;
    weaponStatus.style.color = "#72ddff";
    playPlayerShootAnimation();

    player.updateMatrixWorld(true);

    const direction =
        new THREE.Vector3(0, 0, 1);

    direction.applyQuaternion(
        player.getWorldQuaternion(
            new THREE.Quaternion()
        )
    );

    const origin =
        new THREE.Vector3(
            player.position.x,
            1.8,
            player.position.z
        );

    let lockedTargetPosition = null;

    if(lockedRobot?.userData.destroyed)
    {
        lockedRobot = null;
    }

    if(lockedRobot && !lockedRobot.userData.destroyed)
    {
        lockedTargetPosition =
            lockedRobot.getWorldPosition(new THREE.Vector3());
        lockedTargetPosition.y += lockedRobot.userData.isTowerGuard
            ? 1
            : 1.5;

        const toLockedTarget =
            lockedTargetPosition.clone().sub(origin);

        if(toLockedTarget.length() <= 30)
        {
            direction.copy(toLockedTarget.normalize());
        }
        else
        {
            lockedRobot = null;
            lockedTargetPosition = null;
        }
    }

    raycaster.set(origin, direction);
    raycaster.far = 30;

    const activeRobots =
    robots.filter((robot) =>
        !robot.userData.destroyed
    );

    const hits =
        raycaster.intersectObjects(
            activeRobots,
         true
     );

    let endPoint =
        origin.clone().add(
            direction.clone().multiplyScalar(30)
        );

    if(lockedTargetPosition)
    {
        endPoint.copy(lockedTargetPosition);
        const target = lockedRobot;

        createExplosion(target.position);

        target.userData.destroyed = true;
        target.userData.mixer.stopAllAction();
        target.userData.searchlight.intensity = 0;
        target.userData.searchlight.castShadow = false;
        target.traverse((child) => {
            if(child.isMesh)
            {
                child.visible = false;
            }
        });

        lockedRobot = null;
        weaponStatus.textContent =
            "Alien destroyed! Blue Charge: " +
            blueCharge + "/" + blueChargeCapacity;
    }
    else if(hits.length > 0)
    {
        const firstHit = hits[0];
        endPoint.copy(firstHit.point);

        let target = firstHit.object;

        while(target.parent && target.parent !== scene)
        {
            target = target.parent;
        }

        if(robots.includes(target) &&
        !target.userData.destroyed)
        {
            createExplosion(target.position);

            target.userData.destroyed = true;
            target.userData.mixer.stopAllAction();
            target.userData.searchlight.intensity = 0;
            target.userData.searchlight.castShadow = false;
            target.traverse((child) => {
                if(child.isMesh)
                {
                    child.visible = false;
                }
            });

                weaponStatus.textContent =
                    "Alien destroyed! Blue Charge: " +
                    blueCharge + "/" + blueChargeCapacity;
        }
    }

    const laserGeometry =
        new THREE.BufferGeometry().setFromPoints([
            origin,
            endPoint
        ]);

    const laserMaterial =
        new THREE.LineBasicMaterial({
            color: 0x66e6ff,
            linewidth: 3
        });

    const laser =
        new THREE.Line(
            laserGeometry,
            laserMaterial
        );

    scene.add(laser);

    window.setTimeout(() => {
        scene.remove(laser);
        laserGeometry.dispose();
        laserMaterial.dispose();
    }, 90);

    weaponStatus.textContent =
        "Laser: F / Space | Blue Charge: " +
        blueCharge + "/" + blueChargeCapacity;
}

// ---------------------------------------------------
// Collision Detection
// ---------------------------------------------------

function checkCollision()
{
    playerBox.setFromCenterAndSize(
        new THREE.Vector3(
            player.position.x,
            1,
            player.position.z
        ),
        new THREE.Vector3(
            1.5,
            2,
            1.5
        )
    );

    if(playerBoxIntersectsCrater())
    {
        return true;
    }

    // Rock and crystal collisions
    for(const obstacle of terrainObstacles)
    {
        if(obstacleIntersectsPlayerBox(obstacle))
        {
            return true;
        }
    }

    // Robot collisions
    for(const robot of robots)
    {
        if(robot.userData.destroyed)
    {
        continue;
    }
        obstacleBox.setFromCenterAndSize(
            new THREE.Vector3(
                robot.position.x,
                robot.position.y + 1,
                robot.position.z
            ),
            new THREE.Vector3(
                1.5,
                2,
                1.5
            )
        );

        if(playerBox.intersectsBox(obstacleBox))
        {
            return true;
        }
    }

    return false;
}

function playerBoxIntersectsCrater()
{
    for(const crater of craterFeatures)
    {
        const closestX =
            THREE.MathUtils.clamp(
                crater.x,
                playerBox.min.x,
                playerBox.max.x
            );
        const closestZ =
            THREE.MathUtils.clamp(
                crater.z,
                playerBox.min.z,
                playerBox.max.z
            );
        const offsetX = crater.x - closestX;
        const offsetZ = crater.z - closestZ;
        const craterEdgeRadius = crater.radius * 1.12;

        if(offsetX * offsetX + offsetZ * offsetZ <
            craterEdgeRadius * craterEdgeRadius)
        {
            return true;
        }
    }

    return false;
}

function obstacleIntersectsPlayerBox(obstacle)
{
    const cachedBounds =
        terrainObstacleCollisionBounds.get(obstacle);

    if(cachedBounds)
    {
        for(const bounds of cachedBounds)
        {
            if(playerBox.intersectsBox(bounds))
            {
                return true;
            }
        }

        return false;
    }

    let intersects = false;

    obstacle.traverse((child) => {
        if(!intersects && child.isMesh)
        {
            obstacleBox.setFromObject(child);
            intersects = playerBox.intersectsBox(obstacleBox);
        }
    });

    return intersects;
}

function cacheTerrainObstacleBounds()
{
    terrainObstacleBounds.clear();
    terrainObstacleCollisionBounds.clear();
    terrainRockColliders.clear();

    for(const obstacle of terrainObstacles)
    {
        const bounds = new THREE.Box3().setFromObject(obstacle);
        const collisionBounds = [];

        if(obstacle.isMesh)
        {
            collisionBounds.push(
                new THREE.Box3().setFromObject(obstacle)
            );
        }
        else
        {
            obstacle.traverse((child) => {
                if(child.isMesh)
                {
                    collisionBounds.push(
                        new THREE.Box3().setFromObject(child)
                    );
                }
            });
        }

        terrainObstacleCollisionBounds.set(
            obstacle,
            collisionBounds
        );

        if(obstacle.userData.robotCollisionShape === "rock")
        {
            obstacle.geometry.computeBoundingSphere();
            const rotation = new THREE.Matrix4()
                .makeRotationFromEuler(obstacle.rotation)
                .elements;
            const radius = obstacle.geometry.boundingSphere.radius;
            const scale = obstacle.scale;

            terrainRockColliders.set(obstacle, {
                centerX: obstacle.position.x,
                centerZ: obstacle.position.z,
                radiusX: radius * Math.hypot(
                    rotation[0] * scale.x,
                    rotation[4] * scale.y,
                    rotation[8] * scale.z
                ),
                radiusZ: radius * Math.hypot(
                    rotation[2] * scale.x,
                    rotation[6] * scale.y,
                    rotation[10] * scale.z
                ),
                minY: bounds.min.y,
                maxY: bounds.max.y
            });
        }
        else
        {
            terrainObstacleBounds.set(obstacle, bounds);
        }
    }
}

function removeTerrainObstacle(obstacle)
{
    const obstacleIndex = terrainObstacles.indexOf(obstacle);

    if(obstacleIndex !== -1)
    {
        terrainObstacles.splice(obstacleIndex, 1);
        terrainObstacleBounds.delete(obstacle);
        terrainObstacleCollisionBounds.delete(obstacle);
        terrainRockColliders.delete(obstacle);
    }
}

// ---------------------------------------------------
// Robot Patrol and Chase
// ---------------------------------------------------

function isRobotPositionBlocked(x, z, robot)
{
    if(prisonCells.some((cell) =>
        Math.abs(x - cell.group.position.x) < 3.5 &&
        Math.abs(z - cell.group.position.z) < 3.5
    ))
    {
        return true;
    }

    robotCollisionBox.setFromCenterAndSize(
        new THREE.Vector3(x, 1, z),
        new THREE.Vector3(1.5, 2, 1.5)
    );

    for(const bounds of terrainObstacleBounds.values())
    {
        if(robotCollisionBox.intersectsBox(bounds))
        {
            return true;
        }
    }

    for(const collider of terrainRockColliders.values())
    {
        if(robotCollisionBox.max.y < collider.minY ||
            robotCollisionBox.min.y > collider.maxY)
        {
            continue;
        }

        const radiusX = collider.radiusX + 0.7;
        const radiusZ = collider.radiusZ + 0.7;
        const dx = (x - collider.centerX) / radiusX;
        const dz = (z - collider.centerZ) / radiusZ;
        const nextMetric = dx * dx + dz * dz;

        if(nextMetric < 1)
        {
            const currentDx =
                (robot.position.x - collider.centerX) / radiusX;
            const currentDz =
                (robot.position.z - collider.centerZ) / radiusZ;
            const currentMetric =
                currentDx * currentDx + currentDz * currentDz;

            if(currentMetric >= 1 || nextMetric <= currentMetric)
            {
                return true;
            }
        }
    }

    return false;
}

function moveRobotSafely(robot, direction, distance)
{
    const nextX = robot.position.x + direction.x * distance;
    const nextZ = robot.position.z + direction.z * distance;

    if(!isRobotPositionBlocked(nextX, nextZ, robot))
    {
        robot.position.x = nextX;
        robot.position.z = nextZ;
        return;
    }

    if(!isRobotPositionBlocked(nextX, robot.position.z, robot))
    {
        robot.position.x = nextX;
    }

    if(!isRobotPositionBlocked(robot.position.x, nextZ, robot))
    {
        robot.position.z = nextZ;
    }
}

function collectHealthPickup()
{
    for(const crystal of healthPickups)
    {
        const distance =
            player.position.distanceTo(crystal.position);

        if(distance < 5)
        {
            if(playerHealth === maxHealth)
            {
                return false;
            }

            playerHealth =
                Math.min(
                    maxHealth,
                    playerHealth + healthRestore
                );

            healthText.textContent =
                "Health: " + playerHealth +
                "/" + maxHealth;

            healthBar.style.width =
                (playerHealth / maxHealth * 100) + "%";

            if(playerHealth > 60)
            {
                healthBar.style.background = "#39cc66";
            }
            else if(playerHealth > 30)
            {
                healthBar.style.background = "#e4bb39";
            }
            else
            {
                healthBar.style.background = "#e34b4b";
            }

            scene.remove(crystal);
            healthPickups.splice(
                healthPickups.indexOf(crystal),
                1
            );

            playPickupSound();

            return true;
        }
    }

    return false;
}

// ---------------------------------------------------
// Player Damage
// ---------------------------------------------------

function damagePlayer()
{
    if(gameOver || missionComplete)
    {
        return;
    }

    const currentTime = Date.now();

    if(currentTime - lastDamageTime < attackCooldown)
    {
        return;
    }

    lastDamageTime = currentTime;

    playerHealth =
        Math.max(0, playerHealth - robotDamage);

    damageOverlay.style.opacity = "1";

    window.setTimeout(() => {
        damageOverlay.style.opacity = "0";
    }, 200);

    healthText.textContent =
        "Health: " + playerHealth + "/" + maxHealth;

    healthBar.style.width =
        (playerHealth / maxHealth * 100) + "%";

    if(playerHealth <= 30)
    {
        healthBar.style.background = "#e34b4b";
    }
    else if(playerHealth <= 60)
    {
        healthBar.style.background = "#e4bb39";
    }

    if(playerHealth === 0)
    {
        gameOver = true;
        playPlayerDeathAnimation();

        objectiveStatus.textContent =
            "GAME OVER! You were defeated by the robots. Press R to restart.";

        objectiveStatus.style.background =
            "rgba(180, 30, 30, 0.95)";

        interactionStatus.style.display = "none";
    }
}

function fireTowerShot(robot)
{
    const searchlight = robot.userData.searchlight;
    const beamStart =
        searchlight.getWorldPosition(new THREE.Vector3());
    const beamEnd =
        player.position.clone();

    beamEnd.y += 1;

    const beamGeometry =
        new THREE.BufferGeometry().setFromPoints([
            beamStart,
            beamEnd
        ]);
    const beamMaterial =
        new THREE.LineBasicMaterial({
            color: 0xff3028,
            transparent: true,
            opacity: 0.95
        });
    const beam =
        new THREE.Line(beamGeometry, beamMaterial);

    scene.add(beam);
    window.setTimeout(() => {
        scene.remove(beam);
        beamGeometry.dispose();
        beamMaterial.dispose();
    }, 120);

    damagePlayer();
}

function searchlightHitsRock(searchlight)
{
    const lightOrigin =
        searchlight.getWorldPosition(new THREE.Vector3());
    const coneDirection =
        searchlight.target.getWorldPosition(new THREE.Vector3())
            .sub(lightOrigin)
            .normalize();

    for(const collider of terrainRockColliders.values())
    {
        const rockCenter =
            new THREE.Vector3(
                collider.centerX,
                (collider.minY + collider.maxY) / 2,
                collider.centerZ
            );
        const toRock = rockCenter.sub(lightOrigin);
        const distance = toRock.length();

        if(distance > searchlight.distance)
        {
            continue;
        }

        const rockRadius = Math.max(
            collider.radiusX,
            collider.radiusZ,
            (collider.maxY - collider.minY) / 2
        );

        if(distance <= rockRadius ||
            coneDirection.dot(toRock.normalize()) >=
                Math.cos(
                    searchlight.angle +
                    Math.asin(Math.min(rockRadius / distance, 1))
                ))
        {
            return true;
        }
    }

    return false;
}

function updateRobots()
{
    if(!player || gameOver || missionComplete)
    {
        return;
    }

    const shadowCandidates = [];

    robots.forEach((robot, index) => {

        if(robot.userData.destroyed)
        {
            return;
        }

        if(robot.userData.isTowerGuard)
        {
            const patrolDirection =
                robot.userData.lightDirection;

            patrolDirection.set(
                -robot.position.x,
                0,
                -robot.position.z
            );

            if(patrolDirection.lengthSq() > 0)
            {
                patrolDirection.normalize();
            }

            robot.lookAt(
                0,
                robot.position.y,
                0
            );

            robot.userData.searchlight.target.position.set(
                robot.position.x +
                    patrolDirection.x *
                    robot.userData.searchlight.distance,
                0.5,
                robot.position.z +
                    patrolDirection.z *
                    robot.userData.searchlight.distance
            );

            const searchlight =
                robot.userData.searchlight;
            const lightOrigin =
                searchlight.getWorldPosition(
                    new THREE.Vector3()
                );
            const coneDirection =
                searchlight.target.position.clone()
                    .sub(lightOrigin)
                    .normalize();
            const playerTarget =
                player.position.clone();

            playerTarget.y += 1;

            const toPlayer =
                playerTarget.sub(lightOrigin);
            const distanceToPlayer = toPlayer.length();
            const playerInSearchlight =
                distanceToPlayer <= searchlight.distance &&
                distanceToPlayer > 0 &&
                coneDirection.dot(toPlayer.normalize()) >=
                    Math.cos(searchlight.angle);

            const currentTime = Date.now();

            if(currentTime >= robot.userData.nextRockShadowCheck)
            {
                robot.userData.rockInSearchlight =
                    searchlightHitsRock(searchlight);
                robot.userData.nextRockShadowCheck =
                    currentTime + 500;
            }

            if(playerInSearchlight || robot.userData.rockInSearchlight)
            {
                shadowCandidates.push({
                    robot,
                    priority: playerInSearchlight
                        ? 10000 - distanceToPlayer
                        : 1000 - distanceToPlayer
                });
            }

            if(playerInSearchlight &&
                Date.now() >= robot.userData.nextShotTime)
            {
                robot.userData.nextShotTime =
                    Date.now() + 2000;
                fireTowerShot(robot);
            }

            return;
        }

        const distance =
            robot.position.distanceTo(
                player.position
            );
        const toPlayer = new THREE.Vector3(
            player.position.x - robot.position.x,
            0,
            player.position.z - robot.position.z
        );
        const playerInSearchlight =
            distance <= detectionRange &&
            toPlayer.lengthSq() > 0 &&
            toPlayer.normalize().dot(robot.userData.lightDirection) >=
                Math.cos(robot.userData.searchlightAngle);

        const action =
            robotActions[index];

        // Chase the player
        if(playerInSearchlight)
        {
            robot.lookAt(
                player.position.x,
                robot.position.y,
                player.position.z
            );

            const direction =
                new THREE.Vector3();

            direction.subVectors(
                player.position,
                robot.position
            );

            direction.y = 0;
            direction.normalize();
            robot.userData.lightDirection.copy(direction);

            if(distance > 2.5)
            {
                moveRobotSafely(robot, direction, robotSpeed);
            }

            // Start punching
            if(action && !action.isRunning())
            {
                action.play();
            }
            //Damage the player when close enough
            if(distance <= 3.5)
            {
                damagePlayer();
            }
        }

        // Patrol when the player is far away
        else
        {
            if(action && action.isRunning())
            {
                action.stop();
            }

            const time =
                Date.now() * 0.001 -
                robot.userData.patrolStartTime;
            const angle =
                time * 0.18 +
                robot.userData.patrolPhase;
            const center =
                robot.userData.patrolCenter;

            const patrolTarget =
                new THREE.Vector3(
                    center.x +
                        Math.cos(angle) *
                        robot.userData.patrolRadius,
                    robot.position.y,
                    center.z +
                        Math.sin(angle) *
                        robot.userData.patrolRadius
                );

            robot.lookAt(patrolTarget);

            const direction =
                patrolTarget.clone().sub(
                    robot.position
                );

            if(direction.length() > 0.1)
            {
                direction.normalize();
                robot.userData.lightDirection.copy(direction);

                moveRobotSafely(robot, direction, 0.05);
            }
        }

        const lightDirection = robot.userData.lightDirection;
        robot.userData.searchlight.target.position.set(
            robot.position.x + lightDirection.x * detectionRange,
            0.5,
            robot.position.z + lightDirection.z * detectionRange
        );

        const searchlight =
            robot.userData.searchlight;
        const currentTime = Date.now();

        if(currentTime >= robot.userData.nextRockShadowCheck)
        {
            robot.userData.rockInSearchlight =
                searchlightHitsRock(searchlight);
            robot.userData.nextRockShadowCheck =
                currentTime + 500;
        }

        if(playerInSearchlight || robot.userData.rockInSearchlight)
        {
            shadowCandidates.push({
                robot,
                priority: playerInSearchlight
                    ? 10000 - distance
                    : 100 - distance
            });
        }
    });

    shadowCandidates.sort(
        (a, b) => b.priority - a.priority
    );

    const shadowCastingRobots =
        new Set(
            shadowCandidates
                .slice(0, maxRobotShadowLights)
                .map(({ robot }) => robot)
        );

    for(const robot of robots)
    {
        const shouldCastShadow =
            !robot.userData.destroyed &&
            shadowCastingRobots.has(robot);

        if(robot.userData.searchlight.castShadow !== shouldCastShadow)
        {
            robot.userData.searchlight.castShadow = shouldCastShadow;

            if(shouldCastShadow)
            {
                robot.userData.searchlight.shadow.needsUpdate = true;
            }
        }
    }
}

function isPrisonerPathBlocked(x, z)
{
    prisonerPathBox.setFromCenterAndSize(
        prisonerPathCenter.set(x, 1, z),
        prisonerPathSize
    );

    for(const bounds of terrainObstacleBounds.values())
    {
        if(prisonerPathBox.intersectsBox(bounds))
        {
            return true;
        }
    }

    for(const collider of terrainRockColliders.values())
    {
        if(prisonerPathBox.max.y < collider.minY ||
            prisonerPathBox.min.y > collider.maxY)
        {
            continue;
        }

        const dx =
            (x - collider.centerX) / (collider.radiusX + 0.8);
        const dz =
            (z - collider.centerZ) / (collider.radiusZ + 0.8);

        if(dx * dx + dz * dz < 1)
        {
            return true;
        }
    }

    for(const crater of craterFeatures)
    {
        const closestX =
            THREE.MathUtils.clamp(
                crater.x,
                prisonerPathBox.min.x,
                prisonerPathBox.max.x
            );
        const closestZ =
            THREE.MathUtils.clamp(
                crater.z,
                prisonerPathBox.min.z,
                prisonerPathBox.max.z
            );
        const offsetX = crater.x - closestX;
        const offsetZ = crater.z - closestZ;
        const craterEdgeRadius = crater.radius * 1.12;

        if(offsetX * offsetX + offsetZ * offsetZ <
            craterEdgeRadius * craterEdgeRadius)
        {
            return true;
        }
    }

    return false;
}

function findPrisonerEscapePath(startX, startZ, goalX, goalZ)
{
    const gridMinimum = -120;
    const gridStep = 2;
    const gridSize = 121;
    const cellCount = gridSize * gridSize;
    const toGridCoordinate = (coordinate) =>
        THREE.MathUtils.clamp(
            Math.round((coordinate - gridMinimum) / gridStep),
            0,
            gridSize - 1
        );
    const startColumn = toGridCoordinate(startX);
    const startRow = toGridCoordinate(startZ);
    const goalColumn = toGridCoordinate(goalX);
    const goalRow = toGridCoordinate(goalZ);
    const startIndex = startRow * gridSize + startColumn;
    const goalIndex = goalRow * gridSize + goalColumn;
    const parent = new Int32Array(cellCount);
    const visited = new Uint8Array(cellCount);
    const queue = new Int32Array(cellCount);
    const directions = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1]
    ];

    parent.fill(-1);
    visited[startIndex] = 1;
    queue[0] = startIndex;

    let queueStart = 0;
    let queueEnd = 1;

    while(queueStart < queueEnd && !visited[goalIndex])
    {
        const currentIndex = queue[queueStart++];
        const column = currentIndex % gridSize;
        const row = Math.floor(currentIndex / gridSize);

        for(const [columnOffset, rowOffset] of directions)
        {
            const nextColumn = column + columnOffset;
            const nextRow = row + rowOffset;

            if(nextColumn < 0 ||
                nextColumn >= gridSize ||
                nextRow < 0 ||
                nextRow >= gridSize)
            {
                continue;
            }

            const nextIndex = nextRow * gridSize + nextColumn;

            if(visited[nextIndex])
            {
                continue;
            }

            const x = gridMinimum + nextColumn * gridStep;
            const z = gridMinimum + nextRow * gridStep;

            if(isPrisonerPathBlocked(x, z))
            {
                continue;
            }

            visited[nextIndex] = 1;
            parent[nextIndex] = currentIndex;
            queue[queueEnd++] = nextIndex;
        }
    }

    if(!visited[goalIndex])
    {
        return null;
    }

    const path = [];

    for(let index = goalIndex; index !== startIndex; index = parent[index])
    {
        const column = index % gridSize;
        const row = Math.floor(index / gridSize);

        path.push(new THREE.Vector3(
            gridMinimum + column * gridStep,
            0,
            gridMinimum + row * gridStep
        ));
    }

    path.reverse();
    return path;
}

function startPrisonerEscape(cell)
{
    if(!cell.freed ||
        !cell.prisoner ||
        cell.escapeStarted)
    {
        return;
    }

    const startX = cell.group.position.x;
    const startZ = cell.group.position.z + 4.5;
    const cellIndex = prisonCells.indexOf(cell);
    const exitX =
        (cellIndex - (totalPrisoners - 1) / 2) * 4;
    const path =
        findPrisonerEscapePath(startX, startZ, exitX, 116);

    if(!path)
    {
        console.error(
            "Unable to find a clear route from the freed cell to the prison entrance."
        );
        return;
    }

    cell.group.remove(cell.prisoner);
    scene.add(cell.prisoner);
    cell.prisoner.position.set(startX, 0, startZ);
    cell.escapePath = path;
    cell.escapeWaypointIndex = 0;
    cell.escapeStarted = true;

    const runAnimation =
        cell.prisonerAnimations.find((animation) =>
            /run/i.test(animation.name)
        );

    if(runAnimation)
    {
        cell.prisonerMixer =
            new THREE.AnimationMixer(cell.prisoner);
        cell.prisonerRunAction =
            cell.prisonerMixer.clipAction(runAnimation);
        cell.prisonerRunAction.setLoop(THREE.LoopRepeat, Infinity);
        cell.prisonerRunAction.play();
    }
}

function updatePrisoners(delta)
{
    prisonKeys.forEach((key) => {
        key.rotation.y += delta;
        key.position.y =
            1.3 + Math.sin(Date.now() * 0.003) * 0.2;
    });

    prisonCells.forEach((cell) => {
        if(!cell.prisoner)
        {
            return;
        }

        if(cell.prisonerMixer)
        {
            const position = cell.prisoner.position.clone();
            cell.prisonerMixer.update(delta);
            cell.prisoner.position.copy(position);
        }

        if(!cell.freed ||
            !cell.escapeStarted ||
            cell.escaped)
        {
            return;
        }

        let movementRemaining = delta * 8;

        while(movementRemaining > 0 &&
            cell.escapeWaypointIndex < cell.escapePath.length)
        {
            const waypoint =
                cell.escapePath[cell.escapeWaypointIndex];
            const direction =
                waypoint.clone().sub(cell.prisoner.position);

            direction.y = 0;
            const distance = direction.length();

            if(distance < 0.001)
            {
                cell.escapeWaypointIndex++;
                continue;
            }

            direction.normalize();
            cell.prisoner.rotation.y =
                Math.atan2(direction.x, direction.z);

            const step = Math.min(movementRemaining, distance);
            cell.prisoner.position.addScaledVector(direction, step);
            movementRemaining -= step;

            if(step === distance)
            {
                cell.escapeWaypointIndex++;
            }
        }

        if(cell.escapeWaypointIndex >= cell.escapePath.length)
        {
            cell.escaped = true;

            if(cell.prisonerRunAction)
            {
                cell.prisonerRunAction.stop();

                const idleAnimation =
                    cell.prisonerAnimations.find((animation) =>
                        /idle/i.test(animation.name)
                    );

                if(idleAnimation)
                {
                    cell.prisonerRunAction =
                        cell.prisonerMixer.clipAction(idleAnimation);
                    cell.prisonerRunAction.play();
                }
            }
        }
    });
}

// ---------------------------------------------------
// Animation Loop
// ---------------------------------------------------

function animate()
{
    requestAnimationFrame(
        animate
    );

    const delta = clock.getDelta();
    updateSpaceshipTakeoff(delta);
    updateExplosions(delta);
    updateSunOrbit(delta);
    updatePrisoners(delta);

    if(alienMixer)
    {
        alienMixer.update(delta);
    }

    if(playerMixer)
    {
        playerMixer.update(delta);
    }

    faceAlienTowardPlayer();

robots.forEach((robot) => {
    if(!robot.userData.destroyed)
    {
        robot.userData.mixer.update(delta);
    }
});

if(alien)
{
    if(alienStartTime &&
        (Date.now() - alienStartTime) / 1000 > 12)
    {
        alienDialogue.style.display = "none";
        alienStartTime = null;
    }
}

// Player movement
if(player && !gameOver && !missionComplete)
{
    const oldPosition =
        player.position.clone();

    const movement =
        new THREE.Vector3();

    const forward =
        controls.target.clone().sub(camera.position);

    forward.y = 0;

    if(forward.lengthSq() > 0)
    {
        forward.normalize();

        const right =
            new THREE.Vector3(-forward.z, 0, forward.x);

        if(keys["w"])
        {
            movement.add(forward);
        }

        if(keys["s"])
        {
            movement.sub(forward);
        }

        if(keys["a"])
        {
            movement.sub(right);
        }

        if(keys["d"])
        {
            movement.add(right);
        }

        if(movement.lengthSq() > 0)
        {
            movement.normalize();

            const movementSpeed =
                keys["shift"] ? playerRunSpeed : playerSpeed;

            player.position.x += movement.x * movementSpeed;
            player.position.z += movement.z * movementSpeed;
            player.rotation.y =
                Math.atan2(movement.x, movement.z);
        }
    }

    // Map boundaries
    player.position.x =
        THREE.MathUtils.clamp(
            player.position.x,
            -138,
            138
        );

    player.position.z =
        THREE.MathUtils.clamp(
            player.position.z,
            -138,
            138
        );

    const attemptedMove =
        player.position.distanceToSquared(oldPosition) > 0.0001;

    // Prevent movement through obstacles
    if(attemptedMove && checkCollision())
    {
        player.position.copy(oldPosition);
    }

    const playerMoved =
        player.position.distanceToSquared(oldPosition) > 0.0001;

    updatePlayerAnimation(
        playerMoved,
        playerMoved && keys["shift"]
    );
}
    updateRobots();
    updateInteractionPrompt();

if(player)
{
        weaponStatus.textContent =
            "Laser: F / Space | Blue Charge: " +
            blueCharge + "/" + blueChargeCapacity;
    }

    // Animate collectible crystals

    collectibles.forEach((crystal) => {

    crystal.rotation.y += 0.02;

    crystal.position.y =
        1.5 + Math.sin(Date.now() * 0.003) * 0.3;
});

    healthPickups.forEach((crystal) => {

        crystal.rotation.y += 0.02;

        crystal.position.y =
            1.5 + Math.sin(Date.now() * 0.003) * 0.3;
    });

    bluePowerSources.forEach((crystal) => {

        crystal.rotation.y += 0.02;

        crystal.position.y =
            1.5 + Math.sin(
                Date.now() * 0.003 + crystal.userData.floatPhase
            ) * 0.3;
    });

    if(player && !freeMapCameraEnabled)
    {
        const playerTarget =
            new THREE.Vector3(
                player.position.x,
                player.position.y + 2,
                player.position.z
            );

        const cameraMovement =
            playerTarget.clone().sub(controls.target);

        camera.position.add(cameraMovement);
        controls.target.copy(playerTarget);
    }

    controls.update();

    renderer.render(
        scene,
        camera
    );
}

animate();


// ---------------------------------------------------
// Resize
// ---------------------------------------------------

window.addEventListener(
    "resize",
    () => {

        camera.aspect =
            window.innerWidth /
            window.innerHeight;

        camera.updateProjectionMatrix();

        renderer.setSize(
            window.innerWidth,
            window.innerHeight
        );
    }
);