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
let alienStartTime;
const robots = [];
const robotMixers = [];
const robotActions = [];
const explosions = [];
const maxActiveExplosions = 4;

const detectionRange = 24;
const robotSpeed = 0.08;

const clock = new THREE.Clock();

const playerBox = new THREE.Box3();
const obstacleBox = new THREE.Box3();

const raycaster = new THREE.Raycaster();
const rayInteractionObjects = [];

const collectibles = [];
const healthPickups = [];
const healthRestore = 25;
const bluePowerSources = [];
const prisonKeys = [];
const prisonCells = [];
const prisonCellLocations = [
    { x: -56, z: -48 },
    { x: 56, z: -44 },
    { x: 6, z: 64 }
];

let blueCharge = 20;
let blueChargeCapacity = 100;
let lastBlueRecharge = 0;

let crystalsCollected = 0;
const totalCrystals = 5;
let keysCollected = 0;
const totalPrisonKeys = 3;
let prisonersFreed = 0;
const totalPrisoners = 3;

let missionComplete = false;
let playerHealth = 100;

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
    58,
    9,
    68
);

// ---------------------------------------------------
// Audio
// ---------------------------------------------------

const listener = new THREE.AudioListener();

camera.add(listener);

const audioLoader = new THREE.AudioLoader();

const backgroundMusic = new THREE.Audio(listener);
const collectSound = new THREE.Audio(listener);

audioLoader.load(
    "./audio/background.mp3",

    function(buffer)
    {
        backgroundMusic.setBuffer(buffer);
        backgroundMusic.setLoop(true);
        backgroundMusic.setVolume(0.3);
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
    THREE.PCFSoftShadowMap;

document.body.appendChild(
    renderer.domElement
);

// ---------------------------------------------------
// Alien Dialogue
// ---------------------------------------------------

const alienDialogue =
    document.createElement("div");

alienDialogue.textContent =
    "Alien: The robots forced us to mine these crystals. " +
    "Find the prison keys, free the three miners, collect " +
    "the energy crystals, and get back to your ship!";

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

let player;
const keys = {};
const playerSpeed = 0.15;

const objectiveStatus =
    document.createElement("div");

objectiveStatus.textContent =
    "Crystals 0/5 | Keys 0/3 | Miners freed 0/3 | E: interact";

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
        keysCollected + "/3 | Miners freed " +
        prisonersFreed + "/3 | E: interact";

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

const ground =
    new THREE.Mesh(
        new THREE.PlaneGeometry(
            280,
            280
        ),

        new THREE.MeshStandardMaterial({
            color: 0x555566,
            roughness: 0.9
        })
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
        color: 0x3d3d4f,
        roughness: 1
    });

const terrainObstacles = [];

// Craters
const craterMaterial =
    new THREE.MeshStandardMaterial({
        color: 0x2b2b38,
        roughness: 1
    });

const crater1 =
    new THREE.Mesh(
        new THREE.TorusGeometry(
            2,
            0.35,
            12,
            32
        ),
        craterMaterial
    );

crater1.rotation.x =
    Math.PI / 2;

crater1.position.set(
    10,
    0.08,
    12
);

scene.add(
    crater1
);


const crater2 =
    new THREE.Mesh(
        new THREE.TorusGeometry(
            1.4,
            0.25,
            12,
            32
        ),
        craterMaterial
    );

crater2.rotation.x =
    Math.PI / 2;

crater2.position.set(
    -14,
    0.08,
    10
);

scene.add(
    crater2
);


// Alien crystal formations
const crystalMaterial =
    new THREE.MeshStandardMaterial({
        color: 0x55ccff,
        emissive: 0x113344,
        roughness: 0.4
    });

const crystal1 =
    new THREE.Mesh(
        new THREE.OctahedronGeometry(
            0.8
        ),
        crystalMaterial
    );

crystal1.position.set(
    -6,
    1,
    6
);

crystal1.scale.set(
    0.7,
    2,
    0.7
);

terrainObstacles.push(crystal1);
bluePowerSources.push(crystal1);
scene.add(
    crystal1
);


const crystal2 =
    new THREE.Mesh(
        new THREE.OctahedronGeometry(
            0.7
        ),
        crystalMaterial
    );

crystal2.position.set(
    6,
    0.9,
    -10
);

crystal2.scale.set(
    0.6,
    1.8,
    0.6
);

terrainObstacles.push(crystal2);
bluePowerSources.push(crystal2);
scene.add(
    crystal2
);

// ---------------------------------------------------
// Procedural Alien Terrain
// ---------------------------------------------------

let terrainSeed = 444;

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
        const x = Math.cos(angle) * radius;
        const z = Math.sin(angle) * radius;

        if(isPrisonYard(x, z))
        {
            i--;
            continue;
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

        const crystal = new THREE.Mesh(
            new THREE.OctahedronGeometry(
                0.45 + randomTerrain() * 0.35
            ),
            crystalMaterial
        );

        crystal.position.set(
            x,
            height * 0.45,
            z
        );

        crystal.scale.set(
            0.55 + randomTerrain() * 0.5,
            height,
            0.55 + randomTerrain() * 0.5
        );

        crystal.rotation.y = randomTerrain() * Math.PI;
        terrainObstacles.push(crystal);
        bluePowerSources.push(crystal);
        scene.add(crystal);
    }
}

