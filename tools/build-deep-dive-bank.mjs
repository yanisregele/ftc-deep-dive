// Authoring tool, never imported by the application. Runtime reads the checked JSON.
import { mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const checkedOn = "2026-12-05";
const sdk = "https://javadoc.io/static/org.firstinspires.ftc/RobotCore/10.3.0/";
const hw = `${sdk}com/qualcomm/robotcore/hardware/`;
const nav = `${sdk}org/firstinspires/ftc/robotcore/external/navigation/`;
const rev = "https://docs.revrobotics.com/duo-build/";
const onshape = "https://cad.onshape.com/help/Content/";
const manual = "https://ftc-resources.firstinspires.org/ftc/game/cm-html/BIOBUZZ%20Competition%20Manual%20-%20TU12.htm";
const cache = new Map(), evidence = [], questions = [];
function text(html) { return html.replace(/<[^>]*>/g, " ").replace(/&nbsp;|&#160;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim(); }
async function source(url) {
  url = url.replace("motion/intro-to-motion.md", "motion/intro.md").replace("control-system-overview/control-hub.md", "control-system-overview/control-hub-basics.md");
  if (!cache.has(url)) cache.set(url, (async () => {
    const response = await fetch(url, { signal: AbortSignal.timeout(25_000) });
    const body = await response.text();
    if (!response.ok || body.length < 150 || body.startsWith("# Page Not Found")) throw new Error(`${response.status} ${url}`);
    evidence.push({ url, status: response.status, bytes: Buffer.byteLength(body), sha256: createHash("sha256").update(body).digest("hex"), checkedOn });
    return body;
  })());
  return cache.get(url);
}
function answerList(items, strict = false) {
  return [...new Set(items)].map((item, index, list) => {
    const [label, ...synonyms] = item.split("|");
    const levels = [10, 15, 30, 60, 85, 100];
    const points = levels[Math.min(5, Math.floor(index * 6 / list.length))];
    return { id: `a${index + 1}`, label, synonyms, points: index === list.length - 1 ? 100 : points, ...(strict ? { strict: true } : {}) };
  });
}
async function add(id, category, question, translation, hint, items, urls, options = {}) {
  const sources = [];
  for (let url of urls) { url = url.replace("motion/intro-to-motion.md", "motion/intro.md").replace("control-system-overview/control-hub.md", "control-system-overview/control-hub-basics.md"); await source(url); sources.push({ title: url.includes("javadoc") ? "FTC SDK 10.3.0 · API oficial" : url.includes("revrobotics") ? "REV Robotics · documentație" : url.includes("onshape") ? "Onshape · documentație" : url.includes("prusa") ? "Prusa · documentație" : "FIRST · sursă oficială", url, checkedOn, status: "verified" }); }
  const answers = answerList(items, options.strict);
  if (answers.length < 3) throw new Error(`Insufficient answers: ${id}`);
  questions.push({ id, category, question, translation, hint, context: options.context ?? "Concepte tehnice; nu descrie robotul AlphaBit.", season: options.season ?? null, answers, sources,
    ...(answers.length < 25 ? { coverageNote: "Mulțime limitată de sursa indicată; nu sunt adăugate variante artificiale pentru pragul de 25." } : {}) });
}
async function api(id, category, name, path, kind = "methods", common = []) {
  const url = path.startsWith("https:") ? path : `${hw}${path}.html`;
  const body = await source(url);
  let names;
  if (kind === "types") names = [...body.matchAll(/<th class="colFirst" scope="row">\s*<a[^>]*>([^<]+)<\/a>/g)].map(m => text(m[1]));
  else {
    const section = body.match(new RegExp(`<h3>${kind === "fields" ? "Field" : "Method"} Summary</h3>([\\s\\S]*?)</table>`))?.[1] ?? "";
    names = [...section.matchAll(/<th class="colSecond" scope="row">[\s\S]*?<a[^>]*>([^<]+)<\/a>/g)].map(m => text(m[1]));
  }
  if (kind === "methods") {
    names = names.filter(n => /^[a-z][A-Za-z0-9]+$/.test(n));
    // Methods inherited from SDK ancestors, but not java.lang.Object.
    for (const block of body.matchAll(/<h3>Methods inherited from[\s\S]*?<\/h3>\s*<code>([\s\S]*?)<\/code>/g)) names.push(...text(block[1]).split(/,\s*/).filter(n => /^[a-z][A-Za-z0-9]+$/.test(n) && !["clone", "equals", "finalize", "getClass", "hashCode", "notify", "notifyAll", "toString", "wait"].includes(n)));
  }
  names = [...new Set(names)].filter(n => !n.includes("(") && n !== name);
  names.sort((a, b) => { const ai = common.indexOf(a), bi = common.indexOf(b); return (ai < 0 ? 1000 : ai) - (bi < 0 ? 1000 : bi) || a.localeCompare(b); });
  if (names.length < 3) throw new Error(`Parse failed ${id}: ${names.join(",")}`);
  const whatEn = kind === "fields" ? "public field" : kind === "types" ? "type" : "public method";
  const whatRo = kind === "fields" ? "câmp public" : kind === "types" ? "tip" : "metodă publică";
  await add(id, category, `Name a ${whatEn} of ${name} in FTC SDK 10.3.0.`, `Numește ${kind === "methods" ? "o" : "un"} ${whatRo} ${kind === "types" || kind === "fields" ? "din" : "a"} ${name}, în FTC SDK 10.3.0.`, kind === "methods" ? "Scrie numele metodei, fără argumente. Sunt incluse metodele moștenite din SDK." : "Scrie identificatorul din SDK. Majusculele și separatorii nu contează.", names, [url], { strict: true, context: "FTC SDK 10.3.0 (API arhivat explicit, nu promisiune despre ultima versiune)." });
}

// Original prompts; API identifiers are factual names extracted from the official artifact.
const apiSpecs = [
  ["gamepad-fields", "programare", "Gamepad", "Gamepad", "fields", ["a", "b", "x", "y", "left_stick_x", "right_stick_y"]],
  ["linear-opmode", "programare", "LinearOpMode", `${sdk}com/qualcomm/robotcore/eventloop/opmode/LinearOpMode.html`, "methods", ["runOpMode", "waitForStart", "opModeIsActive", "sleep", "idle"]],
  ["opmode", "programare", "OpMode", `${sdk}com/qualcomm/robotcore/eventloop/opmode/OpMode.html`, "methods", ["init", "loop", "start", "stop"]],
  ["telemetry", "programare", "Telemetry", `${sdk}org/firstinspires/ftc/robotcore/external/Telemetry.html`, "methods", ["addData", "update", "addLine", "clear"]],
  ["range", "programare", "Range", `${sdk}com/qualcomm/robotcore/util/Range.html`, "methods", ["clip", "scale"]],
  ["elapsed-time", "strategie", "ElapsedTime", `${sdk}com/qualcomm/robotcore/util/ElapsedTime.html`, "methods", ["reset", "seconds", "milliseconds"]],
  ["hardware-types", "hardware", "com.qualcomm.robotcore.hardware", `${hw}package-summary.html`, "types", ["DcMotor", "Servo", "Gamepad", "HardwareMap", "ColorSensor", "DistanceSensor"]],
  ["hardware-map", "hardware", "HardwareMap", "HardwareMap", "methods", ["get", "getAll", "put", "remove"]],
  ["lynx-module", "hardware", "LynxModule", "https://javadoc.io/static/org.firstinspires.ftc/Hardware/10.3.0/com/qualcomm/hardware/lynx/LynxModule.html", "methods", ["getBulkData", "clearBulkCache", "setBulkCachingMode"]],
  ["color-sensor", "senzori", "ColorSensor", "ColorSensor", "methods", ["red", "green", "blue", "alpha", "argb"]],
  ["imu", "senzori", "IMU", "IMU", "methods", ["initialize", "resetYaw", "getRobotYawPitchRollAngles"]],
  ["navigation-types", "senzori", "org.firstinspires.ftc.robotcore.external.navigation", `${nav}package-summary.html`, "types", ["AngleUnit", "DistanceUnit", "Orientation", "Position", "Velocity"]],
  ["apriltag-detection", "senzori", "AprilTagDetection", "https://javadoc.io/static/org.firstinspires.ftc/Vision/10.3.0/org/firstinspires/ftc/vision/apriltag/AprilTagDetection.html", "fields", ["id", "center", "corners", "metadata", "ftcPose"]],
  ["normalized-rgba", "senzori", "NormalizedRGBA", "NormalizedRGBA", "fields", ["red", "green", "blue", "alpha"]],
  ["dc-motor", "motoare", "DcMotor", "DcMotor", "methods", ["setPower", "setMode", "setTargetPosition", "getCurrentPosition"]],
  ["dc-motor-ex", "motoare", "DcMotorEx", "DcMotorEx", "methods", ["setVelocity", "getVelocity", "getCurrent", "setMotorEnable"]],
  ["servo", "motoare", "Servo", "Servo", "methods", ["setPosition", "getPosition", "setDirection", "scaleRange"]],
  ["cr-servo", "motoare", "CRServo", "CRServo", "methods", ["setPower", "getPower", "setDirection"]],
  ["motor-configuration", "motoare", "MotorConfigurationType", `${hw}configuration/typecontainers/MotorConfigurationType.html`, "methods", ["getTicksPerRev", "getMaxRPM", "getGearing"]],
  ["pidf-fields", "inginerie", "PIDFCoefficients", "PIDFCoefficients", "fields", ["p", "i", "d", "f", "algorithm"]],
  ["matrix", "inginerie", "OpenGLMatrix", `${sdk}org/firstinspires/ftc/robotcore/external/matrices/OpenGLMatrix.html`, "methods", ["translation", "rotated", "multiplied", "inverted"]],
  ["vector", "inginerie", "VectorF", `${sdk}org/firstinspires/ftc/robotcore/external/matrices/VectorF.html`, "methods", ["get", "put", "length", "magnitude", "normalized3D"]],
  ["orientation-fields", "inginerie", "Orientation", `${nav}Orientation.html`, "fields", ["firstAngle", "secondAngle", "thirdAngle", "angleUnit"]],
  ["vision-builder", "strategie", "VisionPortal.Builder", "https://javadoc.io/static/org.firstinspires.ftc/Vision/10.3.0/org/firstinspires/ftc/vision/VisionPortal.Builder.html", "methods", ["setCamera", "addProcessor", "build"]],
  ["tag-builder", "strategie", "AprilTagProcessor.Builder", "https://javadoc.io/static/org.firstinspires.ftc/Vision/10.3.0/org/firstinspires/ftc/vision/apriltag/AprilTagProcessor.Builder.html", "methods", ["build", "setTagLibrary", "setLensIntrinsics"]],
  ["digital-channel", "hardware", "DigitalChannel", "DigitalChannel", "methods", ["setMode", "getState", "getMode", "setState"]],
  ["i2c-synch", "senzori", "I2cDeviceSynch", "I2cDeviceSynch", "methods", ["read", "read8", "write", "write8"]],
  ["servo-controller", "hardware", "ServoController", "ServoController", "methods", ["setServoPosition", "getServoPosition", "pwmEnable", "pwmDisable"]],
  ["tag-pose", "strategie", "AprilTagPoseFtc", "https://javadoc.io/static/org.firstinspires.ftc/Vision/10.3.0/org/firstinspires/ftc/vision/apriltag/AprilTagPoseFtc.html", "fields", ["x", "y", "z", "yaw", "pitch", "roll"]],
];
for (const spec of apiSpecs) await api(...spec);

const specs = [
  ["java-keywords", "programare", "Name a reserved Java keyword (Java 17).", "Numește un cuvânt-cheie rezervat în Java 17.", "Sunt acceptate și const/goto, rezervate dar nefolosite. Nu true, false sau null.", "class|clasa;public;private;static;void;if;else;for;while;return;new;int;boolean;double;import;package;extends;implements;interface;switch;case;break;continue;try;catch;finally;throw;throws;this;super;final;abstract;protected;byte;short;long;float;char;do;default;instanceof;enum;assert;synchronized;volatile;transient;native;strictfp;const;goto", ["https://docs.oracle.com/javase/specs/jls/se17/html/jls-3.html#jls-3.9"], { strict: true, context: "Java 17; nu identifică versiunea Java folosită de echipă." }],
  ["distance-units", "senzori", "Name a DistanceUnit enum constant in the FTC SDK.", "Numește o constantă DistanceUnit din FTC SDK.", "Se acceptă identificatorul sau numele unității în română/engleză.", "CM|centimeter|centimeters|centimetru|centimetri;METER|meter|meters|metru|metri;INCH|inches|țol|toli;MM|millimeter|millimeters|milimetru|milimetri", [`${nav}DistanceUnit.html`], { strict: true }],
  ["axes-orders", "senzori", "Name an AxesOrder enum constant in the FTC SDK.", "Numește o ordine a axelor din enum-ul AxesOrder al FTC SDK.", "Scrie cele trei litere. Sunt incluse ordinele Euler cu axe repetate.", "XYZ;ZYX;YZX;XZY;YXZ;ZXY;XYX;XZX;YXY;YZY;ZXZ;ZYZ", [`${nav}AxesOrder.html`], { strict: true }],
  ["motor-modes", "motoare", "Name one of the four current DcMotor run modes.", "Numește unul dintre cele patru moduri DcMotor prezentate în FTC Docs.", "Scrie identificatorul, cu sau fără DcMotor.RunMode în față.", "RUN_WITHOUT_ENCODER|DcMotor.RunMode.RUN_WITHOUT_ENCODER;RUN_USING_ENCODER|DcMotor.RunMode.RUN_USING_ENCODER;RUN_TO_POSITION|DcMotor.RunMode.RUN_TO_POSITION;STOP_AND_RESET_ENCODER|DcMotor.RunMode.STOP_AND_RESET_ENCODER", ["https://ftc-docs.firstinspires.org/en/latest/tech_tips/tech-tips/tech-tip-motor-modes/tech-tip-motor-modes.html"], { strict: true }],
  ["motor-specs", "motoare", "Name a specification listed for the REV HD Hex motor.", "Numește o specificație din documentația motorului REV HD Hex.", "Caută o mărime sau o caracteristică tehnică, nu valoarea ei numerică.", "Voltage|tensiune;Free Speed|turație în gol|no load speed;Stall Torque|cuplu de blocare;Stall Current|curent de blocare;Free Current|curent în gol|no load current;Gear Ratio|raport de transmisie|reduction;Encoder Counts per Revolution|ticks per revolution|CPR|rezoluție encoder;Weight|masă|greutate;Shaft Diameter|diametru ax;Connector|conector;Motor Length|lungime motor;Gearbox|reductor", [`${rev}motion/motors/hd-hex-motor.md`]],
  ["sketch-tools", "CAD", "Name an Onshape sketch tool.", "Numește un instrument de schiță din Onshape.", "Sunt acceptate nume în engleză și traducerile din banca jocului.", "Line|linie;Corner rectangle|dreptunghi din colț;Center point rectangle|dreptunghi din centru;Center point circle|cerc din centru;3 point circle|cerc prin trei puncte;3 point arc|arc prin trei puncte;Tangent arc|arc tangent;Spline;Point|punct;Construction|construcție;Trim|decupare;Extend|extindere;Fillet|racordare;Chamfer|teșire;Offset|decalare;Mirror|oglindire;Linear pattern|model liniar;Circular pattern|model circular;Polygon|poligon;Ellipse|elipsă;Text;Use|proiecție;Dimension|cotă|dimensionare;Transform|transformare;Split|divizare;Midpoint line|linie din mijloc;Conic|conică;Bezier;Slot|fantă;Intersection|intersecție;Pierce|străpungere;Coincident|coincidență;Parallel|paralel;Perpendicular|perpendicularitate;Equal|egalitate;Tangent|tangență;Horizontal|orizontal;Vertical;Fix|fixare;Curvature|curbură;Normal|normală;Symmetric|simetrie;Midpoint|punct de mijloc;Concentric|concentricitate", [`${onshape}Sketch/sketch_tools.htm`, `${onshape}Sketch/working_with_constraints.htm`]],
  ["feature-tools", "CAD", "Name an Onshape Part Studio feature tool.", "Numește un instrument de modelare din Part Studio, în Onshape.", "Un nume de feature, nu o marcă de program CAD.", "Extrude|extrudare;Revolve|revoluție;Fillet|racordare;Chamfer|teșire;Hole|gaură;Shell|coajă;Sweep|măturare;Loft;Boolean;Mirror|oglindire;Linear pattern|model liniar;Circular pattern|model circular;Transform|transformare;Plane|plan;Split|divizare;Thicken|îngroșare;Draft|înclinare;Rib|nervură;Helix|elice;Thread|filet;Wrap;Enclose|închidere;Move face|mutare față;Delete face|ștergere față;Replace face|înlocuire față;Offset surface|suprafață decalată;Boundary surface;Fill;Ruled surface;Bridging curve;Projected curve;Composite curve;3D fit spline;Variable|variabilă;Derived|derivat;Mate connector;Part Studio;Sketch|schiță;Curve pattern;Face blend;Mutual trim;Offset curve;Isoparametric curve;Trim curve;Curve on face", [`${onshape}PartStudio/feature_tools.htm`]],
  ["sketch-constraints", "CAD", "Name an Onshape sketch constraint.", "Numește o constrângere de schiță din Onshape.", "De exemplu, o relație geometrică între două elemente.", "Coincident|coincidență;Horizontal|orizontal;Vertical;Parallel|paralel;Perpendicular|perpendicularitate;Tangent|tangență;Equal|egalitate;Concentric|concentricitate;Midpoint|punct de mijloc;Fix|fixare;Symmetric|simetrie;Pierce|străpungere;Curvature|curbură;Normal|normală", [`${onshape}Sketch/working_with_constraints.htm`]],
  ["assembly-mates", "CAD", "Name an Onshape assembly mate type.", "Numește un tip de mate pentru ansambluri în Onshape.", "Un mate definește mișcarea relativă între piese.", "Fastened|fix;Revolute|rotativ;Slider|glisant;Planar;Cylindrical|cilindric;Pin slot|bolț în fantă;Ball|sferic;Parallel|paralel;Tangent|tangent", [`${onshape}Assembly/assembly.htm`]],
  ["cad-formats", "CAD", "Name a CAD format supported for Onshape export.", "Numește un format CAD acceptat la export în Onshape.", "Sunt incluse formatele de piese, ansambluri și desene; nu orice tip de imagine.", "STEP|stp;STL;Parasolid|x_t|x_b;IGES|igs;DXF;DWG;ACIS|sat;OBJ;3MF;glTF|glb;JT;Rhino|3dm;Collada|dae;SOLIDWORKS|sldprt|sldasm;PDF;DWT", [`${onshape}exporting-files.htm`], { strict: true }],
  ["curve-tools", "CAD", "Name an Onshape curve creation or editing feature.", "Numește un feature Onshape pentru crearea sau editarea curbelor.", "Instrumente pentru curbe 3D sau proiectate, nu orice feature solid.", "Helix|elice;3D fit spline;Projected curve|curbă proiectată;Bridging curve;Composite curve;Intersection curve|curbă de intersecție;Offset curve;Isoparametric curve;Curve on face;Trim curve;Split|divizare;Transform|transformare", [`${onshape}Sketch/sketch_tools.htm`, `${onshape}PartStudio/feature_tools.htm`]],
  ["rev-structure", "hardware", "Name a structural component family in the REV DUO documentation.", "Numește o familie de piese structurale din documentația REV DUO.", "Numele piesei sau al familiei, fără dimensiunea numerică.", "Extrusion|profil extrudat|profile;C Channel|profil C;U Channel|profil U;Flat Plate|placă plană;Bracket|colțar|brachet;Motion Bracket|suport de mișcare;Structural Bracket|suport structural;Angle Bracket|colțar unghiular;Bearing Bracket|suport de rulment;Servo Bracket|suport servo;Motor Bracket|suport motor;Inside Corner Bracket|colțar interior;Lap Corner Bracket;T Bracket|suport T;Pivot Bracket|suport pivot;Standoff|distanțier filetat", [`${rev}structure/intro.md`, `${rev}structure/brackets.md`, `${rev}structure/m3-hardware.md`]],
  ["rev-hardware", "hardware", "Name a fastener or shaft-retention part in the REV DUO system.", "Numește o piesă de fixare sau de reținere a axului din sistemul REV DUO.", "Nu numele unui motor sau al unei roți.", "Screw|șurub|bolt;Nut|piuliță;Washer|șaibă;Spacer|distanțier;Standoff|distanțier filetat;Shaft Collar|colier de ax;Lock Nut|piuliță autoblocantă;Hex Cap Screw|șurub cu cap hexagonal;Button Head Screw|șurub cu cap bombat;Set Screw|șurub de presiune;Nyloc Nut|nylon lock nut;Retaining Ring|inel de siguranță;Bearing|rulment;Bushing|bucșă", [`${rev}structure/m3-hardware.md`, `${rev}building/constraining-motion.md`]],
  ["motion-parts", "mecanisme", "Name a REV DUO component used to transmit or support motion.", "Numește o piesă REV DUO care transmite sau susține mișcarea.", "O piesă mecanică din documentația sistemului DUO.", "Gear|roată dințată|angrenaj;Sprocket|pinion de lanț;Chain|lanț;Belt|curea;Pulley|fulie;Shaft|ax;Wheel|roată;Bearing|rulment;Bushing|bucșă;Shaft Collar|colier ax;Spacer|distanțier;Motor|motor electric;Servo|servomotor;Gearbox|reductor;Pinion|pinion motor;Hex Hub|butuc hexagonal;Shaft Adapter|adaptor ax;Coupler|cuplaj;Rack|cremalieră;Linear Slide|glisieră;Idler|rolă liberă;Omni Wheel|roată omni;Mecanum Wheel|roată mecanum;Grip Wheel|roată de tracțiune;Compliant Wheel|roată compliantă;Universal Joint|articulație universală", [`${rev}motion/intro-to-motion.md`, `${rev}motion/gears.md`, `${rev}motion/wheels.md`, `${rev}building/supporting-motion.md`]],
  ["gear-words", "mecanisme", "Name a quantity or component in REV's gear-ratio guide.", "Numește o mărime sau o componentă din ghidul REV despre angrenaje.", "Poate fi o piesă, o dimensiune geometrică sau o mărime fizică discutată în ghid.", "Torque|cuplu;Speed|viteză;Gear Ratio|raport de transmisie;Gear|roată dințată;Tooth|dinte;Teeth|dinți;Driver Gear|roată conducătoare;Driven Gear|roată condusă;Idler Gear|roată intermediară;Compound Gear|angrenaj compus;Pitch Diameter|diametru de divizare;Outside Diameter|diametru exterior;Pitch|pas;Module|modul;Center Distance|distanță între axe;Radius|rază;Power|putere;Force|forță;Angular Velocity|viteză unghiulară;Revolutions per Minute|RPM;Mechanical Advantage|avantaj mecanic;Reduction|reducere;Overdrive|multiplicare;Gear Train|tren de angrenaje;Spur Gear|roată cilindrică cu dinți drepți;Rack|cremalieră;Pinion;Bevel Gear|roată conică", [`${rev}motion/gears.md`, `${rev}motion/gears/gears-advanced.md`]],
  ["chain-assembly", "mecanisme", "Name a component in the REV single-sprocket shaft assembly.", "Numește o piesă din ansamblul REV cu un singur pinion de lanț.", "Numele piesei, fără numărul de bucăți.", "Shaft|ax;Sprocket|pinion de lanț;Bearing|rulment;Spacer|distanțier;Shaft Collar|colier de ax;Screw|șurub;Hex Hub|butuc hexagonal;Washer|șaibă", [`${rev}channel-drivetrain-build-guide/single-sprocket-shaft-assembly.md`]],
  ["lift-components", "mecanisme", "Name a component or material used in REV's three-stage lift guide.", "Numește o piesă sau un material din ghidul REV pentru liftul cu trei etaje.", "Componentele mecanice și materialele din lista de montaj; nu unelte.", "Extrusion|profil;String|sfoară|cordelină;Pulley|fulie;Slider|glisor;Screw|șurub;Nut|piuliță;Spacer|distanțier;Standoff|distanțier filetat;Bracket|colțar;Bearing|rulment;Shaft|ax;Shaft Collar|colier ax;Surgical Tubing|tub elastic|tub chirurgical;Linear Motion Kit|kit de mișcare liniară", [`${rev}linear-motion-kit/three-stage-cascading-lift.md`, `${rev}motion/linear-motion.md`]],
  ["wheel-families", "mecanisme", "Name a wheel family described in REV DUO documentation.", "Numește o familie de roți descrisă în documentația REV DUO.", "Familia roții, nu dimensiunea ei.", "Grip Wheel|grip|roată de tracțiune;Omni Wheel|omni|roată omni;Mecanum Wheel|mecanum;Traction Wheel|traction;Compliant Wheel|compliant|roată compliantă;Flex Wheel|flex", [`${rev}motion/wheels.md`]],
  ["transmission-types", "mecanisme", "Name a transmission component or arrangement in REV DUO motion guides.", "Numește o componentă sau o configurație de transmisie din ghidurile REV DUO.", "Un element care transmite puterea ori modifică raportul.", "Gear|angrenaj;Chain|lanț;Belt|curea;Sprocket|pinion de lanț;Pulley|fulie;Gearbox|reductor;Spur Gear|roată cilindrică;Bevel Gear|roată conică;Compound Gear Train|tren compus;Rack and Pinion|cremalieră și pinion;Planetary Gearbox|reductor planetar;UltraPlanetary|ultra planetary;Shaft|ax;Coupler|cuplaj", [`${rev}motion/gears.md`, `${rev}motion/sprockets-and-chain.md`, `${rev}motion/timing-belts-and-pulleys.md`, `${rev}motion/motors/hd-hex-motor.md`]],
  ["core-values", "reguli", "Name one of the six FIRST Core Values.", "Numește una dintre cele șase valori fundamentale FIRST.", "Sunt acceptate numele oficiale în engleză și traducerile românești.", "Teamwork|lucru în echipă|muncă în echipă;Fun|distracție;Discovery|descoperire;Innovation|inovație;Impact;Inclusion|incluziune", ["https://www.firstinspires.org/about/vision-and-mission"]],
  ["manual-sections", "reguli", "Name a section of the 2026–27 FTC Competition Manual.", "Numește o secțiune din manualul FTC 2026–27.", "Titlul unei secțiuni numerotate, în engleză sau română.", "Introduction|introducere;Game Overview|prezentarea jocului;Game Rules|regulile jocului;Robot Construction Rules|reguli de construcție robot;Awards|premii;Tournament|turneu;Glossary|glosar;FIRST Season Overview|prezentarea sezonului;Competition Eligibility and Inspection|eligibilitate și inspecție;Advancement|avansare;Event Rules|reguli de eveniment;Game Sponsor Recognition;Arena|arenă;Game Details|detaliile jocului;League Play Tournaments|turnee de ligă;FIRST Championship|campionatul FIRST", [manual], { season: "2026–2027 · BIOBUZZ · TU12", context: "Titlurile secțiunilor, nu interpretări ale legalității unui robot." }],
  ["match-types", "strategie", "Name an FTC match or tournament stage in the competition manual.", "Numește un tip de meci sau o etapă de turneu din manualul FTC.", "Nu o acțiune a robotului și nici o fază cronometrată a meciului.", "Qualification Match|calificări|qualification;Playoff Match|playoff;Practice Match|antrenament|practice;Finals|finală|finals;Semifinals|semifinală|semifinal;League Meet|întâlnire de ligă;League Tournament|turneu de ligă;Qualifying Tournament|turneu de calificare;Regional Championship|campionat regional;FIRST Championship|campionatul FIRST;Premier Event|eveniment premier;Super Qualifying Tournament|super calificare", [manual], { season: "2026–2027 · BIOBUZZ · TU12" }],
  ["official-roles", "reguli", "Name an event official or volunteer role in the FTC manual.", "Numește un rol de oficial sau voluntar din manualul FTC.", "Un rol al organizării, nu un membru al drive team-ului.", "Referee|arbitru;Head Referee|arbitru principal;Judge|jurat;Judge Advisor|coordonator juriu;Field Technical Advisor|FTA;Robot Inspector|inspector robot;Lead Robot Inspector|inspector principal;Scorekeeper|scorer;Event Director|director eveniment;Queuer|responsabil coadă;Field Supervisor|supervizor teren;Emcee|prezentator;Game Announcer|comentator", [manual], { season: "2026–2027 · BIOBUZZ · TU12" }],
  ["judged-awards", "premii", "Name an FTC team judged award in the 2026–27 manual.", "Numește un premiu FTC jurizat pentru echipe, din manualul 2026–27.", "Scrie numele premiului. Award poate fi omis.", "Inspire|Inspire Award;Think|Think Award;Connect|Connect Award;Innovate|Innovate Award;Control|Control Award;Motivate|Motivate Award;Design|Design Award;Sustain|Sustain Award;Judges Choice|Judges Choice Award|Judges' Choice Award;Reach|Reach Award", [manual], { season: "2026–2027 · BIOBUZZ · TU12" }],
  ["awards-2024", "premii", "Name an award presented at the 2024 Romania Championship.", "Numește un premiu acordat la Romania Championship din martie 2024.", "Un nume din lista oficială FIRST a evenimentului, fără locul obținut.", "Inspire|Inspire Award;Think|Think Award;Connect|Connect Award;Innovate|Innovate Award;Control|Control Award;Motivate|Motivate Award;Design|Design Award;Winning Alliance|Winning Alliance Award;Finalist Alliance|Finalist Alliance Award;Judges Award|Judges' Award;Compass|Compass Award;Promote|Promote Award", ["https://ftc-events.firstinspires.org/2023/ROCMP/awards"], { season: "2023–2024 · CENTERSTAGE" }],
  ["awards-2025", "premii", "Name an award presented at the 2025 West Romania League Tournament.", "Numește un premiu acordat la West Romania League Tournament din 2025.", "Numele premiului din lista FIRST, fără clasament.", "Inspire|Inspire Award;Think|Think Award;Connect|Connect Award;Innovate|Innovate Award;Control|Control Award;Motivate|Motivate Award;Design|Design Award;Winning Alliance|Winning Alliance Award;Finalist Alliance|Finalist Alliance Award;Judges Award|Judges' Award;Compass|Compass Award;Promote|Promote Award", ["https://ftc-events.firstinspires.org/2024/ROVLT/awards"], { season: "2024–2025 · INTO THE DEEP" }],
  ["print-materials", "inginerie", "Name a filament material in Prusa's material guide.", "Numește un material de filament din ghidul Prusa.", "Materialul, nu marca sau culoarea. Nu toate necesită aceeași imprimantă.", "PLA|polylactic acid;PETG;ABS;ASA;TPU|flexibil|flex;Polycarbonate|PC|policarbonat;Nylon|PA|poliamidă;PVB;HIPS;PP|polipropilenă|polypropylene;PVA;BVOH;PET;PEI;PEEK;Wood-filled|woodfill|lemn;Carbon-filled|carbon fiber|fibră de carbon;Metal-filled|metalfill;CPE;PCTG", ["https://help.prusa3d.com/materials"]],
  ["physics-quantities", "inginerie", "Name a mechanical quantity in REV's advanced gear guide.", "Numește o mărime mecanică discutată în ghidul REV Advanced Gears.", "Mărimea, nu unitatea ei de măsură.", "Speed|viteză;Torque|cuplu;Power|putere;Force|forță;Work|lucru mecanic;Time|timp;Distance|distanță;Diameter|diametru;Radius|rază;Gear Ratio|raport de transmisie;Angular Velocity|viteză unghiulară;Angular Momentum|moment cinetic", [`${rev}motion/gears/gears-advanced.md`]],
  ["control-connections", "hardware", "Name a connection type on the REV Control Hub.", "Numește un tip de conexiune de pe REV Control Hub.", "Tipul portului, nu numărul său.", "Motor|port motor;Servo|port servo;Encoder|port encoder;I2C;Digital|digital input output;Analog|analog input;USB|USB A|USB C;RS485|RS 485;Battery|alimentare|power;HDMI;5V Auxiliary|5v aux|auxiliary power", ["https://docs.revrobotics.com/duo-control/control-system-overview/control-hub.md"]],
  ["drive-team-roles", "strategie", "Name a DRIVE TEAM role in the FTC manual.", "Numește un rol din DRIVE TEAM definit de manualul FTC.", "Rolul, nu numele unei persoane. Cei doi drivers au același rol.", "Driver|pilot|conducător;Coach|antrenor|drive coach;Human Player|jucător uman", [manual], { season: "2026–2027 · BIOBUZZ · TU12" }],
  ["award-groups", "premii", "Name a judged award category or individual award in the FTC manual.", "Numește o categorie de premii jurizate sau un premiu individual din manualul FTC.", "Sunt grupuri de premii sau premii pentru persoane, nu premiile de robot individuale.", "Machine Creativity and Innovation Awards|machine creativity innovation;Team Attributes Awards|team attributes;Think Award|Think;Dean's List|Deans List|Dean's List Award;Compass Award|Compass", [manual], { season: "2026–2027 · BIOBUZZ · TU12" }],
];
const removeUnsupported = {
  "motor-specs": ["Free Current", "Shaft Diameter", "Motor Length"],
  "feature-tools": ["Part Studio", "Face blend", "Curve on face"],
  "curve-tools": ["Curve on face", "Transform"],
  "rev-structure": ["Bearing Bracket", "Inside Corner Bracket", "Lap Corner Bracket", "Pivot Bracket", "Standoff", "T Bracket", "Angle Bracket"],
  "rev-hardware": ["Washer", "Standoff", "Lock Nut", "Hex Cap Screw", "Button Head Screw", "Set Screw", "Retaining Ring", "Bearing", "Bushing"],
  "motion-parts": ["Shaft Adapter", "Coupler", "Universal Joint"],
  "gear-words": ["Teeth", "Driver Gear", "Angular Velocity", "Revolutions per Minute", "Mechanical Advantage", "Overdrive", "Bevel Gear"],
  "chain-assembly": ["Screw", "Hex Hub", "Washer"],
  "lift-components": ["Slider", "Spacer", "Standoff", "Bearing"],
  "wheel-families": ["Flex Wheel"],
  "transmission-types": ["Bevel Gear", "Compound Gear Train", "Rack and Pinion"],
  "match-types": ["Semifinals"],
  "official-roles": ["Field Technical Advisor", "Scorekeeper", "Emcee", "Game Announcer"],
  "judged-awards": ["Motivate"],
  "awards-2024": ["Judges Award", "Compass", "Promote"],
  "awards-2025": ["Judges Award", "Compass", "Promote"],
  "print-materials": ["PEEK", "Wood-filled", "Carbon-filled"],
  "physics-quantities": ["Angular Velocity"],
  "award-groups": ["Dean's List"],
  "control-connections": ["5V Auxiliary"],
  "sketch-tools": ["Transform"],
};
for (const [id, category, en, ro, hint, list, urls, options] of specs) {
  const items = list.split(";").filter(item => !(removeUnsupported[id] ?? []).includes(item.split("|")[0]));
  if (id === "awards-2024") items.push("Judges' Choice Award|Judges Choice|Judges Choice Award", "Dean's List Finalists|Deans List|Dean's List");
  if (id === "rev-hardware") items.push("T-Slot Screw|șurub T", "Hex Head Screw|șurub cu cap hexagonal", "Zip Tie|colier de plastic|șoricei", "Hook and Loop Fastener|velcro|arici");
  if (id === "rev-structure") items.push("Actuator Bracket|suport actuator", "Variable Angle Bracket|suport unghi variabil", "Indexable Motion Bracket|suport indexabil");
  if (id === "motion-parts") {
    items.splice(items.findIndex(item => item.startsWith("Bushing|")), 1);
    items.push("Bracket|colțar", "Channel|canal structural", "Extrusion|profil extrudat");
    urls.push(`${rev}structure/intro.md`, `${rev}building/constraining-motion.md`, `${rev}motion/servos.md`);
  }
  if (id === "cad-formats") {
    items[items.findIndex(item => item.startsWith("Collada|"))] = "PVZ";
    items[items.findIndex(item => item.startsWith("SOLIDWORKS|"))] = "URDF";
    urls.splice(0, urls.length, `${onshape}File/exporting_files.htm`);
  }
  if (id === "assembly-mates") { await add(id, category, en, ro, hint, items, [`${onshape}Assembly/mates.htm`], options); continue; }
  if (id === "sketch-tools" || id === "assembly-mates") {
    const slug = { "Corner rectangle": "rectangle", "Center point rectangle": "rectangle", "Center point circle": "circle", "3 point circle": "circle", "3 point arc": "arc", "Tangent arc": "arc", "Midpoint line": "midpoint_line", "Linear pattern": "linearpattern", "Circular pattern": "circularpattern", "Fillet": "sketch_fillet", "Chamfer": "sketch_chamfer" };
    const checkedItems = [];
    for (const item of items) {
      const label = item.split("|")[0];
      const url = `${onshape}${id === "sketch-tools" ? "Sketch" : "Assembly"}/${slug[label] ?? label.toLowerCase().replaceAll(" ", "_")}.htm`;
      try { await source(url); checkedItems.push(item); urls.push(url); }
      catch { console.warn(`Excluded undocumented ${id}: ${label}`); }
    }
    await add(id, category, en, ro, hint, checkedItems, [...new Set(urls)], options);
    continue;
  }
  // Onshape's overview toolbar is a bitmap. Verify each feature against its own
  // documentation page rather than treating the image as a searchable term list.
  if (id === "feature-tools") {
    const slug = { "3D fit spline": "3d_fit_spline", "Linear pattern": "linearpattern", "Circular pattern": "circularpattern", "Curve pattern": "curvepattern", "Mate connector": "mateconnector" };
    const checkedItems = [];
    for (const item of items) {
      const label = item.split("|")[0];
      const url = `${onshape}PartStudio/${slug[label] ?? label.toLowerCase().replaceAll(" ", "_")}.htm`;
      try { const html = await source(url); if (/404|page not found/i.test(html.match(/<title>(.*?)<\/title>/)?.[1] ?? "")) throw new Error("not found"); checkedItems.push(item); urls.push(url); }
      catch { console.warn(`Excluded undocumented feature: ${label}`); }
    }
    await add(id, category, en, ro, hint, checkedItems, urls, options);
  } else await add(id, category, en, ro, hint, items, urls, options);
}
if (questions.length < 60) throw new Error(`Need 60 questions, got ${questions.length}`);
await mkdir("src/content/games", { recursive: true });
await writeFile("src/content/games/deep-dive-questions.json", JSON.stringify({ version: "1.0.0", checkedOn, rarity: "Estimare editorială, nu statistici reale. Nivelurile aparțin fiecărei întrebări.", questions }, null, 2) + "\n");
await mkdir("reports/deep-dive", { recursive: true });
await writeFile("reports/deep-dive/source-check.json", JSON.stringify({ checkedOn, note: "HTTP and hashes prove retrieval. Curated factual corrections are applied after reviewing the retrieved source; availability alone is not semantic verification.", sources: evidence, questions: questions.map(q => ({ id: q.id, category: q.category, answers: q.answers.length })) }, null, 2) + "\n");
console.log(JSON.stringify({ questions: questions.length, answers: questions.reduce((n, q) => n + q.answers.length, 0), wideBanks: questions.filter(q => q.answers.length >= 25).length }));