function createDistantCraters(count)
{
    for(let i = 0; i < count; i++)
    {
        const angle = randomTerrain() * Math.PI * 2;
        const radius = 68 + randomTerrain() * 37;
        const size = 2 + randomTerrain() * 4;
        const crater = new THREE.Mesh(
            new THREE.TorusGeometry(
                size,
                0.18 + randomTerrain() * 0.32,
                10,
                32
            ),
            craterMaterial
        );

        crater.rotation.x = Math.PI / 2;
        crater.rotation.z = randomTerrain() * 0.2;
        crater.position.set(
            Math.cos(angle) * radius,
            0.06,
            Math.sin(angle) * radius
        );
        scene.add(crater);
    }
}

function createPrisonPerimeter()
{
    const wallMaterial = new THREE.MeshStandardMaterial({
        color: 0x697681,
        roughness: 0.48,
        metalness: 0.82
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
createPrisonPerimeter();
createStarField();

// ---------------------------------------------------
// Background Planet
// ---------------------------------------------------

const planet =
    new THREE.Mesh(
        new THREE.SphereGeometry(45, 48, 48),

        new THREE.MeshStandardMaterial({
            color: 0x8974bd,
            emissive: 0x302040,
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

const moon =
    new THREE.Mesh(
        new THREE.SphereGeometry(18, 32, 32),

        new THREE.MeshStandardMaterial({
            color: 0xaaaabb,
            emissive: 0x222233,
            roughness: 1
        })
    );

moon.position.set(
    130,
    65,
    -240
);

scene.add(moon);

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
        color: 0x778391,
        metalness: 0.8,
        roughness: 0.45
    });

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

    for(let offset = -2; offset <= 2; offset += 0.8)
    {
        const backBar = new THREE.Mesh(
            barGeometry,
            cellMaterial
        );

        backBar.position.set(offset, 2, -2.6);
        group.add(backBar);

        for(const side of [-1, 1])
        {
            const sideBar = new THREE.Mesh(
                barGeometry,
                cellMaterial
            );

            sideBar.position.set(
                side * 2.6,
                2,
                offset
            );

            group.add(sideBar);
        }
    }

    const roofBarX = new THREE.BoxGeometry(5.2, 0.16, 0.16);
    const roofBarZ = new THREE.BoxGeometry(0.16, 0.16, 5.2);

    for(let offset = -2; offset <= 2; offset += 0.8)
    {
        const crossbar = new THREE.Mesh(roofBarX, cellMaterial);
        crossbar.position.set(0, 3.9, offset);
        group.add(crossbar);

        const lengthwiseBar = new THREE.Mesh(roofBarZ, cellMaterial);
        lengthwiseBar.position.set(offset, 3.9, 0);
        group.add(lengthwiseBar);
    }

    const door = new THREE.Group();
    door.position.z = 2.6;

    for(let offset = -2; offset <= 2; offset += 0.8)
    {
        const doorBar = new THREE.Mesh(
            barGeometry,
            cellMaterial
        );

        doorBar.position.set(offset, 2, 0);
        door.add(doorBar);
    }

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
        freed: false,
        escaped: false
    };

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
            group.add(prisoner);
            cell.prisoner = prisoner;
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

createPrisonKey(45, 55);
createPrisonKey(-50, 45);
createPrisonKey(54, -8);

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

        controls.target.copy(player.position);
        camera.position.set(
            player.position.x,
            9,
            player.position.z + 10
        );

        player.traverse((child) => {
            if(child.isMesh)
            {
                child.castShadow = true;
                child.receiveShadow = true;
            }
        });

        scene.add(player);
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
            0.5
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
            124
        );

        alien.scale.setScalar(2);

        alien.rotation.y =
            -Math.PI / 2;

        scene.add(alien);

        alienStartTime = Date.now();

        alienDialogue.style.display = "block";
    }
);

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
        "./models/robot.glb",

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
            robot.userData.patrolStartTime =
                Date.now() * 0.001;
            robot.userData.lightDirection =
                new THREE.Vector3(0, 0, 1);
            robot.userData.searchlightAngle =
                isTowerGuard ? 0.62 : 0.48;

            const searchlight = new THREE.SpotLight(
                0xff5038,
                isTowerGuard ? 1600 : 200,
                isTowerGuard ? 180 : detectionRange,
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

            searchlight.castShadow = true;
            const shadowMapSize = isTowerGuard ? 512 : 256;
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

            robotMixers.push(mixer);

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

// ---------------------------------------------------
// Lighting
// ---------------------------------------------------

const ambientLight =
    new THREE.AmbientLight(
        0xffffff,
        0.5
    );

scene.add(
    ambientLight
);

const directionalLight =
    new THREE.DirectionalLight(
        0xffffff,
        2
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

const sunOrbitRadius = 180;
const sunOrbitHeight = 160;
const sunOrbitSpeed = 0.06;
let sunOrbitAngle = 0;

const sun =
    new THREE.Mesh(
        new THREE.SphereGeometry(8, 24, 16),
        new THREE.MeshBasicMaterial({
            color: 0xffe8a3,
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

        if(event.key.toLowerCase() === "r" &&
        (gameOver || missionComplete))
        {
            window.location.reload();
            return;
        }

        keys[event.key.toLowerCase()] = true;

        if(backgroundMusic.buffer &&
    !backgroundMusic.isPlaying)
    {
    backgroundMusic.play();
    }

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

    if(target.userData.interactionType === "robot")
    {
        const status = target.userData.destroyed
            ? "Robot offline"
            : "Alien guard | F: fire laser";

        interactionStatus.textContent = status;
        interactionStatus.style.display = "block";
        return;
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
    }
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
            "and rescued all three miners! Press R to restart.";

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
                        keysCollected + "/3 | E: interact";
                    return;
                }

                keysCollected--;
                prisonersFreed++;
                nearbyCell.freed = true;
                nearbyCell.door.position.x = 5;

                const cellObstacleIndex =
                    terrainObstacles.indexOf(nearbyCell.group);

                if(cellObstacleIndex !== -1)
                {
                    terrainObstacles.splice(cellObstacleIndex, 1);
                }

                updateObjectiveStatus();

                if(collectSound.buffer)
                {
                    if(collectSound.isPlaying)
                    {
                        collectSound.stop();
                    }
                    collectSound.play();
                }
                return;
            }
        }

        if(directTarget &&
            directTarget.userData.interactionType === "robot")
        {
            interactionStatus.textContent =
                directTarget.userData.destroyed
                    ? "This robot is offline."
                    : "Alien guard detected. F or Space fires the laser.";
            interactionStatus.style.display = "block";
            return;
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

        if(collectSound.buffer)
        {
            if(collectSound.isPlaying)
            {
                collectSound.stop();
            }

            collectSound.play();
        }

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
                keysCollected + "/3 | E: interact";
            return;
        }

        keysCollected--;
        prisonersFreed++;
        nearbyCell.freed = true;
        nearbyCell.door.position.x = 5;

        const cellObstacleIndex =
            terrainObstacles.indexOf(nearbyCell.group);

        if(cellObstacleIndex !== -1)
        {
            terrainObstacles.splice(cellObstacleIndex, 1);
        }

        updateObjectiveStatus();

        if(collectSound.buffer)
        {
            if(collectSound.isPlaying)
            {
                collectSound.stop();
            }

            collectSound.play();
        }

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

        const obstacleIndex =
            terrainObstacles.indexOf(blueCrystal);

        if(obstacleIndex !== -1)
        {
            terrainObstacles.splice(obstacleIndex, 1);
        }

        blueCharge =
            Math.min(blueChargeCapacity, blueCharge + 25);

        weaponStatus.textContent =
            "Blue crystal collected! Charge: " +
            blueCharge + "/" + blueChargeCapacity;
        weaponStatus.style.color = "#72ddff";

        if(collectSound.buffer)
        {
            if(collectSound.isPlaying)
            {
                collectSound.stop();
            }

            collectSound.play();
        }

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

        if(collectSound.buffer)
        {
            if(collectSound.isPlaying)
        {
        collectSound.stop();
    }

    collectSound.play();
    }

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

    if(hits.length > 0)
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

            target.visible = false;
            target.userData.destroyed = true;

            target.userData.searchlight.visible = false;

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

    const laser =
        new THREE.Line(
            laserGeometry,
            new THREE.LineBasicMaterial({
                color: 0x66e6ff,
                linewidth: 3
            })
        );

    scene.add(laser);

    window.setTimeout(() => {
        scene.remove(laser);
        laserGeometry.dispose();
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

function obstacleIntersectsPlayerBox(obstacle)
{
    if(obstacle.isMesh)
    {
        obstacleBox.setFromObject(obstacle);
        return playerBox.intersectsBox(obstacleBox);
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

// ---------------------------------------------------
// Robot Patrol and Chase
// ---------------------------------------------------

function isRobotPositionBlocked(x, z)
{
    return prisonCells.some((cell) =>
        Math.abs(x - cell.group.position.x) < 3.5 &&
        Math.abs(z - cell.group.position.z) < 3.5
    );
}

function moveRobotSafely(robot, direction, distance)
{
    const nextX = robot.position.x + direction.x * distance;
    const nextZ = robot.position.z + direction.z * distance;

    if(!isRobotPositionBlocked(nextX, nextZ))
    {
        robot.position.x = nextX;
        robot.position.z = nextZ;
        return;
    }

    if(!isRobotPositionBlocked(nextX, robot.position.z))
    {
        robot.position.x = nextX;
    }

    if(!isRobotPositionBlocked(robot.position.x, nextZ))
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

            if(collectSound.buffer)
            {
                if(collectSound.isPlaying)
                {
                    collectSound.stop();
                }

                collectSound.play();
            }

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

        objectiveStatus.textContent =
            "GAME OVER! You were defeated by the robots. Press R to restart.";

        objectiveStatus.style.background =
            "rgba(180, 30, 30, 0.95)";

        interactionStatus.style.display = "none";
    }
}

function updateRobots()
{
    if(!player || gameOver || missionComplete)
    {
        return;
    }

    robots.forEach((robot, index) => {

        if(robot.userData.destroyed)
        {
            robot.userData.searchlight.visible = false;
            return;
        }

        if(robot.userData.isTowerGuard)
        {
            const lightDirection =
                robot.userData.lightDirection;

            lightDirection.set(
                -robot.position.x,
                0,
                -robot.position.z
            );

            if(lightDirection.lengthSq() > 0)
            {
                lightDirection.normalize();
            }

            robot.lookAt(
                0,
                robot.position.y,
                0
            );

            robot.userData.searchlight.target.position.set(
                robot.position.x +
                    lightDirection.x *
                    robot.userData.searchlight.distance,
                0.5,
                robot.position.z +
                    lightDirection.z *
                    robot.userData.searchlight.distance
            );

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
    });
}

function updatePrisoners(delta)
{
    prisonKeys.forEach((key) => {
        key.rotation.y += delta;
        key.position.y =
            1.3 + Math.sin(Date.now() * 0.003) * 0.2;
    });

    prisonCells.forEach((cell) => {
        if(!cell.freed || !cell.prisoner || cell.escaped)
        {
            return;
        }

        cell.prisoner.rotation.y = Math.PI;
        cell.prisoner.position.z += delta * 2;

        if(cell.prisoner.position.z >= 7)
        {
            cell.escaped = true;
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

robotMixers.forEach((mixer) => {
    mixer.update(delta);
});

if(alien)
{
    const elapsed =
        (Date.now() - alienStartTime) / 1000;

    if(elapsed > 12)
    {
        alienDialogue.style.display = "none";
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

            player.position.x += movement.x * playerSpeed;
            player.position.z += movement.z * playerSpeed;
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

    // Prevent movement through obstacles
    if(checkCollision())
    {
        player.position.copy(oldPosition);
    }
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

    if(player)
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